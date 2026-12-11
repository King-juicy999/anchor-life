import { CAMPUS_WIDTH, CAMPUS_PERIMETER } from '../ui/config.js';

const CONFIG = {
    campusSize: CAMPUS_WIDTH,
    personHeight: 1.7,
    buildingScale: 1,

    // Main gate area (front center, facing positive Z)
    mainGate: { x: 0, z: 130 },
    gatehouse: { x: -8, z: 130, width: 12, depth: 15, height: 10 },
    boomBarrier: { x: 10, z: 130, width: 3, depth: 8, height: 4 },

    // Administration block (left side)
    admin: { x: -80, z: 100, width: 20, depth: 25, height: 15 },

    // Library (left side, near admin)
    library: { x: -80, z: 45, width: 18, depth: 22, height: 12 },

    // Chapel (left rear)
    chapel: { x: 50, z: -50, width: 15, depth: 15, height: 14, towerHeight: 22 },

    // Cafeteria (center-right)
    cafeteria: { x: 90, z: 10, width: 25, depth: 20, height: 12 },
    cafeteriaOutdoor: { x: 90, z: -15, width: 25, depth: 10 },

    // Male hostels (back right, separated)
    maleHostelA: { x: 150, z: -70, width: 18, depth: 20, height: 10 },
    maleHostelB: { x: 180, z: -50, width: 18, depth: 20, height: 10 },

    // Female hostels (back left, separated from males)
    femaleHostelA: { x: -150, z: -70, width: 18, depth: 20, height: 10 },
    femaleHostelB: { x: -180, z: -50, width: 18, depth: 20, height: 10 },

    // Sports field (bottom center)
    sportsField: { x: 0, z: -150, width: 100, depth: 60 },

    // Faculty buildings (right side)
    facultyA: { x: 130, z: 50, width: 20, depth: 22, height: 14 },
    facultyB: { x: 160, z: 15, width: 20, depth: 22, height: 14 },

    // Benches
    benchCount: 30,

    // Trees
    treeCount: 80,

    // Lamp posts
    lampPostCount: 40,

    // Path width
    pathWidth: 4,
    grassSize: 440,
    treeScale: 1.2,
    benchScale: 0.8
};

let THREE_Module = null;

