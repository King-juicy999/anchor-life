import asyncio
import time
from collections import deque
from django.core.cache import cache
from .limits import check_rate_limit

# Connection tracking
user_connections = {}  # pid -> user_id
connection_messages = {}  # pid -> deque of timestamps

def enforce_limits(pid, user_id, kind, ip):
    # One connection per user
    if user_id:
        existing_pid = next((p for p, uid in user_connections.items() if uid == user_id and p != pid), None)
        if existing_pid:
            # Signal to disconnect existing_pid - handled in consumer
            return 'duplicate_connection', existing_pid

    # Rate limiting
    if kind == 'bank':
        allowed, _, _ = check_rate_limit(f'bank:{user_id}', 20, 60)
        if not allowed: return 'rate_limit', None
    elif kind == 'lookup':
        allowed, _, _ = check_rate_limit(f'lookup:{user_id}', 5, 60)
        if not allowed: return 'rate_limit', None
        allowed_daily, _, _ = check_rate_limit(f'lookup_daily:{user_id}', 30, 86400)
        if not allowed_daily: return 'rate_limit', None
    elif kind == 'chat':
        allowed, _, _ = check_rate_limit(f'chat:{user_id}', 5, 10)
        if not allowed: return 'rate_limit', None
    elif kind == 'join_fail':
        allowed, _, _ = check_rate_limit(f'join_fail:{ip}', 20, 60)
        if not allowed: return 'rate_limit', None

    return None, None

def check_message_rate(pid):
    now = time.time()
    if pid not in connection_messages:
        connection_messages[pid] = deque()
    msgs = connection_messages[pid]
    msgs.append(now)
    while msgs and msgs[0] < now - 1:
        msgs.popleft()
    return len(msgs) <= 60
