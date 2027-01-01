from channels.testing import WebsocketCommunicator
from django.contrib.auth.models import User
from django.test import TestCase, TransactionTestCase
from rest_framework.authtoken.models import Token

from . import bank, consumers
from .models import BankAccount, Wallet
from .wallet import credit


def student(username, free=50_000):
    user = User.objects.create_user(username, password='campus-pass-123')
    Wallet.objects.create(user=user, free_balance=free)
    return user


def balance(user):
    return Wallet.objects.get(user=user).total_balance()


class AtmTests(TestCase):
    def setUp(self):
        self.ada, self.bayo = student('ada'), student('bayo')
        self.ask(self.ada, 'setpin')

    def ask(self, user, action, pin='1234', **more):
        return bank.atm(user, {'action': action, 'pin': pin, **more})

    def test_new_account_has_no_free_cash(self):
        self.assertEqual(self.ask(self.ada, 'login')['cash'], 0)

    def test_withdrawal_shows_and_saves_the_new_balance(self):
        reply = self.ask(self.ada, 'withdraw', amount=1_000)
        self.assertEqual((reply['balance'], reply['cash'], balance(self.ada)), (49_000, 1_000, 49_000))

    def test_withdrawal_limits(self):
        self.assertFalse(self.ask(self.ada, 'withdraw', amount=20_500)['ok'])
        self.assertFalse(self.ask(self.ada, 'withdraw', amount=700)['ok'])
        credit(Wallet.objects.get(user=self.ada), 100_000, 'earned')
        for _ in range(5):
            self.assertTrue(self.ask(self.ada, 'withdraw', amount=20_000)['ok'])
        self.assertFalse(self.ask(self.ada, 'withdraw', amount=500)['ok'])

    def test_fcmb_machine_charges_a_fee(self):
        self.assertEqual(self.ask(self.ada, 'withdraw', amount=1_000, bank='fcmb')['balance'], 48_900)

    def test_three_wrong_pins_block_the_card(self):
        for _ in range(3):
            reply = self.ask(self.ada, 'balance', pin='0000')
        self.assertTrue(reply['blocked'])
        self.assertFalse(self.ask(self.ada, 'balance')['ok'])

    def test_setpin_cannot_skip_the_pin(self):
        reply = self.ask(self.ada, 'setpin', pin='0000')
        self.assertFalse(reply['ok'])
        self.assertNotIn('balance', reply)

    def test_pin_is_not_stored_as_typed(self):
        self.assertNotEqual(BankAccount.objects.get(user=self.ada).pin, '1234')

    def test_transfer_of_earned_money(self):
        credit(Wallet.objects.get(user=self.ada), 5_000, 'earned')
        number = bank.number_of(self.bayo)
        self.assertEqual(self.ask(self.ada, 'transfer', to=number, amount=5_000)['balance'], 50_000)
        self.assertEqual(balance(self.bayo), 55_000)
        self.assertFalse(self.ask(self.ada, 'transfer', to=number, amount=-5)['ok'])

    def test_opening_money_cannot_be_transferred(self):
        reply = self.ask(self.ada, 'transfer', to=bank.number_of(self.bayo), amount=500)
        self.assertEqual(reply['text'], 'Your opening money cannot be transferred')
        self.assertEqual(balance(self.bayo), 50_000)


class AtmSocketTests(TransactionTestCase):
    async def test_bank_needs_a_valid_token(self):
        user = await User.objects.acreate(username='ada')
        token = await Token.objects.acreate(user=user, key=Token.generate_key())
        socket = WebsocketCommunicator(consumers.CampusConsumer.as_asgi(), '/ws/world/')
        await socket.connect()
        await socket.send_json_to({'type': 'join', 'name': 'ada'})
        await socket.receive_json_from()

        await socket.send_json_to({'type': 'bank', 'action': 'card'})
        self.assertTrue((await socket.receive_json_from())['signin'])
        await socket.send_json_to({'type': 'auth', 'token': token.key})
        await socket.send_json_to({'type': 'bank', 'action': 'card'})
        self.assertEqual((await socket.receive_json_from())['name'], 'ada')
        await socket.send_json_to({'type': 'auth', 'token': ''})
        await socket.send_json_to({'type': 'bank', 'action': 'card'})
        self.assertTrue((await socket.receive_json_from())['signin'])
        await socket.disconnect()
