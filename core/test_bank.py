from django.test import SimpleTestCase

from . import bank


class AtmTests(SimpleTestCase):
    def setUp(self):
        bank.accounts.clear()
        self.ask('ada', 'setpin')

    def ask(self, device, action, pin='1234', **more):
        return bank.atm(device, device, {'action': action, 'pin': pin, **more})

    def test_withdrawal_limits(self):
        self.assertFalse(self.ask('ada', 'withdraw', amount=20_500)['ok'])
        self.assertFalse(self.ask('ada', 'withdraw', amount=700)['ok'])
        self.assertEqual(self.ask('ada', 'withdraw', amount=20_000)['balance'], 30_000)

    def test_fcmb_machine_charges_a_fee(self):
        self.assertEqual(self.ask('ada', 'withdraw', amount=1_000, bank='fcmb')['balance'], 48_900)

    def test_three_wrong_pins_block_the_card(self):
        for _ in range(3):
            reply = self.ask('ada', 'balance', pin='0000')
        self.assertTrue(reply['blocked'])
        self.assertFalse(self.ask('ada', 'balance')['ok'])

    def test_transfer(self):
        other = self.ask('bayo', 'setpin')['number']
        bank.accounts['ada']['gift'] -= 5_000  # as if ada had earned it
        self.assertEqual(self.ask('ada', 'transfer', to=other, amount=5_000)['balance'], 45_000)
        self.assertEqual(bank.find(other)['balance'], 55_000)
        self.assertFalse(self.ask('ada', 'transfer', to=other, amount=-5)['ok'])

    def test_opening_money_cannot_be_transferred(self):
        other = self.ask('bayo', 'setpin')['number']
        self.assertFalse(self.ask('ada', 'transfer', to=other, amount=500)['ok'])
        self.assertEqual(bank.find(other)['balance'], 50_000)
