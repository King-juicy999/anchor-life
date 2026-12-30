import { buildLawBlock } from './lawBlock.js';
import { buildPrintShop } from './printShop.js';
import { buildDConnector, D_ONE } from './dConnector.js';
import { carve, WALKWAY } from './walkway.js';

// Where Block B stands compared with Block A: the same building, moved
export const BLOCK_B = { dx: -5, dz: -27 };
export const BLOCK_C = { dx: -10, dz: -54 };
export const BLOCK_D = { dx: -15, dz: -81 };
// The solid part that is left, Block E, ends here
const SOLID_END = D_ONE.minZ;
// Covered links, so every block is joined to the next
const LINKS = [
    [[-28, 98], [2, 98], [2, 105], [-28, 105], [-28, 98]],
    [[-33, 71], [-3, 71], [-3, 78], [-33, 78], [-33, 71]]
];

// Cuts an outline off at the given z, keeping the side with smaller z
function cutAt(points, limit) {
    const kept = [];
    for (let i = 0; i < points.length - 1; i++) {
        const [x1, z1] = points[i];
        const [x2, z2] = points[i + 1];
        if (z1 <= limit) kept.push(points[i]);
        if ((z1 <= limit) !== (z2 <= limit)) kept.push([x1 + (x2 - x1) * (limit - z1) / (z2 - z1), limit]);
    }
    return [...kept, kept[0]];
}

