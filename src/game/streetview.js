import {ROAD_X, ROAD_Y, SPOTS} from './data.js';
import {hash, rr, circle, shade, drawPersonFront, ZONES, fitBuildingRect} from './draw.js';

const CAM_H = 27;            // camera height in world units
const CAM_BACK = 30;         // camera sits this far behind the car
const NEAR_F = 5.5;          // near clipping plane for perspective polygons
const MAX_F = 1280;          // far visibility distance

function focal(H){ return H * 0.62; }
function horizonY(H){ return H * 0.38; }
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

export function createCamera(player){
  const a = player.angle || 0, fx = Math.cos(a), fy = Math.sin(a);
  return {x: player.x - fx * CAM_BACK, y: player.y - fy * CAM_BACK, fx, fy, rx: -fy, ry: fx, angle: a};
}

export function project(cam, W, H, wx, wy, heightAbove = 0){
  const dx = wx - cam.x, dy = wy - cam.y;
  const f = dx * cam.fx + dy * cam.fy, r = dx * cam.rx + dy * cam.ry;
  if(f < 3) return null;
  const F = focal(H), sc = F / f;
  return {sx: W / 2 + r * sc, sy: horizonY(H) + (CAM_H - heightAbove) * sc, f, r, scale: sc};
}

// Clip a world-space polygon against camera near plane f >= NEAR_F and project to screen coords
function clipAndProjectPoly(cam, W, H, pts, heightAbove = 0){
  const camPts = pts.map(([wx, wy]) => {
    const dx = wx - cam.x, dy = wy - cam.y;
    return {f: dx * cam.fx + dy * cam.fy, r: dx * cam.rx + dy * cam.ry};
  });
  const out = [];
  for(let i = 0; i < camPts.length; i++){
    const a = camPts[i], b = camPts[(i + 1) % camPts.length];
    const aIn = a.f >= NEAR_F, bIn = b.f >= NEAR_F;
    if(aIn && bIn){
      out.push(b);
    } else if(aIn && !bIn){
      const t = (NEAR_F - a.f) / (b.f - a.f);
      out.push({f: NEAR_F, r: a.r + t * (b.r - a.r)});
    } else if(!aIn && bIn){
      const t = (NEAR_F - a.f) / (b.f - a.f);
      out.push({f: NEAR_F, r: a.r + t * (b.r - a.r)});
      out.push(b);
    }
  }
  if(out.length < 3) return null;
  const F = focal(H), hz = horizonY(H), dh = CAM_H - heightAbove;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  const scr = out.map(p => {
    const sc = F / p.f;
    const sx = W / 2 + p.r * sc;
    const sy = hz + dh * sc;
    if(sx < minX) minX = sx; if(sx > maxX) maxX = sx;
    if(sy < minY) minY = sy; if(sy > maxY) maxY = sy;
    return [sx, sy];
  });
  if(maxX < -120 || minX > W + 120 || maxY < hz - 80 || minY > H + 120) return null;
  return scr;
}

function drawPoly(ctx, scr, fill, stroke = null, lw = 1){
  if(!scr) return;
  ctx.beginPath();
  ctx.moveTo(scr[0][0], scr[0][1]);
  for(let i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]);
  ctx.closePath();
  if(fill){ ctx.fillStyle = fill; ctx.fill(); }
  if(stroke){ ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function fillWorldRect(ctx, cam, W, H, x0, y0, x1, y1, fill, heightAbove = 0){
  const scr = clipAndProjectPoly(cam, W, H, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], heightAbove);
  if(scr) drawPoly(ctx, scr, fill);
}

