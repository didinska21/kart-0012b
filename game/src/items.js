// Items: position-weighted rolls and what each item does when fired.
import { ITEMS, itemWeights } from "./config.js";

export function rollItem(position, rng = Math.random) {
  const w = itemWeights(position);
  let total = 0;
  for (const v of w) total += v;
  let pick = rng() * total;
  for (let i = 0; i < w.length; i++) {
    pick -= w[i];
    if (pick <= 0) return ITEMS[i].id;
  }
  return ITEMS[ITEMS.length - 1].id;
}

export function itemDef(id) {
  return ITEMS.find((i) => i.id === id) || ITEMS[0];
}

// Fire `kart`'s held item into the race state. Returns a banner string.
export function useItem(state, kart) {
  if (!kart.item || kart.spin > 0 || kart.finished) return "";
  const id = kart.item;
  const def = itemDef(id);
  if (id === "triple") {
    kart.boost = Math.max(kart.boost, 1.1);
    kart.tripleLeft = (kart.tripleLeft || 3) - 1;
    if (kart.tripleLeft <= 0) { kart.item = null; kart.tripleLeft = 0; }
    spawnBurst(state, kart, "#ff8a3d", 16);
    return kart.isPlayer ? "TRIPLE BOOST!" : "";
  }
  kart.item = null;
  if (id === "rocket") {
    const target = kartAhead(state, kart);
    state.projectiles.push({
      kind: "rocket", x: kart.x + Math.cos(kart.angle) * 40, y: kart.y + Math.sin(kart.angle) * 40,
      angle: kart.angle, speed: 760, owner: kart, target, life: 4,
    });
    return kart.isPlayer ? "SEEKER ROCKET AWAY!" : "";
  }
  if (id === "banana") {
    state.traps.push({
      x: kart.x - Math.cos(kart.angle) * 46, y: kart.y - Math.sin(kart.angle) * 46,
      owner: kart, life: 26,
    });
    return kart.isPlayer ? "PEEL DROPPED!" : "";
  }
  if (id === "shield") {
    kart.shield = 9;
    return kart.isPlayer ? "BUBBLE SHIELD UP!" : "";
  }
  if (id === "star") {
    kart.star = 5.5;
    kart.boost = Math.max(kart.boost, 5.5);
    spawnBurst(state, kart, "#ffe94d", 26);
    return kart.isPlayer ? "STAR SURGE!" : "";
  }
  if (id === "bolt") {
    let hit = 0;
    for (const other of state.karts) {
      if (other !== kart && other.progress > kart.progress && !other.finished) {
        if (other.shield > 0) { other.shield = 0; continue; }
        other.slow = Math.max(other.slow, 2.6);
        other.heat = Math.min(100, other.heat + 18);
        spawnBurst(state, other, "#9adcff", 14);
        hit++;
      }
    }
    return kart.isPlayer ? `GRID BOLT — ${hit} KARTS ZAPPED!` : "";
  }
  return def.label;
}

export function kartAhead(state, kart) {
  let best = null, bestGap = Infinity;
  for (const other of state.karts) {
    if (other === kart || other.finished) continue;
    const gap = other.progress - kart.progress;
    if (gap > 0 && gap < bestGap) { bestGap = gap; best = other; }
  }
  return best;
}

// A hit spins a kart exactly once — shield eats it, star ignores it.
export function hitKart(state, kart, source) {
  if (kart.finished || kart.spin > 0) return false;
  if (kart.star > 0) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    spawnBurst(state, kart, "#9adcff", 18);
    if (kart.isPlayer) state.banner = "SHIELD ATE THE HIT!";
    return false;
  }
  kart.spin = 1.25;
  kart.charge = Math.max(0, kart.charge - 40);
  spawnBurst(state, kart, "#ffffff", 20);
  if (kart.isPlayer) state.banner = source === "peel" ? "YOU SLIPPED ON A PEEL!" : "ROCKET HIT — YOU SPIN!";
  return true;
}

export function spawnBurst(state, kart, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 220;
    state.particles.push({
      x: kart.x, y: kart.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.6, maxLife: 1.1, color, r: 3 + Math.random() * 5, grav: 0,
    });
  }
}

export function spawnConfetti(state, x, y, n) {
  const colors = ["#ff4d6d", "#ffcf3f", "#38e1c6", "#7c6cff", "#59d95e", "#ff8a3d"];
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * 520, y: y + (Math.random() - 0.5) * 240,
      vx: (Math.random() - 0.5) * 90, vy: 40 + Math.random() * 130,
      life: 1.6 + Math.random() * 1.6, maxLife: 3.2,
      color: colors[i % colors.length], r: 4 + Math.random() * 5, grav: 26, confetti: true,
    });
  }
}
