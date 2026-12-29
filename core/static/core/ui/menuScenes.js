// Cinematic camera shots of campus scenes for the menu background.
// Three slow camera movements showing different campus spots with students.
import * as THREE from 'three';

const SHOT_DURATION = 20;
const CAMPUS_SCALE = 1.5;

export function createMenuScenes(camera, characters, { quality = 'high' } = {}) {
  const low = quality === 'low';
  const medium = quality === 'medium';
  const high = quality === 'high';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const campusSpots = [
    { x: 33 * CAMPUS_SCALE, z: 173 * CAMPUS_SCALE, facing: 0, name: 'gate-bench' },
    { x: 28 * CAMPUS_SCALE, z: 146 * CAMPUS_SCALE, facing: Math.PI, name: 'plaza' },
    { x: 39.7 * CAMPUS_SCALE, z: 182 * CAMPUS_SCALE, facing: Math.PI / 2, name: 'gate-area' }
  ];

  const targets = campusSpots.map(p => ({
    ...p,
    eye: new THREE.Vector3(p.x, 1.1, p.z + 5),
    lookAt: new THREE.Vector3(p.x, 1.1, p.z)
  }));

  let shotIndex = 0;
  const students = [];
  let clock = null;
  let elapsed = 0;

  for (let i = 0; i < 3; i++) {
    const srcChar = i === 0 ? 'male' : (i === 1 ? 'male' : 'female');
    const src = characters[srcChar];
    const model = src.scene.clone();
    model.scale.setScalar(1);

    model.position.set(
      campusSpots[i].x + (i % 2 === 0 ? 0.5 : -0.5),
      0,
      campusSpots[i].z
    );
    model.rotation.y = campusSpots[i].facing;

    if (src.animations && src.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(model);
      const idleClip = src.animations.find(a => a.name === 'Idle') || src.animations[0];
      if (idleClip) {
        const action = mixer.clipAction(idleClip);
        action.play();
      }
      students.push({ model, mixer, idleTime: 0 });
    } else {
      students.push({ model, mixer: null, idleTime: 0 });
    }
  }

  const scene = new THREE.Scene();

  const light = new THREE.DirectionalLight(0xffffff, medium ? 0.8 : high ? 1 : 0.6);
  light.position.set(10, 20, 10);
  scene.add(light);

  const amb = new THREE.HemisphereLight(0xffffff, 0x444466, 0.4);
  scene.add(amb);

  for (const s of students) {
    scene.add(s.model);
  }

  const checkMenuVisible = () => {
    const menu = document.getElementById('menu');
    return menu && !menu.hidden && !document.body.classList.contains('playing');
  };

  let lastRenderTime = 0;

  return {
    update(delta, now) {
      if (!checkMenuVisible()) return;

      if (!clock) {
        clock = new THREE.Clock();
      }

      if (low && reducedMotion) {
        for (const s of students) {
          if (s.mixer) {
            s.mixer.update(delta);
          }
        }
        return;
      }

      elapsed = clock.getElapsedTime();

      const cycleDuration = targets.length * SHOT_DURATION;

      if (elapsed >= cycleDuration) {
        elapsed = 0;
        shotIndex = 0;
        clock = new THREE.Clock();
      }

      shotIndex = Math.floor(elapsed / SHOT_DURATION) % targets.length;
      const t = (elapsed % SHOT_DURATION) / SHOT_DURATION;

      const fromTarget = targets[shotIndex];
      const toTarget = targets[(shotIndex + 1) % targets.length];

      camera.position.lerpVectors(
        fromTarget.eye.clone(),
        toTarget.eye.clone(),
        t
      );
      camera.lookAt(
        fromTarget.lookAt.clone().lerp(toTarget.lookAt, t)
      );

      if (medium && !reducedMotion) {
        camera.position.y = 1.1 + Math.sin(elapsed * 0.3) * 0.2;
      }
      if (high && !reducedMotion) {
        camera.rotation.y = Math.sin(elapsed * 0.2) * 0.03;
      }

      for (const s of students) {
        if (s.mixer) {
          s.mixer.update(delta);
        }
      }
    },

    render(renderer) {
      if (!checkMenuVisible()) return;

      if (low && reducedMotion) {
        try {
          renderer.render(scene, camera);
        } catch (e) {
          console.error('Menu scene render error:', e);
        }
        return;
      }

      const nowTime = performance.now();

      const minInterval = 33;
      if (nowTime - lastRenderTime < minInterval) return;
      lastRenderTime = nowTime;

      try {
        renderer.render(scene, camera);
      } catch (e) {
        console.error('Menu scene render error:', e);
      }
    },

    getScene() {
      return scene;
    },

    getCamera() {
      return camera;
    },

    getStudents() {
      return students;
    },

    onDestroy() {
      for (const s of students) {
        if (s.model) scene.remove(s.model);
        if (s.mixer) s.mixer.stopAllAction();
      }
      clock = null;
    }
  };
}