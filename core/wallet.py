from decimal import Decimal
from django.db import transaction, IntegrityError
from django.db.models import F
import random

CoinType = str
from .models import Transaction


BACKGROUND_ALLOCATION = {
    'nepo_baby': {'free': Decimal('50000')},
    'lapo_baby': {'free': Decimal('5000')},
    'regular': {'free': Decimal('10000')},
}


BACKGROUND_WEIGHTS = {
    'nepo_baby': 10,
    'lapo_baby': 20,
    'regular': 70,
}


def choose_background():
    backgrounds = list(BACKGROUND_WEIGHTS.keys())
    weights = list(BACKGROUND_WEIGHTS.values())
    return random.choices(backgrounds, weights=weights, k=1)[0]


class WalletError(Exception):
    pass


def ensure_unused(reference, wallet, coin_type=None):
    if reference is not None:
        filters = {'reference': reference, 'wallet': wallet}
        if coin_type is not None:
            filters['coin_type'] = coin_type
        else:
            filters['coin_type'] = 'free'
        if Transaction.objects.filter(**filters).exists():
            raise WalletError('Reference already exists')


def credit(wallet, amount, coin_type: CoinType, reference=None):
    with transaction.atomic():
        if amount <= 0:
            raise WalletError('Amount must be positive')
        if coin_type not in ('free', 'earned', 'bought'):
            raise WalletError('Invalid coin type')
        ensure_unused(reference)

        wallet_row = type(wallet).objects.select_for_update().order_by('pk').get(pk=wallet.pk)

        field_name = f'{coin_type}_balance'
        wallet_row.__setattr__(field_name, F(field_name) + amount)

        wallet_row.save(update_fields=[field_name])
        wallet_row.refresh_from_db()

        try:
            wallet_row.transactions.create(
                coin_type=coin_type,
                reference=reference,
                amount=amount,
                debit=Decimal('0'),
                credit=amount
            )
        except IntegrityError:
            raise WalletError('Reference already exists')


def debit(wallet, amount, reference=None):
    with transaction.atomic():
        if amount <= 0:
            raise WalletError('Amount must be positive')
        ensure_unused(reference)

        wallet_row = type(wallet).objects.select_for_update().order_by('pk').get(pk=wallet.pk)
        free_balance = wallet_row.free_balance
        earned_balance = wallet_row.earned_balance
        bought_balance = wallet_row.bought_balance

        if amount > free_balance + earned_balance + bought_balance:
            raise WalletError('Insufficient funds')

        if free_balance >= amount:
            wallet_row.free_balance = F('free_balance') - amount
            wallet_row.save(update_fields=['free_balance'])
            wallet_row.refresh_from_db()
            wallet_row.transactions.create(
                coin_type='free',
                reference=reference,
                amount=amount,
                debit=amount,
                credit=Decimal('0')
            )
        elif free_balance + earned_balance >= amount:
            use_free = free_balance
            use_earned = amount - use_free

            wallet_row.free_balance = F('free_balance') - use_free
            wallet_row.earned_balance = F('earned_balance') - use_earned
            wallet_row.save(update_fields=['free_balance', 'earned_balance'])
            wallet_row.refresh_from_db()

            wallet_row.transactions.create(
                coin_type='free',
                reference=reference,
                amount=use_free,
                debit=use_free,
                credit=Decimal('0')
            )
            wallet_row.transactions.create(
                coin_type='earned',
                reference=reference,
                amount=use_earned,
                debit=use_earned,
                credit=Decimal('0')
            )
        elif free_balance + earned_balance + bought_balance >= amount:
            use_free = free_balance
            use_earned = earned_balance
            use_bought = amount - use_free - use_earned

            wallet_row.free_balance = F('free_balance') - use_free
            wallet_row.earned_balance = F('earned_balance') - use_earned
            wallet_row.bought_balance = F('bought_balance') - use_bought
            wallet_row.save(update_fields=['free_balance', 'earned_balance', 'bought_balance'])
            wallet_row.refresh_from_db()

            wallet_row.transactions.create(
                coin_type='free',
                reference=reference,
                amount=use_free,
                debit=use_free,
                credit=Decimal('0')
            )
            wallet_row.transactions.create(
                coin_type='earned',
                reference=reference,
                amount=use_earned,
                debit=use_earned,
                credit=Decimal('0')
            )
            wallet_row.transactions.create(
                coin_type='bought',
                reference=reference,
                amount=use_bought,
                debit=use_bought,
                credit=Decimal('0')
            )
        else:
            raise WalletError('Insufficient funds')


def transfer(sender, recipient, amount, reference=None):
    with transaction.atomic():
        if amount <= 0:
            raise WalletError('Amount must be positive')
        if sender.pk == recipient.pk:
            raise WalletError('Cannot transfer to yourself')
        ensure_unused(reference)

        WalletModel = type(sender)
        wallets = WalletModel.objects.filter(pk__in=[sender.pk, recipient.pk]).select_for_update().order_by('pk')
        wallet_map = {w.pk: w for w in wallets}
        if len(wallet_map) == 2:
            sender_row = wallet_map[sender.pk]
            recipient_row = wallet_map[recipient.pk]
        else:
            raise WalletError('Recipient wallet not found')

        earned_balance = sender_row.earned_balance
        bought_balance = sender_row.bought_balance

        if earned_balance + bought_balance < amount:
            raise WalletError('Insufficient funds')

        use_earned = min(amount, earned_balance)
        use_bought = amount - use_earned

        if use_earned > 0:
            sender_row.earned_balance = F('earned_balance') - use_earned
            recipient_row.earned_balance = F('earned_balance') + use_earned

        if use_bought > 0:
            sender_row.bought_balance = F('bought_balance') - use_bought
            recipient_row.bought_balance = F('bought_balance') + use_bought

        sender_row.save(update_fields=['earned_balance', 'bought_balance'])
        recipient_row.save(update_fields=['earned_balance', 'bought_balance'])
        sender_row.refresh_from_db()
        recipient_row.refresh_from_db()

        try:
            if use_earned > 0:
                sender_row.transactions.create(
                    coin_type='earned',
                    reference=reference,
                    amount=use_earned,
                    debit=use_earned,
                    credit=Decimal('0')
                )
                recipient_row.transactions.create(
                    coin_type='earned',
                    reference=reference,
                    amount=use_earned,
                    debit=Decimal('0'),
                    credit=use_earned
                )

            if use_bought > 0:
                sender_row.transactions.create(
                    coin_type='bought',
                    reference=reference,
                    amount=use_bought,
                    debit=use_bought,
                    credit=Decimal('0')
                )
                recipient_row.transactions.create(
                    coin_type='bought',
                    reference=reference,
                    amount=use_bought,
                    debit=Decimal('0'),
                    credit=use_bought
                )
        except IntegrityError:
            raise WalletError('Reference already exists')