// A soft patch under someone's feet, so they stand on the ground instead of floating over it
let texture = null;

function fade(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  const spread = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  spread.addColorStop(0, 'rgba(0,0,0,0.5)');
  spread.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = spread;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createFootShadow(THREE, parent) {
  texture ||= fade(THREE);
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  );
  parent.add(patch);
  return patch;
}
