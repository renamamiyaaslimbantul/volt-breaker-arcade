import { ARENA, createEnemy } from './entities.js';

/** Spawns escalating waves of enemies along the arena perimeter. */
export function spawnWave(wave, rng) {
  const enemies = [];
  const count = Math.min(28, 5 + wave * 3);
  const hpScale = 1 + Math.floor((wave - 1) / 4) * 0.5;

  for (let i = 0; i < count; i++) {
    const edge = i % 4;
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = ARENA.pad + rng() * (ARENA.width - ARENA.pad * 2);
      y = ARENA.topMargin + ARENA.pad;
    } else if (edge === 1) {
      x = ARENA.width - ARENA.pad;
      y = ARENA.topMargin + ARENA.pad + rng() * (ARENA.height - ARENA.topMargin - ARENA.pad * 2);
    } else if (edge === 2) {
      x = ARENA.pad + rng() * (ARENA.width - ARENA.pad * 2);
      y = ARENA.height - ARENA.pad;
    } else {
      x = ARENA.pad;
      y = ARENA.topMargin + ARENA.pad + rng() * (ARENA.height - ARENA.topMargin - ARENA.pad * 2);
    }

    let type = 'drifter';
    const roll = rng();
    if (wave >= 4 && i % 7 === 6) {
      type = 'guardian';
    } else if (wave >= 3 && roll > 0.72) {
      type = 'sniper';
    } else if (wave >= 2 && roll > 0.48) {
      type = 'splitter';
    }
    enemies.push(createEnemy(type, x, y, hpScale));
  }
  return enemies;
}
