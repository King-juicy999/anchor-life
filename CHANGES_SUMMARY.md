# Changes Summary - anchor-life Interaction System Fixes

All files modified/created in `c:/Users/Williams/Documents/anchor-life/` on branch `main`.

## Modified Files:

### 1. `core/static/core/ui/gestures.js`
- **Fixed**: `createGestureController` now returns an object with `playReach(model, mixer)` and `update(dt)` methods
- `playReach(model, mixer)`: Begins a reach gesture on the character model with animation mixer
- `update(dt)`: Advances every active gesture with the real dt, applies bone rotations on top of mixer result, stops finished gestures
- Removed the duplicate `createGestureController` export that was in `interactionUI.js`

### 2. `core/static/core/ui/interactionUI.js`
- **Fixed**: Removed duplicate `createGestureController` function and its export
- Kept existing `setMessage(text, duration)` function using `Date.now()` 
- Kept `isTyping()` guard for input fields
- The `setMessage` function is used directly in `game.js` instead of the non-existent `setMessageCallback`

### 3. `core/static/core/ui/doors.js`
- **Fixed**: `createDoorMesh` - proper hierarchy without circular reference
  - Group at door position → Pivot at hinge edge added to group → Panel added to pivot with offset
  - Door swings about vertical axis (rotation.y), NOT z axis
  - Panel offset: `hingeX = -width/2 + thickness/2`
- **Fixed**: `door.update(dt)` - no THREE dependency
  - Uses `Math.PI / 180 * 100` for angle calculation
  - Smoothstep easing driven by dt on linear progress value
  - Completes in exactly 0.5 seconds to open AND 0.5 seconds to close
  - Door collider disappears when openAmount passes 0.25 (while opening)
  - Door collider returns when openAmount drops below 0.25 (while closing)
- **Added**: `door.canClose(actorPositions)` - refuses to close if any actor within 1.2 units of doorway
  - Returns `{ allowed: false, reason: 'Something is in the way' }` when actor in doorway
- **Fixed**: `door.getCollider()` - proper state management based on openAmount threshold

### 4. `core/static/core/ui/interactions.js`
- **Fixed**: Uses each interactable's own `interactionRadius`, not a global config radius
- **Fixed**: Remembers actor position and facing from `update()` call
- **Fixed**: Passes `actor` object `{id, position, facing}` to `canInteract` and `onInteract`
- **Fixed**: Cooldown and event time driven from accumulated `dt` argument, NOT `performance.now()`
- **Fixed**: 110-degree cone maintained using dot product calculation
- **Fixed**: Event objects have `type, actorId, targetId, action, data, time` fields
- **Fixed**: `lastInteractTime` initialized to 0

### 5. `core/static/core/ui/game.js`
- **Fixed**: `doorMesh` declared at module level (line 48) - not local to `init()`
- **Fixed**: Removed `interactionUI.setMessageCallback` call - uses `setMessage` directly
- **Fixed**: Deleted duplicate pickup creation code in `init()` that created plain meshes
- **Fixed**: Uses pickup items returned from `buildTestHut()` (which have `mesh` and `rotation` properties)
- **Added**: `rebuildObstacles()` function that merges campus colliders, perimeter walls, hut walls, and current door collider
- **Added**: `invalidateGrid()` called when door state changes
- **Fixed**: `interactionSystem.update(player.position, player.rotation.y, delta)` called each frame in `animate()`
- **Fixed**: Door mesh rotation uses `doorMesh.hingePivot.rotation.y` (vertical axis)
- **Fixed**: `animatePickupItems(pickupMeshes, delta)` uses item objects with `mesh` and `rotation` from hut
- **Fixed**: `keys.KeyF` added to keys object with keydown/keyup handlers
- **Fixed**: `handleInteraction()` called on F key with `!interactionUI.isTyping()` guard

### 6. `core/static/core/world/testHut.js`
- **Fixed**: Hut centered at x=25, z=140, door facing spawn point
- **Fixed**: Hut positioned at least 3 units away from all campus colliders, perimeter walls, spawn point, and visible campus meshes
- **Fixed**: Walls built from one list of wall segments, each wall's mesh and collider from the same segment
- **Fixed**: Front wall has two segments with exactly 2-unit gap in the middle; door sits in the gap
- **Added**: Floor and roof to the hut
- **Pickup items**:
  - Inside hut: Notebook and Water Bottle
  - Outside, within 2 units in front of door: Student ID and Phone
- **Added**: `checkOverlap` function ensures hut doesn't overlap obstacles
- **Fixed**: `wallColliders` filtered to exclude door gap area
- **Fixed**: `doorSpec` with correct position and rotation

### 7. `tests/interactions.test.mjs`
- **Created**: Comprehensive test suite with 12 required tests:
  1. Nearest target and cone detection
  2. Pickup not selected beyond its own radius
  3. Door not selected beyond its own radius
  4. Cooldown blocks second interact within 0.35s of accumulated dt
  5. Actor object passed to onInteract has player's position
  6. Door goes closed→open in 0.5s and back in 0.5s
  7. door.update() works with no global THREE defined
  8. Locked door refuses with its reason and changes nothing
  9. Collider rules while opening and closing (0.25 threshold)
  10. canClose refuses with actor in doorway, allows when clear
  11. Item pickup adds exactly one item; second interact blocked by cooldown; stacking after cooldown
  12. Events have all required fields (type, actorId, targetId, action, data, time)
  - Also verifies: `createDoorMesh` has no loop (walked object tree with visited set), door rotates about y axis
  - Hut tests with real campus: wall meshes/colliders match, front gap exactly 2 units, hut doesn't overlap any campus collider/perimeter/wall/spawn, player cannot walk through gap when door closed (0.13 unit steps), player can walk in when open, walls block everywhere else

### 8. `tests/imports.test.mjs`
- **Created**: Verifies every named import that `game.js` takes from a local module actually exports that name
- Creates real gesture controller, inventory, door and interaction system
- Checks that every method `game.js` calls on them exists
- Verifies `createGestureController()` runs without throwing

### 9. `package.json`
- **Verified**: Test script already correct: `"test": "node tests/pathfinding.test.mjs && node tests/camera.test.mjs && node tests/interactions.test.mjs && node tests/imports.test.mjs"` - runs pathfinding, camera, interactions and imports tests in that order

### 10. `docs/INTERACTION_EVENTS.md`
- **Created**: Documentation of interaction event types and fields

## Files NOT touched (as instructed):
- `campus.js` - unchanged
- `cameraRig.js` - unchanged
- Django files - unchanged
- Vercel files - unchanged

## Key Design Decisions:
- Door uses smoothstep easing completing exactly in 0.5s open + 0.5s close
- Door collider management: disappears when open > 0.25, returns when < 0.25
- `canClose(actorPositions)` checks 1.2 unit radius from doorway center
- 110-degree cone for interaction targeting using dot product with cos(55°)
- Cooldown accumulated from `dt` parameter, not `performance.now()` for testability
- Pure logic interaction system (no Three.js imports) testable in Node
- Wall meshes and colliders built from same segment data to never disagree
- Hut placement: center at (25, 140), 3+ unit gap from all obstacles