import json
import math
from uuid import uuid4

from channels.generic.websocket import AsyncJsonWebsocketConsumer

ROOM = 'campus'
MAX_PLAYERS = 50
players = {}  # who is online right now, kept in memory on one server


class CampusConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        # The server picks the id, so nobody can pretend to be another player
        self.pid = uuid4().hex[:8]
        await self.accept()
        if len(players) >= MAX_PLAYERS:
            await self.close(code=4000)

    async def disconnect(self, code):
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
        kind = data.get('type')
        if kind == 'join' and self.pid not in players:
            players[self.pid] = {'name': str(data.get('name') or 'Student')[:20], 'x': 0, 'y': 0, 'z': 0, 'r': 0}
            players[self.pid].update(position(data))
            await self.send_json({'type': 'welcome', 'players': {k: v for k, v in players.items() if k != self.pid}})
            await self.channel_layer.group_add(ROOM, self.channel_name)
            await self.share({'type': 'join', **players[self.pid]})
        elif self.pid not in players:
            return
        elif kind == 'move':
            players[self.pid].update(position(data))
            await self.share({'type': 'move', **position(data)})
        elif kind == 'chat' and (text := str(data.get('text', '')).strip()[:200]):
            await self.share({'type': 'chat', 'name': players[self.pid]['name'], 'text': text}, echo=True)

    async def share(self, message, echo=False):
        await self.channel_layer.group_send(ROOM, {'type': 'relay', 'echo': echo, 'message': {**message, 'id': self.pid}})

    async def relay(self, event):
        if event['echo'] or event['message']['id'] != self.pid:
            await self.send_json(event['message'])


def position(data):
    return {k: data[k] for k in ('x', 'y', 'z', 'r') if isinstance(data.get(k), (int, float)) and math.isfinite(data[k])}
