"""Zenith Bank accounts and the ATM rules, kept in database like the court match."""
import re
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from django.contrib.auth.models import User
from .models import BankAccount
from .wallet import debit, transfer


OPENING_CASH = 50_000
PER_WITHDRAWAL = 20_000
PER_DAY = 100_000
TRIES = 3
LOCK_MINUTES = 5
OTHER_BANK_FEE = 100


def generate_account_number(user_id):
    return f'22{str(user_id).zfill(8)}'


def get_account(user):
    wallet = user.wallet
    bank_account, created = BankAccount.objects.get_or_create(user=user)
    if created:
        bank_account.cash = OPENING_CASH
        bank_account.save()
    return bank_account, wallet


def find(number):
    match = re.match(r'22(\d{8})', number)
    if not match:
        return None
    user_id = int(match.group(1))
    try:
        return User.objects.get(id=user_id)
    except User.DoesNotExist:
        return None


def atm(user, data):
    action = data.get('action')
    pin = str(data.get('pin', ''))

    bank_account, wallet = get_account(user)
    account_number = generate_account_number(user.id)

    def reply(error=None, **more):
        base = {
            'ok': not error,
            'text': error or '',
            'number': account_number,
            'name': user.username,
        }
        if not error and action != 'card':
            base['balance'] = int(wallet.total_balance())
            base['cash'] = int(bank_account.cash)
        return base | more

    if action == 'wallet':
        return {
            'ok': True,
            'wallet': True,
            'balance': int(wallet.total_balance()),
            'cash': int(bank_account.cash),
        }

    if bank_account.locked_until and timezone.now() < bank_account.locked_until:
        return reply('Card blocked after 3 wrong PINs. Try again in 5 minutes', blocked=True)

    if action == 'card':
        return reply(new=not bank_account.pin)

    if action == 'setpin':
        if bank_account.pin:
            return reply()
        if not is_pin(pin):
            return reply('Your PIN must be 4 digits')
        bank_account.pin = make_password(pin)
        bank_account.save()
        return reply()

    if not bank_account.pin or not check_password(pin, bank_account.pin):
        with transaction.atomic():
            locked_account = BankAccount.objects.select_for_update().get(pk=bank_account.pk)
            locked_account.wrong = F('wrong') + 1
            locked_account.save(update_fields=['wrong'])
            locked_account.refresh_from_db()

            if locked_account.wrong < TRIES:
                return reply('Incorrect PIN')

            locked_account.wrong = 0
            locked_account.locked_until = timezone.now() + timedelta(minutes=LOCK_MINUTES)
            locked_account.save(update_fields=['wrong', 'locked_until'])
            return reply('Card blocked after 3 wrong PINs. Try again in 5 minutes', blocked=True)

    bank_account.wrong = 0
    bank_account.locked_until = None
    bank_account.save()

    if action == 'changepin':
        new = str(data.get('new', ''))
        if not is_pin(new):
            return reply('Your PIN must be 4 digits')
        bank_account.pin = make_password(new)
        bank_account.save()
        return reply()
    elif action == 'withdraw':
        fee = OTHER_BANK_FEE if data.get('bank') == 'fcmb' else 0
        amount = data.get('amount')
        error = process_withdrawal(user, amount, fee)
        if error:
            return reply(error)
        bank_account, wallet = get_account(user)
        return reply()
    elif action == 'transfer':
        return handle_transfer(user, bank_account, wallet, data)
    elif action == 'lookup':
        to_number = str(data.get('to', ''))
        recipient = find(to_number)
        if not recipient:
            return reply('Invalid account number')
        if recipient == user:
            return reply('Invalid account number')
        return reply(receiver=recipient.username)

    return reply()


def is_pin(pin):
    return bool(re.fullmatch('[0-9]{4}', pin))


def is_amount(amount):
    return type(amount) is int and amount > 0


def process_withdrawal(user, amount, fee):
    if not is_amount(amount):
        return 'Enter a valid amount'
    if amount % 500:
        return 'Enter an amount in multiples of 500'
    if amount > PER_WITHDRAWAL:
        return 'You can take at most 20,000 at a time'

    bank_account, wallet = get_account(user)
    today = timezone.now().date()

    total_cost = amount + fee
    if total_cost > wallet.total_balance():
        return 'Insufficient funds'

    with transaction.atomic():
        bank_account = BankAccount.objects.select_for_update().get(pk=bank_account.pk)
        wallet_refresh = type(wallet).objects.select_for_update().get(pk=wallet.pk)

        if bank_account.day != today:
            bank_account.day = today
            bank_account.drawn = 0

        if bank_account.drawn + amount > PER_DAY:
            return 'Daily withdrawal limit of 100,000 exceeded'

        debit(wallet_refresh, total_cost)
        bank_account.cash += amount
        bank_account.drawn += amount
        bank_account.save(update_fields=['cash', 'day', 'drawn'])

    return None


def build_transfer_reply(user, bank_account, wallet, receiver_name):
    account_number = generate_account_number(user.id)
    return {
        'ok': True,
        'text': '',
        'number': account_number,
        'name': user.username,
        'balance': int(wallet.total_balance()),
        'cash': int(bank_account.cash),
        'receiver': receiver_name,
    }


def build_error_reply(user, bank_account, wallet, error):
    account_number = generate_account_number(user.id)
    return {
        'ok': False,
        'text': error,
        'number': account_number,
        'name': user.username,
        'balance': int(wallet.total_balance()),
        'cash': int(bank_account.cash),
    }


def handle_transfer(user, bank_account, wallet, data):
    to_number = str(data.get('to', ''))
    if not re.fullmatch(r'22\d{8}', to_number):
        return build_error_reply(user, bank_account, wallet, 'Invalid account number')

    match = re.match(r'22(\d{8})', to_number)
    recipient_user_id = int(match.group(1))

    try:
        recipient_user = User.objects.get(id=recipient_user_id)
    except User.DoesNotExist:
        return build_error_reply(user, bank_account, wallet, 'Invalid account number')

    if recipient_user == user:
        return build_error_reply(user, bank_account, wallet, 'Invalid account number')

    amount = data.get('amount')
    if not is_amount(amount):
        return build_error_reply(user, bank_account, wallet, 'Enter a valid amount')

    earned_plus_bought = wallet.earned_balance + wallet.bought_balance
    total = wallet.total_balance()

    if amount > earned_plus_bought and amount <= total:
        return build_error_reply(user, bank_account, wallet, 'Your opening money cannot be transferred')

    if amount > total:
        return build_error_reply(user, bank_account, wallet, 'Insufficient funds')

    try:
        with transaction.atomic():
            bank_account_row = BankAccount.objects.select_for_update().get(pk=bank_account.pk)
            wallet_sender = type(wallet).objects.select_for_update().get(pk=wallet.pk)
            recipient_bank, _ = BankAccount.objects.get_or_create(user=recipient_user)
            wallet_receiver = recipient_user.wallet

            transfer(wallet_sender, wallet_receiver, amount)

            return build_transfer_reply(user, bank_account_row, wallet_sender, recipient_user.username)
    except Exception:
        return build_error_reply(user, bank_account, wallet, 'Enter a valid amount')