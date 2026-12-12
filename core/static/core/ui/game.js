import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
import { GAME_CONFIG, CAMPUS_WIDTH } from './config.js';
import { buildCampus } from '../world/campus.js';
import { BinaryHeap, isBlocked, buildGrid, pathfindingAStar, findNearestFreeCell, smoothPath, initPathfinding, invalidateGrid } from './pathfinding.js';
import { createCameraRig } from './cameraRig.js';
import { createInteractionSystem } from './interactions.js';
import { createDoor, createDoorMesh, buildDoorCollider } from './doors.js';
import { createInventory, ITEM_CATALOG, pickUpItem } from './inventory.js';
import { createInteractionUI } from './interactionUI.js';
import { createGestureController, updateGestures } from './gestures.js';
import { buildTestHut, animatePickupItems } from '../world/testHut.js';

let player = null;
let mixer = null;
let actions = {};
let scene = null;
let campus = null;
let camera = null;
let renderer = null;
let clock = new THREE.Clock();
let targetPosition = null;
let targetPath = [];
let isMoving = false;
let azimuth = 0;
let polarAngle = Math.PI / 4;
let currentAction = null;
let obstacles = [];
let campusHalfSize = 0;
let verticalVelocity = 0;
let isOnGround = true;
let isSprinting = false;

let debugPanelVisible = true;
let framesSinceLastUpdate = 0;
let GLTFLoader = null;
let isRealModel = false;
let startTime = null;
let targetAzimuth = 0;
let hasShownEmptySceneError = false;
let cameraRig = null;

let interactionSystem = null;
let inventory = null;
let interactionUI = null;
let gestureController = null;
let hutData = null;
let doorSystem = null;
let pickupMeshes = [];

const CAMERA_MIN_PITCH = 8 * Math.PI / 180;
const CAMERA_MAX_PITCH = 80 * Math.PI / 180;
const CAMERA_DEFAULT_PITCH = 45 * Math.PI / 180;

// GLTFLoader ready promise with 8-second timeout
const gltfLoaderReady = new Promise((resolve) => {
  const timeout = setTimeout(() => {
    if (GLTFLoader) {
      resolve(GLTFLoader);
    } else {
      window.startupLog('GLTFLoader failed - using capsule fallback', true);
      resolve(null);
    }
  }, 8000);

  try {
    import('https://cdn.jsdelivr.net/npm/three@0.165.0/examples/jsm/loaders/GLTFLoader.js').then((gltfModule) => {
      GLTFLoader = gltfModule.GLTFLoader;
      clearTimeout(timeout);
      if (GLTFLoader) {
        window.startupLog('GLTFLoader loaded');
        resolve(GLTFLoader);
      }
    });
  } catch (e) {
    clearTimeout(timeout);
    window.startupLog('GLTFLoader failed to import - using capsule fallback', true);
    resolve(null);
  }
});

