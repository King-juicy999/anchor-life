import asyncio
import hmac
import json
import math
import re
import time
from collections import defaultdict, deque
from uuid import uuid4

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.conf import settings
from rest_framework.authtoken.models import Token

from . import bank, match
from .limits import check_bank_action_limits, check_bank_lookup_limits, get_client_ip

ROOM = 'campus'
MAX_PLAYERS = 50
BONES = ('Spine', 'LeftShoulder', 'RightShoulder', 'LeftHip', 'RightHip', 'LeftKnee', 'RightKnee')
ANIMATIONS = ('Idle', 'Walk', 'Run', 'Sit', 'PickUp', 'CheckItem', 'OpenDoor', 'Check', 'Wave', 'Talk', 'Clap')
players = {}  # who is online right now, kept in memory on one server
seats = {}  # private: each player's connection and device, never sent to anyone
banned = set()  # banned devices, cleared when the server restarts
doors = {}  # doors that have been used, so everyone sees them the same way

user_connections = {}  # user id -> the one connection that is signed in
owner_misses = defaultdict(deque)  # wrong owner keys from each address


class CampusConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        # The server picks the id, so nobody can pretend to be another player
        self.pid = uuid4().hex[:8]
        self.admin, self.tries = False, 0
        self.user = None
        self.ip = get_client_ip(self.scope)
        self.recent, self.chats, self.signins = deque(), deque(), deque()
        await self.accept()
        if len(players) >= MAX_PLAYERS:
            await self.close(code=4000)

    async def disconnect(self, code):
        if self.user and user_connections.get(self.user.id) == self.channel_name:
            del user_connections[self.user.id]
        seats.pop(self.pid, None)
        if match.leave(self.pid):
            await self.share_match()
        if players.pop(self.pid, None):
            await self.channel_layer.group_discard(ROOM, self.channel_name)
            await self.share({'type': 'leave'})

    @classmethod
    async def decode_json(cls, text_data):
        try:
            data = json.loads(text_data)
        except ValueError:
            return {}
        return data if isinstance(data, dict) else {}

    async def receive_json(self, data):
        if too_fast(self.recent, 60, 1):
            return

        kind = data.get('type')
        if kind == 'join' and self.pid not in players:
            device = str(data.get('device', ''))[:40]
            if device in banned:
                return await self.removed({'banned': True})
            seats[self.pid] = (self.channel_name, device)
            name = str(data.get('name') or 'Student').strip()[:20]
            self.admin = self.claim_owner(name, str(data.get('key', '')))
            # The owner's name is reserved for whoever holds the owner key
            if not self.admin and name.lower() == settings.ADMIN_NAME.lower():
                name = 'Student'
            players[self.pid] = {'name': name, 'x': 0, 'y': 0, 'z': 0, 'r': 0}
            character = 'female' if data.get('character') == 'female' else 'male'
            players[self.pid].update(position(data), look=colours(data.get('look')), character=character)
            await self.send_json({'type': 'welcome', 'you': self.pid, 'match': match.view(), 'doors': doors, 'players': {k: v for k, v in players.items() if k != self.pid}})
            await self.channel_layer.group_add(ROOM, self.channel_name)
            await self.share({'type': 'join', **players[self.pid]})
            if self.admin:
                await self.send_json({'type': 'admin', 'ok': True})
        elif self.pid not in players:
            return
        elif kind == 'court' and match.join(self.pid, data.get('team'), str(data.get('mode'))):
            await self.share_match()
            self.final_whistle = asyncio.create_task(self.finish(match.current))
        elif kind == 'court':
            await self.share_match()
        elif (kind == 'quit' and match.leave(self.pid)) or (kind == 'take' and match.take(self.pid)) or (kind == 'score' and match.score(self.pid, data.get('points'))):
            await self.share_match()
        elif kind == 'ball' and match.current and match.current['owner'] == self.pid:
            p = data.get('p')
            if isinstance(p, list) and len(p) == 3 and all(isinstance(v, (int, float)) and math.isfinite(v) for v in p):
                await self.share({'type': 'ball', 'p': p, 'held': bool(data.get('held'))})
        elif kind == 'auth' and not too_fast(self.signins, 10, 60):
            self.user = await database_sync_to_async(account_for)(str(data.get('token', '')))
            if self.user:
                old = user_connections.get(self.user.id)
                if old and old != self.channel_name:
                    await self.channel_layer.send(old, {'type': 'replaced'})
                user_connections[self.user.id] = self.channel_name
        elif kind == 'bank':
            if self.user:
                lookup = data.get('action') in ('lookup', 'transfer')
                check = check_bank_lookup_limits if lookup else check_bank_action_limits
                allowed, _, message = await database_sync_to_async(check)(self.user.id)
                answer = await database_sync_to_async(bank.atm)(self.user, data) if allowed else {'ok': False, 'text': message}
            else:
                answer = {'ok': False, 'signin': True, 'text': 'Sign in to use the bank'}
            await self.send_json({'type': 'bank', **answer})
        elif kind == 'admin':
            await self.login(str(data.get('key', '')))
        elif kind in ('kick', 'ban', 'unban') and self.admin:
            await self.moderate(kind, str(data.get('name', '')).strip().lower())
        elif kind == 'door' and type(data.get('door')) is int and 0 <= data['door'] < 500:
            doors[data['door']] = {'open': data.get('open') is True, 'way': -1 if data.get('way') == -1 else 1}
            await self.share({'type': 'door', 'door': data['door'], **doors[data['door']]})
        elif kind == 'look':
            players[self.pid]['look'] = colours(data.get('look'))
            await self.share({'type': 'look', 'look': players[self.pid]['look']})
        elif kind == 'move':
            players[self.pid].update(position(data))
            await self.share({'type': 'move', **position(data)})
        elif kind == 'chat' and (text := str(data.get('text', '')).strip()[:200]) and not too_fast(self.chats, 5, 10):
            await self.share({'type': 'chat', 'name': players[self.pid]['name'], 'text': text}, echo=True)

    async def share_match(self):
        await self.share({'type': 'match', 'match': match.view()}, echo=True)

    async def finish(self, started):
        await asyncio.sleep(match.LENGTH)
        if match.current is started:
            match.current = None
            await self.share_match()

    async def login(self, key):
        self.admin = self.claim_owner(players[self.pid]['name'], key)
        await self.send_json({'type': 'admin', 'ok': self.admin})
        self.tries += not self.admin
        if self.tries >= 5:
            await self.close(code=4001)

    def claim_owner(self, name, key):
        misses = owner_misses[self.ip]
        while misses and time.monotonic() - misses[0] >= 900:
            misses.popleft()
        if len(misses) >= 5:
            return False
        found = is_owner(name, key)
        if key and not found:
            misses.append(time.monotonic())
        return found

    async def moderate(self, kind, name):
        if kind == 'unban':
            banned.clear()
            return await self.send_json({'type': 'notice', 'text': 'Everyone is unbanned'})
        found = [pid for pid, p in players.items() if p['name'].lower() == name and pid != self.pid]
        for pid in found:
            channel, device = seats[pid]
            if kind == 'ban':
                banned.add(device)
            await self.channel_layer.send(channel, {'type': 'removed', 'banned': kind == 'ban'})
        await self.send_json({'type': 'notice', 'text': f'Removed {len(found)}' if found else 'Nobody has that name'})

    async def removed(self, event):
        await self.send_json({'type': 'removed', 'banned': event['banned']})
        await self.close()

    async def replaced(self, event):
        await self.close(code=4003)

    async def share(self, message, echo=False):
        await self.channel_layer.group_send(ROOM, {'type': 'relay', 'echo': echo, 'message': {**message, 'id': self.pid}})

    async def relay(self, event):
        if event['echo'] or event['message']['id'] != self.pid:
            await self.send_json(event['message'])


