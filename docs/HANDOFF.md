# Anchor Life handoff (26 December 2026)

Latest code commit: 931d9b9, Move the sports store to the wall and shift the court and pitch (pushed). Money fix in the ATM, wider main gate with its closed blue side, security post against the gate tower and the store move are done: do not redo or move them.

Three.js campus game with a Django Channels server. Game on Vercel (anchor-life-nine.vercel.app), server on Render (anchor-life-server, free plan, Frankfurt).

## Next work, in order
1. Player character: realistic Nigerian university students, one male and one female, picked on entering, seen correctly by other players. Never Roblox, Minecraft or block shapes.
2. Guards that look and move like real people.
3. Sign in book at the security window, saved by the server.
4. All remaining faculties.
5. Demo version.

### Player character
Made with Meshy. Show concept images and credit cost, then wait for approval before spending. Light enough for phones (aim: 10,000 triangles, one 1024 texture, under 2 MB each). Animations: idle, walk, run, sit, pick up, check item, open door. Idle extras: female checks hair and nails, male checks outfit and turns the head. The owner animates whatever Meshy lacks.

Status (26 December): no image or model made and no credits spent. The claude.ai workspace cannot resolve api.meshy.ai. The owner must allow api.meshy.ai, www.meshy.ai and assets.meshy.ai, then approve a browser login. No key in chat or in the repository.

Cost from https://docs.meshy.ai/en/api/pricing (stored copy of 27 October, check again before spending), per student: concept image 9, textured model 30, remesh to 10,000 triangles 5, rigging 5, six library clips 18. Total 67, or 134 for both. Run should come with rigging. Not approved yet.

Catalog ids: walk 30 (male) or 1 (female), sit 33 (male) or 32 (female), pick up 276 (male), pick up and inspect 281 (female), door 285. No clip found by name for hair, nails, outfit or male item check.

Built and waiting for the models: Female or Male choice on the character screen, the server stores and shares it with the current animation, and each student is drawn from their own file. Put female.glb and male.glb in core/static/core/models and point GAME_CONFIG.player.models at them. Clip names the code reads: Idle, Walk, Run, Sit, Check (idle extra). PickUp, CheckItem and OpenDoor are accepted by the server but not played yet. Render must redeploy after this push.

Code still to change with the model:
- ui/sportsPlay.js, ui/seating.js and ui/gestures.js turn bones of the old 7 bone rig by name. Map them to the new skeleton without renaming functions.
- ui/skin.js colours by material name; a Meshy model has a painted texture. Owner to decide whether colour choice stays.

Branch feature/character-replacement-refactor: scripts/create-character-model.mjs (crashed, built from basic shapes) and the unused gltf-pipeline package are removed, and the guards' dark eyes and hair buns are back. The black dot near the player was the empty basketball menu in ui/basketball.js, now hidden until it has buttons. Owner to decide whether docs/character-design-spec.md (wrongly mentions Phaser) and docs/character-placeholder.svg stay.

## How the owner works
- Do the work yourself; never hand him a prompt for another AI. No key or password in the repository.
- Before moving or reshaping a building, draw a top view sketch and wait for his yes.
- Simplest code, professional, no React. Do not rename existing functions or variables. Never use a hyphen as a dash in text.
- Never push for him. Give the changed files, then the commit message and commands (PowerShell).
- He says "check" after a push: verify the real files and measure, do not trust tests alone.
- `npm test` and `python manage.py test core` must pass before every push.
- Keep replies short and explain hard problems with a specific example. Ask when a location or design is unclear.
- Run the game locally with `python manage.py runserver 8000` (always port 8000).
- Update this file at least after every five messages.
- Server variables: SECRET_KEY, DEBUG=0, ALLOWED_ORIGINS, ADMIN_KEY, ADMIN_NAME. Never commit their values.

## Built
Grey interlocking paving, game menus with saved name, colours and last spot, multiplayer with chat and name tags, admin (name plus key) with /fly /time /xray /kick /ban /unban, basketball solo, practice and matches, football, hostel entrance (no inside yet), Law Faculty and Block B (ground plus two), mesh batching against lag (world/batch.js).

## Last work: Back of Fac and the ATM (e35a754)
The owner asked for the code straight away, to test in game himself. He said the space is small, so keep things close; the generator must be merged with the wall near the ATM and bank; the ATM must work like Nigerian banking because payments come next; every seat must use the existing seating system.