const init = async () => {
  window.startupLog('init started');

  // Await GLTFLoader ready with 8-second timeout
  GLTFLoader = await gltfLoaderReady;
  if (GLTFLoader === null) {
    isRealModel = false;
  }
  initPathfinding(THREE);

  const container = document.getElementById('game-container');
  const hudName = document.getElementById('player-name');
  const hudMoney = document.getElementById('player-money');

  const playerData = await loadPlayerData();
  if (hudName && hudMoney && playerData) {
    hudName.textContent = playerData.name || 'Player';
    hudMoney.textContent = '₦' + (playerData.money || 0);
  }

  scene = new THREE.Scene();
  window.startupLog('Scene created');
  scene.background = new THREE.Color(0x1a2a4a);

  const campusPerimeter = GAME_CONFIG.campus.perimeter;
  campusHalfSize = CAMPUS_WIDTH / 2;

  camera = new THREE.PerspectiveCamera(
    60,
    container.clientWidth / container.clientHeight,
    0.1,
    GAME_CONFIG.campus.cameraFar
  );
  window.startupLog('Camera created');

  renderer = new THREE.WebGLRenderer({ antialias: true });
  window.startupLog('Renderer created');
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  cameraRig = createCameraRig(THREE, GAME_CONFIG.camera);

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

  let campusResult;
  try {
    campusResult = buildCampus(THREE, scene);
    campus = campusResult;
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

  window.startupLog('Campus built');

  renderer.setClearColor(0x1a2a4a);

  obstacles = [
    ...campusResult.colliders,
    { x: 0, z: -campusHalfSize, width: 350, depth: 10 },
    { x: 0, z: campusHalfSize, width: 350, depth: 10 },
    { x: -campusHalfSize, z: 0, width: 10, depth: 350 },
    { x: campusHalfSize, z: 0, width: 10, depth: 350 }
  ];

  buildTestHut(THREE, scene, GAME_CONFIG);

  inventory = createInventory();
  interactionSystem = createInteractionSystem(GAME_CONFIG.interaction);
  interactionUI = createInteractionUI(THREE, GAME_CONFIG);
  gestureController = createGestureController();

  window.onInteract = handleInteraction;
  interactionUI.setMessageCallback((text) => {
    interactionUI.setMessage(text);
  });

  inventory.onChange((items) => {
    interactionUI.setInventory(items);
  });

  interactionUI.setInventory(inventory.list());

  interactionSystem.on('targetChange', (data) => {
    const prompt = data.target ? data.target.getPrompt() : null;
    interactionUI.setPrompt(prompt);
  });

  interactionSystem.on('interact', (event) => {
    if (event.type === 'item_pickup') {
      interactionUI.setMessage(`Picked up ${event.data.name}${event.data.quantity > 1 ? ' x' + event.data.quantity : ''}`);
    }
  });

  const playerModel = await loadPlayerModel();
  window.startupLog(`Player model loaded: ${isRealModel ? 'GLB' : 'Capsule'}`);
  player = playerModel.model;
  mixer = playerModel.mixer;
  actions = playerModel.actions;

  const jumpVelocity = Math.sqrt(2 * GAME_CONFIG.jumpHeight * GAME_CONFIG.gravity);

  if (player) {
    player.scale.set(1, 1, 1);
    player.position.copy(campusResult.spawnPoint);
    player.position.y = 0;
    player.rotation.set(0, 0, 0);
  }

  scene.add(player);
  window.startupLog('Player added to scene');

  doorSystem = createDoor({
    id: 'hut_door',
    position: { x: 0, z: 107, y: 2.15 },
    width: 2,
    height: 2.5,
    depth: 0.3
  });

  const doorMesh = createDoorMesh(THREE, {
    id: 'hut_door',
    position: { x: 0, y: 2.15, z: 107 },
    width: 2,
    height: 2.5,
    depth: 0.3,
    rotationY: 0
  });
  doorMesh.mesh.userData.door = doorSystem;
  scene.add(doorMesh.mesh);

  const pickupItems = [
    { id: 'notebook', name: 'Notebook', x: 0, z: 145 },
    { id: 'water_bottle', name: 'Water Bottle', x: 2, z: 145 },
    { id: 'student_id', name: 'Student ID', x: -2, z: 150 },
    { id: 'phone', name: 'Phone', x: 2, z: 150 }
  ];

  for (const itemSpec of pickupItems) {
    const geo = new THREE.SphereGeometry(0.2, 8, 8);
    const pickupMat = new THREE.MeshLambertMaterial({ color: 0x3d7ab8, emissive: 0x1a1a1a });
    const pickupMesh = new THREE.Mesh(geo, pickupMat);
    pickupMesh.position.set(itemSpec.x, 0.3, itemSpec.z);
    pickupMesh.userData = { itemType: 'pickup', itemId: itemSpec.id, itemName: itemSpec.name };
    scene.add(pickupMesh);
    pickupMeshes.push(pickupMesh);
  }

  interactionSystem.registerInteractable('hut_door', {
    type: 'door',
    position: { x: 0, z: 107 },
    interactionRadius: GAME_CONFIG.interaction.doorRadius || 2.2,
    getPrompt: () => doorSystem.state === 'closed' ? 'Press F to open door' : 'Press F to close door',
    canInteract: () => ({
      ok: !doorSystem.locked,
      reason: doorSystem.lockedReason || null
    }),
    onInteract: (pos) => {
      doorSystem.toggle();
      const blocker = doorSystem.getCollider();
      if (blocker) {
        obstacles.push(blocker);
      } else {
        obstacles = obstacles.filter(o => !(
          Math.abs(o.x - doorSystem.position.x) < 3 &&
          Math.abs(o.z - doorSystem.position.z) < 3 &&
          o.width < 1
        ));
      }
      invalidateGrid();
      return {
        type: 'door_toggle',
        actorId: 'player',
        targetId: 'hut_door',
        action: doorSystem.state === 'open' ? 'close' : 'open',
        data: { state: doorSystem.state, locked: doorSystem.locked },
        time: Date.now()
      };
    }
  });

  for (const itemSpec of pickupItems) {
    interactionSystem.registerInteractable(itemSpec.id, {
      type: 'pickup',
      position: { x: itemSpec.x, z: itemSpec.z },
      interactionRadius: GAME_CONFIG.interaction.pickupRadius || 1.6,
      getPrompt: () => `Press F to pick up ${itemSpec.name}`,
      canInteract: () => ({ ok: true, reason: null }),
      onInteract: (pos) => pickUpItem(inventory, { id: itemSpec.id, name: itemSpec.name }, 'player')
    });
  }

  function handleInteraction() {
    const events = interactionSystem.interact('player');
    for (const event of events) {
      if (event.type === 'item_pickup') {
        interactionUI.setMessage(`Picked up ${event.data.name}${event.data.quantity > 1 ? ' x' + event.data.quantity : ''}`);
      }
    }
  }

  if (hudName && hudMoney && playerData) {
    hudName.textContent = playerData.name || 'Player';
    hudMoney.textContent = '₦' + (playerData.money || 0);
  }

  // Create debug panel
  const debugPanel = document.createElement('div');
  debugPanel.id = 'debug-panel';
  debugPanel.style.position = 'fixed';
  debugPanel.style.bottom = '0';
  debugPanel.style.left = '0';
  debugPanel.style.background = 'rgba(0, 0, 0, 0.7)';
  debugPanel.style.color = 'white';
  debugPanel.style.padding = '8px 12px';
  debugPanel.style.fontFamily = 'monospace';
  debugPanel.style.fontSize = '11px';
  debugPanel.style.lineHeight = '1.4';
  debugPanel.style.zIndex = '1000';
  debugPanel.style.display = debugPanelVisible ? 'block' : 'none';
  debugPanel.style.borderRight = '1px solid rgba(255, 255, 255, 0.2)';
  debugPanel.style.boxShadow = '0 0 10px rgba(0, 0, 0, 0.3)';
  document.body.appendChild(debugPanel);

  setupInput(renderer.domElement);

  // Track first render time for auto-hide startup log
  window._firstRenderTime = null;

  animate();
};

const loadPlayerData = async () => {
  const start = performance.now();
  try {
    const response = await fetch((window.ANCHOR_API_BASE || '') + '/api/players/list/', {
      credentials: 'same-origin'
    });

    if (response.ok) {
      const players = await response.json();
      if (players.length > 0) {
        const loadResponse = await fetch((window.ANCHOR_API_BASE || '') + `/api/players/${players[0].id}/`, {
          credentials: 'same-origin'
        });
        if (loadResponse.ok) {
          const data = await loadResponse.json();
          const elapsed = (performance.now() - start) / 1000;
          if (elapsed > 5) {
            window.startupLog(`Player data fetch took ${elapsed.toFixed(1)}s - slow`);
          }
          // Hide offline indicator if it exists
          const offlineIndicator = document.getElementById('offline-indicator');
          if (offlineIndicator) offlineIndicator.style.display = 'none';
          return data;
        }
      }
    }
  } catch (e) {
    console.warn('Could not load player data');
  }

  // Show offline mode indicator
  let offlineIndicator = document.getElementById('offline-indicator');
  if (!offlineIndicator) {
    offlineIndicator = document.createElement('div');
    offlineIndicator.id = 'offline-indicator';
    offlineIndicator.style.cssText = 'color: #f8d24e; font-size: 12px; margin-top: 4px;';
    offlineIndicator.textContent = 'Offline mode';
    const hud = document.getElementById('hud');
    if (hud) hud.appendChild(offlineIndicator);
  } else {
    offlineIndicator.style.display = 'block';
  }

  return { id: 0, name: 'Player', money: 0 };
};

const loadPlayerModel = async () => {
  if (!GLTFLoader) {
    console.warn('GLTFLoader not available, using capsule placeholder');
    isRealModel = false;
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

    isRealModel = true;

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
    isRealModel = false;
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

const setupInput = (canvas) => {
  canvas.style.cursor = 'grab';

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    return false;
  });

  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  let isPointerLocked = false;
  let isRmbDown = false;
  let isTouchDragging = false;
  let touchStartX = 0;
  let touchStartY = 0;
  let initialPinchDistance = 0;
  let initialCameraDistance = 0;

  document.addEventListener('pointerlockchange', () => {
    isPointerLocked = document.pointerLockElement === canvas;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2) {
      isRmbDown = true;
      canvas.requestPointerLock();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) {
      isRmbDown = false;
      if (document.pointerLockElement === canvas) {
        document.exitPointerLock();
      }
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (isPointerLocked || isRmbDown) {
      if (cameraRig) {
        cameraRig.rotate(e.movementX, e.movementY);
      }
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (cameraRig) {
      const zoomFactor = e.deltaY * 0.005;
      cameraRig.zoom(zoomFactor);
    }
  }, { passive: false });

  // Touch support
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      isTouchDragging = true;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
      isTouchDragging = false;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      initialPinchDistance = Math.hypot(dx, dy);
      initialCameraDistance = cameraRig ? cameraRig.currentDistance : GAME_CONFIG.camera.defaultDistance;
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1 && isTouchDragging && cameraRig) {
      const touchX = e.touches[0].clientX;
      const touchY = e.touches[0].clientY;
      const dx = touchX - touchStartX;
      const dy = touchY - touchStartY;
      touchStartX = touchX;
      touchStartY = touchY;

      cameraRig.rotate(dx, dy);
    } else if (e.touches.length === 2 && initialPinchDistance > 0 && cameraRig) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const currentPinchDistance = Math.hypot(dx, dy);
      const pinchDelta = initialPinchDistance - currentPinchDistance;
      cameraRig.zoom(pinchDelta * 0.01);
      initialPinchDistance = currentPinchDistance;
    }
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) {
      initialPinchDistance = 0;
    }
    if (e.touches.length === 0) {
      isTouchDragging = false;
    }
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyQ') {
      keys.KeyQ = true;
    }
    if (e.code === 'KeyE') {
      keys.KeyE = true;
    }
    if (e.key === 'c' || e.key === 'C') {
      if (cameraRig && player) {
        cameraRig.resetBehind(player.rotation.y);
      }
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      isSprinting = true;
    }
    if (e.code === 'Space') {
      if (isOnGround) {
        verticalVelocity = Math.sqrt(2 * GAME_CONFIG.jumpHeight * GAME_CONFIG.gravity);
        isOnGround = false;
      }
    }
    if (e.code === 'KeyF') {
      keys.KeyF = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      isSprinting = false;
    }
    if (e.code === 'KeyQ') {
      keys.KeyQ = false;
    }
    if (e.code === 'KeyE') {
      keys.KeyE = false;
    }
    if (e.code === 'KeyF') {
      keys.KeyF = false;
    }
  });

  window.addEventListener('blur', () => {
    isSprinting = false;
  });

  canvas.addEventListener('dblclick', () => {
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock();
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      canvas.requestPointerLock();
    }
  });
};

