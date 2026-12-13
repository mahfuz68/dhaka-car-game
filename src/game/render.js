import { WORLD_W, WORLD_H, ROAD_W, V_ROADS, H_ROADS, LANDMARKS } from './world.js';
import { outfitById } from './outfits.js';

export function rr(ctx,x,y,w,h,r){
  r=Math.min(r,w/2,h/2); ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}
const ellipse=(ctx,x,y,rx,ry)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);};

// ---------- static map (prerendered once) ----------------------------------
export function buildStaticMap(world){
  const c=document.createElement('canvas'); c.width=WORLD_W; c.height=WORLD_H;
  const ctx=c.getContext('2d');
  // grass base
  const g=ctx.createLinearGradient(0,0,WORLD_W,WORLD_H);
  g.addColorStop(0,'#d3edc0'); g.addColorStop(0.5,'#c7e7b4'); g.addColorStop(1,'#d9efc8');
  ctx.fillStyle=g; ctx.fillRect(0,0,WORLD_W,WORLD_H);
  // soft grass patches
  ctx.fillStyle='rgba(255,255,255,0.10)';
  for(let i=0;i<70;i++){ const x=(i*371)%WORLD_W, y=(i*527)%WORLD_H; ellipse(ctx,x,y,90+(i*37)%120,45+(i*29)%70); ctx.fill(); }

  // Buriganga river along bottom edge
  ctx.fillStyle='#e7d8ae'; ctx.fillRect(0,WORLD_H-118,WORLD_W,16);
  const wg=ctx.createLinearGradient(0,WORLD_H-102,0,WORLD_H);
  wg.addColorStop(0,'#7cc7dc'); wg.addColorStop(1,'#4aa3c4');
  ctx.fillStyle=wg; ctx.fillRect(0,WORLD_H-102,WORLD_W,102);
  ctx.strokeStyle='rgba(255,255,255,0.5)'; ctx.lineWidth=3;
  for(let x=20;x<WORLD_W;x+=150){ ctx.beginPath(); ctx.arc(x,WORLD_H-62,26,0.15*Math.PI,0.85*Math.PI); ctx.stroke(); }
  // launches on the river
  for(const bx of [420,1250,2150,2980]){
    ctx.save(); ctx.translate(bx,WORLD_H-52);
    ctx.fillStyle='#fdf6e3'; rr(ctx,-58,-15,116,30,12); ctx.fill();
    ctx.fillStyle='#e4572e'; rr(ctx,-58,-15,116,9,8); ctx.fill();
    ctx.fillStyle='#2b6cb0'; rr(ctx,-30,-9,60,18,5); ctx.fill(); ctx.restore();
  }

  // landmark grounds first (under buildings/roads borders)
  for(const l of LANDMARKS) drawLandmarkGround(ctx,l);

  // sidewalks then asphalt
  ctx.fillStyle='#e9e7de';
  for(const x of V_ROADS) ctx.fillRect(x-ROAD_W/2-13,0,ROAD_W+26,WORLD_H);
  for(const y of H_ROADS) ctx.fillRect(0,y-ROAD_W/2-13,WORLD_W,ROAD_W+26);
  ctx.fillStyle='#525a6b';
  for(const x of V_ROADS) ctx.fillRect(x-ROAD_W/2,0,ROAD_W,WORLD_H);
  for(const y of H_ROADS) ctx.fillRect(0,y-ROAD_W/2,WORLD_W,ROAD_W);

  // centre dashes (skip intersections)
  ctx.fillStyle='rgba(255,255,255,0.85)';
  for(const x of V_ROADS) for(let y=14;y<WORLD_H;y+=54){ if(H_ROADS.some(ry=>Math.abs(y-ry)<ROAD_W/2+16)) continue; ctx.fillRect(x-2,y,4,26); }
  for(const y of H_ROADS) for(let x=14;x<WORLD_W;x+=54){ if(V_ROADS.some(rx=>Math.abs(x-rx)<ROAD_W/2+16)) continue; ctx.fillRect(x,y-2,26,4); }
  // edge lines
  ctx.fillStyle='rgba(255,255,255,0.5)';
  for(const x of V_ROADS){ ctx.fillRect(x-ROAD_W/2+6,0,3,WORLD_H); ctx.fillRect(x+ROAD_W/2-9,0,3,WORLD_H); }
  for(const y of H_ROADS){ ctx.fillRect(0,y-ROAD_W/2+6,WORLD_W,3); ctx.fillRect(0,y+ROAD_W/2-9,WORLD_W,3); }
  // zebra crossings
  ctx.fillStyle='rgba(255,255,255,0.75)';
  for(const x of V_ROADS) for(const y of H_ROADS){
    for(let i=-2;i<=2;i++){ ctx.fillRect(x+i*22-7,y-ROAD_W/2-22,14,13); ctx.fillRect(x+i*22-7,y+ROAD_W/2+9,14,13); }
    for(let i=-2;i<=2;i++){ ctx.fillRect(x-ROAD_W/2-22,y+i*22-7,13,14); ctx.fillRect(x+ROAD_W/2+9,y+i*22-7,13,14); }
  }

  // metro elevated track along Kazi Nazrul Ave shoulder
  ctx.fillStyle='#94a3b8'; ctx.fillRect(988,0,26,1890);
  ctx.fillStyle='#64748b'; ctx.fillRect(994,0,4,1890); ctx.fillRect(1005,0,4,1890);
  for(let y=30;y<1890;y+=170){ ctx.fillStyle='#cbd5e1'; rr(ctx,982,y,38,18,5); ctx.fill(); ctx.fillStyle='rgba(0,0,0,0.12)'; ctx.fillRect(996,y+14,10,8); }

  // buildings
  for(const b of world.buildings) drawBuilding(ctx,b);
  // landmark structures (on top of grounds)
  for(const l of LANDMARKS) drawLandmark(ctx,l);
  // trees over everything (soft)
  for(const t of world.trees) drawTree(ctx,t);
  // lamps
  for(const p of world.lamps){ ctx.fillStyle='#475569'; ctx.beginPath(); ctx.arc(p.x,p.y,4,0,7); ctx.fill(); ctx.fillStyle='#fef9c3'; ctx.beginPath(); ctx.arc(p.x,p.y,2,0,7); ctx.fill(); }

  return c;
}
function drawBuilding(ctx,b){
  ctx.fillStyle='rgba(60,50,30,0.16)'; rr(ctx,b.x+7,b.y+10,b.w,b.h,10); ctx.fill();
  ctx.fillStyle=b.color; rr(ctx,b.x,b.y,b.w,b.h,10); ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,0.10)'; ctx.lineWidth=2; rr(ctx,b.x,b.y,b.w,b.h,10); ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,0.42)'; rr(ctx,b.x+7,b.y+7,b.w-14,b.h-14,7); ctx.fill();
  if(b.kind==='tower'){
    ctx.fillStyle='rgba(71,111,160,0.35)';
    for(let yy=b.y+14;yy<b.y+b.h-12;yy+=22) ctx.fillRect(b.x+10,yy,b.w-20,8);
  } else {
    ctx.fillStyle='rgba(0,0,0,0.14)'; rr(ctx,b.x+b.w*0.62,b.y+b.h*0.55,b.w*0.24,b.h*0.26,4); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,0.5)'; rr(ctx,b.x+b.w*0.16,b.y+b.h*0.16,b.w*0.2,b.h*0.18,4); ctx.fill();
  }
}
function drawTree(ctx,t){
  const shades=['#5da968','#4c9a5b','#6cb877','#3f8a52'];
  ctx.fillStyle='rgba(40,70,40,0.20)'; ellipse(ctx,t.x+4,t.y+6,t.r,t.r*0.8); ctx.fill();
  ctx.fillStyle=shades[Math.floor(t.shade*4)%4]; ellipse(ctx,t.x,t.y,t.r,t.r); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.20)'; ellipse(ctx,t.x-t.r*0.3,t.y-t.r*0.3,t.r*0.5,t.r*0.4); ctx.fill();
}
function drawLandmarkGround(ctx,l){
  ctx.save();
  if(l.type==='lake'){
    ctx.fillStyle='#e8e2cf'; rr(ctx,l.x-l.w/2-8,l.y-l.h/2-8,l.w+16,l.h+16,42); ctx.fill();
    const g=ctx.createLinearGradient(l.x-l.w/2,l.y-l.h/2,l.x+l.w/2,l.y+l.h/2);
    g.addColorStop(0,'#8fd8ec'); g.addColorStop(1,'#4fb3d9');
    ctx.fillStyle=g; rr(ctx,l.x-l.w/2,l.y-l.h/2,l.w,l.h,38); ctx.fill();
    ctx.fillStyle='#cbe9a0'; ellipse(ctx,l.x-60,l.y+20,130,62); ctx.fill(); // island
  } else if(l.type==='park'){
    ctx.fillStyle='#a9dc94'; rr(ctx,l.x-l.w/2,l.y-l.h/2,l.w,l.h,26); ctx.fill();
    ctx.strokeStyle='#e9e2c8'; ctx.lineWidth=15;
    ctx.beginPath(); ctx.moveTo(l.x-l.w/2+16,l.y); ctx.lineTo(l.x+l.w/2-16,l.y); ctx.moveTo(l.x,l.y-l.h/2+16); ctx.lineTo(l.x,l.y+l.h/2-16); ctx.stroke();
    ctx.fillStyle='#8fd0e8'; ellipse(ctx,l.x+75,l.y-55,52,30); ctx.fill();
  } else if(l.type==='airport'){
    ctx.fillStyle='#b7dca8'; rr(ctx,l.x-l.w/2,l.y-l.h/2,l.w,l.h,22); ctx.fill();
  } else if(l.type==='riverfront'){
    ctx.fillStyle='#e8d9b0'; rr(ctx,l.x-l.w/2,l.y-l.h/2,l.w,l.h,20); ctx.fill();
    ctx.fillStyle='#7cc7dc'; rr(ctx,l.x-l.w/2,l.y+18,l.w,l.h-36,14); ctx.fill();
  } else if(l.type==='fort'){
    ctx.fillStyle='#b9dd9b'; rr(ctx,l.x-l.w/2,l.y-l.h/2,l.w,l.h,20); ctx.fill();
  } else {
    ctx.fillStyle='#d9ecc6'; rr(ctx,l.x-l.w/2,l.y-l.h/2,l.w,l.h,20); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,0.35)'; rr(ctx,l.x-l.w/2+10,l.y-l.h/2+10,l.w-20,l.h-20,14); ctx.fill();
  }
  ctx.restore();
}
function shadowRect(ctx,x,y,w,h,r=14){ ctx.fillStyle='rgba(70,60,40,0.18)'; rr(ctx,x+8,y+11,w,h,r); ctx.fill(); }
function drawLandmark(ctx,l){
  const {x,y}=l;
  if(l.type==='parliament'){
    shadowRect(ctx,x-120,y-90,240,180,18);
    ctx.fillStyle='#d8c096'; rr(ctx,x-120,y-90,240,180,16); ctx.fill();
    ctx.fillStyle='#b99c6e'; ctx.save(); ctx.translate(x,y); ctx.rotate(Math.PI/4); ctx.fillRect(-84,-84,168,168); ctx.restore();
    ctx.fillStyle='#8fb6c9'; ctx.save(); ctx.translate(x,y); ctx.rotate(Math.PI/4); ctx.fillRect(-46,-46,92,92); ctx.restore();
    ctx.fillStyle='#5b7d95'; ellipse(ctx,x,y,34,22); ctx.fill();
    ctx.fillStyle='#8fd8ec'; ctx.beginPath(); ctx.arc(x,y+125,80,Math.PI,0); ctx.fill(); // lake crescent
  } else if(l.type==='mosque'){
    shadowRect(ctx,x-100,y-62,200,124,16); ctx.fillStyle='#f8fafc'; rr(ctx,x-100,y-62,200,124,16); ctx.fill();
    ctx.fillStyle='#38bdf8'; ellipse(ctx,x,y-6,52,40); ctx.fill(); ctx.fillStyle='#0ea5e9'; ellipse(ctx,x,y-12,30,24); ctx.fill();
    ctx.fillStyle='#f8fafc'; ctx.fillRect(x-126,y-40,16,110); ctx.fillRect(x+110,y-40,16,110);
    ctx.fillStyle='#38bdf8'; ellipse(ctx,x-118,y-44,15,15); ctx.fill(); ellipse(ctx,x+118,y-44,15,15); ctx.fill();
  } else if(l.type==='palace'){
    shadowRect(ctx,x-130,y-70,260,140,14); ctx.fillStyle='#f9b8d0'; rr(ctx,x-130,y-70,260,140,14); ctx.fill();
    ctx.fillStyle='#f472b6'; for(const dx of [-112,-38,38,112]){ rr(ctx,x+dx-16,y-88,32,52,10); ctx.fill(); ellipse(ctx,x+dx,y-88,17,15); ctx.fill(); }
    ctx.fillStyle='#fdf2f8'; rr(ctx,x-90,y-18,180,52,8); ctx.fill();
  } else if(l.type==='fort'){
    ctx.fillStyle='#cfa878'; rr(ctx,x-128,y-98,256,196,18); ctx.fill();
    ctx.fillStyle='#b78f5a'; for(const [cx,cy] of [[-128,-98],[104,-98],[-128,74],[104,74]]){ ellipse(ctx,x+cx+12,y+cy+12,26,26); ctx.fill(); }
    ctx.fillStyle='#a9dc94'; ellipse(ctx,x,y,74,52); ctx.fill();
    ctx.fillStyle='#f8fafc'; ellipse(ctx,x-34,y-22,22,18); ctx.fill(); ellipse(ctx,x+28,y+16,18,15); ctx.fill();
  } else if(l.type==='university'){
    shadowRect(ctx,x-150,y-52,300,104,12); ctx.fillStyle='#e2807a'; rr(ctx,x-150,y-52,300,104,12); ctx.fill();
    ctx.fillStyle='#f8fafc'; rr(ctx,x-150,y-52,300,18,8); ctx.fill();
    ctx.fillStyle='#b91c1c'; rr(ctx,x-18,y-96,36,60,6); ctx.fill(); ctx.fillStyle='#fff'; ellipse(ctx,x,y-84,10,10); ctx.fill();
  } else if(l.type==='towers'){
    for(const [dx,dy,w,h,c] of [[-150,-80,110,160,'#93b8dd'],[10,-105,120,205,'#7aa7d4'],[-70,30,170,95,'#aecfec']]){
      ctx.fillStyle='rgba(40,50,80,0.20)'; rr(ctx,x+dx+8,y+dy+10,w,h,10); ctx.fill();
      ctx.fillStyle=c; rr(ctx,x+dx,y+dy,w,h,10); ctx.fill();
      ctx.fillStyle='rgba(255,255,255,0.5)'; for(let yy=y+dy+14;yy<y+dy+h-14;yy+=26) ctx.fillRect(x+dx+10,yy,w-20,10);
    }
  } else if(l.type==='metro'){
    ctx.fillStyle='#e2e8f0'; rr(ctx,x-140,y-34,280,68,12); ctx.fill();
    ctx.fillStyle='#dc2626'; rr(ctx,x-140,y-22,280,30,10); ctx.fill(); // red metro train
    ctx.fillStyle='#eff6ff'; for(let dx=-120;dx<130;dx+=36) ctx.fillRect(x+dx,y-14,20,14);
    ctx.fillStyle='#94a3b8'; rr(ctx,x-110,y+44,220,26,8); ctx.fill();
  } else if(l.type==='lake'){
    ctx.fillStyle='#fef3c7'; rr(ctx,x-40,y-10,210,34,12); ctx.fill(); // bridge
    ctx.fillStyle='#f59e0b'; ellipse(ctx,x-150,y+90,46,24); ctx.fill(); // amphitheatre
  } else if(l.type==='airport'){
    ctx.fillStyle='#6b7280'; rr(ctx,x-190,y-38,380,76,8); ctx.fill();
    ctx.fillStyle='#fff'; for(let dx=-170;dx<180;dx+=44) ctx.fillRect(x+dx,y-3,24,6);
    ctx.fillStyle='#f8fafc'; ctx.save(); ctx.translate(x+40,y-70); ctx.rotate(0.5); // plane
    ellipse(ctx,0,0,44,13); ctx.fill(); ctx.fillRect(-6,-34,12,68); ctx.fillStyle='#2563eb'; ctx.fillRect(-30,-8,20,16); ctx.restore();
    ctx.fillStyle='#e5e7eb'; rr(ctx,x-160,y+58,180,42,10); ctx.fill();
  } else if(l.type==='stadium'){
    ctx.fillStyle='#e7e5e4'; ellipse(ctx,x,y,150,105); ctx.fill();
    ctx.fillStyle='#57a65a'; ellipse(ctx,x,y,122,80); ctx.fill();
    ctx.fillStyle='#d9c08a'; ellipse(ctx,x,y,46,20); ctx.fill(); ctx.beginPath(); ctx.ellipse(x,y,46,20,0,0,7); ctx.strokeStyle='#fff'; ctx.lineWidth=4; ctx.stroke();
  } else if(l.type==='riverfront'){
    ctx.fillStyle='#f59e0b'; for(let i=0;i<7;i++){ ctx.fillRect(x-160+i*46,y-52,32,26); } // market stalls
    ctx.fillStyle='#fdf6e3'; rr(ctx,x-120,y+52,120,26,10); ctx.fill(); rr(ctx,x+40,y+78,140,28,10); ctx.fill();
  } else if(l.type==='park'){
    ctx.fillStyle='#fda4af'; ellipse(ctx,x-70,y+30,26,18); ctx.fill(); ellipse(ctx,x+50,y-40,32,22); ctx.fill(); // play / zoo blobs
  }
  // motijheel towers reuse
  if(l.id==='motijheel'){
    ctx.fillStyle='#93b8dd'; rr(ctx,x-120,y-90,90,150,10); ctx.fill(); ctx.fillStyle='#7aa7d4'; rr(ctx,x+30,y-60,110,130,10); ctx.fill();
    ctx.fillStyle='#8fd8ec'; ellipse(ctx,x,y+78,70,26); ctx.fill();
  }
}

