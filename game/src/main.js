// SLIPHEAT KARTS — race simulation: drafting charges boost, dirty air cooks
// tires, cooked tires lose grip. Clean air and blue strips cool you down.
import { RACERS, TUNE } from "./config.js";
import { buildTrack, wrapDelta } from "./tracks.js";
import { rollItem, useItem, hitKart, spawnBurst, spawnConfetti } from "./items.js";
import { makeCamera, drawWorld, drawKarts, drawHud, drawMenu, drawPodium } from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

const keys = {};
let mouse = { x: W / 2, y: H / 2, down: false, seen: false };
addEventListener("keydown", (e) => {
  keys[e.key.toLowerCase()] = true;
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase())) e.preventDefault();
  onKeyPress(e.key.toLowerCase());
});
addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener("mousemove", (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * W / r.width;
  mouse.y = (e.clientY - r.top) * H / r.height;
  mouse.seen = true;
});
canvas.addEventListener("mousedown", () => { mouse.down = true; onClick(); });
addEventListener("mouseup", () => { mouse.down = false; });

function makeKart(i, track) {
  const r = RACERS[i];
  // Grid: two columns behind the line, player starts 8th (last) for the comeback.
  const gridOrder = [1, 2, 3, 4, 5, 6, 7, 0]; // racer index by grid slot
  const slot = gridOrder.indexOf(i);
  const row = Math.floor(slot / 2), col = slot % 2;
  const s = -40 - row * 78;
  const offset = col === 0 ? -72 : 72;
  const p = track.pointAt(s, offset);
  return {
    index: i, name: r.name, color: r.color, dark: r.dark, skill: r.skill,
    isPlayer: i === 0,
    x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx), speed: 0, steer: 0, slide: 0,
    s: ((s % track.length) + track.length) % track.length, lateral: offset,
    progress: s, lap: 1, position: slot + 1, finished: false, finishTime: 0,
    charge: 0, heat: 0, drafting: false, draftTarget: null,
    boost: 0, drift: 0, driftDir: 0, spin: 0, slow: 0, shield: 0, star: 0,
    item: null, tripleLeft: 0, coins: 0, aiOffset: offset, aiTimer: Math.random() * 2,
    itemTimer: 3 + Math.random() * 5, vx: 0, vy: 0,
  };
}

function newRace(trackIndex) {
  const track = buildTrack(trackIndex);
  const karts = RACERS.map((_, i) => makeKart(i, track));
  return {
    phase: "menu", trackIndex, track, karts,
    player: karts[0],
    time: 0, raceTime: 0, countdown: 3.2,
    particles: [], projectiles: [], traps: [],
    banner: "", bannerUntil: 0, zoom: 1.42, shake: 0,
  };
}

let state = newRace(0);

function startRace(trackIndex) {
  state = newRace(trackIndex);
  state.phase = "countdown";
  state.countdown = 3.2;
}

function onKeyPress(key) {
  if (state.phase === "menu") {
    if (key === "1" || key === "2" || key === "3") state.trackIndex = Number(key) - 1;
    if (key === "enter" || key === " ") startRace(state.trackIndex);
    return;
  }
  if (state.phase === "podium") {
    if (key === "enter" || key === " ") startRace((state.trackIndex + 1) % 3);
    return;
  }
  if (key === "e" || key === "x") firePlayerItem();
  if (key === "r" && state.phase === "race") respawnPlayer();
  if (key === "m") state.phase = "menu";
}

function onClick() {
  if (state.phase === "menu") {
    // track cards
    for (let i = 0; i < 3; i++) {
      const x = W / 2 + (i - 1) * 330;
      if (Math.abs(mouse.x - x) < 148 && Math.abs(mouse.y - 330) < 78) { state.trackIndex = i; return; }
    }
    if (Math.abs(mouse.x - W / 2) < 190 && Math.abs(mouse.y - 610) < 38) startRace(state.trackIndex);
    return;
  }
  if (state.phase === "podium") { startRace((state.trackIndex + 1) % 3); return; }
  if (state.phase === "race") firePlayerItem();
}

