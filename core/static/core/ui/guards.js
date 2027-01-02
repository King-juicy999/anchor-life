// The eight security guards. Their rounds depend only on the clock, so every player sees the same.
import { groundAt } from '../world/areas/sunken.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { WORLD_SCALE, characterScale } from './config.js';
import { paint, loadLook } from './skin.js';
import { createNav } from './nav.js';
import { createFootShadow } from './footShadow.js';

const EXIT = 180.5; // nobody goes further than this toward the gate
const WAIT = 5;     // seconds a guard looks around at each stop
const SPEED = 2.5;
const SIGHT = 120;  // guards further off than this are not animated
// Blue shirt and purple trousers over the same models the students use
const UNIFORM = { top: 'corporate', topColour: '#1f5fd1', bottom: 'plain', bottomColour: '#5b2a86', shoeColour: '#141416' };
// Where the seated guards sit: x, z and the way they face. The woman at the window is second
const POSTS = [[53.3, 171, Math.PI / 2], [37.4, 177.7, Math.PI / 2], [55.7, 171, -Math.PI / 2]];
const QUESTIONS = ['Stop there. Where are you coming from?', 'Let me see your ID card.',
  'You are looking too fine today. Where are you going?', 'What is inside that load?', 'Why are you not in class?'];

// Guards stop and catch nobody until the campus rules are written. Turn on to bring it back
const STOPPING = false;
// What guards catch a student for. Smoking, fighting and immoral acts join when the game has them
const offends = () => loadLook().bottom === 'cargo';
// Where the gate post takes students in, in world units
const WINDOW = { x: 60.75, z: 266.5 };

// Follows a list of points, in campus units. True at the end of it
const follow = (body, legs, step) => {
  if (legs.length && walk(body, legs[0].x / WORLD_SCALE, legs[0].z / WORLD_SCALE, step)) legs.shift();
  return !legs.length;
};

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

// Where a guard is on their round at this moment
const along = (round, time) => {
  const t = time % round[round.length - 1].t;
  const i = round.findIndex(point => point.t > t);
  const a = round[i - 1];
  const b = round[i];
  const part = (t - a.t) / (b.t - a.t);
  return { x: a.x + (b.x - a.x) * part, z: a.z + (b.z - a.z) * part, moving: a.x !== b.x || a.z !== b.z, facing: Math.atan2(b.x - a.x, b.z - a.z) };
};

const pick = (guard, slot, count) => Math.floor(Math.abs(Math.sin(guard * 91.7 + slot * 47.3)) * 10000) % count;