function pill(ctx, x, y, title, sub){
  ctx.save();
  ctx.font = '800 12px Inter,system-ui,sans-serif';
  const w = Math.max(ctx.measureText(title).width, sub ? ctx.measureText(sub).width : 0) + 22;
  const h = sub ? 32 : 23;
  ctx.fillStyle = 'rgba(255,255,255,.94)';
  rr(ctx, x - w / 2, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(11,61,46,.22)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#0b3d2e'; ctx.fillText(title, x, y + 15);
  if(sub){ ctx.font = '600 9.5px sans-serif'; ctx.fillStyle = '#475569'; ctx.fillText(sub, x, y + 27); }
  ctx.restore();
  return w;
}

// ---------- world lists (same city layout, spatial-bucketed for street props) ----------
const LANDMARKS = [
  {kind: 'parliament', x: 200, y: 1760, label: 'National Parliament', bn: 'জাতীয় সংসদ', w: 250},
  {kind: 'lalbagh', x: 200, y: 2760, label: 'Lalbagh Fort', bn: 'লালবাগ কেল্লা', w: 240},
  {kind: 'ahsan', x: 1150, y: 2760, label: 'Ahsan Manzil', bn: 'আহসান মঞ্জিল', w: 260},
  {kind: 'airport', x: 2650, y: 260, label: 'Airport ✈', bn: 'বিমানবন্দর', w: 270},
  {kind: 'ramna', x: 1650, y: 1250, label: 'Ramna Park', bn: 'রমনা পার্ক', w: 240},
  {kind: 'lake', x: 2150, y: 1250, label: 'Hatirjheel Lake', bn: 'হাতিরঝিল', w: 250},
  {kind: 'lake', x: 2150, y: 1750, label: 'Gulshan Lake', bn: 'গুলশান লেক', w: 240},
];
const PASTEL = ['#f4ccb0', '#c4dcf5', '#c5e8cf', '#f7e1a8', '#f2cadf', '#cfd9f7', '#f6d5b4', '#dbedba', '#f5cad0', '#d8e0eb'];
const AWNING_COLORS = ['#0f766e', '#d97706', '#dc2626', '#2563eb', '#16a34a'];
let CACHE = null;

function nearRoad(x, y, pad){
  for(const rx of ROAD_X) if(Math.abs(x - rx) < pad) return true;
  for(const ry of ROAD_Y) if(Math.abs(y - ry) < pad) return true;
  return false;
}
function inAnyZone(x, y, pad = 10){
  return Object.values(ZONES).some(z => x > z.x - pad && x < z.x + z.w + pad && y > z.y - pad && y < z.y + z.h + pad);
}
function buildLists(){
  if(CACHE) return CACHE;
  const buildings = [], trees = [], lamps = [];
  const tile = 168;
  for(let ix = 0; ix < 21; ix++) for(let iy = 0; iy < 21; iy++){
    const cx = ix * tile + tile / 2, cy = iy * tile + tile / 2;
    if(cy > 3080 || inAnyZone(cx, cy, 24) || nearRoad(cx, cy, 72)) continue;
    if(hash(ix, iy) < .07) continue;
    const rawW = 86 + hash(ix * 3, iy) * 54, rawH = 74 + hash(ix, iy * 4) * 58;
    const fit = fitBuildingRect(cx, cy, rawW, rawH);
    if(!fit) continue;
    const centerBoost = Math.max(0, 1 - Math.hypot(fit.cx - 1700, fit.cy - 1700) / 1100) * 48;
    buildings.push({
      x0: fit.x0, y0: fit.y0, x1: fit.x1, y1: fit.y1,
      x: fit.cx, y: fit.cy, bw: fit.bw, bh: fit.bh,
      h: 48 + hash(ix * 5, iy * 7) * 74 + centerBoost,
      color: PASTEL[Math.floor(hash(ix * 7, iy * 3) * PASTEL.length)],
      seed: hash(ix * 13, iy * 17),
      awning: AWNING_COLORS[Math.floor(hash(ix * 11, iy * 19) * AWNING_COLORS.length)],
    });
  }
  for(const rx of ROAD_X) for(let y = 70; y < 3350; y += 105){
    if(ROAD_Y.some(ry => Math.abs(y - ry) < 78)) continue;
    if(hash(rx, y) > .35) trees.push({x: rx - 68, y, seed: hash(rx, y * 2)});
    if(hash(rx * 2, y) > .42) trees.push({x: rx + 68, y: y + 42, seed: hash(rx * 3, y)});
  }
  for(const ry of ROAD_Y) for(let x = 70; x < 3350; x += 105){
    if(ROAD_X.some(rx => Math.abs(x - rx) < 78)) continue;
    if(hash(x, ry) > .35) trees.push({x, y: ry - 68, seed: hash(x * 2, ry)});
    if(hash(x, ry * 2) > .42) trees.push({x: x + 42, y: ry + 68, seed: hash(x, ry * 3)});
  }
  const nearSpotSign = (x, y) => SPOTS.some(s => Math.hypot(x - (s.x - 58), y - (s.y - 58)) < 36);
  for(const rx of ROAD_X) for(let y = 140; y < 3350; y += 215){
    if(ROAD_Y.some(ry => Math.abs(y - ry) < 82)) continue;
    if(!nearSpotSign(rx - 53, y)) lamps.push({x: rx - 53, y, dir: 1});
    if(!nearSpotSign(rx + 53, y + 100)) lamps.push({x: rx + 53, y: y + 100, dir: -1});
  }
  for(const ry of ROAD_Y) for(let x = 140; x < 3350; x += 215){
    if(ROAD_X.some(rx => Math.abs(x - rx) < 82)) continue;
    if(!nearSpotSign(x, ry - 53)) lamps.push({x, y: ry - 53, dir: 1});
    if(!nearSpotSign(x + 100, ry + 53)) lamps.push({x: x + 100, y: ry + 53, dir: -1});
  }
  const buckets = new Map(); const CELL = 400;
  const addB = (arr, type) => {
    for(const o of arr){
      const k = Math.floor(o.x / CELL) + ',' + Math.floor(o.y / CELL);
      if(!buckets.has(k)) buckets.set(k, {buildings: [], trees: [], lamps: []});
      buckets.get(k)[type].push(o);
    }
  };
  addB(buildings, 'buildings'); addB(trees, 'trees'); addB(lamps, 'lamps');
  CACHE = {buildings, trees, lamps, buckets, CELL};
  return CACHE;
}

function queryNear(cam, CACHE, maxF){
  const {buckets, CELL} = CACHE;
  const corners = [[0, -280], [0, 280], [maxF, -maxF * 1.4], [maxF, maxF * 1.4]].map(([f, r]) => ({
    x: cam.x + cam.fx * f + cam.rx * r,
    y: cam.y + cam.fy * f + cam.ry * r,
  }));
  let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
  for(const c of corners){ mnx = Math.min(mnx, c.x); mny = Math.min(mny, c.y); mxx = Math.max(mxx, c.x); mxy = Math.max(mxy, c.y); }
  const out = {buildings: [], trees: [], lamps: []};
  for(let ix = Math.floor(Math.max(0, mnx - 90) / CELL); ix <= Math.floor(Math.min(3400, mxx + 90) / CELL); ix++)
    for(let iy = Math.floor(Math.max(0, mny - 90) / CELL); iy <= Math.floor(Math.min(3400, mxy + 90) / CELL); iy++){
      const b = buckets.get(ix + ',' + iy); if(!b) continue;
      out.buildings.push(...b.buildings); out.trees.push(...b.trees); out.lamps.push(...b.lamps);
    }
  return out;
}

// ---------- sky & Dhaka skyline ----------
function drawSky(ctx, W, H, cam, time){
  const hz = horizonY(H);
  const g = ctx.createLinearGradient(0, 0, 0, hz + 12);
  g.addColorStop(0, '#72c2f5');
  g.addColorStop(.55, '#bce6fc');
  g.addColorStop(1, '#e8f5ea');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, hz + 2);

  // warm sun
  const sunX = W * .82, sunY = Math.max(44, H * .09);
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 84);
  sg.addColorStop(0, 'rgba(255,244,185,.98)');
  sg.addColorStop(.32, 'rgba(255,224,130,.55)');
  sg.addColorStop(1, 'rgba(255,224,130,0)');
  ctx.fillStyle = sg; circle(ctx, sunX, sunY, 84); ctx.fill();
  ctx.fillStyle = '#fff7cc'; circle(ctx, sunX, sunY, 20); ctx.fill();

  // soft drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,.86)';
  for(let i = 0; i < 6; i++){
    const cx = ((i * 347 + time * 6.5) % (W + 360)) - 180;
    const cy = 28 + (i % 3) * 26, s = .68 + (i % 3) * .24;
    circle(ctx, cx, cy, 17 * s); ctx.fill();
    circle(ctx, cx + 19 * s, cy + 3, 13 * s); ctx.fill();
    circle(ctx, cx - 19 * s, cy + 4, 12 * s); ctx.fill();
  }

  // clean parallax Dhaka skyline silhouettes (non-overlapping block steps!)
  const drawLayer = (offset, color, alpha, far) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const step = far ? 44 : 58;
    const total = Math.ceil(W / step) + 4;
    const baseIdx = Math.floor(offset / step);
    const shift = -(offset - baseIdx * step);
    for(let k = -2; k < total; k++){
      const idx = baseIdx + k;
      const x = shift + k * step;
      const bw = step + 2;
      const hh = (far ? 18 : 26) + hash(idx, far ? 3 : 9) * (far ? 32 : 48);
      ctx.fillRect(x, hz - hh, bw, hh + 2);
      // occasional spire, water tower or minaret dome
      const feat = hash(idx, far ? 11 : 17);
      if(feat > .84){
        ctx.fillRect(x + bw * .48 - 1.5, hz - hh - 10, 3, 10);
      } else if(!far && feat < .14){
        circle(ctx, x + bw * .5, hz - hh, 8); ctx.fill();
      }
    }
    ctx.restore();
  };
  const ang = ((cam.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const span = Math.max(W, 1400);
  drawLayer(ang * span / (Math.PI * 2) * .45, '#b6cedc', .55, true);
  drawLayer(ang * span / (Math.PI * 2), '#9db7c9', .75, false);

  // subtle horizon mist band
  const mist = ctx.createLinearGradient(0, hz - 18, 0, hz + 6);
  mist.addColorStop(0, 'rgba(232,245,234,0)');
  mist.addColorStop(1, 'rgba(222,240,218,.78)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, hz - 18, W, 24);
}

// ---------- crisp clipped vector ground, zones & roads ----------
function drawGroundAndRoads(ctx, W, H, cam, time){
  const hz = horizonY(H);
  // Base grass gradient (zero pixelation)
  const gg = ctx.createLinearGradient(0, hz, 0, H);
  gg.addColorStop(0, '#d7ebd0');
  gg.addColorStop(.2, '#cbe2ba');
  gg.addColorStop(1, '#bdd8a8');
  ctx.fillStyle = gg;
  ctx.fillRect(0, hz, W, H - hz);

  // Subtle city-block lawn patches in the visible neighborhood
  const bx0 = Math.max(0, Math.floor((cam.x - MAX_F) / 500));
  const bx1 = Math.min(6, Math.ceil((cam.x + MAX_F) / 500));
  const by0 = Math.max(0, Math.floor((cam.y - MAX_F) / 500));
  const by1 = Math.min(6, Math.ceil((cam.y + MAX_F) / 500));
  for(let ix = bx0; ix <= bx1; ix++){
    const xA = ix === 0 ? 0 : ROAD_X[ix - 1] + 58;
    const xB = ix === 6 ? 3400 : ROAD_X[ix] - 58;
    for(let iy = by0; iy <= by1; iy++){
      const yA = iy === 0 ? 0 : ROAD_Y[iy - 1] + 58;
      const yB = iy === 6 ? 3120 : ROAD_Y[iy] - 58;
      if(yA >= 3120 || xB <= xA || yB <= yA) continue;
      if((ix + iy) % 2 === 0){
        fillWorldRect(ctx, cam, W, H, xA, yA, xB, yB, '#d2e7c3');
      }
    }
  }

  // Buriganga River (south, y > 3120)
  if(cam.y + MAX_F > 3080){
    fillWorldRect(ctx, cam, W, H, -400, 3120, 3800, 3800, '#6ec6e6');
    fillWorldRect(ctx, cam, W, H, -400, 3110, 3800, 3126, '#c7b899'); // riverbank
    // animated water shimmer bands
    for(let i = 0; i < 4; i++){
      const ry = 3165 + i * 55;
      const shift = Math.sin(time * .9 + i * 1.4) * 60;
      for(let rx = 200; rx < 3200; rx += 320){
        fillWorldRect(ctx, cam, W, H, rx + shift, ry, rx + shift + 110, ry + 5, 'rgba(255,255,255,.32)');
      }
    }
  }

  // Special Landmark Zones (ground polygons)
  const z = ZONES;
  fillWorldRect(ctx, cam, W, H, z.ramna.x, z.ramna.y, z.ramna.x + z.ramna.w, z.ramna.y + z.ramna.h, '#88c973');
  fillWorldRect(ctx, cam, W, H, z.ramna.x + 25, z.ramna.y + 135, z.ramna.x + z.ramna.w - 25, z.ramna.y + 170, '#e5f2d6');
  fillWorldRect(ctx, cam, W, H, z.lake.x, z.lake.y, z.lake.x + z.lake.w, z.lake.y + z.lake.h, '#64c5e8');
  fillWorldRect(ctx, cam, W, H, z.gulshanLake.x, z.gulshanLake.y, z.gulshanLake.x + z.gulshanLake.w, z.gulshanLake.y + z.gulshanLake.h, '#64c5e8');
  fillWorldRect(ctx, cam, W, H, z.parliament.x, z.parliament.y, z.parliament.x + z.parliament.w, z.parliament.y + z.parliament.h, '#a9dba7');
  fillWorldRect(ctx, cam, W, H, z.parliament.x + 95, z.parliament.y + 70, z.parliament.x + 235, z.parliament.y + 260, '#72cef5');
  fillWorldRect(ctx, cam, W, H, z.lalbagh.x, z.lalbagh.y, z.lalbagh.x + z.lalbagh.w, z.lalbagh.y + z.lalbagh.h, '#e6d3ad');
  fillWorldRect(ctx, cam, W, H, z.ahsan.x, z.ahsan.y, z.ahsan.x + z.ahsan.w, z.ahsan.y + z.ahsan.h, '#f4d592');
  fillWorldRect(ctx, cam, W, H, z.airport.x, z.airport.y, z.airport.x + z.airport.w, z.airport.y + z.airport.h, '#cad6be');
  fillWorldRect(ctx, cam, W, H, z.airport.x + 18, z.airport.y + 105, z.airport.x + z.airport.w - 18, z.airport.y + 185, '#8692a2');
  for(let ax = z.airport.x + 36; ax < z.airport.x + z.airport.w - 40; ax += 42){
    fillWorldRect(ctx, cam, W, H, ax, z.airport.y + 142, ax + 22, z.airport.y + 148, '#eef3f8');
  }

  // Visible road bounds
  const seg = 140;
  const minX = Math.max(0, Math.floor((cam.x - MAX_F) / seg) * seg);
  const maxX = Math.min(3400, Math.ceil((cam.x + MAX_F) / seg) * seg);
  const minY = Math.max(0, Math.floor((cam.y - MAX_F) / seg) * seg);
  const maxY = Math.min(3400, Math.ceil((cam.y + MAX_F) / seg) * seg);

  const visRX = ROAD_X.filter(rx => rx > cam.x - MAX_F && rx < cam.x + MAX_F);
  const visRY = ROAD_Y.filter(ry => ry > cam.y - MAX_F && ry < cam.y + MAX_F);

  const drawRoadBand = (vertical, line, half, color) => {
    const a0 = vertical ? minY : minX, a1 = vertical ? maxY : maxX;
    for(let a = a0; a < a1; a += seg){
      const aNext = Math.min(a + seg, a1);
      if(vertical) fillWorldRect(ctx, cam, W, H, line - half, a, line + half, aNext, color);
      else fillWorldRect(ctx, cam, W, H, a, line - half, aNext, line + half, color);
    }
  };

  // Layer 1: Sidewalks & Curb edges
  for(const rx of visRX) drawRoadBand(true, rx, 58, '#cfd8e3');
  for(const ry of visRY) drawRoadBand(false, ry, 58, '#cfd8e3');
  for(const rx of visRX) drawRoadBand(true, rx, 48.5, '#9aa6b5');
  for(const ry of visRY) drawRoadBand(false, ry, 48.5, '#9aa6b5');

  // Layer 2: Asphalt (all roads drawn over sidewalks so intersections merge cleanly)
  for(const rx of visRX) drawRoadBand(true, rx, 46, '#434d5b');
  for(const ry of visRY) drawRoadBand(false, ry, 46, '#434d5b');

  // Layer 3: Subtle road edge lines
  for(const rx of visRX){
    drawRoadBand(true, rx - 43.2, 0.7, 'rgba(255,255,255,.22)');
    drawRoadBand(true, rx + 43.2, 0.7, 'rgba(255,255,255,.22)');
  }
  for(const ry of visRY){
    drawRoadBand(false, ry - 43.2, 0.7, 'rgba(255,255,255,.22)');
    drawRoadBand(false, ry + 43.2, 0.7, 'rgba(255,255,255,.22)');
  }

  // Layer 4: Zebra Crosswalks at visible intersections
  for(const rx of visRX) for(const ry of visRY){
    if(Math.hypot(rx - cam.x, ry - cam.y) > MAX_F * 0.78) continue;
    for(let s = -34; s <= 34; s += 13){
      fillWorldRect(ctx, cam, W, H, rx + s - 3.5, ry - 60, rx + s + 3.5, ry - 47, 'rgba(241,245,249,.82)');
      fillWorldRect(ctx, cam, W, H, rx + s - 3.5, ry + 47, rx + s + 3.5, ry + 60, 'rgba(241,245,249,.82)');
      fillWorldRect(ctx, cam, W, H, rx - 60, ry + s - 3.5, rx - 47, ry + s + 3.5, 'rgba(241,245,249,.82)');
      fillWorldRect(ctx, cam, W, H, rx + 47, ry + s - 3.5, rx + 60, ry + s + 3.5, 'rgba(241,245,249,.82)');
    }
  }

  // Layer 5: Lane Dashes & Main Avenue Yellow Center Lines (skip inside intersections)
  const inCrossX = x => ROAD_X.some(rx => Math.abs(x - rx) < 64);
  const inCrossY = y => ROAD_Y.some(ry => Math.abs(y - ry) < 64);
  for(const rx of visRX){
    const d0 = Math.floor(minY / 56) * 56;
    for(let a = d0; a < maxY; a += 56){
      if(inCrossY(a) || inCrossY(a + 26)) continue;
      fillWorldRect(ctx, cam, W, H, rx - 23 - 1.2, a, rx - 23 + 1.2, a + 26, 'rgba(241,245,249,.88)');
      fillWorldRect(ctx, cam, W, H, rx + 23 - 1.2, a, rx + 23 + 1.2, a + 26, 'rgba(241,245,249,.88)');
    }
    if(rx === 1400 || rx === 2400){
      for(let a = minY; a < maxY; a += seg){
        const aNext = Math.min(a + seg, maxY);
        if(ROAD_Y.some(ry => ry > a - 46 && ry < aNext + 46)){
          // subdivide around intersection
          for(let s = a; s < aNext; s += 28){
            if(inCrossY(s + 14)) continue;
            fillWorldRect(ctx, cam, W, H, rx - 2.3, s, rx - 0.7, Math.min(s + 28, aNext), 'rgba(244,198,61,.9)');
            fillWorldRect(ctx, cam, W, H, rx + 0.7, s, rx + 2.3, Math.min(s + 28, aNext), 'rgba(244,198,61,.9)');
          }
        } else {
          fillWorldRect(ctx, cam, W, H, rx - 2.3, a, rx - 0.7, aNext, 'rgba(244,198,61,.9)');
          fillWorldRect(ctx, cam, W, H, rx + 0.7, a, rx + 2.3, aNext, 'rgba(244,198,61,.9)');
        }
      }
    }
  }
  for(const ry of visRY){
    const d0 = Math.floor(minX / 56) * 56;
    for(let a = d0; a < maxX; a += 56){
      if(inCrossX(a) || inCrossX(a + 26)) continue;
      fillWorldRect(ctx, cam, W, H, a, ry - 23 - 1.2, a + 26, ry - 23 + 1.2, 'rgba(241,245,249,.88)');
      fillWorldRect(ctx, cam, W, H, a, ry + 23 - 1.2, a + 26, ry + 23 + 1.2, 'rgba(241,245,249,.88)');
    }
    if(ry === 1500 || ry === 2500){
      for(let a = minX; a < maxX; a += seg){
        const aNext = Math.min(a + seg, maxX);
        if(ROAD_X.some(rx => rx > a - 46 && rx < aNext + 46)){
          for(let s = a; s < aNext; s += 28){
            if(inCrossX(s + 14)) continue;
            fillWorldRect(ctx, cam, W, H, s, ry - 2.3, Math.min(s + 28, aNext), ry - 0.7, 'rgba(244,198,61,.9)');
            fillWorldRect(ctx, cam, W, H, s, ry + 0.7, Math.min(s + 28, aNext), ry + 2.3, 'rgba(244,198,61,.9)');
          }
        } else {
          fillWorldRect(ctx, cam, W, H, a, ry - 2.3, aNext, ry - 0.7, 'rgba(244,198,61,.9)');
          fillWorldRect(ctx, cam, W, H, a, ry + 0.7, aNext, ry + 2.3, 'rgba(244,198,61,.9)');
        }
      }
    }
  }
}

// ---------- True 3D perspective buildings ----------
function projPt(cam, W, H, wx, wy, z){
  const dx = wx - cam.x, dy = wy - cam.y;
  const f = dx * cam.fx + dy * cam.fy, r = dx * cam.rx + dy * cam.ry;
  const sc = focal(H) / Math.max(NEAR_F, f);
  return [W / 2 + r * sc, horizonY(H) + (CAM_H - z) * sc, f];
}

function drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, u0, u1, z0, z1, fill, stroke = null){
  const x0 = ax + u0 * (bx - ax), y0 = ay + u0 * (by - ay);
  const x1 = ax + u1 * (bx - ax), y1 = ay + u1 * (by - ay);
  const p0 = projPt(cam, W, H, x0, y0, z0);
  const p1 = projPt(cam, W, H, x1, y1, z0);
  const p2 = projPt(cam, W, H, x1, y1, z1);
  const p3 = projPt(cam, W, H, x0, y0, z1);
  drawPoly(ctx, [[p0[0], p0[1]], [p1[0], p1[1]], [p2[0], p2[1]], [p3[0], p3[1]]], fill, stroke, 1);
}

function drawBuilding3D(ctx, cam, b, W, H){
  // subtle ground footprint shadow
  fillWorldRect(ctx, cam, W, H, b.x0 - 4, b.y0 - 4, b.x1 + 4, b.y1 + 4, 'rgba(15,23,42,.13)');

  const faces = [];
  if(cam.y > b.y1) faces.push({ax: b.x0, ay: b.y1, bx: b.x1, by: b.y1, lit: true});
  if(cam.y < b.y0) faces.push({ax: b.x1, ay: b.y0, bx: b.x0, by: b.y0, lit: true});
  if(cam.x > b.x1) faces.push({ax: b.x1, ay: b.y1, bx: b.x1, by: b.y0, lit: false});
  if(cam.x < b.x0) faces.push({ax: b.x0, ay: b.y0, bx: b.x0, by: b.y1, lit: false});
  if(!faces.length) return;

  const sd = Math.floor(b.seed * 9973);
  let bestMidF = 1e9;

  for(const face of faces){
    const {ax, ay, bx, by, lit} = face;
    const fA = (ax - cam.x) * cam.fx + (ay - cam.y) * cam.fy;
    const fB = (bx - cam.x) * cam.fx + (by - cam.y) * cam.fy;
    if(fA < NEAR_F && fB < NEAR_F) continue;
    let u0 = 0, u1 = 1;
    if(fA < NEAR_F) u0 = (NEAR_F - fA) / (fB - fA);
    else if(fB < NEAR_F) u1 = (NEAR_F - fA) / (fB - fA);
    if(u1 <= u0 + 0.001) continue;

    const p0x = ax + u0 * (bx - ax), p0y = ay + u0 * (by - ay);
    const p1x = ax + u1 * (bx - ax), p1y = ay + u1 * (by - ay);
    const b0 = projPt(cam, W, H, p0x, p0y, 0);
    const b1 = projPt(cam, W, H, p1x, p1y, 0);
    const t1 = projPt(cam, W, H, p1x, p1y, b.h);
    const t0 = projPt(cam, W, H, p0x, p0y, b.h);
    const minSx = Math.min(b0[0], b1[0], t0[0], t1[0]);
    const maxSx = Math.max(b0[0], b1[0], t0[0], t1[0]);
    if(maxSx < -40 || minSx > W + 40) continue;

    const midF = (b0[2] + b1[2]) * 0.5;
    if(midF < bestMidF) bestMidF = midF;

    const wallCol = shade(b.color, lit ? 8 : -18);
    drawPoly(ctx, [[b0[0], b0[1]], [b1[0], b1[1]], [t1[0], t1[1]], [t0[0], t0[1]]], wallCol, 'rgba(51,65,85,.22)', 1);
    // parapet cornice trim
    drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, u0, u1, b.h - 3.2, b.h, shade(b.color, lit ? -18 : -32));

    const wallLen = Math.hypot(bx - ax, by - ay);
    const wallPx = Math.abs(b1[0] - b0[0]);
    if(wallPx > 22 && midF < 920){
      const hasShop = wallLen > 54 && b.h > 44 && b.seed > .32;
      const facadeBot = hasShop ? 17 : 5;
      const facadeTop = b.h - 6;
      const availH = facadeTop - facadeBot;
      if(availH > 12){
        const cols = clamp(Math.round(wallLen / 22), 2, 6);
        const rows = clamp(Math.round(availH / 20), 1, 7);
        const spanU = 0.84 / cols;
        const rowH = availH / rows;
        for(let cI = 0; cI < cols; cI++){
          const wu0 = 0.08 + cI * spanU + spanU * .18;
          const wu1 = 0.08 + (cI + 1) * spanU - spanU * .18;
          const cu0 = Math.max(wu0, u0), cu1 = Math.min(wu1, u1);
          if(cu1 <= cu0 + 0.002) continue;
          for(let rI = 0; rI < rows; rI++){
            if(((cI * 7 + rI * 13 + sd) % 11) === 4) continue;
            const zb = facadeBot + rI * rowH + rowH * .2;
            const zt = facadeBot + (rI + 1) * rowH - rowH * .2;
            const winLit = ((cI * 5 + rI * 11 + sd) % 13) === 2;
            drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, cu0, cu1, zb, zt, winLit ? '#fde68a' : (lit ? '#234a5e' : '#1b3948'));
          }
        }
      }
      if(hasShop){
        const su0 = Math.max(0.08, u0), su1 = Math.min(0.92, u1);
        if(su1 > su0 + 0.005){
          drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, su0, su1, 0, 12, '#1e293b');
        }
        const stripes = clamp(Math.round(wallLen / 10), 4, 12);
        const awStep = 0.90 / stripes;
        for(let i = 0; i < stripes; i++){
          const au0 = Math.max(0.05 + i * awStep, u0);
          const au1 = Math.min(0.05 + (i + 1) * awStep, u1);
          if(au1 > au0 + 0.002){
            drawWallQuad(ctx, cam, W, H, ax, ay, bx, by, au0, au1, 11.5, 15.5, i % 2 === 0 ? b.awning : 'rgba(255,255,255,.84)');
          }
        }
      }
    }

    // atmospheric distance fog over wall
    const fog = clamp((midF - 680) / (MAX_F - 680), 0, 0.48);
    if(fog > 0.02){
      drawPoly(ctx, [[b0[0], b0[1]], [b1[0], b1[1]], [t1[0], t1[1]], [t0[0], t0[1]]], `rgba(218,238,232,${fog.toFixed(2)})`);
    }
  }

  // neat rooftop water tank / stair-room
  if(bestMidF < 780 && b.seed > 0.44){
    const rpr = project(cam, W, H, b.x, b.y, b.h);
    if(rpr && rpr.f > 35){
      const sc = rpr.scale;
      const rw = clamp(b.bw * sc * .24, 5, 42), rh = clamp(rw * .65, 4, 26);
      ctx.fillStyle = shade(b.color, -14);
      ctx.fillRect(rpr.sx - rw * .8, rpr.sy - rh, rw, rh);
      if(b.seed > 0.62){
        const tw = clamp(rw * .48, 4, 20), th = tw * 1.15;
        ctx.fillStyle = '#475569';
        ctx.fillRect(rpr.sx + rw * .35, rpr.sy - 3, 1.5, 3);
        ctx.fillRect(rpr.sx + rw * .35 + tw - 1.5, rpr.sy - 3, 1.5, 3);
        ctx.fillStyle = b.seed > .78 ? '#0f766e' : '#1d4ed8';
        rr(ctx, rpr.sx + rw * .35, rpr.sy - th - 2, tw, th, 2); ctx.fill();
      }
    }
  }
}

