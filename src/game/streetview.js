import { WORLD_W, WORLD_H, ROAD_W, V_ROADS, H_ROADS, ROAD_NAMES_V, ROAD_NAMES_H, LANDMARKS, clamp } from './world.js';
import { rr } from './render.js';
import { carById, colorById, outfitById, RIMS, SKIN_TONES } from './outfits.js';

const CAM_H = 34;
const CAM_BACK = 46;
const NEAR_F = 6;
const MAX_F = 1350;
const ROAD_HALF = ROAD_W / 2;         // 78
const SIDEWALK_HALF = ROAD_HALF + 13; // 91

const focal = (H) => H * 0.64;
const horizonY = (H) => H * 0.37;

function hash(a, b) {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}
function shade(hex, amt) {
  if (!hex || hex[0] !== '#' || hex.length < 7) return hex || '#cbd5e1';
  const n = parseInt(hex.slice(1, 7), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function createCamera(player) {
  const a = player.angle || 0, fx = Math.cos(a), fy = Math.sin(a);
  return { x: player.x - fx * CAM_BACK, y: player.y - fy * CAM_BACK, fx, fy, rx: -fy, ry: fx, angle: a };
}

export function project(cam, W, H, wx, wy, heightAbove = 0) {
  const dx = wx - cam.x, dy = wy - cam.y;
  const f = dx * cam.fx + dy * cam.fy, r = dx * cam.rx + dy * cam.ry;
  if (f < 3) return null;
  const F = focal(H), sc = F / f;
  return { sx: W / 2 + r * sc, sy: horizonY(H) + (CAM_H - heightAbove) * sc, f, r, scale: sc };
}

function clipAndProjectPoly(cam, W, H, pts, heightAbove = 0) {
  const camPts = pts.map(([wx, wy]) => {
    const dx = wx - cam.x, dy = wy - cam.y;
    return { f: dx * cam.fx + dy * cam.fy, r: dx * cam.rx + dy * cam.ry };
  });
  const out = [];
  for (let i = 0; i < camPts.length; i++) {
    const a = camPts[i], b = camPts[(i + 1) % camPts.length];
    const aIn = a.f >= NEAR_F, bIn = b.f >= NEAR_F;
    if (aIn && bIn) out.push(b);
    else if (aIn && !bIn) {
      const t = (NEAR_F - a.f) / (b.f - a.f);
      out.push({ f: NEAR_F, r: a.r + t * (b.r - a.r) });
    } else if (!aIn && bIn) {
      const t = (NEAR_F - a.f) / (b.f - a.f);
      out.push({ f: NEAR_F, r: a.r + t * (b.r - a.r) }, b);
    }
  }
  if (out.length < 3) return null;
  const F = focal(H), hz = horizonY(H), dh = CAM_H - heightAbove;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  const scr = out.map((p) => {
    const sc = F / p.f;
    const sx = W / 2 + p.r * sc;
    const sy = hz + dh * sc;
    if (sx < minX) minX = sx; if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy; if (sy > maxY) maxY = sy;
    return [sx, sy];
  });
  if (maxX < -140 || minX > W + 140 || maxY < hz - 90 || minY > H + 140) return null;
  return scr;
}

function drawPoly(ctx, scr, fill, stroke = null, lw = 1) {
  if (!scr) return;
  ctx.beginPath();
  ctx.moveTo(scr[0][0], scr[0][1]);
  for (let i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, fill, heightAbove = 0) {
  const scr = clipAndProjectPoly(cam, W, H, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], heightAbove);
  if (scr) drawPoly(ctx, scr, fill);
}

function pill(ctx, x, y, title, sub) {
  ctx.save();
  ctx.font = '800 12px Inter,system-ui,sans-serif';
  const w = Math.max(ctx.measureText(title).width, sub ? ctx.measureText(sub).width : 0) + 22;
  const h = sub ? 32 : 23;
  ctx.fillStyle = 'rgba(255,255,255,.94)';
  rr(ctx, x - w / 2, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(11,61,46,.22)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#0b3d2e'; ctx.fillText(title, x, y + 15);
  if (sub) { ctx.font = '600 9.5px sans-serif'; ctx.fillStyle = '#475569'; ctx.fillText(sub, x, y + 27); }
  ctx.restore();
}

// ---------- spatial cache from world.js ------------------------------------
const AWNING_COLORS = ['#0f766e', '#d97706', '#dc2626', '#2563eb', '#16a34a'];
let CACHE = null;
let CACHE_WORLD = null;

function getSpatialCache(world) {
  if (CACHE && CACHE_WORLD === world) return CACHE;
  const CELL = 420;
  const buckets = new Map();
  const put = (x, y, type, obj) => {
    const k = Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
    if (!buckets.has(k)) buckets.set(k, { buildings: [], trees: [], lamps: [] });
    buckets.get(k)[type].push(obj);
  };

  for (const b of world.buildings) {
    const sd = hash(b.x, b.y);
    const obj = {
      x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h,
      x: b.x + b.w / 2, y: b.y + b.h / 2, bw: b.w, bh: b.h,
      h: b.kind === 'tower' ? 92 + b.roof * 75 : 46 + b.roof * 48,
      color: b.color, seed: sd,
      awning: AWNING_COLORS[Math.floor(hash(b.y, b.x) * AWNING_COLORS.length)],
    };
    put(obj.x, obj.y, 'buildings', obj);
  }
  for (const t of world.trees) {
    put(t.x, t.y, 'trees', { ...t, seed: hash(t.x, t.y) });
  }
  for (const l of world.lamps) {
    const nearX = V_ROADS.reduce((p, c) => (Math.abs(c - l.x) < Math.abs(p - l.x) ? c : p), V_ROADS[0]);
    put(l.x, l.y, 'lamps', { ...l, dir: l.x < nearX ? 1 : -1 });
  }
  CACHE = { buckets, CELL };
  CACHE_WORLD = world;
  return CACHE;
}

function queryNear(cam, cache, maxF) {
  const { buckets, CELL } = cache;
  const corners = [[0, -320], [0, 320], [maxF, -maxF * 1.4], [maxF, maxF * 1.4]].map(([f, r]) => ({
    x: cam.x + cam.fx * f + cam.rx * r,
    y: cam.y + cam.fy * f + cam.ry * r,
  }));
  let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
  for (const c of corners) { mnx = Math.min(mnx, c.x); mny = Math.min(mny, c.y); mxx = Math.max(mxx, c.x); mxy = Math.max(mxy, c.y); }
  const out = { buildings: [], trees: [], lamps: [] };
  for (let ix = Math.floor(Math.max(0, mnx - 120) / CELL); ix <= Math.floor(Math.min(WORLD_W, mxx + 120) / CELL); ix++) {
    for (let iy = Math.floor(Math.max(0, mny - 120) / CELL); iy <= Math.floor(Math.min(WORLD_H, mxy + 120) / CELL); iy++) {
      const b = buckets.get(ix + ',' + iy);
      if (!b) continue;
      out.buildings.push(...b.buildings);
      out.trees.push(...b.trees);
      out.lamps.push(...b.lamps);
    }
  }
  return out;
}

// ---------- sky & Dhaka skyline -------------------------------------------
function drawSky(ctx, W, H, cam, time) {
  const hz = horizonY(H);
  const g = ctx.createLinearGradient(0, 0, 0, hz + 12);
  g.addColorStop(0, '#72c2f5');
  g.addColorStop(0.55, '#bce6fc');
  g.addColorStop(1, '#e8f5ea');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, hz + 2);

  const sunX = W * 0.82, sunY = Math.max(44, H * 0.09);
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 84);
  sg.addColorStop(0, 'rgba(255,244,185,.98)');
  sg.addColorStop(0.32, 'rgba(255,224,130,.55)');
  sg.addColorStop(1, 'rgba(255,224,130,0)');
  ctx.fillStyle = sg; circle(ctx, sunX, sunY, 84); ctx.fill();
  ctx.fillStyle = '#fff7cc'; circle(ctx, sunX, sunY, 20); ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,.86)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 347 + time * 6.5) % (W + 360)) - 180;
    const cy = 28 + (i % 3) * 26, s = 0.68 + (i % 3) * 0.24;
    circle(ctx, cx, cy, 17 * s); ctx.fill();
    circle(ctx, cx + 19 * s, cy + 3, 13 * s); ctx.fill();
    circle(ctx, cx - 19 * s, cy + 4, 12 * s); ctx.fill();
  }

  const drawLayer = (offset, color, alpha, far) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const step = far ? 44 : 58;
    const total = Math.ceil(W / step) + 4;
    const baseIdx = Math.floor(offset / step);
    const shift = -(offset - baseIdx * step);
    for (let k = -2; k < total; k++) {
      const idx = baseIdx + k;
      const x = shift + k * step;
      const bw = step + 2;
      const hh = (far ? 18 : 26) + hash(idx, far ? 3 : 9) * (far ? 32 : 48);
      ctx.fillRect(x, hz - hh, bw, hh + 2);
      const feat = hash(idx, far ? 11 : 17);
      if (feat > 0.84) ctx.fillRect(x + bw * 0.48 - 1.5, hz - hh - 10, 3, 10);
      else if (!far && feat < 0.14) { circle(ctx, x + bw * 0.5, hz - hh, 8); ctx.fill(); }
    }
    ctx.restore();
  };
  const ang = ((cam.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const span = Math.max(W, 1400);
  drawLayer(ang * span / (Math.PI * 2) * 0.45, '#b6cedc', 0.55, true);
  drawLayer(ang * span / (Math.PI * 2), '#9db7c9', 0.75, false);

  const mist = ctx.createLinearGradient(0, hz - 18, 0, hz + 6);
  mist.addColorStop(0, 'rgba(232,245,234,0)');
  mist.addColorStop(1, 'rgba(215,238,210,.78)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, hz - 18, W, 24);
}

// ---------- ground, Buriganga, landmarks, roads & skids --------------------
function drawGroundAndRoads(ctx, W, H, cam, time, skids) {
  const hz = horizonY(H);
  const gg = ctx.createLinearGradient(0, hz, 0, H);
  gg.addColorStop(0, '#d7ebd0');
  gg.addColorStop(0.2, '#cbe2ba');
  gg.addColorStop(1, '#bdd8a8');
  ctx.fillStyle = gg;
  ctx.fillRect(0, hz, W, H - hz);

  // Buriganga river along bottom edge (y > WORLD_H - 102)
  if (cam.y + MAX_F > WORLD_H - 150) {
    fillWorldRect(ctx, cam, W, H, -300, WORLD_H - 102, WORLD_W + 300, WORLD_H + 300, '#5fb5d4');
    fillWorldRect(ctx, cam, W, H, -300, WORLD_H - 118, WORLD_W + 300, WORLD_H - 102, '#e7d8ae');
    const shift = Math.sin(time * 0.9) * 50;
    for (let rx = 120; rx < WORLD_W; rx += 300) {
      fillWorldRect(ctx, cam, W, H, rx + shift, WORLD_H - 64, rx + shift + 95, WORLD_H - 59, 'rgba(255,255,255,.36)');
    }
    for (const bx of [420, 1250, 2150, 2980]) {
      fillWorldRect(ctx, cam, W, H, bx - 58, WORLD_H - 67, bx + 58, WORLD_H - 37, '#fdf6e3');
      fillWorldRect(ctx, cam, W, H, bx - 30, WORLD_H - 61, bx + 30, WORLD_H - 43, '#2b6cb0');
    }
  }

  // Landmark grounds
  for (const l of LANDMARKS) {
    if (Math.abs(l.x - cam.x) > MAX_F + l.w || Math.abs(l.y - cam.y) > MAX_F + l.h) continue;
    const x0 = l.x - l.w / 2, y0 = l.y - l.h / 2, x1 = l.x + l.w / 2, y1 = l.y + l.h / 2;
    if (l.type === 'lake') {
      fillWorldRect(ctx, cam, W, H, x0 - 8, y0 - 8, x1 + 8, y1 + 8, '#e8e2cf');
      fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, '#64c5e8');
      fillWorldRect(ctx, cam, W, H, l.x - 140, l.y - 24, l.x + 20, l.y + 64, '#cbe9a0');
    } else if (l.type === 'park') {
      fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, '#9fd98a');
      fillWorldRect(ctx, cam, W, H, x0 + 16, l.y - 8, x1 - 16, l.y + 8, '#e9e2c8');
      fillWorldRect(ctx, cam, W, H, l.x - 8, y0 + 16, l.x + 8, y1 - 16, '#e9e2c8');
    } else if (l.type === 'riverfront') {
      fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, '#e8d9b0');
      fillWorldRect(ctx, cam, W, H, x0, l.y + 18, x1, y1 - 18, '#7cc7dc');
    } else if (l.type === 'airport') {
      fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, '#b7dca8');
      fillWorldRect(ctx, cam, W, H, l.x - 190, l.y - 38, l.x + 190, l.y + 38, '#6b7280');
      for (let dx = -170; dx < 180; dx += 44) {
        fillWorldRect(ctx, cam, W, H, l.x + dx, l.y - 3, l.x + dx + 24, l.y + 3, '#fff');
      }
    } else if (l.type === 'fort') {
      fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, '#b9dd9b');
      fillWorldRect(ctx, cam, W, H, l.x - 128, l.y - 98, l.x + 128, l.y + 98, '#cfa878');
      fillWorldRect(ctx, cam, W, H, l.x - 68, l.y - 46, l.x + 68, l.y + 46, '#a9dc94');
    } else if (l.type === 'stadium') {
      fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, '#d9ecc6');
      fillWorldRect(ctx, cam, W, H, l.x - 135, l.y - 95, l.x + 135, l.y + 95, '#e7e5e4');
      fillWorldRect(ctx, cam, W, H, l.x - 108, l.y - 72, l.x + 108, l.y + 72, '#57a65a');
      fillWorldRect(ctx, cam, W, H, l.x - 40, l.y - 16, l.x + 40, l.y + 16, '#d9c08a');
    } else {
      fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, '#d9ecc6');
    }
  }

  // Visible roads
  const seg = 160;
  const minX = Math.max(0, Math.floor((cam.x - MAX_F) / seg) * seg);
  const maxX = Math.min(WORLD_W, Math.ceil((cam.x + MAX_F) / seg) * seg);
  const minY = Math.max(0, Math.floor((cam.y - MAX_F) / seg) * seg);
  const maxY = Math.min(WORLD_H, Math.ceil((cam.y + MAX_F) / seg) * seg);

  const visRX = V_ROADS.filter((rx) => rx > cam.x - MAX_F - 100 && rx < cam.x + MAX_F + 100);
  const visRY = H_ROADS.filter((ry) => ry > cam.y - MAX_F - 100 && ry < cam.y + MAX_F + 100);

  const drawRoadBand = (vertical, line, half, color) => {
    const a0 = vertical ? minY : minX, a1 = vertical ? maxY : maxX;
    for (let a = a0; a < a1; a += seg) {
      const aNext = Math.min(a + seg, a1);
      if (vertical) fillWorldRect(ctx, cam, W, H, line - half, a, line + half, aNext, color);
      else fillWorldRect(ctx, cam, W, H, a, line - half, aNext, line + half, color);
    }
  };

  // Sidewalks & curb
  for (const rx of visRX) drawRoadBand(true, rx, SIDEWALK_HALF, '#e9e7de');
  for (const ry of visRY) drawRoadBand(false, ry, SIDEWALK_HALF, '#e9e7de');
  for (const rx of visRX) drawRoadBand(true, rx, ROAD_HALF + 2.5, '#b6bcc7');
  for (const ry of visRY) drawRoadBand(false, ry, ROAD_HALF + 2.5, '#b6bcc7');

  // Asphalt (same palette as render.js)
  for (const rx of visRX) drawRoadBand(true, rx, ROAD_HALF, '#525a6b');
  for (const ry of visRY) drawRoadBand(false, ry, ROAD_HALF, '#525a6b');

  // Edge lines
  for (const rx of visRX) {
    drawRoadBand(true, rx - ROAD_HALF + 7.5, 1.5, 'rgba(255,255,255,0.45)');
    drawRoadBand(true, rx + ROAD_HALF - 7.5, 1.5, 'rgba(255,255,255,0.45)');
  }
  for (const ry of visRY) {
    drawRoadBand(false, ry - ROAD_HALF + 7.5, 1.5, 'rgba(255,255,255,0.45)');
    drawRoadBand(false, ry + ROAD_HALF - 7.5, 1.5, 'rgba(255,255,255,0.45)');
  }

  // Zebra crossings at intersections
  for (const rx of visRX) for (const ry of visRY) {
    if (Math.hypot(rx - cam.x, ry - cam.y) > MAX_F * 0.8) continue;
    for (let i = -2; i <= 2; i++) {
      fillWorldRect(ctx, cam, W, H, rx + i * 22 - 7, ry - ROAD_HALF - 22, rx + i * 22 + 7, ry - ROAD_HALF - 9, 'rgba(255,255,255,0.75)');
      fillWorldRect(ctx, cam, W, H, rx + i * 22 - 7, ry + ROAD_HALF + 9, rx + i * 22 + 7, ry + ROAD_HALF + 22, 'rgba(255,255,255,0.75)');
      fillWorldRect(ctx, cam, W, H, rx - ROAD_HALF - 22, ry + i * 22 - 7, rx - ROAD_HALF - 9, ry + i * 22 + 7, 'rgba(255,255,255,0.75)');
      fillWorldRect(ctx, cam, W, H, rx + ROAD_HALF + 9, ry + i * 22 - 7, rx + ROAD_HALF + 22, ry + i * 22 + 7, 'rgba(255,255,255,0.75)');
    }
  }

  // Centre dashes (skip intersections)
  const inCrossX = (x) => V_ROADS.some((rx) => Math.abs(x - rx) < ROAD_HALF + 16);
  const inCrossY = (y) => H_ROADS.some((ry) => Math.abs(y - ry) < ROAD_HALF + 16);
  for (const rx of visRX) {
    const d0 = Math.floor(minY / 54) * 54 + 14;
    for (let y = d0; y < maxY; y += 54) {
      if (inCrossY(y) || inCrossY(y + 26)) continue;
      fillWorldRect(ctx, cam, W, H, rx - 2, y, rx + 2, y + 26, 'rgba(255,255,255,0.85)');
    }
  }
  for (const ry of visRY) {
    const d0 = Math.floor(minX / 54) * 54 + 14;
    for (let x = d0; x < maxX; x += 54) {
      if (inCrossX(x) || inCrossX(x + 26)) continue;
      fillWorldRect(ctx, cam, W, H, x, ry - 2, x + 26, ry + 2, 'rgba(255,255,255,0.85)');
    }
  }

  // Skid marks on road
  if (skids && skids.length) {
    ctx.lineCap = 'round';
    for (let i = Math.max(0, skids.length - 160); i < skids.length; i++) {
      const s = skids[i];
      if (Math.hypot(s.x1 - cam.x, s.y1 - cam.y) > 700) continue;
      const p1 = project(cam, W, H, s.x1, s.y1), p2 = project(cam, W, H, s.x2, s.y2);
      if (!p1 || !p2) continue;
      ctx.strokeStyle = `rgba(30,32,38,${(0.4 * s.life).toFixed(2)})`;
      ctx.lineWidth = clamp(4.5 * p1.scale, 1.5, 9);
      ctx.beginPath(); ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.stroke();
    }
  }
}

