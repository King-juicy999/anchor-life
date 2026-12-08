# Multiplayer Protocol

This document describes the WebSocket protocol for the Anchor Life multiplayer backend.

## WebSocket Endpoint

- URL: `ws://localhost:8000/ws/world/{player_id}/`
- Replace `{player_id}` with the actual player ID.

## Message Types

### 1. Player Joined

Sent when a player connects to the world.

```json
{
    "type": "player_joined",
    "data": {
        "player_id": "1",
        "name": "John Doe",
        "x": 0,
        "z": 0,
        "angle": 0,
        "background": "regular_student"
    }
}
```

### 2. Player Left

Sent when a player disconnects from the world.

```json
{
    "type": "player_left",
    "data": {
        "player_id": "1"
    }
}
```

### 3. Position Update

Sent when a player moves. Broadcast to all connected players at most 10 times per second.

```json
{
    "type": "position_update",
    "data": {
        "player_id": "1",
        "x": 15.5,
        "z": -10.2,
        "angle": 45
    }
}
```

### 4. Chat Message

Sent when a player sends a chat message to everyone in the world.

```json
{
    "type": "chat_message",
    "data": {
        "player_id": "1",
        "text": "Hello, everyone!",
        "timestamp": 1702123456.789
    }
}
```

## Client to Server Messages

Clients send the following messages to the server:

### Position Update

Send position updates when the player moves.

```json
{
    "type": "position_update",
    "x": 15.5,
    "z": -10.2,
    "angle": 45
}
```

### Chat Message

Send chat messages to all nearby players.

```json
{
    "type": "chat_message",
    "text": "Hello, world!"
}
```

- Maximum length: 200 characters
- Rate limited: Updates sent at most 10 times per second will be queued

### Trade Request

Request a trade with another player.

```json
{
    "type": "trade_request",
    "recipient_id": "2",
    "offered_items": [1, 3, 5],
    "offered_money": 500
}
```

## Trade Protocol

### Trade Offer

When a trade is requested, the recipient receives:

```json
{
    "type": "trade_request",
    "data": {
        "player_id": "1",
        "recipient_id": "2",
        "offered_items": [1, 3, 5],
        "offered_money": 500
    }
}
```

### Accept Trade

```json
{
    "type": "trade_accept",
    "trade_id": 1
}
```

### Decline Trade

```json
{
    "type": "trade_decline",
    "trade_id": 1
}
```

### Confirm Trade

Both parties must confirm for the trade to execute.

```json
{
    "type": "trade_confirm",
    "trade_id": 1
}
```

### Trade Completed

```json
{
    "type": "trade_completed",
    "trade_id": 1,
    "initiator_money": 500,
    "recipient_money": 200,
    "items_swapped": [
        {"item_id": 1, "to_player_id": 2},
        {"item_id": 3, "to_player_id": 1}
    ]
}
```

## Data Structures

### Player Position

- `x`: Number - X coordinate on flat ground
- `z`: Number - Z coordinate on flat ground (maps to Y in database)
- `angle`: Number - Facing angle in degrees (0-360)

### Item

- `id`: Integer - Unique item identifier
- `name`: String - Item name
- `value`: Integer - Item value in-game currency
- `rarity`: String - One of: "common", "uncommon", "rare", "epic"

### Inventory Item

- `id`: Integer - Unique inventory item identifier
- `item_id`: Integer - Reference to Item
- `quantity`: Integer - Number of items

### Trade

- `id`: Integer - Unique trade identifier
- `initiator_id`: Integer - Player ID who initiated trade
- `recipient_id`: Integer - Player ID receiving trade
- `status`: String - One of: "pending", "accepted", "declined", "completed", "cancelled"
- `initiator_offered_items`: Array - List of InventoryItem IDs
- `recipient_offered_items`: Array - List of InventoryItem IDs
- `initiator_money_offered`: Integer - Money offered by initiator
- `recipient_money_offered`: Integer - Money offered by recipient

## Rate Limiting

- Position updates: Server-side throttling to max 10 updates per second
- Chat messages: Client-side recommended 1 message per second minimum
- Trade requests: No server-side limit, but must be between valid players

## Errors

```json
{
    "type": "trade_error",
    "error": "Recipient not connected"
}
```

Possible errors:
- "Cannot trade with yourself" - Attempted to trade with own player ID
- "Must offer at least one item or money" - Empty trade offer
- "Recipient not connected" - Target player not in world
- "Insufficient quantity for item XXX" - Item doesn't exist in inventory