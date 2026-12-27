// Playing basketball and football: who has the ball, how it flies, the rules, and the body poses.
// Nothing is aimed or timed for the player: the ball goes where they face, as hard as they play it.
// Positions are in game units (campus metres times WORLD_SCALE).
import { WORLD_SCALE as S } from './config.js';
import { COURT, CAGE, PITCH, COURT_SCALE as K } from '../world/areas/sports.js';

const GRAVITY = 9.8 * S;
const RIM_Y = 3.05 * S;
const RIM_R = 0.23 * S;
const GOAL_HALF = 3.66 * S;
const GOAL_HEIGHT = 2.44 * S;
const BODY = 1.48;                     // used when a player has no scale of its own

// World units for one metre of this player's body, so a short player holds the ball lower
const sizeOf = player => player.scale?.y || BODY;
export const JUMP_PEAK = 0.45;         // seconds from pressing R to the top of a jump shot
const JUMP_TOO_LATE = 0.9;             // still holding the ball at landing
const LAYUP_REACH = 1.1;               // metres from the ring where a layup is let go
const CATCH = 0.18;                    // seconds for a caught ball to settle into the hands
const PASS_STEPS = 0.9;                // seconds you may run while winding up a pass, about two steps

// The model's bone names are mirrored: the bone called LeftShoulder is the player's right arm
const R_ARM = 'LeftShoulder';
const L_ARM = 'RightShoulder';
const R_LEG = 'LeftHip';
const L_LEG = 'RightHip';

const scaled = a => ({ minX: a.minX * S, maxX: a.maxX * S, minZ: a.minZ * S, maxZ: a.maxZ * S });
const middle = a => ({ x: (a.minX + a.maxX) / 2, z: (a.minZ + a.maxZ) / 2 });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const inside = (a, p, edge = 0) => p.x >= a.minX + edge && p.x <= a.maxX - edge && p.z >= a.minZ + edge && p.z <= a.maxZ - edge;
const angleBetween = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const court = scaled(COURT);
const cage = scaled(CAGE);
const pitch = scaled(PITCH);
const HOOPS = [[court.minX, 1], [court.maxX, -1]].map(([line, into]) =>
  ({ x: line + into * 1.575 * K * S, z: middle(court).z, board: line + into * 1.2 * K * S, into }));
const GOALS = [[pitch.minX, 1], [pitch.maxX, -1]].map(([x, into]) => ({ x, z: middle(pitch).z, into }));

export const SPORTS = {
  basketball: { area: cage, start: middle(court), radius: 0.19, color: 0xd9691e, seam: 0x2b1a0e, walls: cage, bounce: 0.74, roll: 0.7 },
  football: {
    area: { minX: pitch.minX - 2.5 * S, maxX: pitch.maxX + 2.5 * S, minZ: pitch.minZ - 2 * S, maxZ: pitch.maxZ + 2 * S },
    start: middle(pitch), radius: 0.18, color: 0xf4f4f4, seam: 0x1b1b1b,
    walls: { minX: pitch.minX - 2.3 * S, maxX: pitch.maxX + 2.3 * S, minZ: pitch.minZ - 1.8 * S, maxZ: pitch.maxZ + 1.8 * S },
    bounce: 0.55, roll: 0.55
  }
};

// Skills on the number keys, with how long each takes
export const SKILLS = {
  basketball: [
    ['crossover', 'Crossover', 0.45], ['betweenLegs', 'Between the legs', 0.55], ['behindBack', 'Behind the back', 0.55],
    ['spin', 'Spin move', 0.65], ['hesitation', 'Hesitation', 0.6], ['stepBack', 'Step back', 0.5]
  ],
  football: [
    ['stepover', 'Stepover', 0.55], ['dragBack', 'Drag back turn', 0.6], ['roulette', 'Roulette', 0.7],
    ['ballRoll', 'Ball roll', 0.5], ['rainbow', 'Rainbow flick', 0.8]
  ]
};

const LENGTHS = {
  layup: 0.95, dunk: 1.15, chestPass: 0.4, longPass: 0.6, pumpFake: 0.45, shot: 0.75, pass: 0.45,
  lofted: 0.65, throwIn: 0.6, cheer: 1.6, land: 0.5
};
// The moment in each move, from 0 to 1, when the ball leaves the player
const RELEASE = { layup: 0.6, dunk: 0.62, chestPass: 0.45, longPass: 0.55, shot: 0.48, pass: 0.45, lofted: 0.5, throwIn: 0.55 };

export const makeBall = (THREE, spec) => {
  const ball = new THREE.Group();
  const skin = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 16, 12), new THREE.MeshLambertMaterial({ color: spec.color }));
  ball.add(skin);
  const seam = new THREE.MeshBasicMaterial({ color: spec.seam });
  for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, spec.radius * 0.05, 4, 24), seam);
    band.rotation.set(x, y, 0);
    ball.add(band);
  }
  return ball;
};