// ---------- 3D perspective buildings --------------------------------------
function projPt(cam, W, H, wx, wy, z) {
  const dx = wx - cam.x, dy = wy - cam.y;
  const f = dx * cam.fx + dy * cam.fy, r = dx * cam.rx + dy * cam.ry;
  const sc = focal(H) / Math.max(NEAR_F, f);
  return [W / 2 + r * sc, horizonY(H) + (CAM_H - z) * sc, f];
}

function drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, u0, u1, z0, z1, fill, stroke = null) {
  const x0 = ax + u0 * (bx - ax), y0 = ay + u0 * (by - ay);
  const x1 = ax + u1 * (bx - ax), y1 = ay + u1 * (by - ay);
  const p0 = projPt(cam, W, H, x0, y0, z0);
  const p1 = projPt(cam, W, H, x1, y1, z0);
  const p2 = projPt(cam, W, H, x1, y1, z1);
  const p3 = projPt(cam, W, H, x0, y0, z1);
  drawPoly(ctx, [[p0[0], p0[1]], [p1[0], p1[1]], [p2[0], p2[1]], [p3[0], p3[1]]], fill, stroke, 1);
}

function drawBuilding3D(ctx, cam, b, W, H) {
  fillWorldRect(ctx, cam, W, H, b.x0 - 4, b.y0 - 4, b.x1 + 4, b.y1 + 4, 'rgba(15,23,42,.12)');

  const faces = [];
  if (cam.y > b.y1) faces.push({ ax: b.x0, ay: b.y1, bx: b.x1, by: b.y1, lit: true });
  if (cam.y < b.y0) faces.push({ ax: b.x1, ay: b.y0, bx: b.x0, by: b.y0, lit: true });
  if (cam.x > b.x1) faces.push({ ax: b.x1, ay: b.y1, bx: b.x1, by: b.y0, lit: false });
  if (cam.x < b.x0) faces.push({ ax: b.x0, ay: b.y0, bx: b.x0, by: b.y1, lit: false });
  if (!faces.length) return;

  const sd = Math.floor(b.seed * 9973);
  let bestMidF = 1e9;

  for (const face of faces) {
    const { ax, ay, bx, by, lit } = face;
    const fA = (ax - cam.x) * cam.fx + (ay - cam.y) * cam.fy;
    const fB = (bx - cam.x) * cam.fx + (by - cam.y) * cam.fy;
    if (fA < NEAR_F && fB < NEAR_F) continue;
    let u0 = 0, u1 = 1;
    if (fA < NEAR_F) u0 = (NEAR_F - fA) / (fB - fA);
    else if (fB < NEAR_F) u1 = (NEAR_F - fA) / (fB - fA);
    if (u1 <= u0 + 0.001) continue;

    const p0x = ax + u0 * (bx - ax), p0y = ay + u0 * (by - ay);
    const p1x = ax + u1 * (bx - ax), p1y = ay + u1 * (by - ay);
    const b0 = projPt(cam, W, H, p0x, p0y, 0);
    const b1 = projPt(cam, W, H, p1x, p1y, 0);
    const t1 = projPt(cam, W, H, p1x, p1y, b.h);
    const t0 = projPt(cam, W, H, p0x, p0y, b.h);
    const minSx = Math.min(b0[0], b1[0], t0[0], t1[0]);
    const maxSx = Math.max(b0[0], b1[0], t0[0], t1[0]);
    if (maxSx < -40 || minSx > W + 40) continue;

    const midF = (b0[2] + b1[2]) * 0.5;
    if (midF < bestMidF) bestMidF = midF;

    const wallCol = shade(b.color, lit ? 6 : -18);
    drawPoly(ctx, [[b0[0], b0[1]], [b1[0], b1[1]], [t1[0], t1[1]], [t0[0], t0[1]]], wallCol, 'rgba(51,65,85,.2)', 1);
    drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, u0, u1, b.h - 3.4, b.h, shade(b.color, lit ? -18 : -32));

    const wallLen = Math.hypot(bx - ax, by - ay);
    const wallPx = Math.abs(b1[0] - b0[0]);
    if (wallPx > 22 && midF < 920) {
      const hasShop = wallLen > 54 && b.h > 44 && b.seed > 0.34;
      const facadeBot = hasShop ? 17 : 6;
      const facadeTop = b.h - 6;
      const availH = facadeTop - facadeBot;
      if (availH > 12) {
        const cols = clamp(Math.round(wallLen / 24), 2, 6);
        const rows = clamp(Math.round(availH / 20), 1, 7);
        const spanU = 0.84 / cols;
        const rowH = availH / rows;
        for (let cI = 0; cI < cols; cI++) {
          const wu0 = 0.08 + cI * spanU + spanU * 0.18;
          const wu1 = 0.08 + (cI + 1) * spanU - spanU * 0.18;
          const cu0 = Math.max(wu0, u0), cu1 = Math.min(wu1, u1);
          if (cu1 <= cu0 + 0.002) continue;
          for (let rI = 0; rI < rows; rI++) {
            if (((cI * 7 + rI * 13 + sd) % 11) === 4) continue;
            const zb = facadeBot + rI * rowH + rowH * 0.2;
            const zt = facadeBot + (rI + 1) * rowH - rowH * 0.2;
            const winLit = ((cI * 5 + rI * 11 + sd) % 13) === 2;
            drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, cu0, cu1, zb, zt, winLit ? '#fde68a' : (lit ? '#234a5e' : '#1b3948'));
          }
        }
      }
      if (hasShop) {
        const su0 = Math.max(0.08, u0), su1 = Math.min(0.92, u1);
        if (su1 > su0 + 0.005) drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, su0, su1, 0, 12, '#1e293b');
        const stripes = clamp(Math.round(wallLen / 11), 4, 12);
        const awStep = 0.90 / stripes;
        for (let i = 0; i < stripes; i++) {
          const au0 = Math.max(0.05 + i * awStep, u0);
          const au1 = Math.min(0.05 + (i + 1) * awStep, u1);
          if (au1 > au0 + 0.002) {
            drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, au0, au1, 11.5, 15.5, i % 2 === 0 ? b.awning : 'rgba(255,255,255,.84)');
          }
        }
      }
    }

    const fog = clamp((midF - 700) / (MAX_F - 700), 0, 0.48);
    if (fog > 0.02) {
      drawPoly(ctx, [[b0[0], b0[1]], [b1[0], b1[1]], [t1[0], t1[1]], [t0[0], t0[1]]], `rgba(218,238,232,${fog.toFixed(2)})`);
    }
  }

  if (bestMidF < 780 && b.seed > 0.44) {
    const rpr = project(cam, W, H, b.x, b.y, b.h);
    if (rpr && rpr.f > 35) {
      const sc = rpr.scale;
      const rw = clamp(b.bw * sc * 0.24, 5, 42), rh = clamp(rw * 0.65, 4, 26);
      ctx.fillStyle = shade(b.color, -14);
      ctx.fillRect(rpr.sx - rw * 0.8, rpr.sy - rh, rw, rh);
      if (b.seed > 0.62) {
        const tw = clamp(rw * 0.48, 4, 20), th = tw * 1.15;
        ctx.fillStyle = '#475569';
        ctx.fillRect(rpr.sx + rw * 0.35, rpr.sy - 3, 1.5, 3);
        ctx.fillRect(rpr.sx + rw * 0.35 + tw - 1.5, rpr.sy - 3, 1.5, 3);
        ctx.fillStyle = b.seed > 0.78 ? '#0f766e' : '#1d4ed8';
        rr(ctx, rpr.sx + rw * 0.35, rpr.sy - th - 2, tw, th, 2); ctx.fill();
      }
    }
  }
}

