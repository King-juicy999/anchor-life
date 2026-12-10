import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.165.0/examples/jsm/controls/OrbitControls.js';
import { GAME_CONFIG } from './config.js';
import { buildCampus } from '/static/core/world/campus.js';

let player = null;
let mixer = null;
let actions = {};
let scene = null;
let camera = null;
let renderer = null;
let clock = new THREE.Clock();
let targetPosition = null;
let targetPath = [];
let isMoving = false;
let azimuth = 0;
let isDragging = false;
let currentAction = null;
let obstacles = [];

let GLTFLoader = null;
(async () => {
  try {
    const gltfModule = await import('https://cdn.jsdelivr.net/npm/three@0.165.0/examples/jsm/loaders/GLTFLoader.js');
    GLTFLoader = gltfModule.GLTFLoader;
  } catch (e) {
    console.warn('GLTFLoader failed to load, using capsule fallback');
  }
})();

class BinaryHeap {
  constructor() {
    this.heap = [];
    this.positionMap = new Map();
  }

  push(item, priority) {
    this.heap.push({ item, priority });
    this.positionMap.set(item, this.heap.length - 1);
    this.bubbleUp(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return null;
    const top = this.heap[0].item;
    this.positionMap.delete(top);
    const end = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = end;
      this.positionMap.set(end.item, 0);
      this.sinkDown(0);
    }
    return top;
  }

  has(item) {
    return this.positionMap.has(item);
  }