function buildCampus(THREE, scene, options) {
    THREE_Module = THREE;
    const opts = Object.assign({}, CONFIG, options || {});
    const spawnPoint = new THREE_Module.Vector3(0, opts.personHeight / 2, 145);

    const materials = {
        grass: new THREE_Module.MeshLambertMaterial({ color: 0x3a7a3a }),
        concrete: new THREE_Module.MeshLambertMaterial({ color: 0x8a8a8a }),
        brick: new THREE_Module.MeshLambertMaterial({ color: 0xa05242 }),
        white: new THREE_Module.MeshLambertMaterial({ color: 0xffffff }),
        green: new THREE_Module.MeshLambertMaterial({ color: 0x228b22 }),
        brown: new THREE_Module.MeshLambertMaterial({ color: 0x8b4513 }),
        red: new THREE_Module.MeshLambertMaterial({ color: 0xb22222 }),
        gold: new THREE_Module.MeshLambertMaterial({ color: 0xffd700 }),
        yellow: new THREE_Module.MeshLambertMaterial({ color: 0xffff00 })
    };

    const groundGeo = new THREE_Module.PlaneGeometry(opts.grassSize, opts.grassSize);
    const ground = new THREE_Module.Mesh(groundGeo, materials.grass);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const wallHeight = 8;
    const wallThickness = 4;
    const perimeter = opts.campusSize / 2;

    const walls = [];
    walls.push(createWall(opts, materials.gray, perimeter * 2, wallHeight, wallThickness, 8, 0, perimeter));
    walls.push(createWall(opts, materials.gray, perimeter * 2, wallHeight, wallThickness, 8, 0, -perimeter));
    walls.push(createWall(opts, materials.gray, wallThickness, wallHeight, perimeter * 2, 8, perimeter, 0));
    walls.push(createWall(opts, materials.gray, wallThickness, wallHeight, perimeter * 2, 8, -perimeter, 0));

    walls.forEach(w => scene.add(w));

    const colliders = [];
    const landmarks = [];
    const objects = [];

    // Administration Block
    const adminGroup = createBuilding(opts, materials.brick, materials.white, 'admin');
    adminGroup.position.set(opts.admin.x, opts.admin.height / 2, opts.admin.z);
    scene.add(adminGroup);
    colliders.push({ x: opts.admin.x, z: opts.admin.z, width: opts.admin.depth + 4, depth: opts.admin.width + 4 });
    landmarks.push({ name: 'Administration', x: opts.admin.x, z: opts.admin.z });
    objects.push(adminGroup);

    // Library
    const libraryGroup = createBuilding(opts, materials.brick, materials.white, 'library');
    libraryGroup.position.set(opts.library.x, opts.library.height / 2, opts.library.z);
    scene.add(libraryGroup);
    colliders.push({ x: opts.library.x, z: opts.library.z, width: opts.library.depth + 4, depth: opts.library.width + 4 });
    landmarks.push({ name: 'Library', x: opts.library.x, z: opts.library.z });
    objects.push(libraryGroup);

    // Main Gate Complex
    const gateGroup = createMainGate(opts, materials);
    gateGroup.position.set(0, 0, 0);
    scene.add(gateGroup);
    colliders.push({ x: 0, z: 130, width: 35, depth: 10 });
    landmarks.push({ name: 'Main Gate', x: 0, z: 130 });
    objects.push(gateGroup);

    // Chapel
    const chapelGroup = createChapel(opts, materials);
    chapelGroup.position.set(opts.chapel.x, opts.chapel.height / 2, opts.chapel.z);
    scene.add(chapelGroup);
    colliders.push({ x: opts.chapel.x, z: opts.chapel.z, width: opts.chapel.depth + 4, depth: opts.chapel.width + 4 });
    landmarks.push({ name: 'Chapel', x: opts.chapel.x, z: opts.chapel.z });
    objects.push(chapelGroup);

    // Cafeteria
    const cafeteriaGroup = createCafeteria(opts, materials);
    cafeteriaGroup.position.set(opts.cafeteria.x, opts.cafeteria.height / 2, opts.cafeteria.z);
    scene.add(cafeteriaGroup);
    colliders.push({ x: opts.cafeteria.x, z: opts.cafeteria.z, width: opts.cafeteria.depth + 4, depth: opts.cafeteria.width + 4 });
    landmarks.push({ name: 'Cafeteria', x: opts.cafeteria.x, z: opts.cafeteria.z });
    objects.push(cafeteriaGroup);

    // Sports Field
    const fieldGroup = createSportsField(opts, materials);
    fieldGroup.position.set(0, 0, 0);
    scene.add(fieldGroup);
    colliders.push({ x: 0, z: -150, width: opts.sportsField.width, depth: opts.sportsField.depth });
    landmarks.push({ name: 'Sports Field', x: 0, z: -150 });
    objects.push(fieldGroup);

    // Male Hostels
    const maleHostelAGroup = createHostel(opts, materials, 'male A');
    maleHostelAGroup.position.set(opts.maleHostelA.x, opts.maleHostelA.height / 2, opts.maleHostelA.z);
    scene.add(maleHostelAGroup);
    colliders.push({ x: opts.maleHostelA.x, z: opts.maleHostelA.z, width: opts.maleHostelA.depth + 4, depth: opts.maleHostelA.width + 4 });
    landmarks.push({ name: 'Male Hostel A', x: opts.maleHostelA.x, z: opts.maleHostelA.z });
    objects.push(maleHostelAGroup);

    const maleHostelBGroup = createHostel(opts, materials, 'male B');
    maleHostelBGroup.position.set(opts.maleHostelB.x, opts.maleHostelB.height / 2, opts.maleHostelB.z);
    scene.add(maleHostelBGroup);
    colliders.push({ x: opts.maleHostelB.x, z: opts.maleHostelB.z, width: opts.maleHostelB.depth + 4, depth: opts.maleHostelB.width + 4 });
    landmarks.push({ name: 'Male Hostel B', x: opts.maleHostelB.x, z: opts.maleHostelB.z });
    objects.push(maleHostelBGroup);

    // Female Hostels
    const femaleHostelAGroup = createHostel(opts, materials, 'female A');
    femaleHostelAGroup.position.set(opts.femaleHostelA.x, opts.femaleHostelA.height / 2, opts.femaleHostelA.z);
    scene.add(femaleHostelAGroup);
    colliders.push({ x: opts.femaleHostelA.x, z: opts.femaleHostelA.z, width: opts.femaleHostelA.depth + 4, depth: opts.femaleHostelA.width + 4 });
    landmarks.push({ name: 'Female Hostel A', x: opts.femaleHostelA.x, z: opts.femaleHostelA.z });
    objects.push(femaleHostelAGroup);

    const femaleHostelBGroup = createHostel(opts, materials, 'female B');
    femaleHostelBGroup.position.set(opts.femaleHostelB.x, opts.femaleHostelB.height / 2, opts.femaleHostelB.z);
    scene.add(femaleHostelBGroup);
    colliders.push({ x: opts.femaleHostelB.x, z: opts.femaleHostelB.z, width: opts.femaleHostelB.depth + 4, depth: opts.femaleHostelB.width + 4 });
    landmarks.push({ name: 'Female Hostel B', x: opts.femaleHostelB.x, z: opts.femaleHostelB.z });
    objects.push(femaleHostelBGroup);

    // Faculty Buildings
    const facultyAGroup = createBuilding(opts, materials.brick, materials.white, 'facultyA');
    facultyAGroup.position.set(opts.facultyA.x, opts.facultyA.height / 2, opts.facultyA.z);
    scene.add(facultyAGroup);
    colliders.push({ x: opts.facultyA.x, z: opts.facultyA.z, width: opts.facultyA.depth + 4, depth: opts.facultyA.width + 4 });
    landmarks.push({ name: 'Faculty A', x: opts.facultyA.x, z: opts.facultyA.z });
    objects.push(facultyAGroup);

    const facultyBGroup = createBuilding(opts, materials.brick, materials.white, 'facultyB');
    facultyBGroup.position.set(opts.facultyB.x, opts.facultyB.height / 2, opts.facultyB.z);
    scene.add(facultyBGroup);
    colliders.push({ x: opts.facultyB.x, z: opts.facultyB.z, width: opts.facultyB.depth + 4, depth: opts.facultyB.width + 4 });
    landmarks.push({ name: 'Faculty B', x: opts.facultyB.x, z: opts.facultyB.z });
    objects.push(facultyBGroup);

    // Paths
    const paths = createPaths(opts, materials.concrete);
    paths.forEach(p => {
        scene.add(p);
    });
    colliders.push(...createPathColliders(opts));

    // Trees
    const treeInstances = createTrees(opts, materials, scene);

    // Lamp posts
    const lampPosts = createLampPosts(opts, materials);
    lampPosts.forEach(lp => scene.add(lp));

    // Benches
    const benches = createBenches(opts, materials);
    benches.forEach(b => scene.add(b));

    // Ground details (track around field)
    const track = createTrack(opts, materials);
    track.forEach(t => scene.add(t));

    return {
        colliders,
        landmarks,
        objects,
        spawnPoint
    };
}

