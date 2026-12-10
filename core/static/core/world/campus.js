import { CAMPUS_SIZE, CAMPUS_PERIMETER } from '/static/core/ui/config.js';

const CONFIG = {
    campusSize: CAMPUS_SIZE,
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
        gray: new THREE_Module.MeshLambertMaterial({ color: 0x696969 }),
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
    const perimeter = CAMPUS_PERIMETER / 2;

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
        spawnPoint: spawnPoint,
        colliders: colliders,
        landmarks: landmarks
    };
}

function createWall(opts, material, width, height, length, y, x, z) {
    const geometry = new THREE_Module.BoxGeometry(width, height, length);
    const mesh = new THREE_Module.Mesh(geometry, material);
    mesh.position.set(x || 0, height / 2, z || 0);
    mesh.castShadow = true;
    return mesh;
}

function createBuilding(opts, material, accentMaterial, type) {
    const group = new THREE_Module.Group();
    const scale = opts.buildingScale || 1;

    let width, depth, height;
    height = opts[type].height * scale;
    width = opts[type].width * scale;
    depth = opts[type].depth * scale;

    const bodyGeometry = new THREE_Module.BoxGeometry(width, height, depth);
    const body = new THREE_Module.Mesh(bodyGeometry, material);
    body.castShadow = true;
    group.add(body);

    const windowGeometry = new THREE_Module.PlaneGeometry(width * 0.4, 2, 0.1);
    for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
            if (i !== 0 || j !== 0) {
                const win = new THREE_Module.Mesh(windowGeometry, accentMaterial);
                win.position.set((width / 2 + 0.15) * (i > 0 ? 1 : -1), 3 + j * 2, 0);
                win.rotation.y = 0;
                group.add(win);
            }
        }
    }

    const roofGeometry = new THREE_Module.BoxGeometry(width, height * 0.3, depth, 1, 1, 1);
    const roof = new THREE_Module.Mesh(roofGeometry, material);
    roof.position.set(0, height + height * 0.15, 0);
    group.add(roof);

    return group;
}

function createMainGate(opts, materials) {
    const group = new THREE_Module.Group();

    const gatehouseGeo = new THREE_Module.BoxGeometry(opts.gatehouse.width, opts.gatehouse.height, opts.gatehouse.depth);
    const gatehouse = new THREE_Module.Mesh(gatehouseGeo, materials.brick);
    gatehouse.position.set(0, opts.gatehouse.height / 2, -10);
    gatehouse.castShadow = true;
    group.add(gatehouse);

    const barrierGeo = new THREE_Module.BoxGeometry(opts.boomBarrier.width, opts.boomBarrier.height, opts.boomBarrier.depth);
    const barrier = new THREE_Module.Mesh(barrierGeo, materials.gray);
    barrier.position.set(16, opts.boomBarrier.height / 2, -10);
    barrier.castShadow = true;
    group.add(barrier);

    const gateGeo = new THREE_Module.BoxGeometry(4, 3, 1);
    const leftGate = new THREE_Module.Mesh(gateGeo, materials.concrete);
    leftGate.position.set(-2, 1.5, -9.5);
    const rightGate = new THREE_Module.Mesh(gateGeo, materials.concrete);
    rightGate.position.set(6, 1.5, -9.5);
    group.add(leftGate, rightGate);

    return group;
}

function createChapel(opts, materials) {
    const group = new THREE_Module.Group();

    const bodyGeo = new THREE_Module.BoxGeometry(opts.chapel.width, opts.chapel.height, opts.chapel.depth);
    const body = new THREE_Module.Mesh(bodyGeo, materials.red);
    body.castShadow = true;
    group.add(body);

    const towerGeo = new THREE_Module.BoxGeometry(opts.chapel.width * 0.6, opts.chapel.towerHeight, opts.chapel.depth * 0.6);
    const tower = new THREE_Module.Mesh(towerGeo, materials.gold);
    tower.position.set(0, opts.chapel.height + opts.chapel.towerHeight / 2, 0);
    group.add(tower);

    const spireGeo = new THREE_Module.CylinderGeometry(0.3, 0.3, 5, 8);
    const spire = new THREE_Module.Mesh(spireGeo, materials.gold);
    spire.position.set(0, opts.chapel.height + opts.chapel.towerHeight + 2.5, 0);
    group.add(spire);

    return group;
}