// ---------- props & landmarks ----------------------------------------------
function drawTree(ctx, t, pr) {
  const rad = Math.min((t.r || 15) * 1.05 * pr.scale, 100);
  if (rad < 2.2) return;
  const gy = pr.sy;
  ctx.fillStyle = 'rgba(15,23,42,.15)';
  ctx.beginPath(); ctx.ellipse(pr.sx, gy + 2, rad * 0.85, Math.max(2, rad * 0.18), 0, 0, Math.PI * 2); ctx.fill();

  const tw = Math.max(2, rad * 0.24);
  ctx.fillStyle = '#704226';
  ctx.beginPath();
  ctx.moveTo(pr.sx - tw * 0.7, gy);
  ctx.lineTo(pr.sx - tw * 0.4, gy - rad * 1.2);
  ctx.lineTo(pr.sx + tw * 0.4, gy - rad * 1.2);
  ctx.lineTo(pr.sx + tw * 0.7, gy);
  ctx.closePath(); ctx.fill();

  const krishno = t.seed > 0.91;
  const greens = ['#4c9a5b', '#5da968', '#3f8a52', '#6cb877'];
  const mainCol = krishno ? '#ea580c' : greens[Math.floor((t.shade || t.seed) * 4) % 4];
  const subCol = krishno ? '#dc2626' : greens[Math.floor((t.seed || 0.3) * 7) % 4];
  ctx.fillStyle = shade(mainCol, -14);
  circle(ctx, pr.sx - rad * 0.5, gy - rad * 1.15, rad * 0.62); ctx.fill();
  circle(ctx, pr.sx + rad * 0.5, gy - rad * 1.2, rad * 0.58); ctx.fill();
  ctx.fillStyle = mainCol;
  circle(ctx, pr.sx, gy - rad * 1.55, rad * 0.95); ctx.fill();
  ctx.fillStyle = subCol;
  circle(ctx, pr.sx + rad * 0.22, gy - rad * 1.45, rad * 0.62); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  circle(ctx, pr.sx - rad * 0.28, gy - rad * 1.82, rad * 0.32); ctx.fill();
}

