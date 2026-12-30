// The eight security guards. Where each one is depends only on the clock, so every player sees the same.
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { WORLD_SCALE, characterScale } from './config.js';
import { paint, loadLook } from './skin.js';
import { createFootShadow } from './footShadow.js';

const EXIT = 180.5; // nobody goes further than this toward the gate
const SLOT = 20;    // seconds before a guard picks a new place
const SPEED = 2.5;
const SIGHT = 120;  // guards further off than this are not animated
// Blue shirt and purple trousers over the same models the students use
const UNIFORM = { top: 'corporate', topColour: '#1f5fd1', bottom: 'plain', bottomColour: '#5b2a86', shoeColour: '#141416' };
// Where the seated guards sit: x, z and the way they face. The woman at the window is second
const POSTS = [[53.3, 171, Math.PI / 2], [37.4, 177.7, Math.PI / 2], [55.7, 171, -Math.PI / 2]];
// Open ground inside the gate: any spot can be reached from any other in a straight line
const SPOTS = [[31, 166], [45, 177], [39, 168], [33, 160], [46, 160], [40, 152], [34, 166], [47, 170]];
const QUESTIONS = ['Stop there. Where are you coming from?', 'Let me see your ID card.',
  'You are looking too fine today. Where are you going?', 'What is inside that load?', 'Why are you not in class?'];

// What guards catch a student for. Smoking, fighting and immoral acts join when the game has them
const offends = () => loadLook().bottom === 'cargo';
const inYard = (x, z) => x > 29 && x < 50 && z > 150 && z < 178 && !(x < 39 && z > 174);
// Round the corner of the post to the window
const TO_POST = [[41, 172], [40.5, 177.7]];

// Moves a point toward a target and faces it there. True once it has arrived
const walk = (body, x, z, step) => {
  const dx = x - body.position.x;
  const dz = z - body.position.z;
  const far = Math.hypot(dx, dz);
  if (far > 0.01) body.rotation.y = Math.atan2(dx, dz);
  const part = far > step ? step / far : 1;
  body.position.x += dx * part;
  body.position.z += dz * part;
  return far <= step;
};

const pick = (guard, slot, count) => Math.floor(Math.abs(Math.sin(guard * 91.7 + slot * 47.3)) * 10000) % count;

