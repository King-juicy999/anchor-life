# Anchor Life handoff (26 December 2026)

Latest pushed commit on student-characters: 15aa735, realistic students, emotes, shared doors and Block C. Money fix in the ATM, wider main gate with its closed blue side, security post against the gate tower and the store move are done: do not redo or move them.

Three.js campus game with a Django Channels server. Game on Vercel (anchor-life-nine.vercel.app), server on Render (anchor-life-server, free plan, Frankfurt).

## Optimisation (29 December)
Waiting for his test. Frontend only. Three quality levels (ui/quality.js): high has every effect, medium (now the default on computers) keeps textured surfaces and light beams without bloom, floor reflection, colour grading or clear coats, low (phones) is flat. ?quality=high, medium or low overrides. Drawing sharpness steps down while the game runs under 40 frames a second. The Tab menu now has Profile and Settings tabs (ui/skills.js): graphics level, frame rate counter, look speed, easy controls, auto shooting. Buildings come next.

## Realism, seven steps (started 28 December)
He wants the game to look and feel real, done one step at a time, before the connectors continue: 1 procedural instancing, 2 PBR textures, 3 clear coats, 4 planar reflection, 5 immersive bloom, 6 volumetric light, 7 colour grading.

Step 1, branch realism-1-instancing made from d-true-scale, waiting for his test. batch.js draws look-alike boxes in one call with per instance colour (window glass excluded for the night glow). plants.js replaces every ball tree and hedge with instanced leaves, grass and fallen leaves from a seeded random number. Draw calls on the wide campus view went from 2,799 to about 1,290. tests/instancing.test.mjs guards it.

Step 2, PBR, same branch (he wants the realism steps kept on realism-1-instancing). surfaces.js swaps flat materials for physically based ones by colour, with textures generated in code and placed by world position. Phones keep the light materials; ?quality=high or low overrides. 

Step 3, clear coats, same branch, waiting for his test: a glossy layer on floor tiles, door parts and copiers (mesh.userData.coat). 

Step 4, planar reflection, same branch, waiting for his test: world/mirror.js, one Reflector that moves to the faculty or D Block floor under the player (off on phones). 

Step 5, immersive bloom, same branch, waiting for his test: world/bloom.js (off on phones; materials glow with userData.glow). 

Step 6, volumetric lighting, same branch, waiting for his test: world/shafts.js, cones under lamps (userData.shaft) and daytime beams at windows (userData.sunshaft, so far only the D Block 1 window). Off on phones. 

Step 7, colour grading, same branch, waiting for his test: the GRADE pass at the end of world/bloom.js (off on phones). This completes the realism list.

Before steps 3 to 7: many phones play this game, so give each heavy effect a low quality switch.

## D Block 1 at true scale (28 December)
Branch d-true-scale, made from main after pull request #1 was merged. His words: room not too wide, stairs and printing place closer, cyber cafe stock behind the attendants, everything sized to the character. The character was right (1.76 m); the furniture was too small. Now tables 0.76, seats 0.47, door leaves 2.1. The first flight climbs to the half landing. Second flight and upper floor are not built. Benches elsewhere still use 0.3 and look low.

## D Block 1, final correction (28 December, sizes above are replaced)
Branch d-printing-corner, waiting for his test. The back wall stays and the stairs run against it (the "no back wall" note below was a misunderstanding). The front has one normal window only, with the long bench leaning on it. Everything else is as in the approved top view.

## D Block 1, approved layout (28 December, back wall and window replaced)
Branch d-printing-corner, waiting for his test. He approved a top view: room wide side to side (z 31 to 51, Block E now ends at 31) and short toward the stairs (x -20 to -6). Door on the left onto open floor. Long bench leaning on the front window on the right, attendants behind it facing the window, two big copiers on the right wall. No back wall: the stairs stand there and go up. Not climbable yet.

## D Block 1, second pass (28 December, replaced)
Same branch d-printing-corner, waiting for his test. His screenshots: printing place is on the right as you walk in, the room is much longer (width unchanged), no partition wall or opening before the stairs, stairs merged with the wall, white rails like the faculty stairs (addRail in lawHalls.js, shared). Stairs still not climbable.

## D Block 1 printing corner (28 December, first pass, placement replaced)
Branch d-printing-corner, made from main, waiting for his test. Frontend only. His correction: the printing place takes one corner only, on the left as you walk in, with everything there, including the two big copiers. Nothing on the right. The stairs are at the back, behind the chairs, going to the 1st, 2nd and 3rd floor. All the connectors have stairs like this but only this one has a printing place.

Built: corner furniture, the two copiers (shared with printShop.js), a wider opening in the back wall and the first stair flight with its half landing. The stairs cannot be climbed yet and the upper floors are not built. He will screenshot the real place when back at school; adjust from that. Ask whether the Block C printing place should stay.

