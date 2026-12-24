# Multiplayer messages

Address: `/ws/world/`. Every message is JSON with a `type`.

| You send | Others receive |
| --- | --- |
| `join` with `name`, `x`, `y`, `z`, `r` | `join`. You get `welcome` with everyone online |
| `move` with `x`, `y`, `z`, `r` | `move` |
| `chat` with `text` | `chat` with `name`, sent to you too |
| closing the page | `leave` |

The server gives every player an `id`. The list of players lives in memory, so run one server.
