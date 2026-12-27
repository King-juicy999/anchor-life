// Plays both sports without a screen and checks the rules
import * as THREE from '../node_modules/three/build/three.module.js';
import { readFileSync } from 'node:fs';
import { createSportsPlay, createPoser, SPORTS, SKILLS, JUMP_PEAK } from '../core/static/core/ui/sportsPlay.js';
import { COURT, PITCH } from '../core/static/core/world/areas/sports.js';
import { WORLD_SCALE as S } from '../core/static/core/ui/config.js';

let passed = 0;
let failed = 0;
const report = (ok, message) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${message}`);
  if (ok) passed++; else failed++;
};
const court = SPORTS.basketball.start;
const spot = SPORTS.football.start;
const east = Math.PI / 2;

const newGame = () => {
  const messages = [];
  const play = createSportsPlay(THREE, new THREE.Group(), { random: () => 0.5, notify: m => messages.push(m) });
  const player = { position: new THREE.Vector3(), rotation: { y: 0 } };
  const run = (seconds, state = {}) => { for (let t = 0; t < seconds - 1e-9; t += 1 / 60) play.update(1 / 60, player, state); };
  const said = text => messages.some(m => m.includes(text));
  return { play, player, messages, said, run };
};
// Picks the ball up where it lies, then walks player and ball to a spot, facing a way
const take = (g, sport, x, z, way = east) => {
  const ball = g.play.balls[sport];
  g.player.position.set(ball.pos.x, 0, ball.pos.z);
  g.run(0.2);
  g.player.position.set(x, 0, z);
  g.player.rotation.y = way;
  g.run(0.5);
};
const hold = (g, kind, seconds) => {
  g.play.press(kind, g.player);
  g.run(seconds);
  g.play.release(kind, g.player);
};

// Basketball: a free throw range shot at the east ring
const hoopX = (COURT.maxX - 1.575 * 1.2) * S;
const range = hoopX - 4 * S;
const shoot = (seconds, way = east) => {
  const g = newGame();
  take(g, 'basketball', range, court.z, way);
  hold(g, 'shoot', seconds);
  g.run(3);
  return g;
};
report(shoot(JUMP_PEAK).play.score.basketball === 2, 'basketball: facing the ring and letting go at the top scores');
report(shoot(0.22).play.score.basketball === 0, 'basketball: letting go too early comes up short');
report(shoot(0.8).play.score.basketball === 0, 'basketball: letting go too late misses');
report(shoot(JUMP_PEAK, east + 0.6).play.score.basketball === 0, 'basketball: facing away from the ring misses');
{
  const g = shoot(1.2);
  report(g.said('Travelling') && g.play.score.basketball === 0, 'basketball: landing with the ball is travelling');
}
{
  const g = newGame();
  take(g, 'basketball', range, court.z);
  hold(g, 'shoot', 0.08);
  g.run(1);
  report(g.play.gathered && g.play.balls.basketball.held, 'basketball: a tap is a pump fake and picks up the dribble');
  report(!g.play.skill(1, g.player) && g.said('Double dribble'), 'basketball: no dribbling again after picking it up');
}
{
  const g = newGame();
  take(g, 'basketball', court.x, court.z);
  g.run(25);
  report(g.said('Shot clock'), 'basketball: 24 seconds and the ball is lost');
}
{
  const g = newGame();
  take(g, 'basketball', court.x, court.z);
  g.player.position.z = (COURT.maxZ + 0.5) * S;
  g.run(0.1);
  report(g.said('Out of bounds') && !g.play.balls.basketball.held, 'basketball: stepping over the line is out');
}
{
  const g = newGame();
  take(g, 'basketball', hoopX - 2.5 * S, court.z);
  g.run(0.1, { moving: true, sprinting: true });
  g.play.press('shoot', g.player);
  report(g.play.move?.name === 'dunk', 'basketball: sprinting at the ring gives a dunk');
  g.run(2.5);
  report(g.play.score.basketball === 2 && g.said('Slam dunk'), 'basketball: the dunk scores');
}
{
  const g = newGame();
  take(g, 'basketball', hoopX - 2.5 * S, court.z);
  g.run(0.1, { moving: true });
  g.play.press('shoot', g.player);
  report(g.play.move?.name === 'layup', 'basketball: jogging in close gives a layup');
}
for (const [sport, x, z] of [['basketball', court.x, court.z], ['football', spot.x + 20, spot.z]]) {
  const g = newGame();
  take(g, sport, x, z);
  const worked = SKILLS[sport].every((entry, i) => {
    const started = g.play.skill(i + 1, g.player);
    g.run(1.2);
    g.player.position.set(x, 0, z);
    g.player.rotation.y = east;
    g.run(0.3);
    const ball = g.play.balls[sport];
    if (!ball.held) take(g, sport, x, z);
    return started;
  });
  report(worked, `${sport}: every skill plays`);
}

// Football
const goalX = PITCH.maxX * S;
{
  const g = newGame();
  take(g, 'football', goalX - 16, spot.z);
  hold(g, 'shoot', 0.3);
  g.run(2);
  report(g.play.score.football === 1, 'football: a shot on target scores');
}
{
  const g = newGame();
  take(g, 'football', goalX - 16, spot.z, east + 0.6);
  hold(g, 'shoot', 0.3);
  g.run(4);
  report(g.play.score.football === 0 && g.said('Goal kick') && g.play.balls.football.restart === 'goalKick', 'football: a shot wide gives a goal kick');
}
{
  const g = newGame();
  take(g, 'football', spot.x, PITCH.maxZ * S - 6, 0);
  hold(g, 'pass', 0.1);
  g.run(4);
  const ball = g.play.balls.football;
  report(g.said('Throw in') && Math.abs(ball.pos.z - PITCH.maxZ * S) < 0.01, 'football: over the touchline gives a throw in from that spot');
  take(g, 'football', ball.pos.x, ball.pos.z, Math.PI);
  hold(g, 'pass', 0.4);
  g.run(1);
  report(!ball.held && !ball.restart, 'football: the throw in puts the ball back in play');
}
{
  const distance = seconds => {
    const g = newGame();
    take(g, 'football', spot.x, spot.z);
    hold(g, 'pass', seconds);
    g.run(4);
    return Math.abs(g.play.balls.football.pos.x - spot.x);
  };
  report(distance(0.9) > distance(0.1) * 1.5, 'football: a held pass goes much farther than a tapped one');
}
report(JSON.parse(readFileSync(new URL('../core/static/core/data/sportsRules.json', import.meta.url))).length >= 12, 'the rules file is in place');
{
  const bone = new THREE.Bone();
  bone.name = 'RightShoulder';
  const model = new THREE.Group();
  model.add(bone);
  const poser = createPoser(THREE, model);
  poser.apply({ weight: 1, hop: 0, bones: { RightShoulder: [-2, 0] } });
  const posed = Math.abs(bone.rotation.x + 2) < 1e-6;
  poser.restore();
  report(posed && Math.abs(bone.rotation.x) < 1e-6, 'poses are laid over the walk and taken off again');

// The hand has to land on the ball, with the elbow bending to get it there
{
  const rig = new THREE.Group();
  const [upper, fore, palm] = ['UpperArm', 'Forearm', 'Hand'].map(part => Object.assign(new THREE.Bone(), { name: `Bip01_R_${part}` }));
  upper.position.set(0, 1.4, 0);
  fore.position.set(0, -0.3, 0);
  palm.position.set(0, -0.25, 0);
  rig.add(upper);
  upper.add(fore);
  fore.add(palm);
  const ball = new THREE.Vector3(0.1, 1.1, 0.35);
  createPoser(THREE, rig).apply({ weight: 1, hop: 0, bones: {}, hands: [['R', ball]] });
  report(palm.getWorldPosition(new THREE.Vector3()).distanceTo(ball) < 0.01, 'the hand reaches the ball');
}
}

console.log(`\nResults: ${passed}/${passed + failed} tests passed`);
if (failed) process.exit(1);

// Auto shooting faces the hoop for the player, and a basket counts towards their skill
{
  const sports = createSportsPlay(THREE, new THREE.Scene(), { random: () => 0.5 });
  let earned = 0;
  sports.coach = { level: 0, auto: true, scored: points => { earned += points; } };
  const ball = sports.balls.basketball;
  const player = { position: new THREE.Vector3(ball.pos.x, 0, ball.pos.z), rotation: { y: 0 } };
  const run = seconds => { for (let t = 0; t < seconds; t += 1 / 60) sports.update(1 / 60, player, {}); };
  run(0.1);
  sports.press('shoot', player);
  run(JUMP_PEAK);
  sports.release('shoot', player);
  run(3);
  report(earned > 0 && Math.abs(Math.abs(player.rotation.y) - Math.PI / 2) < 0.1, 'auto shooting faces the hoop and scores');
}
