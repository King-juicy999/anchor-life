// PBR surfaces. After the campus is built, every flat coloured material is swapped for a physically
// based one with its own grain, shine and bumps. The textures are generated here, so there is nothing
// to download, and they are placed by world position, so they never stretch across a long wall.

const SIZE = 128;                  // texture pixels along each side

// span: world units covered by one copy. tone: how much the colour varies. bump: depth of the relief
const KINDS = {
  plaster: { span: 3, tone: 0.1, bump: 0.5, roughness: 0.92, metalness: 0 },
  concrete: { span: 3, tone: 0.24, bump: 0.8, roughness: 0.88, metalness: 0 },
  tile: { span: 1.8, tone: 0.22, bump: 1.2, roughness: 0.32, metalness: 0, coat: true },
  wood: { span: 1.5, tone: 0.55, bump: 0.6, roughness: 0.55, metalness: 0 },
  metal: { span: 1, tone: 0.14, bump: 0.15, roughness: 0.34, metalness: 0.75 },
  roof: { span: 1.2, tone: 0.3, bump: 2, roughness: 0.7, metalness: 0.15 },
  glass: { span: 4, tone: 0, bump: 0, roughness: 0.06, metalness: 0.35 }
};

// Which colours are which. Anything not listed is painted plaster.
const COLOURS = {
  tile: ['d9d3c4'],
  concrete: ['c9c0a8', 'b4ae9c', 'b9b6ae', 'd4c0a1'],
  wood: ['8b5a2b', '8b4513', '6b3a1e', '6b4a2f', '5a3a22', '5c4230'],
  metal: ['c3c8ce', '8d96a3', '2b2d31', '3a3d42', '5d6168'],
  roof: ['4a2c2a', '5c3a36', '7a3b34'],
  glass: ['35506b', 'cfe8f5', '9cc4e4']
};

