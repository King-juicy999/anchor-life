from django.db import transaction
from django.contrib.auth import get_user_model
from django.db.models import F

CoinType = str


BACKGROUND_ALLOCATION = {
    'nepo_baby': {'free': 50000},
    'lapo_baby': {'free': 5000},
    'regular': {'free': 10000},
}


class WalletError(Exception):
    pass


@transaction.atomic
def credit(wallet, amount, coin_type: CoinType, reference=None):
    if amount <= 0:
        raise WalletError('Amount must be positive')
    if coin_type not in ('free', 'earned', 'bought'):
        raise WalletError('Invalid coin type')

    field_name = f'{coin_type}_balance'

    if reference is not None:
        exists = wallet.transactions.filter(reference=reference).exists()
        if exists:
            raise WalletError('Reference already exists')

    current_total = getattr(wallet, field_name)
    if coin_type == 'free':
        new_total = current_total + amount
        setattr(wallet, field_name, new_total)
    else:
        setattr(wallet, field_name, F(field_name) + amount)

    wallet.save(update_fields=[field_name])
    wallet.refresh_from_db()

    wallet.transactions.create(
        coin_type=coin_type,
        reference=reference,
        amount=amount,
        debit=0,
        credit=amount
    )


@transaction.atomic
def debit(wallet, amount, reference=None):
    if amount <= 0:
        raise WalletError('Amount must be positive')

    if reference is not None:
        exists = wallet.transactions.filter(reference=reference).exists()
        if exists:
            raise WalletError('Reference already exists')

    wallet.refresh_from_db()

    free_balance = wallet.free_balance
    earned_balance = wallet.earned_balance
    bought_balance = wallet.bought_balance

    if free_balance >= amount:
        wallet.free_balance = F('free_balance') - amount
        wallet.save(update_fields=['free_balance'])
        wallet.refresh_from_db()
        wallet.transactions.create(
            coin_type='free',
            reference=reference,
            amount=amount,
            debit=amount,
            credit=0
        )
    elif free_balance + earned_balance >= amount:
        use_free = free_balance
        use_earned = amount - use_free

        wallet.free_balance = 0
        wallet.earned_balance = F('earned_balance') - use_earned
        wallet.save(update_fields=['free_balance', 'earned_balance'])
        wallet.refresh_from_db()

        wallet.transactions.create(
            coin_type='free',
            reference=reference,
            amount=use_free,
            debit=use_free,
            credit=0
        )
        wallet.transactions.create(
            coin_type='earned',
            reference=reference,
            amount=use_earned,
            debit=use_earned,
            credit=0
        )
    elif free_balance + earned_balance + bought_balance >= amount:
        use_free = free_balance
        use_earned = earned_balance
        use_bought = amount - use_free - use_earned

        wallet.free_balance = 0
        wallet.earned_balance = 0
        wallet.bought_balance = F('bought_balance') - use_bought
        wallet.save(update_fields=['free_balance', 'earned_balance', 'bought_balance'])
        wallet.refresh_from_db()

        wallet.transactions.create(
            coin_type='free',
            reference=reference,
            amount=use_free,
            debit=use_free,
            credit=0
        )
        wallet.transactions.create(
            coin_type='earned',
            reference=reference,
            amount=use_earned,
            debit=use_earned,
            credit=0
        )
        wallet.transactions.create(
            coin_type='bought',
            reference=reference,
            amount=use_bought,
            debit=use_bought,
            credit=0
        )
    else:
        raise WalletError('Insufficient funds')


@transaction.atomic
def transfer(sender, recipient, amount):
    if amount <= 0:
        raise WalletError('Amount must be positive')

    sender.refresh_from_db()
    recipient.refresh_from_db()

    earned_balance = sender.earned_balance
    bought_balance = sender.bought_balance

    if earned_balance + bought_balance < amount:
        raise WalletError('Insufficient funds')

    use_earned = min(amount, earned_balance)
    use_bought = amount - use_earned

    if use_earned > 0:
        sender.earned_balance = F('earned_balance') - use_earned
        recipient.earned_balance = F('earned_balance') + use_earned

    if use_bought > 0:
        sender.bought_balance = F('bought_balance') - use_bought
        recipient.bought_balance = F('bought_balance') + use_bought

    sender.save(update_fields=['earned_balance', 'bought_balance'])
    recipient.save(update_fields=['earned_balance', 'bought_balance'])
    sender.refresh_from_db()
    recipient.refresh_from_db()

    if use_earned > 0:
        sender.transactions.create(
            coin_type='earned',
            amount=use_earned,
            debit=use_earned,
            credit=0
        )
        recipient.transactions.create(
            coin_type='earned',
            amount=use_earned,
            debit=0,
            credit=use_earned
        )

    if use_bought > 0:
        sender.transactions.create(
            coin_type='bought',
            amount=use_bought,
            debit=use_bought,
            credit=0
        )
        recipient.transactions.create(
            coin_type='bought',
            amount=use_bought,
            debit=0,
            credit=use_bought
        )