function firePlayerItem() {
  const msg = useItem(state, state.player);
  if (msg) showBanner(msg);
}
function showBanner(msg, secs = 1.8) {
  state.banner = msg;
  state.bannerUntil = state.time + secs;
}
function respawnPlayer() {
  const p = state.player;
  const c = state.track.pointAt(p.s, 0);
  p.x = c.x; p.y = c.y;
  p.angle = Math.atan2(c.ty, c.tx);
  p.speed = Math.min(p.speed, 120);
  p.heat = Math.max(0, p.heat - 25);
}

// ---- core mechanic: slipstream charge vs tire heat ----
function updateDraftAndHeat(k, dt) {
  let drafting = null;
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  for (const other of state.karts) {
    if (other === k || other.finished) continue;
    const dx = other.x - k.x, dy = other.y - k.y;
    const ahead = dx * fx + dy * fy;
    const side = Math.abs(-dx * fy + dy * fx);
    if (ahead > 34 && ahead < TUNE.draftRange && side < TUNE.draftWidth && k.speed > 140) {
      if (!drafting || ahead < drafting.ahead) drafting = { other, ahead };
    }
  }
  k.drafting = !!drafting;
  k.draftTarget = drafting ? drafting.other : null;
  if (drafting) {
    // The tow charges your boost fast — and the dirty air cooks your tires.
    k.charge = Math.min(100, k.charge + TUNE.chargeRate * dt);
    k.heat = Math.min(100, k.heat + TUNE.heatRate * dt);
    if (k.charge >= 100) {
      k.charge = 0;
      k.boost = Math.max(k.boost, 1.5);
      spawnBurst(state, k, "#4dd8ff", 18);
      if (k.isPlayer) showBanner("DRAFT BOOST! 💨 peel out before you cook!");
    }
  } else {
    k.charge = Math.max(0, k.charge - 7 * dt);
    k.heat = Math.max(0, k.heat - TUNE.coolRate * dt);
  }
  // Blue cooling strips dump heat fast.
  for (const strip of state.track.strips) {
    const ds = Math.abs(wrapDelta(k.s - strip.s, state.track.length));
    if (ds < strip.len / 2 && Math.abs(k.lateral - strip.offset) < 70) {
      k.heat = Math.max(0, k.heat - TUNE.stripCoolRate * dt);
      if (k.isPlayer && k.heat > 4 && Math.random() < dt * 8) {
        state.particles.push({ x: k.x, y: k.y - 10, vx: 0, vy: -70, life: 0.7, maxLife: 0.7, color: "#bfe9ff", r: 6, grav: 0 });
      }
    }
  }
  if (k.heat >= TUNE.cookedAt && k.isPlayer && !k.cookedWarned) {
    k.cookedWarned = true;
    showBanner("🔥 TIRES COOKED — GRIP GONE! clean air or ❄ strip!");
  }
  if (k.heat < 55) k.cookedWarned = false;
}

function gripOf(k) {
  // Grip is full until the cooked threshold, then falls off a cliff.
  if (k.heat <= TUNE.cookedAt) return 1;
  return Math.max(0.34, 1 - (k.heat - TUNE.cookedAt) / 22 * 0.66);
}

function surfaceFactor(k) {
  if (Math.abs(k.lateral) <= TUNE.roadHalf) return 1;
  if (state.track.onShortcut(k.x, k.y)) return 0.97; // the shortcut is fast dirt
  return 0.52; // off-road rumble
}

