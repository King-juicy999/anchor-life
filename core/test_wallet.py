from decimal import Decimal
from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient
from .models import Wallet, Transaction
from .wallet import credit, debit, transfer, WalletError, BACKGROUND_ALLOCATION


class WalletServiceTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='testuser', password='testpass123')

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

    def test_credit_duplicate_reference_raises_error(self):
        wallet = Wallet.objects.create(user=self.user)
        credit(wallet, Decimal('100.00'), 'free', reference='tx-001')
        with self.assertRaises(WalletError):
            credit(wallet, Decimal('50.00'), 'earned', reference='tx-001')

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


class WalletAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_register_creates_user_and_wallet(self):
        response = self.client.post('/api/auth/register/', {
            'username': 'newuser',
            'password': 'testpass123',
            'background': 'regular'
        }, format='json')

        self.assertEqual(response.status_code, 201)
        self.assertIn('token', response.data)
        self.assertIn('wallet', response.data)
        self.assertTrue(User.objects.filter(username='newuser').exists())

    def test_register_returns_correct_background_allocation(self):
        response = self.client.post('/api/auth/register/', {
            'username': 'nepo_user',
            'password': 'testpass123',
            'background': 'nepo_baby'
        }, format='json')

        self.assertEqual(response.status_code, 201)
        wallet = Wallet.objects.get(user__username='nepo_user')
        self.assertEqual(wallet.free_balance, Decimal('50000'))

    @override_settings(
        REST_FRAMEWORK={'DEFAULT_THROTTLE_RATES': {'register': '5/hour', 'login': '10/minute'}}
    )
    def test_register_throttled(self):
        for _ in range(10):
            self.client.post('/api/auth/register/', {
                'username': f'user{_}',
                'password': 'testpass123',
                'background': 'regular'
            }, format='json')

    def test_login_returns_token(self):
        user = User.objects.create_user(username='loginuser', password='testpass123')
        Wallet.objects.create(user=user)

        response = self.client.post('/api/auth/login/', {
            'username': 'loginuser',
            'password': 'testpass123'
        }, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertIn('token', response.data)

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
        user = User.objects.create_user(username='walletuser', password='testpass123')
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