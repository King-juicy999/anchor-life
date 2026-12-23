import { buildLawBlock } from './lawBlock.js';

// Where Block B stands compared with Block A: the same building, moved
export const BLOCK_B = { dx: -5, dz: -27 };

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

    // Blocks C to E are still solid, as is the short link between Blocks A and B
    for (const part of [facultyData, buildings.find(b => b.id === 52)]) {
        kit.addBuilding(facultyGroup, colliders, {
            points: part.points,
            holes: part.holes,
            floors: part.floors,
            floorHeight,
            wall: part.wall,
            roof: part.roof
        });
    }

    const a = buildLawBlock(THREE, kit, data, { sign: 'BLOCK A  Faculty of Law', lobby: 'Law Faculty Lobby' });
    const b = buildLawBlock(THREE, kit, data, {
        ...BLOCK_B,
        sign: 'BLOCK B',
        lobby: 'Block B Lobby',
        idPrefix: 'b_',
        roomNames: { 'HOD PUBLIC LAW': 'HOD OFFICE 1', 'HOD PRIVATE LAW': 'HOD OFFICE 2' }
    });
    for (const block of [a, b]) {
        facultyGroup.add(block.group);
        colliders.push(...block.colliders);
    }

    // One set of indoor lamps serves both blocks: a second set would slow the game down.
    // The game moves it to whichever block the player is nearer.
    const lights = new THREE.Group();
    for (const light of a.lights) lights.add(light);
    for (const light of b.lights) light.removeFromParent();
    facultyGroup.add(lights);

    // A paved path from the Block B entrance to the road
    kit.addBox(facultyGroup, null, { x: 20.2, y: 0.04, z: 142 + BLOCK_B.dz, width: 6.4, height: 0.06, depth: 3, color: '#d4c0a1', solid: false });

    const blockSigns = data.signs.filter(s => s.faces === '+x' && !/^BLOCK [AB]\b/.test(s.text));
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

    const landmarks = [...a.landmarks, ...b.landmarks, ...data.signs.filter(s => s.faces === '+x').map(s => ({ name: s.text, x: s.x + 3, z: s.z }))];

    return {
        group: facultyGroup,
        colliders,
        landmarks,
        doors: [...a.doors, ...b.doors],
        zones: [...a.zones, ...b.zones],
        surfaces: [...a.surfaces, ...b.surfaces],
        moveLights(z) {
            const nearB = z < 128.5;
            lights.position.set(nearB ? BLOCK_B.dx : 0, 0, nearB ? BLOCK_B.dz : 0);
        }
    };
}
