import { GAME_CONFIG } from './config.js';

/**
 * Main Game Scene - Campus exploration with rules system
 */
export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });

    // Player state
    this.player = null;
    this.cursors = null;
    this.wasd = null;

    // Movement
    this.moveSpeed = 120;
    this.isMoving = false;
    this.currentDirection = 'down';

    // Camera
    this.camFollow = true;

    // Minimap
    this.minimapCanvas = null;
    this.minimapCtx = null;

    // Game clock
    this.gameTime = { hour: 8, minute: 0 };
    this.clockTimer = null;

    // Rule system
    this.inCafeteria = false;
    this.inLectureHall = false;
    this.inChapel = false;
    this.phoneUsedInRestricted = false;

    // NPCs
    this.npcs = [];

    // Joystick (mobile)
    this.joystickActive = false;
    this.joystickVector = { x: 0, y: 0 };

    // Player data from server
    this.playerData = null;

    // Save state
    this.saveTimer = null;
    this.dirty = false;
  }

  preload() {
    // Load tilemap
    this.load.tilemapTiledJSON('campus-map', '/static/core/tilemaps/campus.json');

    // Create colored textures for placeholders programmatically in Phaser
    // This avoids having to load external PNGs for the prototype
  }

  createPlaceholderTextures() {
    // Tileset
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const idx = r * 8 + c;
        const x = c * 32;
        const y = r * 32;
        if (idx === 0) graphics.fillStyle(0x2d5a27); // Grass
        else if (idx < 8) graphics.fillStyle(0xc9a84c); // Path
        else if (idx < 16) graphics.fillStyle(0xb89660); // Floor
        else if (idx < 24) graphics.fillStyle(0x8b7355); // Wall
        else if (idx < 32) graphics.fillStyle(0x5d4037); // Door
        else if (idx < 40) graphics.fillStyle(0x1b5e20); // Tree
        else graphics.fillStyle(0x78909c); // Decor
        graphics.fillRect(x, y, 32, 32);
        graphics.lineStyle(1, 0x1e3a5f);
        graphics.strokeRect(x, y, 32, 32);
      }
    }
    graphics.generateTexture('campus-tiles', 256, 256);
    graphics.destroy();

    // Player/NPC
    const pGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = c * 64;
        const y = r * 64;
        pGraphics.fillStyle(0x3d7ab8);
        pGraphics.fillRect(x + 16, y + 8, 32, 48);
        pGraphics.fillStyle(0xffffff);
        if (r === 0) pGraphics.fillRect(x + 22, y + 16, 6, 6); // Down
        if (r === 1) pGraphics.fillRect(x + 18, y + 16, 6, 6); // Left
        if (r === 2) pGraphics.fillRect(x + 38, y + 16, 6, 6); // Right
        if (r === 3) pGraphics.fillRect(x + 28, y + 12, 8, 4); // Up
      }
    }
    pGraphics.generateTexture('player-sheet', 256, 256);
    pGraphics.destroy();

    this.textures.addSpriteSheet('player', this.textures.get('player-sheet').getSourceImage(), {
      frameWidth: 64,
      frameHeight: 64
    });
    this.textures.addSpriteSheet('npc', this.textures.get('player-sheet').getSourceImage(), {
      frameWidth: 64,
      frameHeight: 64
    });
  }

  create() {
    // Generate textures
    this.createPlaceholderTextures();

    // Create map
    this.createMap();

    // Create player
    this.createPlayer();

    // Create NPCs
    this.createNPCs();

    // Set up camera
    this.setupCamera();

    // Set up input
    this.setupInput();

    // Set up joystick (mobile)
    this.setupJoystick();

    // Set up minimap
    this.setupMinimap();

    // Set up game clock
    this.setupClock();

    // Set up UI buttons
    this.setupUI();

    // Load player data if available
    this.loadPlayerData();

    // Auto-save timer
    this.saveTimer = this.time.addEvent({
      delay: 30000,
      callback: this.saveGame,
      callbackScope: this,
      loop: true
    });

    // Show character creation if new player
    if (!this.playerData) {
      this.showCharacterCreation();
    }
  }

  createMap() {
    this.map = this.make.tilemap({ key: 'campus-map' });

    // Add tileset
    const tileset = this.map.addTilesetImage('campus_tiles', 'campus-tiles');

    // Create layers
    this.groundLayer = this.map.createLayer('ground', tileset, 0, 0);
    this.buildingsLayer = this.map.createLayer('buildings', tileset, 0, 0);
    this.collisionLayer = this.map.createLayer('collision', tileset, 0, 0);

    // Set collision on collision layer
    this.collisionLayer.setCollisionByExclusion([-1]);

    // Set world bounds
    this.physics.world.bounds.width = this.map.widthInPixels;
    this.physics.world.bounds.height = this.map.heightInPixels;

    // Get object layer for zone detection
    this.objectsLayer = this.map.getObjectLayer('objects');
    this.buildingObjects = this.objectsLayer.objects;
  }

  createPlayer() {
    const startX = this.playerData?.position_x || this.map.widthInPixels / 2;
    const startY = this.playerData?.position_y || this.map.heightInPixels / 2;

    this.player = this.physics.add.sprite(startX, startY, 'player');
    this.player.setCollideWorldBounds(true);
    this.player.setScale(1);
    this.player.depth = 10;

    // Create animations
    this.createPlayerAnimations();

    // Play idle animation
    this.player.anims.play('idle-down');

    // Collision with map
    this.physics.add.collider(this.player, this.collisionLayer);
  }

  createPlayerAnimations() {
    const { rows, framesPerRow, walkFrameRate, idleFrameRate } = GAME_CONFIG.sprite;

    // Walking animations
    const directions = ['down', 'left', 'right', 'up'];
    directions.forEach((dir, rowIndex) => {
      const frames = [];
      for (let i = 0; i < framesPerRow; i++) {
        frames.push({ key: 'player', frame: rowIndex * framesPerRow + i });
      }

      this.anims.create({
        key: `walk-${dir}`,
        frames,
        frameRate: walkFrameRate,
        repeat: -1
      });

      // Idle animation (first frame of each row)
      this.anims.create({
        key: `idle-${dir}`,
        frames: [{ key: 'player', frame: rowIndex * framesPerRow }],
        frameRate: idleFrameRate,
        repeat: -1
      });
    });
  }

  createNPCs() {
    // Create 5 wandering NPCs
    const npcConfigs = [
      { x: 800, y: 960, name: 'Prof. Adebayo', type: 'lecturer' },
      { x: 480, y: 640, name: 'Student 1', type: 'student' },
      { x: 1120, y: 640, name: 'Student 2', type: 'student' },
      { x: 640, y: 1280, name: 'Cafeteria Worker', type: 'staff' },
      { x: 1280, y: 320, name: 'Security Guard', type: 'security' }
    ];

    npcConfigs.forEach((config, index) => {
      const npc = this.physics.add.sprite(config.x, config.y, 'npc');
      npc.setCollideWorldBounds(true);
      npc.setScale(0.9);
      npc.depth = 10;
      npc.name = config.name;
      npc.type = config.type;
      npc.wanderTimer = 0;
      npc.wanderDirection = Phaser.Math.Between(0, 3);
      npc.wanderDuration = Phaser.Math.Between(2000, 5000);

      // Same animations as player
      this.createPlayerAnimations(); // reuses same anims
      npc.anims.play('idle-down');

      this.physics.add.collider(npc, this.collisionLayer);
      this.physics.add.collider(npc, this.player);

      this.npcs.push(npc);
    });
  }

  setupCamera() {
    this.cameras.main.setBounds(0, 0, this.map.widthInPixels, this.map.heightInPixels);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setZoom(1.5);
    this.cameras.main.setBackgroundColor('#0d1b2a');
  }

  setupInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');

    // Phone button handler
    this.input.keyboard.on('keydown-P', () => {
      this.usePhone();
    });
  }

  setupJoystick() {
    const base = document.getElementById('joystick-base');
    const stick = document.getElementById('joystick-stick');
    const container = document.getElementById('joystick-container');

    if (!base || !stick) return;

    let startPos = { x: 0, y: 0 };
    const maxDistance = 36; // radius of base - radius of stick

    const handleMove = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      let dx = clientX - centerX;
      let dy = clientY - centerY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance > maxDistance) {
        dx = (dx / distance) * maxDistance;
        dy = (dy / distance) * maxDistance;
      }

      stick.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;

      // Normalize to -1 to 1
      this.joystickVector.x = dx / maxDistance;
      this.joystickVector.y = dy / maxDistance;
      this.joystickActive = true;
    };

    const handleEnd = () => {
      stick.style.transform = 'translate(-50%, -50%)';
      this.joystickVector = { x: 0, y: 0 };
      this.joystickActive = false;
    };

    // Touch events
    base.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      handleMove(touch.clientX, touch.clientY);
    }, { passive: false });

    base.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      handleMove(touch.clientX, touch.clientY);
    }, { passive: false });

    base.addEventListener('touchend', handleEnd);
    base.addEventListener('touchcancel', handleEnd);

    // Mouse events (for testing on desktop)
    base.addEventListener('mousedown', (e) => {
      e.preventDefault();
      handleMove(e.clientX, e.clientY);
      const moveHandler = (ev) => handleMove(ev.clientX, ev.clientY);
      const upHandler = () => {
        document.removeEventListener('mousemove', moveHandler);
        document.removeEventListener('mouseup', upHandler);
        handleEnd();
      };
      document.addEventListener('mousemove', moveHandler);
      document.addEventListener('mouseup', upHandler);
    });
  }

  setupMinimap() {
    this.minimapCanvas = document.getElementById('minimap');
    if (!this.minimapCanvas) return;

    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.minimapCanvas.width = 180;
    this.minimapCanvas.height = 180;

    // Initial draw
    this.drawMinimap();
  }

  drawMinimap() {
    if (!this.minimapCtx || !this.map) return;

    const ctx = this.minimapCtx;
    const scaleX = this.minimapCanvas.width / this.map.widthInPixels;
    const scaleY = this.minimapCanvas.height / this.map.heightInPixels;

    // Clear
    ctx.fillStyle = '#05101a';
    ctx.fillRect(0, 0, this.minimapCanvas.width, this.minimapCanvas.height);

    // Draw ground layer (simplified)
    if (this.groundLayer) {
      this.groundLayer.forEachTile((tile) => {
        if (tile.index !== -1) {
          ctx.fillStyle = '#1a3a2a';
          ctx.fillRect(
            tile.pixelX * scaleX,
            tile.pixelY * scaleY,
            Math.ceil(32 * scaleX),
            Math.ceil(32 * scaleY)
          );
        }
      });
    }

    // Draw buildings
    this.buildingObjects.forEach(obj => {
      ctx.fillStyle = '#2d4a6b';
      ctx.fillRect(
        obj.x * scaleX,
        obj.y * scaleY,
        obj.width * scaleX,
        obj.height * scaleY
      );

      // Label
      ctx.fillStyle = '#fff';
      ctx.font = '6px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        obj.name.substring(0, 6),
        (obj.x + obj.width / 2) * scaleX,
        (obj.y + obj.height / 2) * scaleY
      );
    });

    // Draw player
    if (this.player) {
      ctx.fillStyle = '#f39c12';
      ctx.beginPath();
      ctx.arc(
        this.player.x * scaleX,
        this.player.y * scaleY,
        4,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Draw NPCs
    this.npcs.forEach(npc => {
      ctx.fillStyle = '#3498db';
      ctx.beginPath();
      ctx.arc(
        npc.x * scaleX,
        npc.y * scaleY,
        3,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });

    // Camera viewport indicator
    const cam = this.cameras.main;
    ctx.strokeStyle = '#f39c12';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      cam.scrollX * scaleX,
      cam.scrollY * scaleY,
      cam.width * scaleX / cam.zoom,
      cam.height * scaleY / cam.zoom
    );
  }

  setupClock() {
    // Initialize from player data or start at 8 AM
    this.gameTime.hour = this.playerData?.school_day || 8;
    this.gameTime.minute = 0;

    this.updateClockDisplay();

    // Game minute every second (for testing)
    this.clockTimer = this.time.addEvent({
      delay: GAME_CONFIG.clock.minuteTick,
      callback: this.tickClock,
      callbackScope: this,
      loop: true
    });
  }

  tickClock() {
    this.gameTime.minute += 10; // 10 minutes per tick

    if (this.gameTime.minute >= 60) {
      this.gameTime.minute = 0;
      this.gameTime.hour++;

      if (this.gameTime.hour >= 24) {
        this.gameTime.hour = 8; // Next day at 8 AM
        this.showToast('A new day begins!', 'success');
      }

      // Check cafeteria rule at 8 PM
      if (this.gameTime.hour === GAME_CONFIG.rules.cafeteriaRestrictionHour) {
        this.checkCafeteriaRule();
      }

      // Reset cafeteria restriction at 6 AM
      if (this.gameTime.hour === 6) {
        this.resetCafeteriaRule();
      }
    }

    this.updateClockDisplay();
    this.dirty = true;
  }

  updateClockDisplay() {
    const display = document.getElementById('clock-display');
    if (!display) return;

    const hour = this.gameTime.hour;
    const minute = this.gameTime.minute.toString().padStart(2, '0');
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour > 12 ? hour - 12 : (hour === 0 ? 12 : hour);

    display.textContent = `${displayHour}:${minute} ${ampm}`;

    // Change color based on time
    if (hour >= 20 || hour < 6) {
      display.style.color = '#f39c12';
    } else {
      display.style.color = '#f0f0f0';
    }
  }

  checkCafeteriaRule() {
    // Check if player is in cafeteria and opposite gender
    // For prototype, just warn if in cafeteria after 8 PM
    const cafeteriaObj = this.buildingObjects.find(o => o.name === 'cafeteria');
    if (cafeteriaObj && this.player) {
      const inCafeteria = this.isInBuilding(this.player, cafeteriaObj);
      if (inCafeteria) {
        this.showRuleWarning('Cafeteria closes at 8 PM. Mixed gender not allowed after hours!');
        this.applyWarning();
      }
    }
  }

  resetCafeteriaRule() {
    // Reset for new day
    const warningEl = document.getElementById('rule-warning');
    if (warningEl) warningEl.style.display = 'none';
  }

  isInBuilding(sprite, building) {
    return sprite.x >= building.x &&
           sprite.x <= building.x + building.width &&
           sprite.y >= building.y &&
           sprite.y <= building.y + building.height;
  }

  getCurrentZone() {
    for (const obj of this.buildingObjects) {
      if (this.isInBuilding(this.player, obj)) {
        return obj.name;
      }
    }
    return 'outside';
  }

  setupUI() {
    // Phone button
    const phoneBtn = document.getElementById('btn-phone');
    if (phoneBtn) {
      phoneBtn.addEventListener('click', () => this.usePhone());
    }

    // Save button
    const saveBtn = document.getElementById('btn-save');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this.saveGame());
    }

    // Inventory button
    const invBtn = document.getElementById('btn-inventory');
    if (invBtn) {
      invBtn.addEventListener('click', () => this.showInventory());
    }

    // Map button
    const mapBtn = document.getElementById('btn-map');
    if (mapBtn) {
      mapBtn.addEventListener('click', () => this.toggleMap());
    }

    // Settings button
    const settingsBtn = document.getElementById('btn-settings');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => this.showSettings());
    }
  }

  usePhone() {
    const zone = this.getCurrentZone();
    const restrictedZones = ['lecture_hall', 'chapel', 'faculty_science', 'faculty_arts'];
    const isRestricted = restrictedZones.some(z => zone.toLowerCase().includes(z.replace('_', ' ')));

    if (isRestricted) {
      this.showRuleWarning('Phone use is prohibited in lectures and chapel!');
      this.applyWarning();
      this.showToast('Warning: Phone use in restricted zone', 'warning');
    } else {
      this.showToast('Opening phone...', 'success');
      // In future: open phone UI
    }
  }

  applyWarning() {
    if (this.playerData) {
      this.playerData.warnings = (this.playerData.warnings || 0) + 1;
      this.updateWarningsDisplay();
      this.dirty = true;
    }
  }

  updateWarningsDisplay() {
    const el = document.getElementById('warnings-display');
    if (el && this.playerData) {
      el.textContent = this.playerData.warnings || 0;
    }
  }

  showRuleWarning(message) {
    const el = document.getElementById('rule-warning');
    if (el) {
      el.textContent = `⚠ ${message}`;
      el.style.display = 'block';
      setTimeout(() => {
        el.style.display = 'none';
      }, 5000);
    }
  }

  showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'slideUp 0.3s ease-out reverse';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  showInventory() {
    this.showToast('Inventory coming soon!', 'success');
  }

  toggleMap() {
    this.showToast('Full campus map coming soon!', 'success');
  }

  showSettings() {
    this.showToast('Settings coming soon!', 'success');
  }

  showCharacterCreation() {
    const modal = document.getElementById('character-modal');
    if (modal) modal.style.display = 'flex';

    this.setupCharacterCreation();
  }

  setupCharacterCreation() {
    const container = document.getElementById('bg-options');
    const nameInput = document.getElementById('player-name');
    const createBtn = document.getElementById('btn-create');

    const backgrounds = [
      {
        id: 'nepo_baby',
        name: 'Nepo Baby',
        desc: 'Your parents are influential. You start with connections but less cash.',
        money: 500,
        stats: { charisma: 3, luck: 5 }
      },
      {
        id: 'lapo_baby',
        name: 'LAPO Baby',
        desc: 'Family runs a successful business. Comfortable start with good luck.',
        money: 1000,
        stats: { charisma: 4, luck: 6 }
      },
      {
        id: 'regular_student',
        name: 'Regular Student',
        desc: 'Worked hard to get here. More savings, street smarts.',
        money: 2000,
        stats: { charisma: 5, luck: 4 }
      }
    ];

    let selectedBg = null;

    container.innerHTML = '';
    backgrounds.forEach(bg => {
      const div = document.createElement('div');
      div.className = 'bg-option';
      div.dataset.id = bg.id;
      div.innerHTML = `
        <div class="bg-name">${bg.name}</div>
        <div class="bg-desc">${bg.desc}</div>
        <div class="bg-stats">
          <div class="bg-stat">💰 <span class="bg-stat-value">₦${bg.money}</span></div>
          <div class="bg-stat">✨ <span class="bg-stat-value">Charisma ${bg.stats.charisma}</span></div>
          <div class="bg-stat">🍀 <span class="bg-stat-value">Luck ${bg.stats.luck}</span></div>
        </div>
      `;
      div.addEventListener('click', () => {
        document.querySelectorAll('.bg-option').forEach(o => o.classList.remove('selected'));
        div.classList.add('selected');
        selectedBg = bg;
        createBtn.disabled = !nameInput.value.trim();
      });
      container.appendChild(div);
    });

    nameInput.addEventListener('input', () => {
      createBtn.disabled = !nameInput.value.trim() || !selectedBg;
    });

    createBtn.addEventListener('click', () => {
      if (selectedBg && nameInput.value.trim()) {
        this.createPlayerCharacter(nameInput.value.trim(), selectedBg);
      }
    });
  }

  async createPlayerCharacter(name, background) {
    try {
      const response = await fetch('/api/players/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': this.getCsrfToken()
        },
        body: JSON.stringify({ name, background: background.id })
      });

      if (response.ok) {
        const data = await response.json();
        this.playerData = data;
        this.applyPlayerData();
        this.hideCharacterCreation();
        this.showToast(`Welcome to Anchor Life, ${name}!`, 'success');
      } else {
        const err = await response.json();
        this.showToast(`Error: ${JSON.stringify(err)}`, 'error');
      }
    } catch (e) {
      this.showToast('Failed to create character. Playing offline.', 'warning');
      // Offline mode
      this.playerData = {
        id: 0,
        name,
        background: background.id,
        money: background.money,
        charisma: background.stats.charisma,
        luck: background.stats.luck,
        position_x: this.player.x,
        position_y: this.player.y,
        current_scene: 'campus',
        school_day: 8,
        cafeteria_restricted: false,
        phone_restricted: false,
        warnings: 0
      };
      this.applyPlayerData();
      this.hideCharacterCreation();
    }
  }

  applyPlayerData() {
    if (!this.playerData) return;

    // Update UI
    const moneyEl = document.getElementById('money-display');
    if (moneyEl) moneyEl.textContent = `₦${this.playerData.money}`;
    this.updateWarningsDisplay();

    // Position player
    if (this.playerData.position_x && this.playerData.position_y) {
      this.player.setPosition(this.playerData.position_x, this.playerData.position_y);
    }
  }

  hideCharacterCreation() {
    const modal = document.getElementById('character-modal');
    if (modal) modal.style.display = 'none';
  }

  async loadPlayerData() {
    // Try to load most recent player
    try {
      const response = await fetch('/api/players/list/');
      if (response.ok) {
        const players = await response.json();
        if (players.length > 0) {
          // Load the first one for now
          const loadResponse = await fetch(`/api/players/${players[0].id}/`);
          if (loadResponse.ok) {
            this.playerData = await loadResponse.json();
            this.applyPlayerData();
          }
        }
      }
    } catch (e) {
      // Offline mode - no player data
    }
  }

  async saveGame() {
    if (!this.playerData || !this.player) return;

    const saveData = {
      name: this.playerData.name,
      money: this.playerData.money,
      position_x: Math.round(this.player.x),
      position_y: Math.round(this.player.y),
      current_scene: 'campus',
      school_day: this.gameTime.hour,
      cafeteria_restricted: this.gameTime.hour >= 20,
      phone_restricted: false,
      warnings: this.playerData.warnings || 0
    };

    try {
      const response = await fetch(`/api/players/${this.playerData.id}/save/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': this.getCsrfToken()
        },
        body: JSON.stringify(saveData)
      });

      if (response.ok) {
        this.showSaveIndicator('Saved');
        this.dirty = false;
      }
    } catch (e) {
      // Offline - just update local
      this.showSaveIndicator('Saved (offline)');
      this.dirty = false;
    }
  }

  showSaveIndicator(text) {
    const statusEl = document.getElementById('save-status');
    if (statusEl) {
      statusEl.textContent = text;
      setTimeout(() => {
        if (!this.dirty) statusEl.textContent = 'Saved';
      }, 2000);
    }
  }

  getCsrfToken() {
    const cookies = document.cookie.split(';');
    for (let cookie of cookies) {
      const [name, value] = cookie.trim().split('=');
      if (name === 'csrftoken') return value;
    }
    return '';
  }

  update(time, delta) {
    // Handle movement
    this.handleMovement(delta);

    // Update NPCs
    this.updateNPCs(delta);

    // Update minimap
    this.drawMinimap();

    // Check zone changes
    this.checkZoneChanges();
  }

  handleMovement(delta) {
    if (!this.player) return;

    const speed = this.moveSpeed * (delta / 1000);
    let vx = 0, vy = 0;
    let newDirection = this.currentDirection;
    let moving = false;

    // Keyboard input
    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const up = this.cursors.up.isDown || this.wasd.W.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;

    // Joystick input (mobile)
    if (this.joystickActive) {
      if (Math.abs(this.joystickVector.x) > 0.2) {
        vx += this.joystickVector.x * speed;
      }
      if (Math.abs(this.joystickVector.y) > 0.2) {
        vy += this.joystickVector.y * speed;
      }
    }

    // Keyboard overrides joystick
    if (left) { vx = -speed; newDirection = 'left'; moving = true; }
    if (right) { vx = speed; newDirection = 'right'; moving = true; }
    if (up) { vy = -speed; newDirection = 'up'; moving = true; }
    if (down) { vy = speed; newDirection = 'down'; moving = true; }

    // Diagonal normalization
    if (vx !== 0 && vy !== 0) {
      const factor = 1 / Math.sqrt(2);
      vx *= factor;
      vy *= factor;
    }

    this.player.setVelocity(vx, vy);

    // Update animation
    if (moving || this.joystickActive) {
      if (this.currentDirection !== newDirection) {
        this.currentDirection = newDirection;
      }
      this.player.anims.play(`walk-${this.currentDirection}`, true);
    } else {
      this.player.anims.play(`idle-${this.currentDirection}`, true);
    }

    // Update player data position
    if (this.playerData && (vx !== 0 || vy !== 0)) {
      this.dirty = true;
    }
  }

  updateNPCs(delta) {
    this.npcs.forEach(npc => {
      npc.wanderTimer += delta;

      if (npc.wanderTimer >= npc.wanderDuration) {
        // Change direction
        npc.wanderDirection = Phaser.Math.Between(0, 3);
        npc.wanderDuration = Phaser.Math.Between(2000, 5000);
        npc.wanderTimer = 0;
      }

      const speed = 40 * (delta / 1000);
      let vx = 0, vy = 0;
      let dir = 'down';

      switch (npc.wanderDirection) {
        case 0: vy = -speed; dir = 'up'; break;
        case 1: vy = speed; dir = 'down'; break;
        case 2: vx = -speed; dir = 'left'; break;
        case 3: vx = speed; dir = 'right'; break;
      }

      npc.setVelocity(vx, vy);

      if (vx !== 0 || vy !== 0) {
        npc.anims.play(`walk-${dir}`, true);
      } else {
        npc.anims.play(`idle-${dir}`, true);
      }
    });
  }

  checkZoneChanges() {
    if (!this.player) return;

    const zone = this.getCurrentZone();

    // Check lecture hall
    const inLecture = zone.includes('faculty') || zone.includes('lecture');
    if (inLecture !== this.inLectureHall) {
      this.inLectureHall = inLecture;
    }

    // Check chapel
    const inChapel = zone === 'chapel';
    if (inChapel !== this.inChapel) {
      this.inChapel = inChapel;
    }

    // Check cafeteria
    const inCafeteria = zone === 'cafeteria';
    if (inCafeteria !== this.inCafeteria) {
      this.inCafeteria = inCafeteria;
      if (inCafeteria && this.gameTime.hour >= 20) {
        this.showRuleWarning('Cafeteria: Mixed gender not allowed after 8 PM!');
        this.applyWarning();
      }
    }
  }
}

/**
 * Boot Scene - Shows loading screen
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    // Load minimal assets for loading screen
    this.load.image('loading-bg', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
  }

  create() {
    this.scene.start('PreloadScene');
  }
}

/**
 * Preload Scene - Loads all game assets
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
    // Create loading bar
    const progressBar = this.add.graphics();
    const progressBox = this.add.graphics();
    progressBox.fillStyle(0x1e3a5f, 1);
    progressBox.fillRect(240, 270, 320, 50);

    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    const loadingText = this.make.text({
      x: width / 2,
      y: height / 2 - 50,
      text: 'Loading Anchor Life...',
      style: { font: '20px monospace', fill: '#f39c12' }
    });
    loadingText.setOrigin(0.5, 0.5);

    const percentText = this.make.text({
      x: width / 2,
      y: height / 2 + 5,
      text: '0%',
      style: { font: '18px monospace', fill: '#fff' }
    });
    percentText.setOrigin(0.5, 0.5);

    this.load.on('progress', (value) => {
      progressBar.clear();
      progressBar.fillStyle(0xf39c12, 1);
      progressBar.fillRect(250, 280, 300 * value, 30);
      percentText.setText(parseInt(value * 100) + '%');
    });

    this.load.on('complete', () {
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
      percentText.destroy();
    });

    // Actual game assets will be loaded by GameScene
  }

  create() {
    this.scene.start('GameScene');
  }
}

// Game configuration
const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#0d1b2a',
  physics: {
    default: 'arcade',
    arcade: {
      debug: false,
      gravity: { y: 0 }
    }
  },
  scene: [BootScene, PreloadScene, GameScene],
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  render: {
    pixelArt: true,
    antialias: false
  }
};

// Initialize game when DOM is ready
let game;

function initGame() {
  if (game) return;

  // Handle resize
  window.addEventListener('resize', () => {
    if (game && game.scale) {
      game.scale.resize(window.innerWidth, window.innerHeight);
    }
  });

  game = new Phaser.Game(config);

  // Make game globally accessible for debugging
  window.anchorLifeGame = game;
}

// Start when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGame);
} else {
  initGame();
}

export { config, game };