export function createSportsPlay(THREE, scene, { random = Math.random, notify = () => {} } = {}) {
  const balls = {};
  for (const [name, spec] of Object.entries(SPORTS)) {
    const mesh = makeBall(THREE, spec);
    mesh.position.set(spec.start.x, spec.radius, spec.start.z);
    scene.add(mesh);
    balls[name] = { mesh, pos: mesh.position, vel: new THREE.Vector3() };
  }
  const score = { basketball: 0, football: 0 };
  let here = null;       // the sport area the player is standing in
  let move = null;       // the move being played: { sport, name, time, length, released, power }
  let charge = null;     // a button being held: { kind, time }
  let gathered = false;  // the basketball dribble has been picked up
  let hand = 1;          // dribbling hand: 1 right, -1 left
  let clock = 0;
  let dribble = 0;     // where the dribble is in its bounce
  let stance = 1;      // how far the knees are bent, eased between standing and moving
  let held = 0;          // seconds of possession, for the shot clock
  let moving = false;
  let sprinting = false;
  let link = null;     // set during a team match, when the ball is shared
  let body = null;     // the player, kept so the pose can put the hands on the ball
  let caught = null;   // where the ball was when it was caught, while it settles
  const speed = { x: 0, z: 0, from: null };   // how fast the player is going
  let practice = false;

  let coach = { level: 0, auto: false, scored() {} };
  // Seconds either side of the top of the jump that still count as good timing
  const forgiveness = () => 0.07 + coach.level * 0.006 + (coach.auto ? 0.1 : 0);

  const clearBall = ball => Object.assign(ball, { held: false, shot: null, resetIn: 0, wait: 0, net: null, restart: null, outIn: 0, fromThrow: false, dead: false });
  Object.values(balls).forEach(clearBall);

  const drop = () => { move = null; charge = null; gathered = false; held = 0; };
  const place = (name, x, z) => {
    const ball = balls[name];
    ball.pos.set(x, SPORTS[name].radius, z);
    ball.vel.set(0, 0, 0);
    clearBall(ball);
  };
  const reset = name => place(name, SPORTS[name].start.x, SPORTS[name].start.z);

  const begin = (name, extra = {}, length = LENGTHS[name]) => { move = { sport: here, name, time: 0, length, released: false, running: moving, ...extra }; };
  const facing = player => ({ x: Math.sin(player.rotation.y), z: Math.cos(player.rotation.y) });
  const nearestHoop = p => HOOPS.reduce((best, h) =>
    (Math.hypot(h.x - p.x, h.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z) ? h : best));
  // How far the player is turned away from a spot, in radians
  const offAngle = (player, x, z) => angleBetween(player.rotation.y, Math.atan2(x - player.position.x, z - player.position.z));

  const violation = (name, text, x, z) => {
    notify(text);
    drop();
    if (x === undefined) reset(name); else place(name, x, z);
    balls[name].wait = 1.2;
  };

  const throwBall = (ball, x, y, z) => {
    ball.held = false;
    ball.wait = 0.45;
    ball.vel.set(x, y, z);
    gathered = false;
    held = 0;
  };

  // R held down is a shot, T held down is a pass. Letting go plays it.
  const press = (kind, player) => {
    if (!here || move || charge || !balls[here].held) return false;
    const restart = balls[here].restart;
    if (here === 'football') {
      charge = { kind, time: 0 };
      return true;
    }
    if (kind === 'shoot' && !gathered) {
      const hoop = nearestHoop(player.position);
      const distance = Math.hypot(hoop.x - player.position.x, hoop.z - player.position.z);
      const attacking = moving && Math.abs(offAngle(player, hoop.x, hoop.z)) < 0.6 && !restart;
      const inFront = (player.position.x - hoop.x) * hoop.into > 0.2;
      if (attacking && sprinting && distance < 3.4 * S && inFront) { begin('dunk', { hoop }); return true; }
      if (attacking && distance < 3 * S) { begin('layup', { hoop }); return true; }
    }
    if (kind === 'shoot') gathered = true;
    charge = { kind, time: 0 };
    return true;
  };

  const release = (kind, player) => {
    if (!charge || charge.kind !== kind) return false;
    const { time } = charge;
    charge = null;
    if (here === 'football') {
      if (balls.football.restart === 'throwIn') begin('throwIn', { power: clamp(time / 0.8, 0.15, 1) });
      else if (kind === 'shoot') begin('shot', { power: clamp(time / 0.8, 0.2, 1) });
      else if (time < 0.25) begin('pass', { power: 0.3 });
      else begin('lofted', { power: clamp(time / 1, 0.3, 1) });
    } else if (kind === 'pass') {
      begin(time < 0.25 ? 'chestPass' : 'longPass', { power: clamp(time, 0.25, 1) });
    } else if (time < 0.16) {
      begin('pumpFake');
    } else {
      jumpShot(player, time);
      begin('land', { from: time });
    }
    return true;
  };

  // Where the ball goes depends on range, on which way the player faces and on when they let go
  const jumpShot = (player, time) => {
    const ball = balls.basketball;
    const p = player.position;
    const hoop = nearestHoop(p);
    const dir = facing(player);
    ball.pos.set(p.x + dir.x * 0.3, p.y + 2.2 * sizeOf(player), p.z + dir.z * 0.3);
    const distance = Math.hypot(hoop.x - ball.pos.x, hoop.z - ball.pos.z);
    const metres = distance / S;

    // A few degrees either way is forgiven; past that the shot goes wide
    const off = offAngle(player, hoop.x, hoop.z);
    const wide = Math.sign(off) * Math.max(0, Math.abs(off) - 0.14 - coach.level * 0.012);
    const towards = Math.atan2(hoop.x - ball.pos.x, hoop.z - ball.pos.z);
    const aim = Math.abs(off) > 0.9 ? player.rotation.y : towards + wide * 0.7;

    // Early comes up short, late goes long
    const early = time - JUMP_PEAK;
    const timing = Math.sign(early) * Math.max(0, Math.abs(early) - forgiveness()) * (1 + metres * 0.45) * S;
    const steady = 1 - coach.level * 0.05;
    const scatter = steady * (random() - 0.5) * 2 * (0.018 * metres + (moving ? 0.22 : 0)) * S;
    const sideways = steady * (random() - 0.5) * 2 * (0.012 * metres + (moving ? 0.12 : 0)) * S;
    const length = Math.max(0.5, distance + timing + scatter);

    const tx = ball.pos.x + Math.sin(aim) * length + Math.cos(aim) * sideways;
    const tz = ball.pos.z + Math.cos(aim) * length - Math.sin(aim) * sideways;
    const flight = 0.75 + metres * 0.06;
    throwBall(ball, (tx - ball.pos.x) / flight,
      (RIM_Y - ball.pos.y + 0.5 * GRAVITY * flight * flight) / flight,
      (tz - ball.pos.z) / flight);
    const corner = Math.abs(p.z - hoop.z) > 6.6 * K * S;
    // A badly timed shot comes off the glass too hard to drop
    ball.shot = { points: corner || Math.hypot(hoop.x - p.x, hoop.z - p.z) > 6.75 * K * S ? 3 : 2, hard: Math.abs(timing) > 0.5 * S };
    ball.dead = (p.x - hoop.board) * hoop.into < 0;       // shot from behind the backboard
  };

  // The ball leaves the player part of the way through a move
  const launch = player => {
    const ball = balls[move.sport];
    const dir = facing(player);
    const p = player.position;
    const spread = (random() - 0.5) * (sprinting ? 0.09 : 0.04);
    const x = Math.sin(player.rotation.y + spread);
    const z = Math.cos(player.rotation.y + spread);
    const power = move.power;
    if (move.name === 'chestPass' || move.name === 'longPass') {
      const long = move.name === 'longPass';
      // It leaves from the hands and carries the run with it, so nobody runs into their own pass
      const fast = long ? 13 + power * 9 : 14;
      throwBall(ball, x * fast + speed.x, long ? 4.5 + power * 3 : 2, z * fast + speed.z);
    } else if (move.name === 'layup') {
      const { hoop } = move;
      const made = random() < 0.9;
      const tx = hoop.x + (made ? 0 : RIM_R + 0.2);
      const flight = 0.6;
      throwBall(ball, (tx - ball.pos.x) / flight,
        (RIM_Y - ball.pos.y + 0.5 * GRAVITY * flight * flight) / flight, (hoop.z - ball.pos.z) / flight);
      ball.shot = { points: 2 };
    } else if (move.name === 'dunk') {
      ball.pos.set(move.hoop.x, RIM_Y + 0.15, move.hoop.z);
      throwBall(ball, 0, -5, 0);
      ball.shot = { points: 2, dunk: true };
    } else if (move.name === 'throwIn') {
      ball.pos.set(p.x + dir.x * 0.5, p.y + 1.9, p.z + dir.z * 0.5);
      const speed = 8 + power * 9;
      throwBall(ball, x * speed, 3 + power * 2, z * speed);
      ball.restart = null;
      ball.fromThrow = true;
    } else {
      ball.pos.set(p.x + dir.x * 0.7, p.y + SPORTS.football.radius, p.z + dir.z * 0.7);
      const [speed, lift] = move.name === 'shot' ? [14 + power * 18, 0.8 + power * power * 9]
        : move.name === 'lofted' ? [11 + power * 13, 5 + power * 6] : [13, 0.4];
      throwBall(ball, x * speed, lift, z * speed);
      ball.restart = null;
      ball.fromThrow = false;
    }
  };

  const skill = (number, player) => {
    if (!here || move || charge || !balls[here].held || balls[here].restart) return false;
    const entry = SKILLS[here][number - 1];
    if (!entry) return false;
    if (practice) gathered = false;
    if (gathered) {
      notify('Double dribble: you have picked the ball up, so shoot or pass');
      return false;
    }
    const [name, label, length] = entry;
    begin(name, { from: player.rotation.y, hand, turned: 0, stepped: 0 }, length);
    notify(label);
    return true;
  };

  // Skills that turn or shift the player as they go
  const steerSkill = (player, dt) => {
    const t = move.time / move.length;
    if (move.name === 'spin' || move.name === 'roulette') {
      player.rotation.y = move.from + smooth(t) * Math.PI * 2;
    } else if (move.name === 'dragBack' && t > 0.3) {
      player.rotation.y = move.from + smooth((t - 0.3) / 0.6) * Math.PI;
    } else if (move.name === 'stepBack' || move.name === 'ballRoll') {
      const total = move.name === 'stepBack' ? 1.3 : 1.0;
      const by = smooth(t) * total - move.stepped;
      move.stepped += by;
      const dir = facing(player);
      const [x, z] = move.name === 'stepBack' ? [-dir.x, -dir.z] : [dir.z, -dir.x];
      player.position.x += x * by;
      player.position.z += z * by;
    } else if (move.name === 'layup') {
      const { hoop } = move;
      const towards = Math.atan2(hoop.x - player.position.x, hoop.z - player.position.z);
      player.rotation.y += angleBetween(towards, player.rotation.y) * Math.min(1, 10 * dt);
      const gap = Math.hypot(hoop.x - player.position.x, hoop.z - player.position.z);
      const left = (RELEASE.layup - t) * move.length;
      if (left > 0 && gap > LAYUP_REACH * S) {
        const part = (gap - LAYUP_REACH * S) / gap * Math.min(1, dt / left);
        player.position.x += (hoop.x - player.position.x) * part;
        player.position.z += (hoop.z - player.position.z) * part;
      }
    } else if (move.name === 'dunk' && t < 0.62) {
      const spot = { x: move.hoop.x + move.hoop.into * 0.45, z: move.hoop.z };
      const pull = Math.min(1, dt / Math.max(0.02, (0.62 - t) * move.length));
      player.position.x += (spot.x - player.position.x) * pull;
      player.position.z += (spot.z - player.position.z) * pull;
    }
  };

  const cheer = (sport, text) => {
    notify(text);
    if (here === sport && !balls[sport].held) { charge = null; move = { sport, name: 'cheer', time: 0, length: LENGTHS.cheer, released: true }; }
  };

  // Out of play: the ball is left where the game restarts from
  const footballOut = ball => {
    const r = SPORTS.football.radius;
    if (ball.pos.z < pitch.minZ - r || ball.pos.z > pitch.maxZ + r) {
      const z = ball.pos.z < pitch.minZ ? pitch.minZ : pitch.maxZ;
      ball.restart = 'throwIn';
      ball.spot = { x: clamp(ball.pos.x, pitch.minX, pitch.maxX), z };
      notify('Throw in');
    } else {
      const goal = ball.pos.x < pitch.minX ? GOALS[0] : GOALS[1];
      ball.restart = 'goalKick';
      ball.spot = { x: goal.x + goal.into * 5.5 * S, z: goal.z + (ball.pos.z < goal.z ? -9.16 : 9.16) * S };
      notify('Goal kick');
    }
    ball.outIn = 1.3;
  };

  const flyBall = (name, ball, dt) => {
    const spec = SPORTS[name];
    const before = ball.pos.clone();
    ball.vel.y -= GRAVITY * dt;
    ball.pos.addScaledVector(ball.vel, dt);

    if (ball.pos.y < spec.radius) {
      ball.pos.y = spec.radius;
      if (ball.vel.y < -1.5) ball.vel.y *= -spec.bounce; else ball.vel.y = 0;
      const slow = Math.exp(-spec.roll * dt);
      ball.vel.x *= slow;
      ball.vel.z *= slow;
      if (name === 'basketball') ball.shot = null;
    }

    if (name === 'basketball') {
      for (const hoop of HOOPS) {
        const crossed = (before.x - hoop.board) * (ball.pos.x - hoop.board) <= 0 && before.x !== ball.pos.x;
        if (crossed && Math.abs(ball.pos.z - hoop.z) < 0.9 * S && ball.pos.y > 2.9 * S && ball.pos.y < 3.95 * S) {
          ball.pos.x = before.x;
          ball.vel.x *= -0.6;
          if (ball.shot?.hard) ball.vel.set(ball.vel.x * 2, Math.abs(ball.vel.y) * 0.5 + 4, ball.vel.z);
        }
        if (before.y >= RIM_Y && ball.pos.y < RIM_Y) {
          const off = Math.hypot(ball.pos.x - hoop.x, ball.pos.z - hoop.z);
          if (off < RIM_R) {
            ball.vel.set(0, -2, 0);
            if (ball.shot && !ball.dead && (!link || link.attack === HOOPS.indexOf(hoop))) {
              link?.scored(ball.shot.points);
              score.basketball += ball.shot.points;
              coach.scored(ball.shot.points);
              cheer(name, ball.shot.dunk ? 'Slam dunk! 2 points' : `Basket! ${ball.shot.points} points`);
              ball.shot = null;
            }
          } else if (off < RIM_R + spec.radius) {
            ball.pos.y = RIM_Y;
            ball.vel.y = Math.abs(ball.vel.y) * 0.45;
            ball.vel.x = ball.vel.x * 0.4 + (ball.pos.x - hoop.x) * 6;
            ball.vel.z = ball.vel.z * 0.4 + (ball.pos.z - hoop.z) * 6;
          }
        }
      }
    } else if (!ball.resetIn && !ball.outIn && !ball.restart) {
      for (const goal of GOALS) {
        // Posts and crossbar send it back
        const atLine = (before.x - goal.x) * (ball.pos.x - goal.x) <= 0 && before.x !== ball.pos.x;
        if (!atLine) continue;
        const post = Math.abs(Math.abs(ball.pos.z - goal.z) - GOAL_HALF) < spec.radius + 0.1 && ball.pos.y < GOAL_HEIGHT + spec.radius;
        const bar = Math.abs(ball.pos.y - GOAL_HEIGHT) < spec.radius + 0.1 && Math.abs(ball.pos.z - goal.z) < GOAL_HALF;
        if (post || bar) {
          ball.pos.x = before.x;
          ball.vel.x *= -0.6;
          notify(post ? 'Off the post!' : 'Off the bar!');
        }
      }
      // The whole ball has to be past the line
      for (const goal of GOALS) {
        const past = (goal.x - ball.pos.x) * goal.into;
        const was = (goal.x - before.x) * goal.into;
        if (was <= spec.radius && past > spec.radius && Math.abs(ball.pos.z - goal.z) < GOAL_HALF && ball.pos.y < GOAL_HEIGHT && !ball.fromThrow) {
          score.football += 1;
          ball.resetIn = 3;
          ball.net = goal;
          cheer(name, 'Goal!');
        }
      }
      if (!ball.resetIn && !inside(pitch, ball.pos, -spec.radius)) footballOut(ball);
    }

    // The net holds a scored ball inside the goal
    if (name === 'football' && ball.resetIn && ball.net) {
      const back = ball.net.x - ball.net.into * 2 * S;
      if ((ball.pos.x - back) * ball.net.into < spec.radius) {
        ball.pos.x = back + ball.net.into * spec.radius;
        ball.vel.set(0, Math.min(0, ball.vel.y), 0);
      }
      ball.pos.z = clamp(ball.pos.z, ball.net.z - GOAL_HALF, ball.net.z + GOAL_HALF);
      return;
    }

    const walls = spec.walls;
    for (const [axis, min, max] of [['x', walls.minX, walls.maxX], ['z', walls.minZ, walls.maxZ]]) {
      if (ball.pos[axis] < min || ball.pos[axis] > max) {
        ball.pos[axis] = clamp(ball.pos[axis], min, max);
        ball.vel[axis] *= -0.5;
      }
    }
  };

  // Where the ball sits while the player has it
  const carry = (name, ball, player, dt) => {
    const f = facing(player);
    const right = { x: -f.z, z: f.x };
    const p = player.position;
    const r = SPORTS[name].radius;
    // A spot given as distance ahead, distance to the right and height
    const at = (ahead, side, height) => ball.pos.set(p.x + f.x * ahead + right.x * side, p.y + height, p.z + f.z * ahead + right.z * side);
    const t = move ? move.time / move.length : 0;
    const hop = move ? poseFor(move).hop : 0;

    if (name === 'football') {
      if (ball.restart === 'throwIn') {
        const back = move?.name === 'throwIn' || charge ? -0.2 : 0.3;
        at(back, 0, move?.name === 'throwIn' || charge ? 2.1 : 1.0);
        return;
      }
      if (move?.name === 'rainbow') {
        const u = smooth((t - 0.15) / 0.7);
        at(-0.5 + u * 1.8, 0, r + Math.sin(u * Math.PI) * 2.6);
      } else if (move?.name === 'dragBack') {
        at(0.65 - Math.sin(Math.min(1, t / 0.35) * Math.PI / 2) * 0.35, 0, r);
      } else if (move?.name === 'roulette') {
        at(0.45, Math.sin(t * Math.PI * 2) * 0.25, r);
      } else if (move?.name === 'stepover') {
        at(0.65, 0, r);
      } else {
        const reach = move || charge ? 0.55 : 0.6 + (moving ? 0.25 * Math.abs(Math.sin(clock * 7)) : 0);
        const before = ball.pos.clone();
        const follow = 1 - Math.exp(-18 * dt);
        ball.pos.set(before.x + (p.x + f.x * reach - before.x) * follow, p.y + r, before.z + (p.z + f.z * reach - before.z) * follow);
        ball.mesh.rotation.x += Math.hypot(ball.pos.x - before.x, ball.pos.z - before.z) / r;
        ball.mesh.rotation.y = player.rotation.y;
      }
      return;
    }

    // From here on distances are in metres of the player's body, floor to top of the head about 1.76
    const size = sizeOf(player);
    const floor = r / size;
    const hold = (ahead, across, height) => at(ahead * size, across * size, Math.max(floor, height) * size);
    // The ball hangs a little at the top and comes off the floor sharply
    const bounce = (phase, high) => floor + (1 - (1 - Math.abs(Math.cos(phase))) ** 2) * (high - floor);
    const side = hand * 0.3;
    if (move?.name === 'dunk') hold(0.35, 0.1, 1.2 + smooth(t / 0.55) * 1.05 + hop);
    else if (move?.name === 'layup') hold(0.35, 0.18, 1.2 + smooth((t - 0.1) / 0.45) * 1.05 + hop);
    else if (move?.name === 'pumpFake') hold(0.3, 0, 1.2 + Math.sin(t * Math.PI) * 0.75);
    else if (move?.name === 'chestPass') hold(0.36, 0, 1.25);
    else if (move?.name === 'longPass') hold(0.12, 0, 1.3 + smooth(t / 0.5) * 0.75);
    else if (move?.name === 'crossover') hold(0.42, move.hand * 0.3 * (1 - 2 * smooth(t)), bounce(t * Math.PI, 0.75));
    else if (move?.name === 'betweenLegs') hold(0.3 - smooth(t) * 0.3, move.hand * 0.3 * (1 - 2 * smooth(t)), bounce(t * Math.PI, 0.55));
    else if (move?.name === 'behindBack') hold(0.2 - Math.sin(t * Math.PI) * 0.5, move.hand * 0.36 * (1 - 2 * smooth(t)), 0.8);
    else if (move?.name === 'spin') hold(0.08, side, bounce(t * Math.PI * 2, 0.95));
    else if (move?.name === 'hesitation') hold(0.3, side, t < 0.55 ? 1.0 : bounce(t * Math.PI * 3, 0.9));
    else if (charge?.kind === 'pass') hold(0.3, 0, 1.2 + smooth((charge.time - 0.25) / 0.35) * 0.75);
    else if (charge) hold(0.28, 0, 1.2 + smooth((charge.time - 0.1) / 0.35) * 0.8 + jumpHop(charge.time));
    else if (gathered) hold(0.3, 0, 1.2);
    else hold(0.34, side, bounce(dribble, 0.95 - 0.15 * stance));
    if (caught) {
      caught.time += dt;
      ball.pos.lerpVectors(caught.from, ball.pos.clone(), smooth(caught.time / CATCH));
      if (caught.time >= CATCH) caught = null;
    }
    ball.mesh.rotation.y = player.rotation.y;
  };

  // Where the hands belong while the player has the basketball
  const handsOn = () => {
    const ball = balls.basketball;
    if (!body || !ball.held) return [];
    const size = sizeOf(body);
    const f = facing(body);
    const right = { x: -f.z, z: f.x };
    const r = SPORTS.basketball.radius;
    const spot = (across, up) => new THREE.Vector3(ball.pos.x + right.x * across, ball.pos.y + up, ball.pos.z + right.z * across);
    if (charge || gathered || ['pumpFake', 'chestPass', 'longPass', 'dunk'].includes(move?.name)) {
      return [['R', spot(r, 0)], ['L', spot(-r, 0)]];
    }
    if (move?.name === 'layup') return [['R', spot(0, -r)]];
    // Dribbling: one hand on top of the ball, which stops at the waist while the ball goes on down
    const offset = (ball.pos.x - body.position.x) * right.x + (ball.pos.z - body.position.z) * right.z;
    const top = spot(0, r);
    // The hand rides down with the ball and eases back up, never stopping dead
    top.y = body.position.y + size * (0.82 + 0.16 * Math.cos(dribble) ** 2);
    if (move) top.y = Math.max(top.y, ball.pos.y + r);
    return [[offset >= 0 ? 'R' : 'L', top]];
  };

  const update = (dt, player, state = {}) => {
    clock += dt;
    dribble += dt * (moving ? 8.5 : 6.5);
    stance += ((moving ? 0 : 1) - stance) * Math.min(1, 8 * dt);
    moving = !!state.moving;
    body = player;
    if (speed.from && dt > 0) {
      speed.x = (player.position.x - speed.from.x) / dt;
      speed.z = (player.position.z - speed.from.z) / dt;
    }
    speed.from = { x: player.position.x, z: player.position.z };
    sprinting = !!state.sprinting && moving;
    const p = player.position;
    here = Object.keys(SPORTS).find(name => inside(SPORTS[name].area, p) && p.y < 1) || null;

    // A player with the ball up may turn on the spot to pivot, but not walk
    if (state.steer && (charge || gathered) && !move) {
      player.rotation.y += angleBetween(Math.atan2(state.steer.x, state.steer.z), player.rotation.y) * Math.min(1, 6 * dt);
    }

    if (charge) {
      charge.time += dt;
      // Auto shooting turns the player to the hoop, so only the timing is left to them
      if (coach.auto && here === 'basketball' && charge.kind === 'shoot') {
        const hoop = nearestHoop(player.position);
        player.rotation.y = Math.atan2(hoop.x - player.position.x, hoop.z - player.position.z);
      }
      // Running on with a pass held is travelling
      if (here === 'basketball' && charge.kind === 'pass' && moving && !practice && charge.time > PASS_STEPS) {
        violation('basketball', 'Travelling: pass before your third step');
      }
      // Came down from the jump still holding it
      if (here === 'basketball' && charge?.kind === 'shoot' && charge.time > JUMP_TOO_LATE) {
        if (practice) { charge = null; gathered = false; }
        else violation('basketball', 'Travelling: you landed with the ball');
      }
    }

    if (move) {
      steerSkill(player, dt);
      move.time += dt;
      if (!move.released && RELEASE[move.name] && move.time / move.length >= RELEASE[move.name]) {
        move.released = true;
        launch(player);
      }
      if (move.time >= move.length) {
        if (move.name === 'crossover' || move.name === 'betweenLegs' || move.name === 'behindBack') hand = -move.hand;
        move = null;
        // In free play a pump fake does not end the dribble
        if (practice) gathered = false;
      }
    }

    for (const [name, ball] of Object.entries(balls)) {
      ball.wait = Math.max(0, ball.wait - dt);
      // Someone else has the match ball: follow it, and claim it when it is loose beside you
      if (name === 'basketball' && link && !link.owns) {
        if (ball.held) { ball.held = false; drop(); }
        if (!link.ball) continue;
        ball.pos.set(...link.ball.p);
        const beside = Math.hypot(ball.pos.x - p.x, ball.pos.z - p.z) < 1.1 && ball.pos.y - p.y < 1.9;
        if (link.playing && here === name && beside && !link.ball.held && !ball.wait) {
          link.take();
          ball.wait = 0.5;
        }
        continue;
      }
      if (ball.outIn) {
        ball.outIn -= dt;
        if (ball.outIn <= 0) {
          const { restart, spot } = ball;
          place(name, spot.x, spot.z);
          ball.restart = restart;
          continue;
        }
      }
      if (ball.held) {
        if (here !== name) {
          // Walking off with it is not allowed: it stays behind
          throwBall(ball, 0, 0, 0);
          drop();
          continue;
        }
        carry(name, ball, player, dt);
        held += dt;
        if (name === 'basketball') {
          const airborne = move?.name === 'dunk' || move?.name === 'layup';
          if (practice) held = 0;
          else if (!airborne && !inside(court, p, 0.2)) {
            violation(name, 'Out of bounds', clamp(p.x, court.minX + 0.8, court.maxX - 0.8), clamp(p.z, court.minZ + 0.8, court.maxZ - 0.8));
          } else if (held > 24) {
            violation(name, 'Shot clock violation: 24 seconds');
          }
        } else if (!ball.restart && !move && !inside(pitch, ball.pos, -SPORTS.football.radius)) {
          ball.held = false;
          drop();
          footballOut(ball);
        }
        continue;
      }

      const sleeping = ball.vel.lengthSq() < 0.01 && ball.pos.y <= SPORTS[name].radius + 1e-3;
      if (!sleeping) {
        const steps = Math.max(1, Math.ceil(dt / 0.006));
        for (let i = 0; i < steps; i++) flyBall(name, ball, dt / steps);
        ball.mesh.rotation.x += Math.hypot(ball.vel.x, ball.vel.z) * dt / SPORTS[name].radius;
      }
      // A loose basketball that lands on or past a line is out
      if (name === 'basketball' && !practice && !ball.outIn && ball.pos.y <= SPORTS[name].radius + 1e-3 && !inside(court, ball.pos, 0.05)) {
        ball.outIn = 1.3;
        ball.restart = 'inbound';
        ball.spot = { x: clamp(ball.pos.x, court.minX + 0.8, court.maxX - 0.8), z: clamp(ball.pos.z, court.minZ + 0.8, court.maxZ - 0.8) };
        if (here === name) notify('Out of bounds');
      }
      if (ball.resetIn) {
        ball.resetIn -= dt;
        if (ball.resetIn <= 0) reset(name);
        continue;
      }
      const near = Math.hypot(ball.pos.x - p.x, ball.pos.z - p.z) < 1.1 && ball.pos.y - p.y < (name === 'football' ? 1.0 : 1.9);
      if (here === name && !move && !ball.wait && !ball.outIn && near) {
        ball.held = true;
        ball.shot = null;
        ball.dead = false;
        ball.fromThrow = false;
        ball.vel.set(0, 0, 0);
        gathered = false;
        held = 0;
        if (name === 'basketball') {
          ball.restart = null;
          caught = { from: ball.pos.clone(), time: 0 };
          dribble = 0;
        }
      }
    }
  };

  const status = () => {
    if (!here) return '';
    const ball = balls[here];
    const basket = here === 'basketball';
    const title = basket ? `Basketball  ${score.basketball} points` : `Football  ${score.football} goals`;
    const [shoot, pass] = coach.easy ? ['Space', 'Enter'] : ['R', 'T'];
    let hint = coach.easy ? 'Use the arrows to walk to the ball' : 'Walk to the ball to take it';
    if (ball.held) {
      if (ball.restart === 'throwIn') hint = `Throw in: hold ${shoot} or ${pass}, then let go`;
      else if (coach.easy && charge) hint = charge.kind === 'shoot' ? `Let go of Space${basket ? ' on green' : ''}` : 'Let go of Enter to pass';
      else if (gathered) hint = 'Shoot or pass';
      else if (coach.easy) hint = 'Hold Space to shoot, Enter to pass';
      else hint = `Hold R shoot, T pass, 1 to ${SKILLS[here].length} skills`;
      if (basket && !practice) hint += `  |  clock ${Math.max(0, Math.ceil(24 - held))}`;
    }
    return `${title}  |  ${hint}  |  H for controls and rules`;
  };

  // What other players need in order to see your basketball, or null when there is nothing to show
  const shared = () => {
    const ball = balls.basketball;
    if (here !== 'basketball') return null;
    const pose = view.pose();
    const loose = !link && (ball.held || ball.vel.lengthSq() > 0.01);
    if (!pose && !loose) return null;
    const short = v => +v.toFixed(2);
    return {
      w: short(pose?.weight ?? 0), h: short(pose?.hop ?? 0),
      b: Object.fromEntries(Object.entries(pose?.bones ?? {}).map(([name, turn]) => [name, turn.map(short)])),
      hands: (pose?.hands ?? []).map(([side, at]) => [side, at.toArray().map(short)]),
      ball: loose ? ball.pos.toArray().map(short) : null
    };
  };

  // The hoop the camera should look at, while a shot is being lined up or is in the air
  const aim = () => {
    const ball = balls.basketball;
    if (!coach.auto || here !== 'basketball' || !body) return null;
    return charge?.kind === 'shoot' || ball.shot ? nearestHoop(body.position) : null;
  };

  const view = {
    shared, aim, forgiveness,
    set coach(value) { coach = value; },
    balls, score, update, press, release, skill, status, reset,
    set practice(on) { practice = on; },
    join(match) { link = match; },
    // You now control the match ball
    grab() {
      drop();
      clearBall(balls.basketball);
      balls.basketball.held = true;
    },
    cancel() { charge = null; },
    get move() { return move; },
    get charge() { return charge; },
    get gathered() { return gathered; },
    get here() { return here; },
    // The player stands still while shooting, passing or holding the ball up
    get busy() {
      if (gathered || (charge && here === 'football')) return true;
      return !!move && ['dunk', 'layup', 'pumpFake', 'land', 'shot', 'pass', 'lofted', 'throwIn', 'spin', 'stepBack', 'dragBack', 'roulette', 'rainbow'].includes(move.name);
    },
    // What the body should be doing right now, or null when the normal walk is enough
    pose() {
      const hands = handsOn();
      if (move) return { ...poseFor(move), hands };
      if (charge) {
        if (here === 'football') {
          if (balls.football.restart === 'throwIn') return armsUp(-3.0);
          return { weight: Math.min(1, charge.time * 6), hop: 0, bones: { [R_LEG]: [0.3 + Math.min(0.8, charge.time), 0], [L_ARM]: [-0.6, 0.6], Spine: [-0.1, 0] } };
        }
        if (charge.kind === 'pass') {
          const raise = smooth((charge.time - 0.25) / 0.35);
          return { weight: Math.min(1, charge.time * 8), hop: 0, hands, bones: { [R_ARM]: [-0.7 - raise * 1.8, 0], [L_ARM]: [-0.7 - raise * 1.8, 0] } };
        }
        const bend = Math.sin(clamp(charge.time / 0.25, 0, 1) * Math.PI);
        const lift = -0.8 - smooth((charge.time - 0.1) / 0.35) * 2.0;
        return { weight: Math.min(1, charge.time * 8), hop: charge.kind === 'shoot' ? jumpHop(charge.time) : 0, hands,
          bones: { [R_ARM]: [lift, 0], [L_ARM]: [lift, 0], ...crouch(0.6 * bend), Spine: [0.3 * bend, 0] } };
      }
      if (here === 'basketball' && balls.basketball.held) {
        // Standing still the knees are bent; on the move the legs keep walking or running
        const bend = stance * (gathered ? 0.25 : 0.45);
        const legs = stance > 0.05 ? crouch(bend) : {};
        return { weight: 1, hop: -0.13 * bend, hands, bones: { ...legs, Spine: [gathered ? 0.08 : 0.2, 0] } };
      }
      if (here === 'football' && balls.football.held && balls.football.restart === 'throwIn') return armsUp(-0.9);
      return null;
    }
  };
  return view;
}

