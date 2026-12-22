// Rendering: close chase camera, chunky readable karts, dense track dressing.
// The camera sits near enough that karts fill the frame — a kart racer should
// read at a glance, even shrunk into a contact sheet.
import { TUNE, TRACK_THEMES } from "./config.js";
import { itemDef } from "./items.js";

export function makeCamera(state, w, h) {
  const p = state.player;
  const zoom = state.zoom || 1.42;
  const ahead = state.phase === "podium" ? 0 : (state.camAhead ?? 120);
  return {
    x: p.x + Math.cos(p.angle) * ahead,
    y: p.y + Math.sin(p.angle) * ahead,
    zoom, w, h,
  };
}
function toScreen(cam, x, y) {
  return [(x - cam.x) * cam.zoom + cam.w / 2, (y - cam.y) * cam.zoom + cam.h / 2];
}
function visible(cam, x, y, pad = 160) {
  const [sx, sy] = toScreen(cam, x, y);
  return sx > -pad && sx < cam.w + pad && sy > -pad && sy < cam.h + pad;
}

export function drawWorld(ctx, state, cam) {
  const theme = TRACK_THEMES[state.trackIndex];
  const track = state.track;
  ctx.fillStyle = theme.ground;
  ctx.fillRect(0, 0, cam.w, cam.h);
  // checker mow pattern so empty ground still has texture
  ctx.save();
  ctx.translate(cam.w / 2, cam.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const cell = 190;
  const x0 = Math.floor((cam.x - cam.w / cam.zoom / 2) / cell) * cell;
  const y0 = Math.floor((cam.y - cam.h / cam.zoom / 2) / cell) * cell;
  ctx.fillStyle = theme.groundAlt;
  for (let gx = x0; gx < cam.x + cam.w / cam.zoom / 2 + cell; gx += cell) {
    for (let gy = y0; gy < cam.y + cam.h / cam.zoom / 2 + cell; gy += cell) {
      if (((gx / cell + gy / cell) % 2 + 2) % 2 === 0) ctx.fillRect(gx, gy, cell, cell);
    }
  }
  drawDecorations(ctx, state, cam, theme);
  drawShortcut(ctx, state, theme);
  drawRoad(ctx, state, cam, theme);
  drawCoolingStrips(ctx, state, cam);
  drawPickups(ctx, state, cam);
  drawTrapsAndProjectiles(ctx, state, cam);
  ctx.restore();
}

function drawDecorations(ctx, state, cam, theme) {
  for (const d of state.track.deco) {
    if (!visible(cam, d.x, d.y, 220)) continue;
    ctx.save();
    ctx.translate(d.x, d.y);
    if (theme.deco === "ember") {
      if (d.kind === 0) { // lava pool
        ctx.fillStyle = "#ff5a1f";
        ctx.beginPath(); ctx.ellipse(0, 0, d.r * 1.5, d.r, d.tone * 3, 0, 7); ctx.fill();
        ctx.fillStyle = "#ffb03a";
        ctx.beginPath(); ctx.ellipse(0, 0, d.r * 0.9, d.r * 0.55, d.tone * 3, 0, 7); ctx.fill();
      } else if (d.kind === 1) { // chimney stack
        ctx.fillStyle = "#5c4450"; ctx.fillRect(-d.r * 0.5, -d.r * 0.5, d.r, d.r);
        ctx.fillStyle = "#7a5a68"; ctx.fillRect(-d.r * 0.34, -d.r * 0.34, d.r * 0.68, d.r * 0.68);
        ctx.fillStyle = "rgba(255,150,60,.85)";
        ctx.beginPath(); ctx.arc(0, 0, d.r * 0.2, 0, 7); ctx.fill();
      } else { // slag rock
        ctx.fillStyle = "#2e2129";
        ctx.beginPath(); ctx.arc(0, 0, d.r * 0.8, 0, 7); ctx.fill();
        ctx.fillStyle = "#4a3542";
        ctx.beginPath(); ctx.arc(-d.r * 0.25, -d.r * 0.25, d.r * 0.45, 0, 7); ctx.fill();
      }
    } else if (theme.deco === "coral") {
      const cols = ["#ff7a9e", "#ffb03a", "#38e1c6"];
      ctx.fillStyle = cols[d.kind];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + d.tone * 3;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d.r * 0.55, Math.sin(a) * d.r * 0.55, d.r * 0.42, d.r * 0.24, a, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.beginPath(); ctx.arc(0, 0, d.r * 0.22, 0, 7); ctx.fill();
    } else { // neon rooftop: lit block
      ctx.fillStyle = "#23234a"; ctx.fillRect(-d.r, -d.r * 0.8, d.r * 2, d.r * 1.6);
      ctx.strokeStyle = d.kind === 0 ? "#ff4dd2" : "#4dd8ff";
      ctx.lineWidth = 3; ctx.strokeRect(-d.r, -d.r * 0.8, d.r * 2, d.r * 1.6);
      ctx.fillStyle = "rgba(255,240,170,.9)";
      for (let i = 0; i < 4; i++) ctx.fillRect(-d.r * 0.7 + (i % 2) * d.r * 0.8, -d.r * 0.5 + Math.floor(i / 2) * d.r * 0.6, 9, 12);
    }
    ctx.restore();
  }
}

function roadPath(ctx, track, cam, width, style, dash) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (dash) ctx.setLineDash(dash); else ctx.setLineDash([]);
  ctx.beginPath();
  const pts = track.pts;
  let started = false;
  for (let i = 0; i <= pts.length; i += 2) {
    const [x, y] = pts[i % pts.length];
    if (!visible(cam, x, y, 420)) { started = false; continue; }
    if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawRoad(ctx, state, cam, theme) {
  const track = state.track;
  roadPath(ctx, track, cam, TUNE.roadHalf * 2 + 34, theme.roadEdge);      // glowing kerb
  roadPath(ctx, track, cam, TUNE.roadHalf * 2 + 14, "#f4f4f8");          // white edge line
  roadPath(ctx, track, cam, TUNE.roadHalf * 2, theme.road);              // asphalt
  roadPath(ctx, track, cam, 7, "rgba(255,255,255,.55)", [46, 54]);       // centre dashes
  // red/white kerb blocks on both edges
  for (let s = 0; s < track.length; s += 92) {
    for (const side of [-1, 1]) {
      const p = track.pointAt(s, side * (TUNE.roadHalf + 8));
      if (!visible(cam, p.x, p.y, 200)) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillStyle = (Math.floor(s / 92) % 2 === 0) ? "#e63946" : "#f8f9fa";
      ctx.fillRect(-40, -9, 80, 18);
      ctx.restore();
    }
  }
  drawStartLine(ctx, state, cam);
}

function drawStartLine(ctx, state, cam) {
  const track = state.track;
  const c = track.pointAt(0, 0);
  if (!visible(cam, c.x, c.y, 600)) return;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(Math.atan2(c.ty, c.tx));
  const sq = 25;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) {
    ctx.fillStyle = (i + j) % 2 ? "#111" : "#fff";
    ctx.fillRect(-sq + j * sq, -TUNE.roadHalf + i * sq, sq, sq);
  }
  // finish gantry
  ctx.fillStyle = "#22223a";
  ctx.fillRect(-14, -TUNE.roadHalf - 66, 28, 66);
  ctx.fillRect(-14, TUNE.roadHalf, 28, 66);
  ctx.fillStyle = "#ffcf3f";
  ctx.fillRect(-20, -TUNE.roadHalf - 66, 40, TUNE.roadHalf * 2 + 132);
  ctx.fillStyle = "#191930";
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.save(); ctx.rotate(Math.PI / 2);
  ctx.fillText("★ SLIPHEAT ★ FINISH ★", 0, 2);
  ctx.restore();
  ctx.restore();
}

function drawShortcut(ctx, state, theme) {
  const pts = state.track.shortcut;
  ctx.strokeStyle = theme.deco === "reef" ? "#c9b183" : "#6e5136";
  ctx.lineWidth = 150; ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 5; ctx.setLineDash([26, 30]);
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke(); ctx.setLineDash([]);
  const mid = pts[Math.floor(pts.length / 2)];
  ctx.fillStyle = "#fff"; ctx.font = "900 30px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SHORTCUT →", mid[0], mid[1] - 92);
}

