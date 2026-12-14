import { CAMPUS_WIDTH, CAMPUS_PERIMETER } from '../ui/config.js';

export function buildFaculty(THREE, kit, data) {
    const floorHeight = data.floorHeight;
    const buildings = data.buildings;

    // Find faculty building (id 46) - "Faculty Blocks A to E"
    const facultyData = buildings.find(b => b.id === 46);
    if (!facultyData) {
        console.error('Faculty building data (id 46) not found');
        return { group: new THREE.Group(), colliders: [], landmarks: [] };
    }

    // Create the faculty building group with colliders
    const facultyGroup = kit.addBuilding(
        new THREE.Group(),
        null,
        {
            points: facultyData.points,
            holes: facultyData.holes,
            floors: facultyData.floors,
            floorHeight: floorHeight,
            wall: facultyData.wall,
            roof: facultyData.roof
        }
    );

    // Position the faculty group at the origin (0,0) as kit.addBuilding places it there
    // The building's points are already in world coordinates, but kit.addBuilding may offset them
    // We'll position based on the building's footprint
    const footprintColliders = kit.footprintColliders(
        facultyData.points,
        facultyData.holes,
        facultyData.floors * floorHeight
    );

    // Add corridor rails on each upper floor along the east face (+x direction)
    // For a 3-floor building, we add rails on floors 1 and 2 (ground is floor 0)
    // The east face is the +x side; we'll create rail meshes along the east extent
    const numFloors = facultyData.floors;
    const corridorRails = [];

    // Get the east extent of the building (max x point)
    let eastX = -Infinity;
    for (const ring of facultyData.points) {
        for (const point of ring) {
            if (point[0] > eastX) {
                eastX = point[0];
            }
        }
    }

    // Also get west extent for corridor width
    let westX = Infinity;
    for (const ring of facultyData.points) {
        for (const point of ring) {
            if (point[0] < westX) {
                westX = point[0];
            }
        }
    }

    // Create corridor rails - one per upper floor, along the east face
    for (let floor = 1; floor < numFloors; floor++) {
        const railY = floor * floorHeight + floorHeight / 2; // center of the floor

        // Create a rail geometry along the east face
        // The rail runs along the east extent of the building, with some overhang
        const railWidth = 0.2;
        const railDepth = 0.5; // depth of the rail along z

        // Determine the z-range of the building for this east face corridor
        let minZ = Infinity;
        let maxZ = -Infinity;
        for (const ring of facultyData.points) {
            for (const point of ring) {
                if (point[0] >= eastX - 2) { // points near the east edge
                    if (point[1] !== undefined && point[1] < minZ) minZ = point[1];
                    if (point[1] !== undefined && point[1] > maxZ) maxZ = point[1];
                }
            }
        }

        // If no z range found, use a default
        if (minZ === Infinity) minZ = -CAMPUS_PERIMETER / 2;
        if (maxZ === -Infinity) maxZ = CAMPUS_PERIMETER / 2;

        const railGeo = new THREE.BoxGeometry(railWidth, floorHeight * 0.8, maxZ - minZ);
        const railMat = new THREE.MeshLambertMaterial({ color: 0x8b4513 }); // brown rail
        const rail = new THREE.Mesh(railGeo, railMat);

        // Position the rail at the east face, centered vertically on the floor
        rail.position.set(eastX + railWidth / 2, railY, (minZ + maxZ) / 2);

        // Rotate to align with the east face (north-south direction)
        // The east face runs north-south, so the rail's long axis should be along z
        rail.rotation.y = Math.PI / 2; // rotate 90 degrees to face east-west alignment

        facultyGroup.add(rail);
        corridorRails.push(rail);
    }

    // Add entrance with steps for each of the five blocks
    // The five BLOCK signs from data.signs facing +x:
    // BLOCK A: x:22.02, z:141.23
    // BLOCK B: x:17.33, z:114.99
    // BLOCK C: x:13.22, z:88.75
    // BLOCK D: x:9.01, z:62.52
    // BLOCK E: x:5.19, z:36.28

    const blockSigns = [
        { id: 'A', x: 22.02, z: 141.23 },
        { id: 'B', x: 17.33, z: 114.99 },
        { id: 'C', x: 13.22, z: 88.75 },
        { id: 'D', x: 9.01, z: 62.52 },
        { id: 'E', x: 5.19, z: 36.28 }
    ];

    // Determine the south-north extent of the faculty building for step positioning
    let southZ = -Infinity;
    let northZ = Infinity;
    for (const ring of facultyData.points) {
        for (const point of ring) {
            if (point[1] > southZ) southZ = point[1];
            if (point[1] < northZ) northZ = point[1];
        }
    }
    if (southZ === -Infinity) southZ = CAMPUS_PERIMETER / 2;
    if (northZ === Infinity) northZ = -CAMPUS_PERIMETER / 2;

    const blockEntrances = [];

    blockSigns.forEach((sign, index) => {
        const { id, x, z } = sign;

        // Create entrance steps leading to the block sign
        // Steps go from the faculty building toward the sign
        const stepCount = 3; // 3 steps leading up to the entrance
        const stepDepth = 0.3; // depth of each step
        const stepWidth = 4; // width of the steps

        // Calculate step positions - leading from building toward the sign
        // The building is generally to the west of the signs, steps go east
        const steps = [];

        for (let i = 0; i <= stepCount; i++) {
            const stepY = i * stepDepth; // rising steps
            const stepDist = (stepCount - i) * stepDepth; // distance from sign

            // Step positioned between building and sign
            const stepX = x - (stepDist + 0.5); // slightly west of sign
            const stepZ = z; // aligned with sign z position

            const stepGeo = new THREE.BoxGeometry(stepWidth, stepDepth, stepDepth);
            const stepMat = new THREE.MeshLambertMaterial({ color: 0x8b4513 }); // brown steps
            const step = new THREE.Mesh(stepGeo, stepMat);

            step.position.set(stepX, stepY / 2, stepZ + stepDepth / 2);

            // Rotate steps to face the right direction (they lead toward the sign, i.e., eastward)
            // Steps go west->east, so rotation depends on orientation
            step.rotation.y = 0;

            facultyGroup.add(step);
            steps.push(step);
        }

        // Create the sign post
        const signPostGeo = new THREE.CylinderGeometry(0.1, 0.1, 2, 8);
        const signPostMat = new THREE.MeshLambertMaterial({ color: 0x8b4513 });
        const signPost = new THREE.Mesh(signPostGeo, signPostMat);
        signPost.position.set(x, 1, z); // top at y=1, at sign position
        signPost.rotation.x = -Math.PI / 2; // lie flat on ground

        // Create the sign board
        const signBoardWidth = 3;
        const signBoardHeight = 1;
        const signBoardGeo = new THREE.PlaneGeometry(signBoardWidth, signBoardHeight);
        const signBoardMat = new THREE.MeshLambertMaterial({ color: 0xfffff0 });
        const signBoard = new THREE.Mesh(signBoardGeo, signBoardMat);
        signBoard.position.set(x, 1.1, z); // slightly above post
        signBoard.rotation.x = -Math.PI / 2; // lie flat on post
        // Sign faces +x direction, so we rotate to face that way
        signBoard.rotation.y = 0;

        facultyGroup.add(signPost, signBoard);

        // Landmark: one per block, east of its sign
        // East means +x direction from the sign
        const landmarkX = x + 2; // 2 meters east of the sign
        const landmarkZ = z;

        const landmarkGeo = new THREE.SphereGeometry(0.2, 8, 8);
        const landmarkMat = new THREE.MeshLambertMaterial({ color: 0xffd700 }); // gold landmark
        const landmark = new THREE.Mesh(landmarkGeo, landmarkMat);
        landmark.position.set(landmarkX, 0.2, landmarkZ);

        facultyGroup.add(landmark);

        blockEntrances.push({ sign, steps, landmark });
    });

    // Calculate overall colliders for the faculty group
    const colliders = footprintColliders;

    // Landmarks: one per block, east of its sign
    const landmarks = blockSigns.map((sign, i) => {
        const { x, z } = sign;
        return { x: x + 2, z: z, name: `Block ${sign.id} Entrance` };
    });

    return {
        group: facultyGroup,
        colliders: [footprintColliders],
        landmarks: landmarks
    };
}