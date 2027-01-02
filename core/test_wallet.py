from decimal import Decimal
from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient
from .models import Wallet, Transaction
from .wallet import credit, debit, transfer, WalletError, BACKGROUND_ALLOCATION

from .limits import blocked

class WalletServiceTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='testuser', password='TestPass123!')

    def test_credit_adds_to_balance(self):
        wallet = Wallet.objects.create(user=self.user)
        credit(wallet, Decimal('100.00'), 'free')
        wallet.refresh_from_db()
        self.assertEqual(wallet.free_balance, Decimal('100.00'))

    def test_credit_earned_and_bought(self):
        wallet = Wallet.objects.create(user=self.user)
        credit(wallet, Decimal('50.00'), 'earned')
        credit(wallet, Decimal('75.50'), 'bought')
        wallet.refresh_from_db()
        self.assertEqual(wallet.earned_balance, Decimal('50.00'))
        self.assertEqual(wallet.bought_balance, Decimal('75.50'))

    def test_credit_with_reference(self):
        wallet = Wallet.objects.create(user=self.user)
        credit(wallet, Decimal('100.00'), 'free', reference='tx-001')
        tx = wallet.transactions.get(reference='tx-001')
        self.assertEqual(tx.amount, Decimal('100.00'))
        self.assertEqual(tx.credit, Decimal('100.00'))

    def test_credit_duplicate_reference_same_wallet_same_coin_type(self):
        wallet = Wallet.objects.create(user=self.user)
        credit(wallet, Decimal('100.00'), 'free', reference='tx-001')
        with self.assertRaises(WalletError):
            credit(wallet, Decimal('50.00'), 'free', reference='tx-001')

    def test_credit_duplicate_reference_same_wallet_different_coin_type(self):
        wallet = Wallet.objects.create(user=self.user)
        credit(wallet, Decimal('100.00'), 'free', reference='tx-002')
        with self.assertRaises(WalletError):
            credit(wallet, Decimal('50.00'), 'earned', reference='tx-002')

    def test_credit_duplicate_reference_different_wallets_same_coin_type(self):
        wallet1 = Wallet.objects.create(user=self.user)
        user2 = User.objects.create_user(username='user2', password='TestPass123!')
        wallet2 = Wallet.objects.create(user=user2)
        credit(wallet1, Decimal('100.00'), 'free', reference='tx-003')
        with self.assertRaises(WalletError):
            credit(wallet2, Decimal('50.00'), 'free', reference='tx-003')

    def test_credit_duplicate_reference_different_wallets_different_coin_type(self):
        wallet1 = Wallet.objects.create(user=self.user)
        user2 = User.objects.create_user(username='user2', password='TestPass123!')
        wallet2 = Wallet.objects.create(user=user2)
        credit(wallet1, Decimal('100.00'), 'free', reference='tx-004')
        with self.assertRaises(WalletError):
            credit(wallet2, Decimal('50.00'), 'earned', reference='tx-004')

    def test_debit_creates_multiple_transactions_with_same_reference(self):
        wallet = Wallet.objects.create(user=self.user)
        wallet.free_balance = Decimal('100.00')
        wallet.earned_balance = Decimal('200.00')
        wallet.save()

        debit(wallet, Decimal('150.00'), reference='tx-split')

        wallet.refresh_from_db()
        self.assertEqual(wallet.free_balance, Decimal('0.00'))
        self.assertEqual(wallet.earned_balance, Decimal('150.00'))

        transactions = list(wallet.transactions.filter(reference='tx-split'))
        self.assertEqual(len(transactions), 2)
        coin_types = {t.coin_type for t in transactions}
        self.assertEqual(coin_types, {'free', 'earned'})

    def test_credit_invalid_coin_type_raises_error(self):
        wallet = Wallet.objects.create(user=self.user)
        with self.assertRaises(WalletError):
            credit(wallet, Decimal('100.00'), 'invalid')

    def test_credit_negative_amount_raises_error(self):
        wallet = Wallet.objects.create(user=self.user)
        with self.assertRaises(WalletError):
            credit(wallet, Decimal('-50.00'), 'free')

    def test_debit_uses_free_then_earned_then_bought(self):
        wallet = Wallet.objects.create(user=self.user)
        wallet.free_balance = Decimal('100.00')
        wallet.earned_balance = Decimal('200.00')
        wallet.bought_balance = Decimal('300.00')
        wallet.save()

        debit(wallet, Decimal('250.00'))
        wallet.refresh_from_db()
        self.assertEqual(wallet.free_balance, Decimal('0.00'))
        self.assertEqual(wallet.earned_balance, Decimal('50.00'))
        self.assertEqual(wallet.bought_balance, Decimal('300.00'))

    def test_debit_uses_all_three_balances(self):
        wallet = Wallet.objects.create(user=self.user)
        wallet.free_balance = Decimal('100.00')
        wallet.earned_balance = Decimal('200.00')
        wallet.bought_balance = Decimal('300.00')
        wallet.save()

        debit(wallet, Decimal('500.00'))
        wallet.refresh_from_db()
        self.assertEqual(wallet.free_balance, Decimal('0.00'))
        self.assertEqual(wallet.earned_balance, Decimal('0.00'))
        self.assertEqual(wallet.bought_balance, Decimal('100.00'))

    def test_debit_insufficient_funds_raises_error(self):
        wallet = Wallet.objects.create(user=self.user)
        wallet.free_balance = Decimal('50.00')
        wallet.save()

        with self.assertRaises(WalletError):
            debit(wallet, Decimal('100.00'))

    def test_transfer_uses_earned_then_bought(self):
        sender = User.objects.create_user(username='sender', password='pass123')
        recipient = User.objects.create_user(username='recipient', password='pass123')
        sender_wallet = Wallet.objects.create(user=sender)
        recipient_wallet = Wallet.objects.create(user=recipient)

        sender_wallet.free_balance = Decimal('1000.00')
        sender_wallet.earned_balance = Decimal('200.00')
        sender_wallet.bought_balance = Decimal('300.00')
        sender_wallet.save()
        recipient_wallet.save()

        transfer(sender_wallet, recipient_wallet, Decimal('400.00'))

        sender_wallet.refresh_from_db()
        recipient_wallet.refresh_from_db()

        self.assertEqual(sender_wallet.earned_balance, Decimal('0.00'))
        self.assertEqual(sender_wallet.bought_balance, Decimal('100.00'))
        self.assertEqual(recipient_wallet.earned_balance, Decimal('200.00'))
        self.assertEqual(recipient_wallet.bought_balance, Decimal('200.00'))

    def test_transfer_insufficient_earned_and_bought_raises_error(self):
        sender = User.objects.create_user(username='sender', password='pass123')
        recipient = User.objects.create_user(username='recipient', password='pass123')
        sender_wallet = Wallet.objects.create(user=sender)
        recipient_wallet = Wallet.objects.create(user=recipient)

        sender_wallet.free_balance = Decimal('1000.00')
        sender_wallet.earned_balance = Decimal('100.00')
        sender_wallet.save()
        recipient_wallet.save()

        with self.assertRaises(WalletError):
            transfer(sender_wallet, recipient_wallet, Decimal('200.00'))

    def test_free_coins_cannot_be_transferred(self):
        sender = User.objects.create_user(username='sender', password='pass123')
        recipient = User.objects.create_user(username='recipient', password='pass123')
        sender_wallet = Wallet.objects.create(user=sender)
        recipient_wallet = Wallet.objects.create(user=recipient)

        sender_wallet.free_balance = Decimal('500.00')
        sender_wallet.save()
        recipient_wallet.save()

        with self.assertRaises(WalletError):
            transfer(sender_wallet, recipient_wallet, Decimal('100.00'))

    def test_transfer_to_self_raises_error(self):
        user = User.objects.create_user(username='sender', password='pass123')
        wallet = Wallet.objects.create(user=user)
        wallet.earned_balance = Decimal('100.00')
        wallet.save()

        with self.assertRaises(WalletError):
            transfer(wallet, wallet, Decimal('50.00'))

    def test_wallet_balances_cannot_go_negative(self):
        wallet = Wallet.objects.create(user=self.user)
        wallet.free_balance = Decimal('-1.00')
        with self.assertRaises(Exception):
            wallet.save()

        wallet.earned_balance = Decimal('-1.00')
        with self.assertRaises(Exception):
            wallet.save()

        wallet.bought_balance = Decimal('-1.00')
        with self.assertRaises(Exception):
            wallet.save()

    def test_transfer_creates_multiple_transactions_with_same_reference(self):
        sender = User.objects.create_user(username='sender', password='pass123')
        recipient = User.objects.create_user(username='recipient', password='pass123')
        sender_wallet = Wallet.objects.create(user=sender)
        recipient_wallet = Wallet.objects.create(user=recipient)

        sender_wallet.earned_balance = Decimal('200.00')
        sender_wallet.bought_balance = Decimal('300.00')
        sender_wallet.save()
        recipient_wallet.save()

        transfer(sender_wallet, recipient_wallet, Decimal('400.00'), reference='tx-transfer')

        sender_wallet.refresh_from_db()
        recipient_wallet.refresh_from_db()

        sender_transactions = list(sender_wallet.transactions.filter(reference='tx-transfer'))
        recipient_transactions = list(recipient_wallet.transactions.filter(reference='tx-transfer'))

        self.assertEqual(len(sender_transactions), 2)
        self.assertEqual(len(recipient_transactions), 2)

        sender_coin_types = {t.coin_type for t in sender_transactions}
        recipient_coin_types = {t.coin_type for t in recipient_transactions}
        self.assertEqual(sender_coin_types, {'earned', 'bought'})
        self.assertEqual(recipient_coin_types, {'earned', 'bought'})


class WalletAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_register_creates_user_and_wallet(self):
        response = self.client.post('/api/auth/register/', {
            'username': 'newuser',
            'password': 'TestPass123!'
        }, format='json')

        self.assertEqual(response.status_code, 201)
        self.assertIn('token', response.data)
        self.assertIn('wallet', response.data)
        self.assertTrue(User.objects.filter(username='newuser').exists())

    def test_register_password_too_short(self):
        response = self.client.post('/api/auth/register/', {
            'username': 'shortpassuser',
            'password': 'short'
        }, format='json')

        self.assertEqual(response.status_code, 400)

    def test_register_returns_correct_background_allocation(self):
        response = self.client.post('/api/auth/register/', {
            'username': 'testuser_bg',
            'password': 'TestPass123!'
        }, format='json')

        self.assertEqual(response.status_code, 201)
        wallet = Wallet.objects.get(user__username='testuser_bg')
        valid_balances = [Decimal('50000'), Decimal('5000'), Decimal('10000')]
        self.assertIn(wallet.free_balance, valid_balances)

    def test_register_throttled(self):
        self.addCleanup(blocked.clear)
        for _ in range(30):
            self.client.post('/api/auth/register/', {
                'username': f'user{_}',
                'password': 'TestPass123!'
            }, format='json')
        last_response = self.client.post('/api/auth/register/', {
            'username': 'user_after_throttle',
            'password': 'TestPass123!'
        }, format='json')
        self.assertEqual(last_response.status_code, 429)

    def test_login_returns_token(self):
        user = User.objects.create_user(username='loginuser', password='TestPass123!')
        Wallet.objects.create(user=user)

        response = self.client.post('/api/auth/login/', {
            'username': 'loginuser',
            'password': 'TestPass123!'
        }, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertIn('token', response.data)

    def test_login_throttled(self):
        user = User.objects.create_user(username='throttleuser', password='TestPass123!')
        Wallet.objects.create(user=user)

        self.addCleanup(blocked.clear)
        for _ in range(5):
            self.client.post('/api/auth/login/', {
                'username': 'throttleuser',
                'password': 'wrongpass123'
            }, format='json')

        response = self.client.post('/api/auth/login/', {
            'username': 'throttleuser',
            'password': 'TestPass123!'
        }, format='json')
        self.assertEqual(response.status_code, 429)

    def test_login_invalid_credentials(self):
        response = self.client.post('/api/auth/login/', {
            'username': 'nonexistent',
            'password': 'wrongpass'
        }, format='json')

        self.assertEqual(response.status_code, 401)

    def test_wallet_detail_requires_auth(self):
        response = self.client.get('/api/wallet/')
        self.assertEqual(response.status_code, 401)

    def test_wallet_detail_returns_balance(self):
        user = User.objects.create_user(username='walletuser', password='TestPass123!')
        wallet = Wallet.objects.create(user=user)
        wallet.free_balance = Decimal('1000.00')
        wallet.earned_balance = Decimal('500.00')
        wallet.bought_balance = Decimal('250.00')
        wallet.save()

        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + token.key)

        response = self.client.get('/api/wallet/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['free_balance'], '1000.00')
        self.assertEqual(response.data['earned_balance'], '500.00')
        self.assertEqual(response.data['bought_balance'], '250.00')

    def test_logout_requires_auth(self):
        user = User.objects.create_user(username='logoutuser', password='TestPass123!')
        Wallet.objects.create(user=user)
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + token.key)

        response = self.client.post('/api/auth/logout/')
        self.assertEqual(response.status_code, 200)