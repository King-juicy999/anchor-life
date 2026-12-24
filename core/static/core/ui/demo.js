// Demo mode (open the game with ?demo): a welcome card, a clean screen and phone controls.
const CSS = `
body.demo #debug-panel, body.demo #save-indicator, body.demo #offline-indicator { display: none !important; }
#demo-card { position: fixed; inset: 0; z-index: 1500; display: grid; place-items: center; padding: 16px; background: rgba(13,27,42,0.75); }
#demo-card div { max-width: 360px; padding: 24px; border-radius: 12px; background: #fffff0; color: #1a2a4a; line-height: 1.6; }
#demo-card button { width: 100%; margin-top: 16px; padding: 12px; border: 0; border-radius: 8px; background: #f8d24e; font-weight: 600; cursor: pointer; }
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

export function startDemo() {
  if (!new URLSearchParams(window.location.search).has('demo')) return;
  document.body.classList.add('demo');
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  document.body.insertAdjacentHTML('beforeend', `
    <div id="demo-card"><div>
      <h2>Anchor Life demo</h2>
      <p>Walk around the campus. Move with W A S D, sprint with Shift, jump with Space. On a phone, use the buttons.</p>
      <p>Press F at a door or a bench. Hold the right mouse button to look around.</p>
      <button type="button">Start</button>
    </div></div>`);
  const card = document.getElementById('demo-card');
  card.querySelector('button').addEventListener('click', () => card.remove());

  if (window.matchMedia('(pointer: coarse)').matches) {
    addPad('pad-move', [['▲', 'KeyW', '1 / 2'], ['◀', 'KeyA', '2 / 1'], ['▼', 'KeyS', '2 / 2'], ['▶', 'KeyD', '2 / 3']]);
    addPad('pad-act', [['Shoot', 'KeyR'], ['Pass', 'KeyT'], ['Steal', 'KeyV'], ['F', 'KeyF'], ['Jump', 'Space']]);
  }
}
