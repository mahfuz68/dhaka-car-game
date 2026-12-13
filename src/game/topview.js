// Previous top-down ("satellite") view — kept as an alternative camera.
import {drawWorld, drawVehicle, drawPersonTop, rr, circle} from './draw.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b,c,d)=>Math.hypot(a-c,b-d);

export function renderTop(ctx,W,H,g,cfg,opts={}){
  const p=g.player, t=g.t||0;
  const camX=clamp(p.x-W/2,0,Math.max(0,3400-W)), camY=clamp(p.y-H/2,0,Math.max(0,3400-H));
  ctx.save();ctx.translate(-camX,-camY);
  drawWorld(ctx,{x:camX,y:camY,w:W,h:H},t);
  const m=g.mission;
  if(m&&opts.showMission){
    const tx=m.stage==='pickup'?m.px:m.dest.x, ty=m.stage==='pickup'?m.py:m.dest.y;
    const bob=Math.sin(t*4)*5, pulse=(t*60)%70;
    ctx.strokeStyle=m.stage==='pickup'?'rgba(245,158,11,.9)':'rgba(22,163,74,.9)';ctx.lineWidth=3;
    circle(ctx,tx,ty,34+pulse*.4);ctx.stroke();
    ctx.fillStyle=m.stage==='pickup'?'#d97706':'#16a34a';
    ctx.beginPath();ctx.moveTo(tx,ty-38+bob);ctx.lineTo(tx+13,ty-24+bob);ctx.lineTo(tx,ty-10+bob);ctx.lineTo(tx-13,ty-24+bob);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff';circle(ctx,tx,ty-23+bob,5);ctx.fill();
    ctx.font='700 11px sans-serif';ctx.textAlign='center';
    const label=m.stage==='pickup'?`🙋 ${m.pickup.name}`:`📍 ${m.dest.name}`;
    const tw=ctx.measureText(label).width+16;ctx.fillStyle='rgba(255,255,255,.92)';rr(ctx,tx-tw/2,ty-66+bob,tw,20,10);ctx.fill();
    ctx.fillStyle='#0f172a';ctx.fillText(label,tx,ty-52+bob);
    if(m.stage==='pickup'||m.stage==='done'){
      const po={...m.style,id:'passenger',hat:'hair',glasses:false,scarf:null,sleeve:m.style.torso};
      drawPersonTop(ctx,m.px,m.py,po,1.15,m.stage==='pickup',t);
      if(m.stage==='pickup'){ctx.fillStyle='#fff';rr(ctx,m.px+14,m.py-48,110,20,10);ctx.fill();ctx.fillStyle='#334155';ctx.font='600 9px sans-serif';ctx.textAlign='center';ctx.fillText(`To ${m.dest.name} →`,m.px+69,m.py-35);}
    }
  }
  for(const tr of (g.traffic||[])){
    if(tr.x===undefined)continue;
    if(tr.x<camX-90||tr.x>camX+W+90||tr.y<camY-90||tr.y>camY+H+90)continue;
    drawVehicle(ctx,{kind:tr.kind,color:tr.color,len:tr.len,wid:tr.wid,decal:tr.decal},tr.x,tr.y,tr.angle||0);
  }
  for(const pt of (g.particles||[])){
    ctx.save();ctx.globalAlpha=Math.max(0,1-pt.t/pt.life);ctx.translate(pt.x,pt.y-pt.t*36);ctx.rotate(pt.rot||0);
    if(pt.dust){ctx.fillStyle='#d6c7a8';circle(ctx,0,0,7);ctx.fill();}
    else{ctx.fillStyle='#16a34a';rr(ctx,-11,-6,22,12,3);ctx.fill();ctx.fillStyle='#bbf7d0';circle(ctx,0,0,4);ctx.fill();}
    ctx.restore();
  }
  ctx.globalAlpha=1;
  drawVehicle(ctx,{...cfg.veh,color:cfg.color,decal:cfg.decal,outfit:cfg.outfit,len:cfg.veh.len,wid:cfg.veh.wid,kind:cfg.veh.kind},p.x,p.y,p.angle);
  if(m&&opts.showMission){
    const tx=m.stage==='pickup'?m.px:m.dest.x, ty=m.stage==='pickup'?m.py:m.dest.y;
    const ang=Math.atan2(ty-p.y,tx-p.x), d=Math.round(dist(p.x,p.y,tx,ty)/10);
    ctx.save();ctx.translate(p.x,p.y-58);ctx.rotate(ang);
    ctx.fillStyle='#f59e0b';ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-6,-8);ctx.lineTo(-2,0);ctx.lineTo(-6,8);ctx.closePath();ctx.fill();ctx.restore();
    ctx.font='800 12px sans-serif';ctx.textAlign='center';const lab=`${d}m`;const lw=ctx.measureText(lab).width+14;
    ctx.fillStyle='rgba(255,255,255,.92)';rr(ctx,p.x-lw/2,p.y-84,lw,19,10);ctx.fill();ctx.fillStyle='#92400e';ctx.fillText(lab,p.x,p.y-70);
  }
  ctx.restore();
}