function createWall(opts, material, length, height, thickness, detailSegments, offsetX, offsetZ) {
    const wallGeo = new THREE_Module.BoxGeometry(length, height, thickness);
    const wall = new THREE_Module.Mesh(wallGeo, material);
    wall.position.set(offsetX, height / 2, offsetZ);
    wall.castShadow = true;
    wall.receiveShadow = true;
    return wall;
}

function createMainGate(opts, materials) {
    const gateGroup = new THREE_Module.Group();

    const gatehouseGeo = new THREE_Module.BoxGeometry(opts.gatehouse.width, opts.gatehouse.height, opts.gatehouse.depth);
    const gatehouse = new THREE_Module.Mesh(gatehouseGeo, materials.brick);
    gatehouse.position.set(0, opts.gatehouse.height / 2, -10);
    gatehouse.castShadow = true;
    gatehouse.receiveShadow = true;
    gateGroup.add(gatehouse);

    const barrierGeo = new THREE_Module.BoxGeometry(opts.boomBarrier.width, opts.boomBarrier.height, opts.boomBarrier.depth);
    const barrier = new THREE_Module.Mesh(barrierGeo, materials.gray);
    barrier.position.set(16, opts.boomBarrier.height / 2, -10);
    barrier.castShadow = true;
    barrier.receiveShadow = true;
    gateGroup.add(barrier);

    return gateGroup;
}