function createCafeteria(opts, materials) {
    const group = new THREE_Module.Group();

    const mainGeo = new THREE_Module.BoxGeometry(opts.cafeteria.width, opts.cafeteria.height, opts.cafeteria.depth);
    const mainBody = new THREE_Module.Mesh(mainGeo, materials.brick);
    mainBody.castShadow = true;
    group.add(mainBody);

    const outdoorGeo = new THREE_Module.BoxGeometry(opts.cafeteriaOutdoor.width, 0.5, opts.cafeteriaOutdoor.depth);
    const outdoor = new THREE_Module.Mesh(outdoorGeo, materials.concrete);
    outdoor.position.set(0, 0.3, 5);
    group.add(outdoor);

    for (let i = -3; i <= 3; i += 2) {
        for (let j = -2; j <= 2; j += 2) {
            const table = createTable(opts, materials);
            table.position.set(i, 0.35, 7 + j);
            group.add(table);
        }
    }

    return group;
}

function createTable(opts, materials) {
    const group = new THREE_Module.Group();

    const topGeo = new THREE_Module.BoxGeometry(2, 0.2, 1);
    const top = new THREE_Module.Mesh(topGeo, materials.brown);
    top.castShadow = true;
    group.add(top);

    const legGeo = new THREE_Module.CylinderGeometry(0.1, 0.1, 0.3, 6);
    for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
            const leg = new THREE_Module.Mesh(legGeo, materials.brown);
            leg.position.set((i === 0) ? -0.5 : 0.5, 0.15, (j === 0) ? -0.3 : 0.3);
            leg.castShadow = true;
            group.add(leg);
        }
    }

    return group;
}

function createSportsField(opts, materials) {
    const group = new THREE_Module.Group();

    const fieldGeo = new THREE_Module.BoxGeometry(opts.sportsField.width, 0.2, opts.sportsField.depth);
    const field = new THREE_Module.Mesh(fieldGeo, materials.green);
    field.position.set(0, 0.1, 0);
    group.add(field);

    const goalWidth = 3;
    const goalHeight = 4;
    const goalDepth = 1;

    const leftGoalGeo = new THREE_Module.BoxGeometry(goalDepth, goalHeight, goalWidth);
    const leftGoal = new THREE_Module.Mesh(leftGoalGeo, materials.red);
    leftGoal.position.set(-opts.sportsField.width / 2 - goalDepth / 2 - 1, goalHeight / 2, 0);
    group.add(leftGoal);

    const rightGoalGeo = new THREE_Module.BoxGeometry(goalDepth, goalHeight, goalWidth);
    const rightGoal = new THREE_Module.Mesh(rightGoalGeo, materials.red);
    rightGoal.position.set(opts.sportsField.width / 2 + goalDepth / 2 + 1, goalHeight / 2, 0);
    group.add(rightGoal);

    const centerCircleGeo = new THREE_Module.CircleGeometry(3, 32);
    const centerCircle = new THREE_Module.Mesh(centerCircleGeo, materials.white);
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.set(0, 0.11, 0);
    group.add(centerCircle);

    return group;
}

function createHostel(opts, materials, name) {
    const group = new THREE_Module.Group();

    const bodyGeo = new THREE_Module.BoxGeometry(20, 10, 20);
    const body = new THREE_Module.Mesh(bodyGeo, materials.gray);
    body.castShadow = true;
    group.add(body);

    const balconyGeo = new THREE_Module.BoxGeometry(22, 0.3, 22);
    const balcony = new THREE_Module.Mesh(balconyGeo, materials.white);
    balcony.position.set(0, 5.5, 0);
    group.add(balcony);

    const winGeo = new THREE_Module.PlaneGeometry(2, 1.5, 0.1);
    for (let i = -7; i <= 7; i += 3.5) {
        for (let j = -3; j <= 3; j += 3) {
            const win = new THREE_Module.Mesh(winGeo, materials.white);
            win.position.set(i, 3.5 + j, 10.05);
            group.add(win);
        }
    }

    return group;
}

function createPaths(opts, material) {
    const paths = [];

    const pathWidth = opts.pathWidth;
    const pathGeo = new THREE_Module.BoxGeometry(200, 0.3, pathWidth);
    const mainPath = new THREE_Module.Mesh(pathGeo, material);
    mainPath.position.set(0, 0.15, 0);
    paths.push(mainPath);

    const crossPathGeo = new THREE_Module.BoxGeometry(pathWidth, 0.3, 80);
    const crossPath = new THREE_Module.Mesh(crossPathGeo, material);
    crossPath.position.set(0, 0.15, 0);
    paths.push(crossPath);

    const gatePathGeo = new THREE_Module.BoxGeometry(pathWidth, 0.3, 30);
    const gatePath = new THREE_Module.Mesh(gatePathGeo, material);
    gatePath.position.set(0, 0.15, 100);
    paths.push(gatePath);

    const adminPathGeo = new THREE_Module.BoxGeometry(20, 0.3, pathWidth);
    const adminPath = new THREE_Module.Mesh(adminPathGeo, material);
    adminPath.position.set(-60, 0.15, 70);
    paths.push(adminPath);

    return paths;
}