// Smooth noise that wraps at the edges, so copies join without a seam
function noise(cells, seed) {
  const value = (x, y) => {
    const n = Math.sin(((x % cells) * 127.1) + ((y % cells) * 311.7) + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const ease = t => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = Math.floor(u * cells);
    const y = Math.floor(v * cells);
    const fx = ease(u * cells - x);
    const fy = ease(v * cells - y);
    const top = value(x, y) + (value(x + 1, y) - value(x, y)) * fx;
    const bottom = value(x, y + 1) + (value(x + 1, y + 1) - value(x, y + 1)) * fx;
    return top + (bottom - top) * fy;
  };
}

const broad = noise(4, 1);
const fine = noise(32, 2);
const speck = noise(64, 3);
const streak = noise(64, 4);

// Each returns [colour shade, roughness, height], all from 0 to 1
const PATTERNS = {
  plaster: (u, v) => {
    const grain = fine(u, v) * 0.7 + speck(u, v) * 0.3;
    return [0.5 + (broad(u, v) - 0.5) * 0.6 + (grain - 0.5) * 0.4, 0.5, grain];
  },
  concrete: (u, v) => {
    const pit = speck(u, v) > 0.72 ? 0.3 : 0;
    const shade = broad(u, v) * 0.6 + fine(u, v) * 0.4 - pit;
    return [shade, 0.5 + pit, fine(u, v) - pit];
  },
  // Four tiles to a copy with a dull grout line between them
  tile: (u, v) => {
    const grout = (u * 2) % 1 < 0.025 || (v * 2) % 1 < 0.025;
    if (grout) return [0.05, 1, 0];
    const own = noise(2, 9)(Math.floor(u * 2) / 2, Math.floor(v * 2) / 2);
    return [0.55 + (own - 0.5) * 0.3 + (fine(u, v) - 0.5) * 0.3, 0.45 + (broad(u, v) - 0.5) * 0.4, 0.8];
  },
  // Long wavy grain with a seam every quarter
  wood: (u, v) => {
    const rings = Math.abs(Math.sin((v * 14 + broad(u, v) * 3) * Math.PI));
    const seam = (v * 4) % 1 < 0.03 ? 0.35 : 0;
    const shade = 0.35 + rings * 0.35 + streak(u * 0.12, v) * 0.3 - seam;
    return [shade, 0.6 - rings * 0.2 + seam, shade];
  },
  metal: (u, v) => {
    const brushed = streak(u * 0.06, v);
    return [0.5 + (brushed - 0.5) * 0.8, 0.4 + brushed * 0.2, brushed];
  },
  roof: (u, v) => {
    const ridge = Math.abs(Math.sin(u * 8 * Math.PI));
    return [0.35 + ridge * 0.3 + (broad(u, v) - 0.5) * 0.4, 0.5, ridge];
  },
  glass: () => [0.5, 0.5, 0.5]
};

function paint(THREE, pattern) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const pixel = pattern(x / SIZE, y / SIZE).map(n => Math.round(Math.min(1, Math.max(0, n)) * 255));
      data.set([...pixel, 255], (y * SIZE + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

// A small sky and ground picture, so metal and glass have something to reflect
function surroundings(THREE) {
  const [width, height] = [64, 32];
  const sky = new THREE.Color('#bfe0f5');
  const horizon = new THREE.Color('#e8e4da');
  const ground = new THREE.Color('#6d675e');
  const data = new Uint8Array(width * height * 4);
  const colour = new THREE.Color();
  for (let y = 0; y < height; y++) {
    const up = (y / (height - 1)) * 2 - 1;
    colour.copy(horizon).lerp(up > 0 ? sky : ground, Math.min(1, Math.abs(up) * 2)).convertLinearToSRGB();
    for (let x = 0; x < width; x++) data.set([colour.r * 255, colour.g * 255, colour.b * 255, 255], (y * width + x) * 4);
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Adds the grain to a standard material, placed by world position on whichever side the face looks
function addGrain(material, texture, kind) {
  material.onBeforeCompile = shader => {
    shader.uniforms.surfaceMap = { value: texture };
    shader.uniforms.surfaceShape = { value: [kind.span, kind.tone, kind.bump * 0.02] };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vSurfacePosition;
varying vec3 vSurfaceNormal;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 surfacePosition = vec4(transformed, 1.0);
  vec3 surfaceNormal = objectNormal;
  #ifdef USE_INSTANCING
    mat3 spread = mat3(instanceMatrix);
    surfaceNormal = spread * (surfaceNormal / vec3(dot(spread[0], spread[0]), dot(spread[1], spread[1]), dot(spread[2], spread[2])));
    surfacePosition = instanceMatrix * surfacePosition;
  #endif
  vSurfacePosition = (modelMatrix * surfacePosition).xyz;
  vSurfaceNormal = normalize(mat3(modelMatrix) * surfaceNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D surfaceMap;
uniform vec3 surfaceShape;
varying vec3 vSurfacePosition;
varying vec3 vSurfaceNormal;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  vec3 facing = abs(vSurfaceNormal);
  vec2 surfaceUv = facing.y > max(facing.x, facing.z) ? vSurfacePosition.xz
    : (facing.x > facing.z ? vSurfacePosition.zy : vSurfacePosition.xy);
  vec3 grain = texture2D(surfaceMap, surfaceUv / surfaceShape.x).rgb;
  diffuseColor.rgb *= 1.0 + (grain.r - 0.5) * surfaceShape.y;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + (grain.g - 0.5) * 0.5, 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  vec3 across = dFdx(-vViewPosition);
  vec3 down = dFdy(-vViewPosition);
  vec3 acrossSide = cross(down, normal);
  vec3 downSide = cross(normal, across);
  float area = dot(across, acrossSide);
  vec2 slope = vec2(dFdx(grain.b), dFdy(grain.b)) * surfaceShape.z;
  normal = normalize(abs(area) * normal - sign(area) * (slope.x * acrossSide + slope.y * downSide));`);
  };
  // One compiled shader serves them all; only the texture and numbers differ
  material.customProgramCacheKey = () => 'surface';
}

const byColour = new Map(Object.entries(COLOURS).flatMap(([name, list]) => list.map(colour => [colour, name])));

// The kind of surface a colour stands for
export const surfaceOf = colour => byColour.get(colour) || 'plaster';

export function applySurfaces(THREE, root, { coats = true } = {}) {
  const textures = {};
  const swapped = new Map();
  const reflection = surroundings(THREE);

  const physical = (old, colour, coated) => {
    const name = surfaceOf(colour);
    const kind = KINDS[name];
    const coat = coats && (coated || kind.coat);
    // A clear coat is a second, glossy layer over the surface
    const Material = coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const material = new Material({
      color: old.color, map: old.map, side: old.side, transparent: old.transparent, opacity: old.opacity,
      depthWrite: old.depthWrite, emissive: old.emissive, roughness: kind.roughness, metalness: kind.metalness
    });
    if (coat) {
      material.clearcoat = 1;
      material.clearcoatRoughness = 0.08;
      material.envMapIntensity = 0.4;
    }
    if (coat || kind.metalness > 0) material.envMap = reflection;
    if (old.map) {
      // The paving stones place their own picture, so the relief follows the same joints
      material.bumpMap = old.map;
      material.bumpScale = 3;
      material.onBeforeCompile = shader => {
        old.onBeforeCompile(shader);
        shader.vertexShader = shader.vertexShader.replace(/vMapUv = .*;/, '$&\n  vBumpMapUv = vMapUv;');
      };
      material.customProgramCacheKey = () => `mapped ${old.onBeforeCompile}`;
    } else if (name !== 'glass') {
      textures[name] ||= paint(THREE, PATTERNS[name]);
      addGrain(material, textures[name], kind);
    }
    material.userData.surface = name;
    return material;
  };

  root.traverse(mesh => {
    // Leaves stay light to draw, and unlit things such as signs and lamps stay as they are
    if (!mesh.isMesh || !mesh.material.isMeshLambertMaterial || mesh.material.userData.plain) return;
    const old = mesh.material;
    // Instanced boxes share a white material and carry their colours themselves
    const tint = mesh.instanceColor ? new THREE.Color().fromArray(mesh.instanceColor.array) : old.color;
    const colour = tint.getHexString();
    const coated = !!mesh.userData.coat;
    const key = `${old.uuid} ${surfaceOf(colour)} ${coated}`;
    if (!swapped.has(key)) swapped.set(key, physical(old, colour, coated));
    mesh.material = swapped.get(key);
  });
}