function drawCoolingStrips(ctx, state, cam) {
  for (const strip of state.track.strips) {
    const p = state.track.pointAt(strip.s, strip.offset);
    if (!visible(cam, p.x, p.y, 460)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.ty, p.tx));
    const grad = ctx.createLinearGradient(-strip.len / 2, 0, strip.len / 2, 0);
    grad.addColorStop(0, "rgba(60,190,255,.15)");
    grad.addColorStop(0.5, "rgba(60,190,255,.85)");
    grad.addColorStop(1, "rgba(60,190,255,.15)");
    ctx.fillStyle = grad;
    ctx.fillRect(-strip.len / 2, -62, strip.len, 124);
    ctx.fillStyle = "#eaf7ff";
    ctx.font = "900 30px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("❄ COOL ❄", 0, 10);
    ctx.restore();
  }
}

function drawPickups(ctx, state, cam) {
  const t = state.time;
  for (const box of state.track.boxes) {
    if (box.taken > state.time) continue;
    const p = state.track.pointAt(box.s, box.offset);
    if (!visible(cam, p.x, p.y, 200)) continue;
    const bob = Math.sin(t * 3 + box.s * 0.02) * 5;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.rotate(Math.sin(t * 2 + box.s) * 0.22);
    ctx.fillStyle = "rgba(0,0,0,.3)";
    ctx.beginPath(); ctx.ellipse(0, 26 - bob, 26, 8, 0, 0, 7); ctx.fill();
    const g = ctx.createLinearGradient(-24, -24, 24, 24);
    g.addColorStop(0, "#7c6cff"); g.addColorStop(0.5, "#38e1c6"); g.addColorStop(1, "#ff4dd2");
    ctx.fillStyle = g;
    roundRect(ctx, -25, -25, 50, 50, 10); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "900 34px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 2);
    ctx.restore();
  }
  for (const coin of state.track.coins) {
    if (coin.taken) continue;
    const p = state.track.pointAt(coin.s, coin.offset);
    if (!visible(cam, p.x, p.y, 160)) continue;
    const squish = Math.abs(Math.cos(t * 4 + coin.s * 0.03));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(0.35 + squish * 0.65, 1);
    ctx.fillStyle = "#ffcf3f";
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = "#b8860b"; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = "#fff3c4"; ctx.font = "900 17px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("¢", 0, 1);
    ctx.restore();
  }
}

