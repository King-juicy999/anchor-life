# Anchor Life

A Three.js campus navigation game with interactive elements including doors, item pickups, and an inventory system.

## Environment Variables

The following environment variables configure the backend:

- `SECRET_KEY` - Django secret key for cryptographic signing
- `DEBUG` - Set to `0` to disable debug mode in production
- `DATABASE_URL` - Postgres connection URL (optional, defaults to SQLite)
- `RENDER_EXTERNAL_HOSTNAME` - Render.com hostname for allowed hosts
- `ALLOWED_ORIGINS` - Comma-separated list of allowed CORS origins

## Architecture

### Core Systems

#### Interaction System (`core/static/core/ui/interactions.js`)
Pure logic interaction system that is framework-agnostic and testable in Node.js. Key features:
- 110-degree interaction cone detection using dot product
- Individual `interactionRadius` per interactable (not a global radius)
- Duration-based cooldown tracking (0.35s default, driven by accumulated `dt`)
- Actor position and facing stored from `update()` calls
- Event-driven architecture with `targetChange` and `interact` events
- Events contain: `type`, `actorId`, `targetId`, `action`, `data`, `time`
- `canInteract()` receives the full actor object with `id`, `position`, and `facing`
- `onInteract()` also receives the actor object

#### Door System (`core/static/core/ui/doors.js`)
Door state machine with smooth opening/closing animation:
- 0.5 second duration to open and 0.5 seconds to close
- Smoothstep easing for natural motion
- `openAmount` tracks progress (0 to 1)
- `doorAngle` calculated as `Math.PI / 180 * 100 * openAmount`
- Collider hides when `openAmount > 0.25` during opening, returns when `< 0.25` during closing
- `canClose(actorPositions)` refuses if any actor is within 1.2 units of the doorway
- Returns `{ allowed: false, reason: 'Something is in the way' }` when blocked

#### Inventory System (`core/static/core/ui/inventory.js`)
Local storage for items with stacking rules:
- `ITEM_CATALOG` defines items with stacking properties:
  - `student_id`: No stacks, single copy only
  - `notebook`: Stacks
  - `water_bottle`: Stacks
  - `phone`: No stacks, single copy only
- `createInventory()` returns methods: `add`, `remove`, `count`, `list`, `has`, `clear`, `onChange`, `getCatalog`, `getDisplayName`, `canStack`
- `pickUpItem(inventory, item, actorId)` adds item and returns pickup event

#### Gesture Controller (`core/static/core/ui/gestures.js`)
Bone animation controller for character gestures:
- `createGestureController()` returns object with `registry`, `createReachGesture`, `playReach(model, mixer)`, `update(dt)`, `register`, `unregister`
- `update(dt)` advances all active gestures with real delta time
- Gestures have `start(model, mixer)`, `stop()`, `isComplete()`, `duration`, `name`
- `updateGestures(controller, dt)` helper for batch updating gestures

#### Interaction UI (`core/static/core/ui/interactionUI.js`)
DOM UI built purely in JavaScript:
- `createInteractionUI(THREE, config)` creates prompt container, key label, message overlay, and inventory panel
- `setPrompt(text)` shows/hides interaction prompt
- `setMessage(text, duration)` shows transient message with fade-out
- `setInventory(items)` updates inventory display
- `isTyping()` checks if an input element is focused (prevents interaction during text entry)
- `update()` handles message fade animation

#### Test Hut (`core/static/core/world/testHut.js`)
Test hut placement and construction:
- Centered at `x = 25`, `z = 140`, facing the spawn point
- Position validated to be at least 3 units from campus obstacles, perimeter walls, and spawn
- Two-segment front wall with 2-unit gap for the door
- Wall meshes and colliders built from same segment data (never disagree)
- Returns `wallColliders`, `doorSpec`, and `pickups` (Notebook, Water Bottle inside; Student ID, Phone outside front)
- `buildTestHut(THREE, scene, config)` constructs the hut
- `animatePickupItems(items, dt)` rotates pickup meshes for visual feedback

#### Game Module (`core/static/core/ui/game.js`)
Main game integration:
- Imports interaction system, door system, inventory, gesture controller, test hut
- Module-level `doorMesh` variable accessible in `animate()` loop
- `rebuildObstacles()` merges campus colliders, hut walls, and door collider for pathfinding
- Interaction loop:
  1. `interactionSystem.update(player.position, player.rotation.y, delta)` each frame
  2. Check `keys.KeyF` and `!interactionUI.isTyping()` for interaction
  3. `handleInteraction()` calls `interactionSystem.interact('player')` on F press
- Door animation: `doorMesh.hingePivot.rotation.y = doorSystem.doorAngle` for Y-axis rotation
- `invalidateGrid()` called when door state changes
- `animatePickupItems(hutData.pickups, delta)` for pickup rotation animation

### Pathfinding (`core/static/core/ui/pathfinding.js`)
A* pathfinding with binary heap optimization:
- `initPathfinding(THREE)` initializes internal state
- `invalidateGrid()` clears cached grid when obstacles change
- `findPath(start, goal, obstacles)` returns array of positions

### Camera (`core/static/core/ui/cameraRig.js`)
First-person camera controller:
- Orbital camera following player
- `applyToCamera(camera, delta, playerPos, obstacles)` updates camera position
- `resetBehind(yaw)` resets camera to behind player orientation

### Campus (`core/static/core/world/campus.js`)
Campus layout and colliders:
- `CAMPUS_WIDTH` and perimeter dimensions
- `buildCampus(THREE, scene)` returns `{ colliders, spawnPoint, walls }`

## Test Files

### `tests/interactions.test.mjs`
Comprehensive interaction system tests:
1. Nearest target and cone detection (110-degree cone)
2. Radius checking for pickups (each uses own `interactionRadius`)
3. Radius checking for doors
4. Cooldown blocking (0.35s from accumulated `dt`)
5. Actor object structure passed to `onInteract` (`position`, `facing`, `id`)
6. Door open/close timing (0.5s each direction)
7. `door.update()` without global THREE
8. Locked door behavior
9. Collider state during open/close (disappears at `openAmount > 0.25`, returns at `< 0.25`)
10. `canClose` blocking with actors in doorway
11. Item pickup stacking rules
12. Event object structure (`type`, `actorId`, `targetId`, `action`, `data`, `time`)
13. `createDoorMesh` has no circular reference (verified by UUID tracking)

### `tests/imports.test.mjs`
Module import verification:
- Verifies all named exports from local modules exist
- Creates real instances (gesture controller, inventory, door, interaction system)
- Checks all methods game.js calls on each instance exist

## Game Loop

```
Animation Loop:
  1. Process physics (gravity, movement)
  2. Update camera
  3. Update gestures with delta
  4. Update interaction system with actor position/facing/dt
  5. Check F key for interaction
  6. Update door state and mesh rotation
  7. Animate pickup items
  8. Render scene
```

## Key Design Decisions

1. **Dt-based timing**: Cooldown, door opening, and animations all use real delta time passed from the game clock, not `performance.now()` - this enables deterministic testing.

2. **Separate concerns**: Interaction logic (`interactions.js`) is pure and testable, while `game.js` handles scene integration and rendering.

3. **Individual radii**: Each interactable defines its own `interactionRadius`, allowing doors and pickups to have different detection distances.

4. **State machine doors**: Doors use explicit states (`closed`, `opening`, `open`, `closing`) with smooth transition timing.

5. **Collider sync**: Test hut ensures wall meshes and colliders never disagree by building from the same segment data.