// ---------- dynamic vehicles (top-down, pointing +x) ------------------------
const TRAFFIC_COLORS=['#c0c8d2','#7ea6cf','#e07a5f','#81b29a','#f2cc8f','#a3a3a3','#5b8e7d','#bc4749','#355070','#e9c46a'];
export function trafficSpec(v){
  if(v.kind==='bus') return {len:138,wid:52,color:v.color||'#f97316'};
  if(v.kind==='cng') return {len:58,wid:36,color:'#16a34a'};
  if(v.kind==='rickshaw') return {len:66,wid:38,color:v.color};
  return {len:84,wid:43,color:v.color};
}
function wheel(ctx,x,y,w,h,rimColor){
  ctx.fillStyle='#16181d'; rr(ctx,x-w/2,y-h/2,w,h,5); ctx.fill();
  ctx.fillStyle=rimColor||'#d1d5db'; ellipse(ctx,x,y,Math.min(w,h)*0.32,Math.min(w,h)*0.32); ctx.fill();
}
export function drawVehicle(ctx,v,opts={}){
  const spec=v.spec; const {len,wid,color}=spec;
  const isRick = v.kind==='rickshaw';
  const rim = opts.rimSpoke || '#c8ccd2';
  ctx.save(); ctx.translate(v.x,v.y); ctx.rotate(v.angle||0);
  // shadow
  ctx.fillStyle='rgba(30,35,45,0.28)'; ellipse(ctx,5,7,len*0.48,wid*0.52); ctx.fill();
  if(opts.glow){ ctx.shadowColor=opts.glow; ctx.shadowBlur=26; }
  if(isRick){
    // wheels
    wheel(ctx,len*0.42,0,10,20); wheel(ctx,-len*0.36,-wid/2-3,9,9); wheel(ctx,-len*0.36,wid/2+3,9,9);
    // passenger bench + canopy
    ctx.fillStyle=color||'#e63946'; rr(ctx,-len/2,-wid/2,len*0.58,wid,12); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,0.28)'; for(let i=0;i<4;i++) ctx.fillRect(-len/2+8+i*(len*0.13),-wid/2+3,7,wid-6);
    ctx.fillStyle='#43302b'; rr(ctx,-len*0.1,-wid*0.22,len*0.2,wid*0.44,8); ctx.fill(); // bench seat
    // driver saddle + figure head (outfit colour)
    ctx.fillStyle=opts.driverTop||'#eab308'; ellipse(ctx,len*0.18,0,11,10); ctx.fill();
    ctx.fillStyle=opts.skin||'#c68642'; ellipse(ctx,len*0.2,0,6,6); ctx.fill();
    ctx.strokeStyle='#333'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(len*0.28,0); ctx.lineTo(len/2-4,0); ctx.stroke();
    ctx.restore(); return;
  }
  const isBus=v.kind==='bus', isCng=v.kind==='cng', isMicro=spec.model==='micro';
  // wheels
  wheel(ctx,len*0.33,-wid/2-2,17,9,rim); wheel(ctx,len*0.33,wid/2+2,17,9,rim);
  wheel(ctx,-len*0.33,-wid/2-2,17,9,rim); wheel(ctx,-len*0.33,wid/2+2,17,9,rim);
  // body
  ctx.fillStyle=color; rr(ctx,-len/2,-wid/2,len,wid,wid*0.3); ctx.fill();
  ctx.shadowBlur=0;
  ctx.strokeStyle='rgba(0,0,0,0.22)'; ctx.lineWidth=1.6; rr(ctx,-len/2,-wid/2,len,wid,wid*0.3); ctx.stroke();
  // glass band
  ctx.fillStyle=isBus||isMicro ? 'rgba(35,55,80,0.88)' : 'rgba(45,70,100,0.9)';
  if(isBus){ rr(ctx,-len*0.44,-wid*0.36,len*0.88,wid*0.72,8); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,0.75)'; for(let i=0;i<6;i++) ctx.fillRect(-len*0.38+i*len*0.14,-wid*0.36+3,4,wid*0.72-6);
  } else if(isMicro){ rr(ctx,len*0.18,-wid*0.38,len*0.26,wid*0.76,7); ctx.fill(); rr(ctx,-len*0.36,-wid*0.4,len*0.48,wid*0.8,7); ctx.fillStyle='rgba(255,255,255,0.25)'; ctx.fillRect(-len*0.36,-2,len*0.48,4); }
  else { // sedan / suv / cng glasshouse
    ctx.beginPath(); ctx.moveTo(len*0.34,-wid*0.36); ctx.lineTo(-len*0.28,-wid*0.36); ctx.lineTo(-len*0.38,-wid*0.22); ctx.lineTo(-len*0.38,wid*0.22); ctx.lineTo(-len*0.28,wid*0.36); ctx.lineTo(len*0.34,wid*0.36); ctx.closePath(); ctx.fill();
    ctx.fillStyle=color; rr(ctx,-len*0.2,-wid*0.34,len*0.34,wid*0.68,8); ctx.fill(); // roof
    if(!isCng){ ctx.fillStyle='rgba(20,30,45,0.85)'; rr(ctx,-len*0.08,-wid*0.2,len*0.15,wid*0.4,5); ctx.fill(); } // sunroof
  }
  if(isCng){ ctx.fillStyle='#fef08a'; rr(ctx,-len*0.3,-wid*0.4,len*0.5,wid*0.8,8); ctx.fill(); ctx.fillStyle='#14532d'; rr(ctx,-len*0.3,-wid*0.4,len*0.5,wid*0.3,8); ctx.fill(); }
  // hood / trunk shading
  ctx.fillStyle='rgba(255,255,255,0.20)'; rr(ctx,len*0.36,-wid*0.34,len*0.11,wid*0.68,6); ctx.fill();
  // decals (player)
  if(opts.decal==='stripe'){ ctx.fillStyle='rgba(255,255,255,0.85)'; ctx.fillRect(-len/2+6,-4.5,len-12,4); ctx.fillRect(-len/2+6,1,len-12,4); ctx.fillStyle='rgba(0,0,0,0.5)'; }
  if(opts.decal==='flag'){ ctx.fillStyle='#006a4e'; ctx.fillRect(-len*0.22,-wid*0.3,len*0.44,wid*0.6); ctx.fillStyle='#f42a41'; ellipse(ctx,len*0.02,0,wid*0.17,wid*0.17); ctx.fill(); }
  if(opts.decal==='gold'){ ctx.strokeStyle='#e5b83b'; ctx.lineWidth=3; rr(ctx,-len/2+5,-wid/2+5,len-10,wid-10,wid*0.24); ctx.stroke(); }
  if(opts.decal==='check'){ ctx.fillStyle='#111827'; for(let x=-len/2+8;x<len/2-10;x+=12){ ctx.fillRect(x,-wid/2+2,6,6); ctx.fillRect(x+6,-wid/2+8,6,6); ctx.fillRect(x,-wid/2+8,6,6); ctx.fillRect(x,wid/2-8,6,6); ctx.fillRect(x+6,wid/2-2,6,6);} }
  // spoiler
  if(opts.isPlayer && (spec.model==='sedan'||spec.model==='suv')){ ctx.fillStyle='#22262e'; rr(ctx,-len/2-3,-wid*0.42,9,wid*0.84,4); ctx.fill(); }
  // lights
  ctx.fillStyle='#fff7cc'; ellipse(ctx,len/2-2,-wid*0.3,5,6); ctx.fill(); ellipse(ctx,len/2-2,wid*0.3,5,6); ctx.fill();
  ctx.fillStyle='#ef4444'; ctx.fillRect(-len/2+1,-wid*0.36,5,9); ctx.fillRect(-len/2+1,wid*0.28,5,9);
  ctx.shadowBlur=0;
  // driver head (right-hand drive = player's right = +y when pointing +x)
  if(opts.showDriver && !isBus && !isMicro){
    const dx=len*0.1, dy=wid*0.17;
    ctx.fillStyle=opts.driverTop||'#f8fafc'; ellipse(ctx,dx-6,dy,10,11); ctx.fill(); // shoulders / outfit
    ctx.fillStyle=opts.skin||'#c68642'; ellipse(ctx,dx,dy,8,8); ctx.fill();
    if(opts.headwear==='cap-bd'){ ctx.fillStyle='#006a4e'; ctx.beginPath(); ctx.arc(dx,dy,8,Math.PI*0.9,Math.PI*2.05); ctx.fill(); ctx.fillStyle='#f42a41'; ellipse(ctx,dx,dy-6,3,3); ctx.fill(); }
    else if(opts.headwear==='cap'){ ctx.fillStyle='#334155'; ctx.beginPath(); ctx.arc(dx,dy,8,Math.PI*0.9,Math.PI*2.05); ctx.fill(); }
    else if(opts.headwear==='tupi'){ ctx.fillStyle='#f8fafc'; ellipse(ctx,dx,dy,7.5,7.5); ctx.fill(); ctx.strokeStyle='#cbd5e1'; ctx.beginPath(); ctx.arc(dx,dy,5,0,7); ctx.stroke(); }
    else if(opts.headwear==='scarf'){ ctx.fillStyle=outfitById(opts.outfitId||'kurti').top; ellipse(ctx,dx,dy,9.5,9.5); ctx.fill(); ctx.fillStyle=opts.skin||'#c68642'; ellipse(ctx,dx,dy,6.5,6); ctx.fill(); }
    else if(opts.headwear==='gamcha'){ ctx.fillStyle='#dc2626'; ctx.fillRect(dx-8,dy-3,16,5); }
    else { ctx.fillStyle=opts.hair||'#2b211b'; ctx.beginPath(); ctx.arc(dx,dy,8,Math.PI*1.05,Math.PI*2.0); ctx.fill(); } // hair back
  }
  ctx.restore();
}
export { TRAFFIC_COLORS };