  update(item, newPriority) {
    const idx = this.positionMap.get(item);
    if (idx === undefined) {
      this.push(item, newPriority);
      return;
    }
    const oldPriority = this.heap[idx].priority;
    this.heap[idx].priority = newPriority;
    if (newPriority < oldPriority) {
      this.bubbleUp(idx);
    } else {
      this.sinkDown(idx);
    }
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  bubbleUp(idx) {
    while (idx > 0) {
      const parentIdx = Math.floor((idx - 1) / 2);
      if (this.heap[idx].priority >= this.heap[parentIdx].priority) break;
      [this.heap[idx], this.heap[parentIdx]] = [this.heap[parentIdx], this.heap[idx]];
      this.positionMap.set(this.heap[idx].item, idx);
      this.positionMap.set(this.heap[parentIdx].item, parentIdx);
      idx = parentIdx;
    }
  }

  sinkDown(idx) {
    const length = this.heap.length;
    while (true) {
      const leftIdx = 2 * idx + 1;
      const rightIdx = 2 * idx + 2;
      let smallest = idx;

      if (leftIdx < length && this.heap[leftIdx].priority < this.heap[smallest].priority) {
        smallest = leftIdx;
      }
      if (rightIdx < length && this.heap[rightIdx].priority < this.heap[smallest].priority) {
        smallest = rightIdx;
      }
      if (smallest === idx) break;

      [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
      this.positionMap.set(this.heap[idx].item, idx);
      this.positionMap.set(this.heap[smallest].item, smallest);
      idx = smallest;
    }
  }
}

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

  const campusPerimeter = GAME_CONFIG.campus.perimeter;
  const campusHalfSize = campusPerimeter / 2;

  camera = new THREE.PerspectiveCamera(
    60,
    container.clientWidth / container.clientHeight,
    0.1,
    GAME_CONFIG.campus.cameraFar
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

  const ambient = new THREE.AmbientLight(0x404040, 0.3);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(10, 15, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.left = -campusPerimeter;
  sun.shadow.camera.right = campusPerimeter;
  sun.shadow.camera.top = campusPerimeter;
  sun.shadow.camera.bottom = -campusPerimeter;
  scene.add(sun);

  let campus;
  try {
    campus = buildCampus(THREE, scene);
  } catch (e) {
    console.error('Failed to build campus:', e);
    const errorDiv = document.createElement('div');
    errorDiv.style.position = 'absolute';
    errorDiv.style.top = '50%';
    errorDiv.style.left = '50%';
    errorDiv.style.transform = 'translate(-50%, -50%)';
    errorDiv.style.backgroundColor = 'rgba(255, 0, 0, 0.8)';
    errorDiv.style.color = 'white';
    errorDiv.style.padding = '20px';
    errorDiv.style.borderRadius = '10px';
    errorDiv.style.fontFamily = 'Arial, sans-serif';
    errorDiv.style.zIndex = '1000';
    errorDiv.textContent = 'Error loading campus: ' + e.message;
    document.body.appendChild(errorDiv);
    throw e;
  }

  const shadowArea = campusPerimeter * 1.2;
  const fogDistance = campusPerimeter * 1.5;

  scene.fog = new THREE.FogExp2(0x1a2a4a, 0.001);

  renderer.setClearColor(0x1a2a4a);

  obstacles = [
    ...campus.colliders,
    { x: 0, z: -campusHalfSize, width: 350, depth: 10 },
    { x: 0, z: campusHalfSize, width: 350, depth: 10 },
    { x: -campusHalfSize, z: 0, width: 10, depth: 350 },
    { x: campusHalfSize, z: 0, width: 10, depth: 350 }
  ];

  const playerModel = await loadPlayerModel();
  player = playerModel.model;
  mixer = playerModel.mixer;
  actions = playerModel.actions;

  if (player) {
    player.scale.set(1, 1, 1);
    player.position.copy(campus.spawnPoint);
    player.position.y = 0;
    player.rotation.set(0, 0, 0);
  }

  scene.add(player);

  if (hudName && hudMoney && playerData) {
    hudName.textContent = playerData.name || 'Player';
    hudMoney.textContent = '₦' + (playerData.money || 0);
  }

  setupInput(renderer.domElement);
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
  if (!GLTFLoader) {
    console.warn('GLTFLoader not available, using capsule placeholder');
    return { model: createCapsule(), mixer: null, actions: {} };
  }

  const loader = new GLTFLoader();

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
    if (distX < obs.width / 2 + 0.5 && distZ < obs.depth / 2 + 0.5) {
      return true;
    }
  }
  return false;
};

const heuristic = (a, b) => {
  return Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
};

let cachedGrid = null;
let cachedGridSize = null;

const buildGrid = (campusHalfSize) => {
  const gridSize = 1;
  const cols = Math.ceil(campusHalfSize * 2 / gridSize);
  const rows = Math.ceil(campusHalfSize * 2 / gridSize);

  const grid = [];
  for (let i = 0; i < rows; i++) {
    grid[i] = [];
    for (let j = 0; j < cols; j++) {
      const x = (j - cols / 2 + 0.5) * gridSize;
      const z = (i - rows / 2 + 0.5) * gridSize;
      grid[i][j] = {
        x: x,
        z: z,
        walkable: !isBlocked(new THREE.Vector3(x, 0, z))
      };
    }
  }

  return grid;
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

const pathfindingAStar = (start, target) => {
  const campusHalfSize = GAME_CONFIG.campus.size / 2;

  if (cachedGrid === null || cachedGridSize !== campusHalfSize) {
    cachedGrid = buildGrid(campusHalfSize);
    cachedGridSize = campusHalfSize;
  }

  const grid = cachedGrid;
  const rows = grid.length;
  const cols = grid[0].length;

  const startCol = Math.round((start.x + campusHalfSize));
  const startRow = Math.round((start.z + campusHalfSize));
  const targetCol = Math.round((target.x + campusHalfSize));
  const targetRow = Math.round((target.z + campusHalfSize));

  if (startRow < 0 || startRow >= rows || startCol < 0 || startCol >= cols ||
      targetRow < 0 || targetRow >= rows || targetCol < 0 || targetCol >= cols) {
    return findPath(start, target);
  }

  if (!grid[startRow][startCol].walkable || !grid[targetRow][targetCol].walkable) {
    const direct = target.clone().sub(start);
    if (direct.length() < 1) return [];
    const steps = Math.max(10, Math.floor(direct.length() * 2));
    const stepSize = direct.clone().normalize().multiplyScalar(0.5);
    const path = [];
    for (let i = 0; i < steps; i++) {
      const pos = start.clone().add(stepSize.clone().multiplyScalar(i));
      if (!isBlocked(pos)) {
        path.push(pos.clone());
      }
    }
    if (path.length > 0) path.push(target.clone());
    return path;
  }

  const openSet = new BinaryHeap();
  const closedSet = new Set();
  const cameFrom = {};
  const gScore = {};
  const fScore = {};

  const startKey = `${startRow},${startCol}`;
  gScore[startKey] = 0;
  openSet.push(startKey, fScore[startKey] = heuristic(start, target));

  while (!openSet.isEmpty()) {
    const currentKey = openSet.pop();
    const [cr, cc] = currentKey.split(',').map(Number);

    if (cr === targetRow && cc === targetCol) {
      const path = [];
      let current = currentKey;
      while (current) {
        const [r, c] = current.split(',').map(Number);
        path.push(new THREE.Vector3(grid[r][c].x, 0, grid[r][c].z));
        current = cameFrom[current];
      }
      path.reverse();
      return path;
    }

    closedSet.add(currentKey);

    const neighbors = [
      [cr - 1, cc], [cr + 1, cc],
      [cr, cc - 1], [cr, cc + 1]
    ];

    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

      const neighborKey = `${nr},${nc}`;
      if (closedSet.has(neighborKey)) continue;

      const neighbor = grid[nr][nc];
      if (!neighbor.walkable) continue;

      const tentativeGScore = (gScore[currentKey] ?? Infinity) + heuristic(
        new THREE.Vector3(grid[cr][cc].x, 0, grid[cr][cc].z),
        new THREE.Vector3(neighbor.x, 0, neighbor.z)
      );

      if (tentativeGScore < (gScore[neighborKey] ?? Infinity)) {
        cameFrom[neighborKey] = currentKey;
        gScore[neighborKey] = tentativeGScore;
        fScore[neighborKey] = tentativeGScore + heuristic(
          new THREE.Vector3(neighbor.x, 0, neighbor.z),
          target
        );
        if (openSet.has(neighborKey)) {
          openSet.update(neighborKey, fScore[neighborKey]);
        } else {
          openSet.push(neighborKey, fScore[neighborKey]);
        }
      }
    }
  }

  return findPath(start, target);
};

const findNearestFreeCell = (fromPos) => {
  const searchRadius = 5;
  for (let r = 1; r <= searchRadius; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === r || Math.abs(dz) === r) {
          const pos = new THREE.Vector3(
            fromPos.x + dx,
            0,
            fromPos.z + dz
          );
          if (!isBlocked(pos)) {
            return pos;
          }
        }
      }
    }
  }
  return fromPos.clone();
};

