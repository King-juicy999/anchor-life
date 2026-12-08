from core.models import Item, Inventory, InventoryItem, Trade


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