## D Block 1 printing office (28 December)
Waiting for his test. D Block 1 is the connector between Blocks D and E, the one with two window columns and D's balconies on the left (world/areas/dConnector.js, x -22 to -6, z 40.5 to 51). Its ground floor is open: standard door (d1_door), two glass windows, printers, laptops, seats, and an empty space behind the back wall (x -17) where the stairs will start from inside. Block E is now cut at z 40.5. Upper floors are not enterable. He will take photos of the real printing office at school; furnish from those when they come.

Next, one at a time: the D Block connectors. He says they are real buildings with their own entrances and are very important, and only D Block 1 is used. Stairs start inside D Block 1, at the back of the printing office, with a door there that he mentioned; ask before building them.

## Block D (28 December)
Branch d-block, made from main, waiting for his test. Frontend only. Same building as B and C at dx -15, dz -81 (BLOCK_D in faculty.js), door ids d_, linked to C, and to E through D Block 1. E is still solid. He says D is different inside; he has not yet said how, so the ground floor is the standard one until he does. Ask him before changing it.

He is not happy with how vaulting feels but will use it for now; improve it later.

## Vaulting (27 December)
Branch vaulting, made from main, waiting for his test. Frontend only. Face a bench and press Space (ui/vault.js). It uses the bench seats, plus the two plain benches by the gate (gate.benches, campus.vaults). The metal bench in the back yard has a backrest and is left out. Others see the vault through the same shared pose as basketball. No vault while holding a ball. Faculties come next.

## Menu speed (27 December)
Branch menu-speed, waiting for his test. Frontend only. The campus behind the menu is drawn once a second, clothes are only repainted when they change, and the fitting room is prepared early. In a headless browser most screens went from about 250 ms to under 40 ms; the first visit to the character screen and colour changes are still 0.1 to 0.6 s there.

## Smoother layup and pass (27 December)
Branch smooth-moves, made from easy-controls (pushed, not merged), waiting for his test. Frontend only. Layup drives to the ring with knees bending, passes can be made while running, a catch settles into the hands, and running with a pass held for over 0.9 s is travelling.

His queue, one at a time: the faculties, starting with Block D. The skills system is a future project, written down in docs/SKILLS.md; do not build it yet.

## Easy controls, keyboard only (27 December)
Branch easy-controls, waiting for his test. Frontend only, so Render does not need a redeploy. For players with no mouse (laptops assumed, he has not confirmed). Switch is at the top of the court menu and in the Tab menu, saved in the browser. On: Space shoots (hold and let go), Enter passes, the player turns with the arrows, auto shooting is on. Arrows and Enter work in the court, Tab, ATM and main menus (ui/easy.js). Phones are not covered. Smoother layup and pass, then vaulting, come after this.

## Shooting skills and Tab menu (27 December)
Branch shooting-skills, waiting for his test (bank.py changed, so Render must redeploy). Basketball sync is on main. Tab menu (ui/skills.js), auto shooting toggle that faces and pans to the hoop, timing meter, shooting level 0 to 10 saved in the browser only (no accounts yet, so it can be edited). Next: smoother layup and pass, then vaulting.

## Basketball sync and court menu (27 December)
Branch basketball-sync, waiting for his test. Basketball poses and the ball reach other players (server checks them, so Render must redeploy). Rules apply only in a solo run or match. The mode picker is a popup (M). Dribble smoothed. Basketball animation is on main.

