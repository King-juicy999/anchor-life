// The eight security guards. Where each one is depends only on the clock, so every player sees the same.
import { WORLD_SCALE } from './config.js';

const EXIT = 180.5; // nobody goes further than this toward the gate
const SLOT = 20;    // seconds before a guard picks a new place
const SPEED = 2.5;
// Open ground inside the gate: any spot can be reached from any other in a straight line
const SPOTS = [[34, 177], [45, 177], [39, 168], [33, 160], [46, 160], [40, 152], [32, 170], [49, 170]];
const QUESTIONS = ['Stop there. Where are you coming from?', 'Let me see your ID card.',
  'You are looking too fine today. Where are you going?', 'What is inside that load?', 'Why are you not in class?'];

const pick = (guard, slot, count) => Math.floor(Math.abs(Math.sin(guard * 91.7 + slot * 47.3)) * 10000) % count;

export function createGuards(THREE, scene, notify) {
  const group = new THREE.Group();
  group.scale.setScalar(WORLD_SCALE);
  scene.add(group);

  const box = (parent, x, y, z, w, h, d, color) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
  };

  // Blue shirt, purple trousers. Every second guard is a woman, with her hair in a bun
  const guards = Array.from({ length: 8 }, (_, i) => {
    const body = new THREE.Group();
    const woman = i % 2 === 1;
    const legs = [-0.15, 0.15].map(x => {
      const hip = new THREE.Group();
      hip.position.set(x, 0.8, 0);
      box(hip, 0, -0.4, 0, 0.24, 0.8, 0.28, '#5b2a86');
      body.add(hip);
      return hip;
    });
    box(body, 0, 1.15, 0, woman ? 0.56 : 0.68, 0.7, 0.36, '#1f5fd1');
    for (const side of [-1, 1]) box(body, side * (woman ? 0.37 : 0.44), 1.15, 0, 0.18, 0.7, 0.26, '#1f5fd1');
    box(body, 0, 1.72, 0, 0.42, 0.42, 0.42, '#6b4a32');
    box(body, 0, 1.98, 0, 0.46, 0.12, 0.46, '#141416');
    if (woman) box(body, 0, 1.85, -0.3, 0.24, 0.24, 0.2, '#141416');
    group.add(body);
    return { body, legs, asked: 0 };
  });

  const sit = (guard, sitting) => {
    guard.legs.forEach(leg => { leg.rotation.x = sitting ? -Math.PI / 2 : 0; });
    guard.body.position.y = sitting ? -0.4 : 0;
  };

  return {
    update(position) {
      // No student leaves the school, not even a flying admin
      if (position.z > EXIT * WORLD_SCALE) {
        position.z = EXIT * WORLD_SCALE;
        notify('Security: you cannot leave the school');
      }
      const now = Date.now() / 1000;
      const slot = Math.floor(now / SLOT);
      guards.forEach((guard, i) => {
        const { body, legs } = guard;
        // The last two keep watch from the chairs in the post
        if (i > 5) {
          body.position.set(24.7, 0, i === 6 ? 166.6 : 170.8);
          body.rotation.y = Math.PI / 2;
          return sit(guard, true);
        }
        const [fromX, fromZ] = SPOTS[pick(i, slot - 1, SPOTS.length)];
        const [toX, toZ] = SPOTS[pick(i, slot, SPOTS.length)];
        const far = Math.hypot(toX - fromX, toZ - fromZ);
        const done = Math.min(1, (now % SLOT) * SPEED / (far || 1));
        sit(guard, false);
        // Guards who share a spot stand a little apart
        body.position.set(fromX + (toX - fromX) * done + i * 0.3 - 0.75, 0, fromZ + (toZ - fromZ) * done);
        if (done < 1) {
          body.rotation.y = Math.atan2(toX - fromX, toZ - fromZ);
          legs.forEach((leg, side) => { leg.rotation.x = Math.sin(now * 8 + side * Math.PI) * 0.5; });
        }

        // Now and then one stops you to ask something
        const dx = position.x / WORLD_SCALE - body.position.x;
        const dz = position.z / WORLD_SCALE - body.position.z;
        if (position.y < 1 && Math.hypot(dx, dz) < 2.5 && now > guard.asked) {
          guard.asked = now + 45;
          body.rotation.y = Math.atan2(dx, dz);
          notify(`Security: ${QUESTIONS[pick(i, slot, QUESTIONS.length)]}`);
        }
      });
    }
  };
}
