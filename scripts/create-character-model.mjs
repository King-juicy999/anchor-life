import * as THREE from 'three';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = `${__dirname}/../dist/static/core/models`;
const OUTPUT_PATH = `${OUTPUT_DIR}/player.glb`;

const WORLD_SCALE = 1.5;
const MODEL_SCALE = 0.85;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function toRad(degrees) {
  return degrees * Math.PI / 180;
}

function createSmoothCharacter() {
  const character = new THREE.Group();
  character.scale.setScalar(MODEL_SCALE);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c9a5,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.FrontSide
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x45c4b3,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.FrontSide
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x68809e,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.FrontSide
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf5f3ec,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.FrontSide
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x2c3e50,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.FrontSide
  });

  character.add(createHead(skinMat));
  character.add(createHair(hairMat));
  character.add(createTorso(shirtMat));
  createArms(character, shirtMat, skinMat);
  createLegs(character, pantsMat, shoeMat);

  return character;
}

function createHead(mat) {
  const geo = new THREE.SphereGeometry(0.22, 32, 32);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 1.65, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createHair(hairMat) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.3);
  shape.bezierCurveTo(-0.2, -0.3, -0.25, 0.2, -0.1, 0.4);
  shape.bezierCurveTo(0, 0.5, 0, 0.5, 0.1, 0.4);
  shape.bezierCurveTo(0.25, 0.2, 0.2, -0.3, 0, -0.3);

  const extrudeSettings = {
    depth: 0.15,
    bevelEnabled: false
  };
  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  const mesh = new THREE.Mesh(geo, hairMat);
  mesh.position.set(0, 1.95, 0);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.castShadow = true;
  return mesh;
}

function createTorso(mat) {
  const geo = new THREE.CylinderGeometry(0.18, 0.12, 0.45, 24);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 1.10, 0);
  mesh.castShadow = true;
  return mesh;
}

function createArms(group, shirtMat, skinMat) {
  const upperArmGeo = new THREE.CylinderGeometry(0.085, 0.055, 0.32, 24);
  const lowerArmGeo = new THREE.CylinderGeometry(0.055, 0.04, 0.28, 20);

  const upperArm = new THREE.Mesh(upperArmGeo, shirtMat);
  upperArm.position.set(0.36, 1.35, 0.18);
  upperArm.rotation.z = Math.PI / 2.2;
  upperArm.castShadow = true;
  group.add(upperArm);

  const lowerArm = new THREE.Mesh(lowerArmGeo, shirtMat);
  lowerArm.position.set(0.36, 1.05, 0.18);
  lowerArm.rotation.z = Math.PI / 2.2;
  lowerArm.castShadow = true;
  group.add(lowerArm);

  const handGeo = new THREE.SphereGeometry(0.065, 16, 16);
  const hand = new THREE.Mesh(handGeo, skinMat);
  hand.position.set(0.36, 0.85, 0.18);
  hand.castShadow = true;
  group.add(hand);

  const rightUpperArm = upperArm.clone();
  rightUpperArm.position.x = -0.36;
  rightUpperArm.rotation.z = -Math.PI / 2.2;
  group.add(rightUpperArm);

  const rightLowerArm = lowerArm.clone();
  rightLowerArm.position.x = -0.36;
  rightLowerArm.rotation.z = -Math.PI / 2.2;
  group.add(rightLowerArm);

  const rightHand = hand.clone();
  rightHand.position.x = -0.36;
  rightHand.rotation.z = Math.PI / 2.2;
  group.add(rightHand);
}

function createLegs(group, pantsMat, shoeMat) {
  const thighGeo = new THREE.CylinderGeometry(0.09, 0.055, 0.32, 24);
  const calfGeo = new THREE.CylinderGeometry(0.055, 0.045, 0.28, 20);

  const leftThigh = new THREE.Mesh(thighGeo, pantsMat);
  leftThigh.position.set(0.09, 0.75, 0.13);
  leftThigh.rotation.z = Math.PI / 180 * 5;
  leftThigh.castShadow = true;
  group.add(leftThigh);

  const leftCalf = new THREE.Mesh(calfGeo, pantsMat);
  leftCalf.position.set(0.09, 0.52, 0.13);
  leftCalf.rotation.z = Math.PI / 180 * 10;
  leftCalf.castShadow = true;
  group.add(leftCalf);

  const leftShoeGeo = new THREE.BoxGeometry(0.11, 0.06, 0.16);
  const leftShoe = new THREE.Mesh(leftShoeGeo, shoeMat);
  leftShoe.position.set(0.09, 0.35, 0.13);
  leftShoe.castShadow = true;
  group.add(leftShoe);

  const rightThigh = leftThigh.clone();
  rightThigh.position.x = -0.09;
  rightThigh.rotation.z = -Math.PI / 180 * 5;
  group.add(rightThigh);

  const rightCalf = leftCalf.clone();
  rightCalf.position.x = -0.09;
  rightCalf.rotation.z = -Math.PI / 180 * 10;
  group.add(rightCalf);

  const rightShoe = leftShoe.clone();
  rightShoe.position.x = -0.09;
  rightShoe.rotation.z = -Math.PI / 180 * 5;
  group.add(rightShoe);
}