function stepKart(k, input, dt) {
  const grip = gripOf(k);
  const surf = surfaceFactor(k);
  let top = TUNE.topSpeed * (k.isPlayer ? 1 : k.skill);
  if (k.boost > 0 || k.star > 0) top = TUNE.boostSpeed;
  if (k.slow > 0) top *= 0.45;
  top *= 0.55 + 0.45 * surf;
  if (k.heat >= TUNE.cookedAt) top *= 0.88; // cooked tires also scrub speed

  if (k.spin > 0) {
    k.spin -= dt;
    k.speed = Math.max(0, k.speed - 620 * dt);
  } else if (input.throttle) {
    k.speed += TUNE.accel * (k.boost > 0 ? 1.7 : 1) * dt;
  } else if (input.brake) {
    k.speed -= (k.speed > 30 ? TUNE.brake : 190) * dt; // brake, then reverse
  } else {
    k.speed -= 90 * dt; // engine drag
  }
  k.speed = Math.max(-130, Math.min(top, k.speed));
  if (!input.throttle && k.boost <= 0) k.speed = Math.min(k.speed, TUNE.topSpeed * surf + 60);

  // steering, weakened and wobbly when the tires are cooked
  const speedFactor = Math.min(1, Math.abs(k.speed) / 240);
  let steer = input.steer;
  if (k.heat >= TUNE.cookedAt && Math.abs(k.speed) > 60) {
    steer += Math.sin(state.time * 7 + k.index * 2.1) * 0.42; // cooked wander
  }
  k.steer = steer;
  const drifting = input.drift && Math.abs(input.steer) > 0.25 && k.speed > 230 && k.spin <= 0;
  if (drifting) {
    if (k.driftDir === 0) k.driftDir = Math.sign(input.steer);
    k.drift = Math.min(1.6, k.drift + dt);
    k.angle += k.driftDir * TUNE.turnRate * 1.28 * grip * speedFactor * dt;
    k.slide = k.driftDir * 0.52;
    if (Math.random() < dt * 26) {
      state.particles.push({
        x: k.x - Math.cos(k.angle) * 22, y: k.y - Math.sin(k.angle) * 22,
        vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
        life: 0.55, maxLife: 0.55, color: k.drift > 0.8 ? "#ff8a3d" : "#cfd6e4", r: 6, grav: 0,
      });
    }
  } else {
    if (k.drift > 0.45 && k.spin <= 0) {
      k.boost = Math.max(k.boost, 0.7 + k.drift * 0.75); // drift-boost release
      if (k.isPlayer) showBanner("DRIFT BOOST! 🔥", 1.1);
      spawnBurst(state, k, "#ff8a3d", 14);
    }
    k.drift = 0; k.driftDir = 0;
    k.slide *= Math.max(0, 1 - dt * 7);
    k.angle += steer * TUNE.turnRate * grip * speedFactor * dt * (k.speed < 0 ? -1 : 1);
  }
  // cooked slide: the kart keeps travelling where it was pointing
  const slideVel = k.heat >= TUNE.cookedAt ? 0.35 : 0;
  k.vx = Math.cos(k.angle) * k.speed + Math.cos(k.angle + Math.PI / 2) * (k.slide || 0) * k.speed * slideVel;
  k.vy = Math.sin(k.angle) * k.speed + Math.sin(k.angle + Math.PI / 2) * (k.slide || 0) * k.speed * slideVel;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  // smoke from cooked tires
  if (k.heat > 70 && Math.abs(k.speed) > 80 && Math.random() < dt * 30) {
    state.particles.push({
      x: k.x - Math.cos(k.angle) * 20, y: k.y - Math.sin(k.angle) * 20,
      vx: (Math.random() - 0.5) * 40, vy: -46 - Math.random() * 40,
      life: 0.8, maxLife: 0.8, color: "rgba(70,70,80,.85)", r: 8 + Math.random() * 7, grav: 0,
    });
  }
  for (const key of ["boost", "slow", "shield", "star"]) if (k[key] > 0) k[key] -= dt;
}

function playerInput() {
  let steer = 0;
  if (keys["arrowleft"] || keys["a"]) steer -= 1;
  if (keys["arrowright"] || keys["d"]) steer += 1;
  if (steer === 0 && mouse.seen && mouse.down) {
    steer = Math.max(-1, Math.min(1, (mouse.x - W / 2) / 190));
  }
  return {
    throttle: !!(keys["arrowup"] || keys["w"]),
    brake: !!(keys["arrowdown"] || keys["s"]),
    steer,
    drift: !!(keys["shift"] || keys[" "]),
  };
}

function aiInput(k, dt) {
  k.aiTimer -= dt;
  if (k.aiTimer <= 0) {
    k.aiTimer = 1.4 + Math.random() * 2.2;
    // AI hunts the slipstream, then peels out to cool off — same dilemma as you.
    if (k.heat > 62) k.aiOffset = (Math.random() < 0.5 ? -1 : 1) * (78 + Math.random() * 40);
    else if (k.draftTarget) k.aiOffset = k.draftTarget.lateral;
    else k.aiOffset = (Math.random() - 0.5) * 190;
  }
  const lookAhead = 190 + Math.abs(k.speed) * 0.55;
  const target = state.track.pointAt(k.s + lookAhead, k.aiOffset);
  let want = Math.atan2(target.y - k.y, target.x - k.x);
  let diff = want - k.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  // rubber-band gently so the pack stays a pack
  const gap = state.player.progress - k.progress;
  k.skill = RACERS[k.index].skill + Math.max(-0.045, Math.min(0.06, gap / 26000));
  k.itemTimer -= dt;
  if (k.item && k.itemTimer <= 0 && state.phase === "race") {
    k.itemTimer = 3.5 + Math.random() * 5;
    useItem(state, k);
  }
  return {
    throttle: true,
    brake: Math.abs(diff) > 1.15 && k.speed > 300,
    steer,
    drift: Math.abs(diff) > 0.62 && k.speed > 300,
  };
}

