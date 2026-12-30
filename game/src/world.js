// The match engine: stone physics (friction, sweeping, curl, collisions) and the rules of a
// curling match (alternating delivery, the hog line, scoring an end, the hammer, ends). No drawing
// and no browser in it. step() advances the sliding stones and reports what happened as bit flags.
import {
  SHEET, HOUSE, HOG_Y, BACK_Y, HACK_Y, STONE_R, STONES_PER_TEAM, ENDS,
  FRICTION, SWEEP_FRICTION, MIN_SPEED, MAX_SPEED, CURL, RESTITUTION, STOP_SPEED,
  WALL_RESTITUTION, TEAM_RED, TEAM_YELLOW,
} from './config.js';

export const PH_READY = 'ready';     // waiting for the side to deliver
export const PH_SLIDING = 'sliding'; // stones in motion
export const PH_ENDED = 'ended';     // an end is scored, awaiting the next
export const PH_OVER = 'over';       // the match is finished

export const EV_SETTLED = 1;         // the stones came to rest
export const EV_END = 2;             // an end was scored
export const EV_OVER = 4;            // the match finished
export const EV_HOGGED = 8;          // a stone was removed for not crossing the hog line
export const EV_OUT = 16;            // a stone left the sheet
export const EV_HIT = 32;            // stones collided

const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };

