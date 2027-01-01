// What a student wears: the choices, saving them on this device and putting them on a model.
import * as THREE from 'three';

export const PARTS = {
  top: ['Top', { own: 'My tee', corporate: 'Corporate shirt', senator: 'Senator', ankara: 'Ankara', polo: 'Striped top' }],
  topColour: ['Top colour', ['#f5f3ec', '#9ec5e8', '#16254a', '#7b1f2b', '#1f6f50', '#1c1c1c']],
  bottom: ['Trousers or skirt', { own: 'My jeans', plain: 'Corporate', baggy: 'Baggy', cargo: 'Baggy cargo' }],
  bottomColour: ['Trouser colour', ['#1c1c1c', '#3d5a80', '#8a7a55', '#4a4e57', '#16254a', '#d8ccb0']],
  shoeColour: ['Shoes', ['#1c1c1c', '#f5f3ec', '#5a3a22', '#c0392b']]
};

export function loadLook() {
  try { return JSON.parse(localStorage.getItem('look')) || {}; } catch { return {}; }
}

export function saveLook(look) {
  try { localStorage.setItem('look', JSON.stringify(look)); } catch { /* storage is blocked */ }
  window.dispatchEvent(new CustomEvent('lookchange', { detail: look }));
}

export function loadCharacter() {
  try { return localStorage.getItem('character') === 'female' ? 'female' : 'male'; } catch { return 'male'; }
}

// The model as it was loaded, so clothes can be changed again and again
const originals = new WeakMap();
// The last clothes drawn for each model, so the fitting room and the player share the work
const drawn = new WeakMap();

function dress(mesh, map, names, look) {
  const key = JSON.stringify(look);
  if (drawn.get(map)?.key !== key) drawn.set(map, { key, texture: texture(mesh, map.image, names, look) });
  return drawn.get(map).texture;
}

// Which piece of clothing covers a point, from the bone that moves it most
function region(bone) {
  if (/Foot|Toe/.test(bone)) return 'shoe';
  if (/Thigh|Calf|Pelvis/.test(bone)) return 'bottom';
  // Both students come with long sleeves, so every top covers the whole arm
  if (/Spine|Clavicle|UpperArm|Forearm/.test(bone)) return 'top';
  return '';
}

// How far up the body a point is, from 0 at the soles to 1 at the top of the head
function height(geometry, i) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  // The Rocketbox files stand along z
  return (geometry.attributes.position.getZ(i) - min.z) / (max.z - min.z);
}

function boneNames(mesh) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  return Array.from({ length: skinIndex.count }, (_, i) => {
    let best = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
    const name = mesh.skeleton.bones[skinIndex.getComponent(i, best)].name;
    // Trouser ends hang from the foot bones too: anything above the shoe counts as leg
    return /Foot/.test(name) && height(mesh.geometry, i) > 0.085 ? 'Calf' : name;
  });
}

