// The eight security guards. Where each one is depends only on the clock, so every player sees the same.
import { WORLD_SCALE } from './config.js';

const EXIT = 180.5; // nobody goes further than this toward the gate
const SLOT = 20;    // seconds before a guard picks a new place
const SPEED = 2.5;
// Where the seated guards sit: x, z and the way they face. The woman at the window is second
const POSTS = [[53.3, 171, Math.PI / 2], [37.4, 177.7, Math.PI / 2], [55.7, 171, -Math.PI / 2]];
// Open ground inside the gate: any spot can be reached from any other in a straight line
const SPOTS = [[31, 166], [45, 177], [39, 168], [33, 160], [46, 160], [40, 152], [34, 166], [47, 170]];
const QUESTIONS = ['Stop there. Where are you coming from?', 'Let me see your ID card.',
  'You are looking too fine today. Where are you going?', 'What is inside that load?', 'Why are you not in class?'];

const pick = (guard, slot, count) => Math.floor(Math.abs(Math.sin(guard * 91.7 + slot * 47.3)) * 10000) % count;

export function createGuards(THREE, scene, notify) {
  const group = new THREE.Group();
  group.scale.setScalar(WORLD_SCALE);
  scene.add(group);

  const paint = color => new THREE.MeshLambertMaterial({ color });
  const skin = paint('#6b4a32');
  const shirt = paint('#1f5fd1');
  const trousers = paint('#5b2a86');
  const black = paint('#141416');
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    parent.add(mesh);
    return mesh;
  };
  const tube = (top, bottom, length) => new THREE.CylinderGeometry(top, bottom, length, 10);
  const ball = radius => new THREE.SphereGeometry(radius, 14, 10);

  // A limb bends in the middle, so knees and elbows work
  const limb = (parent, x, y, radius, upper, lower, end) => {
    const top = new THREE.Group();
    top.position.set(x, y, 0);
    parent.add(top);
    add(top, tube(radius, radius * 0.85, 0.44), upper, 0, -0.22, 0);
    const joint = new THREE.Group();
    joint.position.y = -0.44;
    top.add(joint);
    add(joint, ball(radius * 0.85), upper, 0, 0, 0);
    add(joint, tube(radius * 0.8, radius * 0.6, 0.42), lower, 0, -0.21, 0);
    end(joint);
    return { top, joint };
  };

  // Adult heights in metres, man and woman in turn. A guard is drawn 2.07 tall before scaling
  const HEIGHTS = [1.76, 1.66, 1.8, 1.62, 1.72, 1.68, 1.78, 1.64];

  // Blue shirt, purple trousers. Every second guard is a woman, with her hair in a bun
  const guards = Array.from({ length: 8 }, (_, i) => {
    const body = new THREE.Group();
    const size = HEIGHTS[i] / 2.07;
    body.scale.setScalar(size);
    const woman = i % 2 === 1;
    const wide = woman ? 0.22 : 0.27;
    add(body, tube(wide, woman ? 0.17 : 0.2, 0.62), shirt, 0, 1.25, 0).scale.z = 0.65;
    add(body, tube(woman ? 0.18 : 0.2, woman ? 0.22 : 0.19, 0.2), trousers, 0, 0.88, 0).scale.z = 0.7;
    add(body, tube(0.075, 0.085, 0.14), skin, 0, 1.62, 0);
    add(body, ball(0.17), skin, 0, 1.82, 0).scale.y = 1.15;
    add(body, new THREE.SphereGeometry(0.182, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), black, 0, 1.85, -0.01).scale.y = 1.15;
    if (woman) add(body, ball(0.1), black, 0, 1.84, -0.19);
    for (const side of [-1, 1]) add(body, ball(0.022), black, side * 0.06, 1.84, 0.162);
    const legs = [-0.11, 0.11].map(x => limb(body, x, 0.9, 0.1, trousers, trousers,
      knee => add(knee, new THREE.BoxGeometry(0.14, 0.09, 0.27), black, 0, -0.43, 0.06)));
    const arms = [-1, 1].map(side => limb(body, side * (wide + 0.06), 1.5, 0.07, shirt, skin,
      elbow => add(elbow, ball(0.055), skin, 0, -0.45, 0)));
    group.add(body);
    return { body, legs, arms, size, asked: 0 };
  });

  // swing is the walking stride; sitting folds the hips and knees
  const pose = (guard, sitting, swing = 0) => {
    guard.legs.forEach((leg, side) => {
      const step = side ? -swing : swing;
      leg.top.rotation.x = sitting ? -Math.PI / 2 : step * 0.5;
      leg.joint.rotation.x = sitting ? Math.PI / 2 : Math.max(0, step) * 0.8;
    });
    guard.arms.forEach((arm, side) => {
      arm.top.rotation.x = sitting ? -0.4 : (side ? swing : -swing) * 0.4;
      arm.joint.rotation.x = sitting ? -0.9 : -0.15;
    });
    // A seated guard drops until the hips rest on the chair
    guard.body.position.y = sitting ? 0.38 - 0.9 * guard.size : 0;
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
        const { body } = guard;
        // Three are seated: one at the sign in window, two under the umbrella
        if (i < POSTS.length) {
          const [x, z, facing] = POSTS[i];
          pose(guard, true);
          body.position.x = x;
          body.position.z = z;
          // Now and then they look around
          body.rotation.y = facing + Math.sin(now * 0.4 + i * 2) * 0.15;
          return;
        }
        const [fromX, fromZ] = SPOTS[pick(i, slot - 1, SPOTS.length)];
        const [toX, toZ] = SPOTS[pick(i, slot, SPOTS.length)];
        const far = Math.hypot(toX - fromX, toZ - fromZ);
        const done = Math.min(1, (now % SLOT) * SPEED / (far || 1));
        pose(guard, false, done < 1 ? Math.sin(now * 7 + i) : 0);
        // Guards who share a spot stand a little apart
        body.position.set(fromX + (toX - fromX) * done + (i - 5) * 0.7, 0, fromZ + (toZ - fromZ) * done);
        if (done < 1) {
          body.rotation.y = Math.atan2(toX - fromX, toZ - fromZ);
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
