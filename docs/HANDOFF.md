# Anchor Life handoff (24 December 2026)

Latest commit when written: 85cb9e2, then the Back of Fac yard and ATM (waiting for the owner to push)

Three.js campus game with a Django Channels server. Game on Vercel (anchor-life-nine.vercel.app), server on Render (anchor-life-server, free plan, Frankfurt).

## How the owner works
- Simplest code, professional, no React. Do not rename existing functions or variables. Never use a hyphen as a dash in text.
- Never push for him. Give the changed files, then the commit message and commands (PowerShell).
- He says "check" after a push: verify the real files and measure, do not trust tests alone.
- `npm test` and `python manage.py test core` must pass before every push.
- Server variables: SECRET_KEY, DEBUG=0, ALLOWED_ORIGINS, ADMIN_KEY, ADMIN_NAME. Never commit their values.

## Built
Grey interlocking paving, game menus with saved name, colours and last spot, multiplayer with chat and name tags, admin (name plus key) with /fly /time /xray /kick /ban /unban, basketball solo, practice and matches, football, hostel entrance (no inside yet), Law Faculty and Block B (ground plus two), mesh batching against lag (world/batch.js).

## Back of Fac (built 24 December, owner is testing)
world/areas/backYard.js holds every position. Keep things close together: the school is small. This overrides the exact grid squares.

Built: Zenith Bank and vault on the gate side wall with two ATMs facing the seating, generator set into the wall right beside the bank, three black tiled tables with shade trees and four benches each, covered metal bench on the west wall. Every bench uses the existing seating system.

ATM: screen in ui/atm.js, all rules in core/bank.py, over the multiplayer socket. Own game PIN, three wrong tries block the card for 5 minutes, N20,000 per withdrawal, N100,000 a day, transfers by 10 digit account number, no fees (everyone banks with Zenith). bank.pay() is the function for payments.

Before real payments: accounts are in memory, so a server restart or sleep resets them, and clearing browser storage gives a fresh N50,000. Needs a database and real player accounts.

Not built: the shop (grid square not yet given). Another side of campus has the same benches and tables; location not yet given.

## Later
Heat and thirst for students, Park of Life (not yet described), third faculty floor, Block B insides, bigger hostel with a low wall between its wings (waiting for photos), accounts with a database, permanent bans, fouls and free throws.