export function createGuards(THREE, scene, notify, characters) {
  const group = new THREE.Group();
  group.scale.setScalar(WORLD_SCALE);
  scene.add(group);

  // Every second guard is a woman
  const guards = Array.from({ length: 8 }, (_, i) => {
    const kind = i % 2 === 1 ? 'female' : 'male';
    const { scene: source, animations } = characters[kind];
    const body = clone(source);
    body.traverse(part => {
      if (!part.isMesh) return;
      part.material = part.material.clone();
      part.castShadow = false;
    });
    paint(body, UNIFORM);
    body.scale.setScalar(characterScale(kind) / WORLD_SCALE);
    const shadow = createFootShadow(THREE, group);
    shadow.scale.setScalar(1 / WORLD_SCALE);
    group.add(body);

    const mixer = new THREE.AnimationMixer(body);
    const moves = Object.fromEntries(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
    return { body, shadow, mixer, moves, playing: '', asked: 0 };
  });

  // Blends from one movement into the next
  const play = (guard, name) => {
    const next = guard.moves[name];
    if (!next || guard.playing === name) return;
    guard.moves[guard.playing]?.fadeOut(0.3);
    next.reset().fadeIn(guard.playing ? 0.3 : 0).play();
    // Guards doing the same thing should not move in step
    if (!guard.playing) next.time = Math.random() * next.getClip().duration;
    guard.playing = name;
  };

  let last = Date.now() / 1000;
  let arrest = null;
  let calm = 0;

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:1200;width:min(360px,92vw);padding:16px;border-radius:14px;background:#16254a;color:#fdfaf0;font:600 15px sans-serif;display:none';
  panel.innerHTML = '<p>Security: why are you dressed like this on campus?</p><button type="button">Sorry, I will change</button> <button type="button">It is just trousers</button>';
  panel.addEventListener('keydown', e => e.stopPropagation());
  document.body.append(panel);

  const release = reply => {
    if (arrest?.stage !== 'question') return;
    panel.style.display = 'none';
    arrest.stage = 'back';
    calm = Date.now() / 1000 + 90;
    notify(reply);
  };
  panel.querySelectorAll('button').forEach((button, i) => button.addEventListener('click', () =>
    release(i ? 'Security: rules are rules. Go and change. Next time it goes further.' : 'Security: go and change now.')));

  // Turns an arm bone so that the next joint points at the student
  const reach = (bone, joint, target) => {
    bone.updateWorldMatrix(true, true);
    const from = bone.getWorldPosition(new THREE.Vector3());
    const now = joint.getWorldPosition(new THREE.Vector3()).sub(from).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(now, target.clone().sub(from).normalize());
    const world = turn.multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  };

  // The guard who has caught sight of a student takes over from the clock until it is over
  const handle = (guard, position, player, delta) => {
    const { body } = guard;
    const x = position.x / WORLD_SCALE;
    const z = position.z / WORLD_SCALE;
    if (arrest.stage === 'chase') {
      play(guard, 'Walk');
      walk(body, x, z, 4 * delta);
      if (!inYard(x, z)) arrest.stage = 'back';
      else if (Math.hypot(x - body.position.x, z - body.position.z) < 0.9) {
        arrest.stage = 'drag';
        notify('Security: you are coming with me.');
      }
    } else if (arrest.stage === 'drag') {
      play(guard, 'Walk');
      const [toX, toZ] = TO_POST[arrest.step];
      if (walk(body, toX, toZ, 1.6 * delta) && ++arrest.step === TO_POST.length) {
        arrest.stage = 'question';
        arrest.until = Date.now() / 1000 + 30;
        panel.style.display = 'block';
        document.exitPointerLock?.();
      }
    } else {
      play(guard, 'Idle');
      if (Date.now() / 1000 > arrest.until) release('Security: go and change now.');
    }
    if (arrest.stage === 'drag' || arrest.stage === 'question') {
      // Held at the guard's side, half a step behind
      const angle = body.rotation.y;
      player.position.set((body.position.x + Math.cos(angle) * 0.55 - Math.sin(angle) * 0.2) * WORLD_SCALE, 0,
        (body.position.z - Math.sin(angle) * 0.55 - Math.cos(angle) * 0.2) * WORLD_SCALE);
      player.rotation.y = angle;
    }
  };

  // Puts the shadow under the guard and moves them on, if they are close enough to be seen
  const settle = ({ body, shadow, mixer }, position, delta) => {
    shadow.position.set(body.position.x, 0.02, body.position.z);
    const far = Math.hypot(position.x - body.position.x * WORLD_SCALE, position.z - body.position.z * WORLD_SCALE);
    if (far < SIGHT) mixer.update(delta);
  };

  return {
    // The movement the student is forced into while held, or nothing
    get holding() {
      return arrest?.stage === 'drag' ? 'Walk' : arrest?.stage === 'question' ? 'Idle' : null;
    },
    update(position, player) {
      // No student leaves the school, not even a flying admin
      if (position.z > EXIT * WORLD_SCALE) {
        position.z = EXIT * WORLD_SCALE;
        notify('Security: you cannot leave the school');
      }
      const now = Date.now() / 1000;
      const slot = Math.floor(now / SLOT);
      const delta = Math.min(0.1, now - last);
      last = now;
      const wanted = !arrest && now > calm && position.y < 1 && offends();
      guards.forEach((guard, i) => {
        const { body } = guard;
        // Three are seated: one at the sign in window, two under the umbrella
        if (i < POSTS.length) {
          const [x, z, facing] = POSTS[i];
          play(guard, 'Sit');
          body.position.set(x, 0, z);
          // Now and then they look around
          body.rotation.y = facing + Math.sin(now * 0.4 + i * 2) * 0.15;
          settle(guard, position, delta);
          return;
        }
        if (arrest?.guard === i && arrest.stage !== 'back') {
          handle(guard, position, player, delta);
          settle(guard, position, delta);
          if (arrest.stage === 'drag') {
            // A hand on the student's arm
            const arm = body.getObjectByName('Bip01_R_UpperArm') || body.getObjectByName('Bip01 R UpperArm');
            const elbow = arm?.children.find(child => /Forearm/.test(child.name));
            if (elbow) reach(arm, elbow, new THREE.Vector3(position.x, 1.15 * WORLD_SCALE, position.z));
          }
          return;
        }
        const [fromX, fromZ] = SPOTS[pick(i, slot - 1, SPOTS.length)];
        const [toX, toZ] = SPOTS[pick(i, slot, SPOTS.length)];
        const far = Math.hypot(toX - fromX, toZ - fromZ);
        const done = Math.min(1, (now % SLOT) * SPEED / (far || 1));
        const homeX = fromX + (toX - fromX) * done + (i - 5) * 0.7;
        const homeZ = fromZ + (toZ - fromZ) * done;
        // Walks back to the round rather than jumping there
        if (arrest?.guard === i) {
          play(guard, 'Walk');
          if (walk(body, homeX, homeZ, 3 * delta)) arrest = null;
          settle(guard, position, delta);
          return;
        }
        play(guard, done < 1 ? 'Walk' : 'Idle');
        // Guards who share a spot stand a little apart
        body.position.set(homeX, 0, homeZ);
        if (done < 1) {
          body.rotation.y = Math.atan2(toX - fromX, toZ - fromZ);
        }

        // Now and then one stops you to ask something
        const dx = position.x / WORLD_SCALE - body.position.x;
        const dz = position.z / WORLD_SCALE - body.position.z;
        // Sees what is in front of them, up to 14 m
        const ahead = dx * Math.sin(body.rotation.y) + dz * Math.cos(body.rotation.y);
        const x = position.x / WORLD_SCALE;
        const z = position.z / WORLD_SCALE;
        if (wanted && !arrest && inYard(x, z) && Math.hypot(dx, dz) < 14 && ahead > Math.hypot(dx, dz) * 0.5) {
          arrest = { guard: i, stage: 'chase', step: 0 };
          notify('Security: hey! Stop there.');
        }
        if (!wanted && position.y < 1 && Math.hypot(dx, dz) < 2.5 && now > guard.asked) {
          guard.asked = now + 45;
          body.rotation.y = Math.atan2(dx, dz);
          notify(`Security: ${QUESTIONS[pick(i, slot, QUESTIONS.length)]}`);
        }
        settle(guard, position, delta);
      });
    }
  };
}
