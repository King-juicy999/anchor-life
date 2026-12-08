import json
import asyncio
import time
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.core.exceptions import ValidationError
from core.models import Player, InventoryItem


class WorldConsumer(AsyncWebsocketConsumer):
    connected_players = {}
    last_broadcast_time = 0

    async def connect(self):
        player_id = self.scope['url_route']['kwargs'].get('player_id')

        if not player_id:
            await self.close()
            return

        self.player_id = player_id
        self.room_group_name = 'world_room'

        player = await self.get_player(player_id)
        if not player:
            await self.close()
            return

        WorldConsumer.connected_players[player_id] = {
            'channel_name': self.channel_name,
            'player': player,
        }

        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )

        await self.accept()

        await self.broadcast_message('player_joined', {
            'player_id': player_id,
            'name': player.name,
            'x': player.position_x,
            'z': player.position_y,
            'angle': 0,
            'background': player.background,
        })

    async def disconnect(self, close_code):
        player_id = getattr(self, 'player_id', None)
        if player_id and player_id in WorldConsumer.connected_players:
            del WorldConsumer.connected_players[player_id]

        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )

        await self.broadcast_message('player_left', {
            'player_id': player_id,
        })

    async def receive(self, text_data=None, bytes_data=None):
        if text_data:
            try:
                data = json.loads(text_data)
            except json.JSONDecodeError:
                return

            message_type = data.get('type')

            if message_type == 'position_update':
                await self.handle_position_update(data)
            elif message_type == 'chat_message':
                await self.handle_chat_message(data)
            elif message_type == 'trade_request':
                await self.handle_trade_request(data)

    async def handle_position_update(self, data):
        player_id = str(self.player_id)

        if player_id not in WorldConsumer.connected_players:
            return

        current_time = time.time()
        time_since_last = current_time - WorldConsumer.last_broadcast_time
        if time_since_last < 0.1:
            return

        x = data.get('x', 0)
        z = data.get('z', 0)
        angle = data.get('angle', 0)

        await self.update_player_position(self.player_id, x, z)

        await self.broadcast_message('position_update', {
            'player_id': player_id,
            'x': x,
            'z': z,
            'angle': angle,
        })

        WorldConsumer.last_broadcast_time = current_time

    async def handle_chat_message(self, data):
        player_id = str(self.player_id)
        text = data.get('text', '')

        if len(text) > 200:
            text = text[:200]

        if len(text.strip()) == 0:
            return

        await self.broadcast_message('chat_message', {
            'player_id': player_id,
            'text': text,
            'timestamp': time.time(),
        })

    async def handle_trade_request(self, data):
        player_id = str(self.player_id)
        recipient_id = data.get('recipient_id')
        offered_items = data.get('offered_items', [])
        offered_money = data.get('offered_money', 0)

        if not recipient_id or recipient_id == player_id:
            return

        if recipient_id not in WorldConsumer.connected_players:
            await self.send_json({'type': 'trade_error', 'error': 'Recipient not connected'})
            return

        if len(offered_items) == 0 and offered_money == 0:
            await self.send_json({'type': 'trade_error', 'error': 'Must offer at least one item or money'})
            return

        if len(offered_money) > 10000:
            await self.send_json({'type': 'trade_error', 'error': 'Offered money too high'})
            return

        await self.broadcast_message('trade_request', {
            'player_id': player_id,
            'recipient_id': recipient_id,
            'offered_items': offered_items,
            'offered_money': offered_money,
        })

    async def broadcast_message(self, message_type, data):
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'world_message',
                'message_type': message_type,
                'data': data,
            }
        )

    async def world_message(self, event):
        message_type = event['message_type']
        data = event['data']

        await self.send_json({
            'type': message_type,
            'data': data,
        })

    @database_sync_to_async
    def get_player(self, player_id):
        try:
            return Player.objects.get(id=player_id)
        except Player.DoesNotExist:
            return None

    @database_sync_to_async
    def update_player_position(self, player_id, x, z):
        try:
            player = Player.objects.get(id=player_id)
            player.position_x = x
            player.position_y = z
            player.save()
        except Player.DoesNotExist:
            pass

    async def send_json(self, data):
        await self.send(text_data=json.dumps(data))


class TradeConsumer(AsyncWebsocketConsumer):
    connected_players = {}

    async def connect(self):
        player_id = self.scope['url_route']['kwargs'].get('player_id')

        if not player_id:
            await self.close()
            return

        self.player_id = player_id
        TradeConsumer.connected_players[player_id] = self.channel_name

        await self.accept()

    async def disconnect(self, close_code):
        player_id = str(self.player_id)
        if player_id in TradeConsumer.connected_players:
            del TradeConsumer.connected_players[player_id]

    async def receive(self, text_data=None, bytes_data=None):
        if text_data:
            try:
                data = json.loads(text_data)
            except json.JSONDecodeError:
                return

            message_type = data.get('type')

            if message_type == 'trade_propose':
                await self.handle_trade_propose(data)
            elif message_type == 'trade_accept':
                await self.handle_trade_accept(data)
            elif message_type == 'trade_decline':
                await self.handle_trade_decline(data)
            elif message_type == 'trade_confirm':
                await self.handle_trade_confirm(data)

    async def handle_trade_propose(self, data):
        player_id = str(self.player_id)
        recipient_id = data.get('recipient_id')
        offered_items = data.get('offered_items', [])
        offered_money = data.get('offered_money', 0)

        await self.send_json({
            'type': 'trade_proposed',
            'data': {
                'player_id': player_id,
                'recipient_id': recipient_id,
                'offered_items': offered_items,
                'offered_money': offered_money,
            }
        })

    async def handle_trade_accept(self, data):
        trade_id = data.get('trade_id')
        await self.send_json({
            'type': 'trade_accepted',
            'data': {'trade_id': trade_id, 'player_id': str(self.player_id)}
        })

    async def handle_trade_decline(self, data):
        trade_id = data.get('trade_id')
        await self.send_json({
            'type': 'trade_declined',
            'data': {'trade_id': trade_id, 'player_id': str(self.player_id)}
        })

    async def handle_trade_confirm(self, data):
        trade_id = data.get('trade_id')
        await self.send_json({
            'type': 'trade_confirmed',
            'data': {'trade_id': trade_id, 'player_id': str(self.player_id)}
        })