// One square of fabric, repeated over the piece
function fabric(style, colour) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  pen.fillStyle = colour;
  pen.fillRect(0, 0, 64, 64);
  pen.fillStyle = 'rgba(255,255,255,0.35)';
  if (style === 'corporate') for (let x = 0; x < 64; x += 8) pen.fillRect(x, 0, 1, 64);
  if (style === 'polo') for (let y = 0; y < 64; y += 16) pen.fillRect(0, y, 64, 6);
  if (style === 'ankara') {
    for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) {
      for (const [radius, ink] of [[14, '#f2a900'], [9, colour], [4, '#d7462b']]) {
        pen.fillStyle = ink;
        pen.beginPath();
        pen.arc(x, y, radius, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  return canvas;
}

// Paints the chosen clothes over the model's own texture, keeping its folds and shadows
function texture(mesh, image, names, look) {
  const { width, height } = image;
  const canvas = () => Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true });
  const base = canvas();
  base.drawImage(image, 0, 0);
  const pixels = base.getImageData(0, 0, width, height);
  const uv = mesh.geometry.attributes.uv;
  const index = mesh.geometry.index;
  const pieces = [
    ['top', look.top !== 'own' && look.top, look.topColour || '#f5f3ec'],
    ['bottom', look.bottom !== 'own' && look.bottom, look.bottomColour || '#1c1c1c'],
    ['shoe', look.shoeColour && 'plain', look.shoeColour]
  ];
  for (const [piece, style, colour] of pieces) {
    if (!style) continue;
    const pen = canvas();
    pen.fillStyle = pen.strokeStyle = pen.createPattern(fabric(style, colour), 'repeat');
    pen.lineWidth = 2;
    for (let i = 0; i < index.count; i += 3) {
      const corners = [0, 1, 2].map(k => index.getX(i + k));
      if (corners.filter(c => region(names[c]) === piece).length < 2) continue;
      pen.beginPath();
      for (const c of corners) pen.lineTo(uv.getX(c) * width, uv.getY(c) * height);
      pen.closePath();
      pen.fill();
      pen.stroke();
    }
    const cloth = pen.getImageData(0, 0, width, height).data;
    const data = pixels.data;
    const light = i => (data[i] + data[i + 1] + data[i + 2]) / 3;
    let total = 0, count = 0;
    for (let i = 0; i < data.length; i += 4) if (cloth[i + 3] > 128) { total += light(i); count++; }
    const average = total / count || 128;
    for (let i = 0; i < data.length; i += 4) {
      if (cloth[i + 3] <= 128) continue;
      const shade = Math.min(1.35, Math.max(0.55, 0.45 + 0.55 * light(i) / average));
      for (let k = 0; k < 3; k++) data[i + k] = cloth[i + k] * shade;
    }
  }
  base.putImageData(pixels, 0, 0);
  const map = new THREE.CanvasTexture(base.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 8;
  return map;
}

// Widens the trouser legs, more toward the ankle
function loose(geometry, names) {
  const wide = geometry.clone();
  const position = wide.attributes.position;
  const normal = wide.attributes.normal;
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const reach = Math.max(size.x, size.y, size.z);
  // Points that share a place move together, so seams do not split open
  const key = i => [position.getX(i), position.getY(i), position.getZ(i)].map(v => v.toFixed(4)).join();
  const keys = names.map((_, i) => key(i));
  const outward = new Map();
  keys.forEach((k, i) => outward.set(k, (outward.get(k) || new THREE.Vector3()).add(new THREE.Vector3().fromBufferAttribute(normal, i))));
  names.forEach((bone, i) => {
    const amount = /Calf/.test(bone) ? 0.017 : /Thigh/.test(bone) ? 0.01 : 0;
    if (!amount) return;
    const way = outward.get(keys[i]).clone().setLength(amount * reach);
    position.setXYZ(i, position.getX(i) + way.x, position.getY(i) + way.y, position.getZ(i) + way.z);
  });
  return wide;
}

// keep: many people wear this same outfit, so it is painted once and shared
const shared = new Map();

export function paint(body, look = {}, keep = false) {
  body.traverse(mesh => {
    if (!mesh.isSkinnedMesh || !mesh.material.name.endsWith('_body') || !mesh.material.map) return;
    if (!originals.has(mesh)) originals.set(mesh, { map: mesh.material.map, geometry: mesh.geometry, names: boneNames(mesh) });
    const original = originals.get(mesh);
    // Already wearing this: nothing to draw again
    if (original.look === JSON.stringify(look)) return;
    original.look = JSON.stringify(look);
    const { map, geometry, names } = original;
    if (mesh.material.map !== map && !mesh.material.map.userData.shared) mesh.material.map.dispose();
    if (mesh.geometry !== geometry) mesh.geometry.dispose();
    const dressed = look.shoeColour || (look.top && look.top !== 'own') || (look.bottom && look.bottom !== 'own');
    const key = map.uuid + original.look;
    const painted = !dressed ? map : (keep && shared.get(key)) || dress(mesh, map, names, look);
    if (keep && dressed) {
      painted.userData.shared = true;
      shared.set(key, painted);
    }
    mesh.material.map = painted;
    mesh.geometry = look.bottom === 'baggy' || look.bottom === 'cargo' ? loose(geometry, names) : geometry;
    mesh.material.needsUpdate = true;
  });
}
