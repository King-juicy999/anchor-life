import { createSky } from './sky.js';
import * as THREE from 'three';
import { GAME_CONFIG, CAMPUS_WIDTH, WORLD_SCALE, characterScale } from './config.js';
import { moveWithCollision as moveStepwise } from './movement.js';
import { groundHeightAt, levelForHeight, collidersForLevel } from './walkSurfaces.js';
import { buildCampus } from '../world/campus.js';
import { BinaryHeap, isBlocked, buildGrid, pathfindingAStar, findNearestFreeCell, smoothPath, initPathfinding, invalidateGrid } from './pathfinding.js';
import { createCameraRig } from './cameraRig.js';
import { createMouseLook } from './mouseLook.js';
import { createAutoRun } from './autoRun.js';
import { createInteractionSystem } from './interactions.js';
import { createDoor, createDoorMesh, buildDoorCollider } from './doors.js';
import { createInventory, ITEM_CATALOG, pickUpItem } from './inventory.js';
import { createInteractionUI, setMessage } from './interactionUI.js';
import { createGestureController, updateGestures } from './gestures.js';
import { createPickupSequence, createDoorSequence } from './pickupSequence.js';
import { createSportsPlay, createPoser } from './sportsPlay.js';
import { createSportsHelp } from './sportsHelp.js';
import { createSeating } from './seating.js';
import { createAtm } from './atm.js';
import { createGuards } from './guards.js';
import { createFootShadow } from './footShadow.js';
import { startDemo } from './demo.js';
import { createMultiplayer } from './multiplayer.js';
import { createMenu } from './menu.js';
import { createMenuScenes } from './menuScenes.js';
import { loadCharacter } from './skin.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createBasketball } from './basketball.js';
import { createSkills } from './skills.js';
import { createEasy } from './easy.js';
import { createVault } from './vault.js';
import { powers, lift } from './admin.js';
import { createBloom } from '../world/bloom.js';
import { pickQuality, createSharpness } from './quality.js';

const smoothstep = (x) => x * x * x * (x * (x * 6 - 15) + 10);

let player = null;
let multiplayer = null;
let menuScenes = null;
let guards = null;
let mixer = null;
let footShadow = null;
let actions = {};
let characters = null;
let idleTime = 0;
let scene = null;
let campus = null;
let camera = null;
let renderer = null;
let bloom = null;
let sharpen = null;
let lastFrame = 0;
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
let currentLevel = 0;
let groundY = 0;
const FLOOR_UP_Y = 4.7 * WORLD_SCALE;
let isOnGround = true;
let isSprinting = false;

let GLTFLoader = null;
let isRealModel = false;
let startTime = null;
let targetAzimuth = 0;
let hasShownEmptySceneError = false;
let cameraRig = null;
let mouseLook = null;
const autoRun = createAutoRun(() => setMessage('Running. Turn with the arrow keys or your mouse. Tap W to stop.'));

let interactionSystem = null;
let inventory = null;
let interactionUI = null;
let gestureController = null;
let doorSystem = null;
const campusDoors = [];
let sportsPlay = null;
let basketball = null;
let skills = null;
let lastDraw = 0;
let easy = null;
let vault = null;
let poser = null;
let sportsBar = null;
let sportsHelp = null;
const seating = createSeating();
const glassDoors = {};
let doorMesh = null;
let lastLabelItemName = null;

const CAMERA_MIN_PITCH = 8 * Math.PI / 180;
const CAMERA_MAX_PITCH = 80 * Math.PI / 180;
const CAMERA_DEFAULT_PITCH = 45 * Math.PI / 180;

let pickupItemsRef = null;
let pickupSequenceInstance = null;

const handleInteraction = () => {
  if (!interactionSystem || !interactionUI) return;
  const target = interactionSystem.getCurrentTarget();
  if (!target) return;

  if (target.type === 'campus_door' || target.type === 'seat' || target.type === 'atm' || target.type === 'sign_in') {
    if (pickupSequenceInstance?.isActive()) return { type: 'already_active' };
    return interactionSystem.interact('player');
  }

  if (target.type !== 'door' && target.type !== 'pickup') return;

  if (pickupSequenceInstance?.isActive()) return { type: 'already_active' };

  if (target.type === 'pickup') {
    const events = interactionSystem.interact('player');
    const pickupRequested = events.find(e => e.type === 'item_pickup_requested');
    if (pickupRequested) {
      const item = pickupItemsRef?.find(i => i.id === pickupRequested.targetId);
      if (item) {
        pickupSequenceInstance = createPickupSequence();
        pickupSequenceInstance.start(
          item,
          player,
          gestureController,
          obstacles
        );
      }
      return pickupRequested;
    }
  }

  if (target.type === 'door') {
    if (!doorSystem || !gestureController) return { type: 'door_no_gesture' };

    const doorSpec = {
      position: target.position,
      toggle: () => {
        if (doorSystem.state === 'open' || doorSystem.state === 'opening') {
          const canCloseResult = doorSystem.canClose([player]);
          if (!canCloseResult.allowed) {
            setMessage(canCloseResult.reason);
            return;
          }
        }
        doorSystem.toggle();
        rebuildObstacles();
        if (window.invalidateGrid) window.invalidateGrid();
      }
    };

    pickupSequenceInstance = createDoorSequence();
    pickupSequenceInstance.start(
      player,
      gestureController,
      obstacles,
      doorSpec
    );

    return { type: 'door_sequence_started' };
  }
}

