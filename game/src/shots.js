// The screenshot scenes behind ?shot=title|play|battle|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot — chase spores, keep clear of thorns, fire at the nearest one, dash out
// of a crowd — so the frame is what a short game really looks like, and the same
// seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 24;
const BATTLE_SECONDS = 58;
const END_PLAY_SECONDS = 42;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** How far the play pilot looks ahead for danger; the end pilot looks barely ahead. */
const HORIZON_PLAY = 0.9;
const HORIZON_END = 0.2;

function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - state.player.x, e.y - state.player.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best === null ? null : { enemy: best, dist: bestD };
}

function nearestSpore(state) {
  let best = null;
  let bestD = Infinity;
  for (const s of state.spores) {
    if (s.life <= 0) continue;
    const d = Math.hypot(s.x - state.player.x, s.y - state.player.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best === null ? null : { spore: best, dist: bestD };
}

/** Seconds until standing still runs the ship into a thorn; Infinity when it never does. */
function timeToHit(state, vx, vy, horizon) {
  const p = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - 28, Math.max(28, p.x + vx * t));
    const y = Math.min(FIELD.height - 28, Math.max(28, p.y + vy * t));
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      const ex = e.x + e.vx * t;
      const ey = e.y + e.vy * t;
      const rr = e.radius + 15;
      if ((ex - x) * (ex - x) + (ey - y) * (ey - y) < rr * rr) return t;
    }
  }
  return Infinity;
}

/**
 * The pilot: a move vector, an aim point and whether to fire. It flees the nearest
 * thorn when one is close, otherwise drifts toward the nearest spore (or the
 * nearest enemy, to keep the fight in frame), and fires whenever a thorn is near.
 */
function autopilot(state, horizon, skilled) {
  const p = state.player;
  const foe = nearestEnemy(state);
  const spore = nearestSpore(state);
  let tx = FIELD.width / 2;
  let ty = FIELD.height / 2;
  if (foe && foe.dist < 170) {
    // Flee: away from the threat, toward the middle of the garden.
    const away = Math.atan2(p.y - foe.enemy.y, p.x - foe.enemy.x);
    tx = p.x + Math.cos(away) * 300;
    ty = p.y + Math.sin(away) * 300;
  } else if (spore && spore.dist < 320) {
    tx = spore.spore.x;
    ty = spore.spore.y;
  } else if (foe) {
    // Hold a firing distance, pulled toward the middle so the fight stays in frame.
    const a = Math.atan2(foe.enemy.y - p.y, foe.enemy.x - p.x);
    const hx = foe.enemy.x - Math.cos(a) * 190;
    const hy = foe.enemy.y - Math.sin(a) * 190;
    tx = hx * 0.65 + (FIELD.width / 2) * 0.35;
    ty = hy * 0.65 + (FIELD.height / 2) * 0.35;
  }
  let mx = tx - p.x;
  let my = ty - p.y;
  const len = Math.hypot(mx, my) || 1;
  mx /= len;
  my /= len;
  // If the chosen way is hit soon, try the other ways and take the safest.
  const speed = 340;
  if (timeToHit(state, mx * speed, my * speed, horizon) < horizon * 0.6) {
    const tries = [
      [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1],
    ];
    let bestT = 0;
    let best = [mx, my];
    for (const [dx, dy] of tries) {
      const n = Math.hypot(dx, dy);
      const t = timeToHit(state, (dx / n) * speed, (dy / n) * speed, horizon);
      if (t > bestT) { bestT = t; best = [dx / n, dy / n]; }
    }
    [mx, my] = best;
  }
  const aim = foe ? { x: foe.enemy.x, y: foe.enemy.y, seen: true } : { x: p.x, y: p.y - 100, seen: true };
  const dash = skilled && foe !== null && foe.dist < 70 && p.dashCooldown <= 0;
  // Fire in bursts with a short breather, as a human does: it keeps the garden
  // crowded enough to be worth screenshotting, and it is how the game is played.
  const firing = skilled && foe !== null && foe.dist < 560 && (state.time % 1.7) < 1.15;
  return {
    move: { x: mx, y: my },
    aim,
    firing,
    dash,
  };
}

function idleInput(state) {
  return { move: { x: 0, y: 0 }, aim: { x: state.player.x, y: state.player.y - 100, seen: true }, firing: false, dash: false };
}

/**
 * Set `world` to the named scene (title, play, battle or end; any other name is
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'battle' && name !== 'end') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const seconds = name === 'play' ? PLAY_SECONDS : name === 'battle' ? BATTLE_SECONDS : END_LIMIT_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  let over = false;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const givingUp = name === 'end' && state.time > END_PLAY_SECONDS;
    const input = givingUp ? idleInput(state) : autopilot(state, horizon, true);
    const events = world.step(STEP, input, false);
    if (events & EVENT_OVER) { over = true; break; }
    // Stop on a busy frame, not a fixed clock: the wave at its fullest, mid-fight.
    if (!givingUp && state.phase === 'fighting') {
      if (name === 'play' && state.time > 10 && state.enemies.length >= 7) break;
      if (name === 'battle' && state.wave >= 3 && state.enemies.length >= 9) break;
    }
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