export function buildFaculty(THREE, kit, data) {
    const floorHeight = data.floorHeight;
    const buildings = data.buildings;

    const facultyData = buildings.find(b => b.id === 46);
    if (!facultyData) {
        console.error('Faculty building data (id 46) not found');
        return { group: new THREE.Group(), colliders: [], landmarks: [] };
    }

    const facultyGroup = new THREE.Group();
    const colliders = [];

    // Block E is still solid. The links join D to C, C to B and B to A, and D Block 1 joins E to D
    const solids = [
        { ...facultyData, points: cutAt(facultyData.points, SOLID_END), holes: [] },
    ];
    for (const part of solids) {
        kit.addBuilding(facultyGroup, colliders, {
            points: part.points,
            holes: part.holes,
            floors: part.floors,
            floorHeight,
            wall: part.wall,
            roof: part.roof
        });
    }

    // The links stand on two solid halves, with the walkway running between them
    const linkZones = [];
    for (const link of [buildings.find(b => b.id === 52), ...LINKS.map(points => ({ ...facultyData, points }))]) {
        const xs = link.points.map(p => p[0]);
        const zs = link.points.map(p => p[1]);
        const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
        const upper = new THREE.Group();
        upper.position.y = floorHeight;
        facultyGroup.add(upper);
        kit.addBuilding(upper, [], { points: link.points, holes: [], floors: link.floors - 1, floorHeight, wall: link.wall, roof: link.roof });
        for (const [from, to] of [[x0, WALKWAY.minX], [WALKWAY.maxX, x1]]) {
            kit.addBox(facultyGroup, colliders, { x: (from + to) / 2, y: floorHeight / 2, z: (z0 + z1) / 2, width: to - from, height: floorHeight, depth: z1 - z0, color: link.wall });
        }
        const x = (WALKWAY.minX + WALKWAY.maxX) / 2;
        const width = WALKWAY.maxX - WALKWAY.minX;
        kit.addBox(facultyGroup, null, { x, y: 0.03, z: (z0 + z1) / 2, width, height: 0.06, depth: z1 - z0, color: '#d9d3c4', solid: false });
        kit.addBox(facultyGroup, null, { x, y: floorHeight - 0.05, z: (z0 + z1) / 2, width, height: 0.1, depth: z1 - z0, color: '#f7f5ee', solid: false });
        linkZones.push({ level: 0, bounds: { minX: WALKWAY.minX, maxX: WALKWAY.maxX, minZ: z0, maxZ: z1 }, ceilingY: floorHeight - 0.1 });
    }

    const a = buildLawBlock(THREE, kit, data, { sign: 'BLOCK A  Faculty of Law', lobby: 'Law Faculty Lobby' });
    const officeNames = { 'HOD PUBLIC LAW': 'HOD OFFICE 1', 'HOD PRIVATE LAW': 'HOD OFFICE 2' };
    const b = buildLawBlock(THREE, kit, data, { ...BLOCK_B, sign: 'BLOCK B', lobby: 'Block B Lobby', idPrefix: 'b_', roomNames: officeNames });
    const c = buildLawBlock(THREE, kit, data, { ...BLOCK_C, sign: 'BLOCK C', lobby: 'Block C Lobby', idPrefix: 'c_', roomNames: officeNames });
    const d = buildLawBlock(THREE, kit, data, { ...BLOCK_D, sign: 'BLOCK D', lobby: 'Block D Lobby', idPrefix: 'd_', roomNames: officeNames });
    const blocks = [a, b, c, d];
    for (const block of blocks) {
        facultyGroup.add(block.group);
        colliders.push(...block.colliders);
    }

    const printShop = buildPrintShop(THREE, kit, BLOCK_C);
    facultyGroup.add(printShop.group);
    colliders.push(...printShop.colliders);

    const dOne = buildDConnector(THREE, kit, data);
    facultyGroup.add(dOne.group);
    colliders.push(...dOne.colliders);

    // One set of indoor lamps serves every block: more sets would slow the game down.
    // The game moves it to whichever block the player is nearest.
    const lights = new THREE.Group();
    for (const light of a.lights) lights.add(light);
    for (const light of [...b.lights, ...c.lights, ...d.lights]) light.removeFromParent();
    facultyGroup.add(lights);

    // Paved paths from the entrances to the road
    for (const block of [BLOCK_B, BLOCK_C, BLOCK_D]) {
        kit.addBox(facultyGroup, null, { x: 28.2 + block.dx, y: 0.04, z: 142 + block.dz, width: 6.4, height: 0.06, depth: 3, color: '#d4c0a1', solid: false });
    }

    const blockSigns = data.signs.filter(s => s.faces === '+x' && !/^BLOCK [ABCD]\b/.test(s.text));
    for (const sign of blockSigns) {
        kit.addSign(facultyGroup, { text: sign.text, x: sign.x, y: 4, z: sign.z, faces: sign.faces, width: 6 });

        const stepCount = 3;
        const stepDepth = 0.3;
        for (let i = 0; i <= stepCount; i++) {
            const stepGeo = new THREE.BoxGeometry(4, stepDepth, stepDepth);
            const stepMat = new THREE.MeshLambertMaterial({ color: 0x8b4513 });
            const step = new THREE.Mesh(stepGeo, stepMat);
            step.position.set(sign.x - ((stepCount - i) * stepDepth + 0.5), (i * stepDepth) / 2, sign.z + stepDepth / 2);
            facultyGroup.add(step);
        }
    }

    const seats = [...printShop.seats, ...dOne.seats];
    carve(THREE, facultyGroup, colliders, seats);
    // Walls through the rooms, so offices still need their own doors. Open where it crosses a corridor
    for (const dz of [0, -27, -54, -81]) {
        // Block A's corridor is where the walkway ends, so only its near side is walled
        for (const [from, to] of dz ? [[132, 139.75], [144.25, 152]] : [[132, 139.75]]) {
            for (const x of [WALKWAY.minX - 0.1, WALKWAY.maxX + 0.1]) {
                kit.addBox(facultyGroup, colliders, { x, y: floorHeight / 2, z: (from + to) / 2 + dz, width: 0.2, height: floorHeight, depth: to - from, color: facultyData.wall });
            }
        }
    }

    const landmarks = [...blocks.flatMap(block => block.landmarks), ...dOne.landmarks, ...data.signs.filter(s => s.faces === '+x').map(s => ({ name: s.text, x: s.x + 3, z: s.z }))];

    return {
        group: facultyGroup,
        colliders,
        landmarks,
        doors: [...blocks.flatMap(block => block.doors), ...printShop.doors, ...dOne.doors],
        seats,
        zones: [...blocks.flatMap(block => block.zones), ...dOne.zones, ...linkZones],
        surfaces: [...blocks.flatMap(block => block.surfaces), ...dOne.surfaces],
        moveLights(z) {
            const nearest = z < 74.5 ? BLOCK_D : z < 101.5 ? BLOCK_C : z < 128.5 ? BLOCK_B : { dx: 0, dz: 0 };
            lights.position.set(nearest.dx, 0, nearest.dz);
        }
    };
}
