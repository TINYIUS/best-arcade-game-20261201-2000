// The game itself: the bloom-ship, its petals, the thorn garden, spores, waves and
// scoring. Pure simulation — no drawing, no sound, no DOM — stepped in fixed 1/60 s
// slices so a seed always replays the same game.
//
// Events are bit flags returned by step(); sounds the step wants are queued on
// state.sfx and drained by main.js, so the world never touches audio.

import { BULLET, COMBO, ENEMIES, FIELD, LIVES, PARTICLES, PLAYER, SPORE, STEP, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_BOSS = 8;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function pickSpawnEdge(random, player) {
  for (let tries = 0; tries < 12; tries += 1) {
    const edge = random.int(0, 3);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = random.range(40, FIELD.width - 40); y = 36; }
    else if (edge === 1) { x = random.range(40, FIELD.width - 40); y = FIELD.height - 36; }
    else if (edge === 2) { x = 36; y = random.range(40, FIELD.height - 40); }
    else { x = FIELD.width - 36; y = random.range(40, FIELD.height - 40); }
    if (dist2(x, y, player.x, player.y) > 240 * 240) return { x, y };
  }
  return { x: 60, y: 60 };
}

function waveComposition(random, wave) {
  const list = [];
  const count = WAVE.baseCount + WAVE.perWave * wave;
  for (let i = 0; i < count; i += 1) {
    const roll = random.next();
    if (wave >= 3 && i % 6 === 5) list.push('brute');
    else if (wave >= 3 && roll < 0.24) list.push('weaver');
    else if (wave >= 2 && roll < 0.5) list.push('dart');
    else list.push(wave >= 2 && random.next() < 0.12 ? 'golden' : 'thorn');
  }
  if (wave % 5 === 0) list.push('brambleheart');
  // Shuffle the queue so the wave never arrives in one predictable clump.
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random.next() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    lives: LIVES,
    wave: 0,
    comboLinks: 0,
    comboTimer: 0,
    multiplier: 1,
    kills: 0,
    fireLevel: 1,
    shotsFired: 0,
    sporesGathered: 0,
    dashesUsed: 0,
    shake: 0,
    flash: 0,
    banner: '',
    bannerTimer: 0,
    phase: 'banner',
    phaseTimer: 0,
    spawnQueue: [],
    spawnTimer: 0,
    sfx: [],
    player: null,
    bullets: [],
    enemies: [],
    spores: [],
    particles: [],
    popups: [],
    stars: [],
  };

  function makePlayer() {
    return {
      x: FIELD.width / 2, y: FIELD.height / 2 + 60,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      fireTimer: 0, dashTimer: 0, dashCooldown: 0, invuln: 0,
      trailTimer: 0, alive: true,
    };
  }

  function burst(x, y, color, count, speed, life = 0.6, size = 3) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= PARTICLES.max) return;
      const a = random.angle();
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: random.range(life * 0.5, life), maxLife: life,
        size: random.range(size * 0.6, size * 1.4), color,
      });
    }
  }

  function popup(x, y, text, color) {
    state.popups.push({ x, y: Math.max(96, Math.min(FIELD.height - 40, y)), text, life: 1.1, color });
    if (state.popups.length > 24) state.popups.shift();
  }

  function spawnSpores(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const a = random.angle();
      const v = random.range(40, 170);
      state.spores.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: SPORE.life, value: 25,
      });
    }
  }

  function spawnEnemy(type) {
    const def = ENEMIES[type];
    const at = pickSpawnEdge(random, state.player);
    const speedScale = 1 + (state.wave - 1) * (WAVE.speedScale - 1) * 0.8;
    state.enemies.push({
      type, x: at.x, y: at.y, vx: 0, vy: 0,
      hp: def.hp, radius: def.radius, speed: def.speed * speedScale,
      score: def.score, sporeCount: def.spores, color: def.color,
      phase: random.angle(), lungeTimer: random.range(1.2, 2.4),
      lungeState: 0, lungeAngle: 0, spawnTimer: random.range(2.5, 4),
      flash: 0, grazeTimer: 0, born: state.time,
    });
  }

  function startWave(wave) {
    state.wave = wave;
    state.spawnQueue = waveComposition(random, wave);
    state.spawnTimer = 0.4;
    state.phase = 'banner';
    state.phaseTimer = WAVE.bannerSeconds;
    state.banner = wave % 5 === 0 ? `WAVE ${wave} — BRAMBLEHEART` : `WAVE ${wave}`;
    if (wave % 5 === 0) state.sfx.push('boss');
  }

  function killEnemy(enemy, byDash) {
    const mult = state.multiplier;
    const gained = enemy.score * mult + (byDash ? 150 * mult : 0);
    state.score += gained;
    state.kills += 1;
    // Petal weapon levels: every 12 kills the bloom-ship fans out one more shot.
    if (state.kills % 12 === 0 && state.fireLevel < 3) {
      state.fireLevel += 1;
      popup(state.player.x, state.player.y - 64, `PETALS x${state.fireLevel}`, '#8ef7ff');
      state.sfx.push('waveClear');
    }
    popup(enemy.x, enemy.y, `+${gained}`, byDash ? '#8ef7ff' : '#ffd166');
    burst(enemy.x, enemy.y, enemy.color, enemy.type === 'brambleheart' ? 40 : 14, 260);
    burst(enemy.x, enemy.y, '#ffffff', 6, 180, 0.35, 2);
    spawnSpores(enemy.x, enemy.y, enemy.sporeCount);
    state.sfx.push('pop');
    if (enemy.type === 'brambleheart') {
      state.shake = Math.max(state.shake, 14);
      for (let i = 0; i < 3; i += 1) spawnEnemy('thorn');
    } else {
      state.shake = Math.max(state.shake, 3);
    }
    enemy.hp = 0;
  }

  function hurtPlayer() {
    const p = state.player;
    if (p.invuln > 0 || p.dashTimer > 0 || !p.alive) return 0;
    state.lives -= 1;
    state.comboLinks = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.fireLevel = Math.max(1, state.fireLevel - 1);
    popup(p.x, p.y - 44, 'HIT!', '#ff5d8f');
    p.invuln = PLAYER.invulnerable;
    p.vx = -p.vx * 0.4;
    p.vy = -p.vy * 0.4;
    state.shake = 16;
    state.flash = 0.5;
    burst(p.x, p.y, '#ff5d8f', 26, 320, 0.8, 4);
    state.sfx.push('hit');
    if (state.lives <= 0) {
      p.alive = false;
      burst(p.x, p.y, '#5df2d6', 60, 420, 1.2, 4);
      burst(p.x, p.y, '#ffffff', 24, 300, 0.9, 3);
      state.sfx.push('gameOver');
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function updatePlayer(dt, input) {
    const p = state.player;
    if (!p.alive) return 0;
    p.fireTimer -= dt;
    p.dashCooldown -= dt;
    p.invuln -= dt;
    p.trailTimer -= dt;

    const move = input.move;
    const len = Math.hypot(move.x, move.y);
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
    } else {
      if (len > 0) {
        const nx = move.x / len;
        const ny = move.y / len;
        p.vx += nx * PLAYER.accel * dt;
        p.vy += ny * PLAYER.accel * dt;
      }
      const drag = Math.exp(-PLAYER.friction * dt);
      p.vx *= drag;
      p.vy *= drag;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > PLAYER.speed) {
        p.vx = (p.vx / speed) * PLAYER.speed;
        p.vy = (p.vy / speed) * PLAYER.speed;
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(28, Math.min(FIELD.width - 28, p.x));
    p.y = Math.max(28, Math.min(FIELD.height - 28, p.y));

    // Aim follows the mouse; without a mouse yet, aim where the ship drifts.
    if (input.aim.seen) p.angle = Math.atan2(input.aim.y - p.y, input.aim.x - p.x);
    else if (len > 0) p.angle = Math.atan2(move.y, move.x);

    if (input.dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      const dir = len > 0 ? { x: move.x / len, y: move.y / len } : { x: Math.cos(p.angle), y: Math.sin(p.angle) };
      p.vx = dir.x * PLAYER.dashSpeed;
      p.vy = dir.y * PLAYER.dashSpeed;
      p.dashTimer = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      state.dashesUsed += 1;
      state.sfx.push('dash');
    }

    if (p.trailTimer <= 0) {
      p.trailTimer = PLAYER.trailEvery;
      state.particles.push({
        x: p.x - Math.cos(p.angle) * 14, y: p.y - Math.sin(p.angle) * 14,
        vx: -p.vx * 0.12, vy: -p.vy * 0.12,
        life: 0.35, maxLife: 0.35, size: 5, color: '#5df2d6',
      });
    }

    if (input.firing && p.fireTimer <= 0) {
      p.fireTimer = PLAYER.fireInterval;
      // Petal weapon levels: one shot, then a pair, then a three-petal fan.
      const angles = state.fireLevel === 1 ? [0] : state.fireLevel === 2 ? [-0.07, 0.07] : [-0.14, 0, 0.14];
      for (const off of angles) {
        const spread = random.range(-0.03, 0.03);
        const a = p.angle + off + spread;
        state.bullets.push({
          x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20,
          vx: Math.cos(a) * PLAYER.bulletSpeed, vy: Math.sin(a) * PLAYER.bulletSpeed,
          life: BULLET.life,
        });
      }
      state.shotsFired += angles.length;
      state.sfx.push('shoot');
    }
    return 0;
  }

  function updateEnemies(dt) {
    const p = state.player;
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      e.flash -= dt;
      e.grazeTimer -= dt;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;
      if (e.type === 'dart') {
        e.lungeTimer -= dt;
        if (e.lungeState === 0) {
          e.vx += (nx * e.speed * 0.4 - e.vx) * dt * 2;
          e.vy += (ny * e.speed * 0.4 - e.vy) * dt * 2;
          if (e.lungeTimer <= 0) { e.lungeState = 1; e.lungeTimer = 0.5; e.lungeAngle = Math.atan2(dy, dx); }
        } else if (e.lungeState === 1) {
          e.vx *= 0.9;
          e.vy *= 0.9;
          if (e.lungeTimer <= 0) {
            e.lungeState = 2;
            e.lungeTimer = 0.45;
            e.vx = Math.cos(e.lungeAngle) * 430;
            e.vy = Math.sin(e.lungeAngle) * 430;
          }
        } else if (e.lungeTimer <= 0) {
          e.lungeState = 0;
          e.lungeTimer = random.range(1.6, 2.6);
        }
      } else if (e.type === 'weaver') {
        const wobble = Math.sin(state.time * 3 + e.phase) * 0.9;
        const px = -ny;
        const py = nx;
        e.vx = (nx + px * wobble) * e.speed;
        e.vy = (ny + py * wobble) * e.speed;
      } else if (e.type === 'brambleheart') {
        e.vx = nx * e.speed;
        e.vy = ny * e.speed;
        e.spawnTimer -= dt;
        if (e.spawnTimer <= 0 && state.enemies.length < 26) {
          e.spawnTimer = random.range(3.5, 5);
          const at = { x: e.x + random.range(-30, 30), y: e.y + random.range(-30, 30) };
          state.enemies.push({
            type: 'thorn', x: at.x, y: at.y, vx: 0, vy: 0,
            hp: 1, radius: ENEMIES.thorn.radius, speed: ENEMIES.thorn.speed, score: 50, sporeCount: 2,
            color: ENEMIES.thorn.color, phase: random.angle(),
            lungeTimer: 1, lungeState: 0, lungeAngle: 0, spawnTimer: 0, flash: 0, grazeTimer: 0, born: state.time,
          });
        }
      } else {
        const wobble = Math.sin(state.time * 2 + e.phase) * 0.25;
        e.vx += ((nx + -ny * wobble) * e.speed - e.vx) * dt * 3;
        e.vy += ((ny + nx * wobble) * e.speed - e.vy) * dt * 3;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x = Math.max(e.radius, Math.min(FIELD.width - e.radius, e.x));
      e.y = Math.max(e.radius, Math.min(FIELD.height - e.radius, e.y));
    }
  }

  function updateBullets(dt) {
    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.x < 8 || b.x > FIELD.width - 8 || b.y < 8 || b.y > FIELD.height - 8) b.life = 0;
    }
    state.bullets = state.bullets.filter((b) => b.life > 0);
  }

  function updateSpores(dt) {
    const p = state.player;
    for (const s of state.spores) {
      s.life -= dt;
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (p.alive && d < SPORE.magnetRadius) {
        const pull = SPORE.magnetSpeed * (1 - d / SPORE.magnetRadius);
        s.vx += ((p.x - s.x) / (d || 1)) * pull * dt * 6;
        s.vy += ((p.y - s.y) / (d || 1)) * pull * dt * 6;
      }
      const drag = Math.exp(-SPORE.drag * dt);
      s.vx *= drag;
      s.vy *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    state.spores = state.spores.filter((s) => s.life > 0);
  }

  function updateParticles(dt) {
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-2 * dt);
      pt.vy *= Math.exp(-2 * dt);
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const pop of state.popups) {
      pop.life -= dt;
      pop.y -= 34 * dt;
    }
    state.popups = state.popups.filter((pop) => pop.life > 0);
  }

  function collide() {
    const p = state.player;
    let events = 0;
    // Petals vs thorns.
    for (const b of state.bullets) {
      if (b.life <= 0) continue;
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const rr = e.radius + BULLET.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          b.life = 0;
          e.hp -= 1;
          e.flash = 0.12;
          burst(b.x, b.y, '#8ef7ff', 4, 140, 0.3, 2);
          if (e.hp <= 0) killEnemy(e, false);
          break;
        }
      }
    }
    state.bullets = state.bullets.filter((b) => b.life > 0);
    // The ship vs thorns: a dash blooms straight through them.
    if (p.alive) {
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const rr = e.radius + PLAYER.radius - 2;
        const d2 = dist2(p.x, p.y, e.x, e.y);
        if (d2 < rr * rr) {
          if (p.dashTimer > 0) {
            killEnemy(e, true);
          } else {
            events |= hurtPlayer();
            if (events & EVENT_OVER) break;
          }
        } else if (p.invuln <= 0 && p.dashTimer <= 0 && d2 < (rr + 26) * (rr + 26) && e.grazeTimer <= 0) {
          // Graze: a near miss pays for the risk and feeds the combo.
          e.grazeTimer = 0.5;
          const gained = 40 * state.multiplier;
          state.score += gained;
          state.comboLinks += 1;
          state.comboTimer = COMBO.windowSeconds;
          state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.comboLinks / COMBO.linksPerStep));
          popup(e.x, e.y - 18, `GRAZE +${gained}`, '#8ef7ff');
        }
      }
    }
    // Spores vs the ship: each one feeds the combo.
    if (p.alive) {
      for (const s of state.spores) {
        if (s.life <= 0) continue;
        const rr = SPORE.radius + PLAYER.radius + 6;
        if (dist2(p.x, p.y, s.x, s.y) < rr * rr) {
          s.life = 0;
          state.sporesGathered += 1;
          state.comboLinks += 1;
          state.comboTimer = COMBO.windowSeconds;
          state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.comboLinks / COMBO.linksPerStep));
          state.score += s.value * state.multiplier;
          state.sfx.push('pickup');
        }
      }
      state.spores = state.spores.filter((s) => s.life > 0);
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    return events;
  }

  function updateWaves(dt) {
    if (state.phase === 'banner') {
      state.phaseTimer -= dt;
      state.bannerTimer = state.phaseTimer;
      if (state.phaseTimer <= 0) state.phase = 'fighting';
      return 0;
    }
    if (state.phase === 'fighting') {
      if (state.spawnQueue.length > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnEnemy(state.spawnQueue.shift());
          const interval = Math.max(
            WAVE.minInterval,
            WAVE.spawnInterval * Math.pow(WAVE.intervalScale, state.wave - 1),
          );
          state.spawnTimer = interval * random.range(0.7, 1.3);
        }
      } else if (state.enemies.length === 0) {
        const bonus = WAVE.clearBonus * state.wave;
        state.score += bonus;
        popup(FIELD.width / 2, FIELD.height / 2 - 40, `WAVE CLEAR  +${bonus}`, '#8ef7ff');
        state.sfx.push('waveClear');
        state.phase = 'clear';
        state.phaseTimer = 1.4;
        return EVENT_WAVE_CLEAR;
      }
      return 0;
    }
    // 'clear': a breath, then the next wave's banner.
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) startWave(state.wave + 1);
    return 0;
  }

  function stepAttract(dt) {
    state.time += dt;
    // A slow drift of thorns and spores behind the title: no player, no deaths.
    if (random.next() < dt * 0.9 && state.enemies.length < 16) {
      const type = random.pick(['thorn', 'dart', 'weaver']);
      const def = ENEMIES[type];
      state.enemies.push({
        type, x: random.range(60, FIELD.width - 60), y: -30, vx: random.range(-14, 14), vy: random.range(26, 60),
        hp: 99, radius: def.radius, speed: 40, score: 0, sporeCount: 0,
        color: def.color, phase: random.angle(), lungeTimer: 1, lungeState: 0,
        lungeAngle: 0, spawnTimer: 0, flash: 0, grazeTimer: 0, born: state.time,
      });
    }
    for (const e of state.enemies) {
      e.y += e.vy * dt;
      e.x += e.vx * dt + Math.sin(state.time + e.phase) * 12 * dt;
    }
    state.enemies = state.enemies.filter((e) => e.y < FIELD.height + 60);
    if (random.next() < dt * 0.5 && state.spores.length < 6) {
      state.spores.push({
        x: random.range(80, FIELD.width - 80), y: random.range(80, FIELD.height - 80),
        vx: random.range(-12, 12), vy: random.range(-12, 12), life: 6, value: 0,
      });
    }
    updateSpores(dt);
    updateParticles(dt);
    state.shake = Math.max(0, state.shake - dt * 30);
    state.flash = Math.max(0, state.flash - dt * 2);
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 0;
    state.comboLinks = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.kills = 0;
    state.fireLevel = 1;
    state.shotsFired = 0;
    state.sporesGathered = 0;
    state.dashesUsed = 0;
    state.shake = 0;
    state.flash = 0;
    state.banner = '';
    state.bannerTimer = 0;
    state.phase = 'banner';
    state.phaseTimer = 0;
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.sfx = [];
    state.player = makePlayer();
    state.bullets = [];
    state.enemies = [];
    state.spores = [];
    state.particles = [];
    state.popups = [];
    // A fixed starfield, seeded once per reset so screenshots are stable.
    state.stars = [];
    for (let i = 0; i < 200; i += 1) {
      state.stars.push({
        x: random.range(0, FIELD.width), y: random.range(0, FIELD.height),
        size: random.range(0.6, 2.6), layer: random.int(1, 3),
        twinkle: random.range(0, TAU),
      });
    }
    startWave(1);
  }

  reset();

  return {
    state,
    reset,
    /**
     * Advance one fixed step. `input` is { move, aim, firing, dash } or null for
     * the title screen's attract mode; `attract` steps the backdrop only.
     */
    step(dt, input, attract) {
      if (attract) {
        stepAttract(dt);
        return 0;
      }
      state.time += dt;
      state.shake = Math.max(0, state.shake - dt * 34);
      state.flash = Math.max(0, state.flash - dt * 1.8);
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) {
          state.comboLinks = 0;
          state.multiplier = 1;
        }
      }
      let events = updatePlayer(dt, input);
      if (events & EVENT_OVER) return events;
      updateEnemies(dt);
      updateBullets(dt);
      updateSpores(dt);
      updateParticles(dt);
      events |= collide();
      if (events & EVENT_OVER) return events;
      events |= updateWaves(dt);
      return events;
    },
  };
}
