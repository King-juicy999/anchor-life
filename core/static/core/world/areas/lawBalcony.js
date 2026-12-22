// The Law Faculty balconies, front and back: a curved bay on every floor above the ground, grey
// panels around a wide opening, white curved ledges and a silver railing. Each one is deep enough
// for a small office on one side and a store on the other. The first floor can be walked on.
// Unscaled campus metres. This is the balcony design for the whole university.
import { FLOOR_UP } from './lawHalls.js';

// out is the direction away from the building along x
const balcony = (id, x, out) => ({
  x, z: 142, out, width: 17,
  door: { id, width: 3.2, height: 3.6, base: FLOOR_UP, level: 1 }
});
export const BACK_BALCONY = balcony('law_back_balcony_door', -49, -1);
export const FRONT_BALCONY = balcony('law_front_balcony_door', 22, 1);

const OPENING = 3.8;          // half width of the opening
export const SIDE_DEPTH = 4.6; // how far the bay sticks out at its ends
const CURVE = 0.8;            // how much further it sticks out in the middle
const SLAB = 0.35;
// Points along the bay, measured from its middle
const STOPS = [-8.5, -7.7, -5.8, -OPENING, -1.9, 0, 1.9, OPENING, 5.8, 7.7, 8.5];

export function buildLawBalcony(THREE, kit, data, spec) {
  const { x: wallX, z: midZ, width, out } = spec;
  const half = width / 2;
  const group = new THREE.Group();
  const colliders = [];

  const grey = '#9a9da1';
  const white = '#f6f5f0';
  const silver = '#c3c8ce';

  const depthAt = dz => SIDE_DEPTH + CURVE * (1 - (dz / half) ** 2);
  const front = (dz, extra = 0) => [wallX + out * (depthAt(dz) + extra), midZ + dz];
  const floorY = f => (f === 1 ? FLOOR_UP : f * data.floorHeight + 0.2);

  // An upright box running from one [x, z] point to another
  const run = (a, b, y0, y1, thickness, color) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    kit.addBox(group, null, {
      x: (a[0] + b[0]) / 2, y: (y0 + y1) / 2, z: (a[1] + b[1]) / 2,
      width: length + 0.03, height: y1 - y0, depth: thickness, color,
      rotationY: -Math.atan2(b[1] - a[1], b[0] - a[0]), solid: false
    });
  };

  // A flat floor with a curved front edge, its top at height y
  const curvedSlab = (y, thickness, extra, color) => {
    const edge = half + extra;
    const shape = new THREE.Shape();
    shape.moveTo(wallX, -(midZ - edge));
    for (const dz of STOPS) {
      const [x, z] = front(dz, extra);
      shape.lineTo(x, -(z + Math.sign(dz) * (Math.abs(dz) === half ? extra : 0)));
    }
    shape.lineTo(wallX, -(midZ + edge));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, kit.material(color));
    mesh.position.y = y - thickness;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  for (let f = 1; f < data.floors; f++) {
    const y = floorY(f);
    const ceiling = f === data.floors - 1 ? data.floors * data.floorHeight : floorY(f + 1) - SLAB;

    curvedSlab(y, SLAB, 0, grey);
    curvedSlab(y - 0.02, 0.18, 0.25, white);

    for (const side of [-1, 1]) {
      // White end wall from the building out to the front
      run([wallX, midZ + side * half], front(side * half), y, ceiling, 0.3, white);
    }
    for (let i = 0; i + 1 < STOPS.length; i++) {
      const [a, b] = [STOPS[i], STOPS[i + 1]];
      const middle = Math.abs((a + b) / 2);
      if (middle > OPENING) {
        run(front(a), front(b), y, ceiling, 0.3, middle > half - 0.8 ? white : grey);
        continue;
      }
      // The opening: a header above, and the silver railing below
      run(front(a), front(b), ceiling - 0.6, ceiling, 0.3, grey);
      run(front(a), front(b), y + 1.0, y + 1.1, 0.12, silver);
      run(front(a), front(b), y + 0.14, y + 0.2, 0.08, silver);
      const posts = Math.round((b - a) / 0.28);
      for (let p = 0; p <= posts; p++) {
        const [px, pz] = front(a + (b - a) * p / posts);
        kit.addBox(group, null, { x: px, y: y + 0.52, z: pz, width: 0.06, height: 1.04, depth: 0.06, color: silver, solid: false });
      }
    }
    // Upper floors have no inside yet, so they get a shut white door in the wall
    if (f > 1) {
      const { width: w, height: h } = spec.door;
      kit.addBox(group, null, { x: wallX + out * 0.2, y: y + h / 2, z: midZ, width: 0.1, height: h, depth: w, color: '#35506b', solid: false });
      for (const dz of [-w / 2, 0, w / 2]) {
        kit.addBox(group, null, { x: wallX + out * 0.27, y: y + h / 2, z: midZ + dz, width: 0.08, height: h, depth: 0.14, color: white, solid: false });
      }
    }
  }

  // Curved roof lip over the whole bay
  curvedSlab(data.floors * data.floorHeight + 0.7, 0.75, 0.4, grey);

  // ---- Walking on the first floor balcony ----
  const barrier = (x, z, w, d) => colliders.push({ x, z, width: w, depth: d, height: FLOOR_UP + 4, level: 1, noCamera: true });
  for (let i = 0; i + 1 < STOPS.length; i++) {
    const [ax, az] = front(STOPS[i]);
    const [bx, bz] = front(STOPS[i + 1]);
    barrier((ax + bx) / 2, (az + bz) / 2, Math.abs(bx - ax) + 0.2, bz - az);
  }
  for (const side of [-1, 1]) barrier(wallX + out * SIDE_DEPTH / 2, midZ + side * half, SIDE_DEPTH + 0.3, 0.3);

  const far = wallX + out * (SIDE_DEPTH + CURVE);
  const bounds = { minX: Math.min(wallX, far), maxX: Math.max(wallX, far), minZ: midZ - half, maxZ: midZ + half };
  return {
    group,
    colliders,
    surfaces: [{ ...bounds, y: FLOOR_UP }],
    zones: [
      { level: 1, bounds, ceilingY: floorY(2) - SLAB },
      { level: 0, bounds, ceilingY: FLOOR_UP - SLAB }
    ]
  };
}
