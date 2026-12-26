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

    def test_others_see_your_character_and_pose(self):
        async_to_sync(self.dress)()

    async def dress(self):
        ada, ben = [WebsocketCommunicator(application, '/ws/world/') for _ in range(2)]
        await ada.connect()
        await ada.send_json_to({'type': 'join', 'name': 'Ada', 'character': 'female', 'a': 'Sit'})
        await ada.receive_json_from()
        await ben.connect()
        await ben.send_json_to({'type': 'join', 'name': 'Ben', 'character': 'robot', 'a': 'Fly'})
        seen = next(iter((await ben.receive_json_from())['players'].values()))
        self.assertEqual((seen['character'], seen['a']), ('female', 'Sit'))
        joined = await ada.receive_json_from()
        self.assertEqual((joined['character'], 'a' in joined), ('male', False))
        await ben.disconnect()
        await ada.disconnect()

    @override_settings(ADMIN_KEY='open-sesame', ADMIN_NAME='Boss')
    def test_only_an_admin_can_ban(self):
        async_to_sync(self.moderate)()

    async def join(self, name, device, key=''):
        socket = WebsocketCommunicator(application, '/ws/world/')
        await socket.connect()
        await socket.send_json_to({'type': 'join', 'name': name, 'device': device, 'key': key, 'look': {'SkinTone': 'red'}})
        return socket, await socket.receive_json_from()

    async def moderate(self):
        boss, _ = await self.join('Boss', 'a', 'open-sesame')
        self.assertTrue((await boss.receive_json_from())['ok'])
        troll, welcome = await self.join('Troll', 'b')
        self.assertNotIn('device', str(welcome))
        await boss.receive_json_from()

        await troll.send_json_to({'type': 'ban', 'name': 'Boss'})
        await troll.send_json_to({'type': 'admin', 'key': 'guess'})
        self.assertFalse((await troll.receive_json_from())['ok'])

        await boss.send_json_to({'type': 'ban', 'name': 'troll'})
        self.assertTrue((await troll.receive_json_from())['banned'])
        await troll.disconnect()

        again, answer = await self.join('New name', 'b')
        self.assertEqual(answer, {'type': 'removed', 'banned': True})
        await boss.disconnect()

    def test_a_one_on_one_match(self):
        async_to_sync(self.play)()

    async def latest(self, socket):
        while (message := await socket.receive_json_from())['type'] != 'match':
            pass
        return message['match']

    async def play(self):
        home, first = await self.join('Home', 'h')
        away, second = await self.join('Away', 'w')
        await home.send_json_to({'type': 'court', 'team': 0, 'mode': '1v1'})
        self.assertFalse((await self.latest(away))['live'])
        await away.send_json_to({'type': 'court', 'team': 1})
        self.assertEqual((await self.latest(away))['owner'], first['you'])
        await away.send_json_to({'type': 'score', 'points': 3})  # not holding the ball
        await away.send_json_to({'type': 'take'})
        self.assertEqual((await self.latest(away))['score'], [0, 0])
        await away.send_json_to({'type': 'score', 'points': 2})
        self.assertEqual((await self.latest(away))['score'], [0, 2])
        await home.disconnect()
        self.assertIsNone(await self.latest(away))
        await away.disconnect()

    @override_settings(ADMIN_KEY='open-sesame', ADMIN_NAME='Boss')
    def test_the_owner_name_is_reserved(self):
        async_to_sync(self.impersonate)()

    async def impersonate(self):
        first, _ = await self.join('First', 'x')
        fake, _ = await self.join('boss', 'y')
        self.assertEqual((await first.receive_json_from())['name'], 'Student')
        await fake.send_json_to({'type': 'admin', 'key': 'open-sesame'})
        self.assertFalse((await fake.receive_json_from())['ok'])
        await first.disconnect()
        await fake.disconnect()
