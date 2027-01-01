// Vaulting over a bench: Space while facing one puts a hand on it and swings the legs over.
// A bench is known by its seats, and runs sideways to the way they face.
const TIME = 0.6;           // seconds
const REACH = 1.8;          // how far in front of the bench a vault can start
const HALF_SEAT = 0.95;     // how far along the bench one seat covers
const LANDINGS = [1.3, 0.8]; // how far past the bench the feet come down, shorter in a tight spot
const HEIGHT = 0.45;        // top of a bench above the ground it stands on
const LIFT = 0.9;           // how high the body rises at the middle

const smooth = t => t * t * (3 - 2 * t);

export function createVault(benches, free) {
  let move = null;

  // The bench ahead of the player, and where the vault over it would end
  const find = player => {
    const { x, y, z } = player.position;
    const ahead = { x: Math.sin(player.rotation.y), z: Math.cos(player.rotation.y) };
    for (const bench of benches) {
      if (bench.back) continue;      // a backrest is too high to go over
      const normal = { x: Math.sin(bench.facing), z: Math.cos(bench.facing) };
      const across = (x - bench.x) * normal.x + (z - bench.z) * normal.z;
      const along = (x - bench.x) * normal.z - (z - bench.z) * normal.x;
      if (Math.abs(across) > REACH || Math.abs(along) > HALF_SEAT || Math.abs(y - bench.y) > 0.8) continue;
      const side = Math.sign(across) || -1;
      const ground = bench.y - (bench.lift || 0);
      const towards = -side * (ahead.x * normal.x + ahead.z * normal.z);
      if (towards < 0.6) continue;
      // Straight over the bench, keeping the place along it
      const end = LANDINGS.map(land => -(across + side * land))
        .map(over => ({ x: x + normal.x * over, y: ground, z: z + normal.z * over }))
        .find(free);
      if (!end) continue;
      return { bench, normal, side, from: { x, y, z }, end };
    }
    return null;
  };

  return {
    get active() { return !!move; },
    start(player) {
      if (move) return false;
      const found = find(player);
      if (!found) return false;
      move = { ...found, time: 0, facing: Math.atan2(-found.side * found.normal.x, -found.side * found.normal.z) };
      return true;
    },
    // Carries the player over, whatever the keys say. Returns true while it does
    update(dt, player) {
      if (!move) return false;
      move.time += dt;
      const t = Math.min(1, move.time / TIME);
      const { from, end } = move;
      player.position.set(
        from.x + (end.x - from.x) * t,
        from.y + (end.y - from.y) * smooth(t) + (t < 1 ? Math.sin(t * Math.PI) * LIFT : 0),
        from.z + (end.z - from.z) * t);
      player.rotation.y = move.facing;
      if (t === 1) move = null;
      return true;
    },
    // The body in the air: left hand on the bench, legs tucked and swung to the right of it
    pose() {
      if (!move) return null;
      const t = move.time / TIME;
      const bend = Math.sin(Math.min(1, t) * Math.PI);
      const { from, normal, bench, facing } = move;
      const along = (from.x - bench.x) * normal.z - (from.z - bench.z) * normal.x;
      const left = { x: Math.cos(facing) * 0.35, z: -Math.sin(facing) * 0.35 };
      const hand = [bench.x + normal.z * along + left.x, bench.y + HEIGHT, bench.z - normal.x * along + left.z];
      return {
        weight: Math.max(0, Math.min(1, t / 0.15, (1 - t) / 0.15)), hop: 0, at: hand,
        bones: {
          // The model's bone names are mirrored: LeftHip is the player's right leg
          LeftHip: [-1.3 * bend, -0.5 * bend], RightHip: [-1.1 * bend, -0.3 * bend],
          LeftKnee: [1.6 * bend, 0], RightKnee: [1.9 * bend, 0],
          LeftShoulder: [-0.9 * bend, -0.9 * bend], Spine: [0.4 * bend, 0.25 * bend]
        }
      };
    }
  };
}
