import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.165.0/examples/jsm/controls/OrbitControls.js';
import { GAME_CONFIG } from './config.js';

let player = null;
let mixer = null;
let actions = {};
let scene = null;
let camera = null;
let renderer = null;
let clock = new THREE.Clock();
let targetPosition = null;
let isMoving = false;
let azimuth = 0;
let isDragging = false;
let obstacles = [];

const init = async () => {
  const container = document.getElementById('game-container');
  const hudName = document.getElementById('player-name');
  const hudMoney = document.getElementById('player-money');

  const playerData = await loadPlayerData();
  if (hudName && hudMoney && playerData) {
    hudName.textContent = playerData.name || 'Player';
    hudMoney.textContent = '₦' + (playerData.money || 0);
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a2a4a);

  camera = new THREE.PerspectiveCamera(
    60,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
  );

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  window.addEventListener('resize', () => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.onresize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
  });

  const ambient = new THREE.AmbientLight(GAME_CONFIG.lighting.ambient, 0.3);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(
    GAME_CONFIG.lighting.sun,
    GAME_CONFIG.lighting.sunIntensity
  );
  sun.position.set(
    GAME_CONFIG.lighting.sunPosition.x,
    GAME_CONFIG.lighting.sunPosition.y,
    GAME_CONFIG.lighting.sunPosition.z
  );
  sun.castShadow = true;
  sun.shadow.mapSize.width = GAME_CONFIG.lighting.shadowMapSize;
  sun.shadow.mapSize.height = GAME_CONFIG.lighting.shadowMapSize;
  sun.shadow.camera.left = -50;
  sun.shadow.camera.right = 50;
  sun.shadow.camera.top = 50;
  sun.shadow.camera.bottom = -50;
  scene.add(sun);

  const groundGeo = new THREE.PlaneGeometry(GAME_CONFIG.ground.size, GAME_CONFIG.ground.size);
  const groundMat = new THREE.MeshStandardMaterial({
    color: GAME_CONFIG.ground.color,
    roughness: 0.8,
    metalness: 0.2
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const buildingTypes = {
    box: {
      create: (w, h, d) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mat = new THREE.MeshStandardMaterial({
          color: 0x8b7355,
          roughness: 0.7,
          metalness: 0.1
        });
        return new THREE.Mesh(geo, mat);
      }
    },
    cylinder: {
      create: (w, h, d) => {
        const radius = Math.min(w, d) / 2;
        const geo = new THREE.CylinderGeometry(radius, radius, h, 8);
        const mat = new THREE.MeshStandardMaterial({
          color: 0x7b68ee,
          roughness: 0.7,
          metalness: 0.1
        });
        return new THREE.Mesh(geo, mat);
      }
    }
  };

  GAME_CONFIG.buildings.forEach((b) => {
    const factory = buildingTypes[b.type];
    if (!factory) return;

    const mesh = factory.create(b.width, b.height, b.depth);
    mesh.position.set(b.x, b.height / 2, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    obstacles.push({
      x: b.x,
      z: b.z,
      w: b.width,
      d: b.depth
    });
  });

  const playerModel = await loadPlayerModel();
  player = playerModel.model;
  mixer = playerModel.mixer;
  actions = playerModel.actions;

  if (player) {
    player.scale.set(1, 1, 1);
    player.position.set(0, 0, 0);
    player.rotation.set(0, 0, 0);
  }

  scene.add(player);

  if (hudName && hudMoney && playerData) {
    hudName.textContent = playerData.name || 'Player';
    hudMoney.textContent = '₦' + (playerData.money || 0);
  }

  setupInput(renderer.domElement, ground);
  animate();
};

const loadPlayerData = async () => {
  try {
    const response = await fetch('/api/players/list/', {
      credentials: 'same-origin'
    });

    if (response.ok) {
      const players = await response.json();
      if (players.length > 0) {
        const loadResponse = await fetch(`/api/players/${players[0].id}/`, {
          credentials: 'same-origin'
        });
        if (loadResponse.ok) {
          return await loadResponse.json();
        }
      }
    }
  } catch (e) {
    console.warn('Could not load player data');
  }

  return { id: 0, name: 'Player', money: 0 };
};

const loadPlayerModel = async () => {
  const loader = new THREE.GLTFLoader();

  try {
    const gltf = await loader.loadAsync(GAME_CONFIG.player.modelPath);
    const model = gltf.scene;

    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    if (gltf.animations && gltf.animations.length > 0) {
      const mixers = new THREE.AnimationMixer(model);
      const actns = {};
      gltf.animations.forEach((clip) => {
        actns[clip.name] = mixers.clipAction(clip);
      });
      if (actns.Idle) actns.Idle.play();

      return { model, mixer: mixers, actions: actns };
    }

    return { model, mixer: null, actions: {} };
  } catch (e) {
    console.warn('Player model not found, using capsule placeholder');
    return { model: createCapsule(), mixer: null, actions: {} };
  }
};

const createCapsule = () => {
  const group = new THREE.Group();

  const bodyGeo = new THREE.CapsuleGeometry(0.3, 0.8, 8, 16);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3d7ab8,
    roughness: 0.7,
    metalness: 0.1
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.set(0, 0.9, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const headGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.3, 16);
  const head = new THREE.Mesh(headGeo, bodyMat);
  head.position.set(0, 1.65, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  group.add(head);

  return group;
};

const isBlocked = (position) => {
  for (const obs of obstacles) {
    const distX = Math.abs(position.x - obs.x);
    const distZ = Math.abs(position.z - obs.z);
    if (distX < obs.w / 2 + 0.5 && distZ < obs.d / 2 + 0.5) {
      return true;
    }
  }
  return false;
};

const findPath = (start, target) => {
  const path = [];
  const direct = target.clone().sub(start);

  if (direct.length() < 1) return path;

  const steps = Math.ceil(direct.length() * 2);
  const stepSize = direct.clone().normalize().multiplyScalar(0.5);

  for (let i = 0; i < steps; i++) {
    const pos = start.clone().add(stepSize.clone().multiplyScalar(i));
    if (!isBlocked(pos)) {
      path.push(pos.clone());
    }
  }

  if (path.length > 0) path.push(target.clone());
  return path;
};

const setupInput = (canvas, ground) => {
  canvas.style.cursor = 'grab';

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    return false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 0) {
      const rect = canvas.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, camera);

      const intersections = raycaster.intersectObject(ground);
      if (intersections.length > 0) {
        const point = intersections[0].point;
        const start = player.position.clone();
        const path = findPath(start, point);

        if (path.length > 0) {
          targetPosition = point;
          isMoving = true;
        }
      }
    } else if (e.button === 2) {
      isDragging = true;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    if (isDragging) {
      azimuth += e.movementX * 0.01;
    }
  });

  canvas.addEventListener('mouseup', () => {
    isDragging = false;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'c' || e.key === 'C') {
      azimuth = 0;
    }
  });
};

