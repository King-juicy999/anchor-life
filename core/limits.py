import math
import os
from datetime import timedelta

from django.db import transaction
from django.db.models import F
from django.http import JsonResponse
from django.utils import timezone
from rest_framework.throttling import BaseThrottle

from .mail import send_alert_email
from .models import RateLimit

BLOCK_HOURS = (1, 2, 4, 8, 16, 24)
FORGET_AFTER = timedelta(days=7)
CLEANUP_EVERY = timedelta(hours=1)

blocked = {}  # key -> blocked until, so a blocked caller costs no query
last_cleanup = None


def get_client_ip(request):
    if isinstance(request, dict):  # a socket scope
        forwarded = dict(request.get('headers') or []).get(b'cf-connecting-ip', b'').decode()
        direct = (request.get('client') or [''])[0]
    else:
        forwarded = request.META.get('HTTP_CF_CONNECTING_IP', '')
        direct = request.META.get('REMOTE_ADDR', '')
    # Only Render's edge can be trusted to set this header
    return (os.environ.get('RENDER') and forwarded) or direct


def seconds_left(delta):
    return max(1, math.ceil(delta.total_seconds()))


def remove_idle_rows(now):
    global last_cleanup
    if last_cleanup and now - last_cleanup < CLEANUP_EVERY:
        return
    last_cleanup = now
    old = now - FORGET_AFTER
    RateLimit.objects.filter(last_hit__lt=old).exclude(blocked_until__gt=old).delete()


def check_rate_limit(key, limit, window_seconds, block=False):
    now = timezone.now()
    until = blocked.get(key)
    if until and now < until:
        return False, seconds_left(until - now)
    blocked.pop(key, None)
    remove_idle_rows(now)
    window = timedelta(seconds=window_seconds)

    with transaction.atomic():
        row, _ = RateLimit.objects.select_for_update().get_or_create(key=key, defaults={'window_start': now})
        if row.blocked_until and now < row.blocked_until:
            blocked[key] = row.blocked_until
            return False, seconds_left(row.blocked_until - now)
        if now - row.window_start >= window:
            row.count, row.window_start = 0, now
        if row.count < limit:
            row.count += 1
            row.save()
            return True, 0
        if not block:
            return False, seconds_left(row.window_start + window - now)
        if row.blocked_until and now - row.blocked_until > FORGET_AFTER:
            row.strikes = 0
        row.strikes += 1
        row.blocked_until = now + timedelta(hours=BLOCK_HOURS[min(row.strikes, len(BLOCK_HOURS)) - 1])
        row.count = 0
        row.save()

    blocked[key] = row.blocked_until
    return False, seconds_left(row.blocked_until - now)


def check_all(rules, message):
    for rule in rules:
        allowed, retry_after = check_rate_limit(*rule)
        if not allowed:
            return False, retry_after, message
    return True, None, None


# Gives a hit back, so only failed attempts add up
def refund(*keys):
    RateLimit.objects.filter(key__in=keys, count__gt=0).update(count=F('count') - 1)


def signin_rules(username, ip):
    name = username.lower()[:150]
    return [
        (f'ip:signin:{ip}:{name}', 5, 900, True),
        (f'email:signin:{name}', 20, 3600),
        (f'ip:signin:{ip}', 100, 3600, True),
    ]


def check_failed_signin_limits(username, ip):
    return check_all(signin_rules(username, ip), 'Too many failed attempts. Try again later.')


def forget_signin(username, ip):
    refund(*[rule[0] for rule in signin_rules(username, ip)])


def check_register_limits(ip):
    return check_all([(f'ip:register:{ip}', 30, 3600, True)], 'Too many new accounts. Try again later.')


def check_admin_login_limits(ip):
    return check_all([(f'ip:admin:{ip}', 5, 900, True)], 'Too many admin sign ins. Try again later.')


def forget_admin_login(ip):
    refund(f'ip:admin:{ip}')


def check_send_code_limits(email, ip):
    own = [(f'email:resend:{email}', 1, 60), (f'email:send:{email}', 3, 3600), (f'ip:send:{ip}', 30, 3600, True)]
    allowed, retry_after, message = check_all(own, 'Please wait before asking for another code.')
    if not allowed:
        return allowed, retry_after, message

    overall = [('all:send:hour', 100, 3600), ('all:send:day', 250, 86400)]
    allowed, retry_after, message = check_all(overall, 'Codes are paused. Try again later.')
    if not allowed and check_rate_limit('all:alert', 1, 3600)[0]:
        send_alert_email('Anchor Life code limit reached', 'No codes are being sent until the limit resets.')
    return allowed, retry_after, message


def check_verify_code_limits(email):
    return check_all([(f'email:verify:{email}', 10, 3600)], 'Too many tries. Try again later.')


def check_bank_lookup_limits(user_id):
    rules = [(f'user:lookup:{user_id}:minute', 5, 60), (f'user:lookup:{user_id}:day', 30, 86400)]
    return check_all(rules, 'Too many lookups. Try again later.')


def check_bank_action_limits(user_id):
    return check_all([(f'user:bank:{user_id}', 20, 60)], 'Too many bank actions. Wait a minute.')


def rate_limit_response(message, retry_after):
    response = JsonResponse({'error': message}, status=429)
    response['Retry-After'] = str(retry_after)
    return response


class UserLimit(BaseThrottle):
    def allow_request(self, request, view):
        self.retry_after = None
        if not request.user.is_authenticated:
            return True
        allowed, self.retry_after = check_rate_limit(f'user:api:{request.user.id}', 120, 60, block=True)
        return allowed

    def wait(self):
        return self.retry_after
