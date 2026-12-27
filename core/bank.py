"""Zenith Bank accounts and the ATM rules, kept in memory like the court match."""
import re
import time
from datetime import datetime, timedelta, timezone

OPENING = 50_000
PER_WITHDRAWAL = 20_000  # one ATM transaction
PER_DAY = 100_000        # CBN daily ATM limit
TRIES = 3
LOCK = 300               # seconds a card stays blocked
OTHER_BANK_FEE = 100     # CBN charge for a withdrawal at another bank's ATM
LAGOS = timezone(timedelta(hours=1))
accounts = {}            # one per device


def account(device, name):
    if device not in accounts:
        accounts[device] = {'number': f'22{len(accounts) + 1:08d}', 'balance': OPENING, 'gift': OPENING, 'cash': 0, 'pin': '',
                            'wrong': 0, 'locked': 0, 'day': None, 'drawn': 0}
    accounts[device]['name'] = name
    return accounts[device]


def is_pin(pin):
    return bool(re.fullmatch('[0-9]{4}', pin))


def is_amount(amount):
    return type(amount) is int and amount > 0


def find(number):
    return next((a for a in accounts.values() if a['number'] == number), None)


def pay(sender, receiver, amount):
    """Move money between two accounts. In game payments should use this too."""
    if not is_amount(amount) or sender is receiver or amount > sender['balance']:
        return False
    sender['balance'] -= amount
    receiver['balance'] += amount
    return True


def withdraw(a, amount, fee=0):
    today = datetime.now(LAGOS).date()
    if a['day'] != today:
        a.update(day=today, drawn=0)
    if not is_amount(amount) or amount % 500:
        return 'Enter an amount in multiples of ₦500'
    if amount > PER_WITHDRAWAL:
        return 'You can take at most ₦20,000 at a time'
    if a['drawn'] + amount > PER_DAY:
        return 'Daily withdrawal limit of ₦100,000 exceeded'
    if amount + fee > a['balance']:
        return 'Insufficient funds'
    a['balance'] -= amount + fee
    a['cash'] += amount
    a['drawn'] += amount
    a['gift'] = max(0, a['gift'] - amount - fee)


def atm(device, name, data):
    a = account(device, name)
    action, pin = data.get('action'), str(data.get('pin', ''))

    def reply(error=None, **more):
        public = {k: a[k] for k in ('number', 'name')}
        if not error and action != 'card':
            public.update(balance=a['balance'], cash=a['cash'])
        return {'ok': not error, 'text': error or '', **public, **more}

    # A player may look at their own money in the profile menu without the card
    if action == 'wallet':
        return {'ok': True, 'wallet': True, 'balance': a['balance'], 'cash': a['cash']}

    if time.time() < a['locked']:
        return reply('Card blocked after 3 wrong PINs. Try again in 5 minutes', blocked=True)
    if action == 'card':
        return reply(new=not a['pin'])
    if action == 'setpin' and not a['pin']:
        if not is_pin(pin):
            return reply('Your PIN must be 4 digits')
        a['pin'] = pin
        return reply()
    if not a['pin'] or pin != a['pin']:
        a['wrong'] += 1
        if a['wrong'] < TRIES:
            return reply('Incorrect PIN')
        a.update(wrong=0, locked=time.time() + LOCK)
        return reply('Card blocked after 3 wrong PINs. Try again in 5 minutes', blocked=True)
    a['wrong'] = 0

    if action == 'changepin':
        new = str(data.get('new', ''))
        if not is_pin(new):
            return reply('Your PIN must be 4 digits')
        a['pin'] = new
    elif action == 'withdraw':
        fee = OTHER_BANK_FEE if data.get('bank') == 'fcmb' else 0
        return reply(withdraw(a, data.get('amount'), fee))
    elif action in ('lookup', 'transfer'):
        other = find(str(data.get('to', '')))
        if not other or other is a:
            return reply('Invalid account number')
        amount = data.get('amount')
        # Opening money stays with its owner, or new browsers could be used to print money
        if action == 'transfer' and is_amount(amount) and amount > a['balance'] - a['gift']:
            return reply('Your opening money cannot be transferred')
        if action == 'transfer' and not pay(a, other, amount):
            return reply('Enter a valid amount')
        return reply(receiver=other['name'])
    return reply()
