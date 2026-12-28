// Immersive bloom: a soft glow around lamps and lit windows. Only things brighter than white glow,
// so lamps and lit windows are pushed past white and walls in the sun stay crisp.
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Colour grading: a touch more colour and contrast, warm light and softly darker corners
const GRADE = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec3 colour = texture2D(tDiffuse, vUv).rgb;
      colour = mix(vec3(dot(colour, vec3(0.2126, 0.7152, 0.0722))), colour, 1.12);
      colour = (colour - 0.5) * 1.06 + 0.5;
      colour *= vec3(1.03, 1.0, 0.96) * (1.0 - 0.3 * dot(vUv - 0.5, vUv - 0.5));
      gl_FragColor = vec4(colour, 1.0);
    }`
};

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
  // A float target keeps values past white, and four samples keep edges smooth
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.4, 1.15));
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(GRADE));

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
