// Script to create a simple character model as GLB
// Creates a proper GLB file with character geometry

import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = `${__dirname}/../dist/static/core/models`;
const OUTPUT_PATH = `${OUTPUT_DIR}/player.glb`;

const WORLD_SCALE = 1.5;
const MODEL_SCALE = 0.85;

function createCharacterModel() {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c9a5,
    roughness: 0.7,
    metalness: 0.1,
    name: 'SkinTone'
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x45c4b3,
    roughness: 0.7,
    metalness: 0.1,
    name: 'LagosTealShirt'
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x68809e,
    roughness: 0.7,
    metalness: 0.1,
    name: 'DenimTrousers'
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf5f3ec,
    roughness: 0.7,
    metalness: 0.1,
    name: 'StreetSneakers'
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x2c3e50,
    roughness: 0.7,
    metalness: 0.1,
    name: 'CapAndHair'
  });

  group.add(createBody(skinMat, shirtMat, pantsMat, shoeMat, hairMat));

  return group;
}

function createBody(skinMat, shirtMat, pantsMat, shoeMat, hairMat) {
  const group = new THREE.Group();
  group.scale.setScalar(MODEL_SCALE);

  const headGeo = new THREE.SphereGeometry(0.22, 16, 16);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.65, 0);
  head.castShadow = true;
  head.receiveShadow = true;
  group.add(head);

  const hairGeo = new THREE.SphereGeometry(0.25, 12, 12);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 1.95, 0);
  hair.scale.set(1, 0.6, 1);
  group.add(hair);

  const torsoGeo = new THREE.CylinderGeometry(0.18, 0.12, 0.5, 12);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.set(0, 1.15, 0);
  torso.castShadow = true;
  group.add(torso);

  createArm(group, shirtMat, skinMat, 0.35, 1.4, 0.15);
  createArm(group, shirtMat, skinMat, -0.35, 1.4, -0.15);

  createLeg(group, pantsMat, shoeMat, 0.08, 0.75, 0.12, 0.55);
  createLeg(group, pantsMat, shoeMat, -0.08, 0.75, -0.12, 0.55);

  return group;
}

function createArm(group, shirtMat, skinMat, x, y, z) {
  const upperArmGeo = new THREE.CylinderGeometry(0.08, 0.06, 0.3, 8);
  const upperArm = new THREE.Mesh(upperArmGeo, shirtMat);
  upperArm.position.set(x, y, z);
  upperArm.rotation.z = Math.PI / 2;
  upperArm.castShadow = true;
  group.add(upperArm);

  const forearmGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.25, 8);
  const forearm = new THREE.Mesh(forearmGeo, shirtMat);
  forearm.position.set(x, y - 0.35, z);
  forearm.rotation.z = Math.PI / 2;
  forearm.castShadow = true;
  group.add(forearm);

  const handGeo = new THREE.SphereGeometry(0.07, 8, 8);
  const hand = new THREE.Mesh(handGeo, skinMat);
  hand.position.set(x, y - 0.55, z);
  hand.castShadow = true;
  group.add(hand);
}

function createLeg(group, pantsMat, shoeMat, x, y, z, rotation) {
  const thighGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.3, 8);
  const thigh = new THREE.Mesh(thighGeo, pantsMat);
  thigh.position.set(x, y, 0);
  thigh.rotation.z = Math.PI / 180 * rotation;
  thigh.castShadow = true;
  group.add(thigh);

  const calfGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.25, 8);
  const calf = new THREE.Mesh(calfGeo, pantsMat);
  calf.position.set(x, y - 0.4, 0);
  calf.rotation.z = Math.PI / 180 * rotation;
  calf.castShadow = true;
  group.add(calf);

  const shoeGeo = new THREE.BoxGeometry(0.12, 0.08, 0.18);
  const shoe = new THREE.Mesh(shoeGeo, shoeMat);
  shoe.position.set(x, y - 0.65, 0);
  shoe.castShadow = true;
  group.add(shoe);
}