export function createWorld(random) {
  const stones = [];
  const trail = [];
  const state = {
    stones, trail, phase: PH_READY, end: 1, scores: [0, 0], hammer: TEAM_RED,
    turn: TEAM_YELLOW, delivered: [0, 0], sweeping: false, last: null,
    endResult: null, winner: -1, shots: 0,
  };

  function clearStones() { stones.length = 0; trail.length = 0; state.last = null; }

  function reset() {
    clearStones();
    state.phase = PH_READY; state.end = 1; state.scores = [0, 0];
    state.hammer = TEAM_RED; state.turn = TEAM_YELLOW; state.delivered = [0, 0];
    state.sweeping = false; state.endResult = null; state.winner = -1; state.shots = 0;
  }

  function beginEnd() {
    clearStones();
    state.delivered = [0, 0]; state.sweeping = false; state.endResult = null;
    state.turn = 1 - state.hammer; state.phase = PH_READY;
  }

  // Release a stone from the hack. angle is radians off straight-up; power is 0..1.
  function deliver(angle, power, team) {
    const speed = MIN_SPEED + Math.max(0, Math.min(1, power)) * (MAX_SPEED - MIN_SPEED);
    const x = SHEET.centerX + Math.sin(angle) * 30;
    const stone = {
      x, y: HACK_Y, vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed,
      rot: angle >= 0 ? 1 : -1, team, active: true, touched: false, crossed: false,
    };
    stones.push(stone);
    state.last = stone;
    state.delivered[team] += 1;
    state.shots += 1;
    state.sweeping = false;
    state.phase = PH_SLIDING;
    return stone;
  }

  function removeStone(s) { s.active = false; }

  function collide(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d2 = dx * dx + dy * dy;
    const min = STONE_R * 2;
    if (d2 >= min * min || d2 === 0) return false;
    const d = Math.sqrt(d2);
    const nx = dx / d, ny = dy / d;
    const overlap = (min - d) / 2;
    a.x -= nx * overlap; a.y -= ny * overlap;
    b.x += nx * overlap; b.y += ny * overlap;
    const avn = a.vx * nx + a.vy * ny;
    const bvn = b.vx * nx + b.vy * ny;
    const swap = (bvn - avn) * RESTITUTION;
    a.vx += swap * nx; a.vy += swap * ny;
    b.vx -= swap * nx; b.vy -= swap * ny;
    a.touched = true; b.touched = true;
    return true;
  }

  function integrate(dt) {
    let events = 0;
    for (const s of stones) {
      if (!s.active) continue;
      let speed = Math.hypot(s.vx, s.vy);
      if (speed <= STOP_SPEED) { s.vx = 0; s.vy = 0; continue; }
      const swept = state.sweeping && s === state.last;
      const fr = FRICTION * (swept ? SWEEP_FRICTION : 1);
      const ns = Math.max(0, speed - fr * dt);
      const scale = ns / speed;
      s.vx *= scale; s.vy *= scale;
      // curl: a lateral hook that grows as the stone slows
      speed = ns;
      if (speed > STOP_SPEED) {
        const hook = CURL * (1 - speed / MAX_SPEED) * s.rot;
        const px = -s.vy / speed, py = s.vx / speed;
        s.vx += px * hook * dt; s.vy += py * hook * dt;
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y < HOG_Y) s.crossed = true;
      // side boards bounce
      if (s.x < SHEET.left + STONE_R) { s.x = SHEET.left + STONE_R; s.vx = Math.abs(s.vx) * WALL_RESTITUTION; }
      else if (s.x > SHEET.right - STONE_R) { s.x = SHEET.right - STONE_R; s.vx = -Math.abs(s.vx) * WALL_RESTITUTION; }
      // past the back board is out
      if (s.y < BACK_Y - STONE_R) { removeStone(s); events |= EV_OUT; }
      if (swept && speed > STOP_SPEED) {
        trail.push({ x: s.x, y: s.y + STONE_R, life: 0.5 });
      }
    }
    // pairwise collisions
    for (let i = 0; i < stones.length; i += 1) {
      const a = stones[i]; if (!a.active) continue;
      for (let j = i + 1; j < stones.length; j += 1) {
        const b = stones[j]; if (!b.active) continue;
        if (collide(a, b)) events |= EV_HIT;
      }
    }
    // fade the brush trail
    for (let i = trail.length - 1; i >= 0; i -= 1) {
      trail[i].life -= dt;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }
    return events;
  }

  function allStopped() {
    for (const s of stones) if (s.active && (s.vx !== 0 || s.vy !== 0)) return false;
    return true;
  }

  function scoreEnd() {
    const inHouse = stones.filter((s) => s.active && dist2(s.x, s.y, HOUSE.x, HOUSE.y) <= (HOUSE.twelve + STONE_R) ** 2);
    inHouse.sort((a, b) => dist2(a.x, a.y, HOUSE.x, HOUSE.y) - dist2(b.x, b.y, HOUSE.x, HOUSE.y));
    let points = 0, scoringTeam = -1;
    if (inHouse.length > 0) {
      scoringTeam = inHouse[0].team;
      const oppBest = inHouse.find((s) => s.team !== scoringTeam);
      const oppD = oppBest ? dist2(oppBest.x, oppBest.y, HOUSE.x, HOUSE.y) : Infinity;
      for (const s of inHouse) {
        if (s.team === scoringTeam && dist2(s.x, s.y, HOUSE.x, HOUSE.y) < oppD) points += 1;
      }
    }
    if (scoringTeam >= 0 && points > 0) {
      state.scores[scoringTeam] += points;
      state.hammer = 1 - scoringTeam; // the side that conceded gets the hammer next
    }
    state.endResult = { team: scoringTeam, points };
    if (state.end >= ENDS) {
      state.phase = PH_OVER;
      state.winner = state.scores[0] === state.scores[1] ? -1 : (state.scores[0] > state.scores[1] ? TEAM_RED : TEAM_YELLOW);
    } else {
      state.phase = PH_ENDED;
    }
  }

  function settle() {
    let events = EV_SETTLED;
    const s = state.last;
    if (s && s.active && !s.crossed && !s.touched) { removeStone(s); events |= EV_HOGGED; }
    state.sweeping = false;
    const total = state.delivered[0] + state.delivered[1];
    if (total >= STONES_PER_TEAM * 2) {
      scoreEnd();
      events |= EV_END;
      if (state.phase === PH_OVER) events |= EV_OVER;
    } else {
      state.turn = 1 - state.turn;
      state.phase = PH_READY;
    }
    return events;
  }

  function step(dt) {
    if (state.phase !== PH_SLIDING) return 0;
    const events = integrate(dt);
    if (allStopped()) return events | settle();
    return events;
  }

  function nextEnd() {
    if (state.phase !== PH_ENDED) return;
    state.end += 1;
    beginEnd();
  }

  reset();
  return { state, reset, deliver, step, nextEnd };
}