function drawLamp(ctx, l, pr) {
  const h = Math.min(54 * pr.scale, 260);
  if (h < 6) return;
  const gy = pr.sy, dir = l.dir || 1;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = Math.max(1.5, 2.2 * pr.scale * 0.38 + 1);
  ctx.beginPath(); ctx.moveTo(pr.sx, gy); ctx.lineTo(pr.sx, gy - h); ctx.lineTo(pr.sx + dir * h * 0.18, gy - h + h * 0.03); ctx.stroke();
  const lx = pr.sx + dir * h * 0.19, ly = gy - h + h * 0.03;
  ctx.fillStyle = '#fef9c3'; circle(ctx, lx, ly, Math.max(1.6, h * 0.032)); ctx.fill();
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(lx, ly, Math.max(2, h * 0.045), 0, Math.PI * 2); ctx.stroke();
}

function drawRoadSign(ctx, sign, pr) {
  const wPx = Math.min(126 * pr.scale, 180);
  if (wPx < 32 || pr.f < 140) return;
  const gy = pr.sy, poleH = Math.min(42 * pr.scale, 175), bw = wPx, bh = Math.max(16, bw * 0.28);
  const boardY = gy - poleH - bh;
  ctx.fillStyle = '#334155';
  ctx.fillRect(pr.sx - 2, gy - poleH, 4, poleH);
  ctx.fillStyle = '#065f46';
  rr(ctx, pr.sx - bw / 2, boardY, bw, bh, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1; ctx.stroke();
  if (bw > 66) {
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.max(8, Math.min(11, bh * 0.42))}px Inter,sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(sign.name, pr.sx, boardY + bh * 0.64);
  }
}

