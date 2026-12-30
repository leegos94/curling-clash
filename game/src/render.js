// Drawing only: the match state and the current screen in, pixels out. The 1280x720 playfield is
// scaled to fit the window and centred. A top-down sheet with the house, granite stones with
// coloured handles, a fading brush trail, the aim guide, a power meter and the score panels.
import { FIELD, SHEET, HOUSE, HOG_Y, TEE_Y, BACK_Y, HACK_Y, STONE_R, STONES_PER_TEAM, ENDS, PALETTE, FONT, TEAM_RED, TEAM_YELLOW } from './config.js';
import { PH_READY, PH_SLIDING, PH_ENDED, PH_OVER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';
export const SCREEN_OVER = 'over';

const P = PALETTE;

function cachedLabel(prefix) {
  let value = -1, text = '';
  return (next) => { if (next !== value) { value = next; text = prefix + next; } return text; };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const endLabel = cachedLabel('End ');
  const scoreLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w; canvas.height = h;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2;
    view.y = (h - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = size + (weight || '');
    if (!fonts.has(key)) fonts.set(key, (weight ? weight + ' ' : '') + size + 'px ' + FONT);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color; ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSheet() {
    const g = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
    g.addColorStop(0, P.iceShade); g.addColorStop(0.5, P.ice); g.addColorStop(1, P.iceShade);
    ctx.fillStyle = g;
    ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 90; i += 1) {
      const x = SHEET.left + ((i * 73) % (SHEET.right - SHEET.left));
      const y = SHEET.top + ((i * 137) % (SHEET.bottom - SHEET.top));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = P.board;
    ctx.fillRect(SHEET.left - 10, SHEET.top - 10, SHEET.right - SHEET.left + 20, 10);
    ctx.fillRect(SHEET.left - 10, SHEET.bottom, SHEET.right - SHEET.left + 20, 10);
    ctx.fillRect(SHEET.left - 10, SHEET.top - 10, 10, SHEET.bottom - SHEET.top + 20);
    ctx.fillRect(SHEET.right, SHEET.top - 10, 10, SHEET.bottom - SHEET.top + 20);
    ctx.strokeStyle = P.sheetLine; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(SHEET.centerX, SHEET.top); ctx.lineTo(SHEET.centerX, SHEET.bottom); ctx.stroke();
    ctx.strokeStyle = P.tee; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(SHEET.left, TEE_Y); ctx.lineTo(SHEET.right, TEE_Y); ctx.stroke();
    ctx.strokeStyle = P.hog; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(SHEET.left, HOG_Y); ctx.lineTo(SHEET.right, HOG_Y); ctx.stroke();
    ctx.fillStyle = P.handle;
    ctx.fillRect(SHEET.centerX - 22, HACK_Y + 6, 44, 10);
  }

  function drawHouse() {
    const rings = [[HOUSE.twelve, P.houseBlue], [HOUSE.eight, P.houseWhite], [HOUSE.four, P.houseRed], [HOUSE.button, P.button]];
    for (const [r, c] of rings) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
    for (const [r] of rings) { ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2); ctx.stroke(); }
  }

  function drawTrail(state) {
    for (const t of state.trail) {
      const a = Math.max(0, t.life / 0.5);
      ctx.fillStyle = 'rgba(127,212,255,' + (0.35 * a) + ')';
      ctx.beginPath(); ctx.arc(t.x, t.y, STONE_R * (0.6 + 0.5 * a), 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawStone(s) {
    ctx.fillStyle = 'rgba(20,30,45,0.18)';
    ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 4, STONE_R, STONE_R * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(s.x - 5, s.y - 5, 3, s.x, s.y, STONE_R);
    g.addColorStop(0, P.granite); g.addColorStop(1, P.graniteDark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2); ctx.fill();
    const top = s.team === TEAM_RED ? P.red : P.yellow;
    const dark = s.team === TEAM_RED ? P.redDark : P.yellowDark;
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = top; ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.handle; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s.x - STONE_R * 0.34, s.y); ctx.lineTo(s.x + STONE_R * 0.34, s.y); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(s.x - 5, s.y - 6, 2.4, 0, Math.PI * 2); ctx.fill();
  }

  function drawAim(ui) {
    if (ui.phase !== PH_READY || ui.turn !== TEAM_RED || ui.screen !== SCREEN_PLAY) return;
    const angle = ui.aim;
    const x0 = SHEET.centerX + Math.sin(angle) * 30, y0 = HACK_Y;
    const len = 240;
    const x1 = x0 + Math.sin(angle) * len, y1 = y0 - Math.cos(angle) * len;
    ctx.strokeStyle = 'rgba(226,59,59,0.7)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(226,59,59,0.85)';
    ctx.beginPath(); ctx.arc(x1, y1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.5; drawStone({ x: x0, y: y0, team: TEAM_RED }); ctx.globalAlpha = 1;
  }

  function drawPower(ui) {
    if (ui.phase !== PH_READY || ui.turn !== TEAM_RED || !ui.charging) return;
    const x = SHEET.right + 40, y = 220, w = 26, h = 280;
    ctx.fillStyle = P.panel; roundRect(x, y, w, h, 6); ctx.fill();
    const fh = h * ui.power;
    const g = ctx.createLinearGradient(0, y + h, 0, y);
    g.addColorStop(0, P.green); g.addColorStop(0.6, P.gold); g.addColorStop(1, P.red);
    ctx.fillStyle = g; ctx.fillRect(x + 3, y + h - fh + 3, w - 6, Math.max(0, fh - 6));
    ctx.strokeStyle = P.panelEdge; ctx.lineWidth = 2; roundRect(x, y, w, h, 6); ctx.stroke();
    text('Power', x + w / 2, y - 12, 18, P.muted, 'center');
  }

  function teamPanel(x, team, state) {
    const name = team === TEAM_RED ? 'RED · You' : 'YELLOW · AI';
    const col = team === TEAM_RED ? P.red : P.yellow;
    const w = 200, y = 150;
    ctx.fillStyle = P.panel; roundRect(x, y, w, 250, 12); ctx.fill();
    const active = state.turn === team && state.phase === PH_READY;
    ctx.strokeStyle = active ? col : P.panelEdge;
    ctx.lineWidth = active ? 3 : 1.5;
    roundRect(x, y, w, 250, 12); ctx.stroke();
    text(name, x + w / 2, y + 36, 22, col, 'center', '600');
    text(scoreLabel(state.scores[team]), x + w / 2, y + 110, 64, P.text, 'center', '700');
    text('stones left', x + w / 2, y + 150, 16, P.muted, 'center');
    const left = STONES_PER_TEAM - state.delivered[team];
    for (let i = 0; i < STONES_PER_TEAM; i += 1) {
      const cx = x + w / 2 - (STONES_PER_TEAM - 1) * 16 + i * 32;
      ctx.fillStyle = i < left ? col : P.panelEdge;
      ctx.beginPath(); ctx.arc(cx, y + 185, 10, 0, Math.PI * 2); ctx.fill();
    }
    if (state.hammer === team) text('HAMMER', x + w / 2, y + 225, 16, P.gold, 'center', '700');
  }

  function drawHud(state, ui) {
    text(endLabel(state.end) + ' / ' + ENDS, FIELD.width / 2, 40, 26, P.text, 'center', '600');
    const hammerName = state.hammer === TEAM_RED ? 'Red' : 'Yellow';
    text('Hammer: ' + hammerName, FIELD.width / 2, 66, 16, P.muted, 'center');
    teamPanel(40, TEAM_RED, state);
    teamPanel(FIELD.width - 240, TEAM_YELLOW, state);
    let msg = '';
    if (state.phase === PH_READY) msg = state.turn === TEAM_RED ? 'Your throw — aim with ← →, hold Space to charge, release to throw' : 'Yellow is aiming…';
    else if (state.phase === PH_SLIDING) msg = (state.last && state.last.team === TEAM_RED) ? 'Hold Space to sweep the stone!' : 'Yellow sweeps…';
    if (ui.sweep && state.phase === PH_SLIDING) msg = 'Sweeping!';
    text(msg, FIELD.width / 2, FIELD.height - 24, 18, P.muted, 'center');
  }

  function panel(title, lines, prompt, accent) {
    const w = 640, lineH = 34, top = 120, bottom = 80;
    const h = top + lines.length * lineH + bottom;
    const x = (FIELD.width - w) / 2, y = (FIELD.height - h) / 2;
    ctx.fillStyle = 'rgba(14,20,32,0.82)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = P.panel; roundRect(x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = accent || P.panelEdge; ctx.lineWidth = 2; roundRect(x, y, w, h, 16); ctx.stroke();
    ctx.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 70, 46, accent || P.text, 'center', '700');
    for (let i = 0; i < lines.length; i += 1) text(lines[i], FIELD.width / 2, y + top + i * lineH, 22, P.muted, 'center');
    text(prompt, FIELD.width / 2, y + h - 36, 22, P.gold, 'center');
  }

  function draw(state, screen, ui) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = P.backdrop; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.textBaseline = 'alphabetic';
    drawSheet();
    drawHouse();
    drawTrail(state);
    drawAim(ui);
    for (const s of state.stones) if (s.active) drawStone(s);
    if (screen === SCREEN_TITLE) {
      panel('Curling Clash', ['Slide your granite into the house. Sweep to carry it farther.', 'Closest stones to the button score. Win the most ends.', 'Aim ← → · hold Space to charge · release to throw · Space to sweep'], 'Press Space or click to start', P.red);
      return;
    }
    drawHud(state, ui);
    drawPower(ui);
    if (screen === SCREEN_END) {
      const r = state.endResult;
      const line = r && r.points > 0 ? ((r.team === TEAM_RED ? 'Red' : 'Yellow') + ' scores ' + r.points + '!') : 'A blank end — no score.';
      panel('End ' + state.end + ' complete', [line, 'Red ' + state.scores[0] + '  ·  Yellow ' + state.scores[1]], 'Press Space for the next end', P.gold);
    } else if (screen === SCREEN_OVER) {
      const w = state.winner;
      const title = w < 0 ? 'Draw!' : (w === TEAM_RED ? 'You win!' : 'Yellow wins');
      const accent = w === TEAM_RED ? P.green : (w === TEAM_YELLOW ? P.yellow : P.text);
      panel(title, ['Final — Red ' + state.scores[0] + '  ·  Yellow ' + state.scores[1], ui.best > 0 ? 'Best margin: ' + ui.best : ''], 'Press Space or click to play again', accent);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
