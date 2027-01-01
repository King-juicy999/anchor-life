// One full faculty block: the Law Faculty design (hollow ground floor, rooms, two stairs, classrooms,
// front and back balconies and every door). It is built where Block A stands and then moved, so
// every block that uses it is exactly the same building. All measures in unscaled campus metres.
import { buildLawInterior } from './lawInterior.js';
import { buildLawBalcony, BACK_BALCONY, FRONT_BALCONY } from './lawBalcony.js';

const FOOTPRINT = [[25, 132], [-49, 132], [-49, 152], [25, 152], [25, 132]];

export function buildLawBlock(THREE, kit, data, { dx = 0, dz = 0, sign, lobby, roomNames = {}, idPrefix = '' }) {
    const { floorHeight } = data;
    const style = data.buildings.find(b => b.id === 46);
    const group = new THREE.Group();
    group.position.set(dx, 0, dz);

    // The hollow building has its own walls below, so the solid footprint boxes are thrown away
    const built = kit.addBuilding(group, [], {
        points: FOOTPRINT,
        holes: [],
        floors: style.floors,
        floorHeight,
        wall: style.wall,
        roof: style.roof,
        doors: [{ id: 'law_door', x: 25, z: 142, width: 3.2, height: 4.2, level: 0, noCanopy: true }],
        balconies: [BACK_BALCONY, FRONT_BALCONY],
        seeThrough: true
    });

    const interior = buildLawInterior(THREE, kit, roomNames, dx);
    group.add(interior.group);
    const colliders = [...interior.colliders];
    const balconies = [BACK_BALCONY, FRONT_BALCONY]
        .map(spec => buildLawBalcony(THREE, kit, { floors: style.floors, floorHeight }, spec));
    for (const balcony of balconies) {
        group.add(balcony.group);
        colliders.push(...balcony.colliders);
    }
    // The sign hangs on the front of the first floor balcony
    kit.addSign(group, { text: sign, x: 30.75, y: 8.75, z: 142, faces: '+x', width: 4.8 });

    const move = b => ({ ...b, minX: b.minX + dx, maxX: b.maxX + dx, minZ: b.minZ + dz, maxZ: b.maxZ + dz });
    return {
        group,
        colliders: colliders.map(c => ({ ...c, x: c.x + dx, z: c.z + dz })),
        surfaces: [...interior.surfaces, ...balconies.flatMap(b => b.surfaces)].map(s => {
            const shift = s.axis === 'z' ? dz : dx;
            return s.axis ? { ...move(s), x0: s.x0 + shift, x1: s.x1 + shift } : move(s);
        }),
        zones: [...interior.zones, ...balconies.flatMap(b => b.zones)].map(z => ({ ...z, bounds: move(z.bounds) })),
        // The handles share their leaves with the drawn doors; only their positions need moving
        doors: [...built.doors, ...interior.doors].map(d => ({ ...d, id: idPrefix + d.id, glass: true, x: d.x + dx, z: d.z + dz })),
        landmarks: [{ name: lobby, x: 23 + dx, z: 142 + dz }],
        lights: interior.group.children.filter(o => o.isPointLight)
    };
}
