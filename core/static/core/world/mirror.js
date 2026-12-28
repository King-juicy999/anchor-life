// Planar reflection on the polished floors. One mirror serves every floor: it moves to the floor the
// player is standing over, so the campus is only drawn a second time indoors.
import { Reflector } from 'three/addons/objects/Reflector.js';

const SHADER = {
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vView;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vView = -(modelViewMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  // Faint looking straight down, stronger at a low angle, as on real tiles
  fragmentShader: `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform mat4 viewMatrixInverse;
    varying vec4 vUv;
    varying vec3 vView;
    void main() {
      vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      float low = 1.0 - clamp(dot(normalize(vView), up), 0.0, 1.0);
      gl_FragColor = vec4(texture2DProj(tDiffuse, vUv).rgb * color * 2.0, 0.1 + 0.35 * low * low);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};

// Call before batching, while each floor is still its own mesh
export function createMirror(THREE, scene, world) {
  world.updateMatrixWorld(true);
  const floors = [];
  world.traverse(mesh => {
    if (mesh.userData.mirror) floors.push(new THREE.Box3().setFromObject(mesh));
  });

  const mirror = new Reflector(new THREE.PlaneGeometry(1, 1), {
    textureWidth: 512, textureHeight: 512, color: 0x7f7f7f, shader: SHADER
  });
  mirror.material.transparent = true;
  mirror.material.depthWrite = false;
  mirror.rotation.x = -Math.PI / 2;
  mirror.visible = false;
  scene.add(mirror);

  const update = ({ x, y, z }) => {
    let floor = null;
    for (const box of floors) {
      const over = x >= box.min.x && x <= box.max.x && z >= box.min.z && z <= box.max.z && y >= box.max.y;
      if (over && (!floor || box.max.y > floor.max.y)) floor = box;
    }
    mirror.visible = !!floor;
    if (!floor) return;
    mirror.position.set((floor.min.x + floor.max.x) / 2, floor.max.y + 0.01, (floor.min.z + floor.max.z) / 2);
    mirror.scale.set(floor.max.x - floor.min.x, floor.max.z - floor.min.z, 1);
  };

  return { mesh: mirror, floors, update };
}
