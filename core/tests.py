from django.test import TestCase
from django.db import transaction
from core.models import Player, Item, Inventory, InventoryItem, Trade
from core.trading import (
    validate_trade_offer,
    execute_trade,
    cancel_trade,
    accept_trade,
    decline_trade,
    TradeError,
)


class TradeTestCase(TestCase):
    def setUp(self):
        self.initiator = Player.objects.create(
            name="Alice",
            background="regular_student",
            money=1000,
            charisma=5,
            luck=4
        )
        self.recipient = Player.objects.create(
            name="Bob",
            background="nepo_baby",
            money=500,
            charisma=3,
            luck=5
        )

        Inventory.objects.create(player=self.initiator)
        Inventory.objects.create(player=self.recipient)

        self.textbook = Item.objects.create(name="Textbook", description="Academic textbook", value=100, rarity="uncommon")
        self.laptop = Item.objects.create(name="Laptop", description="Powerful laptop", value=5000, rarity="rare")
        self.water = Item.objects.create(name="Water Bottle", description="Reusable water bottle", value=50, rarity="common")

        self.initiator_item1 = InventoryItem.objects.create(
            inventory=self.initiator.inventory,
            item=self.textbook,
            quantity=2
        )
        self.initiator_item2 = InventoryItem.objects.create(
            inventory=self.initiator.inventory,
            item=self.water,
            quantity=5
        )
        self.recipient_item1 = InventoryItem.objects.create(
            inventory=self.recipient.inventory,
            item=self.laptop,
            quantity=1
        )

    def test_create_trade(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient,
            initiator_money_offered=200,
            recipient_money_offered=100
        )
        trade.status = 'accepted'
        trade.save()

        self.assertEqual(trade.status, 'accepted')
        self.assertEqual(trade.initiator, self.initiator)
        self.assertEqual(trade.recipient, self.recipient)

    def test_validate_trade_itself(self):
        with self.assertRaises(TradeError) as context:
            validate_trade_offer(self.initiator, self.initiator, [], 0, [], 0)
        self.assertIn("yourself", str(context.exception))

    def test_validate_trade_empty_offer(self):
        with self.assertRaises(TradeError) as context:
            validate_trade_offer(self.initiator, self.recipient, [], 0, [], 0)
        self.assertIn("must offer at least one item or money", str(context.exception).lower())

    def test_validate_trade_invalid_item(self):
        with self.assertRaises(TradeError) as context:
            validate_trade_offer(
                self.initiator,
                self.recipient,
                [999],
                [self.recipient_item1.id],
                0,
                0
            )
        self.assertIn("Invalid item", str(context.exception))

    def test_validate_trade_valid_offer(self):
        result = validate_trade_offer(
            self.initiator,
            self.recipient,
            [self.initiator_item1.id],
            [],
            [self.recipient_item1.id],
            50
        )
        self.assertIsNone(result)

    def test_execute_trade_money_only(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient,
            initiator_money_offered=300,
            recipient_money_offered=200
        )
        trade.status = 'accepted'
        trade.save()

        original_initiator_money = self.initiator.money
        original_recipient_money = self.recipient.money

        execute_trade(trade)

        self.assertEqual(trade.status, 'completed')
        self.initiator.refresh_from_db()
        self.recipient.refresh_from_db()
        self.assertEqual(self.initiator.money, original_initiator_money + 200 - 300)
        self.assertEqual(self.recipient.money, original_recipient_money + 300 - 200)

    def test_execute_trade_items_and_money(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient,
            initiator_money_offered=300,
            recipient_money_offered=200
        )
        trade.initiator_offered.add(self.initiator_item1)
        trade.recipient_offered.add(self.recipient_item1)
        trade.status = 'accepted'
        trade.save()

        execute_trade(trade)

        self.assertEqual(trade.status, 'completed')
        self.initiator.refresh_from_db()
        self.recipient.refresh_from_db()

        self.assertEqual(self.initiator.money, 1000 + 200 - 300)
        self.assertEqual(self.recipient.money, 500 + 300 - 200)

        initiator_laptop_count = InventoryItem.objects.filter(
            inventory=self.initiator.inventory,
            item=self.laptop
        ).count()
        recipient_textbook_count = InventoryItem.objects.filter(
            inventory=self.recipient.inventory,
            item=self.textbook
        ).count()

        self.assertEqual(initiator_laptop_count, 1)
        self.assertEqual(recipient_textbook_count, 1)

    def test_cancel_trade(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient
        )
        self.assertEqual(trade.status, 'pending')

        cancel_trade(trade)
        trade.refresh_from_db()
        self.assertEqual(trade.status, 'cancelled')

    def test_decline_trade(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient
        )
        self.assertEqual(trade.status, 'pending')

        decline_trade(trade)
        trade.refresh_from_db()
        self.assertEqual(trade.status, 'declined')

    def test_accept_trade(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient
        )
        self.assertEqual(trade.status, 'pending')

        accept_trade(trade)
        trade.refresh_from_db()
        self.assertEqual(trade.status, 'accepted')

    def test_accept_completed_trade_raises_error(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient,
            status='completed'
        )

        with self.assertRaises(TradeError):
            accept_trade(trade)

    def test_execute_trade_atomic_rollback(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient,
            initiator_money_offered=999999
        )

        with self.assertRaises(TradeError):
            execute_trade(trade)

        trade.refresh_from_db()
        self.assertEqual(trade.status, 'pending')

    def test_unique_trade_constraint(self):
        Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient
        )

        with self.assertRaises(Exception):
            Trade.objects.create(
                initiator=self.initiator,
                recipient=self.recipient
            )

    def test_single_trade_transaction(self):
        trade = Trade.objects.create(
            initiator=self.initiator,
            recipient=self.recipient,
            initiator_money_offered=100,
            recipient_money_offered=100
        )
        trade.initiator_offered.add(self.initiator_item2)
        trade.status = 'accepted'
        trade.save()

        execute_trade(trade)

        self.assertEqual(trade.status, 'completed')

        initiator_item_after = InventoryItem.objects.filter(
            inventory=self.initiator.inventory,
            item=self.water
        ).first()
        self.assertIsNotNone(initiator_item_after)
        self.assertEqual(initiator_item_after.quantity, 4)

        recipient_water_after = InventoryItem.objects.filter(
            inventory=self.recipient.inventory,
            item=self.water
        )
        self.assertEqual(recipient_water_after.count(), 1)