function drawLandmark(ctx, lm, pr, time) {
  const gy = pr.sy;
  const w = Math.min((lm.w || 320) * 0.8 * pr.scale, 780);
  if (w < 24) return;
  const h = w * 0.44;
  ctx.fillStyle = 'rgba(15,23,42,.14)';
  ctx.beginPath(); ctx.ellipse(pr.sx, gy + 3, w * 0.52, w * 0.06, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(pr.sx, gy);

  if (lm.type === 'parliament') {
    ctx.fillStyle = '#d8c096'; ctx.beginPath(); ctx.moveTo(-w * 0.5, 0); ctx.lineTo(-w * 0.34, -h * 0.75); ctx.lineTo(-w * 0.12, -h); ctx.lineTo(w * 0.12, -h); ctx.lineTo(w * 0.34, -h * 0.75); ctx.lineTo(w * 0.5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b99c6e'; ctx.beginPath(); ctx.moveTo(-w * 0.16, 0); ctx.lineTo(-w * 0.1, -h * 1.22); ctx.lineTo(w * 0.1, -h * 1.22); ctx.lineTo(w * 0.16, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5b7d95'; ctx.lineWidth = Math.max(1.5, w * 0.014); circle(ctx, 0, -h * 0.78, w * 0.085); ctx.stroke();
    ctx.fillStyle = '#8fd8ec'; ctx.fillRect(-w * 0.42, -h * 0.08, w * 0.84, h * 0.08);
  } else if (lm.type === 'fort') {
    ctx.fillStyle = '#cfa878'; rr(ctx, -w * 0.5, -h * 0.55, w, h * 0.55, 4); ctx.fill();
    ctx.fillStyle = '#b78f5a';
    for (const tx of [-w * 0.46, -w * 0.06, w * 0.36]) {
      rr(ctx, tx, -h * 0.92, w * 0.13, h * 0.92, 5); ctx.fill();
      circle(ctx, tx + w * 0.065, -h * 0.92, w * 0.065); ctx.fill();
    }
    ctx.fillStyle = '#f8fafc'; circle(ctx, w * 0.06, -h * 0.7, w * 0.11); ctx.fill(); ctx.fillRect(w * 0.045, -h * 0.72, 3, -h * 0.2);
  } else if (lm.type === 'palace') {
    ctx.fillStyle = '#f9b8d0'; rr(ctx, -w * 0.5, -h * 0.62, w, h * 0.62, 6); ctx.fill();
    ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.moveTo(-w * 0.54, -h * 0.6); ctx.lineTo(0, -h * 1.22); ctx.lineTo(w * 0.54, -h * 0.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fdf2f8'; circle(ctx, 0, -h * 1.2, w * 0.09); ctx.fill(); ctx.fillRect(-1.5, -h * 1.42, 3, h * 0.16);
    ctx.fillStyle = '#fff'; for (let i = -2; i < 3; i++) { rr(ctx, i * w * 0.17 - w * 0.035, -h * 0.42, w * 0.07, h * 0.3, 5); ctx.fill(); }
  } else if (lm.type === 'mosque') {
    ctx.fillStyle = '#f8fafc'; rr(ctx, -w * 0.46, -h * 0.62, w * 0.92, h * 0.62, 6); ctx.fill();
    ctx.fillStyle = '#38bdf8'; circle(ctx, 0, -h * 0.62, w * 0.18); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(-w * 0.5, -h * 1.15, w * 0.08, h * 1.15); ctx.fillRect(w * 0.42, -h * 1.15, w * 0.08, h * 1.15);
    ctx.fillStyle = '#0ea5e9'; circle(ctx, -w * 0.46, -h * 1.18, w * 0.06); ctx.fill(); circle(ctx, w * 0.46, -h * 1.18, w * 0.06); ctx.fill();
  } else if (lm.type === 'university') {
    ctx.fillStyle = '#e2807a'; rr(ctx, -w * 0.5, -h * 0.55, w, h * 0.55, 5); ctx.fill();
    ctx.fillStyle = '#f8fafc'; rr(ctx, -w * 0.5, -h * 0.62, w, h * 0.1, 3); ctx.fill();
    ctx.fillStyle = '#b91c1c'; rr(ctx, -w * 0.1, -h * 1.1, w * 0.2, h * 0.55, 4); ctx.fill();
    ctx.fillStyle = '#fff'; circle(ctx, 0, -h * 0.92, w * 0.045); ctx.fill();
  } else if (lm.type === 'airport') {
    ctx.fillStyle = '#e5e7eb'; rr(ctx, -w * 0.5, -h * 0.4, w * 0.72, h * 0.4, 5); ctx.fill();
    ctx.fillStyle = '#155e75'; for (let i = 0; i < 6; i++) ctx.fillRect(-w * 0.46 + i * w * 0.11, -h * 0.3, w * 0.07, h * 0.14);
    ctx.fillStyle = '#94a3b8'; rr(ctx, w * 0.3, -h * 1.05, w * 0.09, h * 1.05, 4); ctx.fill();
    ctx.fillStyle = '#0f3b4c'; rr(ctx, w * 0.27, -h * 1.12, w * 0.15, h * 0.14, 4); ctx.fill();
    ctx.save(); ctx.translate(-w * 0.15, -h * 0.62); ctx.rotate(-0.06);
    ctx.fillStyle = '#f8fafc'; rr(ctx, -w * 0.2, -h * 0.045, w * 0.4, h * 0.09, h * 0.045); ctx.fill();
    ctx.fillStyle = '#2563eb'; ctx.beginPath(); ctx.moveTo(-w * 0.18, -h * 0.04); ctx.lineTo(-w * 0.24, -h * 0.24); ctx.lineTo(-w * 0.12, -h * 0.24); ctx.lineTo(-w * 0.08, -h * 0.04); ctx.closePath(); ctx.fill(); ctx.restore();
  } else if (lm.type === 'metro') {
    ctx.fillStyle = '#e2e8f0'; rr(ctx, -w * 0.5, -h * 0.55, w, h * 0.36, 6); ctx.fill();
    ctx.fillStyle = '#dc2626'; rr(ctx, -w * 0.46, -h * 0.52, w * 0.92, h * 0.18, 5); ctx.fill();
    ctx.fillStyle = '#eff6ff'; for (let i = -3; i <= 3; i++) ctx.fillRect(i * w * 0.12 - w * 0.04, -h * 0.48, w * 0.08, h * 0.1);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(-w * 0.3, -h * 0.2, w * 0.08, h * 0.2); ctx.fillRect(w * 0.22, -h * 0.2, w * 0.08, h * 0.2);
  } else if (lm.type === 'stadium') {
    ctx.fillStyle = '#e7e5e4'; rr(ctx, -w * 0.5, -h * 0.46, w, h * 0.46, w * 0.15); ctx.fill();
    ctx.fillStyle = '#57a65a'; ctx.fillRect(-w * 0.42, -h * 0.16, w * 0.84, h * 0.14);
    ctx.fillStyle = '#16a34a'; for (let i = -3; i <= 3; i += 2) ctx.fillRect(i * w * 0.11, -h * 0.42, w * 0.09, h * 0.22);
    ctx.fillStyle = '#fef9c3'; circle(ctx, -w * 0.42, -h * 0.82, w * 0.04); ctx.fill(); circle(ctx, w * 0.42, -h * 0.82, w * 0.04); ctx.fill();
  } else if (lm.type === 'towers') {
    for (const [dx, bw, bh, c] of [[-0.42, 0.26, 1.05, '#93b8dd'], [-0.1, 0.28, 1.35, '#7aa7d4'], [0.22, 0.24, 0.85, '#aecfec']]) {
      ctx.fillStyle = c; rr(ctx, dx * w, -bh * h, bw * w, bh * h, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      for (let yy = -bh * h + h * 0.1; yy < -h * 0.1; yy += h * 0.18) ctx.fillRect((dx + 0.03) * w, yy, (bw - 0.06) * w, h * 0.06);
    }
  } else if (lm.type === 'park') {
    ctx.fillStyle = '#2b8a3e';
    for (const [tx, tr] of [[-0.34, 1], [0, 1.25], [0.34, 0.95]]) { circle(ctx, tx * w, -h * 0.62 * tr, w * 0.16 * tr); ctx.fill(); }
    ctx.fillStyle = '#7c4a2d'; ctx.fillRect(-4, -h * 0.5, 8, h * 0.5);
    ctx.fillStyle = '#065f46'; rr(ctx, -w * 0.22, -h * 0.28, w * 0.44, h * 0.18, 5); ctx.fill();
  } else if (lm.type === 'riverfront') {
    ctx.fillStyle = '#f59e0b';
    for (let i = -2; i <= 2; i++) rr(ctx, i * w * 0.18 - w * 0.06, -h * 0.3, w * 0.12, h * 0.3, 3), ctx.fill();
    ctx.fillStyle = '#fdf6e3'; rr(ctx, -w * 0.38, -h * 0.65, w * 0.32, h * 0.2, 6); ctx.fill();
  } else {
    // Hatirjheel lake + bridge
    ctx.fillStyle = '#67c7e8'; ctx.beginPath(); ctx.ellipse(0, -1, w * 0.5, h * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-w * 0.52, -h * 0.34, w * 1.04, h * 0.1);
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = Math.max(1, w * 0.008);
    for (let i = -5; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * w * 0.085, -h * 0.34); ctx.lineTo(i * w * 0.085, -h * 0.5); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 4; i++) ctx.fillRect(-w * 0.3 + ((i * 67 + Math.floor(time * 20)) % (w * 0.55)), -h * 0.07, w * 0.06, 2);
  }

  ctx.restore();
  if (w > 95) {
    const labelY = Math.max(126, gy - h * 1.35 - 32);
    pill(ctx, pr.sx, labelY, lm.name, lm.bn);
  }
}

function bodyGrad(ctx, color, x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(color, 22));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shade(color, -22));
  return g;
}

// ---------- traffic billboards --------------------------------------------
function drawVehicleBillboard(ctx, tr, sx, gy, wPx, front) {
  const kind = tr.kind, color = tr.color || '#f7b731';
  const hgt = kind === 'bus' ? wPx * 1.02 : kind === 'cng' ? wPx * 0.78 : kind === 'rickshaw' ? wPx * 0.95 : wPx * 0.56;
  if (wPx < 4) return;
  ctx.fillStyle = 'rgba(15,23,42,.22)';
  ctx.beginPath(); ctx.ellipse(sx, gy + 2, wPx * 0.54, Math.max(2, wPx * 0.08), 0, 0, Math.PI * 2); ctx.fill();
  const x = sx - wPx / 2, y = gy - hgt;
  ctx.fillStyle = '#111827';
  rr(ctx, x - wPx * 0.015, gy - hgt * 0.16, wPx * 0.17, hgt * 0.17, 3); ctx.fill();
  rr(ctx, x + wPx * 0.85, gy - hgt * 0.16, wPx * 0.17, hgt * 0.17, 3); ctx.fill();

  if (kind === 'bus') {
    ctx.fillStyle = front ? '#f1f5f9' : bodyGrad(ctx, color, x, y, wPx, hgt);
    rr(ctx, x, y, wPx, hgt, wPx * 0.05); ctx.fill();
    if (front) {
      ctx.fillStyle = '#0f3b4c'; rr(ctx, x + wPx * 0.08, y + hgt * 0.14, wPx * 0.84, hgt * 0.34, 5); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, x + wPx * 0.25, y + hgt * 0.03, wPx * 0.5, hgt * 0.09, 3); ctx.fill();
      ctx.fillStyle = '#0b3d2e'; ctx.font = `800 ${Math.max(5, wPx * 0.09)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('ঢাকা সিটি বাস', sx, y + hgt * 0.095);
    } else {
      ctx.fillStyle = '#0f3b4c';
      for (let i = 0; i < 4; i++) { rr(ctx, x + wPx * 0.09 + i * wPx * 0.22, y + hgt * 0.16, wPx * 0.16, hgt * 0.2, 3); ctx.fill(); }
    }
    ctx.fillStyle = '#166534'; ctx.fillRect(x, y + hgt * 0.62, wPx, hgt * 0.1);
    ctx.fillStyle = front ? '#fef9c3' : '#ef4444';
    rr(ctx, x + wPx * 0.05, y + hgt * 0.78, wPx * 0.16, hgt * 0.1, 3); ctx.fill();
    rr(ctx, x + wPx * 0.79, y + hgt * 0.78, wPx * 0.16, hgt * 0.1, 3); ctx.fill();
    ctx.fillStyle = '#f8fafc'; rr(ctx, sx - wPx * 0.14, y + hgt * 0.8, wPx * 0.28, hgt * 0.1, 2); ctx.fill();
    return;
  }
  if (kind === 'rickshaw') {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(sx, gy - hgt * 0.48, wPx * 0.48, Math.PI, 0); ctx.lineTo(x + wPx, gy); ctx.lineTo(x, gy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#facc15';
    for (let i = 0; i < 5; i++) {
      const tx = x + wPx * 0.12 + i * wPx * 0.19;
      ctx.beginPath(); ctx.moveTo(tx, gy - hgt * 0.9); ctx.lineTo(tx + wPx * 0.07, gy - hgt * 0.55); ctx.lineTo(tx + wPx * 0.14, gy - hgt * 0.9); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(15,23,42,.28)'; rr(ctx, x + wPx * 0.14, gy - hgt * 0.52, wPx * 0.72, hgt * 0.3, 6); ctx.fill();
    ctx.fillStyle = '#f97316'; rr(ctx, sx - wPx * 0.09, gy - hgt * 0.46, wPx * 0.18, hgt * 0.3, 4); ctx.fill();
    ctx.fillStyle = '#a66a42'; circle(ctx, sx, gy - hgt * 0.53, wPx * 0.085); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(sx, gy - hgt * 0.56, wPx * 0.08, Math.PI, 0); ctx.fill();
    return;
  }
  if (kind === 'cng') {
    ctx.fillStyle = bodyGrad(ctx, color, x, y + hgt * 0.3, wPx, hgt * 0.7); rr(ctx, x, y + hgt * 0.3, wPx, hgt * 0.7, wPx * 0.08); ctx.fill();
    ctx.fillStyle = front ? '#14532d' : '#0f766e'; ctx.beginPath(); ctx.arc(sx, y + hgt * 0.42, wPx * 0.46, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fef9c3'; rr(ctx, x + wPx * 0.06, y + hgt * 0.34, wPx * 0.88, hgt * 0.08, 4); ctx.fill();
    ctx.fillStyle = 'rgba(10,25,35,.85)'; rr(ctx, x + wPx * 0.1, y + hgt * 0.42, wPx * 0.8, hgt * 0.28, 5); ctx.fill();
    ctx.fillStyle = front ? '#fef9c3' : '#ef4444';
    rr(ctx, x + wPx * 0.04, y + hgt * 0.8, wPx * 0.15, hgt * 0.09, 3); ctx.fill();
    rr(ctx, x + wPx * 0.81, y + hgt * 0.8, wPx * 0.15, hgt * 0.09, 3); ctx.fill();
    return;
  }
  ctx.fillStyle = bodyGrad(ctx, color, x, gy - hgt * 0.62, wPx, hgt * 0.62);
  rr(ctx, x, gy - hgt * 0.62, wPx, hgt * 0.62, wPx * 0.09); ctx.fill();
  ctx.fillStyle = shade(color, -8);
  rr(ctx, x + wPx * 0.17, y, wPx * 0.66, hgt * 0.42, wPx * 0.07); ctx.fill();
  ctx.fillStyle = '#123845';
  rr(ctx, x + wPx * 0.22, y + hgt * 0.07, wPx * 0.56, hgt * 0.26, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.32)';
  ctx.fillRect(x + wPx * 0.26, y + hgt * 0.1, wPx * 0.08, hgt * 0.2);
  ctx.fillStyle = front ? '#fef9c3' : '#ef4444';
  rr(ctx, x + wPx * 0.04, gy - hgt * 0.22, wPx * 0.17, hgt * 0.1, 3); ctx.fill();
  rr(ctx, x + wPx * 0.79, gy - hgt * 0.22, wPx * 0.17, hgt * 0.1, 3); ctx.fill();
  ctx.fillStyle = '#1f2937'; rr(ctx, x, gy - hgt * 0.09, wPx, hgt * 0.09, wPx * 0.03); ctx.fill();
}

// ---------- player vehicle rear view (Dhaka Drift customisations) ----------
function drawDriverHead(ctx, hx, hy, rad, fit, outfit) {
  const skin = SKIN_TONES[fit.skin] || SKIN_TONES[1];
  // shoulders / outfit collar visible inside car
  ctx.fillStyle = outfit.top;
  ctx.beginPath();
  ctx.ellipse(hx, hy + rad * 1.05, rad * 1.35, rad * 0.85, 0, Math.PI, 0);
  ctx.fill();

  if (fit.headwear === 'scarf') {
    ctx.fillStyle = outfit.top;
    circle(ctx, hx, hy, rad * 1.15); ctx.fill();
  }
  ctx.fillStyle = skin;
  circle(ctx, hx, hy, rad); ctx.fill();

  if (fit.headwear === 'cap-bd') {
    ctx.fillStyle = '#006a4e';
    ctx.beginPath(); ctx.arc(hx, hy - rad * 0.12, rad * 1.05, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f42a41';
    circle(ctx, hx, hy - rad * 0.58, rad * 0.26); ctx.fill();
  } else if (fit.headwear === 'cap') {
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(hx, hy - rad * 0.12, rad * 1.05, Math.PI, 0); ctx.fill();
  } else if (fit.headwear === 'tupi') {
    ctx.fillStyle = '#f8fafc';
    rr(ctx, hx - rad * 0.85, hy - rad * 1.15, rad * 1.7, rad * 0.72, 4); ctx.fill();
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1; ctx.stroke();
  } else if (fit.headwear === 'gamcha') {
    ctx.fillStyle = fit.hair || '#2b211b';
    ctx.beginPath(); ctx.arc(hx, hy - rad * 0.15, rad * 0.98, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(hx - rad * 1.02, hy - rad * 0.42, rad * 2.04, rad * 0.34);
  } else if (fit.headwear !== 'scarf') {
    ctx.fillStyle = fit.hair || '#2b211b';
    ctx.beginPath(); ctx.arc(hx, hy - rad * 0.15, rad * 1.0, Math.PI, 0); ctx.fill();
  }
}

function drawPlayerCar(ctx, W, H, fit, steer, speed01, bounce, braking) {
  const model = carById(fit.carModel);
  const col = colorById(fit.carColor).hex;
  const outfit = outfitById(fit.outfit);
  const rim = (RIMS.find((r) => r.id === fit.rim) || RIMS[0]).spoke;
  const kind = model.id;

  const wPx = clamp(W * 0.23 * (model.wid / 44), 175, 340) * (W < 640 ? 0.78 : 1);
  const hgt = kind === 'micro' ? wPx * 0.66 : kind === 'suv' ? wPx * 0.62 : kind === 'rickshaw' ? wPx * 0.86 : wPx * 0.52;
  const cx = W / 2 + steer * 15;
  const baseY = H - 16 + bounce;

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(steer * 0.032);
  ctx.translate(-cx, -baseY);

  // ground contact shadow + optional neon underglow
  if (fit.underglow) {
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 32;
    ctx.fillStyle = 'rgba(56,189,248,0.42)';
    ctx.beginPath(); ctx.ellipse(cx, baseY + 1, wPx * 0.55, wPx * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(10,15,25,.32)';
  ctx.beginPath(); ctx.ellipse(cx, baseY + 2, wPx * 0.56, wPx * 0.075, 0, 0, Math.PI * 2); ctx.fill();

  const y = baseY - hgt;
  const drawTaillight = (lx, ly, lw, lh) => {
    ctx.save();
    if (braking) { ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 18; }
    ctx.fillStyle = braking ? '#ff4d4d' : '#ef4444';
    rr(ctx, lx, ly, lw, lh, 5); ctx.fill();
    ctx.fillStyle = braking ? '#fecaca' : '#fca5a5';
    rr(ctx, lx + lw * 0.18, ly + lh * 0.24, lw * 0.64, lh * 0.36, 2); ctx.fill();
    ctx.restore();
  };

  if (kind === 'rickshaw') {
    // rear wheels + rim accent
    ctx.fillStyle = '#111827';
    rr(ctx, cx - wPx * 0.48, baseY - hgt * 0.42, wPx * 0.1, hgt * 0.42, 6); ctx.fill();
    rr(ctx, cx + wPx * 0.38, baseY - hgt * 0.42, wPx * 0.1, hgt * 0.42, 6); ctx.fill();
    ctx.fillStyle = rim;
    ctx.fillRect(cx - wPx * 0.44, baseY - hgt * 0.34, wPx * 0.03, hgt * 0.26);
    ctx.fillRect(cx + wPx * 0.41, baseY - hgt * 0.34, wPx * 0.03, hgt * 0.26);

    // colourful rickshaw body & canopy hood
    ctx.fillStyle = bodyGrad(ctx, col, cx - wPx * 0.42, y + hgt * 0.36, wPx * 0.84, hgt * 0.52);
    rr(ctx, cx - wPx * 0.42, y + hgt * 0.36, wPx * 0.84, hgt * 0.52, 16); ctx.fill();
    ctx.fillStyle = outfit.accent || '#facc15';
    ctx.beginPath(); ctx.arc(cx, y + hgt * 0.4, wPx * 0.4, Math.PI, 0); ctx.fill();
    // Dhaka rickshaw art triangles
    ctx.fillStyle = '#006a4e';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * wPx * 0.13 - wPx * 0.05, y + hgt * 0.36);
      ctx.lineTo(cx + i * wPx * 0.13, y + hgt * 0.48);
      ctx.lineTo(cx + i * wPx * 0.13 + wPx * 0.05, y + hgt * 0.36);
      ctx.closePath(); ctx.fill();
    }
    // rear window + visible driver pedalling in outfit
    ctx.fillStyle = 'rgba(15,23,42,.36)';
    rr(ctx, cx - wPx * 0.3, y + hgt * 0.42, wPx * 0.6, hgt * 0.28, 8); ctx.fill();
    drawDriverHead(ctx, cx, y + hgt * 0.46, wPx * 0.075, fit, outfit);
    // rear art panel
    ctx.fillStyle = '#292524'; rr(ctx, cx - wPx * 0.32, baseY - hgt * 0.28, wPx * 0.64, hgt * 0.16, 6); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.font = `800 ${Math.max(9, Math.round(wPx * 0.065))}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('ঢাকা • DHAKA', cx, baseY - hgt * 0.17);
    if (braking) { drawTaillight(cx - wPx * 0.4, baseY - hgt * 0.24, wPx * 0.09, hgt * 0.08); drawTaillight(cx + wPx * 0.31, baseY - hgt * 0.24, wPx * 0.09, hgt * 0.08); }
    ctx.restore();
    return;
  }

  // rear tires with rim accents
  ctx.fillStyle = '#0b0f16';
  rr(ctx, cx - wPx * 0.51, baseY - hgt * 0.28, wPx * 0.14, hgt * 0.3, 6); ctx.fill();
  rr(ctx, cx + wPx * 0.37, baseY - hgt * 0.28, wPx * 0.14, hgt * 0.3, 6); ctx.fill();
  ctx.fillStyle = rim;
  ctx.fillRect(cx - wPx * 0.49, baseY - hgt * 0.22, wPx * 0.03, hgt * 0.18);
  ctx.fillRect(cx + wPx * 0.46, baseY - hgt * 0.22, wPx * 0.03, hgt * 0.18);

  if (kind === 'micro') {
    ctx.fillStyle = bodyGrad(ctx, col, cx - wPx / 2, y, wPx, hgt);
    rr(ctx, cx - wPx / 2, y, wPx, hgt, 14); ctx.fill();
    ctx.fillStyle = '#123845'; rr(ctx, cx - wPx * 0.4, y + hgt * 0.08, wPx * 0.8, hgt * 0.42, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(cx - wPx * 0.34, y + hgt * 0.12, wPx * 0.1, hgt * 0.3);
    drawDriverHead(ctx, cx + wPx * 0.18, y + hgt * 0.32, wPx * 0.052, fit, outfit);
    ctx.fillStyle = '#111827'; rr(ctx, cx - wPx * 0.49, baseY - hgt * 0.16, wPx * 0.98, hgt * 0.09, 4); ctx.fill();
    drawTaillight(cx - wPx * 0.47, baseY - hgt * 0.34, wPx * 0.11, hgt * 0.13);
    drawTaillight(cx + wPx * 0.36, baseY - hgt * 0.34, wPx * 0.11, hgt * 0.13);
  } else {
    // Sedan & SUV
    const bodyFrac = kind === 'suv' ? 0.64 : 0.58;
    ctx.fillStyle = bodyGrad(ctx, col, cx - wPx / 2, baseY - hgt * bodyFrac, wPx, hgt * bodyFrac);
    rr(ctx, cx - wPx / 2, baseY - hgt * bodyFrac, wPx, hgt * bodyFrac, 18); ctx.fill();

    // cabin & rear windshield
    ctx.fillStyle = shade(col, -8);
    ctx.beginPath();
    ctx.moveTo(cx - wPx * 0.38, baseY - hgt * bodyFrac);
    ctx.lineTo(cx - wPx * 0.31, y + hgt * 0.08);
    ctx.quadraticCurveTo(cx, y - hgt * 0.05, cx + wPx * 0.31, y + hgt * 0.08);
    ctx.lineTo(cx + wPx * 0.38, baseY - hgt * bodyFrac);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#123845';
    ctx.beginPath();
    ctx.moveTo(cx - wPx * 0.32, baseY - hgt * (bodyFrac + 0.02));
    ctx.lineTo(cx - wPx * 0.26, y + hgt * 0.14);
    ctx.quadraticCurveTo(cx, y + hgt * 0.02, cx + wPx * 0.26, y + hgt * 0.14);
    ctx.lineTo(cx + wPx * 0.32, baseY - hgt * (bodyFrac + 0.02));
    ctx.closePath(); ctx.fill();

    // glass glint
    ctx.fillStyle = 'rgba(255,255,255,.26)';
    ctx.beginPath();
    ctx.moveTo(cx - wPx * 0.21, baseY - hgt * (bodyFrac + 0.02));
    ctx.lineTo(cx - wPx * 0.16, y + hgt * 0.14);
    ctx.lineTo(cx - wPx * 0.03, y + hgt * 0.14);
    ctx.lineTo(cx - wPx * 0.06, baseY - hgt * (bodyFrac + 0.02));
    ctx.closePath(); ctx.fill();

    // right-hand drive: driver on right (+x)
    drawDriverHead(ctx, cx + wPx * 0.14, y + hgt * 0.32, wPx * 0.048, fit, outfit);

    // spoiler
    ctx.fillStyle = '#22262e';
    rr(ctx, cx - wPx * 0.4, baseY - hgt * (bodyFrac + 0.05), wPx * 0.8, hgt * 0.055, 3); ctx.fill();

    drawTaillight(cx - wPx * 0.47, baseY - hgt * 0.32, wPx * 0.15, hgt * 0.12);
    drawTaillight(cx + wPx * 0.32, baseY - hgt * 0.32, wPx * 0.15, hgt * 0.12);
    ctx.fillStyle = '#1e293b'; rr(ctx, cx - wPx * 0.5, baseY - hgt * 0.14, wPx, hgt * 0.1, 5); ctx.fill();
    ctx.fillStyle = '#64748b'; circle(ctx, cx - wPx * 0.34, baseY - hgt * 0.03, 4); ctx.fill();
  }

  // Decals on rear trunk
  if (fit.decal === 'stripe') {
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    ctx.fillRect(cx - wPx * 0.06, baseY - hgt * 0.52, wPx * 0.045, hgt * 0.34);
    ctx.fillRect(cx + wPx * 0.015, baseY - hgt * 0.52, wPx * 0.045, hgt * 0.34);
  } else if (fit.decal === 'flag') {
    ctx.fillStyle = '#006a4e'; rr(ctx, cx - wPx * 0.44, baseY - hgt * 0.52, wPx * 0.14, hgt * 0.17, 3); ctx.fill();
    ctx.fillStyle = '#f42a41'; circle(ctx, cx - wPx * 0.37, baseY - hgt * 0.435, wPx * 0.038); ctx.fill();
  } else if (fit.decal === 'gold') {
    ctx.fillStyle = '#e5b83b'; ctx.fillRect(cx - wPx * 0.47, baseY - hgt * 0.44, wPx * 0.94, hgt * 0.04);
  } else if (fit.decal === 'check') {
    ctx.fillStyle = '#111827';
    for (let i = -3; i <= 3; i++) {
      ctx.fillRect(cx + i * wPx * 0.11 - wPx * 0.03, baseY - hgt * 0.46 + (Math.abs(i) % 2) * hgt * 0.05, wPx * 0.06, hgt * 0.05);
    }
  }

  // Dhaka Metro license plate
  const plateW = wPx * 0.3, plateH = hgt * 0.115;
  const plateY = kind === 'micro' ? baseY - hgt * 0.22 : baseY - hgt * 0.145;
  ctx.fillStyle = '#f8fafc'; rr(ctx, cx - plateW / 2, plateY, plateW, plateH, 4); ctx.fill();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#0b3d2e';
  ctx.font = `800 ${Math.max(8, Math.round(wPx * 0.042))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ঢাকা মেট্রো', cx, plateY + plateH * 0.72);
  ctx.restore();

  if (speed01 > 0.78) {
    ctx.strokeStyle = 'rgba(255,255,255,.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const yy = ((i * 173) % (H - 80)) + 40;
      ctx.beginPath(); ctx.moveTo(16, yy); ctx.lineTo(66, yy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W - 66, yy + 32); ctx.lineTo(W - 16, yy + 32); ctx.stroke();
    }
  }
}

// ---------- main render ----------------------------------------------------
export function renderStreet(ctx, W, H, g, fit, opts = {}) {
  const { player, traffic, mission, coins, world } = g;
  const t = g.time || 0;
  const cam = createCamera(player);
  const cache = getSpatialCache(world);

  drawSky(ctx, W, H, cam, t);
  drawGroundAndRoads(ctx, W, H, cam, t, g.skids);

  const items = [];
  const push = (pr, type, obj, wx, wy) => {
    if (pr && pr.f > 14 && pr.f < MAX_F && pr.sx > -420 && pr.sx < W + 420 && pr.sy > -260 && pr.sy < H + 160) {
      const d = wx !== undefined ? Math.hypot(wx - cam.x, wy - cam.y) : pr.f;
      items.push({ f: d, type, obj, pr });
    }
  };

  const near = queryNear(cam, cache, MAX_F);
  for (const b of near.buildings) {
    const nx = clamp(cam.x, b.x0, b.x1), ny = clamp(cam.y, b.y0, b.y1);
    const d = Math.hypot(nx - cam.x, ny - cam.y);
    if (d > MAX_F) continue;
    const fCenter = (b.x - cam.x) * cam.fx + (b.y - cam.y) * cam.fy;
    if (fCenter + Math.max(b.bw, b.bh) < NEAR_F) continue;
    items.push({ f: d, type: 'building', obj: b });
  }
  for (const tr of near.trees) { const pr = project(cam, W, H, tr.x, tr.y); if (pr) push(pr, 'tree', tr, tr.x, tr.y); }
  for (const l of near.lamps) { const pr = project(cam, W, H, l.x, l.y); if (pr) push(pr, 'lamp', l, l.x, l.y); }

  // Intersection road-name signs
  V_ROADS.forEach((rx, vi) => H_ROADS.forEach((ry, hi) => {
    const sx = rx - ROAD_HALF - 18, sy = ry - ROAD_HALF - 18;
    const pr = project(cam, W, H, sx, sy);
    if (pr && pr.f < 520) push(pr, 'sign', { name: `${ROAD_NAMES_V[vi]} × ${ROAD_NAMES_H[hi]}` }, sx, sy);
  }));

  for (const lm of LANDMARKS) {
    const pr = project(cam, W, H, lm.x, lm.y);
    if (pr && pr.f > 42) push(pr, 'landmark', lm, lm.x, lm.y);
  }

  // Metro Rail elevated deck along x = 1001, y = 0..1890 (matches render.js)
  for (let y = 30; y < 1890; y += 170) {
    const pr = project(cam, W, H, 1001, y);
    if (pr && pr.f < 980) push(pr, 'pillar', y, 1001, y);
  }
  for (let y = 0; y < 1890; y += 180) {
    const scr = clipAndProjectPoly(cam, W, H, [[988, y], [1014, y], [1014, Math.min(1890, y + 180)], [988, Math.min(1890, y + 180)]], 58);
    if (scr) items.push({ f: Math.hypot(1001 - cam.x, y + 90 - cam.y), type: 'beamPoly', obj: scr });
  }
  const trainY = ((t * 140) % 1980) - 60;
  {
    const trainScr = clipAndProjectPoly(cam, W, H, [[986, trainY - 62], [1016, trainY - 62], [1016, trainY + 62], [986, trainY + 62]], 66);
    const stripeScr = clipAndProjectPoly(cam, W, H, [[986, trainY - 62], [1016, trainY - 62], [1016, trainY + 62], [986, trainY + 62]], 61);
    if (trainScr) items.push({ f: Math.hypot(1001 - cam.x, trainY - cam.y) - 2, type: 'trainPoly', obj: { trainScr, stripeScr } });
  }

  // Spinning gold ৳ coins
  for (const c of (coins || [])) {
    if (c.taken) continue;
    const pr = project(cam, W, H, c.x, c.y, 12 + Math.sin(t * 3 + c.phase) * 3);
    if (pr && pr.f < 920) push(pr, 'coin', c, c.x, c.y);
  }

  // Living Dhaka traffic
  for (const v of (traffic || [])) {
    const pr = project(cam, W, H, v.x, v.y);
    if (pr) push(pr, 'traffic', v, v.x, v.y);
  }

  // Pink ★ biryani delivery beacon
  if (opts.showMission && mission) {
    const pr = project(cam, W, H, mission.x, mission.y);
    if (pr && pr.f > 22) push(pr, 'beacon', mission, mission.x, mission.y);
  }

  items.sort((a, b) => b.f - a.f);

  for (const it of items) {
    const { pr, obj } = it;
    if (it.type === 'building') drawBuilding3D(ctx, cam, obj, W, H);
    else if (it.type === 'tree') drawTree(ctx, obj, pr);
    else if (it.type === 'lamp') drawLamp(ctx, obj, pr);
    else if (it.type === 'sign') drawRoadSign(ctx, obj, pr);
    else if (it.type === 'landmark') drawLandmark(ctx, obj, pr, t);
    else if (it.type === 'pillar') {
      const top = project(cam, W, H, 1001, obj, 58); if (!top) continue;
      const wdt = clamp(16 * pr.scale, 2, 24);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(top.sx - wdt / 2, top.sy, wdt, Math.max(2, pr.sy - top.sy));
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(top.sx - wdt * 1.15, top.sy, wdt * 2.3, Math.max(2, wdt * 0.4));
    } else if (it.type === 'beamPoly') {
      drawPoly(ctx, obj, '#cbd5e1', '#94a3b8', 1);
    } else if (it.type === 'trainPoly') {
      if (obj.stripeScr) drawPoly(ctx, obj.stripeScr, '#dc2626');
      drawPoly(ctx, obj.trainScr, '#f8fafc', '#94a3b8', 1);
    } else if (it.type === 'coin') {
      const r = clamp(obj.r * pr.scale * 1.25, 3, 28);
      const sc = Math.abs(Math.sin(t * 3 + obj.phase)) * 0.75 + 0.25;
      ctx.save(); ctx.translate(pr.sx, pr.sy); ctx.scale(sc, 1);
      ctx.fillStyle = '#facc15'; circle(ctx, 0, 0, r); ctx.fill();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = Math.max(1.5, r * 0.18); ctx.stroke();
      if (r > 7) {
        ctx.fillStyle = '#92400e'; ctx.font = `800 ${Math.round(r * 1.15)}px system-ui`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('৳', 0, 1);
      }
      ctx.restore();
    } else if (it.type === 'traffic') {
      const dot = Math.cos(obj.angle || 0) * cam.fx + Math.sin(obj.angle || 0) * cam.fy;
      drawVehicleBillboard(ctx, { ...obj, color: obj.spec.color }, pr.sx, pr.sy, Math.max(4, obj.spec.wid * pr.scale), dot < -0.2);
    } else if (it.type === 'beacon') {
      const m = obj;
      const pulse = 1 + Math.sin(t * 5) * 0.12;
      ctx.strokeStyle = 'rgba(236,72,153,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(pr.sx, pr.sy, Math.min(110, 62 * pr.scale * pulse), Math.min(28, 16 * pr.scale * pulse), 0, 0, Math.PI * 2); ctx.stroke();
      const maxTop = Math.max(38, pr.sy - 175);
      const beamH = Math.min(150 * pr.scale, maxTop), bob = Math.sin(t * 4) * 5;
      const gr = ctx.createLinearGradient(0, pr.sy - beamH, 0, pr.sy);
      gr.addColorStop(0, 'rgba(236,72,153,0)');
      gr.addColorStop(1, 'rgba(236,72,153,0.42)');
      ctx.fillStyle = gr; ctx.fillRect(pr.sx - 4, pr.sy - beamH, 8, beamH);
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(pr.sx, pr.sy - beamH + bob);
      ctx.lineTo(pr.sx + 15, pr.sy - beamH + 17 + bob);
      ctx.lineTo(pr.sx, pr.sy - beamH + 34 + bob);
      ctx.lineTo(pr.sx - 15, pr.sy - beamH + 17 + bob);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★', pr.sx, pr.sy - beamH + 17 + bob);
      if (pr.f < 1100) {
        const d = Math.round(Math.hypot(m.x - player.x, m.y - player.y) * 1.6);
        const py = Math.max(128, pr.sy - beamH - 42 + bob);
        pill(ctx, pr.sx, py, `★ ${m.landmark.name}`, `${d} m away`);
      }
    }
  }

  // Particles in 3D perspective
  for (const q of (g.particles || [])) {
    const pr = project(cam, W, H, q.x, q.y, 18 + q.life * 32);
    if (!pr) continue;
    ctx.globalAlpha = Math.max(0, 1 - q.life / q.max);
    ctx.fillStyle = q.color;
    circle(ctx, pr.sx, pr.sy, clamp(q.size * pr.scale * 1.2, 2, 16)); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Off-screen destination indicator
  if (opts.showMission && mission) {
    const pr = project(cam, W, H, mission.x, mission.y);
    const onScreen = pr && pr.sx > -30 && pr.sx < W + 30 && pr.f > 22;
    if (!onScreen) {
      let rel = Math.atan2(mission.y - player.y, mission.x - player.x) - player.angle;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      const d = Math.round(Math.hypot(mission.x - player.x, mission.y - player.y) * 1.6);
      const indY = Math.max(84, H * 0.15);
      ctx.save();
      ctx.translate(W / 2, indY);
      ctx.fillStyle = 'rgba(255,255,255,.94)'; rr(ctx, -78, -17, 156, 34, 17); ctx.fill();
      ctx.strokeStyle = 'rgba(236,72,153,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.translate(-32, 0);
      ctx.rotate(rel);
      ctx.fillStyle = '#ec4899';
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 3); ctx.lineTo(2, 3); ctx.lineTo(2, 9); ctx.lineTo(-2, 9); ctx.lineTo(-2, 3); ctx.lineTo(-7, 3); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.font = '800 12px Inter,sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#9d174d';
      ctx.fillText(`${d} m away`, W / 2 - 14, indY + 4);
    }
  }

  // Player car foreground
  const speed01 = clamp((player.speed || 0) / 560, 0, 1);
  const bounce = (player.speed || 0) > 15 ? Math.sin(t * 26) * 1.3 * speed01 + Math.sin(t * 41) * 0.6 * speed01 : 0;
  drawPlayerCar(ctx, W, H, fit, opts.steer || 0, speed01, bounce, !!opts.braking);
}
