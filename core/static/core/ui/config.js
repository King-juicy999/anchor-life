// Game configuration - single source of truth for sprite settings
export const GAME_CONFIG = {
  // Sprite sheet settings
  sprite: {
    frameWidth: 64,
    frameHeight: 64,
    // Row order: down, left, right, up
    rows: {
      down: 0,
      left: 1,
      right: 2,
      up: 3
    },
    framesPerRow: 4, // walking frames across columns
    // Animation frame rates
    walkFrameRate: 10,
    idleFrameRate: 2
  },

  // Tile settings
  tile: {
    width: 32,
    height: 32
  },

  // Campus bounds (in tiles)
  campus: {
    width: 50,
    height: 50
  },

  // Game clock
  clock: {
    startHour: 8, // 8 AM
    endHour: 22, // 10 PM
    minuteTick: 1000 // ms per game minute (fast for testing)
  },

  // Restricted zones
  rules: {
    cafeteriaRestrictionHour: 20, // 8 PM
    phoneRestrictedZones: ['lecture_hall', 'chapel']
  }
};