function drawTrapsAndProjectiles(ctx, state, cam) {
  for (const trap of state.traps) {
    if (!visible(cam, trap.x, trap.y, 160)) continue;
    ctx.save(); ctx.translate(trap.x, trap.y);
    ctx.font = "42px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("🍌", 0, 0);
    ctx.restore();
  }
  for (const pr of state.projectiles) {
    if (!visible(cam, pr.x, pr.y, 200)) continue;
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.angle);
    ctx.fillStyle = "#e63946";
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.ellipse(12, 0, 14, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffcf3f";
    ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(-52 - Math.random() * 22, -9); ctx.lineTo(-52 - Math.random() * 22, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawKarts(ctx, state, cam) {
  ctx.save();
  ctx.translate(cam.w / 2, cam.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  // slipstream cones first, under the karts: cyan charge cone, orange when cooking
  for (const k of state.karts) {
    if (!k.drafting || !visible(cam, k.x, k.y, 420)) continue;
    const heatMix = Math.min(1, k.heat / 100);
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(k.angle);
    const grad = ctx.createLinearGradient(0, 0, TUNE.draftRange, 0);
    grad.addColorStop(0, `rgba(${80 + heatMix * 175},${220 - heatMix * 110},255,${0.34})`);
    grad.addColorStop(1, "rgba(80,220,255,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(18, -13); ctx.lineTo(TUNE.draftRange, -46); ctx.lineTo(TUNE.draftRange, 46); ctx.lineTo(18, 13);
    ctx.closePath(); ctx.fill();
    // speed streaks rushing past
    ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const lx = 40 + ((state.time * 520 + i * 47) % 150);
      const ly = -34 + i * 17;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 34, ly); ctx.stroke();
    }
    ctx.restore();
  }
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) {
    if (!visible(cam, k.x, k.y, 260)) continue;
    drawKart(ctx, state, k);
  }
  drawParticles(ctx, state, cam);
  ctx.restore();
  drawPositionLabels(ctx, state, cam);
}

function drawKart(ctx, state, k) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // shadow
  ctx.fillStyle = "rgba(0,0,0,.38)";
  ctx.beginPath(); ctx.ellipse(4, 12, 34, 20, 0, 0, 7); ctx.fill();
  ctx.rotate(k.angle + (k.spin > 0 ? (1.25 - k.spin) * 9 : 0) + (k.slide || 0));
  const L = TUNE.kartLength, W = TUNE.kartWidth;
  // boost flames
  if (k.boost > 0 || k.star > 0) {
    const flick = 26 + Math.random() * 30;
    ctx.fillStyle = k.star > 0 ? "#ffe94d" : "#4dd8ff";
    for (const oy of [-9, 9]) {
      ctx.beginPath();
      ctx.moveTo(-L / 2, oy - 6); ctx.lineTo(-L / 2 - flick, oy); ctx.lineTo(-L / 2, oy + 6);
      ctx.closePath(); ctx.fill();
    }
  }
  // wheels (front pair steers)
  ctx.fillStyle = "#14141c";
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer || 0);
    roundRect(ctx, -10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = "#3c3c4c"; roundRect(ctx, -6, -3.5, 12, 7, 3); ctx.fill();
    ctx.fillStyle = "#14141c";
    ctx.restore();
  };
  wheel(L * 0.32, -W / 2 - 3, (k.steer || 0) * 0.5);
  wheel(L * 0.32, W / 2 + 3, (k.steer || 0) * 0.5);
  wheel(-L * 0.34, -W / 2 - 4, 0);
  wheel(-L * 0.34, W / 2 + 4, 0);
  // body
  const g = ctx.createLinearGradient(0, -W / 2, 0, W / 2);
  g.addColorStop(0, k.color); g.addColorStop(1, k.dark);
  ctx.fillStyle = g;
  roundRect(ctx, -L / 2, -W / 2, L, W, 11); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.lineWidth = 2.5; ctx.stroke();
  // nose cone + stripe
  ctx.fillStyle = k.dark;
  ctx.beginPath();
  ctx.moveTo(L / 2, 0); ctx.lineTo(L / 2 - 20, -W / 2 + 3); ctx.lineTo(L / 2 - 20, W / 2 - 3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.fillRect(-L / 2 + 4, -3.5, L - 26, 7);
  // rear wing
  ctx.fillStyle = k.dark;
  roundRect(ctx, -L / 2 - 7, -W / 2 - 5, 11, W + 10, 4); ctx.fill();
  // seat + driver helmet
  ctx.fillStyle = "#22223a";
  roundRect(ctx, -16, -11, 24, 22, 7); ctx.fill();
  ctx.fillStyle = k.color;
  ctx.beginPath(); ctx.arc(-3, 0, 11.5, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.4)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.ellipse(3, 0, 6.5, 8.5, 0, 0, 7); ctx.fill(); // visor
  ctx.fillStyle = k.dark;
  ctx.fillRect(-13, -2.5, 10, 5); // helmet stripe
  // heat glow: cooked tires literally glow
  if (k.heat > 55) {
    ctx.globalAlpha = (k.heat - 55) / 45 * 0.75;
    ctx.fillStyle = "#ff5a1f";
    for (const [wx, wy] of [[L * 0.32, -W / 2 - 3], [L * 0.32, W / 2 + 3], [-L * 0.34, -W / 2 - 4], [-L * 0.34, W / 2 + 4]]) {
      ctx.beginPath(); ctx.arc(wx, wy, 11, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // shield bubble / star sparkle ring (unrotated)
  if (k.shield > 0 || k.star > 0) {
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.strokeStyle = k.star > 0 ? "rgba(255,233,77,.95)" : "rgba(120,210,255,.9)";
    ctx.fillStyle = k.star > 0 ? "rgba(255,233,77,.16)" : "rgba(120,210,255,.16)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 44 + Math.sin(state.time * 6) * 3, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (k.isPlayer) { // player marker arrow, bouncing
    ctx.save();
    ctx.translate(k.x, k.y - 62 + Math.sin(state.time * 5) * 5);
    ctx.fillStyle = "#ffcf3f";
    ctx.strokeStyle = "#7a5200"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(-13, -6); ctx.lineTo(13, -6); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, state, cam) {
  for (const p of state.particles) {
    if (!visible(cam, p.x, p.y, 120)) continue;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.7)));
    ctx.fillStyle = p.color;
    if (p.confetti) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.x * 0.05 + state.time * 4);
      ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// Position tags with simple collision avoidance: tags stack upward instead of
// overlapping, so all 8 read cleanly on the cover.
function drawPositionLabels(ctx, state, cam) {
  const tags = [];
  for (const k of state.karts) {
    if (!visible(cam, k.x, k.y, 200)) continue;
    const [sx, sy] = toScreen(cam, k.x, k.y);
    tags.push({ k, x: sx, y: sy - 58 * cam.zoom * 0.72 });
  }
  tags.sort((a, b) => a.y - b.y);
  for (let i = 0; i < tags.length; i++) {
    for (let j = 0; j < i; j++) {
      if (Math.abs(tags[i].x - tags[j].x) < 96 && Math.abs(tags[i].y - tags[j].y) < 30) {
        tags[i].y = tags[j].y - 32;
      }
    }
  }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const { k, x, y } of tags) {
    const label = `${k.position} ${k.name}`;
    ctx.font = "900 17px system-ui, sans-serif";
    const w = ctx.measureText(label).width + 20;
    ctx.fillStyle = k.isPlayer ? "#ffcf3f" : "rgba(16,16,32,.82)";
    roundRect(ctx, x - w / 2, y - 14, w, 28, 14); ctx.fill();
    ctx.strokeStyle = k.color; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = k.isPlayer ? "#191930" : "#fff";
    ctx.fillText(label, x, y + 1);
  }
}

function panel(ctx, x, y, w, h, fill = "rgba(14,14,30,.78)") {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 2; ctx.stroke();
}

export function drawHud(ctx, state, w, h) {
  const p = state.player;
  ctx.textBaseline = "middle";
  // top-left: position + lap, big
  panel(ctx, 18, 16, 252, 104);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffcf3f";
  ctx.font = "900 58px system-ui, sans-serif";
  ctx.fillText(`${p.position}`, 36, 58);
  ctx.fillStyle = "#fff"; ctx.font = "800 24px system-ui, sans-serif";
  ctx.fillText(`/ 8`, 92, 70);
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.fillText(`LAP ${Math.min(TUNE.laps, p.lap)}/${TUNE.laps}`, 140, 44);
  ctx.font = "700 19px system-ui, sans-serif"; ctx.fillStyle = "#bfe9ff";
  ctx.fillText(`🪙 ${p.coins}   ⏱ ${formatTime(state.raceTime)}`, 140, 84);
  // top-centre: track name + banner
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(14,14,30,.66)";
  const title = `${TRACK_THEMES[state.trackIndex].name} · 8 karts · 6 items`;
  ctx.font = "800 20px system-ui, sans-serif";
  const tw = ctx.measureText(title).width + 36;
  roundRect(ctx, w / 2 - tw / 2, 16, tw, 38, 19); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(title, w / 2, 36);
  if (state.banner && state.time < state.bannerUntil) {
    ctx.font = "900 33px system-ui, sans-serif";
    const bw = ctx.measureText(state.banner).width + 44;
    ctx.fillStyle = "rgba(255,90,31,.92)";
    roundRect(ctx, w / 2 - bw / 2, 60, bw, 50, 15); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(state.banner, w / 2, 86);
  }
  if (state.phase === "countdown") {
    const n = Math.ceil(state.countdown);
    ctx.font = "900 130px system-ui, sans-serif";
    ctx.fillStyle = n > 0 ? "#fff" : "#59d95e";
    ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 14;
    const label = n > 0 ? String(n) : "GO!";
    ctx.strokeText(label, w / 2, h * 0.34);
    ctx.fillText(label, w / 2, h * 0.34);
  }
  drawStandings(ctx, state, w);
  drawMinimap(ctx, state, w, h);
  drawHeatCharge(ctx, state, w, h);
  drawItemSlot(ctx, state, w, h);
  // speed, bottom-right above minimap
  ctx.textAlign = "right";
  ctx.fillStyle = "#fff"; ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(`${Math.round(Math.abs(p.speed) * 0.36)}`, w - 252, h - 196);
  ctx.font = "700 17px system-ui, sans-serif"; ctx.fillStyle = "#bfe9ff";
  ctx.fillText("km/h", w - 212, h - 188);
}

function drawStandings(ctx, state, w) {
  const rows = [...state.karts].sort((a, b) => a.position - b.position);
  panel(ctx, w - 196, 16, 178, 16 + rows.length * 27);
  ctx.textAlign = "left"; ctx.font = "800 17px system-ui, sans-serif";
  rows.forEach((k, i) => {
    const y = 42 + i * 27;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(w - 172, y, 8, 0, 7); ctx.fill();
    ctx.fillStyle = k.isPlayer ? "#ffcf3f" : "#fff";
    ctx.fillText(`${k.position}. ${k.name}`, w - 156, y);
    if (k.heat > TUNE.cookedAt) { ctx.fillStyle = "#ff7a2f"; ctx.fillText("🔥", w - 52, y); }
    if (k.item) ctx.fillText(itemDef(k.item).icon, w - 80, y);
  });
}

function drawMinimap(ctx, state, w, h) {
  const mw = 178, mh = 158, mx = w - mw - 18, my = h - mh - 18;
  panel(ctx, mx, my, mw, mh);
  const pts = state.track.pts;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const sc = Math.min((mw - 24) / (maxX - minX), (mh - 24) / (maxY - minY));
  const px = (x) => mx + mw / 2 + (x - (minX + maxX) / 2) * sc;
  const py = (y) => my + mh / 2 + (y - (minY + maxY) / 2) * sc;
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 7; ctx.lineJoin = "round";
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = "#4dd8ff"; ctx.lineWidth = 3;
  ctx.beginPath();
  state.track.shortcut.forEach(([x, y], i) => i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y)));
  ctx.stroke();
  for (const k of state.karts) {
    ctx.fillStyle = k.color;
    ctx.strokeStyle = k.isPlayer ? "#fff" : "rgba(0,0,0,.5)";
    ctx.lineWidth = k.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(px(k.x), py(k.y), k.isPlayer ? 7 : 5.5, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = "#bfe9ff"; ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("shortcut = blue", mx + 10, my + mh - 12);
}

function drawHeatCharge(ctx, state, w, h) {
  const p = state.player;
  const bw = 430, bx = w / 2 - bw / 2, by = h - 118;
  panel(ctx, bx - 16, by - 14, bw + 32, 104);
  ctx.textAlign = "left"; ctx.font = "900 19px system-ui, sans-serif";
  ctx.fillStyle = "#4dd8ff";
  ctx.fillText(p.drafting ? "💨 DRAFT CHARGE — slipstream!" : "💨 DRAFT CHARGE", bx, by + 8);
  bar(ctx, bx, by + 22, bw, 20, p.charge / 100, "#2ea8ff", "#7ce7ff");
  const cooked = p.heat >= TUNE.cookedAt;
  ctx.fillStyle = cooked ? "#ff5a1f" : "#ffb03a";
  ctx.fillText(cooked ? "🔥 TIRE HEAT — COOKED! GRIP GONE, FIND CLEAN AIR ❄" : "🔥 TIRE HEAT — dirty air cooks your tires", bx, by + 58);
  bar(ctx, bx, by + 72, bw, 20, p.heat / 100, "#ff5a1f", "#ffc93f");
  // cooked threshold tick
  const tx = bx + bw * TUNE.cookedAt / 100;
  ctx.fillStyle = "#fff"; ctx.fillRect(tx - 2, by + 68, 4, 28);
}

function bar(ctx, x, y, w, h, frac, c0, c1) {
  ctx.fillStyle = "rgba(255,255,255,.14)";
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 4) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    ctx.fillStyle = g;
    roundRect(ctx, x, y, fw, h, h / 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
}

function drawItemSlot(ctx, state, w, h) {
  const p = state.player;
  panel(ctx, 18, h - 132, 238, 114);
  ctx.textAlign = "left"; ctx.font = "800 16px system-ui, sans-serif";
  ctx.fillStyle = "#bfe9ff";
  ctx.fillText("ITEM  [E / click]", 34, h - 108);
  if (p.item) {
    const def = itemDef(p.item);
    ctx.font = "52px system-ui, sans-serif";
    ctx.fillText(def.icon, 34, h - 62);
    ctx.fillStyle = "#fff"; ctx.font = "900 19px system-ui, sans-serif";
    const extra = p.item === "triple" ? ` ×${p.tripleLeft || 3}` : "";
    ctx.fillText(def.label + extra, 96, h - 70);
    ctx.font = "600 14px system-ui, sans-serif"; ctx.fillStyle = "#cfe6ff";
    wrapText(ctx, def.blurb, 96, h - 44, 148, 17);
  } else {
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillText("hit a ? box", 34, h - 64);
  }
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); line = ""; yy += lh; }
    line += word + " ";
  }
  if (line) ctx.fillText(line, x, yy);
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

