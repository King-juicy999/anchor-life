// Students relaxing around campus, shown behind the title and mode screens
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { characterScale } from './config.js';
import { createFootShadow } from './footShadow.js';

const SECONDS = 8;
// Where the camera stands, what it looks at, and the students as [x, z, movement, facing].
// Anyone sitting takes the bench seat nearest to their point, so nobody sits on air.
const SCENES = [
  { camera: [133, 3.6, 251], look: [133, 1.5, 243],
    students: [[131.6, 242.6, 'Talk', 1.2], [134.2, 243.2, 'Idle', -1.3], [133, 241.2, 'Clap', 0]] },
  { camera: [200, 3, 225.8], look: [200, 1.4, 229.5],
    students: [[198, 229, 'Sit'], [200, 229, 'Sit'], [202, 229, 'Sit']] },
  { camera: [75, 3.6, 257], look: [75, 1.5, 248],
    students: [[73.8, 248.2, 'Talk', 1.9], [76.2, 248.4, 'Idle', -2], [75, 246.8, 'Wave', 0]] }
];

export function createMenuScenes(THREE, scene, camera, characters, seats) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const nearestSeat = (x, z) => seats.reduce((best, seat) =>
    Math.hypot(seat.x - x, seat.z - z) < Math.hypot(best.x - x, best.z - z) ? seat : best);

  const addStudent = (group, [x, z, move, facing], i) => {
    const kind = i % 2 === 0 ? 'male' : 'female';
    const { scene: source, animations } = characters[kind];
    const spot = move === 'Sit' ? nearestSeat(x, z) : { x, y: 0, z, facing };
    const body = clone(source);
    body.traverse(part => { if (part.isMesh) part.castShadow = false; });
    body.scale.setScalar(characterScale(kind));
    body.position.set(spot.x, spot.y, spot.z);
    body.rotation.y = spot.facing;
    createFootShadow(THREE, group).position.set(spot.x, spot.y + 0.03, spot.z);
    group.add(body);

    const mixer = new THREE.AnimationMixer(body);
    const clip = animations.find(animation => animation.name === move);
    if (clip) mixer.clipAction(clip).play();
    mixer.update(0);
    return mixer;
  };

  const scenes = SCENES.map(({ camera: from, look, students }) => {
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);
    return {
      group,
      from: new THREE.Vector3(...from),
      look: new THREE.Vector3(...look),
      mixers: students.map((student, i) => addStudent(group, student, i))
    };
  });

  const up = new THREE.Vector3(0, 1, 0);
  let since = null;
  let last = 0;

  // Returns the milliseconds between drawings, or 0 for the normal slow redraw
  return { update(now) {
    const open = document.querySelector('#menu:not([hidden]) :is([data-screen=title],[data-screen=modes]):not([hidden])');
    if (!open) {
      scenes.forEach(({ group }) => { group.visible = false; });
      since = null;
      return 0;
    }

    since ??= now;
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;

    // Phones and reduced motion get one still picture
    const quality = document.body.dataset.quality;
    const still = quality === 'low' || reducedMotion.matches;
    const time = still ? 0 : (now - since) / 1000;
    const index = Math.floor(time / SECONDS) % scenes.length;

    scenes.forEach(({ group }, i) => { group.visible = i === index; });
    const { from, look, mixers } = scenes[index];
    // A slow swing round the students
    const swing = still ? 0 : (time % SECONDS - SECONDS / 2) * 0.03;
    camera.position.copy(from).sub(look).applyAxisAngle(up, swing).add(look);
    camera.lookAt(look);

    if (still) return 0;
    mixers.forEach(mixer => mixer.update(delta));
    return quality === 'high' ? 33 : 50;
  } };
}