def too_fast(stamps, limit, seconds):
    now = time.monotonic()
    while stamps and now - stamps[0] >= seconds:
        stamps.popleft()
    if len(stamps) >= limit:
        return True
    stamps.append(now)
    return False


def account_for(token):
    found = Token.objects.select_related('user').filter(key=token, user__is_active=True).first()
    return found.user if found else None


def position(data):
    spot = {k: data[k] for k in ('x', 'y', 'z', 'r') if isinstance(data.get(k), (int, float)) and math.isfinite(data[k])}
    if data.get('a') in ANIMATIONS:
        spot['a'] = data['a']
    if 'p' in data:
        spot['p'] = posture(data['p'])
    return spot


def numbers(value, size):
    return isinstance(value, list) and len(value) == size and all(
        isinstance(v, (int, float)) and math.isfinite(v) for v in value)


# A basketball pose is passed on to everyone, so only the expected shape gets through
def posture(pose):
    try:
        bones = {name: pose['b'][name] for name in BONES if name in pose['b']}
        hands = [[side, at] for side, at in pose['hands'][:2] if side in ('R', 'L')]
        ball = pose.get('ball')
        if not numbers([pose['w'], pose['h']], 2) or not all(numbers(v, 2) for v in bones.values()):
            return None
        if not all(numbers(at, 3) for _, at in hands) or not (ball is None or numbers(ball, 3)):
            return None
        return {'w': pose['w'], 'h': pose['h'], 'b': bones, 'hands': hands, 'ball': ball}
    except (KeyError, TypeError, ValueError):
        return None


def colours(look):
    if not isinstance(look, dict):
        return {}
    return {str(k)[:30]: v for k, v in list(look.items())[:8] if isinstance(v, str) and re.fullmatch('#[0-9a-fA-F]{6}|[a-z]{1,12}', v)}


def is_owner(name, key):
    secret, owner = settings.ADMIN_KEY, settings.ADMIN_NAME
    return bool(secret and owner) and name.lower() == owner.lower() and hmac.compare_digest(key.encode(), secret.encode())
