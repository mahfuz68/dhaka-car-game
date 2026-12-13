import {ROAD_X, ROAD_Y, SPOTS} from './data.js';

export function hash(a,b){let h=Math.sin(a*127.1+b*311.7)*43758.5453;return h-Math.floor(h);}
export function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
export function circle(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);}
export function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=(n>>16)+amt,g=((n>>8)&255)+amt,b=(n&255)+amt;r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));return `rgb(${r},${g},${b})`;}
const PASTEL=['#fde8d7','#dbeafe','#dcfce7','#fef3c7','#fce7f3','#e0e7ff','#ffedd5','#ecfccb','#ffe4e6','#e2e8f0'];

export const ZONES={
  ramna:{x:1485,y:1085,w:335,h:335,label:'Ramna Park',bn:'রমনা পার্ক'},
  lake:{x:1985,y:1085,w:335,h:335,label:'Hatirjheel Lake',bn:'হাতিরঝিল'},
  parliament:{x:75,y:1585,w:250,h:335,label:'National Parliament',bn:'জাতীয় সংসদ'},
  lalbagh:{x:75,y:2585,w:250,h:335,label:'Lalbagh Fort',bn:'লালবাগ কেল্লা'},
  ahsan:{x:985,y:2585,w:335,h:335,label:'Ahsan Manzil',bn:'আহসান মঞ্জিল'},
  airport:{x:2485,y:75,w:335,h:335,label:'Airport ✈',bn:'বিমানবন্দর'},
  gulshanLake:{x:1985,y:1585,w:335,h:335,label:'Gulshan Lake',bn:'গুলশান লেক'},
};
function inZone(x,y,z,pad=0){return x>z.x-pad&&x<z.x+z.w+pad&&y>z.y-pad&&y<z.y+z.h+pad;}
function nearRoad(x,y,pad=58){
  for(const rx of ROAD_X) if(Math.abs(x-rx)<pad) return true;
  for(const ry of ROAD_Y) if(Math.abs(y-ry)<pad) return true;
  return false;
}
export function fitBuildingRect(cx, cy, rawW, rawH){
  let x0 = cx - rawW / 2, x1 = cx + rawW / 2, y0 = cy - rawH / 2, y1 = cy + rawH / 2;
  const PAD = 72; // 46 road + 12 sidewalk + 14 lawn/tree setback
  for(const rx of ROAD_X){
    if(x1 > rx - PAD && x0 < rx + PAD){
      if(cx < rx) x1 = Math.min(x1, rx - PAD);
      else x0 = Math.max(x0, rx + PAD);
    }
  }
  for(const ry of ROAD_Y){
    if(y1 > ry - PAD && y0 < ry + PAD){
      if(cy < ry) y1 = Math.min(y1, ry - PAD);
      else y0 = Math.max(y0, ry + PAD);
    }
  }
  if(y0 < 1920 && x1 > 2130 && x0 < 2180){
    if(cx < 2155) x1 = Math.min(x1, 2130);
    else x0 = Math.max(x0, 2180);
  }
  if(x1 - x0 < 48 || y1 - y0 < 48) return null;
  return {x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, bw: x1 - x0, bh: y1 - y0};
}
function drawLabel(ctx,x,y,title,bn,color='#0b3d2e'){
  ctx.save();ctx.font='700 13px Inter,system-ui,sans-serif';const w=Math.max(ctx.measureText(title).width,ctx.measureText(bn).width)+18;
  ctx.fillStyle='rgba(255,255,255,.82)';rr(ctx,x-w/2,y,w,30,9);ctx.fill();
  ctx.strokeStyle='rgba(11,61,46,.18)';ctx.lineWidth=1;ctx.stroke();
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x-w/2+9,y+15,3,0,7);ctx.fill();
  ctx.textAlign='center';ctx.fillText(title,x+4,y+14);ctx.font='600 9px sans-serif';ctx.fillStyle='#64748b';ctx.fillText(bn,x+4,y+25);ctx.restore();
}
function tree(ctx,x,y,s=1,seed=0){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.fillStyle='rgba(15,23,42,.14)';circle(ctx,3,5,13);ctx.fill();
  const greens=['#2f9e44','#37b24d','#2b8a3e','#51cf66'];
  ctx.fillStyle=greens[Math.floor(hash(seed,x)*4)%4];circle(ctx,0,0,13);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.18)';circle(ctx,-4,-4,6);ctx.fill();
  ctx.fillStyle='#7c4a2d';circle(ctx,0,0,2.5);ctx.fill();ctx.restore();
}

