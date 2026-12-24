// Grey interlocking stones. They are placed by world position, so joints line up from one slab to the next.
const TILE = 3; // world units covered by one copy of the pattern

function paintStones() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const greys = ['#8c939b', '#858c94', '#929aa2', '#89909a'];
  // The bump repeats twice per stone, so a row shifted by half a stone still fits exactly
  const half = [[0, 0], [8, 0], [12, 6], [20, 6], [24, 0]];
  const bump = [...half, ...half.map(([x, y]) => [x + 32, y]), [64, 0]];
  ctx.strokeStyle = '#565c63';
  ctx.lineWidth = 3;
  for (let row = -1; row <= 8; row++) {
    for (let col = -1; col <= 4; col++) {
      const x = col * 64 + (row % 2 ? 32 : 0);
      const y = row * 32;
      // Every stone has the same raised middle, which is what locks one row into the next
      const edge = top => bump.map(([dx, dy]) => [x + dx, top + dy]);
      ctx.fillStyle = greys[(col + row * 3 + 8) % 4];
      ctx.beginPath();
      [...edge(y), ...edge(y + 32).reverse()].forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  return canvas;
}

let paving = null;

export function pavingMaterial(THREE) {
  if (paving) return paving;
  if (typeof document === 'undefined') return (paving = new THREE.MeshLambertMaterial({ color: '#8c939b' }));
  const map = new THREE.CanvasTexture(paintStones());
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  paving = new THREE.MeshLambertMaterial({ map });
  paving.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>',
      `#include <uv_vertex>\n  vMapUv = (modelMatrix * vec4(position, 1.0)).xz / ${TILE.toFixed(1)};`);
  };
  return paving;
}
