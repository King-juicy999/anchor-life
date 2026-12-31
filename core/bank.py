"""Zenith Bank accounts and the ATM rules. Money lives in the wallet, the card details in BankAccount."""
import re
from datetime import datetime, timedelta, timezone as fixed_zone

from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone

from .models import BankAccount, Wallet
from .wallet import WalletError, debit, transfer

PER_WITHDRAWAL = 20_000  # one ATM transaction
PER_DAY = 100_000        # CBN daily ATM limit
TRIES = 3
LOCK = timedelta(minutes=5)
OTHER_BANK_FEE = 100     # CBN charge for a withdrawal at another bank's ATM
LAGOS = fixed_zone(timedelta(hours=1))
BLOCKED = 'Card blocked after 3 wrong PINs. Try again in 5 minutes'


def is_pin(pin):
    return bool(re.fullmatch('[0-9]{4}', pin))


def is_amount(amount):
    return type(amount) is int and amount > 0


def number_of(user):
    return f'22{user.pk:08d}'


def find(number):
    if not re.fullmatch('22[0-9]{8}', number):
        return None
    return User.objects.filter(pk=int(number[2:]), is_active=True).first()


def wallet_of(user):
    return Wallet.objects.get_or_create(user=user)[0]


def account(user):
    BankAccount.objects.get_or_create(user=user)
    return BankAccount.objects.select_for_update().get(user=user)


def pay(sender, receiver, amount):
    """Move money between two students. Returns the reason when it cannot be done."""
    if not is_amount(amount):
        return 'Enter a valid amount'
    wallet = wallet_of(sender)
    if wallet.earned_balance + wallet.bought_balance < amount <= wallet.total_balance():
        return 'Your opening money cannot be transferred'
    try:
        transfer(wallet, wallet_of(receiver), amount)
    except WalletError as error:
        return str(error)


def withdraw(a, amount, fee=0):
    today = datetime.now(LAGOS).date()
    if a.day != today:
        a.day, a.drawn = today, 0
    if not is_amount(amount) or amount % 500:
        return 'Enter an amount in multiples of ₦500'
    if amount > PER_WITHDRAWAL:
        return 'You can take at most ₦20,000 at a time'
    if a.drawn + amount > PER_DAY:
        return 'Daily withdrawal limit of ₦100,000 exceeded'
    try:
        debit(wallet_of(a.user), amount + fee)
    except WalletError as error:
        return str(error)
    a.cash += amount
    a.drawn += amount
    a.save()


@transaction.atomic
def atm(user, data):
    a = account(user)
    action, pin = data.get('action'), str(data.get('pin', ''))

    def reply(error=None, **more):
        public = {'number': number_of(user), 'name': user.username}
        if not error and action != 'card':
            public.update(balance=int(wallet_of(user).total_balance()), cash=int(a.cash))
        return {'ok': not error, 'text': error or '', **public, **more}

    # A player may look at their own money in the profile menu without the card
    if action == 'wallet':
        return {'ok': True, 'wallet': True, 'balance': int(wallet_of(user).total_balance()), 'cash': int(a.cash)}

    if a.locked_until and timezone.now() < a.locked_until:
        return reply(BLOCKED, blocked=True)
    if action == 'card':
        return reply(new=not a.pin)
    if action == 'setpin' and not a.pin:
        if not is_pin(pin):
            return reply('Your PIN must be 4 digits')
        a.pin = make_password(pin)
        a.save()
        return reply()
    if not a.pin or not check_password(pin, a.pin):
        a.wrong += 1
        if a.wrong < TRIES:
            a.save()
            return reply('Incorrect PIN')
        a.wrong, a.locked_until = 0, timezone.now() + LOCK
        a.save()
        return reply(BLOCKED, blocked=True)
    a.wrong, a.locked_until = 0, None
    a.save()

    if action == 'changepin':
        new = str(data.get('new', ''))
        if not is_pin(new):
            return reply('Your PIN must be 4 digits')
        a.pin = make_password(new)
        a.save()
    elif action == 'withdraw':
        fee = OTHER_BANK_FEE if data.get('bank') == 'fcmb' else 0
        return reply(withdraw(a, data.get('amount'), fee))
    elif action in ('lookup', 'transfer'):
        other = find(str(data.get('to', '')))
        if not other or other == user:
            return reply('Invalid account number')
        if action == 'transfer' and (error := pay(user, other, data.get('amount'))):
            return reply(error)
        return reply(receiver=other.username)
    return reply()