export function drawWorld(ctx,view,time){
  const {x:vx,y:vy,w:vw,h:vh}=view;
  // ground
  ctx.fillStyle='#dfeccd';ctx.fillRect(vx,vy,vw,vh);
  // subtle ground patches
  for(let gx=Math.floor(vx/340)*340;gx<vx+vw;gx+=340)for(let gy=Math.floor(vy/340)*340;gy<vy+vh;gy+=340){
    if(hash(gx,gy)>.55){ctx.fillStyle=hash(gx*2,gy)>.5?'rgba(187,222,168,.35)':'rgba(255,255,255,.18)';ctx.fillRect(gx,gy,340,340);}
  }
  // Buriganga river (south)
  if(vy+vh>3120){ctx.fillStyle='#7dd3fc';ctx.fillRect(vx,3120,vw,Math.min(vh,vy+vh-3120));
    ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=3;
    for(let i=0;i<5;i++){const yy=3160+i*48,yOff=((time*18+i*90)%220)-110;ctx.beginPath();for(let xx=vx-20;xx<vx+vw+20;xx+=28)ctx.lineTo(xx,yy+Math.sin((xx+yOff)*.03)*4);ctx.stroke();}
    if(vx<3300){ctx.fillStyle='#fef3c7';ctx.save();ctx.translate(900+Math.sin(time*.3)*120,3255);rr(ctx,-34,-10,68,20,9);ctx.fill();ctx.fillStyle='#dc2626';rr(ctx,-10,-20,24,12,4);ctx.fill();ctx.restore();
      ctx.fillStyle='#0c4a6e';ctx.font='700 12px sans-serif';ctx.textAlign='left';if(900>vx&&900<vx+vw)ctx.fillText('বুড়িগঙ্গা নদী  •  Buriganga River',860,3225);}
  }
  // blocks / buildings
  const tile=168;
  for(let ix=Math.floor(vx/tile);ix<Math.ceil((vx+vw)/tile);ix++)for(let iy=Math.floor(vy/tile);iy<Math.ceil((vy+vh)/tile);iy++){
    const cx=ix*tile+tile/2, cy=iy*tile+tile/2; if(cx<0||cy<0||cx>3400||cy>3400)continue;
    if(cy>3080)continue;
    if(inZone(cx,cy,ZONES.ramna,30)||inZone(cx,cy,ZONES.lake,20)||inZone(cx,cy,ZONES.parliament,20)||inZone(cx,cy,ZONES.lalbagh,20)||inZone(cx,cy,ZONES.ahsan,20)||inZone(cx,cy,ZONES.airport,20)||inZone(cx,cy,ZONES.gulshanLake,20))continue;
    if(nearRoad(cx,cy,72))continue;
    const r=hash(ix,iy); if(r<.07){ // small park plot
      ctx.fillStyle='#bfe3a8';rr(ctx,ix*tile+18,iy*tile+18,tile-36,tile-36,14);ctx.fill();
      tree(ctx,cx-28,cy-18,1,ix+iy);tree(ctx,cx+30,cy+22,.85,ix*3+iy);continue;
    }
    const fit=fitBuildingRect(cx,cy,86+hash(ix*3,iy)*54,74+hash(ix,iy*4)*58);
    if(!fit)continue;
    const {x0:bx,y0:by,bw,bh}=fit;
    const col=PASTEL[Math.floor(hash(ix*7,iy*3)*PASTEL.length)];
    ctx.fillStyle='rgba(30,41,59,.16)';rr(ctx,bx+8,by+10,bw,bh,10);ctx.fill();
    ctx.fillStyle=col;rr(ctx,bx,by,bw,bh,10);ctx.fill();
    ctx.strokeStyle='rgba(100,116,139,.25)';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,.5)';rr(ctx,bx+6,by+6,bw-12,14,5);ctx.fill();
    // roof details: water tank + AC
    ctx.fillStyle='#334155';circle(ctx,bx+bw-20,by+20,7);ctx.fill();ctx.fillStyle='#94a3b8';circle(ctx,bx+bw-20,by+20,3);ctx.fill();
    ctx.fillStyle='#cbd5e1';rr(ctx,bx+12,by+bh-22,22,13,3);ctx.fill();
    if(hash(ix*11,iy*5)>.7){ctx.fillStyle='rgba(47,157,244,.25)';rr(ctx,bx+bw/2-16,by+12,32,16,4);ctx.fill();}
    // windows hint edge
    ctx.fillStyle='rgba(71,85,105,.18)';for(let wx=bx+12;wx<bx+bw-10;wx+=18)ctx.fillRect(wx,by+bh-8,8,3);
  }
  // --- special zones ---
  const drawZoneLabel=(z,color)=>{if(z.x+z.w>vx&&z.x<vx+vw&&z.y+z.h>vy&&z.y<vy+vh)drawLabel(ctx,z.x+z.w/2,z.y+18,z.label,z.bn,color);};
  // Ramna Park
  {const z=ZONES.ramna;ctx.fillStyle='#8fd07a';rr(ctx,z.x,z.y,z.w,z.h,24);ctx.fill();
   ctx.strokeStyle='#e7f5d8';ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(z.x+20,z.y+z.h/2);ctx.bezierCurveTo(z.x+120,z.y+80,z.x+220,z.y+z.h-80,z.x+z.w-20,z.y+z.h/2);ctx.stroke();
   ctx.strokeStyle='#a7d8f0';ctx.lineWidth=16;ctx.beginPath();ctx.arc(z.x+150,z.y+180,58,0,7);ctx.stroke();
   for(let i=0;i<16;i++)tree(ctx,z.x+30+hash(i,7)*275,z.y+30+hash(i,11)*275,.9+hash(i,3)*.6,i);
   drawZoneLabel(z,'#15803d');}
  // Hatirjheel + Gulshan lakes
  for(const z of [ZONES.lake,ZONES.gulshanLake]){ctx.fillStyle='#67c7e8';rr(ctx,z.x,z.y,z.w,z.h,36);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=4;for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(z.x+90+i*70,z.y+110+i*45,34,0.3,2.4);ctx.stroke();}
    ctx.fillStyle='#f8fafc';ctx.fillRect(z.x,z.y+z.h/2-12,z.w,24);ctx.fillStyle='#334155';ctx.font='700 10px sans-serif';ctx.textAlign='center';ctx.fillText('BRIDGE',z.x+z.w/2,z.y+z.h/2+4);drawZoneLabel(z,'#0369a1');}
  // Parliament
  {const z=ZONES.parliament;ctx.fillStyle='#b7e3c0';rr(ctx,z.x,z.y,z.w,z.h,20);ctx.fill();
   ctx.fillStyle='#7dd3fc';rr(ctx,z.x+95,z.y+70,140,190,60);ctx.fill();
   ctx.save();ctx.translate(z.x+78,z.y+150);ctx.rotate(.5);ctx.fillStyle='#e8eef7';rr(ctx,-42,-52,84,104,8);ctx.fill();ctx.strokeStyle='#b6c2d9';ctx.stroke();
   ctx.fillStyle='#cbd5e1';for(let i=-1;i<2;i++)ctx.fillRect(-34,i*28-6,68,9);ctx.restore();drawZoneLabel(z,'#6d28d9');}
  // Lalbagh Fort
  {const z=ZONES.lalbagh;ctx.fillStyle='#e9d8b4';rr(ctx,z.x,z.y,z.w,z.h,16);ctx.fill();ctx.strokeStyle='#b45309';ctx.lineWidth=6;rr(ctx,z.x+22,z.y+22,z.w-44,z.h-44,10);ctx.stroke();
   ctx.fillStyle='#d97706';circle(ctx,z.x+62,z.y+62,18);ctx.fill();circle(ctx,z.x+z.w-62,z.y+z.h-62,18);ctx.fill();ctx.fillStyle='#92400e';circle(ctx,z.x+62,z.y+62,8);ctx.fill();circle(ctx,z.x+z.w-62,z.y+z.h-62,8);ctx.fill();drawZoneLabel(z,'#92400e');}
  // Ahsan Manzil (pink palace)
  {const z=ZONES.ahsan;ctx.fillStyle='#fde68a';rr(ctx,z.x,z.y,z.w,z.h,18);ctx.fill();ctx.fillStyle='#f9a8d4';rr(ctx,z.x+55,z.y+85,225,150,14);ctx.fill();
   ctx.fillStyle='#ec4899';ctx.beginPath();ctx.moveTo(z.x+45,z.y+92);ctx.lineTo(z.x+167,z.y+38);ctx.lineTo(z.x+290,z.y+92);ctx.closePath();ctx.fill();
   ctx.fillStyle='#fff';for(let i=0;i<5;i++){rr(ctx,z.x+80+i*42,z.y+125,24,42,6);ctx.fill();}drawZoneLabel(z,'#be185d');}
  // Airport runway
  {const z=ZONES.airport;ctx.fillStyle='#94a3b8';rr(ctx,z.x+18,z.y+105,z.w-36,80,10);ctx.fill();ctx.fillStyle='#fff';for(let x=z.x+36;x<z.x+z.w-40;x+=34)ctx.fillRect(x,z.y+141,18,6);
   ctx.save();ctx.translate(z.x+170,z.y+60);ctx.fillStyle='#f1f5f9';rr(ctx,-58,-11,116,22,11);ctx.fill();ctx.fillStyle='#dc2626';ctx.beginPath();ctx.moveTo(0,-34);ctx.lineTo(16,-10);ctx.lineTo(-16,-10);ctx.closePath();ctx.fill();ctx.restore();drawZoneLabel(z,'#334155');}

  // --- Metro rail (elevated, vertical at x=2155) ---
  if(2155>vx-30&&2155<vx+vw+30&&vy<1900){
    ctx.fillStyle='rgba(30,41,59,.15)';ctx.fillRect(2142,Math.max(vy,0),26,Math.min(1900,vy+vh)-Math.max(vy,0));
    ctx.fillStyle='#e2e8f0';ctx.fillRect(2146,Math.max(vy,0),18,Math.min(1900,vy+vh)-Math.max(vy,0));
    ctx.fillStyle='#94a3b8';for(let y=Math.max(0,Math.floor(vy/150)*150);y<Math.min(1900,vy+vh);y+=150)ctx.fillRect(2134,y,42,16);
    const ty=((time*140)%2100)-100;
    if(ty>vy-120&&ty<vy+vh+120){ctx.fillStyle='#f8fafc';rr(ctx,2140,ty,30,118,12);ctx.fill();ctx.fillStyle='#dc2626';ctx.fillRect(2140,ty+52,30,12);ctx.fillStyle='#334155';for(let wy=ty+12;wy<ty+108;wy+=20)ctx.fillRect(2146,wy,18,9);
      ctx.fillStyle='#0b3d2e';ctx.font='700 9px sans-serif';ctx.textAlign='center';ctx.fillText('METRO',2155,ty-8);}
  }

  // --- Roads ---
  const drawRoadStrip=(x,y,w,h)=>{
    ctx.fillStyle='#cbd5e1';ctx.fillRect(x-10,y-10,w+20,h+20); // sidewalk
    ctx.fillStyle='#46505e';ctx.fillRect(x,y,w,h);
  };
  for(const rx of ROAD_X) if(rx+60>vx&&rx-60<vx+vw) drawRoadStrip(rx-46,vy-10,92,vh+20);
  for(const ry of ROAD_Y) if(ry+60>vy&&ry-60<vy+vh) drawRoadStrip(vx-10,ry-46,vw+20,92);
  // lane dashes
  ctx.fillStyle='rgba(255,255,255,.85)';
  for(const rx of ROAD_X) if(rx>vx&&rx<vx+vw) for(let y=Math.max(0,Math.floor(vy/56)*56);y<vy+vh;y+=56){ if(ROAD_Y.some(ry=>Math.abs(y-ry)<62))continue; ctx.fillRect(rx-2,y,4,26);}
  for(const ry of ROAD_Y) if(ry>vy&&ry<vy+vh) for(let x=Math.max(0,Math.floor(vx/56)*56);x<vx+vw;x+=56){ if(ROAD_X.some(rx=>Math.abs(x-rx)<62))continue; ctx.fillRect(x,ry-2,26,4);}
  // center yellow on main avenues
  ctx.fillStyle='rgba(250,204,21,.65)';
  for(const rx of [1400,2400]) if(rx>vx&&rx<vx+vw) for(let y=Math.floor(vy/56)*56;y<vy+vh;y+=56){if(!ROAD_Y.some(ry=>Math.abs(y-ry)<62))ctx.fillRect(rx-1,y,2,24);}
  // crosswalks
  for(const rx of ROAD_X)for(const ry of ROAD_Y){ if(Math.abs(rx-vx)>vw/2+140||Math.abs(ry-vy)>vh/2+140)continue;
    ctx.fillStyle='rgba(255,255,255,.75)';
    for(let i=-3;i<4;i++){ctx.fillRect(rx-42,ry-58+i*16,16,9);ctx.fillRect(rx+26,ry-58+i*16,16,9);ctx.fillRect(rx-58+i*16,ry-42,9,16);ctx.fillRect(rx-58+i*16,ry+26,9,16);} }
  // roadside trees
  for(const rx of ROAD_X)for(let y=Math.floor(vy/105)*105;y<vy+vh;y+=105){if(ROAD_Y.some(ry=>Math.abs(y-ry)<75))continue;if(hash(rx,y)>.35)tree(ctx,rx-64,y,.8,rx+y);if(hash(rx*2,y)>.4)tree(ctx,rx+64,y+40,.75,rx*2+y);}
  for(const ry of ROAD_Y)for(let x=Math.floor(vx/105)*105;x<vx+vw;x+=105){if(ROAD_X.some(rx=>Math.abs(x-rx)<75))continue;if(hash(x,ry)>.35)tree(ctx,x,ry-64,.8,x+ry);if(hash(x,ry*2)>.4)tree(ctx,x+40,ry+64,.75,x+ry*2);}
  // spot name signs at intersections (subtle)
  ctx.textAlign='center';
  for(const s of SPOTS){ if(s.x<vx-40||s.x>vx+vw+40||s.y<vy-40||s.y>vy+vh+40)continue;
    ctx.save();ctx.translate(s.x+62,s.y-62);ctx.fillStyle='#065f46';rr(ctx,-44,-13,88,24,7);ctx.fill();ctx.fillStyle='#fff';ctx.font='700 10px sans-serif';ctx.fillText(s.name,0,0);ctx.font='9px sans-serif';ctx.fillStyle='#a7f3d0';ctx.fillText(s.bn,0,9);ctx.fillStyle='#374151';ctx.fillRect(-2,11,4,16);ctx.restore(); }
  // out-of-bounds border
  ctx.strokeStyle='rgba(11,61,46,.35)';ctx.lineWidth=8;ctx.strokeRect(4,4,3392,3392);
}