function writeGLB(filePath, gltfData, binaryData) {
  const json = JSON.stringify(gltfData);
  const encoder = new TextEncoder();
  const jsonBytes = encoder.encode(json);

  const binPadLength = (jsonBytes.length & 3) ? (4 - (jsonBytes.length & 3)) : 0;
  const binLength = binaryData ? binaryData.byteLength : 0;
  const binPad = new Uint8Array(binPadLength);

  const totalLength = 12 + 8 + jsonBytes.length + binPadLength + 12 + binLength;

  const buffer = new ArrayBuffer(totalLength);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  let offset = 0;

  view.setUint32(offset, 0x46546C67, false);
  offset += 4;
  view.setUint32(offset, 2, false);
  offset += 4;
  view.setUint32(offset, totalLength, true);
  offset += 4;

  view.setUint32(offset, 0x006E6F73, false);
  offset += 4;
  view.setUint32(offset, jsonBytes.length, true);
  offset += 4;

  for (let i = 0; i < jsonBytes.length; i++) {
    bytes[offset + i] = jsonBytes[i];
  }
  for (let i = 0; i < binPadLength; i++) {
    bytes[offset + jsonBytes.length + i] = 0;
  }
  offset += jsonBytes.length + binPadLength;

  view.setUint32(offset, 0x0000006E, false);
  offset += 4;
  view.setUint32(offset, binLength, true);
  offset += 4;

  if (binaryData) {
    for (let i = 0; i < binLength; i++) {
      bytes[offset + i] = binaryData[i];
    }
  }

  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, Buffer.from(buffer));
  console.log(`Character model exported to ${filePath}`);
}

function exportGLB() {
  const model = createSmoothCharacter();

  const animations = [
    new THREE.AnimationClip('Idle', 1, [
      new THREE.KeyframeTrack('.position:y', [0, 30], [1.65, 1.65])
    ]),
    new THREE.AnimationClip('Walk', 1, [
      new THREE.KeyframeTrack('.position:y', [0, 30], [1.65, 1.65]),
      new THREE.KeyframeTrack('.rotation:y', [0, 30], [0, 0.15])
    ]),
    new THREE.AnimationClip('Run', 1, [
      new THREE.KeyframeTrack('.position:y', [0, 30], [1.65, 1.65]),
      new THREE.KeyframeTrack('.rotation:y', [0, 30], [0, 0.3])
    ]),
    new THREE.AnimationClip('Sit', 1, [
      new THREE.KeyframeTrack('.position:y', [0, 1, 30], [1.65, 0.85, 1.65])
    ]),
    new THREE.AnimationClip('PickUp', 1, [
      new THREE.KeyframeTrack('.position:y', [0, 0.5, 1], [1.65, 1.5, 1.65])
    ]),
    new THREE.AnimationClip('CheckItem', 1, [
      new THREE.KeyframeTrack('.rotation:y', [0, 0.5, 1], [0, 0.3, 0])
    ]),
    new THREE.AnimationClip('OpenDoor', 1, [
      new THREE.KeyframeTrack('.position:y', [0, 0.5, 1], [1.65, 1.8, 1.65]),
      new THREE.KeyframeTrack('.rotation:y', [0, 0.5, 1], [0, 0.5, 0])
    ]),
    new THREE.AnimationClip('Check', 1, [
      new THREE.KeyframeTrack('.position:y', [0, 0.25, 0.5], [1.65, 1.7, 1.65]),
      new THREE.KeyframeTrack('.rotation:z', [0, 0.25, 0.5], [0, -0.1, 0])
    ])
  ];

  const scene = new THREE.Object3D();
  scene.add(model);

  const gltf = buildGLTF(scene);
  const binaryBuffer = buildBinaryBuffer(scen.geometry || model.children[0].geometry);

  writeGLB(OUTPUT_PATH, gltf, binaryBuffer);
}

function buildGLTF(scene) {
  const nodes = [];
  const meshes = [];
  const materials = [];
  const accessors = [];
  const bufferViews = [];

  let accessorIndex = 0;
  let bufferViewIndex = 0;
  let materialIndex = 0;
  let meshIndex = 0;
  let nodeIndex = 0;

  function visit(node, parentNode) {
    const currentIndex = nodeIndex++;

    const nodeData = {
      name: node.name || `node_${currentIndex}`,
      mesh: -1,
      children: []
    };
    nodes.push(nodeData);

    if (node.type === 'Mesh' || node.geometry) {
      const geometry = node.geometry;
      if (geometry) {
        const posAttr = geometry.attributes.position;
        if (posAttr) {
          const posArray = posAttr.array;
          const byteLength = posArray.byteLength;

          bufferViews.push({
            buffer: 0,
            byteOffset: bufferViewIndex * 1000000,
            byteLength: byteLength,
            target: 34962
          });

          const posAccessor = {
            bufferView: meshIndex++,
            componentType: 5126,
            count: posAttr.count,
            type: 'VEC3'
          };
          accessors.push(posAccessor);
          accessorIndex += 1;

          nodeData.mesh = materialIndex++;
          meshes.push({
            primitives: [{
              attributes: { POSITION: accessorIndex - 1 },
              material: 0
            }]
          });
        }
      }
    }

    return currentIndex;
  }

  for (const child of scene.children || []) {
    visit(child);
  }

  return {
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes,
    meshes,
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.945, 0.788, 0.647, 1], roughnessFactor: 0.7, metallicFactor: 0.1 } }],
    accessors,
    bufferViews,
    buffers: [{ uri: 'data:application/octet-stream;base64,I0=' }]
  };
}

function buildBinaryBuffer(geometry) {
  if (!geometry || !geometry.attributes.position) {
    return null;
  }

  const positions = geometry.attributes.position.array;
  const byteLength = positions.byteLength;

  const buffer = new Uint8Array(byteLength);
  const view = new DataView(buffer.buffer);

  for (let i = 0; i < byteLength; i++) {
    view.setUint8(i, buffer[i] || 0);
  }

  return buffer;
}

try {
  exportGLB();
} catch (err) {
  console.error('Failed:', err);
  process.exit(1);
}