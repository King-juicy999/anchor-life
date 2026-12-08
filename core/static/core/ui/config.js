// Game configuration - single source of truth for 3D settings
export const GAME_CONFIG = {
  // Player model
  player: {
    modelPath: '/static/core/models/player.glb',
    scale: 1.5,
    position: { x: 0, y: 0.5, z: 0 }
  },

  // Movement
  moveSpeed: 8,

  // Camera
  camera: {
    distance: 5,
    height: 2.5,
    minZoom: 2,
    maxZoom: 10,
    resetDelay: 0.1
  },

  // Ground
  ground: {
    size: 100,
    color: 0x3a5f2b
  },

  // Buildings
  buildings: [
    { name: 'main_gate', type: 'box', x: 5.5, z: 2, width: 3, height: 4, depth: 3 },
    { name: 'admin_block', type: 'box', x: 8, z: 6, width: 5, height: 6, depth: 4 },
    { name: 'library', type: 'box', x: 1.5, z: 2, width: 4, height: 5, depth: 4 },
    { name: 'chapel', type: 'cylinder', x: 5.5, z: 10, width: 4, height: 5, depth: 4 },
    { name: 'cafeteria', type: 'box', x: 14, z: 8, width: 5, height: 4, depth: 4 },
    { name: 'male_hostel', type: 'box', x: -8, z: 4, width: 4, height: 5, depth: 4 },
    { name: 'female_hostel', type: 'box', x: -3, z: 4, width: 4, height: 5, depth: 4 },
    { name: 'faculty_science', type: 'box', x: 18, z: 2, width: 6, height: 7, depth: 5 },
    { name: 'faculty_arts', type: 'box', x: 18, z: -2, width: 6, height: 6, depth: 5 }
  ],

  // Lighting
  lighting: {
    ambient: 0x404040,
    sun: 0xffffff,
    sunIntensity: 1.5,
    sunPosition: { x: 10, y: 15, z: 10 },
    shadowMapSize: 1024
  }
};