const keys = {
  KeyW: false, KeyA: false, KeyS: false, KeyD: false,
  ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false,
  KeyQ: false, KeyE: false, KeyF: false
};

const getMoveDirection = () => {
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, up).normalize();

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

  if (!startTime) startTime = performance.now();

  const delta = clock.getDelta();

  verticalVelocity -= GAME_CONFIG.gravity * delta;
  player.position.y += verticalVelocity * delta;
  if (player.position.y < 0) {
    player.position.y = 0;
    verticalVelocity = 0;
    isOnGround = true;
  } else {
    isOnGround = false;
  }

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

    const moveSpeed = isSprinting ? GAME_CONFIG.moveSpeed * GAME_CONFIG.sprintMultiplier : GAME_CONFIG.moveSpeed;
    const newPos = player.position.clone().add(dir.multiplyScalar(moveSpeed * delta));

    if (!isBlocked(newPos, obstacles)) {
      player.position.copy(newPos);
      playAnimation('Walk');
      if (mixer && actions['Walk']) {
        actions['Walk'].timeScale = isSprinting ? 1.5 : 1;
      }
    } else {
      playAnimation('Idle');
      if (mixer && actions['Walk']) {
        actions['Walk'].timeScale = 1;
      }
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

        const moveSpeed = isSprinting ? GAME_CONFIG.moveSpeed * GAME_CONFIG.sprintMultiplier : GAME_CONFIG.moveSpeed;
        const moveDelta = moveSpeed * delta;
        const newPos = player.position.clone().add(moveDir.multiplyScalar(moveDelta));

        const moveX = new THREE.Vector3(newPos.x, player.position.y, player.position.z);
        const moveZ = new THREE.Vector3(player.position.x, player.position.y, newPos.z);

        let canMoveX = !isBlocked(moveX, obstacles);
        let canMoveZ = !isBlocked(moveZ, obstacles);

        if (canMoveX && canMoveZ) {
          player.position.copy(newPos);
        } else if (canMoveX) {
          player.position.x = newPos.x;
        } else if (canMoveZ) {
          player.position.z = newPos.z;
        } else {
          targetPath = [];
          isMoving = false;
        }
        playAnimation('Walk');
        if (mixer && actions['Walk']) {
          actions['Walk'].timeScale = isSprinting ? 1.5 : 1;
        }
      }
    } else {
      playAnimation('Idle');
      if (mixer && actions['Walk']) {
        actions['Walk'].timeScale = 1;
      }
    }
  }

  if (mixer) mixer.update(delta);

  const playerPos = player.position;
  const cameraPos = camera.position;

  // NaN/finite check for player and camera
  const playerNaN = !isFinite(playerPos.x) || !isFinite(playerPos.y) || !isFinite(playerPos.z);
  const cameraNaN = !isFinite(cameraPos.x) || !isFinite(cameraPos.y) || !isFinite(cameraPos.z);

  if (playerNaN) {
    player.position.copy(campus.spawnPoint);
    player.position.y = 0;
    verticalVelocity = 0;
  }
  if (cameraNaN) {
    polarAngle = Math.PI / 4;
    azimuth = 0;
    targetAzimuth = 0;
    camera.position.set(
      playerPos.x + GAME_CONFIG.camera.distance * Math.sin(polarAngle) * Math.cos(azimuth),
      playerPos.y + GAME_CONFIG.camera.distance * Math.cos(polarAngle),
      playerPos.z + GAME_CONFIG.camera.distance * Math.sin(polarAngle) * Math.sin(azimuth)
    );
  }

  const triangleCount = renderer.info?.render?.triangles || 0;

  // Update debug panel every 10 frames
  framesSinceLastUpdate++;
  if (framesSinceLastUpdate >= 10) {
    framesSinceLastUpdate = 0;
    const callCount = renderer.info?.render?.calls || 0;
    const glbLoaded = GLTFLoader !== null;

    let display = `
FPS: ${Math.round(1 / delta)}
Player: (${playerPos.x.toFixed(1)}, ${playerPos.y.toFixed(1)}, ${playerPos.z.toFixed(1)})
Camera: (${cameraPos.x.toFixed(1)}, ${cameraPos.y.toFixed(1)}, ${cameraPos.z.toFixed(1)})
Scene children: ${scene.children.length}
Render calls: ${callCount}
Triangles: ${triangleCount}
GLTF loaded: ${glbLoaded}
Player: ${isRealModel ? 'GLB' : 'Capsule'}
`;

  if (interactionSystem) {
    const target = interactionSystem.getCurrentTarget();
    if (target) {
      display += `Target: ${target.id} (${target.type})
`;
    }
    if (doorSystem) {
      display += `Door: ${doorSystem.state}
`;
    }
  }

    // Show NaN warnings
    if (playerNaN) display += '⚠ Player position was NaN - reset to spawn\n';
    if (cameraNaN) display += '⚠ Camera position was NaN - reset\n';

    const debugPanel = document.getElementById('debug-panel');
    debugPanel.textContent = display;
  }

  // F3 key to toggle debug panel
  // Note: keydown handler is registered separately below

  // Handle Q/E camera turning at 100 deg/sec
  if (keys.KeyQ && cameraRig) {
    cameraRig.turn(-100 * Math.PI / 180 * delta);
  }
  if (keys.KeyE && cameraRig) {
    cameraRig.turn(100 * Math.PI / 180 * delta);
  }

  if (cameraRig) {
    cameraRig.applyToCamera(camera, delta, playerPos, obstacles);

    // Character transparency when camera pushed in closer than 1.2 units
    const cameraDistance = camera.position.distanceTo(player.position);
    const shouldFade = cameraDistance < 1.2;
    if (player && cameraRig.currentDistance < 3.5 && shouldFade) {
      player.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material.transparent = true;
          child.material.opacity = Math.max(0.2, cameraDistance / 1.2 * 0.7);
        }
      });
    } else if (player) {
      player.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material.transparent = false;
          child.material.opacity = 1;
        }
      });
    }
  }

  if (interactionSystem) {
    interactionSystem.update(player.position, player.rotation.y);

    if (keys.KeyF && interactionUI && !interactionUI.isTyping()) {
      handleInteraction();
      keys.KeyF = false;
    }

    if (doorSystem) {
      doorSystem.update(delta);
      const doorMeshUpdate = doorMesh && doorMesh.hingePivot;
      if (doorMeshUpdate) {
        const angle = doorSystem.doorAngle;
        doorMeshUpdate.rotation.z = -angle;
      }
    }

    if (pickupMeshes.length > 0) {
      animatePickupItems(pickupMeshes, delta);
    }
  }

  try {
    if (scene.background) {
      renderer.render(scene, camera);
    }
  } catch (e) {
    showErrorBox(e);
  }

  // Log first frame rendered and set timeout to hide startup log
  if (window._firstRenderTime === null) {
    window._firstRenderTime = performance.now();
    window.startupLog('First frame rendered');
  }

  // Auto-hide startup log after 3 seconds of successful rendering (if no errors occurred)
  if (window._firstRenderTime === null) {
    window._firstRenderTime = performance.now();
  } else {
    const renderElapsed = (performance.now() - window._firstRenderTime) / 1000;
    if (renderElapsed >= 3) {
      const logBox = document.querySelector('[style*="position: fixed; top: 20px; left: 50%"]');
      if (logBox) {
        logBox.style.display = 'none';
      }
    }
  }

  const elapsed = (performance.now() - startTime) / 1000;
  if (elapsed >= 3 && triangleCount === 0 && !hasShownEmptySceneError) {
    hasShownEmptySceneError = true;
    showErrorBox(new Error(`Scene drew nothing. Player: (${playerPos.x.toFixed(1)}, ${playerPos.y.toFixed(1)}, ${playerPos.z.toFixed(1)}), Camera: (${cameraPos.x.toFixed(1)}, ${cameraPos.y.toFixed(1)}, ${cameraPos.z.toFixed(1)}), Scene children: ${scene.children.length}`));
  }
};

