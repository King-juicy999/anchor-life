import os
from datetime import timedelta
from unittest.mock import patch

from channels.testing import WebsocketCommunicator
from django.contrib.auth.models import User
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from . import consumers, limits
from .models import RateLimit, Wallet

PASSWORD = 'Campus-walk-2027'


def clear_memory():
    limits.blocked.clear()
    consumers.owner_misses.clear()
    consumers.user_connections.clear()
    consumers.players.clear()
    consumers.seats.clear()


def later(**delta):
    moment = timezone.now() + timedelta(**delta)
    return patch('django.utils.timezone.now', return_value=moment)


class LimiterTests(TestCase):
    def setUp(self):
        clear_memory()

    def hit(self, times, key, limit=3, window=60, block=False):
        return [limits.check_rate_limit(key, limit, window, block)[0] for _ in range(times)]

    def test_allows_up_to_the_limit(self):
        self.assertEqual(self.hit(5, 'user:a'), [True, True, True, False, False])

    def test_a_waiting_key_opens_again_after_its_window(self):
        self.hit(4, 'email:a')
        with later(seconds=61):
            self.assertEqual(self.hit(1, 'email:a'), [True])

    def test_blocks_grow_from_one_hour(self):
        waits = []
        for day in range(3):
            with later(days=day):
                self.hit(3, 'ip:a', block=True)
                waits.append(limits.check_rate_limit('ip:a', 3, 60, True)[1])
        self.assertEqual(waits, [3600, 7200, 14400])

    def test_blocks_start_again_after_seven_clean_days(self):
        self.hit(4, 'ip:a', block=True)
        with later(days=9):
            self.hit(3, 'ip:a', block=True)
            self.assertEqual(limits.check_rate_limit('ip:a', 3, 60, True)[1], 3600)

    def test_a_blocked_key_costs_no_query(self):
        self.hit(4, 'ip:a', block=True)
        with self.assertNumQueries(0):
            self.hit(5, 'ip:a', block=True)

    def test_idle_rows_are_removed(self):
        self.hit(1, 'ip:old')
        limits.last_cleanup = None
        with later(days=8):
            self.hit(1, 'ip:new')
        self.assertFalse(RateLimit.objects.filter(key='ip:old').exists())


class CodeLimitTests(TestCase):
    def setUp(self):
        clear_memory()

    def send(self, email, ip):
        return limits.check_send_code_limits(email, ip)[0]

    def test_one_email_is_limited_whatever_the_address(self):
        sent = []
        for minute in range(5):
            with later(minutes=minute * 2):
                sent.append(self.send('a.b@student.aul.edu.ng', f'10.0.0.{minute}'))
        self.assertEqual(sent, [True, True, True, False, False])

    def test_no_resend_within_a_minute(self):
        self.assertTrue(self.send('a.b@student.aul.edu.ng', '10.0.0.1'))
        self.assertFalse(self.send('a.b@student.aul.edu.ng', '10.0.0.1'))

    @patch('core.limits.send_alert_email')
    def test_the_overall_cap_stops_sending_and_alerts_once(self, alert):
        sent = [self.send(f'n{i}.x@student.aul.edu.ng', f'10.1.{i}.1') for i in range(105)]
        self.assertEqual(sum(sent), 100)
        alert.assert_called_once()


class ApiLimitTests(APITestCase):
    def setUp(self):
        clear_memory()
        self.user = User.objects.create_user('tola', password=PASSWORD)
        Wallet.objects.create(user=self.user)

    def login(self, password, **extra):
        return self.client.post('/api/auth/login/', {'username': 'tola', 'password': password}, format='json', **extra)

    def test_guessing_is_blocked_even_with_a_faked_forwarded_header(self):
        codes = [self.login('wrong', HTTP_X_FORWARDED_FOR=f'10.2.0.{i}').status_code for i in range(8)]
        self.assertEqual(codes, [401] * 5 + [429] * 3)

    def test_guessing_from_changing_addresses_is_capped_for_the_account(self):
        with patch.dict(os.environ, {'RENDER': 'true'}):
            codes = [self.login('wrong', HTTP_CF_CONNECTING_IP=f'10.3.0.{i}').status_code for i in range(25)]
        self.assertEqual(codes.count(401), 20)

    def test_successful_sign_ins_are_never_counted(self):
        self.assertEqual({self.login(PASSWORD).status_code for _ in range(12)}, {200})

    def test_signed_in_requests_are_limited_per_user(self):
        token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
        codes = [self.client.get('/api/wallet/').status_code for _ in range(122)]
        self.assertEqual(codes, [200] * 120 + [429] * 2)

    def test_rules_need_a_signed_in_user(self):
        self.assertEqual(self.client.get('/api/sports/rules/').status_code, 401)

    def test_admin_sign_in_is_limited(self):
        codes = [self.client.post('/admin/login/', {'username': 'x', 'password': 'y'}).status_code for _ in range(7)]
        self.assertEqual(codes, [200] * 5 + [429] * 2)


@override_settings(ADMIN_KEY='secret-key', ADMIN_NAME='William')
class SocketLimitTests(TransactionTestCase):
    def setUp(self):
        clear_memory()
        self.addCleanup(clear_memory)

    async def open(self):
        socket = WebsocketCommunicator(consumers.CampusConsumer.as_asgi(), '/ws/world/')
        await socket.connect()
        return socket

    async def read(self, socket, kind):
        while (message := await socket.receive_json_from())['type'] != kind:
            pass
        return message

    async def join(self, name='Tola', **extra):
        socket = await self.open()
        await socket.send_json_to({'type': 'join', 'name': name, 'device': name, **extra})
        await self.read(socket, 'welcome')
        return socket

    async def test_many_students_can_join_from_one_address(self):
        sockets = [await self.join(f'S{i}') for i in range(25)]
        for socket in sockets:
            await socket.disconnect()

    async def test_the_owner_key_cannot_be_guessed_by_reconnecting(self):
        for _ in range(5):
            socket = await self.join('William', key='guess')
            await socket.disconnect()
        socket = await self.join('William', key='secret-key')
        await socket.send_json_to({'type': 'admin', 'key': 'secret-key'})
        self.assertFalse((await self.read(socket, 'admin'))['ok'])
        await socket.disconnect()

    async def test_a_second_sign_in_replaces_the_first(self):
        user = await User.objects.acreate(username='tola')
        token = await Token.objects.acreate(user=user)
        first, second = await self.join('One'), await self.join('Two')
        for socket in (first, first, second):
            await socket.send_json_to({'type': 'auth', 'token': token.key})
            await socket.receive_nothing()
        while (output := await first.receive_output())['type'] != 'websocket.close':
            pass
        self.assertEqual(output['code'], 4003)
        await first.disconnect()
        await second.disconnect()
