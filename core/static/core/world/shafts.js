// Volumetric lighting, done cheaply: see through shapes that add a little light, so it looks like the
// beam is catching dust in the air. A cone under each lamp, and a slanted beam at marked windows.
const material = (THREE, colour, strength) => new THREE.ShaderMaterial({
  uniforms: { colour: { value: new THREE.Color(colour) }, strength: { value: strength } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vView;
    void main() {
      vUv = uv;
      mat4 place = modelViewMatrix;
      #ifdef USE_INSTANCING
        place = modelViewMatrix * instanceMatrix;
      #endif
      vec4 seen = place * vec4(position, 1.0);
      vNormalView = normalize(mat3(place) * normal);
      vView = -seen.xyz;
      gl_Position = projectionMatrix * seen;
    }`,
  // Soft at the sides, fading toward the floor, and gone when the camera walks into it
  fragmentShader: `
    uniform vec3 colour;
    uniform float strength;
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vView;
    void main() {
      float side = pow(abs(dot(normalize(vNormalView), normalize(vView))), 2.0);
      float near = smoothstep(0.5, 4.0, length(vView));
      gl_FragColor = vec4(colour, strength * side * near * vUv.y * vUv.y);
    }`
});

// A beam from a window: the opening at one end, spreading down to the floor inside
function beam(THREE, box, [dx, dz], reach, floor = 0.1) {
  const across = dx ? [[box.min.z, box.max.z]] : [[box.min.x, box.max.x]];
  const [from, to] = across[0];
  const point = (along, y, out) => dx
    ? [(box.min.x + box.max.x) / 2 + dx * out, y, along]
    : [along, y, (box.min.z + box.max.z) / 2 + dz * out];
  const top = [point(from, box.max.y, 0), point(to, box.max.y, 0), point(from, floor, reach), point(to, floor, reach)];
  const low = [point(from, box.min.y, 0), point(to, box.min.y, 0), point(from, floor, reach * 0.4), point(to, floor, reach * 0.4)];
  const position = [], uv = [];
  const quad = (a, b, c, d) => {
    position.push(...a, ...b, ...c, ...c, ...b, ...d);
    uv.push(0, 1, 1, 1, 0, 0.35, 0, 0.35, 1, 1, 1, 0.35);
  };
  quad(...top);
  quad(...low);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.computeVertexNormals();
  return shape;
}

// Call before batching. A mesh asks for light with userData.shaft (drop to the floor, for lamps)
// or userData.sunshaft ({ into: [x, z], reach }, for windows)
export function createShafts(THREE, scene, world) {
  world.updateMatrixWorld(true);
  const lamps = [], windows = [];
  world.traverse(mesh => {
    if (mesh.userData.shaft) lamps.push(mesh);
    if (mesh.userData.sunshaft) windows.push(mesh);
  });

  // All the lamp cones are one instanced draw
  const cone = new THREE.CylinderGeometry(0.35, 1.5, 1, 20, 1, true).translate(0, -0.5, 0);
  const cones = new THREE.InstancedMesh(cone, material(THREE, '#ffe9b0', 0.3), lamps.length);
  const at = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion();
  lamps.forEach((lamp, i) => {
    lamp.getWorldPosition(at);
    lamp.getWorldScale(size);
    size.y *= lamp.userData.shaft;
    cones.setMatrixAt(i, new THREE.Matrix4().compose(at, turn, size));
  });
  scene.add(cones);

  // Window beams follow the sun, so they go out at night
  const daylight = material(THREE, '#fff1cc', 0.4);
  let sun = null;
  const beams = windows.map(pane => {
    const { into, reach } = pane.userData.sunshaft;
    const box = new THREE.Box3().setFromObject(pane);
    const mesh = new THREE.Mesh(beam(THREE, box, into, reach), daylight);
    mesh.onBeforeRender = (renderer, drawn) => {
      sun ||= drawn.children.find(node => node.isDirectionalLight);
      if (sun) daylight.uniforms.strength.value = sun.intensity > 0.5 ? 0.4 : 0;
    };
    scene.add(mesh);
    return mesh;
  });
  return { cones, beams };
}
