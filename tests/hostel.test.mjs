import assert from 'node:assert';
import * as THREE from 'three';
import { buildCampus } from '../core/static/core/world/campus.js';
import { moveWithCollision } from '../core/static/core/ui/movement.js';
import { initPathfinding, isBlocked } from '../core/static/core/ui/pathfinding.js';

initPathfinding(THREE);
const campus = buildCampus(THREE, new THREE.Scene());
const gate = campus.doors.find(d => d.id === 'hostel_gate');
const door = campus.doors.find(d => d.id === 'hostel_door');
assert(gate && door, 'the hostel has both doors');

// Walk in from outside the small door to just short of the glass door
const start = new THREE.Vector3(gate.x + gate.nx * 3, 0, gate.z + gate.nz * 3);
const end = new THREE.Vector3(door.x + door.nx * 1.5, 0, door.z + door.nz * 1.5);
const walk = obstacles => {
  const at = start.clone();
  for (let i = 0; i < 400 && at.distanceTo(end) > 0.3; i++) {
    const step = end.clone().sub(at).setLength(0.2);
    moveWithCollision(THREE, at, step.x, step.z, obstacles, isBlocked);
  }
  return at.distanceTo(end);
};
const shut = { x: gate.x, z: gate.z, width: 1.2, depth: gate.width };
assert(walk(campus.colliders) <= 0.3, `open gate: stopped ${walk(campus.colliders)} short`);
assert(walk([...campus.colliders, shut]) > 3, 'a shut gate keeps people out');
console.log('PASS: hostel gate, walkway and entrance');
