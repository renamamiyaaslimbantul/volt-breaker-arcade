import { ARENA } from './entities.js';

/** Renders the VOLT BREAKER arena, entities, HUD, and state overlays. */
export function renderGame(ctx, state) {
  const { width, height, topMargin } = ARENA;

  ctx.save();
  if (state.shake > 0) {
    const mag = state.shake * 7;
    ctx.translate((state.rng() - 0.5) * mag, (state.rng() - 0.5) * mag);
  }

  // Deep dark arena background
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, width, height);

  // Subtle tactical grid
  ctx.strokeStyle = '#11192c';
  ctx.lineWidth = 1;
  const step = 48;
  ctx.beginPath();
  for (let x = 0; x <= width; x += step) {
    ctx.moveTo(x, topMargin);
    ctx.lineTo(x, height);
  }
  for (let y = topMargin; y <= height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Arena playfield border
  ctx.strokeStyle = '#233559';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, topMargin, width - 20, height - topMargin - 10);

  // Arc-lightning dash wakes
  for (const wake of state.wakes) {
    const alpha = Math.max(0, wake.life / wake.maxLife);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 214, 10, ${alpha})`;
    ctx.lineWidth = 6 * alpha;
    ctx.shadowColor = '#ffd60a';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(wake.x1, wake.y1);
    ctx.lineTo(wake.x2, wake.y2);
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Enemy sniper laser telegraphs
  for (const e of state.enemies) {
    if (e.type === 'sniper' && e.telegraph > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 42, 133, ${0.25 + 0.65 * (1 - e.telegraph)})`;
      ctx.lineWidth = e.telegraph < 0.25 ? 2.5 : 1.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(e.aimAngle) * 1400, e.y + Math.sin(e.aimAngle) * 1400);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Player bullets
  ctx.save();
  ctx.shadowColor = '#00f5d4';
  ctx.shadowBlur = 10;
  for (const b of state.bullets) {
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Enemy bullets
  ctx.save();
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 10;
  for (const eb of state.enemyBullets) {
    ctx.fillStyle = '#ff5c8a';
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Enemies
  for (const e of state.enemies) {
    drawEnemy(ctx, e);
  }

  // Player
  drawPlayer(ctx, state.player);

  // Floating score/graze popups
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Top HUD Bar
  drawHud(ctx, state);

  // Overlays
  if (state.mode === 'start') {
    drawStartOverlay(ctx, state);
  } else if (state.mode === 'gameover') {
    drawGameOverOverlay(ctx, state);
  }
}

function drawPlayer(ctx, p) {
  // Trail
  for (let i = 0; i < p.trail.length; i++) {
    const t = p.trail[i];
    const alpha = ((i + 1) / p.trail.length) * 0.35;
    ctx.fillStyle = p.dashTimer > 0 ? `rgba(255, 214, 10, ${alpha})` : `rgba(0, 245, 212, ${alpha})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, p.radius * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0 && p.dashTimer <= 0) {
    return;
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.shadowColor = p.dashTimer > 0 ? '#ffd60a' : '#00f5d4';
  ctx.shadowBlur = 16;
  ctx.fillStyle = p.dashTimer > 0 ? '#ffd60a' : '#00f5d4';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#070a12';
  ctx.beginPath();
  ctx.arc(2, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  ctx.shadowColor = e.color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;

  if (e.type === 'drifter' || e.type === 'shard') {
    ctx.beginPath();
    ctx.moveTo(e.radius, 0);
    ctx.lineTo(0, e.radius * 0.85);
    ctx.lineTo(-e.radius, 0);
    ctx.lineTo(0, -e.radius * 0.85);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'splitter') {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const r = e.radius;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'sniper') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const r = e.radius;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'guardian') {
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.72, 0, Math.PI * 2);
    ctx.fill();
    if (e.shielded) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHud(ctx, state) {
  const { width, topMargin } = ARENA;
  ctx.fillStyle = '#0c1120';
  ctx.fillRect(0, 0, width, topMargin - 6);
  ctx.strokeStyle = '#1f2e4d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, topMargin - 6);
  ctx.lineTo(width, topMargin - 6);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  const y = (topMargin - 6) / 2;

  // Score (top-left)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8aa2c8';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText('SCORE', 24, y - 13);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText(String(state.score).padStart(7, '0'), 24, y + 10);

  // High score
  ctx.fillStyle = '#8aa2c8';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText('HIGH', 190, y - 13);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillText(String(Math.max(state.score, state.highScore)).padStart(7, '0'), 190, y + 10);

  // Risk Multiplier
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8aa2c8';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText('RISK MULT', width * 0.42, y - 13);
  ctx.fillStyle = state.multiplier >= 4 ? '#ffd60a' : '#00f5d4';
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText(`x${state.multiplier}`, width * 0.42, y + 10);

  // Wave
  ctx.fillStyle = '#8aa2c8';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText('WAVE', width * 0.58, y - 13);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText(String(state.wave).padStart(2, '0'), width * 0.58, y + 10);

  // Dash meter
  const dashPct = Math.max(0, Math.min(1, 1 - state.player.dashCooldown / state.player.dashMaxCooldown));
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8aa2c8';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText('PHASE DASH', width * 0.69, y - 13);
  ctx.fillStyle = '#182238';
  ctx.fillRect(width * 0.69, y + 2, 120, 12);
  ctx.fillStyle = dashPct >= 1 ? '#ffd60a' : '#00bbf9';
  ctx.fillRect(width * 0.69, y + 2, 120 * dashPct, 12);

  // Lives (top-right corner)
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8aa2c8';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText('LIVES', width - 24, y - 13);
  for (let i = 0; i < 3; i++) {
    const lx = width - 32 - i * 26;
    const ly = y + 10;
    ctx.fillStyle = i < state.player.lives ? '#00f5d4' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(lx, ly - 8);
    ctx.lineTo(lx + 9, ly + 6);
    ctx.lineTo(lx - 9, ly + 6);
    ctx.closePath();
    ctx.fill();
  }
}

function drawStartOverlay(ctx, state) {
  const { width, height } = ARENA;
  ctx.fillStyle = 'rgba(7, 10, 18, 0.78)';
  ctx.fillRect(0, ARENA.topMargin, width, height - ARENA.topMargin);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#00f5d4';
  ctx.font = 'bold 64px ui-monospace, monospace';
  ctx.fillText('VOLT BREAKER', width / 2, height * 0.36);

  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 18px ui-monospace, monospace';
  ctx.fillText('PHASE DASH THROUGH THREATS · GRAZE BULLETS FOR x8 MULTIPLIER', width / 2, height * 0.45);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px ui-monospace, monospace';
  ctx.fillText('WASD / ARROWS: Move   ·   MOUSE / SPACE: Aim & Fire   ·   SHIFT / RIGHT-CLICK: Phase Dash', width / 2, height * 0.56);
  ctx.fillText('SHATTER PURPLE GUARDIAN SHIELDS WITH YOUR GOLDEN DASH WAKE', width / 2, height * 0.61);

  ctx.fillStyle = '#00f5d4';
  ctx.font = 'bold 22px ui-monospace, monospace';
  ctx.fillText('PRESS SPACE OR CLICK TO START', width / 2, height * 0.74);
}

function drawGameOverOverlay(ctx, state) {
  const { width, height } = ARENA;
  ctx.fillStyle = 'rgba(7, 10, 18, 0.84)';
  ctx.fillRect(0, ARENA.topMargin, width, height - ARENA.topMargin);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff2a85';
  ctx.font = 'bold 58px ui-monospace, monospace';
  ctx.fillText('GAME OVER', width / 2, height * 0.34);

  ctx.fillStyle = '#fca5a5';
  ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillText(state.deathReason, width / 2, height * 0.42);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px ui-monospace, monospace';
  ctx.fillText(`FINAL SCORE: ${state.score}`, width / 2, height * 0.53);

  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 18px ui-monospace, monospace';
  ctx.fillText(`WAVE REACHED: ${String(state.wave).padStart(2, '0')}   ·   HIGH SCORE: ${Math.max(state.score, state.highScore)}`, width / 2, height * 0.60);

  ctx.fillStyle = '#00f5d4';
  ctx.font = 'bold 22px ui-monospace, monospace';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', width / 2, height * 0.73);
}
