import { GAME_CONFIG } from './config.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });

    this.player = null;
    this.cursors = null;
    this.wasd = null;

    this.moveSpeed = 120;
    this.path = [];
    this.pathIndex = 0;

    this.minimapCanvas = null;
    this.minimapCtx = null;

    this.joystickActive = false;
    this.joystickVector = { x: 0, y: 0 };
    this.isDragging = false;

    this.playerData = null;

    this.collisionGrid = null;
  }

  preload() {
    this.load.tilemapTiledJSON('campus-map', '/static/core/tilemaps/campus.json');
  }

  createPlaceholderTextures() {
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const idx = r * 8 + c;
        const x = c * 32;
        const y = r * 32;
        if (idx === 0) graphics.fillStyle(0x2d5a27);
        else if (idx < 8) graphics.fillStyle(0xc9a84c);
        else if (idx < 16) graphics.fillStyle(0xb89660);
        else if (idx < 24) graphics.fillStyle(0x8b7355);
        else if (idx < 32) graphics.fillStyle(0x5d4037);
        else if (idx < 40) graphics.fillStyle(0x1b5e20);
        else graphics.fillStyle(0x78909c);
        graphics.fillRect(x, y, 32, 32);
        graphics.lineStyle(1, 0x1e3a5f);
        graphics.strokeRect(x, y, 32, 32);
      }
    }
    graphics.generateTexture('campus-tiles', 256, 256);
    graphics.destroy();

    const pGraphics = this.make.graphics({ x: 0, y: 0, add: false });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = c * 64;
        const y = r * 64;
        pGraphics.fillStyle(0x3d7ab8);
        pGraphics.fillRect(x + 16, y + 8, 32, 48);
        pGraphics.fillStyle(0xffffff);
        if (r === 0) pGraphics.fillRect(x + 22, y + 16, 6, 6);
        if (r === 1) pGraphics.fillRect(x + 18, y + 16, 6, 6);
        if (r === 2) pGraphics.fillRect(x + 38, y + 16, 6, 6);
        if (r === 3) pGraphics.fillRect(x + 28, y + 12, 8, 4);
      }
    }
    pGraphics.generateTexture('player-sheet', 256, 256);
    pGraphics.destroy();

    this.textures.addSpriteSheet('player', this.textures.get('player-sheet').getSourceImage(), {
      frameWidth: 64,
      frameHeight: 64
    });
  }

  create() {
    this.createPlaceholderTextures();

    const mapWidth = GAME_CONFIG.campus.width * GAME_CONFIG.tile.width;
    const mapHeight = GAME_CONFIG.campus.height * GAME_CONFIG.tile.height;

    this.collisionGrid = this.generateCollisionGrid(mapWidth, mapHeight);

    this.createMap();

    this.createPlayer();

    this.setupCamera();

    this.setupInput();

    this.setupJoystick();

    this.setupMinimap();

    this.setupRecenterButton();

    this.updateMoneyDisplay();
    this.loadPlayerData();

    this.showCharacterCreation();
  }

  generateCollisionGrid(mapWidth, mapHeight) {
    const tileWidth = GAME_CONFIG.tile.width;
    const tileHeight = GAME_CONFIG.tile.height;
    const cols = Math.ceil(mapWidth / tileWidth);
    const rows = Math.ceil(mapHeight / tileHeight);

    const grid = [];
    for (let y = 0; y < rows; y++) {
      grid[y] = [];
      for (let x = 0; x < cols; x++) {
        grid[y][x] = 0;
      }
    }

    const walkableAreas = [
      { x: 0, y: 0, width: 16, height: 16 },
      { x: 16, y: 0, width: 16, height: 16 },
      { x: 32, y: 0, width: 16, height: 16 },
      { x: 48, y: 0, width: 16, height: 16 },
      { x: 0, y: 16, width: 16, height: 16 },
      { x: 0, y: 32, width: 16, height: 16 },
      { x: 0, y: 48, width: 16, height: 16 },
      { x: 16, y: 16, width: 32, height: 32 },
      { x: 48, y: 16, width: 32, height: 32 },
      { x: 0, y: 64, width: 80, height: 32 },
      { x: 0, y: 96, width: 160, height: 32 },
      { x: 0, y: 128, width: 160, height: 32 },
      { x: 0, y: 160, width: 160, height: 32 },
      { x: 0, y: 192, width: 160, height: 32 },
      { x: 160, y: 64, width: 32, height: 32 },
      { x: 192, y: 64, width: 32, height: 32 },
      { x: 224, y: 64, width: 32, height: 32 },
      { x: 160, y: 96, width: 160, height: 32 },
      { x: 160, y: 128, width: 160, height: 32 },
      { x: 160, y: 160, width: 160, height: 32 },
      { x: 160, y: 192, width: 160, height: 32 },
      { x: 320, y: 64, width: 160, height: 32 },
      { x: 320, y: 96, width: 160, height: 32 },
      { x: 480, y: 64, width: 160, height: 32 },
      { x: 640, y: 64, width: 160, height: 32 },
      { x: 800, y: 64, width: 160, height: 32 },
      { x: 960, y: 64, width: 160, height: 32 },
      { x: 1120, y: 64, width: 160, height: 32 },
      { x: 1120, y: 96, width: 160, height: 32 },
      { x: 1120, y: 128, width: 160, height: 32 },
      { x: 1120, y: 160, width: 160, height: 32 },
      { x: 960, y: 96, width: 160, height: 160 },
      { x: 480, y: 128, width: 160, height: 160 },
      { x: 640, y: 128, width: 160, height: 96 },
    ];

    const collisionTile = 2;

    walkableAreas.forEach(area => {
      for (let by = area.y; by < area.y + area.height; by += 32) {
        for (let bx = area.x; bx < area.x + area.width; bx += 32) {
          const col = Math.floor(bx / 32);
          const row = Math.floor(by / 32);
          if (row < grid.length && col < grid[row].length) {
            grid[row][col] = 0;
          }
        }
      }
    });

    return grid;
  }

  createMap() {
    const tileWidth = GAME_CONFIG.tile.width;
    const tileHeight = GAME_CONFIG.tile.height;
    const cols = GAME_CONFIG.campus.width;
    const rows = GAME_CONFIG.campus.height;

    const data = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const tileX = col * tileWidth;
        const tileY = row * tileHeight;

        let tileId = 0;

        const buildingObjects = [
          { x: 1120, y: 1472, w: 96, h: 96, name: 'main_gate' },
          { x: 800, y: 960, w: 160, h: 128, name: 'admin_block' },
          { x: 480, y: 640, w: 160, h: 128, name: 'library' },
          { x: 1120, y: 640, w: 160, h: 128, name: 'chapel' },
          { x: 640, y: 1280, w: 160, h: 128, name: 'cafeteria' },
          { x: 1280, y: 320, w: 128, h: 128, name: 'male_hostel' },
          { x: 160, y: 320, w: 128, h: 128, name: 'female_hostel' },
          { x: 960, y: 320, w: 256, h: 96, name: 'sports_field' },
          { x: 320, y: 960, w: 128, h: 96, name: 'faculty_science' },
          { x: 960, y: 960, w: 128, h: 96, name: 'faculty_arts' }
        ];

        for (const obj of buildingObjects) {
          if (tileX >= obj.x && tileX < obj.x + obj.w &&
              tileY >= obj.y && tileY < obj.y + obj.h) {
            tileId = 2;
            break;
          }
        }

        data.push(tileId);
      }
    }

    this.map = this.make.tilemap({ tileWidth, tileHeight, width: cols, height: rows });

    const tileset = this.map.addTilesetImage('campus_tiles', 'campus-tiles');

    const groundData = [];
    for (let i = 0; i < cols * rows; i++) {
      groundData.push(i === 0 ? 1 : 0);
    }
    this.map.createLayer('ground', tileset, 0, 0);

    this.groundLayer = this.map.createBlankLayer('ground', tileset, 0, 0, {
      insertBefore: null,
      repeat: { x: cols, y: rows }
    });
    this.groundLayer.fill(0);

    this.collisionLayer = this.map.createBlankLayer('collision', tileset, 0, 0);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (this.isWallTile(col, row)) {
          this.collisionLayer.putTileAt(1, col, row);
        }
      }
    }

    this.physics.world.bounds.width = cols * tileWidth;
    this.physics.world.bounds.height = rows * tileHeight;
  }

  isWallTile(col, row) {
    const tileWidth = GAME_CONFIG.tile.width;
    const tileHeight = GAME_CONFIG.tile.height;
    const tileX = col * tileWidth;
    const tileY = row * tileHeight;

    const buildings = [
      { x: 1120, y: 1472, w: 96, h: 96 },
      { x: 800, y: 960, w: 160, h: 128 },
      { x: 480, y: 640, w: 160, h: 128 },
      { x: 1120, y: 640, w: 160, h: 128 },
      { x: 640, y: 1280, w: 160, h: 128 },
      { x: 1280, y: 320, w: 128, h: 128 },
      { x: 160, y: 320, w: 128, h: 128 },
      { x: 960, y: 320, w: 256, h: 96 },
      { x: 320, y: 960, w: 128, h: 96 },
      { x: 960, y: 960, w: 128, h: 96 }
    ];

    for (const b of buildings) {
      if (tileX >= b.x && tileX < b.x + b.w &&
          tileY >= b.y && tileY < b.y + b.h) {
        return true;
      }
    }
    return false;
  }

  createPlayer() {
    const startX = this.playerData?.position_x || GAME_CONFIG.campus.width * GAME_CONFIG.tile.width / 2;
    const startY = this.playerData?.position_y || GAME_CONFIG.campus.height * GAME_CONFIG.tile.height / 2;

    this.player = this.physics.add.sprite(startX + 16, startY + 16, 'player');
    this.player.setCollideWorldBounds(true);
    this.player.setScale(1);
    this.player.depth = 10;

    this.createPlayerAnimations();

    this.player.anims.play('idle-down');

    this.physics.add.collider(this.player, this.collisionLayer);
  }

  createPlayerAnimations() {
    const { framesPerRow, walkFrameRate, idleFrameRate } = GAME_CONFIG.sprite;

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

      this.anims.create({
        key: `idle-${dir}`,
        frames: [{ key: 'player', frame: rowIndex * framesPerRow }],
        frameRate: idleFrameRate,
        repeat: -1
      });
    });
  }

  setupCamera() {
    const mapWidth = GAME_CONFIG.campus.width * GAME_CONFIG.tile.width;
    const mapHeight = GAME_CONFIG.campus.height * GAME_CONFIG.tile.height;

    this.cameras.main.setBounds(0, 0, mapWidth, mapHeight);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setBackgroundColor('#0d1b2a');
  }

  setupInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');

    this.input.mouse.disableContextMenu();

    this.input.on('pointerdown', (pointer) => {
      if (pointer.leftButtonDown()) {
        this.handleClick(pointer);
      }
    });

    this.input.on('wheel', (pointer, currentlyOver, deltaX, deltaY, deltaZ) => {
      this.handleWheelZoom(deltaY);
    });

    this.input.on('pointermove', (pointer) => {
      this.handleDrag(pointer);
    });

    this.input.on('pointerup', (pointer) => {
      if (this.isDragging) {
        this.isDragging = false;
      }
    });
  }

  handleClick(pointer) {
    if (!this.player) return;

    const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.findPathTo(worldPoint.x, worldPoint.y);
  }

  findPathTo(targetX, targetY, cancelExisting = true) {
    const startX = Math.floor(this.player.x / GAME_CONFIG.tile.width);
    const startY = Math.floor(this.player.y / GAME_CONFIG.tile.height);
    const endX = Math.floor(targetX / GAME_CONFIG.tile.width);
    const endY = Math.floor(targetY / GAME_CONFIG.tile.height);

    if (cancelExisting) {
      this.path = [];
      this.pathIndex = 0;
    }

    const cols = GAME_CONFIG.campus.width;
    const rows = GAME_CONFIG.campus.height;

    const openSet = [];
    const closedSet = new Set();
    const cameFrom = new Map();
    const gScore = new Map();
    const fScore = new Map();

    const startKey = `${startX},${startY}`;
    const endKey = `${endX},${endY}`;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const key = `${x},${y}`;
        gScore.set(key, Infinity);
        fScore.set(key, Infinity);
      }
    }

    gScore.set(startKey, 0);
    fScore.set(startKey, this.heuristic(startX, startY, endX, endY));
    openSet.push({ x: startX, y: startY, f: fScore.get(startKey) });

    const neighbors = [
      { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }
    ];

    while (openSet.length > 0) {
      openSet.sort((a, b) => a.f - b.f);
      const current = openSet.shift();
      const currentKey = `${current.x},${current.y}`;

      if (current.x === endX && current.y === endY) {
        this.path = [];
        let currentPos = { x: endX, y: endY };
        while (cameFrom.has(`${currentPos.x},${currentPos.y}`)) {
          this.path.push(currentPos);
          currentPos = cameFrom.get(`${currentPos.x},${currentPos.y}`);
        }
        this.path.reverse();
        this.pathIndex = 0;
        return;
      }

      closedSet.add(currentKey);

      for (const neighbor of neighbors) {
        const nx = current.x + neighbor.x;
        const ny = current.y + neighbor.y;
        const neighborKey = `${nx},${ny}`;

        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        if (closedSet.has(neighborKey)) continue;
        if (this.isWallTile(nx, ny)) continue;

        const tentativeG = gScore.get(currentKey) + 1;

        if (tentativeG < gScore.get(neighborKey)) {
          cameFrom.set(neighborKey, { x: current.x, y: current.y });
          gScore.set(neighborKey, tentativeG);
          fScore.set(neighborKey, tentativeG + this.heuristic(nx, ny, endX, endY));
          openSet.push({ x: nx, y: ny, f: fScore.get(neighborKey) });
        }
      }
    }
  }

  heuristic(x1, y1, x2, y2) {
    return Math.abs(x1 - x2) + Math.abs(y1 - y2);
  }

  processPath() {
    if (this.pathIndex >= this.path.length) {
      if (this.player.body.velocity.x === 0 && this.player.body.velocity.y === 0) {
        this.player.anims.play('idle-down', true);
      }
      return;
    }

    const next = this.path[this.pathIndex];
    const targetX = next.x * GAME_CONFIG.tile.width + GAME_CONFIG.tile.width / 2;
    const targetY = next.y * GAME_CONFIG.tile.height + GAME_CONFIG.tile.height / 2;

    const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, targetX, targetY);

    if (distance > 4) {
      this.physics.moveTo(this.player, targetX, targetY, this.moveSpeed);
      const vx = this.player.body.velocity.x;
      const vy = this.player.body.velocity.y;
      if (Math.abs(vx) > Math.abs(vy)) {
        if (vx > 0) {
          this.player.setFlipX(false);
          this.player.anims.play('walk-right', true);
        } else {
          this.player.anims.play('walk-left', true);
        }
      } else {
        if (vy > 0) {
          this.player.anims.play('walk-down', true);
        } else {
          this.player.anims.play('walk-up', true);
        }
      }
    } else {
      this.pathIndex++;
      if (this.pathIndex >= this.path.length) {
        this.player.setVelocity(0, 0);
        this.player.anims.play('idle-down', true);
      }
    }
  }

  handleWheelZoom(deltaY) {
    const camera = this.cameras.main;
    const zoomChange = deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Phaser.Math.Clamp(camera.zoom * zoomChange, 0.8, 3);
    camera.setZoom(newZoom);
  }

  handleDrag(pointer) {
    if (!pointer.rightButtonDown() && !pointer.middleButtonDown()) return;

    this.isDragging = true;
    this.cameras.main.stopFollow();

    const camera = this.cameras.main;
    const dragFactor = 0.5;

    camera.scrollX += (pointer.deltaX * dragFactor) / camera.zoom;
    camera.scrollY += (pointer.deltaY * dragFactor) / camera.zoom;
  }

  setupJoystick() {
    const base = document.getElementById('joystick-base');
    const stick = document.getElementById('joystick-stick');
    const container = document.getElementById('joystick-container');

    if (!base || !stick) return;

    let startPos = { x: 0, y: 0 };
    const maxDistance = 36;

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

      this.joystickVector.x = dx / maxDistance;
      this.joystickVector.y = dy / maxDistance;
      this.joystickActive = true;
    };

    const handleEnd = () => {
      stick.style.transform = 'translate(-50%, -50%)';
      this.joystickVector = { x: 0, y: 0 };
      this.joystickActive = false;
      if (this.path.length === 0) {
        this.player.setVelocity(0, 0);
      }
    };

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
  }

  drawMinimap() {
    if (!this.minimapCtx) return;

    const ctx = this.minimapCtx;
    const mapWidth = GAME_CONFIG.campus.width * GAME_CONFIG.tile.width;
    const mapHeight = GAME_CONFIG.campus.height * GAME_CONFIG.tile.height;
    const scaleX = this.minimapCanvas.width / mapWidth;
    const scaleY = this.minimapCanvas.height / mapHeight;

    ctx.fillStyle = '#05101a';
    ctx.fillRect(0, 0, this.minimapCanvas.width, this.minimapCanvas.height);

    const camera = this.cameras.main;
    ctx.strokeStyle = '#f39c12';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      camera.scrollX * scaleX,
      camera.scrollY * scaleY,
      (camera.width / camera.zoom) * scaleX,
      (camera.height / camera.zoom) * scaleY
    );
  }

  setupCharacterCreation() {
    const modal = document.getElementById('character-modal');
    if (modal) modal.style.display = 'block';

    const container = document.getElementById('bg-options');
    const nameInput = document.getElementById('player-name');
    const createBtn = document.getElementById('btn-create');

    const backgrounds = [
      {
        id: 'nepo_baby',
        name: 'Nepo Baby',
        desc: 'Your parents are influential. You start with connections but less cash.',
        money: 500,
        charisma: 3,
        luck: 5
      },
      {
        id: 'lapo_baby',
        name: 'LAPO Baby',
        desc: 'Family runs a successful business. Comfortable start with good luck.',
        money: 1000,
        charisma: 4,
        luck: 6
      },
      {
        id: 'regular_student',
        name: 'Regular Student',
        desc: 'Worked hard to get here. More savings, street smarts.',
        money: 2000,
        charisma: 5,
        luck: 4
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
          <div class="bg-stat">✨ <span class="bg-stat-value">Charisma ${bg.charisma}</span></div>
          <div class="bg-stat">🍀 <span class="bg-stat-value">Luck ${bg.luck}</span></div>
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
        this.updateMoneyDisplay();
        this.hideCharacterCreation();
      } else {
        throw new Error('Failed to create player');
      }
    } catch (e) {
      this.playerData = {
        id: 0,
        name,
        background: background.id,
        money: background.money,
        charisma: background.charisma,
        luck: background.luck,
        position_x: Math.floor(this.player.x - 16),
        position_y: Math.floor(this.player.y - 16),
        current_scene: 'campus',
        warnings: 0
      };
      this.updateMoneyDisplay();
      this.hideCharacterCreation();
    }
  }

  hideCharacterCreation() {
    const modal = document.getElementById('character-modal');
    if (modal) modal.style.display = 'none';
  }

  async loadPlayerData() {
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
            this.playerData = await loadResponse.json();
            this.updateMoneyDisplay();
          }
        }
      }
    } catch (e) {
      // Offline mode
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

  updateMoneyDisplay() {
    const moneyEl = document.getElementById('money-display');
    if (moneyEl && this.playerData) {
      moneyEl.textContent = '₦' + this.playerData.money;
    }
  }

  setupRecenterButton() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'c' || e.key === 'C') {
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
      }
    });

    const recenterBtn = document.getElementById('btn-recenter');
    if (recenterBtn) {
      recenterBtn.addEventListener('click', () => {
        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
      });
    }
  }

  updatePlayerAnimation() {
    const vx = this.player.body.velocity.x;
    const vy = this.player.body.velocity.y;

    if (Math.abs(vx) > Math.abs(vy)) {
      if (vx > 0) {
        this.player.setFlipX(false);
        this.player.anims.play('walk-right', true);
      } else {
        this.player.anims.play('walk-left', true);
      }
    } else {
      if (vy > 0) {
        this.player.anims.play('walk-down', true);
      } else if (vy < 0) {
        this.player.anims.play('walk-up', true);
      }
    }
  }

  update(time, delta) {
    if (!this.player) return;

    const keyActive = {
      left: this.cursors.left.isDown || this.wasd.A.isDown,
      right: this.cursors.right.isDown || this.wasd.D.isDown,
      up: this.cursors.up.isDown || this.wasd.W.isDown,
      down: this.cursors.down.isDown || this.wasd.S.isDown
    };

    if (keyActive.left || keyActive.right || keyActive.up || keyActive.down) {
      if (this.path.length > 0) {
        this.path = [];
        this.pathIndex = 0;
      }

      let vx = 0, vy = 0;
      if (keyActive.left) vx -= 1;
      if (keyActive.right) vx += 1;
      if (keyActive.up) vy -= 1;
      if (keyActive.down) vy += 1;

      const len = Math.sqrt(vx * vx + vy * vy);
      if (len > 0) {
        vx = (vx / len) * this.moveSpeed;
        vy = (vy / len) * this.moveSpeed;
      }

      this.player.setVelocity(vx, vy);
      this.updatePlayerAnimation();
    } else if (this.joystickActive && (Math.abs(this.joystickVector.x) > 0.1 || Math.abs(this.joystickVector.y) > 0.1)) {
      if (this.path.length > 0) {
        this.path = [];
        this.pathIndex = 0;
      }

      let vx = this.joystickVector.x;
      let vy = this.joystickVector.y;

      const len = Math.sqrt(vx * vx + vy * vy);
      if (len > 1) {
        vx = (vx / len) * this.moveSpeed;
        vy = (vy / len) * this.moveSpeed;
      } else {
        vx *= this.moveSpeed;
        vy *= this.moveSpeed;
      }

      this.player.setVelocity(vx, vy);
      this.updatePlayerAnimation();
    } else if (this.path.length > 0 && this.pathIndex < this.path.length) {
      this.processPath();
    } else {
      this.player.setVelocity(0, 0);
      if (this.player.body.velocity.x === 0 && this.player.body.velocity.y === 0) {
        this.player.anims.play('idle-down', true);
      }
    }

    this.drawMinimap();
  }
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    this.load.image('loading-bg', 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
  }

  create() {
    this.scene.start('PreloadScene');
  }
}

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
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

    this.load.on('complete', () => {
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
      percentText.destroy();
    });
  }

  create() {
    this.scene.start('GameScene');
  }
}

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

let game;

function initGame() {
  if (game) return;

  window.addEventListener('resize', () => {
    if (game && game.scale) {
      game.scale.resize(window.innerWidth, window.innerHeight);
    }
  });

  game = new Phaser.Game(config);
  window.anchorLifeGame = game;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGame);
} else {
  initGame();
}

export { config, game };