// Bent knees: the thighs come forward and the shins fold back under them
const crouch = bend => ({ [R_LEG]: [-bend, 0], [L_LEG]: [-bend, 0], RightKnee: [bend * 1.8, 0], LeftKnee: [bend * 1.8, 0] });

const armsUp = swing => ({ weight: 1, hop: 0, bones: { [R_ARM]: [swing, 0], [L_ARM]: [swing, 0] } });

// Height of a jump shot, in model units, this long after R is pressed
function jumpHop(time) {
  if (time < 0.18) return -0.1 * Math.sin(time / 0.18 * Math.PI);
  const u = (time - JUMP_PEAK) / (JUMP_PEAK - 0.18);
  return Math.max(0, 0.45 * (1 - u * u));
}

// Body poses. Each bone is [swing, sideways]; a negative swing lifts an arm or leg forward.
export function poseFor(move) {
  const { name, time, length } = move;
  const t = clamp(time / length, 0, 1);
  const weight = Math.max(0, Math.min(1, t / 0.12, (1 - t) / 0.18));
  // Goes through the keys [moment, value] smoothly
  const track = keys => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [a, from] = keys[i];
    const [b, to] = keys[i + 1];
    return from + (to - from) * smooth((t - a) / (b - a));
  };
  const wave = n => Math.sin(t * Math.PI * n);
  const pose = (bones, hop = 0, w = weight) => ({ weight: w, hop, bones });
  const both = (swing, out = 0) => ({ [R_ARM]: [swing, -out], [L_ARM]: [swing, out] });
  const legs = (right, left) => ({ [R_LEG]: [right, 0], [L_LEG]: [left, 0] });
  const arm = move.hand < 0 ? L_ARM : R_ARM;
  const other = move.hand < 0 ? R_ARM : L_ARM;

  switch (name) {
    case 'land':
      return pose({ ...both(track([[0, -2.9], [0.5, -2.3], [1, 0]])), ...legs(-0.2, -0.2) },
        jumpHop(move.from + time), Math.max(0, Math.min(1, (1 - t) / 0.3)));
    case 'pumpFake':
      return pose({ ...both(-0.8 - wave(1) * 1.7), Spine: [-wave(1) * 0.12, 0] });
    case 'layup':
      return pose({ [R_ARM]: [track([[0, -0.6], [0.6, -3.05], [1, 0]]), 0], [L_ARM]: [track([[0, -0.6], [0.6, -1.0], [1, 0]]), 0.3],
        ...legs(track([[0, 0.3], [0.2, -0.7], [0.6, -1.4], [0.85, -0.3], [1, 0]]), track([[0, -0.7], [0.2, 0.3], [0.6, 0.35], [0.85, -0.3], [1, 0]])),
        LeftKnee: [track([[0, 0.4], [0.2, 0.3], [0.6, 1.6], [0.85, 0.6], [1, 0]]), 0],
        RightKnee: [track([[0, 0.3], [0.2, 0.8], [0.45, 0.1], [0.85, 0.6], [1, 0]]), 0],
        Spine: [track([[0, 0.2], [0.6, -0.08], [1, 0]]), 0] },
        track([[0, 0], [0.2, -0.1], [0.6, 0.6], [0.92, 0], [1, 0]]));
    case 'dunk':
      return pose({ ...both(track([[0, -0.7], [0.45, -2.9], [0.62, -2.3], [0.75, -2.9], [1, 0]])),
        ...legs(track([[0, -0.6], [0.45, -1.1], [1, 0]]), track([[0, 0.4], [0.45, -0.7], [1, 0]])),
        Spine: [track([[0, 0.2], [0.45, -0.25], [0.65, 0.35], [1, 0]]), 0] },
        track([[0, 0], [0.12, -0.12], [0.55, 1.0], [0.68, 0.95], [0.92, 0], [1, 0]]));
    case 'chestPass':
      return pose({ ...both(track([[0, -0.6], [0.3, -0.35], [0.5, -1.65], [1, -0.4]])),
        Spine: [track([[0, 0.05], [0.3, -0.05], [0.55, 0.3], [1, 0]]), 0], ...(move.running ? {} : legs(0, track([[0, 0], [0.5, -0.45], [1, 0]]))) });
    case 'longPass':
      return pose({ ...both(track([[0, -0.8], [0.45, -3.3], [0.65, -1.3], [1, 0]])),
        Spine: [track([[0, 0], [0.45, -0.25], [0.65, 0.35], [1, 0]]), 0], ...(move.running ? {} : legs(0, track([[0, 0], [0.55, -0.5], [1, 0]]))) });
    case 'throwIn':
      return pose({ ...both(track([[0, -3.0], [0.4, -3.5], [0.6, -1.5], [1, -0.4]])),
        Spine: [track([[0, 0], [0.4, -0.25], [0.65, 0.3], [1, 0]]), 0] });
    case 'shot': case 'pass': case 'lofted': {
      const power = name === 'pass' ? 0.55 : name === 'lofted' ? 0.8 : 1;
      return pose({ [R_LEG]: [track([[0, 0], [0.3, 1.1], [0.55, -1.45], [0.75, -0.9], [1, 0]]) * power, 0],
        [L_LEG]: [track([[0, 0], [0.3, -0.25], [0.6, 0.15], [1, 0]]), 0],
        [L_ARM]: [track([[0, 0], [0.3, -0.9], [0.55, -0.3], [1, 0]]), 0.9 * power],
        [R_ARM]: [track([[0, 0], [0.3, 0.6], [0.55, -0.7], [1, 0]]) * power, -0.5 * power],
        Spine: [track([[0, 0], [0.3, -0.15], [0.55, name === 'lofted' ? -0.2 : 0.35], [1, 0]]) * power, 0] });
    }
    case 'crossover':
      return pose({ [arm]: [-0.5 - wave(1) * 0.2, 0], [other]: [-t * 0.9, 0], Spine: [0.35, 0], ...legs(-0.25 * wave(1), 0.25 * wave(1)) }, -0.12 * wave(1));
    case 'betweenLegs':
      return pose({ [arm]: [-0.35 + wave(1) * 0.3, 0], [other]: [wave(1) * 0.3, 0], Spine: [0.4, 0], ...legs(-0.75 * wave(1), 0.6 * wave(1)) }, -0.16 * wave(1));
    case 'behindBack':
      return pose({ [arm]: [wave(1) * 0.9, 0], [other]: [wave(1) * 0.7, 0], Spine: [0.18, 0], ...legs(-0.3 * wave(1), 0.2 * wave(1)) });
    case 'spin':
      return pose({ [arm]: [-0.6, 0], [other]: [-1.1 * wave(1), move.hand < 0 ? -0.5 : 0.5], Spine: [0.25, 0], ...legs(-0.5 * wave(2), 0.5 * wave(2)) }, -0.08);
    case 'hesitation':
      return pose({ [arm]: [track([[0, -0.6], [0.3, -1.3], [0.55, -1.3], [1, -0.5]]), 0],
        Spine: [track([[0, 0.14], [0.3, -0.15], [0.55, -0.15], [0.75, 0.45], [1, 0.14]]), 0], ...legs(track([[0, 0], [0.55, 0], [0.75, -0.8], [1, 0]]), 0) });
    case 'stepBack':
      return pose({ [arm]: [-0.8, 0], ...legs(0.7 * wave(1), -0.5 * wave(1)), Spine: [0.3 * wave(1), 0] }, 0.3 * wave(1));
    case 'stepover':
      return pose({ [R_LEG]: [-0.9 * Math.abs(wave(2)), t < 0.5 ? -0.5 * wave(2) : 0], [L_LEG]: [t > 0.5 ? -0.9 * Math.abs(wave(2)) : 0, 0],
        ...both(0, 0.6), Spine: [0.15, 0.25 * wave(2)] });
    case 'dragBack':
      return pose({ ...legs(track([[0, -0.7], [0.3, 0.3], [1, 0]]), 0), ...both(0, 0.6), Spine: [0.2, 0] });
    case 'roulette':
      return pose({ ...legs(-0.7 * wave(2), 0.7 * wave(2)), ...both(0, 0.9 * wave(1)), Spine: [0.1, 0] });
    case 'ballRoll':
      return pose({ [R_LEG]: [-0.5, -0.5 * wave(1)], ...both(0, 0.6), Spine: [0.1, 0.2 * wave(1)] });
    case 'rainbow':
      return pose({ [R_LEG]: [track([[0, 0], [0.2, 0.9], [0.45, 1.7], [1, 0]]), 0], ...both(-0.5 * wave(1), 0.8),
        Spine: [track([[0, 0], [0.3, 0.45], [1, 0]]), 0] }, 0.35 * wave(1));
    default: // cheer: both arms up, bouncing
      return pose({ ...both(-2.75, 0.35 + Math.sin(time * 12) * 0.2), Spine: [-0.12, 0] }, Math.abs(Math.sin(time * 9)) * 0.3);
  }
}