export function createGuards(THREE, scene, notify, characters, { colliders, doors }) {
  const nav = createNav(colliders);
  // Just inside and just outside every ground floor door
  const stops = doors.filter(d => !d.level && d.nx !== undefined).flatMap(d =>
    [-4, 4].map(way => ({ x: d.x + d.nx * way, z: d.z + d.nz * way })).filter(p => nav.free(p.x, p.z)));
  // The gate, the courts, the back yard and the paths between
  for (const [x, z] of [[60, 250], [130, 235], [200, 215], [75, 255], [-90, 200], [-150, 60], [60, 60], [150, 100]]) {
    if (nav.free(x, z)) stops.push({ x, z });
  }
  // One round for each walking guard: stop to stop, with a pause at each. Times are in seconds
  const rounds = [];
  // Worked out a leg at a time once the game is running, so loading does not wait for it
  function* plan(i) {
    const order = stops.map((stop, k) => [Math.sin((i + 1) * 91.7 + k * 47.3), stop]).sort((a, b) => a[0] - b[0]).map(pair => pair[1]);
    const round = [];
    let time = 0;
    let at = WINDOW;
    const add = point => {
      time += Math.hypot(point.x - at.x, point.z - at.z) / (SPEED * WORLD_SCALE);
      round.push({ x: point.x / WORLD_SCALE, z: point.z / WORLD_SCALE, t: time });
      at = point;
    };
    add(at);
    for (const stop of [...order.slice(0, 7), WINDOW]) {
      const legs = nav.path(at, stop);
      yield;
      if (!legs) continue;
      legs.forEach(add);
      time += WAIT;
      round.push({ ...round[round.length - 1], t: time });
    }
    rounds[i] = round;
  }
  const planning = (function* () {
    for (let i = 0; i < 5; i++) yield* plan(i);
  })();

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
    paint(body, UNIFORM, true);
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

  const place = body => ({ x: body.position.x * WORLD_SCALE, z: body.position.z * WORLD_SCALE });

  // The guard who has caught sight of a student takes over from the clock until it is over
  const handle = (guard, position, player, delta) => {
    const { body } = guard;
    const now = Date.now() / 1000;
    if (arrest.stage === 'chase') {
      const here = place(body);
      const far = Math.hypot(position.x - here.x, position.z - here.z);
      // Upstairs or behind a wall, the guard only knows where the student was last
      if (position.y < 1 && far < 40 && nav.clear(here, position)) {
        arrest.seen = { x: position.x, z: position.z };
        arrest.lost = 0;
      }
      if (now > arrest.again) {
        arrest.legs = nav.path(here, arrest.seen) || [];
        arrest.again = now + 0.7;
      }
      const there = follow(body, arrest.legs, 4.5 * delta);
      play(guard, there ? 'Idle' : 'Walk');
      if (there && !arrest.lost) arrest.lost = now + 8;
      if (there) body.rotation.y += delta * 1.5; // looks about
      if (position.y < 1 && far < 1.6) {
        arrest.stage = 'drag';
        arrest.legs = nav.path(here, WINDOW) || [WINDOW];
        notify('Security: you are coming with me.');
      } else if (arrest.lost && now > arrest.lost) {
        arrest.stage = 'back';
        arrest.legs = [];
        calm = now + 20;
        notify('Security: I will remember your face.');
      }
    } else if (arrest.stage === 'drag') {
      play(guard, 'Walk');
      if (follow(body, arrest.legs, 2 * delta)) {
        arrest.stage = 'question';
        arrest.until = now + 30;
        panel.style.display = 'block';
        document.exitPointerLock?.();
      }
    } else {
      play(guard, 'Idle');
      if (now > arrest.until) release('Security: go and change now.');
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
    body.position.y = groundAt(body.position.x, body.position.z);
    shadow.position.set(body.position.x, body.position.y + 0.02, body.position.z);
    const far = Math.hypot(position.x - body.position.x * WORLD_SCALE, position.z - body.position.z * WORLD_SCALE);
    if (far < SIGHT) mixer.update(delta);
  };

  return {
    bodies: () => guards.map(guard => place(guard.body)),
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
      const slot = Math.floor(now / 20);
      const delta = Math.min(0.1, now - last);
      last = now;
      planning.next();
      const wanted = STOPPING && !arrest && now > calm && position.y < 1 && offends();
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
        const round = rounds[i - POSTS.length];
        body.visible = guard.shadow.visible = !!round;
        if (!round) return;
        const home = along(round, now + i * 97);
        // Walks back to the round rather than jumping there
        if (arrest?.guard === i) {
          if (now > arrest.again || !arrest.legs.length) {
            arrest.legs = nav.path(place(body), { x: home.x * WORLD_SCALE, z: home.z * WORLD_SCALE }) || [];
            arrest.again = now + 1;
          }
          play(guard, 'Walk');
          follow(body, arrest.legs, 4 * delta);
          if (Math.hypot(home.x - body.position.x, home.z - body.position.z) < 0.5) arrest = null;
          settle(guard, position, delta);
          return;
        }
        play(guard, home.moving ? 'Walk' : 'Idle');
        body.position.set(home.x, 0, home.z);
        body.rotation.y = home.moving ? home.facing : body.rotation.y + Math.sin(now * 0.8 + i) * delta;

        // Now and then one stops you to ask something
        const dx = position.x / WORLD_SCALE - body.position.x;
        const dz = position.z / WORLD_SCALE - body.position.z;
        // Sees what is in front of them, up to 14 m
        const ahead = dx * Math.sin(body.rotation.y) + dz * Math.cos(body.rotation.y);
        if (wanted && !arrest && Math.hypot(dx, dz) < 18 && ahead > Math.hypot(dx, dz) * 0.5 && nav.clear(place(body), position)) {
          arrest = { guard: i, stage: 'chase', legs: [], again: 0, lost: 0, seen: { x: position.x, z: position.z } };
          notify('Security: hey! Stop there.');
        }
        if (STOPPING && !wanted && position.y < 1 && Math.hypot(dx, dz) < 2.5 && now > guard.asked) {
          guard.asked = now + 45;
          body.rotation.y = Math.atan2(dx, dz);
          notify(`Security: ${QUESTIONS[pick(i, slot, QUESTIONS.length)]}`);
        }
        settle(guard, position, delta);
      });
    }
  };
}
