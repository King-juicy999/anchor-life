import { buildLawInterior } from './lawInterior.js';
import { buildLawBalcony, BACK_BALCONY, FRONT_BALCONY } from './lawBalcony.js';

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

    const built = kit.addBuilding(
        facultyGroup,
        colliders,
        {
            points: facultyData.points,
            holes: facultyData.holes,
            floors: facultyData.floors,
            floorHeight: floorHeight,
            wall: facultyData.wall,
            roof: facultyData.roof,
            // Grand entrance of the Faculty of Law (Block A), where its sign is
            doors: [{ id: 'law_door', x: 22, z: 142, width: 3.2, height: 4.2, level: 0, noCanopy: true }],
            balconies: [BACK_BALCONY, FRONT_BALCONY]
        }
    );

    // The ground floor of Block A (the Faculty of Law) is hollow, so remove its solid footprint
    // and add the real walls, rooms and furniture instead
    for (let i = colliders.length - 1; i >= 0; i--) {
        if (colliders[i].z > 132 && colliders[i].z < 152) colliders.splice(i, 1);
    }
    const interior = buildLawInterior(THREE, kit);
    facultyGroup.add(interior.group);
    colliders.push(...interior.colliders);

    const balconies = [BACK_BALCONY, FRONT_BALCONY]
        .map(spec => buildLawBalcony(THREE, kit, { floors: facultyData.floors, floorHeight }, spec));
    for (const balcony of balconies) {
        facultyGroup.add(balcony.group);
        colliders.push(...balcony.colliders);
    }

    if (data.signs) {
        for (const sign of data.signs) {
            if (sign.faces === '+x') {
                const isLaw = sign.text.startsWith('BLOCK A');
                kit.addSign(facultyGroup, {
                    text: sign.text,
                    // The Law sign hangs on the front of the first floor balcony
                    x: isLaw ? 27.75 : sign.x,
                    y: isLaw ? 8.75 : 4,
                    z: isLaw ? 142 : sign.z,
                    faces: sign.faces,
                    width: isLaw ? 4.8 : 6
                });
            }
        }
    }

    const landmarks = [...interior.landmarks];
    if (data.signs) {
        for (const sign of data.signs) {
            if (sign.faces === '+x') {
                landmarks.push({ name: sign.text, x: sign.x + 3, z: sign.z });
            }
        }
    }

    const blockSigns = data.signs.filter(s => s.faces === '+x');

    for (const sign of blockSigns.filter(s => !s.text.startsWith('BLOCK A'))) {
        const stepCount = 3;
        const stepDepth = 0.3;

        for (let i = 0; i <= stepCount; i++) {
            const stepY = i * stepDepth;
            const stepDist = (stepCount - i) * stepDepth;

            const stepX = sign.x - (stepDist + 0.5);
            const stepZ = sign.z;

            const stepGeo = new THREE.BoxGeometry(4, stepDepth, stepDepth);
            const stepMat = new THREE.MeshLambertMaterial({ color: 0x8b4513 });
            const step = new THREE.Mesh(stepGeo, stepMat);

            step.position.set(stepX, stepY / 2, stepZ + stepDepth / 2);
            step.rotation.y = 0;

            facultyGroup.add(step);
        }
    }

    return {
        group: facultyGroup,
        colliders,
        landmarks,
        doors: built.doors,
        zones: [...interior.zones, ...balconies.flatMap(b => b.zones)],
        surfaces: [...interior.surfaces, ...balconies.flatMap(b => b.surfaces)]
    };
}