const keys = {
  KeyW: false, KeyA: false, KeyS: false, KeyD: false,
  ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false
};

window.addEventListener('keydown', (e) => {
  if (e.code in keys) {
    keys[e.code] = true;
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) {
    keys[e.code] = false;
    e.preventDefault();
  }
});

const getMoveDirection = () => {
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(up, forward).normalize();

  const dir = new THREE.Vector3(0, 0, 0);

  if (keys.KeyW || keys.ArrowUp) dir.add(forward);
  if (keys.KeyS || keys.ArrowDown) dir.sub(forward);
  if (keys.KeyA || keys.ArrowLeft) dir.sub(right);
  if (keys.KeyD || keys.ArrowRight) dir.add(right);

  if (dir.length() > 0) dir.normalize();
  return dir;
};

const playAnimation = (name) => {
  if (!mixer || !actions[name]) return;

  Object.keys(actions).forEach((key) => {
    if (actions[key].isPlaying) actions[key].stop();
  });

  actions[name].reset().play();
};

const animate = () => {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();

  const dir = getMoveDirection();
  if (dir.length() > 0) {
    const targetAngle = Math.atan2(dir.x, dir.z);
    let currentAngle = player.rotation.y;

    let angleDiff = targetAngle - currentAngle;
    while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
    while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

    const rotationSpeed = 5;
    player.rotation.y += angleDiff * rotationSpeed * delta;
    if (Math.abs(angleDiff) < 0.01) player.rotation.y = targetAngle;

    const moveSpeed = GAME_CONFIG.moveSpeed;
    const newPos = player.position.clone().add(dir.multiplyScalar(moveSpeed * delta));

    if (!isBlocked(newPos)) {
      player.position.copy(newPos);
      playAnimation('Walk');

      if (mixer) mixer.update(delta);
    } else {
      playAnimation('Idle');
    }
  } else {
    playAnimation('Idle');
  }

  if (targetPosition) {
    const toTarget = targetPosition.clone().sub(player.position);
    if (toTarget.length() < 1) {
      isMoving = false;
      targetPosition = null;
      player.position.set(
        Math.round(player.position.x),
        player.position.y,
        Math.round(player.position.z)
      );
    }
  }

  if (mixer && !dir || dir.length() === 0) {
    playAnimation('Idle');
  }

  const playerPos = player.position;
  const cameraDistance = Math.sqrt(
    Math.pow(camera.position.x - playerPos.x, 2) +
    Math.pow(camera.position.z - playerPos.z, 2)
  );
  const targetDistance = GAME_CONFIG.camera.distance;

  const camX = playerPos.x + Math.cos(azimuth) * targetDistance;
  const camZ = playerPos.z + Math.sin(azimuth) * targetDistance;
  const camY = playerPos.y + GAME_CONFIG.camera.height;

  camera.position.lerp(
    new THREE.Vector3(camX, camY, camZ),
    0.1
  );
  camera.lookAt(playerPos.x, playerPos.y, playerPos.z);

  if (scene.background) {
    renderer.render(scene, camera);
  }
};

init();