const smoothPath = (path) => {
  if (path.length < 2) return path;

  const result = [path[0]];
  let currentIdx = 0;

  while (currentIdx < path.length - 1) {
    let bestIdx = currentIdx + 1;
    let canExtend = true;

    for (let checkIdx = path.length - 1; checkIdx > currentIdx + 1; checkIdx--) {
      canExtend = true;
      const start = path[currentIdx];
      const end = path[checkIdx];
      const segment = new THREE.Vector3(
        end.x - start.x,
        0,
        end.z - start.z
      );
      const segmentLength = segment.length();

      if (segmentLength < 0.01) {
        canExtend = false;
        continue;
      }

      segment.normalize();

      for (let t = 0.25; t < segmentLength; t += 0.25) {
        const checkPos = new THREE.Vector3(
          start.x + segment.x * t,
          0,
          start.z + segment.z * t
        );
        if (isBlocked(checkPos)) {
          canExtend = false;
          break;
        }
      }

      if (canExtend) {
        bestIdx = checkIdx;
        break;
      }
    }

    result.push(path[bestIdx]);
    currentIdx = bestIdx;

    if (bestIdx === path.length - 1) break;
  }

  return result;
};

const setupInput = (canvas) => {
  canvas.style.cursor = 'grab';

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    return false;
  });

  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button === 0) {
      const rect = canvas.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, camera);

      const point = new THREE.Vector3();
      const intersection = raycaster.ray.intersectPlane(floorPlane, point);

      if (intersection) {
        const start = player.position.clone();
        let targetPoint = intersection.clone();

        if (isBlocked(targetPoint)) {
          const snappedX = Math.round(targetPoint.x);
          const snappedZ = Math.round(targetPoint.z);
          const testPos = new THREE.Vector3(snappedX, 0, snappedZ);
          if (isBlocked(testPos)) {
            targetPoint = findNearestFreeCell(start);
          } else {
            targetPoint = testPos;
          }
        }

        const path = pathfindingAStar(start, targetPoint);
        const smoothed = smoothPath(path);

        if (smoothed.length > 0) {
          targetPath = smoothed;
          targetPosition = smoothed[smoothed.length - 1];
          isMoving = true;
        }
      } else {
        targetPath = [];
        targetPosition = null;
        isMoving = false;
      }
    } else if (e.button === 2) {
      isDragging = true;
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = GAME_CONFIG.camera.distance / 5;
    const newDistance = Math.max(
      GAME_CONFIG.camera.minZoom,
      Math.min(GAME_CONFIG.camera.maxZoom, camera.position.distanceTo(player.position) - e.deltaY * 0.01 * delta)
    );
    GAME_CONFIG.camera.distance = newDistance;
  }, { passive: false });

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

  if (currentAction === name) return;

  if (currentAction && actions[currentAction]) {
    actions[currentAction].fadeOut(0.2);
  }

  actions[name].reset().play();
  currentAction = name;
};

