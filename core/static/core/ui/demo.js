// Touch controls.
const CSS = `
.pad { position: fixed; z-index: 600; display: grid; gap: 6px; touch-action: none; user-select: none; }
.pad button { width: 58px; height: 58px; border: 0; border-radius: 50%; background: rgba(13,27,42,0.7); color: #fff; font-size: 16px; touch-action: none; }
#pad-move { left: 16px; bottom: 24px; grid-template-columns: repeat(3, 58px); }
#pad-act { right: 16px; bottom: 24px; }
`;

const press = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));

function addPad(id, buttons) {
  const pad = document.createElement('div');
  pad.id = id;
  pad.className = 'pad';
  for (const [label, code, cell] of buttons) {
    const button = document.createElement('button');
    button.textContent = label;
    if (cell) button.style.gridArea = cell;
    button.addEventListener('pointerdown', () => press(code, true));
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) {
      button.addEventListener(end, () => press(code, false));
    }
    pad.appendChild(button);
  }
  document.body.appendChild(pad);
}

// Phones have no keyboard, so they get buttons
export function startDemo() {
  if (!window.matchMedia('(pointer: coarse)').matches) return;
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  addPad('pad-move', [['▲', 'KeyW', '1 / 2'], ['◀', 'KeyA', '2 / 1'], ['▼', 'KeyS', '2 / 2'], ['▶', 'KeyD', '2 / 3']]);
  addPad('pad-act', [['Shoot', 'KeyR'], ['Pass', 'KeyT'], ['Steal', 'KeyV'], ['F', 'KeyF'], ['Jump', 'Space']]);
}
