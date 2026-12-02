import { SoundEngine } from './audio.js';
import { ARENA, createEnemy, createPlayer, createRng, spawnParticles } from './entities.js';
import { renderGame } from './renderer.js';
import { spawnWave } from './waves.js';

const canvas = document.getElementById('arena');
const ctx = canvas.getContext('2d');
const sound = new SoundEngine();

const keys = new Set();
const mouse = { x: ARENA.width * 0.65, y: ARENA.height * 0.45, down: false };

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const seedParam = Number(params.get('seed') ?? '1') || 1;

const state = {
  mode: 'start',
  rng: createRng(seedParam),
  player: createPlayer(),
  enemies: [],
  bullets: [],
  enemyBullets: [],
  particles: [],
  wakes: [],
  popups: [],
  score: 0,
  highScore: 0,
  multiplier: 1,
  multTimer: 0,
  wave: 1,
  wavePause: 0,
  shake: 0,
  deathReason: '',
};

function resetGame(startImmediately = true) {
  state.rng = createRng(seedParam);
  state.player = createPlayer();
  state.enemies = spawnWave(1, state.rng);
  state.bullets = [];
  state.enemyBullets = [];
  state.particles = [];
  state.wakes = [];
  state.popups = [];
  state.score = 0;
  state.multiplier = 1;
  state.multTimer = 0;
  state.wave = 1;
  state.wavePause = 0;
  state.shake = 0;
  state.deathReason = '';
  state.mode = startImmediately ? 'play' : 'start';
}

function triggerDash() {
  const p = state.player;
  if (state.mode !== 'play' || p.dashCooldown > 0 || p.dashTimer > 0) return;

  let dx = 0;
  let dy = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;

  if (dx === 0 && dy === 0) {
    dx = Math.cos(p.angle);
    dy = Math.sin(p.angle);
  } else {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
  }

  p.dashDirX = dx;
  p.dashDirY = dy;
  p.dashTimer = 0.16;
  p.dashCooldown = p.dashMaxCooldown;
  p.invulnTimer = Math.max(p.invulnTimer, 0.24);
  state.wakes.push({ x1: p.x, y1: p.y, x2: p.x + dx * 120, y2: p.y + dy * 120, life: 0.35, maxLife: 0.35 });
  sound.playDash();
}

function addScore(base, x, y, color = '#00f5d4') {
  const pts = base * state.multiplier;
  state.score += pts;
  if (state.score > state.highScore) state.highScore = state.score;
  state.multTimer = 3.2;
  state.popups.push({ x, y: y - 10, text: `+${pts}`, color, life: 0.75, maxLife: 0.75 });
}

function damagePlayer(reason) {
  const p = state.player;
  if (p.invulnTimer > 0) return;
  p.lives -= 1;
  p.invulnTimer = 1.4;
  state.multiplier = 1;
  state.shake = 1.0;
  sound.playHit();
  spawnParticles(state.particles, p.x, p.y, '#00f5d4', 22, 260, state.rng);

  if (p.lives <= 0) {
    state.deathReason = reason;
    state.mode = 'gameover';
  }
}