// Lays a pose over whatever the walk or idle animation is doing, and can undo it next frame
export function createPoser(THREE, model) {
  const bones = {};
  model.traverse(child => { if (child.isBone) bones[child.name] = child; });
  const saved = new Map();
  let hips = null;
  const target = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const arms = Object.fromEntries(['R', 'L'].map(side =>
    [side, ['UpperArm', 'Forearm', 'Hand'].map(part => bones[`Bip01_${side}_${part}`])]));
  const at = bone => bone.getWorldPosition(new THREE.Vector3());

  // Turns a bone so that the point it carries moves from one direction to another
  const aim = (bone, from, to, weight) => {
    if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
    const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    const turn = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize());
    turn.premultiply(parent.clone().invert()).multiply(parent).multiply(bone.quaternion);
    bone.quaternion.slerp(turn, weight);
    bone.updateMatrixWorld(true);
  };

  // Bends shoulder and elbow until the hand is on the target, with the elbow down and out
  const reach = (side, target, weight) => {
    const [upper, fore, hand] = arms[side];
    if (!upper || !fore || !hand) return;
    const shoulder = at(upper);
    const long = at(fore).distanceTo(shoulder);
    const short = at(hand).distanceTo(at(fore));
    const line = target.clone().sub(shoulder);
    const span = clamp(line.length(), Math.abs(long - short) + 0.01, long + short - 0.01);
    line.normalize();
    const facing = model.rotation.y;
    const out = side === 'R' ? 1 : -1;
    const pole = new THREE.Vector3(-Math.cos(facing) * out * 0.7 - Math.sin(facing) * 0.4, -1, Math.sin(facing) * out * 0.7 - Math.cos(facing) * 0.4);
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const angle = Math.acos(clamp((long * long + span * span - short * short) / (2 * long * span), -1, 1));
    const elbow = shoulder.clone().addScaledVector(line, long * Math.cos(angle)).addScaledVector(pole, long * Math.sin(angle));
    aim(upper, at(fore).sub(shoulder), elbow.sub(shoulder), weight);
    aim(fore, at(hand).sub(at(fore)), target.clone().sub(at(fore)), weight);
  };
  return {
    // Call before the animation mixer runs
    restore() {
      for (const [bone, q] of saved) bone.quaternion.copy(q);
      saved.clear();
      if (hips !== null) bones.Hips.position.y = hips;
      hips = null;
    },
    // Call after it
    apply(pose) {
      if (!pose) return;
      for (const [name, [swing, out]] of Object.entries(pose.bones)) {
        const bone = bones[name];
        if (!bone) continue;
        saved.set(bone, bone.quaternion.clone());
        bone.quaternion.slerp(target.setFromEuler(euler.set(swing, 0, out)), pose.weight);
      }
      if (bones.Hips && pose.hop) {
        hips = bones.Hips.position.y;
        bones.Hips.position.y += pose.hop;
      }
      if (pose.hands?.length) {
        model.updateMatrixWorld(true);
        for (const [side, target] of pose.hands) reach(side, target, pose.weight);
      }
    }
  };
}
