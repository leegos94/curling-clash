// Boot and the one loop. The world advances in fixed 1/60 s steps; the renderer paints what is
// there. Screens: title, play, end summary, game over. During play the player aims, charges a
// throw, releases it and sweeps; the AI side takes its own throws. ?shot=start|play|end stages a
// scene for a screenshot.
import { STEP, TEAM_RED, TEAM_YELLOW, HOUSE, HACK_Y, SHEET, FRICTION, MIN_SPEED, MAX_SPEED, POWER_PERIOD, AI_DELAY, STONES_PER_TEAM, ENDS, BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PH_READY, PH_SLIDING, PH_ENDED, PH_OVER, EV_END, EV_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_END, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const AIM_SPEED = 0.9;          // radians per second while steering
const AIM_LIMIT = 0.42;         // hardest aim off straight-up

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const rng = createRandom(seed ^ 0x9e3779b9);

function readBest() { try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; } }
function saveBest(v) { try { window.localStorage.setItem(BEST_KEY, String(v)); } catch {} }

// The AI's throw: draw to the button, guard, or take out an opponent stone, with a little noise.
function aiShot() {
  const state = world.state;
  const opp = state.stones.filter((s) => s.active && s.team === TEAM_RED);
  const dist = HACK_Y - HOUSE.y;
  let targetX = HOUSE.x, targetY = HOUSE.y, power = 0.8;
  const roll = rng();
  if (opp.length > 0 && roll < 0.3) {
    // take out the most dangerous red stone
    let best = opp[0];
    for (const s of opp) if ((s.x - HOUSE.x) ** 2 + (s.y - HOUSE.y) ** 2 < (best.x - HOUSE.x) ** 2 + (best.y - HOUSE.y) ** 2) best = s;
    targetX = best.x; targetY = best.y; power = 0.95;
  } else if (roll < 0.5) {
    // guard: stop short of the house
    targetY = HOUSE.y + 130; power = 0.6;
  }
  const d = HACK_Y - targetY;
  const speed = Math.sqrt(2 * FRICTION * Math.max(60, d));
  power = Math.max(0.15, Math.min(1, (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED) + (rng() - 0.5) * 0.08));
  let angle = Math.atan2(targetX - SHEET.centerX, d) * 0.6 + (rng() - 0.5) * 0.03;
  angle = Math.max(-AIM_LIMIT, Math.min(AIM_LIMIT, angle));
  return { angle, power };
}

function runShot(name) {
  const scene = stageShot(name, world, rng);
  let painted = 0;
  const ui = { screen: scene.screen, phase: world.state.phase, turn: world.state.turn, aim: 0, power: 0.6, charging: false, sweep: false, best: scene.best };
  function paint() {
    renderer.draw(world.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0, last = performance.now();
  let aim = 0, charging = false, powerTimer = 0, power = 0;
  let aiTimer = 0, paused = false;

  function announce(m) { status.textContent = m; }

  function startMatch() {
    world.reset();
    screen = SCREEN_PLAY; aim = 0; charging = false; aiTimer = 0; paused = false;
    announce('Match start. You are Red. Aim and hold Space to charge your throw.');
  }

  function throwStone(angle, p, team) {
    world.deliver(angle, p, team);
    charging = false;
  }

  function handlePlay(dt) {
    const state = world.state;
    const actions = input.takeActions();
    const release = input.takeRelease();
    if (actions & ACTION_PAUSE) { paused = !paused; announce(paused ? 'Paused.' : 'Playing.'); }
    if (paused) return;

    if (state.phase === PH_READY) {
      if (state.turn === TEAM_RED) {
        aim = Math.max(-AIM_LIMIT, Math.min(AIM_LIMIT, aim + input.direction() * AIM_SPEED * dt));
        if (input.held() && !charging) { charging = true; powerTimer = 0; }
        if (charging) {
          powerTimer += dt;
          const t = (powerTimer % POWER_PERIOD) / POWER_PERIOD;
          power = t < 0.5 ? t * 2 : 2 - t * 2;
          if (release) throwStone(aim, power, TEAM_RED);
        }
      } else {
        aiTimer += dt;
        if (aiTimer >= AI_DELAY) { const s = aiShot(); throwStone(s.angle, s.power, TEAM_YELLOW); aiTimer = 0; }
      }
    } else if (state.phase === PH_SLIDING) {
      const mine = state.last && state.last.team === TEAM_RED;
      world.state.sweeping = mine ? input.held() : true;
      const ev = world.step(STEP);
      if (ev & EV_END) {
        screen = state.phase === PH_OVER ? SCREEN_OVER : SCREEN_END;
        if (state.phase === PH_OVER) {
          const margin = Math.abs(state.scores[0] - state.scores[1]);
          if (state.winner === TEAM_RED && margin > best) { best = margin; saveBest(best); }
          announce(state.winner === TEAM_RED ? 'You win the match!' : 'Match over.');
        } else announce('End complete.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startMatch();
    } else if (screen === SCREEN_PLAY) {
      // handlePlay consumes its own actions; re-queue the ones it needs by calling it per step
      while (accumulator >= STEP) {
        handlePlay(STEP);
        accumulator -= STEP;
        if (world.state.phase === PH_ENDED) { screen = SCREEN_END; break; }
        if (world.state.phase === PH_OVER) { screen = SCREEN_OVER; break; }
      }
      if (world.state.phase === PH_ENDED) screen = SCREEN_END;
      if (world.state.phase === PH_OVER) screen = SCREEN_OVER;
    } else if (screen === SCREEN_END) {
      if (actions & ACTION_CONFIRM) { world.nextEnd(); screen = SCREEN_PLAY; aim = 0; aiTimer = 0; }
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) { screen = SCREEN_TITLE; }
    }
    const ui = { screen, phase: world.state.phase, turn: world.state.turn, aim, power, charging, sweep: world.state.sweeping, best };
    renderer.draw(world.state, screen === SCREEN_PLAY && paused ? SCREEN_PLAY : screen, ui);
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === SCREEN_PLAY) paused = true; });
  announce('Curling Clash. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