function updateProgress(k) {
  const near = state.track.nearest(k.x, k.y, k.s);
  const delta = wrapDelta(near.s - k.s, state.track.length);
  // Only believable forward motion counts, so cutting across the infield
  // cannot fake a lap; the shortcut still counts because it rejoins ahead.
  if (Math.abs(delta) < 260) k.progress += delta;
  k.s = near.s;
  k.lateral = near.lateral;
  const lapFloat = k.progress / state.track.length;
  k.lap = Math.max(1, Math.floor(lapFloat) + 1);
  if (!k.finished && k.progress >= TUNE.laps * state.track.length) {
    k.finished = true;
    k.finishTime = state.raceTime;
    spawnConfetti(state, k.x, k.y, 90);
    if (k.isPlayer) {
      showBanner("🏁 FINISH!", 3);
      setTimeout(() => { if (state.phase === "race") state.phase = "podium"; }, 1600);
    }
  }
}

function updatePositions() {
  const order = [...state.karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  order.forEach((k, i) => { k.position = i + 1; });
}

function collideKarts(dt) {
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 52 * 52 || d2 < 0.01) continue;
      const d = Math.sqrt(d2), push = (52 - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      if (a.star > 0 && b.star <= 0) { hitKart(state, b, "star"); b.speed *= 0.4; }
      else if (b.star > 0 && a.star <= 0) { hitKart(state, a, "star"); a.speed *= 0.4; }
      else {
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.94; b.speed = avg * 0.94;
      }
      if (a.isPlayer || b.isPlayer) state.shake = Math.max(state.shake, 3);
    }
  }
}

function updatePickups() {
  for (const k of state.karts) {
    if (k.finished) continue;
    for (const box of state.track.boxes) {
      if (box.taken > state.time || k.item) continue;
      const p = state.track.pointAt(box.s, box.offset);
      if ((p.x - k.x) ** 2 + (p.y - k.y) ** 2 < 46 * 46) {
        box.taken = state.time + 6; // respawns after 6 s
        k.item = rollItem(k.position);
        if (k.item === "triple") k.tripleLeft = 3;
        spawnBurst(state, k, "#38e1c6", 12);
        if (k.isPlayer) showBanner("ITEM BOX! press E / click", 1.2);
      }
    }
    for (const coin of state.track.coins) {
      if (coin.taken) continue;
      const p = state.track.pointAt(coin.s, coin.offset);
      if ((p.x - k.x) ** 2 + (p.y - k.y) ** 2 < 40 * 40) {
        coin.taken = true;
        k.coins++;
        k.boost = Math.max(k.boost, 0.16); // coins are a tiny speed drip
        if (k.isPlayer && k.coins % 10 === 0) showBanner(`🪙 ${k.coins} COINS!`, 1.1);
      }
    }
  }
}