export function drawVehicle(ctx,v,x,y,angle){
  const L=v.len||v.l||66, W=v.wid||v.w||32, kind=v.kind||'sedan', color=v.color||'#f7b731', decal=v.decal||'none', outfit=v.outfit;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  // shadow
  ctx.fillStyle='rgba(15,23,42,.24)';rr(ctx,-L/2+4,-W/2+6,L,W,16);ctx.fill();
  if(decal==='neon'){ctx.shadowColor=color;ctx.shadowBlur=22;}
  // wheels
  ctx.fillStyle='#111827';
  const ww=kind==='bus'?18:13, wh=8;
  [[-L/2+9,-W/2-3],[L/2-9-ww,-W/2-3],[-L/2+9,W/2-3],[L/2-9-ww,W/2-3]].forEach(([wx,wy])=>{rr(ctx,wx,wy,ww,wh,3);ctx.fill();});
  ctx.shadowBlur=0;
  // body
  const bodyGrad=ctx.createLinearGradient(0,-W/2,0,W/2);bodyGrad.addColorStop(0,shade(color.startsWith('#')?color:'#f7b731',28));bodyGrad.addColorStop(.5,color);bodyGrad.addColorStop(1,shade(color.startsWith('#')?color:'#f7b731',-26));
  if(kind==='bus'){
    ctx.fillStyle=bodyGrad;rr(ctx,-L/2,-W/2,L,W,12);ctx.fill();
    ctx.fillStyle='#f8fafc';rr(ctx,-L/2,-W/2,L,13,10);ctx.fill();
    ctx.fillStyle='#0f3b4c';for(let i=0;i<6;i++)rr(ctx,-L/2+10+i*(L-28)/6,-W/2+6,(L-28)/6-4,W-24,4),ctx.fill();
    ctx.fillStyle='#14532d';ctx.font='700 9px sans-serif';ctx.textAlign='center';ctx.fillText('DHAKA CITY BUS',0,W/2-5);
  } else if(kind==='rickshaw'){
    ctx.fillStyle=color;rr(ctx,-L/2,-W/2,L,W,14);ctx.fill();
    // decorated canopy hood
    ctx.fillStyle='#ec4899';rr(ctx,-L/2+4,-W/2+3,L*.48,W-6,10);ctx.fill();
    ctx.fillStyle='#facc15';for(let i=0;i<4;i++){ctx.beginPath();const cx=-L/2+12+i*13;ctx.moveTo(cx,-W/2+5);ctx.lineTo(cx+6,W/2-5);ctx.lineTo(cx+12,-W/2+5);ctx.closePath();ctx.fill();}
    ctx.fillStyle='#fef3c7';rr(ctx,2,-W/2+5,L/2-10,W-10,8);ctx.fill();
    ctx.fillStyle='#92400e';circle(ctx,L/2-10,0,6);ctx.fill(); // seat hint front? driver back
  } else if(kind==='cng'){
    ctx.fillStyle=bodyGrad;rr(ctx,-L/2,-W/2,L,W,14);ctx.fill();
    ctx.fillStyle='#fef9c3';rr(ctx,-L/2+5,-W/2+4,L-16,W-8,9);ctx.fill(); // canopy interior pale
    ctx.fillStyle=shade(color,10);rr(ctx,-L/2+4,-W/2+3,L*.62,W-6,10);ctx.fill(); // canopy roof
    ctx.fillStyle='rgba(255,255,255,.65)';rr(ctx,-L/2+8,-W/2+6,28,6,3);ctx.fill();
    // driver torso visible at front-right seat
    if(outfit){ctx.fillStyle=outfit.torso;circle(ctx,L/2-14,-5,7);ctx.fill();ctx.fillStyle=outfit.skin;circle(ctx,L/2-10,-5,4);ctx.fill();}
    ctx.fillStyle='#111827';rr(ctx,L/2-5,-W/2+4,5,8,2);ctx.fill();rr(ctx,L/2-5,W/2-12,5,8,2);ctx.fill();
  } else {
    const isMicro=kind==='micro';
    ctx.fillStyle=bodyGrad;rr(ctx,-L/2,-W/2,L,W,isMicro?9:15);ctx.fill();
    // windshield (front +x)
    ctx.fillStyle='#123845';rr(ctx,L/2-(isMicro?16:20),-W/2+5,12,W-10,6);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.35)';rr(ctx,L/2-(isMicro?16:20),-W/2+8,4,W-16,2);ctx.fill();
    // roof / cabin
    ctx.fillStyle=shade(color.startsWith('#')?color:'#ccc', isMicro?6:-8);
    if(isMicro){rr(ctx,-L/2+8,-W/2+5,L-26,W-10,7);ctx.fill();ctx.fillStyle='#123845';for(let i=0;i<4;i++)rr(ctx,-L/2+14+i*16,-W/2+8,12,W-16,3),ctx.fill();}
    else {rr(ctx,-L/4,-W/2+5,L/2-4,W-10,9);ctx.fill();
      ctx.fillStyle='#123845';rr(ctx,-L/4+4,-W/2+8,L/2-12,7,3);ctx.fill();rr(ctx,-L/4+4,W/2-15,L/2-12,7,3);ctx.fill();rr(ctx,L/4-8,-W/2+8,7,W-16,3);ctx.fill();}
    // driver head under windshield for sedan/taxi
    if(outfit&&(kind==='sedan'||kind==='taxi'||kind==='art')){ctx.fillStyle=outfit.skin;circle(ctx,L/4+2,-6,5);ctx.fill();}
    // decals
    if(decal==='stripe'){ctx.fillStyle='#111827';ctx.fillRect(-L/2+4,-3,L-8,6);ctx.fillStyle='#fff';ctx.fillRect(-L/2+4,-1,L-8,2);}
    if(decal==='flag'){ctx.fillStyle='#006a4e';rr(ctx,-L/2+6,-W/2+3,20,12,3);ctx.fill();ctx.fillStyle='#f42a41';circle(ctx,-L/2+17,-W/2+9,4);ctx.fill();}
    if(decal==='rickshaw'||kind==='art'){
      const cols=['#ec4899','#f59e0b','#06b6d4','#84cc16','#a855f7'];
      for(let i=0;i<5;i++){ctx.fillStyle=cols[i];circle(ctx,-L/2+10+i*11,W/2-7,4);ctx.fill();ctx.beginPath();ctx.moveTo(-L/2+6+i*12,-W/2+6);ctx.lineTo(-L/2+11+i*12,-W/2+13);ctx.lineTo(-L/2+16+i*12,-W/2+6);ctx.closePath();ctx.fill();}
      ctx.fillStyle='#166534';ctx.font='700 8px sans-serif';ctx.textAlign='center';ctx.fillText('✿ DHAKA ART ✿',-6,-W/2+11);
    }
    if(kind==='taxi'){ctx.fillStyle='#111827';rr(ctx,-11,-6,22,12,4);ctx.fill();ctx.fillStyle='#f7b731';ctx.font='700 8px sans-serif';ctx.textAlign='center';ctx.fillText('TAXI',0,3);}
  }
  // headlights / taillights
  ctx.fillStyle='#fef9c3';rr(ctx,L/2-4,-W/2+5,5,8,2);ctx.fill();rr(ctx,L/2-4,W/2-13,5,8,2);ctx.fill();
  ctx.fillStyle='#ef4444';rr(ctx,-L/2-1,-W/2+5,4,8,2);ctx.fill();rr(ctx,-L/2-1,W/2-13,4,8,2);ctx.fill();
  // number plate
  ctx.fillStyle='#f8fafc';rr(ctx,-L/2-2,-6,4,12,2);ctx.fill();ctx.fillStyle='#334155';ctx.fillRect(-L/2-1,-2,2,4);
  ctx.restore();
}

