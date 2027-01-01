from django.db import models
from django.utils import timezone

PLAYER_BACKGROUNDS = [
    ('nepo_baby', 'Nepo Baby', 500, {'charisma': 3, 'luck': 5}),
    ('lapo_baby', 'LAPO Baby', 1000, {'charisma': 4, 'luck': 6}),
    ('regular_student', 'Regular Student', 2000, {'charisma': 5, 'luck': 4}),
]


class Player(models.Model):
    name = models.CharField(max_length=100)
    background = models.CharField(max_length=50, choices=[(b[0], b[1]) for b in PLAYER_BACKGROUNDS])
    money = models.IntegerField(default=0)
    charisma = models.IntegerField(default=0)
    luck = models.IntegerField(default=0)
    position_x = models.IntegerField(default=0)
    position_y = models.IntegerField(default=0)
    current_scene = models.CharField(max_length=50, default='campus')
    school_day = models.IntegerField(default=8)
    cafeteria_restricted = models.BooleanField(default=False)
    phone_restricted = models.BooleanField(default=False)
    warnings = models.IntegerField(default=0)

    def __str__(self):
        return f"{self.name} ({self.background})"


class Item(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    value = models.IntegerField(default=0)
    rarity = models.CharField(max_length=20, choices=[
        ('common', 'Common'),
        ('uncommon', 'Uncommon'),
        ('rare', 'Rare'),
        ('epic', 'Epic'),
    ], default='common')

    def __str__(self):
        return self.name


class Inventory(models.Model):
    player = models.OneToOneField(Player, on_delete=models.CASCADE, related_name='inventory')
    items = models.ManyToManyField(Item, through='InventoryItem')

    def __str__(self):
        return f"Inventory for {self.player.name}"


class InventoryItem(models.Model):
    inventory = models.ForeignKey(Inventory, on_delete=models.CASCADE)
    item = models.ForeignKey(Item, on_delete=models.CASCADE)
    quantity = models.IntegerField(default=1)

    class Meta:
        unique_together = ['inventory', 'item']

    def __str__(self):
        return f"{self.quantity}x {self.item.name}"


class Trade(models.Model):
    initiator = models.ForeignKey(Player, on_delete=models.CASCADE, related_name='initiated_trades')
    recipient = models.ForeignKey(Player, on_delete=models.CASCADE, related_name='received_trades')
    initiator_offered = models.ManyToManyField('InventoryItem', related_name='initiator_offered_set', blank=True)
    recipient_offered = models.ManyToManyField('InventoryItem', related_name='recipient_offered_set', blank=True)
    initiator_money_offered = models.IntegerField(default=0)
    recipient_money_offered = models.IntegerField(default=0)
    status = models.CharField(max_length=20, choices=[
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('declined', 'Declined'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ], default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Trade {self.id}: {self.initiator.name} -> {self.recipient.name} ({self.status})"

    class Meta:
        unique_together = ['initiator', 'recipient']


class SportRule(models.Model):
    """A rule of a campus sport, loaded from static/core/data/sportsRules.json."""
    sport = models.CharField(max_length=20)
    order = models.PositiveIntegerField()
    title = models.CharField(max_length=100)
    text = models.TextField()
    in_game = models.BooleanField(default=True)

    class Meta:
        ordering = ['sport', 'order']

    def __str__(self):
        return f"{self.sport}: {self.title}"


def create_starter_items():
    items = [
        ('Textbook', 'Academic textbook', 100, 'uncommon'),
        ('Laptop', 'Powerful laptop', 5000, 'rare'),
        ('Phone', 'Smartphone', 1500, 'uncommon'),
        ('Headphones', 'Noise cancelling headphones', 300, 'common'),
        ('Water Bottle', 'Reusable water bottle', 50, 'common'),
    ]
    for name, desc, value, rarity in items:
        Item.objects.get_or_create(name=name, defaults={'description': desc, 'value': value, 'rarity': rarity})


def grant_starter_items_to_player(player):
    create_starter_items()
    inventory, _ = Inventory.objects.get_or_create(player=player)
    textbook = Item.objects.get(name='Textbook')
    water_bottle = Item.objects.get(name='Water Bottle')
    InventoryItem.objects.get_or_create(
        inventory=inventory,
        item=textbook,
        defaults={'quantity': 1}
    )
    InventoryItem.objects.get_or_create(
        inventory=inventory,
        item=water_bottle,
        defaults={'quantity': 2}
    )


class Wallet(models.Model):
    user = models.OneToOneField('auth.User', on_delete=models.CASCADE, related_name='wallet')
    free_balance = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    earned_balance = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    bought_balance = models.DecimalField(max_digits=15, decimal_places=2, default=0)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(free_balance__gte=0), name='wallet_free_non_negative'),
            models.CheckConstraint(condition=models.Q(earned_balance__gte=0), name='wallet_earned_non_negative'),
            models.CheckConstraint(condition=models.Q(bought_balance__gte=0), name='wallet_bought_non_negative'),
        ]

    def __str__(self):
        return f"Wallet for {self.user.username}"

    def total_balance(self):
        return self.free_balance + self.earned_balance + self.bought_balance


class Transaction(models.Model):
    WALLET_TRANSACTION = 'wallet'
    COIN_TYPES = [
        ('free', 'Free'),
        ('earned', 'Earned'),
        ('bought', 'Bought'),
        ('transfer_out', 'Transfer Out'),
    ]

    wallet = models.ForeignKey(Wallet, on_delete=models.CASCADE, related_name='transactions')
    coin_type = models.CharField(max_length=20, choices=COIN_TYPES)
    reference = models.CharField(max_length=100, null=True, blank=True)
    amount = models.DecimalField(max_digits=15, decimal_places=2)
    debit = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    credit = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['reference', 'wallet', 'coin_type'],
                condition=models.Q(reference__isnull=False),
                name='unique_transaction_reference',
            ),
        ]

    def __str__(self):
        return f"{self.coin_type}: {self.amount} ({self.wallet.user.username})"


