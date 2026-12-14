// Hostel area builder
import { CAMPUS_WIDTH, CAMPUS_PERIMETER } from '../ui/config.js';

export function buildHostels(THREE, kit, data) {
  const floorHeight = data.floorHeight;
  const buildings = data.buildings;

  const group = new THREE.Group();
  const colliders = [];
  const landmarks = {};

  // Hostel IDs: 45, 38, 39 - from CAMPUS_RULES.md
  const hostelIds = [45, 38, 39];
  const hostelBuildings = buildings.filter(b => hostelIds.includes(b.id));

  for (const b of hostelBuildings) {
    kit.addBuilding(
      group,
      colliders,
      {
        points: b.points,
        holes: b.holes,
        floors: b.floors,
        floorHeight: floorHeight,
        wall: b.wall,
        roof: b.roof
      }
    );
    landmarks[`hostel_${b.id}`] = { x: b.points[0][0], z: b.points[0][1] };
  }

  // IDHT link bridge between hostels 38 and 39 if they exist
  const b38 = hostelBuildings.find(b => b.id === 38);
  const b39 = hostelBuildings.find(b => b.id === 39);
  if (b38 && b39) {
    const p38 = b38.points[0];
    const p39 = b39.points[0];
    const mx = (p38[0] + p39[0]) / 2;
    const mz = (p38[1] + p39[1]) / 2;
    kit.addBox(group, colliders, {
      x: mx, y: 3, z: mz,
      width: 4, height: 3, depth: 4,
      color: 0x8b7355
    });
    landmarks.idht_link = { x: mx, z: mz };
  }

  return { group, colliders, landmarks };
}