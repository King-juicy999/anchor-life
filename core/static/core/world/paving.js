// Interlocking paving stones, painted once on a canvas and tiled over any flat surface.
const TILE = 2; // campus metres covered by one copy of the pattern

function paintStones() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const shades = ['#b9b4aa', '#aea99f', '#c2bdb2', '#b3aea4'];
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#77736b';
  for (let row = -1; row <= 8; row++) {
    const y = row * 16;
    for (let x = -32; x < 128; x += 32) {
      ctx.fillStyle = (row + 8) % 8 === 3 ? '#a86f5a' : shades[(((x / 32 + row * 3) % 4) + 4) % 4];
      ctx.beginPath();
      ctx.moveTo(x, y + 3);
      for (let i = 1; i <= 4; i++) ctx.lineTo(x + i * 8, y + (i % 2 ? -3 : 3));
      for (let i = 4; i >= 0; i--) ctx.lineTo(x + i * 8, y + 16 + (i % 2 ? -3 : 3));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  return canvas;
}

let stones = null;

export function pavingMaterial(THREE, width, depth, tint = '#ffffff') {
  if (typeof document === 'undefined') return new THREE.MeshLambertMaterial({ color: '#b5b0a6' });
  stones ??= paintStones();
  const map = new THREE.CanvasTexture(stones);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(width / TILE, depth / TILE);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshLambertMaterial({ map, color: tint });
}