function createPathColliders(opts) {
    const colliders = [];
    const pathWidth = opts.pathWidth;

    colliders.push({ x: -30, z: 0, width: 200, depth: pathWidth + 2 });
    colliders.push({ x: 0, z: -40, width: pathWidth + 2, depth: 80 });

    return colliders;
}

function createTrees(opts, materials, scene) {
    const treeGeometry = new THREE_Module.CylinderGeometry(0.3, 0.5, 3, 8);
    const trunkGeometry = new THREE_Module.CylinderGeometry(0.1, 0.15, 1.5, 6);

    const instances = [];
    for (let i = 0; i < opts.treeCount; i++) {
        const x = (Math.random() - 0.5) * opts.grassSize * 0.9;
        const z = (Math.random() - 0.5) * opts.grassSize * 0.9;

        const tree = new THREE_Module.Group();

        const trunk = new THREE_Module.Mesh(trunkGeometry, materials.brown);
        trunk.position.set(0, 0.75, 0);
        tree.add(trunk);

        const foliage = new THREE_Module.Mesh(treeGeometry, materials.green);
        foliage.position.set(0, 2, 0);
        tree.add(foliage);

        const cone = new THREE_Module.ConeGeometry(0.4, 1.5, 6);
        const topFoliage = new THREE_Module.Mesh(cone, materials.green);
        topFoliage.position.set(0, 4, 0);
        tree.add(topFoliage);

        tree.position.set(x, 0, z);
        tree.scale.setScalar(opts.treeScale * (0.7 + Math.random() * 0.6));
        scene.add(tree);
        instances.push(tree);
    }

    return instances;
}

function createLampPosts(opts, materials) {
    const posts = [];
    const postGeo = new THREE_Module.CylinderGeometry(0.15, 0.15, 5, 8);
    const headGeo = new THREE_Module.CylinderGeometry(0.3, 0.3, 1, 8);

    for (let i = 0; i < opts.lampPostCount; i++) {
        const x = (Math.random() - 0.5) * opts.grassSize * 0.9;
        const z = (Math.random() - 0.5) * opts.grassSize * 0.9;

        const post = new THREE_Module.Group();
        const pole = new THREE_Module.Mesh(postGeo, materials.gray);
        pole.position.set(0, 2.5, 0);
        post.add(pole);

        const head = new THREE_Module.Mesh(headGeo, materials.white);
        head.position.set(0, 4.5, 0);
        post.add(head);

        const bulbGeo = new THREE_Module.SphereGeometry(0.2, 8, 8);
        const bulb = new THREE_Module.Mesh(bulbGeo, materials.yellow);
        bulb.position.set(0, 5.5, 0);
        post.add(bulb);

        post.position.set(x, 0, z);
        posts.push(post);
    }

    return posts;
}

function createBenches(opts, materials) {
    const benches = [];
    const seatGeo = new THREE_Module.BoxGeometry(3, 0.2, 0.4);
    const backGeo = new THREE_Module.BoxGeometry(3, 0.5, 0.1);
    const legGeo = new THREE_Module.CylinderGeometry(0.08, 0.08, 0.5, 6);

    for (let i = 0; i < opts.benchCount; i++) {
        const bench = new THREE_Module.Group();

        const seat = new THREE_Module.Mesh(seatGeo, materials.brown);
        seat.castShadow = true;
        bench.add(seat);

        const back = new THREE_Module.Mesh(backGeo, materials.brown);
        back.position.set(0, 0.45, -0.3);
        bench.add(back);

        for (let j = -1; j <= 1; j += 2) {
            const frontLeg = new THREE_Module.Mesh(legGeo, materials.brown);
            frontLeg.position.set(j, 0.25, 0.1);
            const backLeg = new THREE_Module.Mesh(legGeo, materials.brown);
            backLeg.position.set(j, 0.25, -0.1);
            bench.add(frontLeg, backLeg);
        }

        const x = (Math.random() - 0.5) * opts.grassSize * 0.9;
        const z = (Math.random() - 0.5) * opts.grassSize * 0.9;
        bench.position.set(x, 0, z);
        bench.rotation.y = (Math.random() - 0.5) * 0.5;
        benches.push(bench);
    }

    return benches;
}

function createTrack(opts, materials) {
    const trackElements = [];
    const trackWidth = 2;

    const innerGeo = new THREE_Module.BoxGeometry(110, 0.1, trackWidth);
    const innerTrack = new THREE_Module.Mesh(innerGeo, materials.concrete);
    innerTrack.position.set(0, 0.05, 0);
    trackElements.push(innerTrack);

    const midGeo = new THREE_Module.BoxGeometry(70, 0.1, trackWidth);
    const midTrack = new THREE_Module.Mesh(midGeo, materials.concrete);
    midTrack.position.set(0, 0.05, 0);
    trackElements.push(midTrack);

    return trackElements;
}

export { buildCampus };