function updateProjectilesAndTraps(dt) {
  for (const pr of state.projectiles) {
    pr.life -= dt;
    if (pr.target && !pr.target.finished) {
      const want = Math.atan2(pr.target.y - pr.y, pr.target.x - pr.x);
      let diff = want - pr.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      pr.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
    }
    pr.x += Math.cos(pr.angle) * pr.speed * dt;
    pr.y += Math.sin(pr.angle) * pr.speed * dt;
    if (Math.random() < dt * 40) {
      state.particles.push({ x: pr.x, y: pr.y, vx: 0, vy: 0, life: 0.4, maxLife: 0.4, color: "#ffb03a", r: 5, grav: 0 });
    }
    for (const k of state.karts) {
      if (k === pr.owner || k.finished) continue;
      if ((k.x - pr.x) ** 2 + (k.y - pr.y) ** 2 < 44 * 44) {
        hitKart(state, k, "rocket");
        spawnBurst(state, k, "#ff7a2f", 24);
        pr.life = 0;
        break;
      }
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.life > 0);
  for (const trap of state.traps) {
    trap.life -= dt;
    for (const k of state.karts) {
      if (k === trap.owner && trap.life > 24.5) continue; // grace for the dropper
      if (k.finished) continue;
      if ((k.x - trap.x) ** 2 + (k.y - trap.y) ** 2 < 40 * 40) {
        if (hitKart(state, k, "peel")) trap.life = 0;
        else if (k.shield === 0 && k.star <= 0) trap.life = 0;
        break;
      }
    }
  }
  state.traps = state.traps.filter((t) => t.life > 0);
}

function updateRace(dt) {
  if (state.phase === "countdown") {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.phase = "race";
      showBanner("GO! draft to charge — don't cook! 🔥", 2.2);
    }
    for (const k of state.karts) { k.speed = 0; }
    return;
  }
  if (state.phase !== "race") return;
  state.raceTime += dt;
  for (const k of state.karts) {
    const input = k.finished
      ? aiInput(k, dt)
      : k.isPlayer ? playerInput() : aiInput(k, dt);
    stepKart(k, input, dt);
    updateDraftAndHeat(k, dt);
    updateProgress(k);
  }
  collideKarts(dt);
  updatePickups();
  updateProjectilesAndTraps(dt);
  updatePositions();
  // fresh coins each lap for the player
  const lapNow = Math.min(TUNE.laps, state.player.lap);
  if (state.coinLap !== lapNow) {
    state.coinLap = lapNow;
    for (const c of state.track.coins) c.taken = false;
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.grav || 0) * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

// ---- deterministic screenshot staging (?shot=cover|cooked|item|podium) ----
// Real game state, posed at the busiest moment, then frozen for the camera.
function place(k, s, offset, speed) {
  const p = state.track.pointAt(s, offset);
  k.x = p.x; k.y = p.y;
  k.angle = Math.atan2(p.ty, p.tx);
  k.s = ((s % state.track.length) + state.track.length) % state.track.length;
  k.lateral = offset;
  k.progress = s;
  k.speed = speed;
  k.lap = 1;
}
function stageShot(name) {
  startRace(name === "cooked" ? 1 : name === "item" ? 2 : 0);
  state.phase = "race";
  state.time = 12.4;
  const K = state.karts; // [YOU, VEX, MIRA, ORO, JUNO, PIP, SABLE, KODA]
  if (name === "cover") {
    // Grid launch, camera close: all 8 karts packed, YOU 8th drafting KODA,
    // charge climbing and heat already rising, boxes + coins ahead, confetti.
    const spots = [
      [58, 62], [282, -70], [266, 64], [226, -68],
      [212, 68], [172, -66], [158, 64], [116, 60],
    ];
    K.forEach((k, i) => place(k, spots[i][0], spots[i][1], 390));
    K.forEach((k, i) => { k.position = [8, 1, 2, 3, 4, 5, 6, 7][i]; });
    const p = state.player;
    p.drafting = true; p.draftTarget = K[7];
    p.charge = 74; p.heat = 57; p.item = "rocket"; p.coins = 6;
    K[7].heat = 34; K[5].heat = 82; K[2].item = "banana"; K[4].item = "shield";
    K[4].shield = 5; K[1].boost = 1;
    state.raceTime = 4.6;
    state.zoom = 1.74;
    state.camAhead = 34;
    showBanner("GO! 💨 DRAFTING — CHARGE ↑ HEAT ↑", 99);
    spawnConfetti(state, p.x + 190, p.y - 60, 70);
    for (const k of K) spawnBurst(state, k, k.color, 4);
  } else if (name === "cooked") {
    const base = state.track.length * 0.30;
    const spots = [
      [base, 26], [base + 228, -72], [base + 206, 66], [base + 168, -64],
      [base + 142, 74], [base + 104, -60], [base + 76, 88], [base - 64, -76],
    ];
    K.forEach((k, i) => place(k, spots[i][0], spots[i][1], 360));
    K.forEach((k, i) => { k.position = [6, 1, 2, 3, 4, 5, 7, 8][i]; k.lap = 2; });
    const p = state.player;
    p.heat = 96; p.charge = 16; p.slide = 0.55; p.steer = -0.8; p.coins = 23;
    p.angle += 0.38; // sliding sideways, grip gone
    p.item = "shield";
    K[5].heat = 88; K[6].heat = 71; K[3].drafting = true; K[3].charge = 61; K[3].heat = 49;
    state.raceTime = 74.3;
    state.zoom = 1.72;
    state.camAhead = 74;
    showBanner("🔥 TIRES COOKED — GRIP GONE!", 99);
    for (let i = 0; i < 30; i++) {
      const back = 26 + Math.random() * 74;
      state.particles.push({
        x: p.x - Math.cos(p.angle) * back + (Math.random() - 0.5) * 34,
        y: p.y - Math.sin(p.angle) * back + (Math.random() - 0.5) * 34,
        vx: (Math.random() - 0.5) * 40, vy: -44 - Math.random() * 50,
        life: 0.9, maxLife: 0.9, color: i % 3 ? "rgba(70,70,80,.85)" : "#ff7a2f", r: 5 + Math.random() * 6, grav: 0,
      });
    }
  } else if (name === "item") {
    const base = state.track.length * 0.58;
    const spots = [
      [base, -30], [base + 330, 40], [base + 286, -72], [base + 232, 70],
      [base + 150, -16], [base + 104, 78], [base - 84, 66], [base - 140, -70],
    ];
    K.forEach((k, i) => place(k, spots[i][0], spots[i][1], 400));
    K.forEach((k, i) => { k.position = [5, 1, 2, 3, 4, 6, 7, 8][i]; k.lap = 3; });
    const p = state.player;
    p.shield = 6; p.charge = 46; p.heat = 38; p.coins = 41; p.boost = 0.8;
    K[4].spin = 0.85; // rocket victim, mid-spin
    K[2].star = 3; K[2].boost = 3;
    state.projectiles.push({
      kind: "rocket",
      x: (p.x + K[4].x) / 2 + 30, y: (p.y + K[4].y) / 2 - 26,
      angle: Math.atan2(K[4].y - p.y, K[4].x - p.x), speed: 760, owner: p, target: K[4], life: 3,
    });
    const trapP = state.track.pointAt(base + 66, -96);
    state.traps.push({ x: trapP.x, y: trapP.y, owner: K[5], life: 20 });
    const trap2 = state.track.pointAt(base - 40, 20);
    state.traps.push({ x: trap2.x, y: trap2.y, owner: p, life: 20 });
    state.raceTime = 141.8;
    state.zoom = 1.72;
    state.camAhead = 92;
    showBanner("🚀 ROCKET HIT — JUNO SPINS!", 99);
    spawnBurst(state, K[4], "#ff7a2f", 30);
    spawnConfetti(state, p.x + 150, p.y - 90, 34);
  } else if (name === "podium") {
    const spots = [[30, 0], [120, -80], [96, 84], [210, -40], [250, 60], [-90, -70], [-140, 50], [-200, -20]];
    K.forEach((k, i) => place(k, spots[i][0], spots[i][1], 0));
    K.forEach((k, i) => { k.position = [1, 2, 3, 4, 5, 6, 7, 8][i]; k.finished = i < 5; k.lap = 3; });
    state.player.coins = 57;
    state.raceTime = 168.4;
    state.zoom = 1.5;
    state.phase = "podium";
    spawnConfetti(state, state.player.x, state.player.y - 120, 130);
  }
  updatePositionsFrozen(name);
}
function updatePositionsFrozen(name) {
  // Staging already assigned positions deliberately; keep them for the shot.
  if (!name) updatePositions();
}

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!SHOT) {
    state.time += dt;
    updateRace(dt);
    updateParticles(dt);
  }
  const cam = makeCamera(state, W, H);
  if (state.shake > 0) {
    cam.x += (Math.random() - 0.5) * state.shake * 2;
    cam.y += (Math.random() - 0.5) * state.shake * 2;
    state.shake = Math.max(0, state.shake - dt * 14);
  }
  if (state.phase === "menu" && !SHOT) {
    drawMenu(ctx, state, W, H);
  } else {
    drawWorld(ctx, state, cam);
    drawKarts(ctx, state, cam);
    if (state.phase === "podium") drawPodium(ctx, state, W, H);
    else drawHud(ctx, state, W, H);
  }
  requestAnimationFrame(frame);
}

if (SHOT) stageShot(SHOT);
window.__slipheat = { get state() { return state; }, startRace, stageShot };
requestAnimationFrame(frame);
