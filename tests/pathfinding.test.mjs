import * as THREE from '../node_modules/three/build/three.module.js';

const CAMPUS_WIDTH = 420;
const CAMPUS_PERIMETER = 210;
const campusHalfSize = CAMPUS_WIDTH / 2;

const initCampus = () => {
  const obstacles = [];

  const buildings = {
    admin: { x: -80, z: 100, w: 20, d: 25 },
    library: { x: -80, z: 45, w: 18, d: 22 },
    chapel: { x: 50, z: -50, w: 15, d: 15 },
    cafeteria: { x: 90, z: 10, w: 25, d: 20 },
    sportsField: { x: 0, z: -150, w: 100, d: 60 },
    maleHostelA: { x: 150, z: -70, w: 20, d: 18 },
    maleHostelB: { x: 180, z: -50, w: 20, d: 18 },
    femaleHostelA: { x: -150, z: -70, w: 20, d: 18 },
    femaleHostelB: { x: -180, z: -50, w: 20, d: 18 },
    facultyA: { x: 130, z: 50, w: 22, d: 20 },
    facultyB: { x: 160, z: 15, w: 22, d: 20 }
  };

  for (const name of Object.keys(buildings)) {
    const b = buildings[name];
    if (name === 'sportsField') continue;
    obstacles.push({
      x: b.x,
      z: b.z,
      width: b.d + 4,
      depth: b.w + 4
    });
  }

  const gatehouse = { x: 0, z: 130, width: 35, depth: 10 };
  obstacles.push(gatehouse);

  obstacles.push({ x: -campusHalfSize, z: 0, width: 10, depth: 350 });
  obstacles.push({ x: campusHalfSize, z: 0, width: 10, depth: 350 });
  obstacles.push({ x: -30, z: 0, width: 200, depth: 6 });
  obstacles.push({ x: 0, z: -40, width: 8, depth: 80 });

  return {
    obstacles,
    spawnPoint: { x: 0, z: 20 },
    landmarks: [
      { name: 'Main Gate', x: 0, z: 115 },
      { name: 'Administration', x: -55, z: 85 },
      { name: 'Library', x: -100, z: 50 },
      { name: 'Chapel', x: 70, z: -55 },
      { name: 'Cafeteria', x: 70, z: 15 },
      { name: 'Sports Field', x: 0, z: -100 },
      { name: 'Male Hostel A', x: 80, z: -65 },
      { name: 'Male Hostel B', x: 90, z: -55 },
      { name: 'Female Hostel A', x: -80, z: -65 },
      { name: 'Female Hostel B', x: -90, z: -55 },
      { name: 'Faculty A', x: 80, z: 30 },
      { name: 'Faculty B', x: 90, z: 35 }
    ]
  };
};

const isBlocked = (position, obstacles) => {
  for (const obs of obstacles) {
    const distX = Math.abs(position.x - obs.x);
    const distZ = Math.abs(position.z - obs.z);
    if (distX < obs.width / 2 + 0.5 && distZ < obs.depth / 2 + 0.5) {
      return true;
    }
  }
  return false;
};

const heuristic = (a, b) => Math.abs(a.x - b.x) + Math.abs(b.z - b.z);

let cachedGrid = null;
let cachedGridSize = null;

const gridSize = 1;

const buildGrid = (campusHalfSize, obstacles) => {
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
        walkable: !isBlocked({ x, z: z }, obstacles)
      };
    }
  }

  return grid;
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

const pathfindingAStar = (start, target, obstacles, campusHalfSize) => {
  if (cachedGrid === null || cachedGridSize !== campusHalfSize) {
    cachedGrid = buildGrid(campusHalfSize, obstacles);
    cachedGridSize = campusHalfSize;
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

  return findPathFallback(start, target, obstacles);
};

const findNearestFreeCell = (fromPos, obstacles) => {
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

      for (let t = 0.13; t < segmentLength; t += 0.13) {
        const checkPos = new THREE.Vector3(
          start.x + segment.x * t,
          0,
          start.z + segment.z * t
        );
        if (isBlocked(checkPos, obstacles)) {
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

const testPathfinding = () => {
  const campus = initCampus();
  const obstacles = campus.obstacles;
  const spawnPoint = campus.spawnPoint;
  const landmarks = campus.landmarks;

  console.log('Testing pathfinding from spawn to all landmarks...\n');
  console.log(`Campus width: ${CAMPUS_WIDTH}, Perimeter: ${CAMPUS_PERIMETER}, Half-size: ${campusHalfSize}`);

  let passed = 0;
  let failed = 0;

  for (const landmark of landmarks) {
    const start = new THREE.Vector3(spawnPoint.x, 0, spawnPoint.z);
    const target = new THREE.Vector3(landmark.x, 0, landmark.z);

    const path = pathfindingAStar(start, target, obstacles, campusHalfSize);
    const smoothed = smoothPath(path, obstacles);

    if (!path || path.length === 0) {
      console.log(`FAIL: ${landmark.name} - No path found (empty path)`);
      failed++;
      continue;
    }

    let stuck = false;
    const STEP_SIZE = 0.13;

    for (let i = 0; i < smoothed.length - 1 && !stuck; i++) {
      const current = smoothed[i];
      const next = smoothed[i + 1];
      const dx = next.x - current.x;
      const dz = next.z - current.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      for (let step = STEP_SIZE; step < dist; step += STEP_SIZE) {
        const checkX = current.x + (dx / dist) * step;
        const checkZ = current.z + (dz / dist) * step;
        if (isBlocked(new THREE.Vector3(checkX, 0, checkZ), obstacles)) {
          stuck = true;
          break;
        }
      }
    }

    if (stuck) {
      console.log(`FAIL: ${landmark.name} - Path blocked during walk`);
      failed++;
    } else if (smoothed.length < 2) {
      console.log(`FAIL: ${landmark.name} - No path found (empty path after smoothing)`);
      failed++;
    } else {
      const lastPoint = smoothed[smoothed.length - 1];
      const distToTarget = Math.sqrt(
        Math.pow(lastPoint.x - landmark.x, 2) + Math.pow(lastPoint.z - landmark.z, 2)
      );
      if (distToTarget > 5) {
        console.log(`FAIL: ${landmark.name} - Path does not reach target (dist: ${distToTarget.toFixed(2)})`);
        failed++;
      } else {
        console.log(`PASS: ${landmark.name} - Reachable via ${smoothed.length} waypoints`);
        passed++;
      }
    }
  }

  console.log(`\nResults: ${passed}/${landmarks.length} tests passed`);

  if (failed > 0) {
    process.exit(1);
  }
};

testPathfinding();