export function drawMenu(ctx, state, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#1b1030"); g.addColorStop(0.6, "#3a1c4d"); g.addColorStop(1, "#7a2a3a");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffcf3f"; ctx.font = "900 92px system-ui, sans-serif";
  ctx.fillText("SLIPHEAT KARTS", w / 2, 104);
  ctx.fillStyle = "#fff"; ctx.font = "800 27px system-ui, sans-serif";
  ctx.fillText("Drafting charges your boost — but cooks your tires until grip dies.", w / 2, 168);
  ctx.font = "700 21px system-ui, sans-serif"; ctx.fillStyle = "#bfe9ff";
  ctx.fillText("3 tracks × 8 karts × 6 items × 3 laps · 60 item boxes + 80 coins a lap", w / 2, 204);
  TRACK_THEMES.forEach((theme, i) => {
    const x = w / 2 + (i - 1) * 330, y = 330;
    const sel = state.trackIndex === i;
    panel(ctx, x - 148, y - 78, 296, 156, sel ? "rgba(255,207,63,.92)" : "rgba(14,14,30,.8)");
    ctx.fillStyle = sel ? "#191930" : "#fff";
    ctx.font = "900 29px system-ui, sans-serif";
    ctx.fillText(`${i + 1}. ${theme.name}`, x, y - 38);
    ctx.font = "600 17px system-ui, sans-serif";
    wrapTextCentered(ctx, theme.tag, x, y + 2, 262, 22);
    ctx.font = "800 18px system-ui, sans-serif";
    ctx.fillText(sel ? "▶ SELECTED" : "click / press " + (i + 1), x, y + 56);
  });
  ctx.fillStyle = "#fff"; ctx.font = "700 21px system-ui, sans-serif";
  ctx.fillText("↑/W drive · ↓/S brake · ←→/AD steer · SHIFT drift-boost · E/click item · mouse steers too", w / 2, 486);
  ctx.fillStyle = "#ffb03a"; ctx.font = "800 22px system-ui, sans-serif";
  ctx.fillText("Sit in a slipstream to charge boost — then peel into clean air or a ❄ strip before your tires cook.", w / 2, 526);
  const pulse = 1 + Math.sin(state.time * 4) * 0.04;
  ctx.save(); ctx.translate(w / 2, 610); ctx.scale(pulse, pulse);
  ctx.fillStyle = "#59d95e"; roundRect(ctx, -190, -38, 380, 76, 20); ctx.fill();
  ctx.fillStyle = "#0d2b12"; ctx.font = "900 36px system-ui, sans-serif";
  ctx.fillText("🏁 START RACE", 0, 2);
  ctx.restore();
}

