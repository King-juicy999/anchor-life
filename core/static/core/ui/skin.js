// Character colours: what can be changed, the choices, and saving them on this device.
export const PARTS = {
  SkinTone: ['Skin', ['#f1c9a5', '#d2a077', '#b9936f', '#8d5a3b', '#5c3a26']],
  CapAndHair: ['Cap', ['#f3ca45', '#16254a', '#c0392b', '#1c1c1c', '#f5f3ec']],
  LagosTealShirt: ['Shirt', ['#45c4b3', '#16254a', '#c0392b', '#f5f3ec', '#7b4fb3']],
  DenimTrousers: ['Trousers', ['#68809e', '#1c1c1c', '#8a7a55', '#16254a', '#f5f3ec']],
  StreetSneakers: ['Shoes', ['#f5f3ec', '#1c1c1c', '#c0392b', '#f3ca45', '#45c4b3']]
};

export function loadLook() {
  try { return JSON.parse(localStorage.getItem('look')) || {}; } catch { return {}; }
}

export function saveLook(look) {
  try { localStorage.setItem('look', JSON.stringify(look)); } catch { /* storage is blocked */ }
  window.dispatchEvent(new CustomEvent('lookchange', { detail: look }));
}

export function loadCharacter() {
  try { return localStorage.getItem('character') === 'female' ? 'female' : 'male'; } catch { return 'male'; }
}

export function paint(body, look = {}) {
  body.traverse(part => {
    if (part.isMesh && look[part.material.name]) part.material.color.set(look[part.material.name]);
  });
}
