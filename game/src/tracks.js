// Track geometry: closed Catmull-Rom centrelines sampled once, then every
// racer, item box, coin and camera question is answered from arc length.
import { TUNE } from "./config.js";

// Hand-placed control loops. Each has one long drafting straight (where the
// slipstream cooks you), one hairpin, and a chord shortcut across a bend.
const CONTROL = [
  // Ember Foundry — big rounded triangle, long back straight
  [[0,-980],[620,-820],[980,-260],[820,420],[300,760],[-260,820],[-760,520],[-980,-80],[-700,-700],[-300,-940]],
  // Coral Reef Run — wavy lagoon loop
  [[0,-900],[560,-760],[900,-300],[640,120],[920,560],[420,880],[-140,700],[-620,900],[-960,420],[-700,-140],[-940,-620],[-420,-880]],
  // Neon Rooftops — tight city rectangle with a kink
  [[-820,-720],[240,-820],[860,-560],[700,60],[920,640],[180,820],[-520,700],[-880,240],[-560,-260],[-900,-520]],
];

// Shortcut chords as fractions of lap length: [fromS, toS] cut across a bend.
const SHORTCUTS = [[0.30, 0.44], [0.52, 0.66], [0.18, 0.34]];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(index) {
  const ctrl = CONTROL[index];
  const pts = [];
  const per = 42;
  for (let i = 0; i < ctrl.length; i++) {
    const p0 = ctrl[(i - 1 + ctrl.length) % ctrl.length];
    const p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % ctrl.length];
    const p3 = ctrl[(i + 2) % ctrl.length];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  // cumulative arc length
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[cum.length - 1];

  function sample(s) {
    let d = ((s % length) + length) % length;
    let lo = 0, hi = pts.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid + 1] < d) lo = mid + 1; else hi = mid; }
    const a = pts[lo % pts.length], b = pts[(lo + 1) % pts.length];
    const seg = Math.max(1e-6, cum[lo + 1] - cum[lo]);
    const f = (d - cum[lo]) / seg;
    const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
    return { x, y, tx, ty, nx: -ty, ny: tx, s: d };
  }
  function pointAt(s, offset) {
    const c = sample(s);
    return { x: c.x + c.nx * offset, y: c.y + c.ny * offset, tx: c.tx, ty: c.ty, nx: c.nx, ny: c.ny, s: c.s };
  }
  // Nearest centreline point: coarse scan then local refine. hintS keeps it fast.
  function nearest(x, y, hintS) {
    let best = null, bestD = Infinity;
    const step = length / 160;
    for (let i = 0; i < 160; i++) {
      const c = sample(hintS + (i - 80) * step);
      const d = (c.x - x) ** 2 + (c.y - y) ** 2;
      if (d < bestD) { bestD = d; best = c; }
    }
    for (let r = step; r > 2; r /= 2) {
      for (const ds of [-r, r]) {
        const c = sample(best.s + ds);
        const d = (c.x - x) ** 2 + (c.y - y) ** 2;
        if (d < bestD) { bestD = d; best = c; }
      }
    }
    const lateral = (x - best.x) * best.nx + (y - best.y) * best.ny;
    return { s: best.s, lateral, dist: Math.sqrt(bestD), tx: best.tx, ty: best.ty };
  }

  // Blue cooling strips: short zones on the racing line that dump tire heat.
  const strips = [];
  for (let i = 0; i < 6; i++) {
    strips.push({ s: length * (0.08 + i * 0.155), len: 210, offset: (i % 2 ? -62 : 62) });
  }
  // Shortcut polyline (dirt chord), drivable at full speed, easy to miss.
  const [f0, f1] = SHORTCUTS[index];
  const scA = pointAt(length * f0, 0), scB = pointAt(length * f1, 0);
  const shortcut = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const bow = Math.sin(t * Math.PI) * 90;
    shortcut.push([scA.x + (scB.x - scA.x) * t + bow * 0.4, scA.y + (scB.y - scA.y) * t + bow * 0.3]);
  }
  function onShortcut(x, y) {
    for (const [px, py] of shortcut) if ((px - x) ** 2 + (py - y) ** 2 < 95 * 95) return true;
    return false;
  }

  // Pickups: exactly 60 item boxes and 80 coins around one lap.
  const boxes = [], coins = [];
  for (let i = 0; i < TUNE.itemBoxesPerLap; i++) {
    const s = length * (i + 0.5) / TUNE.itemBoxesPerLap;
    const row = i % 3; // rows of boxes sweep left / centre / right
    boxes.push({ s, offset: [-88, 0, 88][row], taken: 0 });
  }
  for (let i = 0; i < TUNE.coinsPerLap; i++) {
    const s = length * (i + 0.25) / TUNE.coinsPerLap;
    const offset = Math.sin(i * 0.85) * 105; // a weaving coin line worth learning
    coins.push({ s, offset, taken: false });
  }
  // Deterministic decoration anchors hugging both road edges.
  const deco = [];
  let seed = 1234 + index * 777;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 220; i++) {
    const s = rnd() * length;
    const side = rnd() < 0.5 ? -1 : 1;
    const off = side * (TUNE.roadHalf + 46 + rnd() * 300);
    const p = pointAt(s, off);
    deco.push({ x: p.x, y: p.y, r: 12 + rnd() * 30, kind: Math.floor(rnd() * 3), tone: rnd() });
  }

  return { index, pts, length, sample, pointAt, nearest, strips, shortcut, onShortcut, boxes, coins, deco };
}

export function wrapDelta(d, length) {
  let v = d % length;
  if (v > length / 2) v -= length;
  if (v < -length / 2) v += length;
  return v;
}