function wrapTextCentered(ctx, text, x, y, maxW, lh) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); line = ""; yy += lh; }
    line += word + " ";
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawPodium(ctx, state, w, h) {
  ctx.fillStyle = "rgba(10,10,26,.45)";
  ctx.fillRect(0, 0, w, h);
  const rows = [...state.karts].sort((a, b) => a.position - b.position);
  const top3 = rows.slice(0, 3);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffcf3f"; ctx.font = "900 64px system-ui, sans-serif";
  ctx.fillText(state.player.position === 1 ? "🏆 YOU WIN!" : `🏁 FINISHED ${ordinal(state.player.position)}`, w / 2, 78);
  ctx.fillStyle = "#fff"; ctx.font = "800 24px system-ui, sans-serif";
  ctx.fillText(`${TRACK_THEMES[state.trackIndex].name} · 3 laps · your time ${formatTime(state.raceTime)}`, w / 2, 126);
  // podium blocks 2-1-3
  const order = [top3[1], top3[0], top3[2]];
  const heights = [150, 210, 112];
  order.forEach((k, i) => {
    if (!k) return;
    const x = w / 2 + (i - 1) * 240, base = 560;
    ctx.fillStyle = ["#c0c6d4", "#ffcf3f", "#e08a4c"][i];
    roundRect(ctx, x - 104, base - heights[i], 208, heights[i], 12); ctx.fill();
    ctx.fillStyle = "#191930"; ctx.font = "900 54px system-ui, sans-serif";
    ctx.fillText(String(k.position), x, base - heights[i] + 46);
    // kart on top, drawn big
    ctx.save();
    ctx.translate(x, base - heights[i] - 44);
    ctx.scale(1.9, 1.9);
    ctx.translate(-k.x, -k.y);
    drawKart(ctx, state, k);
    ctx.restore();
    ctx.fillStyle = k.isPlayer ? "#ffcf3f" : "#fff";
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText(k.name, x, base - heights[i] - 108);
    if (k.position === 1) { ctx.font = "46px system-ui, sans-serif"; ctx.fillText("👑", x, base - heights[i] - 152); }
  });
  // full standings card
  panel(ctx, w / 2 + 330, 170, 250, 16 + rows.length * 34);
  ctx.textAlign = "left"; ctx.font = "800 20px system-ui, sans-serif";
  rows.forEach((k, i) => {
    const y = 198 + i * 34;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(w / 2 + 358, y, 9, 0, 7); ctx.fill();
    ctx.fillStyle = k.isPlayer ? "#ffcf3f" : "#fff";
    ctx.fillText(`${k.position}. ${k.name}${k.finished ? " 🏁" : ""}`, w / 2 + 378, y);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff"; ctx.font = "800 23px system-ui, sans-serif";
  ctx.fillText("Press ENTER / click for the next track →", w / 2, 640);
}

export function ordinal(n) {
  return n + (["th", "st", "nd", "rd"][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || "th");
}
