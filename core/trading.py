from django.db import transaction
from core.models import Player, InventoryItem


class TradeError(Exception):
    pass


def validate_trade_offer(initiator, recipient, initiator_items, recipient_items, initiator_money, recipient_money):
    if initiator == recipient:
        raise TradeError("Cannot trade with yourself")

    if not initiator_items and not initiator_money:
        raise TradeError("Initiator must offer at least one item or money")

    if not recipient_items and not recipient_money:
        raise TradeError("Recipient must offer at least one item or money")

    initiator_inventory = initiator.inventory
    for item_id in initiator_items:
        try:
            inv_item = InventoryItem.objects.get(id=item_id, inventory=initiator_inventory)
            if inv_item.quantity < 1:
                raise TradeError(f"Insufficient quantity for item {inv_item.item.name}")
        except InventoryItem.DoesNotExist:
            raise TradeError("Invalid item offered by initiator")

    recipient_inventory = recipient.inventory
    for item_id in recipient_items:
        try:
            inv_item = InventoryItem.objects.get(id=item_id, inventory=recipient_inventory)
            if inv_item.quantity < 1:
                raise TradeError(f"Insufficient quantity for item {inv_item.item.name}")
        except InventoryItem.DoesNotExist:
            raise TradeError("Invalid item offered by recipient")


@transaction.atomic
def execute_trade(trade):
    if trade.status != 'accepted':
        raise TradeError("Trade must be accepted before execution")

    initiator = trade.initiator
    recipient = trade.recipient

    initiator_items = list(trade.initiator_offered.all())
    recipient_items = list(trade.recipient_offered.all())
    initiator_money = trade.initiator_money_offered
    recipient_money = trade.recipient_money_offered

    for item in initiator_items:
        inventory_item = InventoryItem.objects.select_for_update().get(id=item.id)
        if inventory_item.quantity < 1:
            raise TradeError(f"Insufficient quantity for item {inventory_item.item.name}")
        inventory_item.quantity -= 1
        if inventory_item.quantity == 0:
            inventory_item.delete()
        else:
            inventory_item.save()

    for item in recipient_items:
        inventory_item = InventoryItem.objects.select_for_update().get(id=item.id)
        if inventory_item.quantity < 1:
            raise TradeError(f"Insufficient quantity for item {inventory_item.item.name}")
        inventory_item.quantity -= 1
        if inventory_item.quantity == 0:
            inventory_item.delete()
        else:
            inventory_item.save()

    initiator.money += recipient_money - initiator_money
    recipient.money += initiator_money - recipient_money
    initiator.save()
    recipient.save()

    recipient_inventory = recipient.inventory
    for item in initiator_items:
        new_inv_item, created = InventoryItem.objects.get_or_create(
            inventory=recipient_inventory,
            item=item.item,
            defaults={'quantity': 1}
        )
        if not created:
            new_inv_item.quantity += 1
            new_inv_item.save()

    initiator_inventory = initiator.inventory
    for item in recipient_items:
        new_inv_item, created = InventoryItem.objects.get_or_create(
            inventory=initiator_inventory,
            item=item.item,
            defaults={'quantity': 1}
        )
        if not created:
            new_inv_item.quantity += 1
            new_inv_item.save()

    trade.status = 'completed'
    trade.save()

    return trade


def cancel_trade(trade):
    if trade.status in ['completed', 'declined', 'cancelled']:
        return
    trade.status = 'cancelled'
    trade.save()


def accept_trade(trade):
    if trade.status != 'pending':
        raise TradeError("Only pending trades can be accepted")
    trade.status = 'accepted'
    trade.save()


def decline_trade(trade):
    if trade.status != 'pending':
        raise TradeError("Only pending trades can be declined")
    trade.status = 'declined'
    trade.save()