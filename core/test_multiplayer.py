from asgiref.sync import async_to_sync
from channels.testing import WebsocketCommunicator
from django.test import SimpleTestCase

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
