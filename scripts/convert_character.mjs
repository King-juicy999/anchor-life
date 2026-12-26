// Usage: node scripts/convert_character.mjs <Rocketbox folder> <avatar> <m|f> <output.glb> [head donor avatar]
// Needs: Python numpy and Pillow, and npm i --no-save three fbx2gltf @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import convert from 'fbx2gltf';
import { Matrix4, Vector3 } from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample, weld } from '@gltf-transform/functions';

const [root, avatar, sex, output, donor] = process.argv.slice(2);
const clips = {
  Idle: ['idle_neutral_01', 'idle_look_around_01'], Walk: 'walk_neutral_01', Run: 'run_neutral_01',
  Sit: 'sit_chair_idle_neutral_01', Check: sex === 'm' ? ['idle_dust_01'] : ['idle_touch_hair_01', 'idle_finger nail_01'],
  CheckItem: 'documents_check', OpenDoor: 'try_door_inwards',
  Wave: 'wave_01', Talk: 'gestic_talk_neutral_01', Clap: 'claphands_01'
};
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

function git(...args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
}

const files = git('ls-tree', '-r', '--name-only', 'HEAD').split('\n');

async function read(path) {
  git('checkout', 'HEAD', '--', path);
  const glb = await convert(`${root}/${path}`, `/tmp/${path.split('/').pop()}.glb`, ['--binary']);
  return io.read(glb);
}

const folderOf = name => files.find(f => f.endsWith(`/${name}/Export/${name}.fbx`)).replace(/Export\/.*/, '');

async function load(name) {
  const folder = folderOf(name);
  git('checkout', 'HEAD', '--', ...files.filter(f => f.startsWith(`${folder}Textures/`) && f.endsWith('_color.tga')));
  return { folder, document: await read(`${folder}Export/${name}.fbx`) };
}

function texture(folder, material, tone) {
  const suffix = `_${material.getName().split('_').pop()}_color.tga`;
  const image = files.find(f => f.startsWith(`${folder}Textures/`) && f.endsWith(suffix));
  if (!image) throw new Error(`No texture for ${material.getName()}`);
  return execFileSync('python3', [`${import.meta.dirname}/character_texture.py`, `${root}/${image}`, ...(tone ? [`${root}/${tone}`] : [])],
    { maxBuffer: 1 << 24 });
}

const { folder, document: model } = await load(avatar);
const head = donor && await load(donor);
const headColour = head && files.find(f => f.startsWith(`${head.folder}Textures/`) && f.endsWith('_head_color.tga'));
const buffer = model.getRoot().listBuffers()[0];
const nodes = new Map(model.getRoot().listNodes().map(n => [n.getName(), n]));
model.getRoot().listAnimations().forEach(a => a.dispose());

function dress(material, from, tone) {
  material.setNormalTexture(null).setMetallicFactor(0).setRoughnessFactor(0.8).setBaseColorFactor([1, 1, 1, 1]);
  material.setBaseColorTexture(model.createTexture(material.getName()).setImage(texture(from, material, tone)).setMimeType('image/jpeg'));
}

const isHead = primitive => /head|opacity/.test(primitive.getMaterial().getName());

// Moves the donor's head onto this body: each vertex is carried from the donor's bind pose into ours
function swapHead() {
  const skin = model.getRoot().listSkins()[0];
  const donorSkin = head.document.getRoot().listSkins()[0];
  const names = skin.listJoints().map(j => j.getName());
  const donorNames = donorSkin.listJoints().map(j => j.getName());
  const bind = (s, i) => new Matrix4().fromArray(s.getInverseBindMatrices().getElement(i, []));
  const carry = donorNames.map((n, i) => names.includes(n)
    ? bind(skin, names.indexOf(n)).invert().multiply(bind(donorSkin, i))
    : null);
  const mesh = model.getRoot().listMeshes().find(m => m.listPrimitives().some(isHead));
  mesh.listPrimitives().filter(isHead).forEach(p => p.dispose());

  for (const source of head.document.getRoot().listMeshes().flatMap(m => m.listPrimitives()).filter(isHead)) {
    const material = model.createMaterial(source.getMaterial().getName()).setDoubleSided(true);
    if (/opacity/.test(material.getName())) material.setAlphaMode('MASK');
    dress(material, head.folder);
    const primitive = model.createPrimitive().setMaterial(material);
    const copy = (accessor, array) => model.createAccessor().setType(accessor.getType()).setBuffer(buffer)
      .setNormalized(accessor.getNormalized()).setArray(array || accessor.getArray().slice());
    if (source.getIndices()) primitive.setIndices(copy(source.getIndices()));
    for (const name of source.listSemantics()) primitive.setAttribute(name, copy(source.getAttribute(name)));
    const position = primitive.getAttribute('POSITION');
    const joints = primitive.getAttribute('JOINTS_0');
    const weights = primitive.getAttribute('WEIGHTS_0');
    for (let v = 0; v < position.getCount(); v++) {
      const at = new Vector3().fromArray(position.getElement(v, []));
      const moved = new Vector3();
      const used = joints.getElement(v, []);
      const share = weights.getElement(v, []);
      const mapped = used.map((j, k) => {
        if (!share[k]) return 0;
        if (!carry[j]) throw new Error(`Body has no bone ${donorNames[j]}`);
        moved.addScaledVector(at.clone().applyMatrix4(carry[j]), share[k]);
        return names.indexOf(donorNames[j]);
      });
      position.setElement(v, moved.toArray());
      joints.setElement(v, mapped);
    }
    mesh.addPrimitive(primitive);
  }
}

