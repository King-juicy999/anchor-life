from asgiref.sync import async_to_sync
from channels.testing import WebsocketCommunicator
from django.test import SimpleTestCase, override_settings

from game.asgi import application


class CampusTests(SimpleTestCase):
    def test_students_see_move_chat_and_leave(self):
        async_to_sync(self.visit)()

    async def visit(self):
        ada, ben = [WebsocketCommunicator(application, '/ws/world/') for _ in range(2)]
        for socket, name in ((ada, 'Ada'), (ben, 'Ben')):
            await socket.connect()
            await socket.send_json_to({'type': 'join', 'name': name, 'x': 1})
            welcome = await socket.receive_json_from()
        self.assertEqual([p['name'] for p in welcome['players'].values()], ['Ada'])
        self.assertEqual((await ada.receive_json_from())['name'], 'Ben')

        await ben.send_to(text_data='not json')
        await ben.send_json_to({'type': 'move', 'x': 5, 'z': 'far'})
        moved = await ada.receive_json_from()
        self.assertEqual((moved['x'], 'z' in moved), (5, False))

        await ben.send_json_to({'type': 'chat', 'text': ' hello '})
        self.assertEqual((await ada.receive_json_from())['text'], 'hello')
        await ben.disconnect()
        self.assertEqual((await ada.receive_json_from())['type'], 'leave')
        await ada.disconnect()

    @override_settings(ADMIN_KEY='open-sesame')
    def test_only_an_admin_can_ban(self):
        async_to_sync(self.moderate)()

    async def join(self, name, device):
        socket = WebsocketCommunicator(application, '/ws/world/')
        await socket.connect()
        await socket.send_json_to({'type': 'join', 'name': name, 'device': device, 'look': {'SkinTone': 'red'}})
        return socket, await socket.receive_json_from()

    async def moderate(self):
        boss, _ = await self.join('Boss', 'a')
        troll, welcome = await self.join('Troll', 'b')
        self.assertNotIn('device', str(welcome))
        await boss.receive_json_from()

        await troll.send_json_to({'type': 'ban', 'name': 'Boss'})
        await troll.send_json_to({'type': 'admin', 'key': 'guess'})
        self.assertFalse((await troll.receive_json_from())['ok'])

        await boss.send_json_to({'type': 'admin', 'key': 'open-sesame'})
        self.assertTrue((await boss.receive_json_from())['ok'])
        await boss.send_json_to({'type': 'ban', 'name': 'troll'})
        self.assertTrue((await troll.receive_json_from())['banned'])
        await troll.disconnect()

        again, answer = await self.join('New name', 'b')
        self.assertEqual(answer, {'type': 'removed', 'banned': True})
        await boss.disconnect()
