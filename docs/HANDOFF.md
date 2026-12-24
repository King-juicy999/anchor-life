# Anchor Life handoff (24 December 2026)

Latest commit when written: 5122db3, Group identical meshes to reduce lag

Three.js campus game with a Django Channels server. Game on Vercel (anchor-life-nine.vercel.app), server on Render (anchor-life-server, free plan, Frankfurt).

## How the owner works
- Simplest code, professional, no React. Do not rename existing functions or variables. Never use a hyphen as a dash in text.
- Never push for him. Give the changed files, then the commit message and commands (PowerShell).
- He says "check" after a push: verify the real files and measure, do not trust tests alone.
- `npm test` and `python manage.py test core` must pass before every push.
- Server variables: SECRET_KEY, DEBUG=0, ALLOWED_ORIGINS, ADMIN_KEY, ADMIN_NAME. Never commit their values.

## Built
Grey interlocking paving, game menus with saved name, colours and last spot, multiplayer with chat and name tags, admin (name plus key) with /fly /time /xray /kick /ban /unban, basketball solo, practice and matches, football, hostel entrance (no inside yet), Law Faculty and Block B (ground plus two), mesh batching against lag (world/batch.js).

## Next: Back of Fac
Plan: docs/back-of-fac-grid.png. Columns A to G start at x = -120, rows 1 to 10 at z = -20, each square is 20 m (gate at +z).
Keep the main wall: gate at the front centre, walls spread from it, curves only at the back. Everything is small.

| Square | What goes there |
| --- | --- |
| A9, B9 | Zenith Bank and vault with ATMs, small, on the wall, facing the seating |
| A8 | Generator that powers the bank |
| A7 | Metal bench with one cover overhead, against the wall |
| Middle of B6, B7, C7 | 3 tables in a close triangle: one left, one right, one in front |

Each table: square, black tiles, shade tree in the middle, 4 long black tiled benches around it.

Also at the back: a single storey shop building that sells at the front and the back, with a narrow walkway between it and the wall where the sellers stay. Its square is not yet given. Another side of campus has the same benches and tables; location not yet given.

## Later
Heat and thirst for students, Park of Life (not yet described), third faculty floor, Block B insides, bigger hostel with a low wall between its wings (waiting for photos), accounts with a database, permanent bans, fouls and free throws.