for (const material of model.getRoot().listMaterials()) dress(material, folder, !/head|opacity/.test(material.getName()) && headColour);
if (head) swapHead();

for (const [name, clip] of Object.entries(clips)) {
  const animation = model.createAnimation(name);
  const tracks = new Map();
  let start = 0;
  for (const part of [clip].flat()) {
    const path = ['xy', 'static']
      .map(kind => files.find(f => f.endsWith(`_${kind}/${sex}_${part}.max.fbx`)))
      .find(Boolean);
    if (!path) throw new Error(`No clip ${part}`);
    let length = 0;
    for (const channel of (await read(path)).getRoot().listAnimations()[0].listChannels()) {
      const bone = channel.getTargetNode().getName();
      const property = channel.getTargetPath();
      const moves = property === 'translation' && (bone === 'Bip01' || bone === 'Bip01 Pelvis');
      if (!nodes.has(bone) || (property !== 'rotation' && !moves)) continue;
      const times = channel.getSampler().getInput().getArray();
      const values = channel.getSampler().getOutput().getArray().slice();
      // The game moves the player, so the clip must stay on the spot
      if (bone === 'Bip01' && moves) {
        for (let i = 0; i < values.length; i += 3) [values[i], values[i + 2]] = [values[0], values[2]];
      }
      const track = tracks.get(`${bone}|${property}`) || { bone, property, times: [], values: [] };
      tracks.set(`${bone}|${property}`, track);
      // Long captures are cut to keep the file small
      const kept = times.filter(t => t <= 12).length;
      track.times.push(...Array.from(times.subarray(0, kept), t => start + t));
      track.values.push(...values.subarray(0, kept * values.length / times.length));
      length = Math.max(length, times[kept - 1]);
    }
    start += length + 0.1;
  }
  for (const { bone, property, times, values } of tracks.values()) {
    const input = model.createAccessor().setType('SCALAR').setBuffer(buffer).setArray(new Float32Array(times));
    const out = model.createAccessor().setType(property === 'rotation' ? 'VEC4' : 'VEC3').setBuffer(buffer).setArray(new Float32Array(values));
    const sampler = model.createAnimationSampler().setInput(input).setOutput(out);
    animation.addSampler(sampler);
    animation.addChannel(model.createAnimationChannel().setTargetNode(nodes.get(bone)).setTargetPath(property).setSampler(sampler));
  }
}

// The game poses bones by their old names, turning them about the model's own axes.
// Each name is a pivot squared to the model, so those poses work on this skeleton unchanged.
const pivots = {
  Spine: 'Bip01 Spine1', LeftShoulder: 'Bip01 R UpperArm', RightShoulder: 'Bip01 L UpperArm',
  LeftHip: 'Bip01 R Thigh', RightHip: 'Bip01 L Thigh', LeftKnee: 'Bip01 R Calf', RightKnee: 'Bip01 L Calf'
};

// Stand in the idle pose first, so the pivots are squared with the arms down
for (const channel of model.getRoot().listAnimations().find(a => a.getName() === 'Idle').listChannels()) {
  const first = channel.getSampler().getOutput().getElement(0, []);
  if (channel.getTargetPath() === 'rotation') channel.getTargetNode().setRotation(first);
  else channel.getTargetNode().setTranslation(first);
}

const skin = model.getRoot().listSkins()[0];
const added = [];
for (const [name, boneName] of Object.entries(pivots)) {
  const bone = nodes.get(boneName);
  const parent = bone.getParentNode();
  const [x, y, z, w] = parent.getWorldRotation();
  const square = model.createNode(`${name}Square`).setTranslation(bone.getTranslation()).setRotation([-x, -y, -z, w]);
  const pivot = model.createNode(name);
  const restore = model.createNode(`${name}Restore`).setRotation([x, y, z, w]);
  parent.removeChild(bone);
  parent.addChild(square);
  square.addChild(pivot);
  pivot.addChild(restore);
  restore.addChild(bone.setTranslation([0, 0, 0]));
  added.push(pivot);
}

// Hips carries the whole figure, for hops
const scene = model.getRoot().listScenes()[0];
const hips = model.createNode('Hips');
for (const child of scene.listChildren()) hips.addChild(child);
scene.addChild(hips);
added.push(hips);

// Listed as joints so that three.js loads them as bones
const matrices = skin.getInverseBindMatrices();
const identity = new Matrix4().elements;
matrices.setArray(new Float32Array([...matrices.getArray(), ...added.flatMap(() => identity)]));
added.forEach(node => skin.addJoint(node));

await model.transform(weld(), dedup(), resample({ tolerance: 0.004 }), prune(), quantize());
// Rotations as 16 bit numbers keep the file under 2 MB
for (const animation of model.getRoot().listAnimations()) {
  for (const sampler of animation.listSamplers()) {
    const values = sampler.getOutput();
    if (values.getType() === 'VEC4' && values.getArray() instanceof Float32Array) {
      values.setArray(Int16Array.from(values.getArray(), v => Math.round(v * 32767))).setNormalized(true);
    }
  }
}
await io.write(output, model);

const triangles = model.getRoot().listMeshes().flatMap(m => m.listPrimitives())
  .reduce((sum, p) => sum + (p.getIndices() || p.getAttribute('POSITION')).getCount() / 3, 0);
console.log(output, triangles, 'triangles', model.getRoot().listTextures().length, 'textures');
