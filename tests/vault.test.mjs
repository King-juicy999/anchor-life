import { createVault } from '../core/static/core/ui/vault.js';

let failed = 0;
const check = (ok, message) => { console.log(`${ok ? 'PASS' : 'FAIL'}: ${message}`); if (!ok) failed++; };

// A bench at the origin whose seats face +z, so it runs along x
const bench = [{ x: 0, y: 0, z: 0, facing: 0 }];
const student = (z, facing) => ({
  position: { x: 0.2, y: 0, z, set(x, y, to) { Object.assign(this, { x, y, z: to }); } },
  rotation: { y: facing }
});

const vault = createVault(bench, () => true);
const player = student(-1, 0);
check(vault.start(player), 'facing a bench starts a vault');
let top = 0;
while (vault.update(1 / 60, player)) top = Math.max(top, player.position.y);
check(player.position.z > 1.2 && player.position.y === 0, 'lands on the far side, on the ground');
check(top > 0.8, 'the feet clear the bench');
check(!vault.start(student(-1, Math.PI)), 'no vault when facing away');
check(!vault.start(student(-3, 0)), 'no vault from too far');
check(!createVault(bench, () => false).start(student(-1, 0)), 'no vault into a wall');

if (failed) process.exit(1);
