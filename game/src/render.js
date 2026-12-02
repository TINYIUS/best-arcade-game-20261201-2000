// Everything the eye sees: the neon garden, the bloom-ship, the thorns, the HUD
// (score at the top, hearts in a corner, the wave number) and the four screens.
// All art is drawn on the canvas — no images, no fonts from the network.

import { ENEMIES, FIELD, FONT, LIVES, PALETTE, PLAYER, SPORE, WAVE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function fmt(n) {
  return n.toLocaleString('en-US');
}

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.2, y, x - s * 0.7, y - s, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.2, y, x, y + s * 0.9);
  ctx.closePath();
}

function starPath(ctx, x, y, r, points, inner) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * inner;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function polygon(ctx, x, y, r, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rot + (i * TAU) / sides;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewW = 0;
  let viewH = 0;
  let scale = 1;
  let offX = 0;
  let offY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = canvas.clientWidth;
    viewH = canvas.clientHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    scale = Math.min(viewW / FIELD.width, viewH / FIELD.height);
    offX = (viewW - FIELD.width * scale) / 2;
    offY = (viewH - FIELD.height * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
  }

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.backdrop);
    g.addColorStop(0.55, PALETTE.deep);
    g.addColorStop(1, PALETTE.arena);
    ctx.fillStyle = g;
    ctx.fillRect(-40, -40, FIELD.width + 80, FIELD.height + 80);

    // Two soft nebulae, fixed in the garden so the backdrop never distracts.
    const neb1 = ctx.createRadialGradient(260, 150, 10, 260, 150, 340);
    neb1.addColorStop(0, 'rgba(93, 242, 214, 0.16)');
    neb1.addColorStop(1, 'rgba(93, 242, 214, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const neb2 = ctx.createRadialGradient(1050, 580, 10, 1050, 580, 380);
    neb2.addColorStop(0, 'rgba(255, 93, 143, 0.16)');
    neb2.addColorStop(1, 'rgba(255, 93, 143, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // A faint dot grid so the dark field never reads as empty.
    ctx.fillStyle = 'rgba(180, 170, 230, 0.05)';
    for (let gx = 80; gx < FIELD.width; gx += 80) {
      for (let gy = 80; gy < FIELD.height; gy += 80) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    for (const s of state.stars) {
      const tw = 0.45 + 0.35 * Math.sin(state.time * (1 + s.layer * 0.4) + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.layer === 3 ? '#cfe9ff' : '#8f86c2';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // The garden's edge: a glowing rounded fence the ship never leaves.
    ctx.strokeStyle = PALETTE.arenaLine;
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, FIELD.width - 28, FIELD.height - 28);
    ctx.strokeStyle = 'rgba(93, 242, 214, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(20, 20, FIELD.width - 40, FIELD.height - 40);
  }

  function drawPlayer(state) {
    const p = state.player;
    if (!p.alive) return;
    if (p.invuln > 0 && Math.floor(state.time * 14) % 2 === 0) return; // blink while protected
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.dashTimer > 0) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = PALETTE.player;
      ctx.beginPath();
      ctx.arc(-p.vx * 0.03, -p.vy * 0.03, PLAYER.radius + 12, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Six petals, slowly turning; the ship's nose points at the aim.
    ctx.rotate(p.angle);
    for (let i = 0; i < 6; i += 1) {
      const a = (i * TAU) / 6 + state.time * 0.7;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? PALETTE.player : '#2fbf9f';
      ctx.beginPath();
      ctx.ellipse(13, 0, 11, 6.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0a0618';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, TAU);
    ctx.fill();
    // A short aim tick so the firing direction is always readable.
    ctx.strokeStyle = 'rgba(142, 247, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(state, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    const body = flash ? '#ffffff' : e.color;
    if (e.type === 'thorn' || e.type === 'golden') {
      ctx.rotate(state.time * 1.4 + e.phase);
      ctx.shadowColor = body;
      ctx.shadowBlur = e.type === 'golden' ? 22 : 14;
      ctx.fillStyle = body;
      starPath(ctx, 0, 0, e.radius + 5, 8, 0.55);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a0a18';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
    } else if (e.type === 'dart') {
      const lunging = e.lungeState === 1;
      // Telegraph: a dashed line at the player while the dart winds up.
      if (lunging) {
        const pa = Math.atan2(state.player.y - e.y, state.player.x - e.x);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 159, 67, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(Math.cos(pa) * (e.radius + 8), Math.sin(pa) * (e.radius + 8));
        ctx.lineTo(Math.cos(pa) * (e.radius + 150), Math.sin(pa) * (e.radius + 150));
        ctx.stroke();
        ctx.restore();
      }
      ctx.shadowColor = body;
      ctx.shadowBlur = 14;
      ctx.rotate(e.lungeState === 2 ? e.lungeAngle : Math.atan2(e.vy, e.vx));
      ctx.fillStyle = lunging ? '#ffffff' : body;
      ctx.beginPath();
      ctx.moveTo(e.radius + 6, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.75);
      ctx.lineTo(-e.radius * 0.5, 0);
      ctx.lineTo(-e.radius, e.radius * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      if (lunging) {
        ctx.strokeStyle = 'rgba(255, 159, 67, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-e.radius - 14, 0);
        ctx.lineTo(-e.radius, 0);
        ctx.stroke();
      }
    } else if (e.type === 'weaver') {
      ctx.rotate(state.time * 0.8 + e.phase);
      ctx.shadowColor = body;
      ctx.shadowBlur = 14;
      ctx.fillStyle = body;
      polygon(ctx, 0, 0, e.radius, 6, 0);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      polygon(ctx, 0, 0, e.radius + 6, 6, Math.PI / 6);
      ctx.stroke();
      ctx.fillStyle = '#1c0f38';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
    } else if (e.type === 'brute') {
      ctx.rotate(state.time * 0.5 + e.phase);
      ctx.shadowColor = body;
      ctx.shadowBlur = 16;
      ctx.fillStyle = body;
      polygon(ctx, 0, 0, e.radius, 8, 0);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#3d0a0a';
      polygon(ctx, 0, 0, e.radius * 0.55, 8, Math.PI / 8);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, TAU);
      ctx.fill();
    } else {
      // Brambleheart: a great rose, its petals turning, its heart glowing.
      ctx.rotate(state.time * 0.6);
      for (let ring = 0; ring < 2; ring += 1) {
        for (let i = 0; i < 8; i += 1) {
          const a = (i * TAU) / 8 + ring * 0.4;
          ctx.save();
          ctx.rotate(a);
          ctx.fillStyle = ring === 0 ? '#ff2e63' : '#c9184a';
          ctx.beginPath();
          ctx.ellipse(e.radius * 0.72, 0, 20, 11, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.fillStyle = flash ? '#ffffff' : '#ff8fab';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.42, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2a0613';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.2, 0, TAU);
      ctx.fill();
      // Its health, as a ring, so the fight's length is visible at a glance.
      const maxHp = ENEMIES.brambleheart.hp;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 10, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, e.hp / maxHp));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullets(state) {
    for (const b of state.bullets) {
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(a);
      ctx.fillStyle = PALETTE.bullet;
      ctx.shadowColor = '#8ef7ff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 4.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawSpores(state) {
    for (const s of state.spores) {
      const blink = s.life < 2 ? (Math.sin(state.time * 12) > 0 ? 1 : 0.35) : 1;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.fillStyle = PALETTE.spore;
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(s.x, s.y, SPORE.radius, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff7dd';
      ctx.beginPath();
      ctx.arc(s.x, s.y, SPORE.radius * 0.45, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.textAlign = 'center';
    ctx.font = `700 17px ${FONT}`;
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.min(1, pop.life / 0.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best) {
    ctx.textBaseline = 'alphabetic';
    // Lives: hearts, top-left, with a small label so the count is unmistakable.
    ctx.textAlign = 'left';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('LIVES', 28, 34);
    for (let i = 0; i < LIVES; i += 1) {
      const x = 36 + i * 30;
      const y = 52;
      if (i < state.lives) {
        ctx.fillStyle = '#ff5d8f';
        ctx.shadowColor = '#ff5d8f';
        ctx.shadowBlur = 8;
      } else {
        ctx.fillStyle = 'rgba(157, 148, 199, 0.28)';
        ctx.shadowBlur = 0;
      }
      heartPath(ctx, x, y, 11);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Score, top-centre, big and bright.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.shadowColor = 'rgba(93, 242, 214, 0.55)';
    ctx.shadowBlur = 14;
    ctx.fillText(fmt(state.score), FIELD.width / 2, 72);
    ctx.shadowBlur = 0;
    // Combo, under the score: the risk-reward meter.
    if (state.multiplier > 1 || state.comboLinks > 0) {
      const label = state.multiplier > 1 ? `COMBO x${state.multiplier}` : `COMBO x1`;
      ctx.fillStyle = state.multiplier > 1 ? '#ffd166' : PALETTE.muted;
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText(label, FIELD.width / 2, 96);
      const frac = Math.max(0, state.comboTimer / 3.5);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.fillRect(FIELD.width / 2 - 60, 104, 120, 5);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(FIELD.width / 2 - 60, 104, 120 * frac, 5);
    }
    // Wave, top-right; best score beneath it.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('WAVE', FIELD.width - 28, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(String(state.wave), FIELD.width - 28, 72);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(`BEST ${fmt(Math.max(best, state.score))}`, FIELD.width - 28, 96);
    // Dash readiness, bottom-left.
    const p = state.player;
    const dashReady = p.dashCooldown <= 0;
    ctx.textAlign = 'left';
    ctx.fillStyle = dashReady ? PALETTE.player : PALETTE.muted;
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(dashReady ? 'DASH READY  [SHIFT]' : 'DASH …', 28, FIELD.height - 28);
    if (!dashReady) {
      const frac = 1 - p.dashCooldown / PLAYER.dashCooldown;
      ctx.fillStyle = 'rgba(93, 242, 214, 0.25)';
      ctx.fillRect(28, FIELD.height - 20, 110, 4);
      ctx.fillStyle = PALETTE.player;
      ctx.fillRect(28, FIELD.height - 20, 110 * frac, 4);
    }
    // Petal weapon level, when it has grown past a single shot.
    if (state.fireLevel > 1) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText(`PETALS x${state.fireLevel}`, 28, FIELD.height - 52);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('WASD move · mouse aim · hold click to fire · P pause · M mute', FIELD.width - 28, FIELD.height - 28);
  }

  function drawBanner(state) {
    if (state.phase !== 'banner' || state.bannerTimer <= 0) return;
    const a = Math.min(1, (WAVE.bannerSeconds - state.bannerTimer) / 0.15, state.bannerTimer / 0.4);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 54px ${FONT}`;
    ctx.shadowColor = 'rgba(255, 93, 143, 0.6)';
    ctx.shadowBlur = 24;
    ctx.fillText(state.banner, FIELD.width / 2, FIELD.height / 2 - 60);
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = 'rgba(93, 242, 214, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 24, 0.45)';
    ctx.fillRect(-40, -40, FIELD.width + 80, FIELD.height + 80);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.player;
    ctx.font = `800 92px ${FONT}`;
    ctx.shadowColor = 'rgba(93, 242, 214, 0.7)';
    ctx.shadowBlur = 32;
    ctx.fillText('PETALSTORM', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('a bloom-ship arcade · shoot the thorns · gather the spores', FIELD.width / 2, 292);
    panel(FIELD.width / 2 - 340, 330, 680, 176);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('WASD / arrows — fly      Mouse — aim      Hold click / Space — fire petals', FIELD.width / 2, 368);
    ctx.fillText('SHIFT / right-click — bloom dash through thorns      P — pause      M — mute', FIELD.width / 2, 400);
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('Spores feed your combo — longer chains pay more. Dashing kills, too.', FIELD.width / 2, 444);
    ctx.fillText('Golden thorns pay triple · near misses feed your combo', FIELD.width / 2, 474);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(`BEST  ${fmt(best)}`, FIELD.width / 2, 520);
    }
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('CLICK OR PRESS SPACE TO BLOOM', FIELD.width / 2, 580);
    ctx.restore();
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 6, 24, 0.6)';
    ctx.fillRect(-40, -40, FIELD.width + 80, FIELD.height + 80);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 56px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Press P or click to keep blooming', FIELD.width / 2, FIELD.height / 2 + 34);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(10, 6, 24, 0.72)';
    ctx.fillRect(-40, -40, FIELD.width + 80, FIELD.height + 80);
    panel(FIELD.width / 2 - 330, 150, 660, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d8f';
    ctx.font = `800 64px ${FONT}`;
    ctx.shadowColor = 'rgba(255, 93, 143, 0.6)';
    ctx.shadowBlur = 24;
    ctx.fillText('GAME OVER', FIELD.width / 2, 240);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 292);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 58px ${FONT}`;
    ctx.fillText(fmt(state.score), FIELD.width / 2, 356);
    ctx.fillStyle = state.score >= best && state.score > 0 ? '#ffd166' : PALETTE.muted;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText(
      state.score >= best && state.score > 0 ? `★ NEW BEST! ★` : `BEST  ${fmt(best)}`,
      FIELD.width / 2, 394,
    );
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText(
      `Reached wave ${state.wave}  ·  ${state.kills} thorns bloomed  ·  ${state.sporesGathered} spores gathered`,
      FIELD.width / 2, 436,
    );
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO BLOOM AGAIN', FIELD.width / 2, 512);
    ctx.restore();
  }

  function draw(state, screen, best) {
    resize();
    ctx.save();
    if (state.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawBackground(state);
    drawSpores(state);
    drawBullets(state);
    for (const e of state.enemies) drawEnemy(state, e);
    drawPlayer(state);
    drawParticles(state);
    drawPopups(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state, best);
      drawBanner(state);
    }
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 60, 90, ${Math.min(0.28, state.flash * 0.4)})`;
      ctx.fillRect(-40, -40, FIELD.width + 80, FIELD.height + 80);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw, resize };
}