function drawTree(ctx, t, pr){
  const rad = Math.min(14 * pr.scale, 95);
  if(rad < 2.2) return;
  const gy = pr.sy;
  // ground shadow
  ctx.fillStyle = 'rgba(15,23,42,.15)';
  ctx.beginPath();
  ctx.ellipse(pr.sx, gy + 2, rad * .85, Math.max(2, rad * .18), 0, 0, Math.PI * 2);
  ctx.fill();

  // tapered trunk
  const tw = Math.max(2, rad * .24);
  ctx.fillStyle = '#704226';
  ctx.beginPath();
  ctx.moveTo(pr.sx - tw * .7, gy);
  ctx.lineTo(pr.sx - tw * .4, gy - rad * 1.2);
  ctx.lineTo(pr.sx + tw * .4, gy - rad * 1.2);
  ctx.lineTo(pr.sx + tw * .7, gy);
  ctx.closePath();
  ctx.fill();

  // foliage clusters (occasional Krishnochura flame tree!)
  const krishno = t.seed > .91;
  const greens = ['#2f9e44', '#37b24d', '#2b8a3e', '#40c057'];
  const mainCol = krishno ? '#ea580c' : greens[Math.floor(t.seed * 4) % 4];
  const subCol = krishno ? '#dc2626' : greens[Math.floor(t.seed * 7) % 4];
  ctx.fillStyle = shade(mainCol, -14);
  circle(ctx, pr.sx - rad * .5, gy - rad * 1.15, rad * .62); ctx.fill();
  circle(ctx, pr.sx + rad * .5, gy - rad * 1.2, rad * .58); ctx.fill();
  ctx.fillStyle = mainCol;
  circle(ctx, pr.sx, gy - rad * 1.55, rad * .95); ctx.fill();
  ctx.fillStyle = subCol;
  circle(ctx, pr.sx + rad * .22, gy - rad * 1.45, rad * .62); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  circle(ctx, pr.sx - rad * .28, gy - rad * 1.82, rad * .32); ctx.fill();
}

