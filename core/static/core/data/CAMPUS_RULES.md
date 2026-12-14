# Rules for every AI working on the campus build

Several AIs are editing this project at the same time.

1. Edit only the files named in your job. Never touch another job's files, even to fix something. Report it instead.
2. Do not run tests, commit, push or open a browser.
3. Do not edit core/static/core/data/campusData.js or game.js.
4. world/*.js files must not import three. THREE is passed in. They must load in Node, so guard every use of document or canvas with typeof document !== 'undefined'.
5. No React, no Next.js. No image or model downloads.

## Data (core/static/core/data/campusData.js)

`CAMPUS_DATA = { floorHeight, boundary, roads, pitch, buildings, signs }`
Points are [x, z] in metres. +x is east, +z is south. The main gate is at about z = 147, and you enter walking toward -z, so west is on your left.
Each building: `{ id, name, floors, area, wall, roof, balcony?, points, holes }`. points and holes are closed rings (first point repeated).
Height is floors * floorHeight. Never hardcode positions of buildings; read them from the data.

## Shared kit (core/static/core/world/kit.js, written by Job 1)

`export function createKit(THREE)` returns:

- `material(color)` cached MeshLambertMaterial.
- `addBuilding(group, colliders, { points, holes, floors, floorHeight, wall, roof })` walls, roof, a band at each floor, windows on every floor, one painted door (not openable yet), and colliders.
- `addBox(group, colliders, { x, y, z, width, height, depth, color, rotationY = 0, solid = true })` x, y, z is the centre.
- `addWall(group, colliders, { points, height, thickness, color })` along an open or closed line.
- `footprintColliders(points, holes, height)` returns axis aligned boxes.
- `addSign(group, { text, x, y, z, faces })` faces is '+x', '-x', '+z' or '-z'.

Colliders are `{ x, z, width, depth, height }`. Pass colliders = null when nothing should block.

## Area builders

`export function buildX(THREE, kit, data)` returns `{ group, colliders, landmarks }`.
Everything is in world coordinates and group stays at the origin. A landmark is `{ name, x, z }` where x, z is open walkable ground just outside the entrance.

| File (under core/static/core/world/areas/) | Function | Buildings |
|---|---|---|
| faculty.js | buildFaculty | id 46 |
| hostels.js | buildHostels | ids 45, 38, 39 |
| gate.js | buildGate | gate, security post, wall, roads, court, field, trees |
| others.js | buildOthers | every other id |
