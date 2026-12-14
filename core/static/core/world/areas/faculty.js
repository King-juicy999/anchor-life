import { CAMPUS_WIDTH, CAMPUS_PERIMETER } from '../ui/config.js';

export function buildFaculty(THREE, kit, data) {
    const floorHeight = data.floorHeight;
    const buildings = data.buildings;

    // Find faculty building (id 46) - "Faculty Blocks A to E"
    const facultyData = buildings.find(b => b.id === 46);
    if (!facultyData) {
        console.error('Faculty building data (id 46) not found');
        return { group: new THREE.Group(), colliders: [], landmarks: {} };
    }

    const facultyGroup = new THREE.Group();
    const colliders = [];

    // Build the main faculty building
    kit.addBuilding(
        facultyGroup,
        colliders,
        {
            points: facultyData.points,
            holes: facultyData.holes,
            floors: facultyData.floors,
            floorHeight: floorHeight,
            wall: facultyData.wall,
            roof: facultyData.roof
        }
    );

    // Landmarks from data.signs
    const landmarks = {};
    if (data.signs) {
        for (const sign of data.signs) {
            landmarks[sign.text?.toLowerCase().replace(/\s+/g, '_')] = { x: sign.x, z: sign.z };
        }
    }

    // Add corridor rails on each upper floor along the east face (+x direction)
    const numFloors = facultyData.floors;

    // Get east extent of the building (max x)
    let eastX = -Infinity;
    for (const point of facultyData.points) {
        if (point[0] > eastX) eastX = point[0];
    }

    for (let floor = 1; floor < numFloors; floor++) {
        const railY = floor * floorHeight + floorHeight / 2;

        // Sample a point near the east edge to get z range
        const zSample = facultyData.points.filter(p => p[0] > eastX - 1).map(p => p[1]);
        const minZ = Math.min(...zSample);
        const maxZ = Math.max(...zSample);

        const railWidth = 0.2;
        const railDepth = 0.5;

        const railGeo = new THREE.BoxGeometry(railWidth, floorHeight * 0.8, railDepth);
        const railMat = new THREE.MeshLambertMaterial({ color: 0x8b4513 });
        const rail = new THREE.Mesh(railGeo, railMat);

        rail.position.set(eastX + railWidth / 2, railY, (minZ + maxZ) / 2);
        rail.rotation.y = Math.PI / 2;

        facultyGroup.add(rail);
    }

    // Add entrance steps for each block sign facing +x
    const blockSigns = data.signs.filter(s => s.faces === '+x');

    for (const sign of blockSigns) {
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
        landmarks
    };
}