His next asks, in order: auto camera assist for shooting (toggle, no first person), shooting help with skill that grows as you score, Tab menu with skills and money (each player's own, nothing pauses for others), smoother layup and pass, then vaulting.

## Basketball animation (27 December)
Branch basketball-animation, waiting for his test (also carries the guard heights). Ball heights and jumps now follow the player's height, hands reach the ball with bent elbows (createPoser in ui/sportsPlay.js) and knees bend. Other players still do not see basketball moves: poses are not sent to them. Next: vaulting over benches, one thing at a time. Lower floors still wait for his yes.

## True scale (27 December)
Branch true-scale, waiting for his test. The player measures 1.78 m in game and the goal is the real 2.44 m. Guards were only 1.45 m and are now 1.62 to 1.80 m.

Proposed, waiting for his yes: faculty floors 4.5 m to 3.5 m and doors 4.2 m to 2.7 m, footprints unchanged. After that, the next block.

## Camera and speed (27 December)
Checked and merged into main (0dca5ea). Main is the only branch.

Mouse look (ui/mouseLook.js): click once to wake it. The mouse locks so he can turn all the way round, and frees itself after 3 seconds without movement (not while running).

Running (ui/autoRun.js): tap W twice to run hands free, tap W or S to stop. Shift no longer runs. Arrow keys turn the view, and A and D steer while running. Look speed is lower (0.0015) with a slider in the main menu.

Lag: shadows are now drawn only when the sun changes, so about 2,300 draw calls a frame fell to about 300 at the spawn point. Players, guards and balls cast no shadow. The camera skips far colliders.

Not changed: walking speed (moveSpeed 10 is about 6.7 m/s on this map). Ask him before changing it.

## 27 December
Branch printers-and-windows (from main), waiting for his test: copiers resized to floor standing office size (about 1.3 m); windows on Blocks A, B and C are real see through glass with holes cut in the wall (seeThrough in world/kit.js). D and E keep painted windows. Printing is not usable yet (later). Next: security AI (guards), then realism and scale.

## Wardrobe (27 December)
Branch customise (includes the printers and windows work), waiting for his test: fitting room with a 3D preview (ui/preview.js), five tops, four trousers, colours and shoes (ui/skin.js). Clothes are painted over the body texture and baggy legs are widened in code, so there are no skirts, gowns or real collars yet; those need new models. The server accepts the new look keys (core/consumers.py), so Render must redeploy. Security AI waits until this is tested.

## Next work, in order
One item at a time, each tested by the owner before the next.

1. Debug numbers removed (3dd9d5c, pushed and checked).

Current work (26 December): faculties, C Block first, one thing at a time, then remind him of the next.

- Built on branch c-block-print-shop, waiting for his test: fronts of Blocks A, B and C moved from x 22 to 25 (balcony, doors, signs, paths, plaza with it), railed floor beside the lobby stairs, and the Block C printing place (world/areas/printShop.js) with bench, counter, gap, colour and black and white printers and a storage room behind a door. No staff yet. 25 is the limit: Block C's balcony nearly reaches the road.
- D and E get the same width when they are built.

Queued: smarter guards of normal human size who talk to and question students and recognise clothing and haircut (GTA VI police style), and haircuts for players (needs separate hair models, hair is part of each head now).
2. Player height: chosen within a sensible range, saved, checked by the server, shown to others. Defaults 1.76 m male, 1.65 m female (he is 6 ft 1 in). Check camera, doors, stairs, seats, ball handling and name tags at the shortest and tallest.
3. Guards: real looking, short and tall, scaled against students, not only walking up and down, searching the faculty at night for students.
4. Realistic surroundings: buildings, ground, trees and light. Buildings must suit human height.
5. Proximity voice chat with off switch, group chat, phones (dial, call, text). Tell him services and costs before building.
6. Fighting between students and guards with very good animations.

Later: outfits with some locked, pick up animation, check item action.

Not yet checked: sitting, ball handling and stairs with the new students, and Block C stairs, classrooms and balconies. Jump pose is not visible to other players. Colour buttons do nothing on the new models.

Work starts on a new branch from origin/student-characters, never on main.

### Player character
Source: Microsoft Rocketbox avatars (MIT, licence in core/static/core/models/LICENSE-ROCKETBOX.txt). Meshy is dropped, do not use it. Under 2 MB and about 10,000 triangles each.

Owner decisions (26 December): normal young students, realistic like GTA VI. Casual wear by default, no suits by default. Players customise their look; some clothes are locked. Height is chosen by the player, saved, checked by the server and shared.

Done: male.glb (Male_Adult_12, 1.76 m) and female.glb (Female_Adult_02 body, Business_Female_01 head, skin repainted, 1.65 m) are in the game, made with scripts/convert_character.mjs. The script adds pivots with the old bone names, so sportsPlay.js, seating.js and gestures.js did not change. player.glb is removed. Two players in a browser see each other correctly.

Added: idle looks around and checks every 6 s; Wave (Z), Talk (X), Clap (V) with buttons; door clip on campus doors; jump pose with knee pivots (only on your own screen). The first male.glb could stay cached in a browser.

Owner wants next: realistic environment and guards to match the students, and buildings that suit human height (draw a top view and get his yes before reshaping).

Added: doors opened by one player open for everyone, including late joiners (server keeps them until restart).

Block C is built (approved 26 December): same design as A and B at dx -10, dz -54. Every block is joined by a covered link. D and E stay solid, cut at z 72. Windows on solid parts show lit or dark rooms (world/windows.js).

Owner's queue (26 December): proximity voice chat with off switch, group chat, phones (dial, call, text), realistic world, guards as real people of varied height who patrol inside the faculty at night and look for students, fighting both ways. He is 6 ft 1 in and taller than the guards.

Next: check sitting, doors, stairs and ball handling at the new size; player chosen height (saved, checked by the server, shared); outfits and locked clothes (the colour buttons do nothing on the new models); PickUp clip.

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

### Graphics pass, 29 Dec
The colour grading pass is removed and bloom is softer. Sunlight is gentler and static shadows are 4096. Sharpness never drops below 1. Animations blend in. ui/footShadow.js grounds the player and guards. The guards use the student models in a blue and purple uniform. Frame rate was not measured on real hardware.

## Security, first stage (30 Dec, branch security-catch)
A patrol guard near the gate who sees a student in baggy cargo (a stand in dress rule, `offends` in ui/guards.js) chases, holds and walks them to the post window, asks a question and lets them go for 90 seconds. Running out of the gate yard escapes. It runs on the student's own screen, so others see the student move but not the guard.
Guards now walk clock based rounds over the whole ground floor campus, through doors (ui/nav.js), and chase, search the last place seen and give up. No stairs yet.
Next: owner to confirm the dress rule and the punishment, separate guard models (Rocketbox Security male and female, needs his approval), routes into faculties, memory, daily routine, server control, smoking, fighting, immoral acts, smuggling through an AI plug paid with game coins.

## D Block 1 stairs (30 Dec, branch d-stairs)
The stairs now reach the first floor. Block D's balcony runs into that floor on the Block D side. Waiting for the owner's yes on the walkway top view: 3 m wide at x -10.5, from D Block 1 through D, C and B into the Block A corridor. Second and third floors are not open.

## Walkway (30 Dec, branch d-stairs)
Approved and built: world/areas/walkway.js cuts a 3 m ground floor opening at x -10.5 from D Block 1 into the Block A corridor, walled through the rooms and open at each corridor. Building 52 was also drawn solid by others.js, now excluded.

## Walkway layout, approved by the owner (30 Dec)
This is how every floor is laid out: ground, first, second and third (third not built yet). The walkway goes straight through Blocks D, C, B and A and only divides the rooms: two on each side of it, above and below each corridor. It never cuts through a room.
Built on the ground floor only: walkway at x -14.7 to -11.7, a door at each opening, lights with a switch (F) per stretch, switches are not shared between players. Still to do: the same layout on the first and second floors, and the third floor itself.

## Walkway doors and guards (30 Dec, branch d-stairs)
Owner's rule: one walkway door only, at the front of each block (z 50.85 for D, 78 for C, 105 for B, 132 for A). Do not add doors at the back of a block. The walls now have a painted lower half, skirting and floor joints.
Guard stopping and catching is off (`STOPPING` in ui/guards.js). The owner has not written the campus rules yet: do not turn it on or invent rules.

## Back of Fac shops (30 Dec, branch d-stairs)
Built from the owner's approved top view: world/areas/shops.js, one hollow single floor building 27.5 by 35 m (x -99 to -71.5, z 90 to 125). The owner had the front stretched to x -71.5 after seeing it in game. Front, from the bank end: bread, gadgets and repairs, snacks and pastries. Back: photography, photography, provisions, bookstore, bookstore. The west wall moved to x -102, with the generator and metal bench. The building must not reach halfway along Block C (z 88): another building goes there. No goods or sellers yet.

## Back of Fac seating (30 Dec, branch yard-seating, from d-stairs)
Owner approved top view: the three tree tables stand beside the shops side wall (z 125) with a walkway between, two along it and the third forward toward the banks. He wants them big but not gigantic. After his test: seen from the faculty side, two spots at the back (one each side) and one in front in the centre. Tables 6 m square and 1.2 m high, benches 6.6 m long and 0.6 m high (seats carry `lift`), four seats each. Waiting for his test. Frontend only.

Gutter (31 Dec): owner approved the top view. world/areas/gutter.js, x -63.6 from D Block to the yard wall, 0.3 m high, flowing water under gapped slabs. Still to do: Back of Fac ground 0.3 m below the faculty side, yard wall to 6 m, character about 1.65 m (suggested, not yet confirmed).

Sunken shops side (31 Dec): owner said everything from the shops side goes down a lot, not just a raised gutter. world/areas/sunken.js: x -102 to -64.3, z 71 to 161.7, 0.6 m below the campus, with a block step along the gutter. Wall height and character size still open.

## Deeper shops side (1 January 2027, branch yard-seating)
Owner approved a side view: the shops side sits 1 m below the faculty side (world metres, SUNK.y = -0.67 campus), and the step along the gutter is removed. He will say where the stairs go; do not add any until then. Until the stairs are in, a player walking off the lower ground is still lifted straight back to campus level. Guards now stand on the lower ground. Checked in a headless browser: two players, sitting and the Zenith ATM screen. Not checked: vaulting and guards on the lower ground.

## Long building (2 January 2027, yard-seating)
West wall now bends at z 90 to x -140 and runs to z 44.34, closing back to the old boundary. The sunken ground covers the bay. world/areas/longBuilding.js: lounge with low sitting walls and side openings, Indomie counter, shops opening outward on both sides. Shells only: no shop fittings, selling, or clothing system yet. No stairs yet.