function updateMarker() {
  if (!interactionSystem || !scene) return;

  const nearest = interactionSystem.getCurrentTarget();
  if (!nearest || nearest.type !== 'pickup') {
    const ring = scene.getObjectByName('pickup-ring');
    const label = scene.getObjectByName('pickup-label');
    if (ring) { ring.visible = false; }
    if (label) { label.visible = false; }
    return;
  }

  const item = pickupItemsRef?.find(i => i.id === nearest.id);
  if (!item) return;

  const position = item.mesh ? item.mesh.position : { x: nearest.position.x, y: 0, z: nearest.position.z };

  let ring = scene.getObjectByName('pickup-ring');
  if (!ring) {
    const ringGeo = new THREE.RingGeometry(0.3, 0.4, 16);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffff00,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8
    });
    ring = new THREE.Mesh(ringGeo, ringMat);
    ring.name = 'pickup-ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    scene.add(ring);
  }

  let label = scene.getObjectByName('pickup-label');
  if (!label) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 256;
    canvas.height = 64;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.font = '16px Arial';
    ctx.fillStyle = 'white';
    ctx.textAlign = 'center';
    ctx.fillText('[F] ' + (nearest.itemName || 'Item'), 128, 32);
    const texture = new THREE.CanvasTexture(canvas);
    const labelMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    label = new THREE.Sprite(labelMat);
    label.name = 'pickup-label';
    label.scale.set(2.5, 0.6, 1);
    label.position.y = 1.2;
    scene.add(label);
  }

  ring.position.set(position.x, 0.1, position.z);
  ring.visible = true;

  label.position.set(position.x, 1.2, position.z);
  label.visible = true;

  const currentItemName = nearest.itemName || 'Item';
  if (currentItemName !== lastLabelItemName) {
    lastLabelItemName = currentItemName;
    const labelCtx = label.material.map.image.getContext('2d');
    labelCtx.clearRect(0, 0, 256, 64);
    labelCtx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    labelCtx.font = '16px Arial';
    labelCtx.fillStyle = 'white';
    labelCtx.textAlign = 'center';
    labelCtx.fillText('[F] ' + currentItemName, 128, 32);
    label.material.map.needsUpdate = true;
  }
}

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
    import('three/addons/loaders/GLTFLoader.js').then((gltfModule) => {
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

const rebuildObstacles = () => {
  const campusColliders = campus ? collidersForLevel(campus.colliders || [], currentLevel) : [];
  const doorCollider = doorSystem ? doorSystem.getCollider() : null;
  // A door only blocks the floor it is on
  const campusDoorColliders = collidersForLevel(campusDoors.map(d => d.state.getCollider()).filter(Boolean), currentLevel);

  obstacles = [
    ...campusColliders,
    ...campusDoorColliders,
    ...(doorCollider ? [doorCollider] : []),
    { x: 0, z: -campusHalfSize, width: CAMPUS_WIDTH, depth: 10 },
    { x: 0, z: campusHalfSize, width: CAMPUS_WIDTH, depth: 10 },
    { x: -campusHalfSize, z: 0, width: 10, depth: CAMPUS_WIDTH },
    { x: campusHalfSize, z: 0, width: 10, depth: CAMPUS_WIDTH }
  ];
};

const init = async () => {
  window.startupLog('init started');
  window.loadStep(25, 'Engine ready');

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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  // Shadows cost too much on phones
  renderer.shadowMap.enabled = !window.matchMedia('(pointer: coarse)').matches;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // The campus stands still, so its shadows are drawn only when the sun moves
  renderer.shadowMap.autoUpdate = false;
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

  let campusResult;
  try {
    // ?quality=low, medium or high in the address overrides the choice
    const quality = pickQuality(window.location.search, window.matchMedia('(pointer: coarse)').matches, localStorage.getItem('quality'));
    document.body.dataset.quality = quality;
    sharpen = createSharpness(renderer.getPixelRatio());
    campusResult = buildCampus(THREE, scene, { quality });
    campus = campusResult;
    if (quality === 'high') bloom = createBloom(THREE, renderer, scene, camera);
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

  scene.fog = new THREE.FogExp2(0x1a2a4a, 0.00067);

  // Add ?hour=21 to the address to preview any time of day
  const previewHour = new URLSearchParams(window.location.search).get('hour');
  const sky = createSky(THREE, scene);
  const updateSky = () => {
    sky.update(powers.hour ?? (previewHour === null ? undefined : Number(previewHour)));
    renderer.shadowMap.needsUpdate = true;
  };
  window.addEventListener('skychange', updateSky);
  updateSky();
  setInterval(updateSky, 30000);

  window.startupLog('Campus built');
  window.loadStep(65, 'Campus built');

  renderer.setClearColor(0x1a2a4a);

  obstacles = [
    ...campusResult.colliders,
    { x: 0, z: -campusHalfSize, width: CAMPUS_WIDTH, depth: 10 },
    { x: 0, z: campusHalfSize, width: CAMPUS_WIDTH, depth: 10 },
    { x: -campusHalfSize, z: 0, width: 10, depth: CAMPUS_WIDTH },
    { x: campusHalfSize, z: 0, width: 10, depth: CAMPUS_WIDTH }
  ];

  inventory = createInventory();
  interactionSystem = createInteractionSystem(GAME_CONFIG.interaction);
  interactionUI = createInteractionUI(THREE, GAME_CONFIG);
  gestureController = createGestureController();

  // The same three actions as buttons, for phones
  const emoteBar = document.createElement('div');
  emoteBar.id = 'emotes';
  emoteBar.style.cssText = 'position:fixed;right:12px;bottom:12px;display:flex;gap:8px';
  for (const [code, [name, seconds]] of Object.entries(EMOTES)) {
    const button = document.createElement('button');
    button.textContent = `${name} (${code.slice(3)})`;
    button.style.cssText = 'padding:10px 14px;border:0;border-radius:8px;background:#fdfaf0;font-weight:bold';
    button.onclick = () => { playEmote(name, seconds); button.blur(); };
    emoteBar.append(button);
  }
  document.body.append(emoteBar);

  window.onInteract = handleInteraction;

  inventory.onChange((items) => {
    interactionUI.setInventory(items);
  });

  interactionUI.setInventory(inventory.list());

  interactionSystem.on('targetChange', (data) => {
    const prompt = data.target ? data.target.getPrompt() : null;
    interactionUI.setPrompt(prompt);
  });

  const playerModel = await loadPlayerModel();
  window.startupLog(`Player model loaded: ${isRealModel ? 'GLB' : 'Capsule'}`);
  player = playerModel.model;
  mixer = playerModel.mixer;
  footShadow = createFootShadow(THREE, scene);
  actions = playerModel.actions;

  const jumpVelocity = Math.sqrt(2 * GAME_CONFIG.jumpHeight * GAME_CONFIG.gravity);

  if (player) {
    player.scale.setScalar(characterScale(loadCharacter()));
    player.position.copy(campusResult.spawnPoint);
    player.position.y = 0;
    player.rotation.set(0, 0, 0);
  }

  scene.add(player);
  guards = createGuards(THREE, scene, setMessage, characters, { colliders: collidersForLevel(campus.colliders, 0), doors: campus.doors });
  window.startupLog('Player added to scene');

  // Balls, scoring and playing poses for the court and the pitch
  sportsPlay = createSportsPlay(THREE, scene, { notify: setMessage });
  poser = createPoser(THREE, player);
  // Made first, so its keys are read before the menus and the chat
  easy = createEasy(sportsPlay, player);
  basketball = createBasketball(sportsPlay, player, setMessage, easy);
  skills = createSkills(sportsPlay, easy);
  sportsHelp = createSportsHelp();
  sportsBar = document.createElement('div');
  sportsBar.id = 'sports-bar';
  sportsBar.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.7);color:#fff;padding:8px 18px;border-radius:20px;font:14px Arial,sans-serif;white-space:pre;z-index:100;display:none';
  document.body.appendChild(sportsBar);
  window.loadStep(85, 'Character ready');

  // A glass double door: each leaf opens on its own (F) or both together (G)
  const registerGlassDoor = (handle, alongX, thickness) => {
    const half = handle.width / 2;
    const leaves = [-1, 1].map(side => {
      const along = side * handle.width / 4;
      const x = handle.x + Math.cos(handle.angle) * along;
      const z = handle.z - Math.sin(handle.angle) * along;
      const state = createDoor({ id: `${handle.id}_${side}`, position: { x, z }, width: half, height: handle.height, depth: thickness });
      const base = state.getCollider;
      state.getCollider = () => (base() ? {
        x, z, width: alongX ? half : thickness, depth: alongX ? thickness : half, height: handle.height, level: handle.level
      } : null);
      const entry = { state, handle, leaf: side, swingWay: 1 };
      campusDoors.push(entry);
      return { state, x, z, entry };
    });
    const isShut = l => l.state.state === 'closed' || l.state.state === 'closing';
    const distance = l => Math.hypot(player.position.x - l.x, player.position.z - l.z);
    const nearest = () => (distance(leaves[0]) <= distance(leaves[1]) ? leaves[0] : leaves[1]);
    // A leaf swings away from whoever opens it: in from outside, out from inside
    const openAway = l => {
      if (l.state.state === 'closed') {
        const outside = (player.position.x - handle.x) * handle.nx + (player.position.z - handle.z) * handle.nz > 0;
        l.entry.swingWay = outside ? 1 : -1;
      }
      l.state.open();
    };
    glassDoors[handle.id] = () => {
      const open = leaves.some(isShut);
      leaves.forEach(l => (open ? openAway(l) : l.state.close()));
    };
    interactionSystem.registerInteractable(handle.id, {
      type: 'campus_door',
      position: { x: handle.x, z: handle.z },
      interactionRadius: half + 2.5,
      cone: 170,
      // An upstairs door cannot be reached from the floor below it
      available: () => handle.level === undefined || handle.level === currentLevel,
      getPrompt: () => `Press F to ${isShut(nearest()) ? 'open' : 'close'} this side, G for both`,
      canInteract: () => ({ ok: true, reason: null }),
      onInteract: (actor) => {
        const leaf = nearest();
        if (isShut(leaf)) openAway(leaf); else leaf.state.close();
        playEmote('OpenDoor', 2);
        return { type: 'door_toggle', actorId: actor.id, targetId: handle.id, data: { state: leaf.state.state }, time: Date.now() };
      }
    });
  };

  // Space jumps over any of them, and over the plain benches by the gate
  vault = createVault([...(campusResult.seats || []), ...(campusResult.vaults || [])], spot => !isBlocked(spot, obstacles));

  // Benches: walk up to one and press F to sit
  (campusResult.seats || []).forEach((seat, i) => {
    interactionSystem.registerInteractable(`seat_${i}`, {
      type: 'seat',
      position: { x: seat.x, z: seat.z },
      interactionRadius: 1.8,
      cone: 360,
      available: () => !seating.sitting && Math.abs(player.position.y - seat.y) < 1,
      getPrompt: () => 'Press F to sit',
      onInteract: (actor) => {
        seating.sit(seat, player);
        return { type: 'sit', actorId: actor.id, targetId: `seat_${i}`, data: {}, time: Date.now() };
      }
    });
  });

  // Cash machines: walk up to one and press F
  const atm = createAtm();
  (campusResult.atms || []).forEach(({ id, bank, x, z }) => {
    interactionSystem.registerInteractable(id, {
      type: 'atm',
      position: { x, z },
      interactionRadius: 1.8,
      cone: 180,
      getPrompt: () => `Press F to use the ${bank === 'fcmb' ? 'FCMB' : 'Zenith'} ATM`,
      onInteract: (actor) => {
        atm.open(bank);
        return { type: 'atm', actorId: actor.id, targetId: id, data: {}, time: Date.now() };
      }
    });
  });

  // The security post window: every entry goes in the book
  interactionSystem.registerInteractable('sign_in', {
    type: 'sign_in',
    position: { x: 40 * WORLD_SCALE, z: 177.7 * WORLD_SCALE },
    interactionRadius: 2,
    cone: 180,
    getPrompt: () => 'Press F to sign in',
    onInteract: (actor) => {
      const name = localStorage.getItem('name') || 'Student';
      const time = new Date().toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' });
      setMessage(`Security: thank you ${name}, you are signed in at ${time}`);
      return { type: 'sign_in', actorId: actor.id, targetId: 'sign_in', data: {}, time: Date.now() };
    }
  });

  // Doors on campus buildings (the Law Faculty entrance)
  const DOOR_THICKNESS = 0.8 * WORLD_SCALE;
  for (const handle of campusResult.doors || []) {
    const state = createDoor({
      id: handle.id,
      position: { x: handle.x, z: handle.z },
      width: handle.width,
      height: handle.height,
      depth: DOOR_THICKNESS
    });
    const baseCollider = state.getCollider;
    const alongX = Math.abs(handle.nx) < Math.abs(handle.nz);
    state.getCollider = () => (baseCollider() ? {
      x: handle.x,
      z: handle.z,
      width: alongX ? handle.width : DOOR_THICKNESS,
      depth: alongX ? DOOR_THICKNESS : handle.width,
      height: handle.height
    } : null);
    if (handle.glass) {
      registerGlassDoor(handle, alongX, DOOR_THICKNESS);
      continue;
    }
    campusDoors.push({ state, handle });

    interactionSystem.registerInteractable(handle.id, {
      type: 'campus_door',
      position: { x: handle.x, z: handle.z },
      interactionRadius: handle.width / 2 + 2.5,
      cone: 170,
      getPrompt: () => `Press F to ${state.state === 'closed' || state.state === 'closing' ? 'open' : 'close'} the ${handle.name || 'door'}`,
      canInteract: () => ({ ok: true, reason: null }),
      onInteract: (actor) => {
        state.toggle();
        playEmote('OpenDoor', 2);
        return {
          type: 'door_toggle',
          actorId: actor.id,
          targetId: handle.id,
          action: state.state === 'closed' || state.state === 'closing' ? 'open' : 'close',
          data: { state: state.state },
          time: Date.now()
        };
      }
    });
  }

  rebuildObstacles();

  // Used by browser tests: add ?debug to the address
  if (new URLSearchParams(window.location.search).has('debug')) {
    window.__debug = { get guards() { return guards; }, get sportsPlay() { return sportsPlay; }, get player() { return player; }, get obstacles() { return obstacles; }, campusDoors, interactionSystem, moveWithCollision };
  }

  if (hudName && hudMoney && playerData) {
    hudName.textContent = playerData.name || 'Player';
    hudMoney.textContent = '₦' + (playerData.money || 0);
  }

  setupInput(renderer.domElement);
  startDemo();

  window._firstRenderTime = null;

  renderer.compile(scene, camera);

  menuScenes = createMenuScenes(THREE, scene, camera, characters, campus.seats);
  createMenu({ player, characters, onStart: () => { multiplayer = createMultiplayer(THREE, scene, player, characters, GAME_CONFIG.multiplayerUrl); }, open: skills.open });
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
          const offlineIndicator = document.getElementById('offline-indicator');
          if (offlineIndicator) offlineIndicator.style.display = 'none';
          return data;
        }
      }
    }
  } catch (e) {
    console.warn('Could not load player data');
  }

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
  const standIn = { scene: null, animations: [] };
  try {
    const loader = new GLTFLoader();
    const { female, male } = GAME_CONFIG.player.models;
    // A file both students share is downloaded once
    const first = loader.loadAsync(female);
    characters = { female: await first, male: await (male === female ? first : loader.loadAsync(male)) };
    isRealModel = true;
  } catch (e) {
    console.warn('Player model not found, using capsule placeholder');
    standIn.scene = createCapsule();
    characters = { female: standIn, male: standIn };
    isRealModel = false;
  }

  const { scene: source, animations } = characters[loadCharacter()];
  const model = clone(source);
  // Your own materials, so painting and camera fading never touch other students
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.material = child.material.clone();
    // Moving things cast no shadow, or it would stay behind on the ground
    child.castShadow = false;
    child.receiveShadow = true;
    // Keeps clothes and faces clear when seen from further off
    if (child.material.map) child.material.map.anisotropy = 8;
  });

  const mixer = new THREE.AnimationMixer(model);
  const actions = Object.fromEntries(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  actions.Idle?.play();
  return { model, mixer, actions };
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

const TOUCH_BOOST = 1.6;

const setupInput = (canvas) => {
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    return false;
  });

  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  let isTouchDragging = false;
  let touchStartX = 0;
  let touchStartY = 0;
  let initialPinchDistance = 0;
  let initialCameraDistance = 0;

  mouseLook = createMouseLook(canvas, cameraRig);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (cameraRig) {
      const zoomFactor = e.deltaY * 0.005;
      cameraRig.zoom(zoomFactor);
    }
  }, { passive: false });

  canvas.addEventListener('touchstart', (e) => {
    if (e.targetTouches.length === 1) {
      isTouchDragging = true;
      touchStartX = e.targetTouches[0].clientX;
      touchStartY = e.targetTouches[0].clientY;
    } else if (e.targetTouches.length === 2) {
      isTouchDragging = false;
      const dx = e.targetTouches[0].clientX - e.targetTouches[1].clientX;
      const dy = e.targetTouches[0].clientY - e.targetTouches[1].clientY;
      initialPinchDistance = Math.hypot(dx, dy);
      initialCameraDistance = cameraRig ? cameraRig.currentDistance : GAME_CONFIG.camera.defaultDistance;
    }
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (e.targetTouches.length === 1 && isTouchDragging && cameraRig) {
      const touchX = e.targetTouches[0].clientX;
      const touchY = e.targetTouches[0].clientY;
      const dx = touchX - touchStartX;
      const dy = touchY - touchStartY;
      touchStartX = touchX;
      touchStartY = touchY;

      // A finger travels far less than a mouse, so it turns a little faster
      cameraRig.rotate(dx * TOUCH_BOOST, dy * TOUCH_BOOST);
    } else if (e.targetTouches.length === 2 && initialPinchDistance > 0 && cameraRig) {
      const dx = e.targetTouches[0].clientX - e.targetTouches[1].clientX;
      const dy = e.targetTouches[0].clientY - e.targetTouches[1].clientY;
      const currentPinchDistance = Math.hypot(dx, dy);
      const pinchDelta = initialPinchDistance - currentPinchDistance;
      cameraRig.zoom(pinchDelta * 0.01);
      initialPinchDistance = currentPinchDistance;
    }
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    if (e.targetTouches.length < 2) {
      initialPinchDistance = 0;
    }
    if (e.targetTouches.length === 0) {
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
    if (!e.repeat && document.body.classList.contains('playing')) autoRun.press(e.code);
    if (e.code === 'Space') {
      // Over the bench ahead if there is one, otherwise an ordinary jump
      const free = !guards?.holding && isOnGround && !e.repeat && !seating.sitting && !powers.flying && !sportsPlay?.busy &&
        !Object.values(sportsPlay?.balls || {}).some(ball => ball.held);
      if (free && vault?.start(player)) isOnGround = false;
      if (isOnGround && !vault?.active && !guards?.holding) {
        verticalVelocity = Math.sqrt(2 * GAME_CONFIG.jumpHeight * GAME_CONFIG.gravity);
        isOnGround = false;
      }
    }
    if (EMOTES[e.code] && !e.repeat && !interactionUI?.isTyping()) playEmote(...EMOTES[e.code]);
    const light = e.code === 'KeyF' && !e.repeat && !interactionUI?.isTyping() && nearSwitch();
    if (light) {
      setMessage(light.toggle() ? 'Lights on' : 'Lights off');
      return;
    }
    if (e.code === 'KeyF') {
      if (!e.repeat) {
        autoRun.stop();
        keys.KeyF = true;
      }
    }
    if (e.code === 'KeyG' && !e.repeat && !interactionUI?.isTyping()) {
      const target = interactionSystem.getCurrentTarget();
      if (target) glassDoors[target.id]?.();
    }
    if ((e.code === 'KeyR' || e.code === 'KeyT') && !e.repeat && !interactionUI?.isTyping()) {
      if (sportsPlay && player) sportsPlay.press(e.code === 'KeyR' ? 'shoot' : 'pass', player);
    }
    if (/^Digit[1-6]$/.test(e.code) && !e.repeat && !interactionUI?.isTyping()) {
      if (sportsPlay && player) sportsPlay.skill(Number(e.code.slice(5)), player);
    }
    if (e.code === 'KeyH' && !e.repeat && !interactionUI?.isTyping()) sportsHelp?.toggle();
    if (e.code === 'KeyI') {
      if (!e.repeat && interactionUI && !interactionUI.isTyping()) {
        const visible = interactionUI.toggleInventory();
        setMessage(visible ? 'Inventory opened' : 'Inventory closed');
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if ((e.code === 'KeyR' || e.code === 'KeyT') && sportsPlay && player) {
      sportsPlay.release(e.code === 'KeyR' ? 'shoot' : 'pass', player);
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
    if (e.code === 'KeyI') {
      keys.KeyI = false;
    }
  });

  window.addEventListener('blur', () => {
    autoRun.stop();
    sportsPlay?.cancel();
  });
};

const keys = {
  KeyW: false, KeyA: false, KeyS: false, KeyD: false,
  ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false,
  KeyQ: false, KeyE: false, KeyF: false, KeyI: false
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

  if (keys.KeyW || keys.ArrowUp || autoRun.running) dir.add(forward);
  if (keys.KeyS || keys.ArrowDown) dir.sub(forward);
  // While running, A and D steer instead of stepping sideways
  if (keys.KeyA && !autoRun.running) dir.sub(right);
  if (keys.KeyD && !autoRun.running) dir.add(right);

  if (dir.length() > 0) dir.normalize();

  return dir;
};

const playAnimation = (name) => {
  if (!mixer || !actions[name]) return;

  if (currentAction === name) return;

  if (currentAction && actions[currentAction]) {
    actions[currentAction].fadeOut(0.2);
  }

  actions[name].reset().fadeIn(0.2).play();
  currentAction = name;
};

// A model with a run clip uses it, the old one walks faster
// The walkway light switch within reach, if any
const nearSwitch = () => player.position.y < 1 && campus.switches.find(s => Math.hypot(s.x - player.position.x, s.z - player.position.z) < 2);
let atSwitch = null;

// Guards open the doors in their way and shut them behind them
const guardDoors = () => {
  if (!guards) return;
  const bodies = guards.bodies();
  let moved = false;
  for (const entry of campusDoors) {
    const { state, handle } = entry;
    if (handle.level) continue;
    const near = bodies.find(body => Math.hypot(body.x - handle.x, body.z - handle.z) < (entry.byGuard ? 5 : 3.5));
    if (near && state.state === 'closed') {
      entry.swingWay = (near.x - handle.x) * (handle.nx || 0) + (near.z - handle.z) * (handle.nz || 0) > 0 ? 1 : -1;
      entry.byGuard = moved = true;
      state.open();
    } else if (!near && entry.byGuard && state.state === 'open') {
      entry.byGuard = false;
      moved = true;
      state.close();
    }
  }
  if (!moved) return;
  rebuildObstacles();
  invalidateGrid();
};

// A door used here is told to everyone else, and theirs are applied here
const shareDoors = () => {
  campusDoors.forEach((entry, door) => {
    const open = entry.state.state === 'open' || entry.state.state === 'opening';
    if (open === Boolean(entry.open)) return;
    entry.open = open;
    window.dispatchEvent(new CustomEvent('netsend', { detail: { type: 'door', door, open, way: entry.swingWay ?? 1 } }));
  });
};

window.addEventListener('door', ({ detail }) => {
  const entry = campusDoors[detail.door];
  if (!entry) return;
  entry.open = detail.open;
  if (detail.open) entry.swingWay = detail.way;
  if (detail.open) entry.state.open();
  else entry.state.close();
  rebuildObstacles();
  invalidateGrid();
});

const playMove = () => {
  idleTime = 0;
  emote = null;
  if (isSprinting && actions.Run) return playAnimation('Run');
  playAnimation('Walk');
  if (actions.Walk) actions.Walk.timeScale = isSprinting ? 1.5 : 1;
};

// A wave, a clap or a hand on the door, seen by other players too
let emote = null;
const EMOTES = { KeyZ: ['Wave', 3], KeyX: ['Talk', 4], KeyV: ['Clap', 3] };
const playEmote = (name, seconds) => {
  emote = { name, left: seconds };
};

const AIRBORNE = { weight: 1, hop: 0, bones: {
  LeftHip: [-0.8, 0], LeftKnee: [1.3, 0], RightHip: [-0.3, 0], RightKnee: [0.8, 0],
  LeftShoulder: [-0.7, 0], RightShoulder: [-0.7, 0], Spine: [0.15, 0]
} };

// Every few seconds of standing still, students check their look once
const playIdle = (delta) => {
  if (emote && (emote.left -= delta) > 0) return playAnimation(emote.name);
  emote = null;
  idleTime += delta;
  const check = actions.Check?.getClip().duration;
  playAnimation(check && idleTime % (6 + check) > 6 ? 'Check' : 'Idle');
};

const moveWithCollision = (position, dx, dz) => moveStepwise(THREE, position, dx, dz, obstacles, isBlocked);

const animate = () => {
  requestAnimationFrame(animate);

  if (!startTime) startTime = performance.now();

  // Walking or jumping gets a seated player up first
  if (seating.sitting && (getMoveDirection().length() > 0 || keys.Space)) seating.stand(player);
  const playerBlocked = pickupSequenceInstance ? pickupSequenceInstance.isBlocked() : seating.sitting || !!sportsPlay?.busy || !!guards?.holding;
  // Running ends when you have to stop: a seat, a shot, the chat or the menu
  if (autoRun.running) {
    if (playerBlocked || interactionUI?.isTyping() || !document.body.classList.contains('playing')) autoRun.stop();
    else mouseLook.keepAwake();
  }
  isSprinting = autoRun.running;
  // A long frame (slow computer, switching tabs) must never throw the player through a wall
  const delta = Math.min(clock.getDelta(), 0.05);

  // Stairs and floors: stand on the highest surface the player can step up to
  if (powers.flying) {
    player.position.y = Math.max(0, player.position.y + lift() * 14 * delta);
    groundY = player.position.y;
    verticalVelocity = 0;
    isOnGround = false;
  } else {
    verticalVelocity -= GAME_CONFIG.gravity * delta;
    player.position.y += verticalVelocity * delta;
    groundY = groundHeightAt(campus ? campus.walkSurfaces : [], player.position.x, player.position.z, player.position.y, 0.6 * WORLD_SCALE);
    if (player.position.y <= groundY || (verticalVelocity <= 0 && player.position.y - groundY < 0.5 * WORLD_SCALE)) {
      player.position.y = groundY;
      verticalVelocity = 0;
      isOnGround = true;
    } else {
      isOnGround = false;
    }
  }
  // A jump must not count as going to another floor, so the floor only changes while standing
  const level = isOnGround ? levelForHeight(currentLevel, player.position.y, FLOOR_UP_Y) : currentLevel;
  if (level !== currentLevel) {
    currentLevel = level;
    rebuildObstacles();
    invalidateGrid();
  }

  if (pickupSequenceInstance) {
    targetPath = [];
    const finished = pickupSequenceInstance.update(
      delta,
      inventory,
      interactionSystem,
      scene,
      interactionUI,
      setMessage,
      campusHalfSize
    );
    if (finished) {
      const isFailed = pickupSequenceInstance.getStage() === 'failed';
      const cancelReason = pickupSequenceInstance.getCancelReason();
      if (isFailed && cancelReason) {
        setMessage(cancelReason);
      }
      pickupSequenceInstance = null;
    }
  }

  const sequenceActive = pickupSequenceInstance?.isActive();

  if (sequenceActive) {
    isMoving = false;
    const stage = pickupSequenceInstance.getStage();
    if (stage === 'approach') {
      playAnimation('Walk');
      if (mixer && actions['Walk']) {
        actions['Walk'].timeScale = 0.6;
      }
    } else if (stage === 'gesture') {
      playAnimation('Idle');
    }
  } else {
    const dir = getMoveDirection();
    if (dir.length() > 0 && !playerBlocked) {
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
      // A flying admin passes over and through everything, at double speed
      const moved = powers.flying
        ? !!player.position.addScaledVector(dir, moveSpeed * 2 * delta)
        : moveWithCollision(player.position, dir.x * moveSpeed * delta, dir.z * moveSpeed * delta);

      if (moved) {
        playMove();
      } else {
        playIdle(delta);
      }
    } else if (!playerBlocked) {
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
          const moved = moveWithCollision(player.position, moveDir.x * moveDelta, moveDir.z * moveDelta);
          if (!moved) {
            targetPath = [];
            isMoving = false;
          }
          playMove();
        }
      } else {
        playIdle(delta);
      }
    }
  }

  // Shooting and passing are done standing still
  if (sportsPlay?.busy || seating.sitting) {
    targetPath = [];
    playAnimation(seating.sitting && actions.Sit ? 'Sit' : 'Idle');
  }

  if (vault?.update(delta, player)) verticalVelocity = 0;
  const vaulting = vault?.pose();
  // Others see the vault the same way they see basketball moves
  const shared = vaulting
    ? { w: vaulting.weight, h: 0, b: vaulting.bones, hands: [['R', vaulting.at]], ball: null }
    : sportsPlay?.shared();

  guards?.update(player.position, player);
  guardDoors();
  const light = nearSwitch() || null;
  if (light && light !== atSwitch) setMessage('Press F for the light');
  atSwitch = light;
  if (guards?.holding) {
    targetPath = [];
    playAnimation(guards.holding);
  }
  multiplayer?.update(delta, player, currentAction, shared);
  poser?.restore();
  if (mixer) mixer.update(delta);
  footShadow.position.set(player.position.x, groundY + 0.03, player.position.z);
  footShadow.visible = !powers.flying;

  if (sportsPlay) {
    const steer = getMoveDirection();
    const steering = steer.length() > 0 || targetPath.length > 0;
    sportsPlay.update(delta, player, {
      moving: steering && !sportsPlay.busy,
      sprinting: isSprinting,
      steer: steer.length() > 0 ? steer : null
    });
    seating.update(delta);
    basketball.update(delta);
    skills.update();
    easy.update();
    // Auto shooting swings the camera round behind the player, facing the hoop
    const hoop = sportsPlay.aim();
    if (hoop) {
      const behind = Math.atan2(player.position.z - hoop.z, player.position.x - hoop.x);
      const gap = Math.atan2(Math.sin(behind - cameraRig.yaw), Math.cos(behind - cameraRig.yaw));
      cameraRig.turn(gap * Math.min(1, 7 * delta));
    }
    const overBench = vaulting && { ...vaulting, hands: [['R', new THREE.Vector3(...vaulting.at)]] };
    poser.apply(overBench || (!isOnGround && !powers.flying && AIRBORNE) || (!actions.Sit && seating.pose()) || sportsPlay.pose());
    const status = sportsPlay.status();
    sportsBar.style.display = status ? 'block' : 'none';
    sportsBar.textContent = status;
  }

  const playerPos = player.position;
  const cameraPos = camera.position;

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

  const turnLeft = keys.KeyQ || keys.ArrowLeft || (autoRun.running && keys.KeyA);
  const turnRight = keys.KeyE || keys.ArrowRight || (autoRun.running && keys.KeyD);
  if (turnLeft !== turnRight && cameraRig) {
    cameraRig.turn((turnRight ? 1 : -1) * GAME_CONFIG.camera.turnSpeed * Math.PI / 180 * delta);
    // With Easy controls the player turns too, so a pass goes where the screen looks
    if (easy?.on && !sportsPlay.busy && !seating.sitting) player.rotation.y = Math.atan2(-Math.cos(cameraRig.yaw), -Math.sin(cameraRig.yaw));
  }

  if (cameraRig) {
    cameraRig.applyToCamera(camera, delta, playerPos, obstacles);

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

  if (gestureController) {
    updateGestures(gestureController, delta);
  }

  if (interactionSystem) {
    interactionSystem.update(player.position, player.rotation.y, delta);

    interactionUI.update();
    const target = interactionSystem.getCurrentTarget();
    interactionUI.setPrompt(target ? target.getPrompt() : null);

    updateMarker();

    if (keys.KeyF && interactionUI && !interactionUI.isTyping() && !pickupSequenceInstance?.isActive()) {
      if (!seating.stand(player)) handleInteraction();
      keys.KeyF = false;
    }

    if (doorSystem) {
      const prevState = doorSystem.state;
      doorSystem.update(delta);
      if (doorMesh && doorMesh.hingePivot) {
        doorMesh.hingePivot.rotation.y = -doorSystem.doorAngle;
      }
      if (prevState !== doorSystem.state) {
        rebuildObstacles();
        invalidateGrid();
      }
    }

    for (const { state, handle, leaf, swingWay = 1 } of campusDoors) {
      const prevState = state.state;
      state.update(delta);
      const swing = state.doorAngle * handle.s * swingWay;
      if (leaf !== 1) handle.leftPivot.rotation.y = swing;
      if (leaf !== -1) handle.rightPivot.rotation.y = -swing;
      if (prevState !== state.state) {
        rebuildObstacles();
        invalidateGrid();
      }
    }
    shareDoors();

    // Indoors, tell the camera where the ceiling is so it stays below it and you see the rooms
    if (player && campus && cameraRig) {
      let ceiling = null;
      for (const zone of campus.indoorZones || []) {
        if (zone.level !== currentLevel) continue;
        const b = zone.bounds;
        if (player.position.x > b.minX && player.position.x < b.maxX &&
            player.position.z > b.minZ && player.position.z < b.maxZ) {
          ceiling = zone.ceilingY;
          break;
        }
      }
      cameraRig.ceilingHeight = ceiling;
      campus.moveLights?.(player.position.z);
      campus.reflect?.(player.position);
      cameraRig.floorHeight = groundY;
    }
  }

  const gap = menuScenes.update(performance.now());

  // Behind the menu the campus is drawn a few times a second, so buttons answer at once
  const now = performance.now();
  const playing = document.body.classList.contains('playing');
  const due = playing || now - lastDraw > (gap > 0 ? gap : 1000);
  const ratio = playing && lastFrame ? sharpen((now - lastFrame) / 1000) : null;
  lastFrame = playing ? now : 0;
  if (ratio) renderer.setPixelRatio(ratio);
  try {
    if (scene.background && due) {
      lastDraw = now;
      if (bloom) bloom.render();
      else renderer.render(scene, camera);
    }
  } catch (e) {
    showErrorBox(e);
  }

  if (window._firstRenderTime === null) {
    window._firstRenderTime = performance.now();
    window.gameReady = true;
    window.loadStep(100, 'Ready');
    const screen = document.getElementById('loading');
    screen.classList.add('done');
    setTimeout(() => screen.remove(), 500);
  }

  const elapsed = (performance.now() - window._firstRenderTime) / 1000;
  if (elapsed >= 3 && renderer.info.render.triangles === 0 && !hasShownEmptySceneError) {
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
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) {
    keys[e.code] = false;
    e.preventDefault();
  }
});

function showErrorBox(error) {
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

  const title = document.createElement('strong');
  title.textContent = 'Game Error';

  const msgDiv = document.createElement('div');
  msgDiv.textContent = errorMsg;
  msgDiv.appendChild(document.createElement('br'));
  if (fileInfo) msgDiv.appendChild(fileInfo);
  msgDiv.appendChild(document.createElement('br'));
  if (lineInfo) msgDiv.appendChild(lineInfo);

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

  errorDiv.appendChild(title);
  errorDiv.appendChild(msgDiv);
  errorDiv.appendChild(closeBtn);

  document.body.appendChild(errorDiv);

  closeBtn.addEventListener('click', () => {
    errorDiv.remove();
  });

  const escHandler = (e) => {
    if (e.key === 'Escape') {
      errorDiv.remove();
      window.removeEventListener('keydown', escHandler);
    }
  };
  window.addEventListener('keydown', escHandler);
}

window.addEventListener('error', (e) => {
  const extPatterns = ['MetaMask', 'inpage.js', 'chrome-extension://', 'moz-extension://', 'contentscript'];
  const isExtensionError = extPatterns.some(pattern => e.message && e.message.includes(pattern));
  if (isExtensionError) return;

  if (e.message && e.filename) {
    const isOurCode = e.filename.includes('/static/core/');
    const isCurrentPage = e.filename.includes(location.pathname) || e.filename.includes(window.location.pathname);
    if (isOurCode || isCurrentPage) {
      showErrorBox(e);
    }
  }
});

window.addEventListener('unhandledrejection', (e) => {
  const extPatterns = ['MetaMask', 'inpage.js', 'chrome-extension://', 'moz-extension://', 'contentscript'];
  const isExtensionReason = e.reason && (e.reason.message && extPatterns.some(pattern => e.reason.message.includes(pattern)));
  if (isExtensionReason) return;

  if (e.reason && e.reason.message) {
    showErrorBox({ message: e.reason.message, filename: e.reason.stack?.split('\\n')[1] || 'unhandledrejection' });
  }
});

(function() {
  try {
    init();
  } catch (e) {
    showErrorBox(e);
  }
})();