function update(dt) {
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3.5);
  if (state.mode !== 'play') return;

  const p = state.player;
  if (p.fireCooldown > 0) p.fireCooldown -= dt;
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

  if (state.multTimer > 0) {
    state.multTimer -= dt;
    if (state.multTimer <= 0 && state.multiplier > 1) {
      state.multiplier -= 1;
      state.multTimer = 1.5;
    }
  }

  p.angle = Math.atan2(mouse.y - p.y, mouse.x - p.x);

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.vx = p.dashDirX * 860;
    p.vy = p.dashDirY * 860;
  } else {
    let mx = 0;
    let my = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
    }
    p.vx = mx * p.speed;
    p.vy = my * p.speed;
  }

  p.x = Math.max(ARENA.pad + p.radius, Math.min(ARENA.width - ARENA.pad - p.radius, p.x + p.vx * dt));
  p.y = Math.max(ARENA.topMargin + ARENA.pad + p.radius, Math.min(ARENA.height - ARENA.pad - p.radius, p.y + p.vy * dt));

  p.trail.push({ x: p.x, y: p.y });
  if (p.trail.length > 8) p.trail.shift();

  // Fire
  if ((mouse.down || keys.has('Space')) && p.fireCooldown <= 0) {
    p.fireCooldown = 0.11;
    const sp = 760;
    state.bullets.push({
      x: p.x + Math.cos(p.angle) * 18,
      y: p.y + Math.sin(p.angle) * 18,
      vx: Math.cos(p.angle) * sp,
      vy: Math.sin(p.angle) * sp,
    });
    sound.playShot();
  }

  // Update player bullets
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 10 || b.x > ARENA.width - 10 || b.y < ARENA.topMargin || b.y > ARENA.height - 10) {
      state.bullets.splice(i, 1);
    }
  }

  // Update enemies
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hitFlash > 0) e.hitFlash -= dt;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;

    if (e.type === 'sniper') {
      if (dist > 340) {
        e.x += dirX * e.speed * dt;
        e.y += dirY * e.speed * dt;
      }
      e.fireTimer -= dt;
      if (e.fireTimer <= 0.7 && e.telegraph === 0) {
        e.telegraph = 0.7;
        e.aimAngle = Math.atan2(dy, dx);
      }
      if (e.telegraph > 0) {
        e.telegraph -= dt;
        if (e.telegraph <= 0) {
          e.telegraph = 0;
          e.fireTimer = 2.6;
          state.enemyBullets.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(e.aimAngle) * 430,
            vy: Math.sin(e.aimAngle) * 430,
            grazed: false,
            source: 'SNIPER BEAM',
          });
        }
      }
    } else {
      e.x += dirX * e.speed * dt;
      e.y += dirY * e.speed * dt;
    }
    e.angle += dt * (e.type === 'splitter' ? 2.4 : 1.5);

    // Dash shatter check
    if (p.dashTimer > 0 && dist < p.radius + e.radius + 14) {
      if (e.shielded) {
        e.shielded = false;
        state.multiplier = Math.min(8, state.multiplier + 1);
        addScore(150, e.x, e.y, '#ffd60a');
        spawnParticles(state.particles, e.x, e.y, '#ffd60a', 14, 220, state.rng);
      } else {
        e.hp = 0;
      }
    } else if (dist < p.radius + e.radius - 2) {
      damagePlayer(`COLLIDED WITH ${e.type.toUpperCase()} ON WAVE ${String(state.wave).padStart(2, '0')}`);
    }

    // Bullet collisions
    for (let j = state.bullets.length - 1; j >= 0; j--) {
      const b = state.bullets[j];
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + 5) {
        state.bullets.splice(j, 1);
        if (e.shielded) {
          spawnParticles(state.particles, b.x, b.y, '#ffd60a', 5, 140, state.rng);
        } else {
          e.hp -= 1;
          e.hitFlash = 0.08;
        }
      }
    }

    if (e.hp <= 0) {
      addScore(e.score, e.x, e.y, e.color);
      spawnParticles(state.particles, e.x, e.y, e.color, 16, 220, state.rng);
      sound.playKill(e.type === 'guardian' || e.type === 'splitter');
      if (e.type === 'splitter') {
        state.enemies.push(createEnemy('shard', e.x - 14, e.y - 10));
        state.enemies.push(createEnemy('shard', e.x + 14, e.y + 10));
      }
      state.enemies.splice(i, 1);
    }
  }

  // Enemy bullets & graze risk multiplier
  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const eb = state.enemyBullets[i];
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    const d = Math.hypot(eb.x - p.x, eb.y - p.y);
    if (!eb.grazed && d < p.radius + 26 && d >= p.radius + 4) {
      eb.grazed = true;
      state.multiplier = Math.min(8, state.multiplier + 1);
      addScore(50, p.x, p.y - 14, '#ffd60a');
      sound.playGraze();
    }
    if (d < p.radius + 4) {
      state.enemyBullets.splice(i, 1);
      damagePlayer(`DESTROYED BY ${eb.source} ON WAVE ${String(state.wave).padStart(2, '0')}`);
      continue;
    }
    if (eb.x < 10 || eb.x > ARENA.width - 10 || eb.y < ARENA.topMargin || eb.y > ARENA.height - 10) {
      state.enemyBullets.splice(i, 1);
    }
  }

  // Particles, wakes, popups
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.wakes.length - 1; i >= 0; i--) {
    state.wakes[i].life -= dt;
    if (state.wakes[i].life <= 0) state.wakes.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.y -= 28 * dt;
    pop.life -= dt;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }

  // Next wave
  if (state.enemies.length === 0) {
    state.wave += 1;
    if (state.wave % 5 === 0 && state.player.lives < 3) {
      state.player.lives += 1;
    }
    state.enemies = spawnWave(state.wave, state.rng);
    sound.playWave();
    state.popups.push({ x: ARENA.width / 2, y: ARENA.height * 0.45, text: `WAVE ${String(state.wave).padStart(2, '0')}`, color: '#00f5d4', life: 1.2, maxLife: 1.2 });
  }
}

// Deterministic screenshot staging
function setupShot(mode) {
  if (mode === 'start') {
    resetGame(false);
    return;
  }
  if (mode === 'play') {
    resetGame(true);
    state.wave = 3;
    state.score = 14800;
    state.highScore = 14800;
    state.multiplier = 4;
    state.enemies = spawnWave(3, state.rng);
    for (let i = 0; i < 45; i++) update(1 / 60);
    return;
  }
  if (mode === 'action') {
    resetGame(true);
    state.wave = 5;
    state.score = 42650;
    state.highScore = 42650;
    state.multiplier = 7;
    state.player.lives = 2;
    state.enemies = spawnWave(5, state.rng);
    for (let i = 0; i < 65; i++) update(1 / 60);
    triggerDash();
    for (let i = 0; i < 6; i++) update(1 / 60);
    return;
  }
  if (mode === 'end') {
    resetGame(true);
    state.wave = 5;
    state.score = 48920;
    state.highScore = 52400;
    state.player.lives = 0;
    state.deathReason = 'DESTROYED BY SNIPER BEAM ON WAVE 05';
    state.mode = 'gameover';
  }
}

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (state.mode === 'start' && (e.code === 'Space' || e.code === 'Enter')) {
    resetGame(true);
  } else if (state.mode === 'gameover' && (e.code === 'KeyR' || e.code === 'Space' || e.code === 'Enter')) {
    resetGame(true);
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    triggerDash();
  } else if (e.code === 'KeyM') {
    sound.toggleMute();
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * ARENA.width;
  mouse.y = ((e.clientY - rect.top) / rect.height) * ARENA.height;
});

canvas.addEventListener('mousedown', (e) => {
  if (state.mode === 'start' || state.mode === 'gameover') {
    resetGame(true);
    return;
  }
  if (e.button === 2) {
    triggerDash();
  } else {
    mouse.down = true;
  }
});

canvas.addEventListener('mouseup', () => {
  mouse.down = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

if (shotMode) {
  setupShot(shotMode);
  renderGame(ctx, state);
} else {
  resetGame(false);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderGame(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