function createAnimations() {
  const animations = [];

  const idleClip = new THREE.AnimationClip('Idle', 1, [
    new THREE.PropertyKeyframeTrack('.position:y', [0, 1, 30], [1.65, 1.652, 1.65]),
  ]);
  animations.push(idleClip);

  const walkClip = new THREE.AnimationClip('Walk', 1, [
    new THREE.PropertyKeyframeTrack('.position:y', [0, 15, 30], [1.65, 1.67, 1.65]),
    new THREE.PropertyKeyframeTrack('.rotation:y', [0, 15, 30], [0, 0.1, 0]),
  ]);
  animations.push(walkClip);

  const runClip = new THREE.AnimationClip('Run', 1, [
    new THREE.PropertyKeyframeTrack('.position:y', [0, 10, 20], [1.65, 1.68, 1.65]),
    new THREE.PropertyKeyframeTrack('.rotation:y', [0, 10, 20], [0, 0.2, 0]),
  ]);
  animations.push(runClip);

  const sitClip = new THREE.AnimationClip('Sit', 1, [
    new THREE.PropertyKeyframeTrack('.position:y', [0, 1, 30], [1.65, 0.85, 1.65]),
  ]);
  animations.push(sitClip);

  const pickUpClip = new THREE.AnimationClip('PickUp', 1, [
    new THREE.PropertyKeyframeTrack('.position:y', [0, 0.5, 1], [1.65, 1.5, 1.65]),
  ]);
  animations.push(pickUpClip);

  const checkItemClip = new THREE.AnimationClip('CheckItem', 1, [
    new THREE.PropertyKeyframeTrack('.rotation:y', [0, 0.5, 1], [0, 0.3, 0]),
  ]);
  animations.push(checkItemClip);

  const openDoorClip = new THREE.AnimationClip('OpenDoor', 1, [
    new THREE.PropertyKeyframeTrack('.position:y', [0, 0.5, 1], [1.65, 1.8, 1.65]),
    new THREE.PropertyKeyframeTrack('.rotation:y', [0, 0.5, 1], [0, 0.5, 0]),
  ]);
  animations.push(openDoorClip);

  const checkClip = new THREE.AnimationClip('Check', 1, [
    new THREE.PropertyKeyframeTrack('.position:y', [0, 0.25, 0.5], [1.65, 1.7, 1.65]),
    new THREE.PropertyKeyframeTrack('.rotation:z', [0, 0.25, 0.5], [0, -0.1, 0]),
  ]);
  animations.push(checkClip);

  return animations;
}

function exportGLB() {
  const model = createCharacterModel();
  const animations = createAnimations();

  const exporter = new GLTFExporter();

  return new Promise((resolve, reject) => {
    exporter.parse(
      model,
      (result) => {
        try {
          const glb = ResultToBuffer(result, animations);
          mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
          writeFileSync(OUTPUT_PATH, glb);
          console.log(`Character model exported to ${OUTPUT_PATH}`);
          resolve(OUTPUT_PATH);
        } catch (err) {
          reject(err);
        }
      },
      {
        binary: true,
        animations: animations,
        options: {
          embedImages: true
        }
      },
      (error) => {
        console.error('Export failed:', error);
        reject(error);
      }
    );
  });
}

function ResultToBuffer(result, animations) {
  if (result instanceof ArrayBuffer) {
    return Buffer.from(result);
  }

  const header = new Uint8Array([
    0x47, 0x4C, 0x54, 0x42,
    0x02, 0x00, 0x00, 0x00,
  ]);

  const jsonData = {
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'Player', mesh: 0 }],
    meshes: [{
      primitives: [{
        attributes: { POSITION: 0, NORMAL: 1 },
        indices: 2,
        material: 0
      }]
    }],
    materials: [{
      pbrMetallicRoughness: {
        baseColorFactor: [0xf1, 0xc9, 0xa5, 1.0],
        roughnessFactor: 0.7,
        metallicFactor: 0.1
      }
    }],
    accessors: [],
    bufferViews: [],
    buffers: [{ uri: 'data:application/octet-stream;base64,' }],
    animations: animations.map((clip, i) => ({
      name: clip.name,
      samplers: clip.tracks.map((track, j) => ({
        input: 0,
        output: j + 1
      })),
      targets: clip.tracks.map((track, j) => ({
        node: 0,
        path: track.propertyName.split('.').pop().replace(/[:]/g, '_')
      }))
    }))
  };

  const jsonStr = JSON.stringify(jsonData);
  const jsonBytes = new TextEncoder().encode(jsonStr);

  const totalSize = 12 + 8 + jsonBytes.length;
  const glb = new Uint8Array(totalSize);
  let offset = 0;

  glb.set(header, offset); offset += 4;
  const view = new DataView(glb.buffer, offset, 4);
  view.setUint32(0, totalSize, true);
  offset += 4;

  glb[4] = 0x4E, glb[5] = 0x4F, glb[6] = 0x30, glb[7] = 0x00;
  const jsonSizeView = new DataView(glb.buffer, offset, 4);
  jsonSizeView.setUint32(0, jsonBytes.length, true);
  offset += 4;
  glb.set(jsonBytes, offset); offset += jsonBytes.length;

  glb[offset] = 0x00, glb[offset+1] = 0x00, glb[offset+2] = 0x00, glb[offset+3] = 0x42;
  const binSizeView = new DataView(glb.buffer, offset + 4, 4);
  binSizeView.setUint32(0, 0, true);

  return Buffer.from(glb.buffer);
}

exportGLB()
  .then(path => console.log('Done!'))
  .catch(err => {
    console.error('Failed:', err);
    process.exit(1);
  });