class BankAccount(models.Model):
    user = models.OneToOneField('auth.User', on_delete=models.CASCADE, related_name='bank_account')
    pin = models.CharField(max_length=128, blank=True)
    cash = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    wrong = models.PositiveSmallIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)
    day = models.DateField(null=True, blank=True)
    drawn = models.DecimalField(max_digits=15, decimal_places=2, default=0)

    def __str__(self):
        return f"BankAccount for {self.user.username}"


class RateLimit(models.Model):
    KEY_PREFIX_IP = 'ip:'
    KEY_PREFIX_USER = 'user:'
    KEY_PREFIX_EMAIL = 'email:'

    key = models.CharField(max_length=255, unique=True)
    count = models.PositiveIntegerField(default=0)
    window_start = models.DateTimeField()
    strikes = models.PositiveSmallIntegerField(default=0)
    blocked_until = models.DateTimeField(null=True, blank=True)
    last_hit = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['blocked_until']),
            models.Index(fields=['last_hit']),
        ]

    def __str__(self):
        return f"RateLimit({self.key})"

    @property
    def is_ip_key(self):
        return self.key.startswith(self.KEY_PREFIX_IP)

    @property
    def is_user_key(self):
        return self.key.startswith(self.KEY_PREFIX_USER)

    @property
    def is_email_key(self):
        return self.key.startswith(self.KEY_PREFIX_EMAIL)

    @property
    def is_blocked(self):
        if self.blocked_until:
            return timezone.now() < self.blocked_until
        return False

    def get_block_duration(self, strike_number):
        """Return block duration in seconds for a given strike number."""
        durations = [3600, 7200, 14400, 28800, 57600, 86400]
        if strike_number <= len(durations):
            return durations[strike_number - 1]
        return durations[-1]

    def reset_if_clean(self):
        """Reset strikes if 7 clean days have passed since last hit."""
        from datetime import timedelta
        if self.last_hit and timezone.now() - self.last_hit > timedelta(days=7):
            self.strikes = 0
            self.blocked_until = None