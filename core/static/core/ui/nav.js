// Ground floor path finding for people who are not the player. Works in world units
const HALF = 330;
const SIZE = HALF * 2;
const STEPS = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];

export function createNav(colliders) {
  const blocked = new Uint8Array(SIZE * SIZE);
  const cell = v => Math.min(SIZE - 1, Math.max(0, Math.floor(v + HALF)));
  for (const c of colliders) {
    const w = c.width / 2 + 0.3;
    const d = c.depth / 2 + 0.3;
    for (let row = cell(c.z - d + 0.5); row <= cell(c.z + d - 0.5); row++) {
      for (let col = cell(c.x - w + 0.5); col <= cell(c.x + w - 0.5); col++) blocked[row * SIZE + col] = 1;
    }
  }
  const free = (x, z) => !blocked[cell(z) * SIZE + cell(x)];

  // True when nothing solid stands between two points
  const clear = (a, b) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2);
    for (let i = 1; i < steps; i++) {
      if (!free(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps)) return false;
    }
    return true;
  };

  // Shortest way as a few straight legs, or null when there is none
  const path = (from, to) => {
    const start = cell(from.z) * SIZE + cell(from.x);
    const goal = cell(to.z) * SIZE + cell(to.x);
    const came = new Int32Array(SIZE * SIZE).fill(-1);
    came[start] = start;
    const queue = [start];
    for (let head = 0; head < queue.length && came[goal] < 0; head++) {
      const at = queue[head];
      const col = at % SIZE;
      const row = (at - col) / SIZE;
      for (const [dx, dz] of STEPS) {
        const next = at + dz * SIZE + dx;
        if (col + dx < 0 || col + dx >= SIZE || row + dz < 0 || row + dz >= SIZE) continue;
        if (came[next] >= 0 || blocked[next] || blocked[at + dx] || blocked[at + dz * SIZE]) continue;
        came[next] = at;
        queue.push(next);
      }
    }
    if (came[goal] < 0) return null;
    const cells = [];
    for (let at = goal; at !== start; at = came[at]) cells.push({ x: at % SIZE - HALF + 0.5, z: Math.floor(at / SIZE) - HALF + 0.5 });
    cells.reverse();
    const legs = [];
    let anchor = from;
    cells.forEach((point, i) => {
      if (i === cells.length - 1 || !clear(anchor, cells[i + 1])) {
        legs.push(point);
        anchor = point;
      }
    });
    return legs;
  };

  return { free, clear, path };
}
