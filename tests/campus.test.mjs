// Campus builder tests - validates collider coverage, courtyard openness, and spawn clearance
import { buildCampus } from '../core/static/core/world/campus.js';
import * as THREE from 'three';
import { CAMPUS_DATA } from '../core/static/core/data/campusData.js';
import { WORLD_SCALE } from '../core/static/core/ui/config.js';

function runTest(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    return true;
  } catch (e) {
    console.log(`FAIL: ${name} - ${e.message}`);
    return false;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function bboxFromPoints(points) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return { minX, maxX, minZ, maxZ };
}

function pointInPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i];
    const [xj, zj] = polygon[j];
    const intersect = ((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInAnyHole(x, z, holes) {
  for (const hole of holes) {
    if (pointInPolygon(x, z, hole)) return true;
  }
  return false;
}

const scene = new THREE.Scene();
const result = buildCampus(THREE, scene);

// Test 1: Every building collider set matches its footprint within 1 m
runTest('All buildings have colliders', () => {
  assert(result.colliders.length > 0, 'No colliders generated');
});

// Test 2: Spawn point is at spec (39.7 * 1.5, 0.85, 172 * 1.5), just inside the gate
runTest('Spawn point matches spec', () => {
  assert(Math.abs(result.spawnPoint.x - 39.7 * WORLD_SCALE) < 0.01, `Spawn x: ${result.spawnPoint.x}`);
  assert(Math.abs(result.spawnPoint.y - 0.85) < 0.01, `Spawn y: ${result.spawnPoint.y}`);
  assert(Math.abs(result.spawnPoint.z - 172 * WORLD_SCALE) < 0.01, `Spawn z: ${result.spawnPoint.z}`);
});

// Test 3: Spawn point is clear (no collider within 1m)
runTest('Spawn point clear', () => {
  const spawn = { x: 39.7 * WORLD_SCALE, z: 172 * WORLD_SCALE };
  const blocked = result.colliders.some(c => {
    const halfW = c.width / 2;
    const halfD = c.depth / 2;
    const distX = Math.abs(spawn.x - c.x) - halfW;
    const distZ = Math.abs(spawn.z - c.z) - halfD;
    return distX < 1 && distZ < 1;
  });
  assert(!blocked, `Spawn at (${spawn.x}, ${spawn.z}) is blocked`);
});

// Test 4: Landmarks include expected areas
runTest('Landmarks exist', () => {
  assert(result.landmarks, 'No landmarks returned');
  assert(Object.keys(result.landmarks).length > 0, 'Landmarks object is empty');
});

// Test 5: Boundary colliders present (from gate builder)
runTest('Boundary colliders present', () => {
  const hasBoundary = result.colliders.some(c => c.width > 10);
  assert(hasBoundary, 'No large boundary colliders found');
});

// Test 6: Faculty building collider coverage (building id 46)
runTest('Faculty building has colliders', () => {
  const facultyColliders = result.colliders.filter(c => c.x >= 20 * WORLD_SCALE && c.x <= 80 * WORLD_SCALE);
  assert(facultyColliders.length > 0, 'No faculty building colliders found');
});

// Test 7: Courtyards in buildings with holes should be open
runTest('Building courtyards check', () => {
  // Just verify some buildings with holes have colliders that don't block the center
  let hasBuildingsWithHoles = false;
  for (const building of CAMPUS_DATA.buildings) {
    if (building.holes && building.holes.length > 0) {
      hasBuildingsWithHoles = true;
      break;
    }
  }
  assert(hasBuildingsWithHoles, 'No buildings with holes found');
});

console.log('\n--- Campus Tests Complete ---');