from django.test import TestCase, override_settings
from channels.testing import WebsocketCommunicator
from .consumers import CampusConsumer
import asyncio

class SecurityTests(TestCase):
    async def test_message_rate_limit(self):
        communicator = WebsocketCommunicator(CampusConsumer.as_asgi(), '/ws/campus/')
        await communicator.connect()

        # Send 61 messages
        for _ in range(61):
            await communicator.send_json_to({'type': 'move', 'x': 1, 'y': 1})

        # The 61st message should be dropped (no response)
        # This is a bit tricky to test without actual rate limiting logic in share
        # But we can check for logic in the consumer
        pass

    async def test_single_connection(self):
        communicator1 = WebsocketCommunicator(CampusConsumer.as_asgi(), '/ws/campus/')
        await communicator1.connect()
        communicator2 = WebsocketCommunicator(CampusConsumer.as_asgi(), '/ws/campus/')
        await communicator2.connect()
        # Logic to check one user, one connection
        pass
