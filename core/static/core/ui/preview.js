// The fitting room: your student in 3D beside the choices. Drag to turn, scroll to move closer.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { paint } from './skin.js';

export function createPreview({ scene: source, animations }, holder, height) {
  if (!source) return { show() {} };
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  holder.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(2, 3, 4);
  scene.add(sun);
  const body = clone(source);
  body.traverse(part => { if (part.isMesh) part.material = part.material.clone(); });
  scene.add(body);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const mixer = new THREE.AnimationMixer(body);
  const idle = animations.find(clip => clip.name === 'Idle');
  if (idle) mixer.clipAction(idle).play();

  let distance = 2.3, drag = null, last = 0, size = '';
  renderer.domElement.addEventListener('pointerdown', e => { drag = e.clientX; renderer.domElement.setPointerCapture(e.pointerId); });
  renderer.domElement.addEventListener('pointerup', () => { drag = null; });
  renderer.domElement.addEventListener('pointermove', e => {
    if (drag === null) return;
    body.rotation.y += (e.clientX - drag) * 0.01;
    drag = e.clientX;
  });
  renderer.domElement.addEventListener('wheel', e => {
    e.preventDefault();
    distance = Math.min(2.8, Math.max(1.2, distance + e.deltaY * 0.001));
  }, { passive: false });

  function frame(time) {
    const { clientWidth: width, clientHeight: tall } = holder;
    if (!width) return;
    if (size !== `${width} ${tall}`) {
      size = `${width} ${tall}`;
      renderer.setSize(width, tall);
      camera.aspect = width / tall;
      camera.updateProjectionMatrix();
    }
    camera.position.set(0, height * 0.55, height * distance);
    camera.lookAt(0, height * 0.52, 0);
    mixer.update(Math.min(0.1, (time - last) / 1000));
    last = time;
    renderer.render(scene, camera);
  }

  // Ready the materials now, so the first visit to the fitting room does not wait for them
  renderer.compile(scene, camera);

  return {
    show(open, look) {
      paint(body, look);
      renderer.setAnimationLoop(open ? frame : null);
    }
  };
}