function createChapel(opts, materials) {
    const chapelGroup = new THREE_Module.Group();

    const chapelBodyGeo = new THREE_Module.BoxGeometry(opts.chapel.width, opts.chapel.height, opts.chapel.depth);
    const chapelBody = new THREE_Module.Mesh(chapelBodyGeo, materials.brick);
    chapelBody.position.set(opts.chapel.x, opts.chapel.height / 2, opts.chapel.z);
    chapelBody.castShadow = true;
    chapelBody.receiveShadow = true;
    chapelGroup.add(chapelBody);

    const towerGeo = new THREE_Module.BoxGeometry(8, opts.chapel.towerHeight, 8);
    const tower = new THREE_Module.Mesh(towerGeo, materials.brick);
    tower.position.set(opts.chapel.x, opts.chapel.height / 2 + opts.chapel.towerHeight / 2, opts.chapel.z);
    tower.castShadow = true;
    tower.receiveShadow = true;
    chapelGroup.add(tower);

    return chapelGroup;
}

function createCafeteria(opts, materials) {
    const cafeteriaGroup = new THREE_Module.Group();

    const cafeteriaBodyGeo = new THREE_Module.BoxGeometry(opts.cafeteria.width, opts.cafeteria.height, opts.cafeteria.depth);
    const cafeteriaBody = new THREE_Module.Mesh(cafeteriaBodyGeo, materials.brick);
    cafeteriaBody.position.set(opts.cafeteria.x, opts.cafeteria.height / 2, opts.cafeteria.z);
    cafeteriaBody.castShadow = true;
    cafeteriaBody.receiveShadow = true;
    cafeteriaGroup.add(cafeteriaBody);

    return cafeteriaGroup;
}

function createSportsField(opts, materials) {
    const fieldGroup = new THREE_Module.Group();

    const fieldGeo = new THREE_Module.BoxGeometry(opts.sportsField.width, 8, opts.sportsField.depth);
    const field = new THREE_Module.Mesh(fieldGeo, materials.concrete);
    field.position.set(0, 4, 0);
    field.castShadow = true;
    field.receiveShadow = true;
    fieldGroup.add(field);

    return fieldGroup;
}

function createHostel(opts, materials, type) {
    const hostelGroup = new THREE_Module.Group();

    const hostelGeo = new THREE_Module.BoxGeometry(opts[`maleHostelA`].width, opts[`maleHostelA`].height, opts[`maleHostelA`].depth);
    const hostel = new THREE_Module.Mesh(hostelGeo, materials.brick);
    hostel.position.set(0, opts[`maleHostelA`].height / 2, 0);
    hostel.castShadow = true;
    hostel.receiveShadow = true;
    hostelGroup.add(hostel);

    return hostelGroup;
}

function createPaths(opts, material) {
    const paths = [];

    // Main path
    const pathGeo = new THREE_Module.BoxGeometry(opts.pathWidth, 8, opts.grassSize);
    const path = new THREE_Module.Mesh(pathGeo, material);
    path.position.set(0, 4, 0);
    path.castShadow = true;
    path.receiveShadow = true;
    paths.push(path);

    return paths;
}

