// Campus configuration - shared between game, pathfinding, and campus building
export const WORLD_SCALE = 1.5;
export const CAMPUS_WIDTH = 660;
export const CAMPUS_PERIMETER = 330;

// Game configuration - single source of truth for 3D settings
export const GAME_CONFIG = {
  // Multiplayer server: your own computer while developing, Render when live
  multiplayerUrl: ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)
    ? `ws://${globalThis.location.hostname}:8000/ws/world/`
    : 'wss://anchor-life-server.onrender.com/ws/world/',

  // Player model
  player: {
    // Both use the old model until female.glb and male.glb are made
    models: { female: '/static/core/models/player.glb', male: '/static/core/models/player.glb' },
    scale: 0.85
  },

  // Movement
  moveSpeed: 10,
  sprintMultiplier: 1.8,
  jumpHeight: 1.1,
  gravity: 25,
  playerRadius: 0.3,

  // Camera
  camera: {
    sensitivity: 0.0025,
    invertY: false,
    minDistance: 3,
    maxDistance: 24,
    defaultDistance: 8,
    zoomSpeed: 0.5,
    targetOffsetY: 1.3,
    turnSpeed: 100
  },

  // Campus
  campus: {
    perimeter: CAMPUS_PERIMETER,
    cameraFar: 1260,
    size: CAMPUS_WIDTH
  },

  // Lighting
  lighting: {
    ambient: 0x404040,
    sun: 0xffffff,
    sunIntensity: 1.5,
    sunPosition: { x: 10, y: 15, z: 10 },
    shadowMapSize: 2048
  },

  // Interaction
  interaction: {
    key: 'KeyF',
    doorRadius: 2.2 * WORLD_SCALE,
    doorCone: 110,
    pickupRadius: 2.5 * WORLD_SCALE,
    cone: 110,
    cooldown: 0.35
  }
};