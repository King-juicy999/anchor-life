import { GAME_CONFIG } from './config.js';

let THREE_Module = null;

const initPathfinding = (THREE) => {
  THREE_Module = THREE;
};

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

const isBlocked = (position, obstacles, clearance = 0) => {
  for (const obs of obstacles) {
    const distX = Math.abs(position.x - obs.x);
    const distZ = Math.abs(position.z - obs.z);
    const safeWidth = obs.width / 2 + GAME_CONFIG.playerRadius + clearance;
    const safeDepth = obs.depth / 2 + GAME_CONFIG.playerRadius + clearance;
    if (distX < safeWidth && distZ < safeDepth) {
      return true;
    }
  }
  return false;
};

let cachedGrid = null;
let cachedGridSize = null;
let cachedObstacles = null;

const invalidateGrid = () => {
  cachedGrid = null;
  cachedGridSize = null;
  cachedObstacles = null;
};

const buildGrid = (campusHalfSize, obstacles) => {
  const gridSize = 1;
  const cols = Math.ceil(campusHalfSize * 2 / gridSize);
  const rows = Math.ceil(campusHalfSize * 2 / gridSize);
  const halfCols = cols / 2;
  const halfRows = rows / 2;

  const grid = [];
  for (let i = 0; i < rows; i++) {
    grid[i] = new Array(cols);
    for (let j = 0; j < cols; j++) {
      const x = (j - halfCols + 0.5) * gridSize;
      const z = (i - halfRows + 0.5) * gridSize;
      grid[i][j] = { x, z, walkable: true };
    }
  }

  const playerRadius = GAME_CONFIG.playerRadius;

  for (const obs of obstacles) {
    const safeWidth = obs.width / 2 + playerRadius;
    const safeDepth = obs.depth / 2 + playerRadius;

    const minX = obs.x - safeWidth;
    const maxX = obs.x + safeWidth;
    const minZ = obs.z - safeDepth;
    const maxZ = obs.z + safeDepth;

    const minCol = Math.max(0, Math.floor(minX + halfCols));
    const maxCol = Math.min(cols - 1, Math.floor(maxX + halfCols - 0.001));
    const minRow = Math.max(0, Math.floor(minZ + halfRows));
    const maxRow = Math.min(rows - 1, Math.floor(maxZ + halfRows - 0.001));

    for (let i = minRow; i <= maxRow; i++) {
      const row = grid[i];
      for (let j = minCol; j <= maxCol; j++) {
        row[j].walkable = false;
      }
    }
  }

  return grid;
};

const pathfindingAStar = (start, target, obstacles, campusHalfSize) => {
  if (cachedGrid === null || cachedGridSize !== campusHalfSize || cachedObstacles !== obstacles) {
    cachedGrid = buildGrid(campusHalfSize, obstacles);
    cachedGridSize = campusHalfSize;
    cachedObstacles = obstacles;
  }

  const grid = cachedGrid;
  const rows = grid.length;
  const cols = grid[0].length;

  const startCol = Math.round(start.x + campusHalfSize);
  const startRow = Math.round(start.z + campusHalfSize);
  const targetCol = Math.round(target.x + campusHalfSize);
  const targetRow = Math.round(target.z + campusHalfSize);

  if (startRow < 0 || startRow >= rows || startCol < 0 || startCol >= cols ||
      targetRow < 0 || targetRow >= rows || targetCol < 0 || targetCol >= cols) {
    return findPathFallback(start, target, obstacles);
  }

  if (!grid[startRow][startCol].walkable || !grid[targetRow][targetCol].walkable) {
    return findPathFallback(start, target, obstacles);
  }

  const openSet = new BinaryHeap();
  const cameFrom = {};
  const gScore = {};
  const fScore = {};

  const heuristic = (a, b) => Math.abs(a.x - b.x) + Math.abs(b.z - b.z);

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
        path.push(new THREE_Module.Vector3(grid[r][c].x, 0, grid[r][c].z));
        current = cameFrom[current];
      }
      path.reverse();
      return path;
    }

    const neighbors = [
      [cr - 1, cc], [cr + 1, cc],
      [cr, cc - 1], [cr, cc + 1]
    ];

    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

      const neighborKey = `${nr},${nc}`;
      const neighbor = grid[nr][nc];

      if (!neighbor.walkable) continue;

      const tentativeGScore = (gScore[currentKey] ?? Infinity) + heuristic(
        new THREE_Module.Vector3(grid[cr][cc].x, 0, grid[cr][cc].z),
        new THREE_Module.Vector3(neighbor.x, 0, neighbor.z)
      );

      if (tentativeGScore < (gScore[neighborKey] ?? Infinity)) {
        cameFrom[neighborKey] = currentKey;
        gScore[neighborKey] = tentativeGScore;
        fScore[neighborKey] = tentativeGScore + heuristic(
          new THREE_Module.Vector3(neighbor.x, 0, neighbor.z),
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

  return findPathFallback(start, target, obstacles);
};

const findPathFallback = (start, target, obstacles) => {
  const path = [];
  const direct = target.clone().sub(start);

  if (direct.length() < 1) return path;

  const steps = Math.max(10, Math.floor(direct.length() * 2));
  const stepSize = direct.clone().normalize().multiplyScalar(0.5);

  for (let i = 0; i < steps; i++) {
    const pos = start.clone().add(stepSize.clone().multiplyScalar(i));
    if (!isBlocked(pos, obstacles)) {
      path.push(pos.clone());
    }
  }

  if (path.length > 0) path.push(target.clone());
  return path;
};

const findNearestFreeCell = (fromPos, obstacles) => {
  const searchRadius = 5;
  for (let r = 1; r <= searchRadius; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === r || Math.abs(dz) === r) {
          const pos = new THREE_Module.Vector3(
            fromPos.x + dx,
            0,
            fromPos.z + dz
          );
          if (!isBlocked(pos, obstacles)) {
            return pos;
          }
        }
      }
    }
  }
  return fromPos.clone();
};

const smoothPath = (path, obstacles) => {
  if (path.length < 2) return path;

  const result = [path[0]];
  let currentIdx = 0;

  const CLEARANCE = GAME_CONFIG.playerRadius;

  while (currentIdx < path.length - 1) {
    let bestIdx = currentIdx + 1;
    let canExtend = true;

    for (let checkIdx = path.length - 1; checkIdx > currentIdx + 1; checkIdx--) {
      canExtend = true;
      const start = path[currentIdx];
      const end = path[checkIdx];
      const segment = new THREE_Module.Vector3(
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

      for (let t = 0.1; t < segmentLength; t += 0.1) {
        const checkPos = new THREE_Module.Vector3(
          start.x + segment.x * t,
          0,
          start.z + segment.z * t
        );
        if (isBlocked(checkPos, obstacles, CLEARANCE)) {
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

export { BinaryHeap, isBlocked, buildGrid, pathfindingAStar, findNearestFreeCell, smoothPath, initPathfinding, invalidateGrid };