const animate = () => {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();

  const dir = getMoveDirection();
  if (dir.length() > 0) {
    if (isMoving) {
      targetPath = [];
      isMoving = false;
    }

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
      player.position.y = 0;
      playAnimation('Walk');
    } else {
      playAnimation('Idle');
    }
  } else {
    if (targetPath.length > 0) {
      const nextPos = targetPath[0];

      const toTarget = nextPos.clone().sub(player.position);
      const distance = Math.sqrt(toTarget.x * toTarget.x + toTarget.z * toTarget.z);

      if (distance < 0.1) {
        targetPath.shift();
        if (targetPath.length === 0) {
          isMoving = false;
          targetPosition = null;
          player.position.set(Math.round(player.position.x), 0, Math.round(player.position.z));
        }
      } else {
        const moveDir = toTarget.clone().normalize();
        const angleToTarget = Math.atan2(moveDir.x, moveDir.z);
        let currentAngle = player.rotation.y;
        let angleDiff = angleToTarget - currentAngle;
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

        const rotationSpeed = 5;
        player.rotation.y += angleDiff * rotationSpeed * delta;
        if (Math.abs(angleDiff) < 0.01) player.rotation.y = angleToTarget;

        const moveSpeed = GAME_CONFIG.moveSpeed;
        const newPos = player.position.clone().add(moveDir.multiplyScalar(moveSpeed * delta));

        if (!isBlocked(newPos)) {
          player.position.copy(newPos);
          player.position.y = 0;
          playAnimation('Walk');
        } else {
          targetPath = [];
          isMoving = false;
          playAnimation('Idle');
        }
      }
    } else {
      playAnimation('Idle');
    }
  }

  if (mixer) mixer.update(delta);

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

window.addEventListener('keydown', (e) => {
  if (e.code in keys) {
    keys[e.code] = true;
    targetPath = [];
    isMoving = false;
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) {
    keys[e.code] = false;
    e.preventDefault();
  }
});

init();