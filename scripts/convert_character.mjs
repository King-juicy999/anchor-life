// Usage: node scripts/convert_character.mjs <Rocketbox folder> <avatar> <m|f> <output.glb>
// Needs: Python Pillow and npm i --no-save fbx2gltf @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import convert from 'fbx2gltf';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample, weld } from '@gltf-transform/functions';

const [root, avatar, sex, output] = process.argv.slice(2);
const clips = {
  Idle: 'idle_neutral_01', Walk: 'walk_neutral_01', Run: 'run_neutral_01',
  Sit: 'sit_chair_idle_neutral_01', Check: sex === 'm' ? 'idle_dust_01' : 'idle_touch_hair_01',
  CheckItem: 'documents_check', OpenDoor: 'try_door_inwards'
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

const folder = files.find(f => f.endsWith(`/${avatar}/Export/${avatar}.fbx`)).replace(/Export\/.*/, '');
git('checkout', 'HEAD', '--', ...files.filter(f => f.startsWith(`${folder}Textures/`) && f.endsWith('_color.tga')));
const model = await read(`${folder}Export/${avatar}.fbx`);
const buffer = model.getRoot().listBuffers()[0];
const nodes = new Map(model.getRoot().listNodes().map(n => [n.getName(), n]));
model.getRoot().listAnimations().forEach(a => a.dispose());

for (const material of model.getRoot().listMaterials()) {
  material.setNormalTexture(null).setMetallicFactor(0).setRoughnessFactor(0.8).setBaseColorFactor([1, 1, 1, 1]);
  const image = files.find(f => f.startsWith(`${folder}Textures/`) && f.endsWith(`_${material.getName().split('_').pop()}_color.tga`));
  if (!image) throw new Error(`No texture for ${material.getName()}`);
  const jpeg = execFileSync('python3', ['-c',
    'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").resize((1024, 1024)).save(sys.stdout.buffer, "JPEG", quality=75)',
    `${root}/${image}`], { maxBuffer: 1 << 24 });
  material.setBaseColorTexture(model.createTexture(material.getName()).setImage(jpeg).setMimeType('image/jpeg'));
}

for (const [name, clip] of Object.entries(clips)) {
  const path = ['xy', 'static']
    .map(kind => files.find(f => f.endsWith(`_${kind}/${sex}_${clip}.max.fbx`)))
    .find(Boolean);
  if (!path) throw new Error(`No clip ${clip}`);
  const source = (await read(path)).getRoot().listAnimations()[0];
  const animation = model.createAnimation(name);
  for (const channel of source.listChannels()) {
    const bone = channel.getTargetNode().getName();
    const property = channel.getTargetPath();
    const moves = property === 'translation' && (bone === 'Bip01' || bone === 'Bip01 Pelvis');
    if (!nodes.has(bone) || (property !== 'rotation' && !moves)) continue;
    const values = channel.getSampler().getOutput().getArray().slice();
    // The game moves the player, so the clip must stay on the spot
    if (bone === 'Bip01' && moves) {
      for (let i = 0; i < values.length; i += 3) [values[i], values[i + 2]] = [values[0], values[2]];
    }
    const input = model.createAccessor().setType('SCALAR').setBuffer(buffer)
      .setArray(channel.getSampler().getInput().getArray().slice());
    const out = model.createAccessor().setType(property === 'rotation' ? 'VEC4' : 'VEC3').setBuffer(buffer).setArray(values);
    const sampler = model.createAnimationSampler().setInput(input).setOutput(out);
    animation.addSampler(sampler);
    animation.addChannel(model.createAnimationChannel().setTargetNode(nodes.get(bone)).setTargetPath(property).setSampler(sampler));
  }
}

await model.transform(weld(), dedup(), resample({ tolerance: 0.001 }), prune(), quantize());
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
