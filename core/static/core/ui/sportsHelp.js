// The H panel: sports controls and the rules. Rules come from the database, or from the same
// file that fills the database when there is no server (the static site).
import { SKILLS } from './sportsPlay.js';
import { savedToken } from './account.js';

const loadRules = async () => {
  for (const url of ['/api/sports/rules/', '/static/core/data/sportsRules.json']) {
    try {
      const token = savedToken();
      const response = await fetch(url, token ? { headers: { Authorization: `Token ${token}` } } : {});
      if (!response.ok) continue;
      const rules = await response.json();
      if (rules.length) return rules;
    } catch {
      // try the next place
    }
  }
  return [];
};

const CONTROLS = {
  basketball: ['Hold R to jump, let go at the top to shoot. Face the ring.', 'Tap R to pump fake. R while running at the ring: layup. While running: dunk.',
    'Tap T for a chest pass, hold T for a long pass.'],
  football: ['Hold R to power a shot, then let go.', 'Tap T for a short pass, hold T for a long pass.', 'Face where you want the ball to go.']
};

export function createSportsHelp() {
  const panel = document.createElement('div');
  panel.id = 'sports-help';
  panel.style.cssText = 'position:fixed;top:60px;right:12px;width:340px;max-width:90vw;max-height:75vh;overflow:auto;background:rgba(0,0,0,0.85);color:#fff;padding:14px 18px;border-radius:12px;font:13px/1.45 Arial,sans-serif;z-index:120;display:none';
  document.body.appendChild(panel);
  let filled = false;

  const add = (tag, text) => {
    const element = document.createElement(tag);
    element.textContent = text;
    element.style.margin = '6px 0';
    panel.appendChild(element);
  };

  const fill = async () => {
    filled = true;
    const rules = await loadRules();
    for (const [sport, lines] of Object.entries(CONTROLS)) {
      add('h3', sport === 'basketball' ? 'Basketball' : 'Football');
      lines.forEach(line => add('p', line));
      add('p', 'Skills: ' + SKILLS[sport].map(([, label], i) => `${i + 1} ${label}`).join(', '));
      for (const rule of rules.filter(r => r.sport === sport)) {
        add('p', `${rule.title}${rule.in_game ? '' : ' (not yet in the game)'}: ${rule.text}`);
      }
    }
  };

  return {
    toggle() {
      if (!filled) fill();
      panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    }
  };
}
