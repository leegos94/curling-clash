// Screenshot staging. ?shot=<name> puts the match into a fixed, representative state and reports
// which screen to paint, so the captured frame is deterministic. main.js calls stageShot(name,
// world, rng) and then draws world.state on the returned screen.
import { FIELD, HOUSE, TEAM_RED, TEAM_YELLOW } from './config.js';
import { PH_READY, PH_SLIDING, PH_ENDED } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_END } from './render.js';

export function getShotId() {
  return new URLSearchParams(location.search).get('shot');
}

function placeStone(world, team, x, y) {
  const s = { x, y, vx: 0, vy: 0, rot: 1, team, active: true, touched: true, crossed: true };
  world.state.stones.push(s);
  return s;
}

function buildHouse(world) {
  const state = world.state;
  world.reset();
  state.end = 3;
  state.scores = [2, 1];
  state.hammer = TEAM_YELLOW;
  state.delivered = [3, 2];
  state.stones.length = 0;
  // a worked end: yellow on the button, red drawing and guarding
  placeStone(world, TEAM_YELLOW, HOUSE.x, HOUSE.y);
  placeStone(world, TEAM_RED, HOUSE.x - 14, HOUSE.y + 34);
  placeStone(world, TEAM_RED, HOUSE.x + 28, HOUSE.y - 22);
  placeStone(world, TEAM_YELLOW, HOUSE.x - 40, HOUSE.y + 52);
  placeStone(world, TEAM_RED, HOUSE.x, HOUSE.y + 132);
  placeStone(world, TEAM_YELLOW, HOUSE.x + 60, HOUSE.y + 102);
  state.turn = TEAM_RED;
  state.phase = PH_READY;
}

export function stageShot(name, world, rng) {
  if (name === 'start') {
    world.reset();
    return { screen: SCREEN_TITLE, best: 0 };
  }
  buildHouse(world);
  const state = world.state;
  if (name === 'end') {
    state.phase = PH_ENDED;
    state.endResult = { team: TEAM_RED, points: 2 };
    return { screen: SCREEN_END, best: 2 };
  }
  if (name === 'play') {
    return { screen: SCREEN_PLAY, best: 2 };
  }
  // default: a live stone mid-slide while sweeping
  state.phase = PH_SLIDING;
  const s = placeStone(world, TEAM_RED, HOUSE.x, 430);
  s.vx = 4; s.vy = -320; s.rot = 1;
  state.last = s;
  state.sweeping = true;
  return { screen: SCREEN_PLAY, best: 2 };
}

export const SHOT_W = FIELD.width;
export const SHOT_H = FIELD.height;