Units: positions are campus metres (the world is 1.5 times bigger). +x is east, +z is south toward the main gate.

### Files
| File | What changed |
|---|---|
| world/areas/backYard.js (new) | Bank, vault, two ATMs, generator, three tables, metal bench. Positions are the constants BANK, ATMS, TABLES, BENCH |
| world/campus.js | Adds the yard and returns `atms`; yard seats join the sports seats |
| ui/atm.js (new) | ATM screens. Holds no money |
| ui/game.js | Registers each ATM as an interactable of type `atm` (F to use) |
| ui/multiplayer.js | Passes server `bank` messages on as a `bank` window event |
| core/bank.py (new) | Accounts and every ATM rule |
| core/consumers.py | Handles `bank` messages |
| core/test_bank.py (new) | Withdrawal limits, card blocking, transfer |

### Layout
The west main wall is at x -93 (campusData.js boundary). menu.js keeps a saved spot from loading beyond it.

Along the gate side main wall, west to east: generator (x -92.5 to -88), Zenith with vault (x -88 to -78), FCMB (x -78 to -68), then a navy blue gate flat on the main wall at x -65.8 that never opens.

A low dividing wall (3 m) stands at x -63.6. A second low wall at x -43 has a brown gate with gold railings that opens with F (door id yard_gate). Inner walls must stay low so the yard is visible from the Law Faculty balconies.

Tables at (-80,142), (-72,142), (-76,148). Metal bench at x -91.6. Two ATMs per bank; FCMB charges N100 per withdrawal because accounts are with Zenith.

### Main gate
The wall step beside the main gate (x 28) is removed. The boundary in campusData.js now runs straight from (28,182) to (-40.85,162.3).

Owner approved layout: the security post is a small upright box (x 34.6 to 39, z 175 to 180.2) against the front of the gate tower, window to the open east side, door on the west side, inside only one table and chair. The closed blue gate (x 32.8 to 37.4) is directly behind it with the parents' blue bench. The open side runs east to the pillar at x 52; the guards' umbrella is at x 54.5, z 171. ui/guards.js has 8 guards: 5 roam, 1 at the window, 2 under the umbrella. Nobody can pass the main gate, admin included. Code is in world/areas/gate.js and ui/guards.js.

The avenue trees and the two south plaza corner trees are removed. No trees on that side.

### ATM rules
Insert card, 4 digit game PIN (never a real one), then withdrawal, balance, transfer or change PIN. Multiples of N500, N20,000 per withdrawal, N100,000 a day, card before cash. Three wrong PINs block the card for 5 minutes. Opening balance N50,000, which can be withdrawn but never transferred (stops money farming with new browsers). Only money earned or received can be sent, and nothing earns money yet. No fees. Accounts are per browser (device id).

For payments, use `bank.pay(sender, receiver, amount)` in core/bank.py. `pay` does not check the opening money rule, so add that check before one student can pay another. The server must stay the one that moves money.

Each bank has two ATMs. Accounts are with Zenith, so an FCMB ATM charges N100 per withdrawal (core/bank.py, screens in core/static/core/ui/atm.js).

### Traps
- Send bank replies as the `bank` event, not `net`: basketball.js reads `net` and would lose the current match.
- atm.js stops keydown from reaching the window, so typing does not move the player.
- batch.js only groups boxes taller than 0.2, so the tiles are 0.22.

### Checked and not checked
npm and Django tests passed; not viewed in a browser.

## Open
Load checks on resumption, seizing immoral dressing, breaking up fights, lunchtime, guards living and changing on the Law Faculty ground floor, opening doors, AI chat by text and voice (needs an AI service chosen; key only on Render), umbrella and chairs for students by the gate.

## Later
Heat and thirst for students, Park of Life (not yet described), third faculty floor, Block B insides, bigger hostel with a low wall between its wings (waiting for photos), accounts with a database, permanent bans, fouls and free throws.

### Sports area (owner chose this to match the real school)
The court, seats and pitch sit 4 m further from the main wall (pitch z 79 to 147, net z 150 to 174). The sports store (building 51, x 74 to 87.5) stands between the court and the wall. The pitch cannot move further without crowding the Boys' Hostel walk.
