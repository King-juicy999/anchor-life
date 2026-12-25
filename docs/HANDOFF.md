# Anchor Life handoff (25 December 2026)

Latest code commit: e35a754, Add Back of Fac yard with Zenith Bank, working ATM and seating (pushed; owner testing)

Three.js campus game with a Django Channels server. Game on Vercel (anchor-life-nine.vercel.app), server on Render (anchor-life-server, free plan, Frankfurt).

## How the owner works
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
Bank x -104 to -94 on the gate side wall (z 154.5), generator just west of it. Tables at (-89,122), (-81,122), (-85,129). Bench at x -118.6, z 119 to 129. These are nearer the bank than the first grid squares, on purpose.

The faculty blocks reach further west than docs/back-of-fac-grid.png shows: Block B to about x -50 (balcony -59.5). Do not put anything there.

### ATM rules
Insert card, 4 digit game PIN (never a real one), then withdrawal, balance, transfer or change PIN. Multiples of N500, N20,000 per withdrawal, N100,000 a day, card before cash. Three wrong PINs block the card for 5 minutes. Opening balance N50,000, which can be withdrawn but never transferred (stops money farming with new browsers). Only money earned or received can be sent, and nothing earns money yet. No fees. Accounts are per browser (device id).

For payments, use `bank.pay(sender, receiver, amount)` in core/bank.py. `pay` does not check the opening money rule, so add that check before one student can pay another. The server must stay the one that moves money.

### Traps
- Send bank replies as the `bank` event, not `net`: basketball.js reads `net` and would lose the current match.
- atm.js stops keydown from reaching the window, so typing does not move the player.
- batch.js only groups boxes taller than 0.2, so the tiles are 0.22.

### Checked and not checked
npm test and 21 Django tests passed. In a local browser: created a PIN, withdrew N5,000, checked balance, sat at a table. Not tried in the browser: transfer (unit test only), change PIN (no test), the metal bench, phones, and the live site.

## Open
- Shop: single storey, sells front and back, narrow walkway to the wall for sellers. Ask the owner for its grid square.
- Another side of campus gets the same benches and tables. Ask where.
- Accounts are in memory: a server restart or sleep resets balances, and clearing browser data gives a fresh N50,000. Add a database and real player accounts before real payments.

## Later
Heat and thirst for students, Park of Life (not yet described), third faculty floor, Block B insides, bigger hostel with a low wall between its wings (waiting for photos), accounts with a database, permanent bans, fouls and free throws.