window.addEventListener('keydown', (e) => {
  if (e.code in keys) {
    keys[e.code] = true;
    targetPath = [];
    isMoving = false;
    e.preventDefault();
  }
  if (e.key === 'F3') {
    debugPanelVisible = !debugPanelVisible;
    const panel = document.getElementById('debug-panel');
    panel.style.display = debugPanelVisible ? 'block' : 'none';
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) {
    keys[e.code] = false;
    e.preventDefault();
  }
});

function showErrorBox(error) {
  // Remove any existing error box
  const existing = document.getElementById('global-error-box');
  if (existing) existing.remove();

  const errorDiv = document.createElement('div');
  errorDiv.id = 'global-error-box';
  errorDiv.style.position = 'fixed';
  errorDiv.style.top = '50%';
  errorDiv.style.left = '50%';
  errorDiv.style.transform = 'translate(-50%, -50%)';
  errorDiv.style.backgroundColor = 'rgba(255, 0, 0, 0.9)';
  errorDiv.style.color = 'white';
  errorDiv.style.padding = '20px 40px';
  errorDiv.style.borderRadius = '10px';
  errorDiv.style.zIndex = '10000';
  errorDiv.style.fontFamily = 'Arial, sans-serif';
  errorDiv.style.boxShadow = '0 0 20px rgba(0,0,0,0.5)';
  errorDiv.style.maxWidth = '90vw';
  errorDiv.style.wordBreak = 'break-all';
  errorDiv.style.display = 'flex';
  errorDiv.style.flexDirection = 'column';
  errorDiv.style.alignItems = 'center';
  errorDiv.style.justifyContent = 'center';

  const errorMsg = error.message || String(error);
  const fileInfo = error.filename ? document.createTextNode(`File: ${error.filename}`) : null;
  const lineInfo = error.lineno ? document.createTextNode(`Line: ${error.lineno}`) : null;

  // Error title
  const title = document.createElement('strong');
  title.textContent = 'Game Error';

  // Message container with line breaks between message, file, and line number
  const msgDiv = document.createElement('div');
  msgDiv.textContent = errorMsg;
  msgDiv.appendChild(document.createElement('br'));
  if (fileInfo) msgDiv.appendChild(fileInfo);
  msgDiv.appendChild(document.createElement('br'));
  if (lineInfo) msgDiv.appendChild(lineInfo);

  // Close button
  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Close';
  closeBtn.style.marginTop = '10px';
  closeBtn.style.padding = '5px 10px';
  closeBtn.style.background = 'white';
  closeBtn.style.color = '#ff0000';
  closeBtn.style.border = 'none';
  closeBtn.style.borderRadius = '4px';
  closeBtn.style.cursor = 'pointer';
  closeBtn.style.fontFamily = 'Arial, sans-serif';

  // Append in order: title, message, button
  errorDiv.appendChild(title);
  errorDiv.appendChild(msgDiv);
  errorDiv.appendChild(closeBtn);

  document.body.appendChild(errorDiv);

  // Add close button listener
  closeBtn.addEventListener('click', () => {
    errorDiv.remove();
  });

  // Also close on ESC key
  const escHandler = (e) => {
    if (e.key === 'Escape') {
      errorDiv.remove();
      window.removeEventListener('keydown', escHandler);
    }
  };
  window.addEventListener('keydown', escHandler);
}

