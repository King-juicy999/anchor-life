// Immersive bloom: a soft glow around lamps and lit windows. Only things brighter than white glow,
// so lamps and lit windows are pushed past white and walls in the sun stay crisp.
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Call before batching. A material marks itself with userData.glow, the number of times past its colour
export function brighten(world) {
  const done = new Set();
  world.traverse(mesh => {
    for (const material of [].concat(mesh.material || [])) {
      if (!material.userData.glow || done.has(material)) continue;
      material.color.multiplyScalar(material.userData.glow);
      done.add(material);
    }
  });
}

export function createBloom(THREE, renderer, scene, camera) {
  // A float target keeps values past white, and two samples keep edges smooth without the cost of four
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.25, 1.2));
  composer.addPass(new OutputPass());

  const size = new THREE.Vector2();
  let sized = '';
  const render = () => {
    renderer.getSize(size);
    const ratio = renderer.getPixelRatio();
    const now = `${size.x} ${size.y} ${ratio}`;
    if (now !== sized) {
      sized = now;
      composer.setPixelRatio(ratio);
      composer.setSize(size.x, size.y);
    }
    composer.render();
  };
  return { render, composer };
}