export function drawPersonTop(ctx,x,y,outfit,scale=1,wave=false,time=0){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.fillStyle='rgba(15,23,42,.22)';circle(ctx,2,3,11);ctx.fill();
  // legs/shoes
  ctx.fillStyle='#334155';rr(ctx,-8,4,6,10,3);ctx.fill();rr(ctx,2,4,6,10,3);ctx.fill();
  // torso (outfit)
  ctx.fillStyle=outfit.torso;rr(ctx,-10,-8,20,16,7);ctx.fill();
  // arms
  ctx.strokeStyle=outfit.sleeve||outfit.torso;ctx.lineWidth=5;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-9,-4);ctx.lineTo(wave?-15:-13, wave?-12:7);ctx.stroke();
  ctx.beginPath();ctx.moveTo(9,-4);ctx.lineTo(15,wave?7:-12+Math.sin(time*6)*2);ctx.stroke();
  if(outfit.scarf){ctx.strokeStyle=outfit.scarf;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-7,-8);ctx.lineTo(7,-8);ctx.stroke();}
  // head
  ctx.fillStyle=outfit.skin;circle(ctx,0,-12,8);ctx.fill();
  if(outfit.hat==='cap'||outfit.hat==='cap-green'){ctx.fillStyle=outfit.hat==='cap-green'?'#16a34a':'#facc15';ctx.beginPath();ctx.arc(0,-13,8,Math.PI,0);ctx.fill();ctx.fillRect(-9,-14,18,3);}
  else if(outfit.hat==='topi'){ctx.fillStyle='#fff';rr(ctx,-7,-20,14,7,3);ctx.fill();ctx.strokeStyle='#cbd5e1';ctx.stroke();}
  else {ctx.fillStyle='#1f2937';ctx.beginPath();ctx.arc(0,-14,7.5,Math.PI,0);ctx.fill();}
  if(outfit.glasses){ctx.fillStyle='#111827';rr(ctx,-7,-13,6,4,2);ctx.fill();rr(ctx,1,-13,6,4,2);ctx.fill();}
  ctx.restore();
}