// Global error handlers - must be set before init could throw
window.addEventListener('error', (e) => {
  // Ignore browser extension errors
  const extPatterns = ['MetaMask', 'inpage.js', 'chrome-extension://', 'moz-extension://', 'contentscript'];
  const isExtensionError = extPatterns.some(pattern => e.message && e.message.includes(pattern));
  if (isExtensionError) return;

  // Only show error box for errors from our own files or current page
  if (e.message && e.filename) {
    const isOurCode = e.filename.includes('/static/core/');
    const isCurrentPage = e.filename.includes(location.pathname) || e.filename.includes(window.location.pathname);
    if (isOurCode || isCurrentPage) {
      showErrorBox(e);
    }
  }
});

window.addEventListener('unhandledrejection', (e) => {
  // Ignore browser extension rejections
  const extPatterns = ['MetaMask', 'inpage.js', 'chrome-extension://', 'moz-extension://', 'contentscript'];
  const isExtensionReason = e.reason && (e.reason.message && extPatterns.some(pattern => e.reason.message.includes(pattern)));
  if (isExtensionReason) return;

  if (e.reason && e.reason.message) {
    showErrorBox({ message: e.reason.message, filename: e.reason.stack?.split('\\n')[1] || 'unhandledrejection' });
  }
});

(async () => {
  try {
    await init();
  } catch (e) {
    showErrorBox(e);
  }
})();
