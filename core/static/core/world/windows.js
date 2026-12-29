// What shows through the windows of blocks nobody can enter yet: a lit room, drawn once on a canvas
function room(THREE, lit) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const pen = canvas.getContext('2d');
  const box = (colour, x, y, width, height) => {
    pen.fillStyle = colour;
    pen.fillRect(x, y, width, height);
  };

  box(lit ? '#e8c784' : '#1c2433', 0, 0, 128, 128);
  box(lit ? '#c9a468' : '#151c29', 0, 0, 128, 22);
  if (lit) box('#fff8dc', 38, 8, 52, 6);
  box(lit ? '#8a6a43' : '#10151f', 0, 96, 128, 32);
  // Desks and chair backs
  for (const x of [10, 52, 94]) {
    box(lit ? '#5c4129' : '#0b0f17', x, 84, 26, 6);
    box(lit ? '#4a3524' : '#0b0f17', x + 7, 68, 12, 16);
  }
  const shine = pen.createLinearGradient(0, 0, 128, 128);
  shine.addColorStop(0.3, 'rgba(160,190,230,0)');
  shine.addColorStop(0.45, 'rgba(160,190,230,0.22)');
  shine.addColorStop(0.6, 'rgba(160,190,230,0)');
  pen.fillStyle = shine;
  pen.fillRect(0, 0, 128, 128);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  // Basic material, so lit rooms keep glowing at night
  const material = new THREE.MeshBasicMaterial({ map });
  if (lit) material.userData.glow = 1.5;
  return material;
}

export function windowMaterials(THREE) {
  return [room(THREE, true), room(THREE, false)];
}
