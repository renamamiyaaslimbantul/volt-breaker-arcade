/** Arena dimensions and entity factories for VOLT BREAKER. */
export const ARENA = {
  width: 1280,
  height: 720,
  topMargin: 68,
  pad: 24,
};

export function createRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createPlayer() {
  return {
    x: ARENA.width * 0.5,
    y: (ARENA.height + ARENA.topMargin) * 0.5,
    vx: 0,
    vy: 0,
    radius: 14,
    angle: 0,
    speed: 320,
    fireCooldown: 0,
    dashCooldown: 0,
    dashMaxCooldown: 1.8,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnTimer: 0,
    lives: 3,
    trail: [],
  };
}

export function createEnemy(type, x, y, hpScale = 1) {
  const base = {
    drifter: { radius: 15, hp: 1, speed: 125, score: 100, color: '#ff4d6d', shielded: false },
    splitter: { radius: 20, hp: 2, speed: 95, score: 180, color: '#ff9f1c', shielded: false },
    shard: { radius: 10, hp: 1, speed: 195, score: 75, color: '#ffbf69', shielded: false },
    sniper: { radius: 17, hp: 2, speed: 70, score: 250, color: '#ff2a85', shielded: false },
    guardian: { radius: 24, hp: 4, speed: 80, score: 400, color: '#c77dff', shielded: true },
  }[type];

  return {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: base.radius,
    hp: Math.ceil(base.hp * hpScale),
    maxHp: Math.ceil(base.hp * hpScale),
    speed: base.speed,
    score: base.score,
    color: base.color,
    shielded: base.shielded,
    angle: 0,
    fireTimer: 1.4,
    aimAngle: 0,
    telegraph: 0,
    hitFlash: 0,
  };
}

export function spawnParticles(list, x, y, color, count, speed, rng) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const sp = speed * (0.35 + rng() * 0.85);
    list.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.28 + rng() * 0.3,
      maxLife: 0.58,
      radius: 2 + rng() * 3,
      color,
    });
  }
}