function createPathColliders(opts) {
    const colliders = [];

    // Outer perimeter path collider
    colliders.push({ x: 0, z: -150, width: opts.sportsField.width, depth: 10 });
    // Inner path collider
    colliders.push({ x: 0, z: -140, width: opts.sportsField.width, depth: 10 });

    return colliders;
}

function createTrees(opts, materials, scene) {
    const instances = [];

    for (let i = 0; i < opts.treeCount; i++) {
        const treeGroup = new THREE_Module.Group();

        const trunkGeo = new THREE_Module.CylinderGeometry(0.5, 0.5, 3, 16);
        const trunk = new THREE_Module.Mesh(trunkGeo, materials.brown);
        trunk.position.set(
            (Math.random() - 0.5) * opts.grassSize,
            1.5,
            (Math.random() - 0.5) * opts.grassSize
        );
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        treeGroup.add(trunk);

        const leavesGeo = new THREE_Module.SphereGeometry(1.5, 16, 16);
        const leaves = new THREE_Module.Mesh(leavesGeo, materials.green);
        leaves.position.set(0, 2.5, 0);
        leaves.castShadow = true;
        leaves.receiveShadow = true;
        treeGroup.add(leaves);

        treeGroup.position.set(
            (Math.random() - 0.5) * opts.grassSize,
            0,
            (Math.random() - 0.5) * opts.grassSize
        );

        scene.add(treeGroup);
        instances.push(treeGroup);
    }

    return instances;
}

function createLampPosts(opts, materials) {
    const posts = [];

    for (let i = 0; i < opts.lampPostCount; i++) {
        const postGroup = new THREE_Module.Group();

        const postGeo = new THREE_Module.CylinderGeometry(0.2, 0.2, 4, 16);
        const post = new THREE_Module.Mesh(postGeo, materials.gray);
        post.position.set(
            (Math.random() - 0.5) * opts.grassSize,
            2,
            (Math.random() - 0.5) * opts.grassSize
        );
        post.castShadow = true;
        post.receiveShadow = true;
        postGroup.add(post);

        const shadeGeo = new THREE_Module.SphereGeometry(0.8, 16, 16);
        const shade = new THREE_Module.Mesh(shadeGeo, materials.yellow);
        shade.position.set(0, 3.5, 0);
        shade.castShadow = true;
        shade.receiveShadow = true;
        postGroup.add(shade);

        postGroup.position.set(
            (Math.random() - 0.5) * opts.grassSize,
            0,
            (Math.random() - 0.5) * opts.grassSize
        );

        scene.add(postGroup);
        posts.push(postGroup);
    }

    return posts;
}

function createBenches(opts, materials) {
    const benches = [];

    for (let i = 0; i < opts.benchCount; i++) {
        const benchGroup = new THREE_Module.Group();

        const benchSeatGeo = new THREE_Module.BoxGeometry(2, 0.5, 1);
        const benchSeat = new THREE_Module.Mesh(benchSeatGeo, materials.brown);
        benchSeat.position.set(0, 0.25, 0);
        benchSeat.castShadow = true;
        benchSeat.receiveShadow = true;
        benchGroup.add(benchSeat);

        const benchBackGeo = new THREE_Module.BoxGeometry(2, 1.5, 0.3);
        const benchBack = new THREE_Module.Mesh(benchBackGeo, materials.brown);
        benchBack.position.set(0, 1, -0.6);
        benchBack.castShadow = true;
        benchBack.receiveShadow = true;
        benchGroup.add(benchBack);

        benchGroup.position.set(
            (Math.random() - 0.5) * (opts.grassSize - 40),
            0,
            (Math.random() - 0.5) * (opts.grassSize - 40)
        );

        scene.add(benchGroup);
        benches.push(benchGroup);
    }

    return benches;
}