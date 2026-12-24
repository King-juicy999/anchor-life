// Character colours: pick them, keep them, and paint any character with them.
const PARTS = { SkinTone: 'Skin', CapAndHair: 'Cap', LagosTealShirt: 'Shirt', DenimTrousers: 'Trousers', StreetSneakers: 'Shoes' };
const START = { SkinTone: '#b9936f', CapAndHair: '#f3ca45', LagosTealShirt: '#45c4b3', DenimTrousers: '#68809e', StreetSneakers: '#f5f3ec' };

export function paint(body, look = {}) {
  body.traverse(part => {
    if (part.isMesh && look[part.material.name]) part.material.color.set(look[part.material.name]);
  });
}

export function createSkinPicker(onChange) {
  let look = {};
  try { look = JSON.parse(localStorage.getItem('look')) || {}; } catch { /* nothing saved */ }

  const panel = document.createElement('details');
  panel.style.cssText = 'position:fixed;left:12px;top:110px;z-index:600;padding:6px 10px;border-radius:6px;background:rgba(13,27,42,0.8);color:#fff;font-size:13px';
  panel.innerHTML = '<summary style="cursor:pointer;font-weight:600;color:#f8d24e">Customize character</summary>' + Object.entries(PARTS)
    .map(([part, label]) => `<label style="display:flex;justify-content:space-between;gap:12px">${label}<input type="color" name="${part}" value="${look[part] || START[part]}"></label>`)
    .join('');
  panel.addEventListener('input', e => {
    look[e.target.name] = e.target.value;
    try { localStorage.setItem('look', JSON.stringify(look)); } catch { /* storage is blocked */ }
    onChange(look);
  });
  document.body.append(panel);
  onChange(look);
  return look;
}