// Front-facing character for garage preview — clean, friendly illustration
export function drawPersonFront(ctx,x,y,s,outfit){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.fillStyle='rgba(15,23,42,.15)';circle(ctx,0,86,52);ctx.fill();
  // legs
  ctx.fillStyle='#334155';rr(ctx,-24,42,18,44,8);ctx.fill();rr(ctx,6,42,18,44,8);ctx.fill();
  ctx.fillStyle='#111827';rr(ctx,-27,82,22,9,4);ctx.fill();rr(ctx,5,82,22,9,4);ctx.fill();
  // torso / panjabi / kurta
  const long = outfit.id==='panjabi'||outfit.id==='artist';
  ctx.fillStyle=outfit.torso;
  if(long){ctx.beginPath();ctx.moveTo(-30,-38);ctx.lineTo(30,-38);ctx.lineTo(38,52);ctx.lineTo(-38,52);ctx.closePath();ctx.fill();}
  else {rr(ctx,-31,-38,62,82,14);ctx.fill();}
  // arms
  ctx.strokeStyle=outfit.sleeve;ctx.lineWidth=15;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-28,-28);ctx.lineTo(-42,22);ctx.stroke();
  ctx.beginPath();ctx.moveTo(28,-28);ctx.lineTo(42,22);ctx.stroke();
  ctx.fillStyle=outfit.skin;circle(ctx,-44,26,8);ctx.fill();circle(ctx,44,26,8);ctx.fill();
  // buttons / collar
  ctx.fillStyle='rgba(255,255,255,.85)';for(let i=0;i<3;i++)circle(ctx,0,-18+i*16,2.5),ctx.fill();
  if(outfit.scarf){ // gamcha around neck
    ctx.save();ctx.rotate(-.35);ctx.fillStyle=outfit.scarf;rr(ctx,-26,-48,52,13,6);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.7)';for(let i=0;i<4;i++)ctx.fillRect(-20+i*12,-48,4,13);ctx.restore();
    ctx.fillStyle=outfit.scarf;rr(ctx,18,-40,11,30,5);ctx.fill();
  }
  if(outfit.id==='hero'){ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(-31,-8,62,8);ctx.fillRect(-31,18,62,8);}
  // head
  ctx.fillStyle=outfit.skin;circle(ctx,0,-64,27);ctx.fill();
  // ears
  ctx.fillStyle=outfit.skin;circle(ctx,-26,-62,6);ctx.fill();circle(ctx,26,-62,6);ctx.fill();
  if(outfit.hat==='cap'||outfit.hat==='cap-green'){ctx.fillStyle=outfit.hat==='cap-green'?'#16a34a':'#facc15';ctx.beginPath();ctx.arc(0,-70,27,Math.PI,0);ctx.fill();ctx.fillRect(-30,-72,60,7);ctx.fillStyle='#dc2626';if(outfit.hat==='cap-green')circle(ctx,0,-82,5),ctx.fill();}
  else if(outfit.hat==='topi'){ctx.fillStyle='#fff';rr(ctx,-22,-100,44,24,8);ctx.fill();ctx.strokeStyle='#cbd5e1';ctx.strokeRect(-22,-100,44,24);ctx.fillStyle='#14b8a6';ctx.fillRect(-22,-84,44,4);}
  else {ctx.fillStyle='#1f2937';ctx.beginPath();ctx.arc(0,-68,26,Math.PI*.95,Math.PI*2.05);ctx.fill();rr(ctx,-26,-72,10,22,5);ctx.fill();rr(ctx,16,-72,10,22,5);ctx.fill();}
  if(outfit.glasses){ctx.fillStyle='#111827';rr(ctx,-20,-68,17,11,5);ctx.fill();rr(ctx,3,-68,17,11,5);ctx.fill();ctx.fillRect(-3,-64,6,3);ctx.fillStyle='rgba(255,255,255,.5)';ctx.fillRect(-16,-66,6,3);ctx.fillRect(7,-66,6,3);}
  else {ctx.fillStyle='#111827';circle(ctx,-10,-64,3);ctx.fill();circle(ctx,10,-64,3);ctx.fill();}
  // smile
  ctx.strokeStyle='#7c2d12';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-52,10,.15*Math.PI,.85*Math.PI);ctx.stroke();
  ctx.fillStyle='rgba(244,114,182,.35)';circle(ctx,-16,-52,6);ctx.fill();circle(ctx,16,-52,6);ctx.fill();
  ctx.restore();
}