function drawLamp(ctx, l, pr){
  const h = Math.min(54 * pr.scale, 260);
  if(h < 6) return;
  const gy = pr.sy, dir = l.dir || 1;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = Math.max(1.5, 2.2 * pr.scale * .38 + 1);
  ctx.beginPath();
  ctx.moveTo(pr.sx, gy);
  ctx.lineTo(pr.sx, gy - h);
  ctx.lineTo(pr.sx + dir * h * .18, gy - h + h * .03);
  ctx.stroke();
  const lx = pr.sx + dir * h * .19, ly = gy - h + h * .03;
  ctx.fillStyle = '#fef9c3';
  circle(ctx, lx, ly, Math.max(1.6, h * .032)); ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(lx, ly, Math.max(2, h * .045), 0, Math.PI * 2);
  ctx.stroke();
}

function drawSign(ctx, s, pr){
  const wPx = Math.min(116 * pr.scale, 165);
  if(wPx < 30 || pr.f < 185) return;
  const gy = pr.sy, poleH = Math.min(44 * pr.scale, 185), bw = wPx, bh = Math.max(14, bw * .32);
  // keep sign boards from sitting right behind the top center mission banner
  const boardY = gy - poleH - bh;
  ctx.fillStyle = '#334155';
  ctx.fillRect(pr.sx - 2, gy - poleH, 4, poleH);
  ctx.fillStyle = '#065f46';
  rr(ctx, pr.sx - bw / 2, boardY, bw, bh, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if(bw > 64){
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${Math.max(8, Math.min(11.5, bh * .38))}px Inter,sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(s.name, pr.sx, boardY + bh * .48);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = `600 ${Math.max(7, Math.min(9.5, bh * .28))}px sans-serif`;
    ctx.fillText(s.bn, pr.sx, boardY + bh * .82);
  }
}

function drawLandmark(ctx, lm, pr, time){
  const gy = pr.sy; let w = Math.min(lm.w * pr.scale, 820);
  if(w < 24) return;
  const h = w * .42;
  ctx.fillStyle = 'rgba(15,23,42,.15)';
  ctx.beginPath(); ctx.ellipse(pr.sx, gy + 3, w * .52, w * .06, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(pr.sx, gy);
  if(lm.kind === 'parliament'){
    ctx.fillStyle = '#a9bfd8'; ctx.beginPath(); ctx.moveTo(-w * .5, 0); ctx.lineTo(-w * .34, -h * .75); ctx.lineTo(-w * .12, -h); ctx.lineTo(w * .12, -h); ctx.lineTo(w * .34, -h * .75); ctx.lineTo(w * .5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dbe6f2'; ctx.beginPath(); ctx.moveTo(-w * .16, 0); ctx.lineTo(-w * .1, -h * 1.22); ctx.lineTo(w * .1, -h * 1.22); ctx.lineTo(w * .16, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5b7a9e'; ctx.lineWidth = Math.max(1.5, w * .012); circle(ctx, 0, -h * .78, w * .085); ctx.stroke();
    ctx.fillStyle = '#7dd3fc'; ctx.fillRect(-w * .42, -h * .08, w * .84, h * .08);
  } else if(lm.kind === 'lalbagh'){
    ctx.fillStyle = '#c98a4b'; rr(ctx, -w * .5, -h * .55, w, h * .55, 4); ctx.fill();
    ctx.fillStyle = '#a86a33';
    for(const tx of [-w * .46, -w * .06, w * .36]){
      rr(ctx, tx, -h * .92, w * .13, h * .92, 5); ctx.fill();
      circle(ctx, tx + w * .065, -h * .92, w * .065); ctx.fill();
    }
    ctx.fillStyle = '#e5c48f'; circle(ctx, w * .06, -h * .7, w * .11); ctx.fill(); ctx.fillRect(w * .045, -h * .72, 3, -h * .2);
  } else if(lm.kind === 'ahsan'){
    ctx.fillStyle = '#f7b1cd'; rr(ctx, -w * .5, -h * .62, w, h * .62, 6); ctx.fill();
    ctx.fillStyle = '#ec7fb0'; ctx.beginPath(); ctx.moveTo(-w * .54, -h * .6); ctx.lineTo(0, -h * 1.22); ctx.lineTo(w * .54, -h * .6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fde2ef'; circle(ctx, 0, -h * 1.2, w * .09); ctx.fill(); ctx.fillRect(-1.5, -h * 1.42, 3, h * .16);
    ctx.fillStyle = '#fff'; for(let i = -2; i < 3; i++){ rr(ctx, i * w * .17 - w * .035, -h * .42, w * .07, h * .3, 5); ctx.fill(); }
  } else if(lm.kind === 'airport'){
    ctx.fillStyle = '#dbe4ee'; rr(ctx, -w * .5, -h * .4, w * .72, h * .4, 5); ctx.fill();
    ctx.fillStyle = '#155e75'; for(let i = 0; i < 6; i++) ctx.fillRect(-w * .46 + i * w * .11, -h * .3, w * .07, h * .14);
    ctx.fillStyle = '#94a3b8'; rr(ctx, w * .3, -h * 1.05, w * .09, h * 1.05, 4); ctx.fill();
    ctx.fillStyle = '#0f3b4c'; rr(ctx, w * .27, -h * 1.12, w * .15, h * .14, 4); ctx.fill();
    ctx.save(); ctx.translate(-w * .15, -h * .62); ctx.rotate(-.06); ctx.fillStyle = '#f8fafc'; rr(ctx, -w * .2, -h * .045, w * .4, h * .09, h * .045); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.moveTo(-w * .18, -h * .04); ctx.lineTo(-w * .24, -h * .24); ctx.lineTo(-w * .12, -h * .24); ctx.lineTo(-w * .08, -h * .04); ctx.closePath(); ctx.fill(); ctx.restore();
  } else if(lm.kind === 'ramna'){
    ctx.fillStyle = '#2b8a3e';
    for(const [tx, tr] of [[-.34, 1], [0, 1.25], [.34, .95]]){ circle(ctx, tx * w, -h * .62 * tr, w * .16 * tr); ctx.fill(); }
    ctx.fillStyle = '#7c4a2d'; ctx.fillRect(-4, -h * .5, 8, h * .5);
    ctx.fillStyle = '#065f46'; rr(ctx, -w * .2, -h * .28, w * .4, h * .16, 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.max(8, w * .05)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('রমনা পার্ক', 0, -h * .17);
  } else {
    ctx.fillStyle = '#67c7e8'; ctx.beginPath(); ctx.ellipse(0, -1, w * .5, h * .16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-w * .52, -h * .34, w * 1.04, h * .1);
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = Math.max(1, w * .008);
    for(let i = -5; i < 6; i++){ ctx.beginPath(); ctx.moveTo(i * w * .085, -h * .34); ctx.lineTo(i * w * .085, -h * .5); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for(let i = 0; i < 4; i++) ctx.fillRect(-w * .3 + ((i * 67 + Math.floor(time * 20)) % (w * .55)), -h * .07, w * .06, 2);
  }
  ctx.restore();
  if(w > 95){
    const labelY = Math.max(136, gy - h * (lm.kind === 'airport' ? 1.35 : lm.kind === 'parliament' ? 1.45 : 1.3) - 34);
    pill(ctx, pr.sx, labelY, lm.label, lm.bn);
  }
}

function bodyGrad(ctx, color, x, y, w, h){
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(color, 24));
  g.addColorStop(.55, color);
  g.addColorStop(1, shade(color, -24));
  return g;
}

export function drawVehicleBillboard(ctx, tr, sx, gy, wPx, front){
  const kind = tr.kind, color = tr.color || '#f7b731';
  const hgt = kind === 'bus' ? wPx * 1.02 : kind === 'micro' ? wPx * .8 : kind === 'cng' ? wPx * .78 : kind === 'rickshaw' ? wPx * .95 : wPx * .56;
  if(wPx < 4) return;
  ctx.fillStyle = 'rgba(15,23,42,.22)';
  ctx.beginPath(); ctx.ellipse(sx, gy + 2, wPx * .54, Math.max(2, wPx * .08), 0, 0, Math.PI * 2); ctx.fill();
  const x = sx - wPx / 2, y = gy - hgt;
  ctx.fillStyle = '#111827';
  rr(ctx, x - wPx * .015, gy - hgt * .16, wPx * .17, hgt * .17, 3); ctx.fill();
  rr(ctx, x + wPx * .85, gy - hgt * .16, wPx * .17, hgt * .17, 3); ctx.fill();
  if(kind === 'bus'){
    ctx.fillStyle = front ? '#f1f5f9' : bodyGrad(ctx, color, x, y, wPx, hgt);
    rr(ctx, x, y, wPx, hgt, wPx * .05); ctx.fill();
    if(front){
      ctx.fillStyle = '#0f3b4c'; rr(ctx, x + wPx * .08, y + hgt * .14, wPx * .84, hgt * .34, 5); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, x + wPx * .25, y + hgt * .03, wPx * .5, hgt * .09, 3); ctx.fill();
      ctx.fillStyle = '#0b3d2e'; ctx.font = `800 ${Math.max(5, wPx * .09)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('ঢাকা সিটি বাস', sx, y + hgt * .095);
    } else {
      ctx.fillStyle = '#0f3b4c';
      for(let i = 0; i < 4; i++){ rr(ctx, x + wPx * .09 + i * wPx * .22, y + hgt * .16, wPx * .16, hgt * .2, 3); ctx.fill(); }
    }
    ctx.fillStyle = '#166534'; ctx.fillRect(x, y + hgt * .62, wPx, hgt * .1);
    ctx.fillStyle = front ? '#fef9c3' : '#ef4444';
    rr(ctx, x + wPx * .05, y + hgt * .78, wPx * .16, hgt * .1, 3); ctx.fill();
    rr(ctx, x + wPx * .79, y + hgt * .78, wPx * .16, hgt * .1, 3); ctx.fill();
    ctx.fillStyle = '#f8fafc'; rr(ctx, sx - wPx * .14, y + hgt * .8, wPx * .28, hgt * .1, 2); ctx.fill();
    return;
  }
  if(kind === 'rickshaw'){
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(sx, gy - hgt * .48, wPx * .48, Math.PI, 0); ctx.lineTo(x + wPx, gy); ctx.lineTo(x, gy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#facc15';
    for(let i = 0; i < 5; i++){
      const tx = x + wPx * .12 + i * wPx * .19;
      ctx.beginPath(); ctx.moveTo(tx, gy - hgt * .9); ctx.lineTo(tx + wPx * .07, gy - hgt * .55); ctx.lineTo(tx + wPx * .14, gy - hgt * .9); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(15,23,42,.28)'; rr(ctx, x + wPx * .14, gy - hgt * .52, wPx * .72, hgt * .3, 6); ctx.fill();
    ctx.fillStyle = '#f97316'; rr(ctx, sx - wPx * .09, gy - hgt * .46, wPx * .18, hgt * .3, 4); ctx.fill();
    ctx.fillStyle = '#a66a42'; circle(ctx, sx, gy - hgt * .53, wPx * .085); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(sx, gy - hgt * .56, wPx * .08, Math.PI, 0); ctx.fill();
    if(front){ ctx.fillStyle = '#fff'; for(let i = 0; i < 3; i++){ circle(ctx, x + wPx * (.25 + i * .25), gy - hgt * .34, wPx * .045); ctx.fill(); } }
    return;
  }
  if(kind === 'cng'){
    ctx.fillStyle = bodyGrad(ctx, color, x, y + hgt * .3, wPx, hgt * .7); rr(ctx, x, y + hgt * .3, wPx, hgt * .7, wPx * .08); ctx.fill();
    ctx.fillStyle = front ? '#14532d' : '#0f766e'; ctx.beginPath(); ctx.arc(sx, y + hgt * .42, wPx * .46, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fef9c3'; rr(ctx, x + wPx * .06, y + hgt * .34, wPx * .88, hgt * .08, 4); ctx.fill();
    if(front){
      ctx.fillStyle = '#123845'; rr(ctx, x + wPx * .1, y + hgt * .4, wPx * .8, hgt * .24, 5); ctx.fill();
      ctx.fillStyle = '#2f9df4'; rr(ctx, sx + wPx * .06, y + hgt * .44, wPx * .2, hgt * .26, 4); ctx.fill();
      ctx.fillStyle = '#b9784f'; circle(ctx, sx + wPx * .16, y + hgt * .4, wPx * .07); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(10,25,35,.85)'; rr(ctx, x + wPx * .1, y + hgt * .42, wPx * .8, hgt * .3, 5); ctx.fill();
      ctx.fillStyle = '#8d5a33'; circle(ctx, sx - wPx * .16, y + hgt * .52, wPx * .07); ctx.fill();
      ctx.fillStyle = '#c98a5a'; circle(ctx, sx + wPx * .14, y + hgt * .52, wPx * .07); ctx.fill();
    }
    ctx.fillStyle = front ? '#fef9c3' : '#ef4444';
    rr(ctx, x + wPx * .04, y + hgt * .8, wPx * .15, hgt * .09, 3); ctx.fill();
    rr(ctx, x + wPx * .81, y + hgt * .8, wPx * .15, hgt * .09, 3); ctx.fill();
    return;
  }
  const micro = kind === 'micro';
  ctx.fillStyle = bodyGrad(ctx, color, x, gy - hgt * .62, wPx, hgt * .62);
  rr(ctx, x, gy - hgt * .62, wPx, hgt * .62, wPx * (micro ? .05 : .09)); ctx.fill();
  ctx.fillStyle = shade(color, -8);
  rr(ctx, x + wPx * (micro ? .06 : .17), y, wPx * (micro ? .88 : .66), hgt * (micro ? .52 : .42), wPx * .07); ctx.fill();
  ctx.fillStyle = '#123845';
  rr(ctx, x + wPx * (micro ? .12 : .22), y + hgt * .07, wPx * (micro ? .76 : .56), hgt * (micro ? .34 : .26), 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.32)';
  ctx.fillRect(x + wPx * (micro ? .16 : .26), y + hgt * .1, wPx * .08, hgt * .2);
  if(tr.decal === 'stripe' && !front){ ctx.fillStyle = '#111827'; ctx.fillRect(x, gy - hgt * .3, wPx, hgt * .08); }
  if(tr.kind === 'taxi' && !front){
    ctx.fillStyle = '#111827'; rr(ctx, sx - wPx * .13, y - hgt * .13, wPx * .26, hgt * .15, 3); ctx.fill();
    ctx.fillStyle = '#f7b731'; ctx.font = `800 ${Math.max(5, wPx * .11)}px sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('TAXI', sx, y - hgt * .015);
  }
  if(micro && front){ ctx.fillStyle = '#0f3b4c'; rr(ctx, x + wPx * .1, y + hgt * .06, wPx * .8, hgt * .3, 4); ctx.fill(); }
  ctx.fillStyle = front ? '#fef9c3' : '#ef4444';
  rr(ctx, x + wPx * .04, gy - hgt * .22, wPx * .17, hgt * .1, 3); ctx.fill();
  rr(ctx, x + wPx * .79, gy - hgt * .22, wPx * .17, hgt * .1, 3); ctx.fill();
  if(front){ ctx.fillStyle = '#334155'; rr(ctx, sx - wPx * .16, gy - hgt * .18, wPx * .32, hgt * .08, 3); ctx.fill(); }
  else { ctx.fillStyle = '#f8fafc'; rr(ctx, sx - wPx * .15, gy - hgt * .17, wPx * .3, hgt * .1, 2); ctx.fill(); }
  ctx.fillStyle = '#1f2937'; rr(ctx, x, gy - hgt * .09, wPx, hgt * .09, wPx * .03); ctx.fill();
}

// ---------- player rear view (foreground, cleanly framed above bottom edge) ----------
function drawDriverHead(ctx, hx, hy, rad, outfit){
  ctx.fillStyle = outfit.skin; circle(ctx, hx, hy, rad); ctx.fill();
  if(outfit.hat === 'cap' || outfit.hat === 'cap-green'){
    ctx.fillStyle = outfit.hat === 'cap-green' ? '#16a34a' : '#facc15';
    ctx.beginPath(); ctx.arc(hx, hy - rad * .15, rad * 1.02, Math.PI, 0); ctx.fill();
    ctx.fillRect(hx - rad * 1.1, hy - rad * .22, rad * 2.2, rad * .22);
  } else if(outfit.hat === 'topi'){
    ctx.fillStyle = '#ffffff'; rr(ctx, hx - rad * .82, hy - rad * 1.15, rad * 1.64, rad * .72, 4); ctx.fill();
    ctx.fillStyle = '#14b8a6'; ctx.fillRect(hx - rad * .82, hy - rad * .62, rad * 1.64, 2.5);
  } else {
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(hx, hy - rad * .2, rad * .96, Math.PI, 0); ctx.fill();
  }
  if(outfit.glasses){
    ctx.fillStyle = '#111827';
    rr(ctx, hx - rad * .82, hy - rad * .25, rad * .7, rad * .38, 2); ctx.fill();
    rr(ctx, hx + rad * .12, hy - rad * .25, rad * .7, rad * .38, 2); ctx.fill();
  }
}

function drawPlayerCar(ctx, W, H, cfg, steer, speed01, bounce, braking, boosting){
  const veh = cfg.veh, kind = veh.kind, color = cfg.color;
  const wPx = clamp(W * .076 * 290 * (veh.wid / 33) / 10 + W * .19, 195, 345) * (W < 640 ? .78 : 1);
  const hgt = kind === 'micro' ? wPx * .65 : kind === 'cng' ? wPx * .72 : wPx * .52;
  const cx = W / 2 + steer * 16;
  const baseY = H - 14 + bounce; // cleanly framed so tires, bumper & plate are never cropped!

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(steer * .032);
  ctx.translate(-cx, -baseY);

  // ground contact shadow
  ctx.fillStyle = 'rgba(10,15,25,.34)';
  ctx.beginPath(); ctx.ellipse(cx, baseY + 1, wPx * .56, wPx * .075, 0, 0, Math.PI * 2); ctx.fill();

  if(cfg.decal === 'neon'){ ctx.shadowColor = color; ctx.shadowBlur = 30; }

  // rear tires
  ctx.fillStyle = '#0b0f16';
  rr(ctx, cx - wPx * .51, baseY - hgt * .28, wPx * .14, hgt * .30, 6); ctx.fill();
  rr(ctx, cx + wPx * .37, baseY - hgt * .28, wPx * .14, hgt * .30, 6); ctx.fill();
  ctx.shadowBlur = 0;

  const y = baseY - hgt;
  const drawTaillight = (lx, ly, lw, lh) => {
    ctx.save();
    if(braking){ ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 18; }
    ctx.fillStyle = braking ? '#ff4d4d' : '#ef4444';
    rr(ctx, lx, ly, lw, lh, 5); ctx.fill();
    ctx.fillStyle = braking ? '#fecaca' : '#fca5a5';
    rr(ctx, lx + lw * .18, ly + lh * .24, lw * .64, lh * .36, 2); ctx.fill();
    ctx.restore();
  };

  if(kind === 'cng'){
    ctx.fillStyle = bodyGrad(ctx, color, cx - wPx / 2, y + hgt * .25, wPx, hgt * .75);
    rr(ctx, cx - wPx / 2, y + hgt * .25, wPx, hgt * .75, 16); ctx.fill();
    ctx.fillStyle = '#0f766e'; ctx.beginPath(); ctx.arc(cx, y + hgt * .38, wPx * .47, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath(); ctx.arc(cx, y + hgt * .38, wPx * .47, Math.PI * 1.08, Math.PI * 1.92);
    ctx.lineTo(cx + wPx * .4, y + hgt * .4); ctx.lineTo(cx - wPx * .4, y + hgt * .4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(12,28,38,.92)'; rr(ctx, cx - wPx * .4, y + hgt * .4, wPx * .8, hgt * .34, 8); ctx.fill();
    ctx.fillStyle = '#c98a5a'; circle(ctx, cx - wPx * .14, y + hgt * .56, 10.5); ctx.fill();
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(cx - wPx * .14, y + hgt * .54, 10.5, Math.PI, 0); ctx.fill();
    drawDriverHead(ctx, cx + wPx * .26, y + hgt * .5, 10.5, cfg.outfit);
    drawTaillight(cx - wPx * .46, baseY - hgt * .22, wPx * .12, hgt * .1);
    drawTaillight(cx + wPx * .34, baseY - hgt * .22, wPx * .12, hgt * .1);
  } else if(kind === 'micro'){
    ctx.fillStyle = bodyGrad(ctx, color, cx - wPx / 2, y, wPx, hgt);
    rr(ctx, cx - wPx / 2, y, wPx, hgt, 14); ctx.fill();
    ctx.fillStyle = '#123845'; rr(ctx, cx - wPx * .4, y + hgt * .08, wPx * .8, hgt * .42, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(cx - wPx * .34, y + hgt * .12, wPx * .1, hgt * .3);
    drawDriverHead(ctx, cx + wPx * .2, y + hgt * .3, 12, cfg.outfit);
    ctx.fillStyle = '#111827'; rr(ctx, cx - wPx * .49, baseY - hgt * .16, wPx * .98, hgt * .09, 4); ctx.fill();
    drawTaillight(cx - wPx * .47, baseY - hgt * .34, wPx * .11, hgt * .13);
    drawTaillight(cx + wPx * .36, baseY - hgt * .34, wPx * .11, hgt * .13);
  } else {
    // lower body + trunk shading
    ctx.fillStyle = bodyGrad(ctx, color, cx - wPx / 2, baseY - hgt * .6, wPx, hgt * .6);
    rr(ctx, cx - wPx / 2, baseY - hgt * .6, wPx, hgt * .6, 18); ctx.fill();
    ctx.fillStyle = 'rgba(15,23,42,.08)';
    ctx.fillRect(cx - wPx * .34, baseY - hgt * .56, wPx * .68, 2);
    // cabin + rear window
    ctx.fillStyle = shade(color, -6);
    ctx.beginPath(); ctx.moveTo(cx - wPx * .36, baseY - hgt * .58); ctx.lineTo(cx - wPx * .3, y + hgt * .08);
    ctx.quadraticCurveTo(cx, y - hgt * .06, cx + wPx * .3, y + hgt * .08); ctx.lineTo(cx + wPx * .36, baseY - hgt * .58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#123845';
    ctx.beginPath(); ctx.moveTo(cx - wPx * .3, baseY - hgt * .6); ctx.lineTo(cx - wPx * .25, y + hgt * .14);
    ctx.quadraticCurveTo(cx, y + hgt * .02, cx + wPx * .25, y + hgt * .14); ctx.lineTo(cx + wPx * .3, baseY - hgt * .6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.moveTo(cx - wPx * .2, baseY - hgt * .6); ctx.lineTo(cx - wPx * .15, y + hgt * .14);
    ctx.lineTo(cx - wPx * .02, y + hgt * .14); ctx.lineTo(cx - wPx * .05, baseY - hgt * .6); ctx.closePath(); ctx.fill();

    // driver (right-hand drive in Bangladesh) & passenger
    drawDriverHead(ctx, cx + wPx * .16, y + hgt * .35, 11.5, cfg.outfit);
    ctx.fillStyle = '#8d5a33'; circle(ctx, cx - wPx * .17, y + hgt * .37, 10); ctx.fill();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(cx - wPx * .17, y + hgt * .35, 9.5, Math.PI, 0); ctx.fill();

    if(kind === 'taxi'){
      ctx.fillStyle = '#111827'; rr(ctx, cx - wPx * .14, y - hgt * .14, wPx * .28, hgt * .16, 5); ctx.fill();
      ctx.fillStyle = '#f7b731'; ctx.font = `900 ${Math.max(10, wPx * .072)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('TAXI', cx, y - hgt * .018);
    }
    if(cfg.decal === 'stripe'){
      ctx.fillStyle = '#111827'; ctx.fillRect(cx - wPx / 2, baseY - hgt * .34, wPx, hgt * .07);
    }
    if(cfg.decal === 'flag'){
      ctx.fillStyle = '#006a4e'; rr(ctx, cx - wPx * .44, baseY - hgt * .52, wPx * .13, hgt * .16, 3); ctx.fill();
      ctx.fillStyle = '#f42a41'; circle(ctx, cx - wPx * .375, baseY - hgt * .44, wPx * .035); ctx.fill();
    }
    if(cfg.decal === 'rickshaw' || kind === 'art'){
      const cols = ['#ec4899', '#f59e0b', '#06b6d4', '#84cc16', '#a855f7'];
      for(let i = 0; i < 5; i++){ ctx.fillStyle = cols[i]; circle(ctx, cx - wPx * .3 + i * wPx * .15, baseY - hgt * .2, wPx * .03); ctx.fill(); }
    }
    // taillights + sleek rear bumper + exhaust
    drawTaillight(cx - wPx * .47, baseY - hgt * .31, wPx * .15, hgt * .12);
    drawTaillight(cx + wPx * .32, baseY - hgt * .31, wPx * .15, hgt * .12);
    ctx.fillStyle = '#1e293b'; rr(ctx, cx - wPx * .5, baseY - hgt * .14, wPx, hgt * .10, 5); ctx.fill();
    ctx.fillStyle = '#64748b'; circle(ctx, cx - wPx * .34, baseY - hgt * .03, 4); ctx.fill();
  }

  // Dhaka Metro license plate — cleanly centered & fully visible
  const plateW = wPx * .32, plateH = hgt * .115;
  const plateY = (kind === 'micro' || kind === 'cng') ? baseY - hgt * .21 : baseY - hgt * .145;
  ctx.fillStyle = '#f8fafc'; rr(ctx, cx - plateW / 2, plateY, plateW, plateH, 4); ctx.fill();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#0b3d2e';
  const pf = Math.max(8, Math.round(wPx * .044));
  ctx.font = `800 ${pf}px sans-serif`; ctx.textAlign = 'center';
  ctx.fillText('ঢাকা মেট্রো', cx, plateY + plateH * .72);
  ctx.restore();

  // speed streaks when fast or boosting
  if(speed01 > .72 || boosting){
    ctx.strokeStyle = boosting ? 'rgba(253,224,71,.48)' : 'rgba(255,255,255,.32)';
    ctx.lineWidth = 2;
    for(let i = 0; i < 5; i++){
      const yy = ((i * 173) % (H - 80)) + 40;
      ctx.beginPath(); ctx.moveTo(16, yy); ctx.lineTo(66, yy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W - 66, yy + 32); ctx.lineTo(W - 16, yy + 32); ctx.stroke();
    }
  }
}

// ---------- main render ----------
export function renderStreet(ctx, W, H, g, cfg, opts = {}){
  const {player, traffic, mission} = g;
  const t = g.t || 0;
  const cam = createCamera(player);
  const lists = buildLists();

  drawSky(ctx, W, H, cam, t);
  drawGroundAndRoads(ctx, W, H, cam, t);

  const items = [];
  const push = (pr, type, obj, wx, wy) => {
    if(pr && pr.f > 14 && pr.f < MAX_F && pr.sx > -420 && pr.sx < W + 420 && pr.sy > -260 && pr.sy < H + 160){
      const d = wx !== undefined ? Math.hypot(wx - cam.x, wy - cam.y) : pr.f;
      items.push({f: d, type, obj, pr});
    }
  };
  const near = queryNear(cam, lists, MAX_F);
  for(const b of near.buildings){
    const nx = clamp(cam.x, b.x0, b.x1), ny = clamp(cam.y, b.y0, b.y1);
    const d = Math.hypot(nx - cam.x, ny - cam.y);
    if(d > MAX_F) continue;
    // check at least one corner is in front of near plane
    const fCenter = (b.x - cam.x) * cam.fx + (b.y - cam.y) * cam.fy;
    if(fCenter + Math.max(b.bw, b.bh) < NEAR_F) continue;
    items.push({f: d, type: 'building', obj: b});
  }
  for(const tr of near.trees){ const pr = project(cam, W, H, tr.x, tr.y); if(pr) push(pr, 'tree', tr, tr.x, tr.y); }
  for(const l of near.lamps){ const pr = project(cam, W, H, l.x, l.y); if(pr) push(pr, 'lamp', l, l.x, l.y); }
  for(const s of SPOTS){
    if(opts.showMission && mission && ((mission.stage === 'pickup' && mission.pickup.id === s.id) || (mission.stage === 'dropoff' && mission.dest.id === s.id))) continue;
    const pr = project(cam, W, H, s.x - 58, s.y - 58);
    if(pr && pr.f < 650) push(pr, 'sign', s, s.x - 58, s.y - 58);
  }
  for(const lm of LANDMARKS){ const pr = project(cam, W, H, lm.x, lm.y); if(pr && pr.f > 48) push(pr, 'landmark', lm, lm.x, lm.y); }

  // Metro Rail: T-pillars, clipped elevated concrete deck & moving MRT-6 train (x = 2155)
  for(let y = 75; y < 1950; y += 150){
    const pr = project(cam, W, H, 2155, y);
    if(pr && pr.f < 980) push(pr, 'pillar', y, 2155, y);
  }
  for(let y = 0; y < 1900; y += 180){
    const scr = clipAndProjectPoly(cam, W, H, [[2144, y], [2166, y], [2166, y + 180], [2144, y + 180]], 58);
    if(scr){
      items.push({f: Math.hypot(2155 - cam.x, y + 90 - cam.y), type: 'beamPoly', obj: scr});
    }
  }
  const trainY = ((t * 135) % 2150) - 80;
  {
    const trainScr = clipAndProjectPoly(cam, W, H, [[2141, trainY - 56], [2169, trainY - 56], [2169, trainY + 56], [2141, trainY + 56]], 66);
    const stripeScr = clipAndProjectPoly(cam, W, H, [[2141, trainY - 56], [2169, trainY - 56], [2169, trainY + 56], [2141, trainY + 56]], 61);
    if(trainScr) items.push({f: Math.hypot(2155 - cam.x, trainY - cam.y) - 2, type: 'trainPoly', obj: {trainScr, stripeScr}});
  }

  for(const tr of (traffic || [])){
    if(tr.x === undefined) continue;
    const pr = project(cam, W, H, tr.x, tr.y);
    if(pr) push(pr, 'traffic', tr, tr.x, tr.y);
  }

  if(opts.showMission && mission){
    const target = mission.stage === 'pickup' ? {x: mission.px, y: mission.py} : {x: mission.dest.x, y: mission.dest.y};
    if(mission.stage === 'pickup' || mission.stage === 'done'){
      const pr = project(cam, W, H, mission.px, mission.py);
      if(pr) push(pr, 'passenger', mission, mission.px, mission.py);
    }
    const pr = project(cam, W, H, target.x, target.y);
    if(pr && pr.f > 24) push(pr, 'beacon', {...target, mission}, target.x, target.y);
  }

  items.sort((a, b) => b.f - a.f);

  for(const it of items){
    const {pr, obj} = it;
    if(it.type === 'building') drawBuilding3D(ctx, cam, obj, W, H);
    else if(it.type === 'tree') drawTree(ctx, obj, pr);
    else if(it.type === 'lamp') drawLamp(ctx, obj, pr);
    else if(it.type === 'sign') drawSign(ctx, obj, pr);
    else if(it.type === 'landmark') drawLandmark(ctx, obj, pr, t);
    else if(it.type === 'pillar'){
      const top = project(cam, W, H, 2155, obj, 58); if(!top) continue;
      const wdt = clamp(15 * pr.scale, 2, 22);
      ctx.fillStyle = '#8fa0b3';
      ctx.fillRect(top.sx - wdt / 2, top.sy, wdt, Math.max(2, pr.sy - top.sy));
      ctx.fillStyle = '#aebdca';
      ctx.fillRect(top.sx - wdt * 1.15, top.sy, wdt * 2.3, Math.max(2, wdt * .4));
    } else if(it.type === 'beamPoly'){
      drawPoly(ctx, obj, '#cbd5e1', '#94a3b8', 1);
    } else if(it.type === 'trainPoly'){
      if(obj.stripeScr) drawPoly(ctx, obj.stripeScr, '#dc2626');
      drawPoly(ctx, obj.trainScr, '#f8fafc', '#94a3b8', 1);
    } else if(it.type === 'traffic'){
      const dot = Math.cos(obj.angle || 0) * cam.fx + Math.sin(obj.angle || 0) * cam.fy;
      drawVehicleBillboard(ctx, obj, pr.sx, pr.sy, Math.max(4, obj.wid * pr.scale), dot < -.2);
    } else if(it.type === 'passenger'){
      const m = obj, po = {...m.style, id: 'passenger', hat: 'hair', glasses: false, scarf: null, sleeve: m.style.torso};
      const hPx = clamp(58 * pr.scale, 7, 230), s = hPx / 191;
      drawPersonFront(ctx, pr.sx, pr.sy - 91 * s, s, po);
      if(pr.f < 420){
        ctx.save();
        ctx.font = '700 10.5px Inter,sans-serif';
        const msg = `To ${m.dest.name} →`;
        const tw = ctx.measureText(msg).width + 18;
        const bx = pr.sx + Math.max(18, 14 * s * 10), by = pr.sy - hPx - 24;
        ctx.fillStyle = 'rgba(255,255,255,.95)'; rr(ctx, bx, by, tw, 21, 10.5); ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,.12)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center';
        ctx.fillText(msg, bx + tw / 2, by + 14);
        ctx.restore();
      }
    } else if(it.type === 'beacon'){
      const m = obj.mission;
      const pulse = (t * 55) % 60;
      ctx.strokeStyle = m.stage === 'pickup' ? 'rgba(245,158,11,.95)' : 'rgba(22,163,74,.95)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(pr.sx, pr.sy, Math.min(90, 34 * pr.scale + pulse * .5), Math.min(22, 9 * pr.scale + pulse * .16), 0, 0, Math.PI * 2); ctx.stroke();
      const maxTop = Math.max(34, pr.sy - 168);
      const beamH = Math.min(140 * pr.scale, maxTop), bob = Math.sin(t * 4) * 4;
      const gr = ctx.createLinearGradient(0, pr.sy - beamH, 0, pr.sy);
      gr.addColorStop(0, 'rgba(245,158,11,0)');
      gr.addColorStop(1, m.stage === 'pickup' ? 'rgba(245,158,11,.35)' : 'rgba(22,163,74,.35)');
      ctx.fillStyle = gr; ctx.fillRect(pr.sx - 3, pr.sy - beamH, 6, beamH);
      ctx.fillStyle = m.stage === 'pickup' ? '#d97706' : '#16a34a';
      ctx.beginPath(); ctx.moveTo(pr.sx, pr.sy - beamH + bob); ctx.lineTo(pr.sx + 13, pr.sy - beamH + 15 + bob);
      ctx.lineTo(pr.sx, pr.sy - beamH + 29 + bob); ctx.lineTo(pr.sx - 13, pr.sy - beamH + 15 + bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; circle(ctx, pr.sx, pr.sy - beamH + 15 + bob, 4.5); ctx.fill();
      if(pr.f < 1050){
        const d = Math.round(Math.hypot(obj.x - player.x, obj.y - player.y) / 10);
        const py = Math.max(134, pr.sy - beamH - 42 + bob);
        pill(ctx, pr.sx, py, m.stage === 'pickup' ? `🙋 ${m.pickup.name}` : `📍 ${m.dest.name}`, `${d}m away • stop here`);
      }
    }
  }

  // taka particles projected
  for(const pt of (g.particles || [])){
    const hgt = pt.dust ? 8 : 26 + pt.t * 46;
    const pr = project(cam, W, H, pt.x, pt.y, hgt); if(!pr) continue;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.translate(pr.sx, pr.sy); ctx.rotate(pt.rot || 0);
    if(pt.dust){ ctx.fillStyle = '#d6c7a8'; circle(ctx, 0, 0, clamp(9 * pr.scale, 2, 20)); ctx.fill(); }
    else {
      const s = clamp(11 * pr.scale, 3, 26);
      ctx.fillStyle = '#16a34a'; rr(ctx, -s, -s * .55, s * 2, s * 1.1, 3); ctx.fill();
      ctx.fillStyle = '#bbf7d0'; circle(ctx, 0, 0, s * .36); ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // behind-target direction indicator (positioned safely below mission banner)
  if(opts.showMission && mission){
    const tx = mission.stage === 'pickup' ? mission.px : mission.dest.x;
    const ty = mission.stage === 'pickup' ? mission.py : mission.dest.y;
    const pr = project(cam, W, H, tx, ty);
    const onScreen = pr && pr.sx > -40 && pr.sx < W + 40 && pr.f > 24;
    if(!onScreen){
      let rel = Math.atan2(ty - player.y, tx - player.x) - player.angle;
      while(rel > Math.PI) rel -= Math.PI * 2;
      while(rel < -Math.PI) rel += Math.PI * 2;
      const d = Math.round(Math.hypot(tx - player.x, ty - player.y) / 10);
      const indY = Math.max(152, H * 0.21);
      ctx.save();
      ctx.translate(W / 2, indY);
      ctx.fillStyle = 'rgba(255,255,255,.94)'; rr(ctx, -74, -17, 148, 34, 17); ctx.fill();
      ctx.strokeStyle = 'rgba(217,119,6,.28)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.translate(-26, 0);
      ctx.rotate(rel);
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 3); ctx.lineTo(2, 3); ctx.lineTo(2, 9); ctx.lineTo(-2, 9); ctx.lineTo(-2, 3); ctx.lineTo(-7, 3); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.font = '800 12px Inter,sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#92400e';
      ctx.fillText(`${d}m away`, W / 2 - 8, indY + 4);
    }
  }

  // player car foreground
  const speed01 = clamp(Math.abs(player.speed || 0) / 320, 0, 1);
  const bounce = Math.abs(player.speed || 0) > 15 ? Math.sin(t * 26) * 1.3 * speed01 + Math.sin(t * 41) * .6 * speed01 : 0;
  drawPlayerCar(ctx, W, H, cfg, opts.steer || 0, speed01, bounce, !!opts.braking, !!opts.boosting);
}
