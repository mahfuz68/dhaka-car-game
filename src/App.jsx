import React, { useEffect, useRef, useState, useCallback } from 'react';
import './App.css';
import { WORLD_W, WORLD_H, ROAD_W, V_ROADS, H_ROADS, ROAD_NAMES_V, ROAD_NAMES_H, LANDMARKS, generateWorld, spawnCoins, mulberry32, clamp, onRoad } from './game/world.js';
import { buildStaticMap, drawVehicle, trafficSpec, TRAFFIC_COLORS, rr } from './game/render.js';
import { DEFAULT_FIT, carById, colorById, outfitById, RIMS, SKIN_TONES } from './game/outfits.js';
import Garage from './components/Garage.jsx';
import { CarSidePreview, DriverAvatar } from './components/Previews.jsx';
import { renderStreet, createCamera, project } from './game/streetview.js';

const wrapAngle=a=>{while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a;};
const lerpAngle=(a,b,t)=>a+wrapAngle(b-a)*clamp(t,0,1);
const loadFit=()=>{try{const s=localStorage.getItem('dhaka-drift-fit');return s?{...DEFAULT_FIT,...JSON.parse(s)}:DEFAULT_FIT;}catch{return DEFAULT_FIT;}};

function makeTraffic(rnd){
  const arr=[];
  const kinds=[...Array(22).fill('car'),...Array(8).fill('rickshaw'),...Array(6).fill('cng'),...Array(4).fill('bus')];
  for(const kind of kinds){
    const vertical=rnd()<0.5;
    const dirSign=rnd()<0.5?1:-1;
    const roadVal=vertical?V_ROADS[Math.floor(rnd()*V_ROADS.length)]:H_ROADS[Math.floor(rnd()*H_ROADS.length)];
    const along=rnd()*(vertical?WORLD_H:WORLD_W);
    const lane= kind==='rickshaw'?24:32;
    const v={kind, speedBase: kind==='rickshaw'?52+rnd()*22:kind==='bus'?78+rnd()*25:kind==='cng'?105+rnd()*35:105+rnd()*65,
      dir: vertical?{x:0,y:dirSign}:{x:dirSign,y:0}, vertical, roadVal, lane, lastCross:-999, color: kind==='car'?TRAFFIC_COLORS[Math.floor(rnd()*TRAFFIC_COLORS.length)]:kind==='rickshaw'?['#e63946','#2a9d8f','#f4a261','#4361ee','#e76f51'][Math.floor(rnd()*5)]:kind==='bus'?(rnd()<0.5?'#16a34a':'#f97316'):'#16a34a'};
    if(vertical){ v.x=roadVal+(dirSign>0?lane:-lane); v.y=along; }
    else { v.y=roadVal+(dirSign>0?-lane:lane); v.x=along; } // left-hand traffic (Bangladesh)
    if(!vertical) v.y=roadVal+(v.dir.x>0?-lane:lane);
    if(vertical) v.x=roadVal+(v.dir.y>0?lane:-lane);
    v.angle=Math.atan2(v.dir.y,v.dir.x); v.spec=trafficSpec(v); v.cool=0; arr.push(v);
  }
  return arr;
}

export default function App(){
  const canvasRef=useRef(null), miniRef=useRef(null), joyKnobRef=useRef(null);
  const G=useRef(null); // mutable game state
  const keysRef=useRef({}); const touchRef=useRef({steer:0,gas:0,btnGas:false,btnBrake:false});
  const audioRef=useRef(null); const fitRef=useRef(null);
  const [fit,setFit]=useState(loadFit);
  const [screen,setScreen]=useState('menu'); // menu | playing | paused
  const [garage,setGarage]=useState(false);
  const [view,setView]=useState(()=>{try{return localStorage.getItem('dhaka-drift-view')==='top'?'top':'street';}catch{return 'street';}});
  const [muted,setMuted]=useState(false);
  const [help,setHelp]=useState(false);
  const [toast,setToast]=useState(null);
  const [best,setBest]=useState(()=>{try{return +localStorage.getItem('dhaka-best')||0;}catch{return 0;}});
  const [hud,setHud]=useState({speed:0,taka:0,damage:0,deliveries:0,missionName:'',missionBn:'',dist:0,rel:0,time:0,timeMax:150,gear:'D',offroad:false});
  const screenRef=useRef(screen); screenRef.current=screen;
  const garageRef=useRef(garage); garageRef.current=garage;
  const viewRef=useRef(view); viewRef.current=view;
  const mutedRef=useRef(muted); mutedRef.current=muted;
  fitRef.current=fit;
  useEffect(()=>{try{localStorage.setItem('dhaka-drift-fit',JSON.stringify(fit));}catch{}},[fit]);
  useEffect(()=>{try{localStorage.setItem('dhaka-drift-view',view);}catch{}},[view]);
  useEffect(()=>{if(hud.deliveries>best){setBest(hud.deliveries);try{localStorage.setItem('dhaka-best',hud.deliveries);}catch{}}},[hud.deliveries]); // eslint-disable-line

  const showToast=useCallback((title,sub='',tone='ok')=>{
    setToast({title,sub,tone,id:Date.now()});
  },[]);
  const toggleView=useCallback(()=>{
    setView(v=>{
      const next=v==='street'?'top':'street';
      if(screenRef.current==='playing') showToast(next==='street'?'🛣 Street view':'🛰 Top-down view','Press V anytime to switch camera.');
      return next;
    });
  },[showToast]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),3800);return ()=>clearTimeout(t);},[toast]);

  // ---- audio (synthesised, no assets) ----
  const ensureAudio=useCallback(()=>{
    if(audioRef.current) { if(audioRef.current.ctx.state==='suspended') audioRef.current.ctx.resume(); return audioRef.current; }
    try{
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      const osc=ctx.createOscillator(); osc.type='sawtooth'; osc.frequency.value=55;
      const filt=ctx.createBiquadFilter(); filt.type='lowpass'; filt.frequency.value=420;
      const gain=ctx.createGain(); gain.gain.value=0;
      osc.connect(filt).connect(gain).connect(ctx.destination); osc.start();
      audioRef.current={ctx,osc,gain}; return audioRef.current;
    }catch{return null;}
  },[]);
  const beep=useCallback((freq,dur=0.12,type='sine',vol=0.16,when=0)=>{
    const a=audioRef.current; if(!a||mutedRef.current) return;
    const t=a.ctx.currentTime+when, o=a.ctx.createOscillator(), g=a.ctx.createGain();
    o.type=type; o.frequency.value=freq; g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g).connect(a.ctx.destination); o.start(t); o.stop(t+dur+0.02);
  },[]);
  const honk=useCallback(()=>{ensureAudio(); beep(370,0.22,'square',0.14); beep(440,0.22,'square',0.10,0.01);},[beep,ensureAudio]);

  const pickMission=useCallback((g,excludeId)=>{
    let cands=LANDMARKS.filter(l=>l.id!==excludeId && Math.hypot(l.x-g.player.x,l.y-g.player.y)>750);
    if(!cands.length) cands=LANDMARKS.filter(l=>l.id!==excludeId);
    const t=cands[Math.floor(Math.random()*cands.length)];
    g.mission={landmark:t,x:t.x,y:t.y,time:150,timeMax:150,startDist:Math.hypot(t.x-g.player.x,t.y-g.player.y)};
  },[]);

  const resetMatch=useCallback((keepScore=false)=>{
    const g=G.current; if(!g) return;
    g.player={x:2720,y:830,angle:Math.PI,vx:0,vy:0,cool:0};
    g.cam={x:2720,y:830,zoom:1,shake:0}; g.time=0;
    if(!keepScore){ g.taka=500; g.deliveries=0; g.damage=0; }
    g.particles=[]; g.floaters=[]; g.skids=[];
    pickMission(g,null);
  },[pickMission]);

  const startPlay=useCallback(()=>{
    ensureAudio(); resetMatch(false); setScreen('playing'); setGarage(false);
    showToast('Delivery route ready','Follow the pink beacon to the landmark. Drive safe — Dhaka traffic is real! 🚗');
  },[ensureAudio,resetMatch,showToast]);

  // ---- main loop ----
  useEffect(()=>{
    const canvas=canvasRef.current; if(!canvas) return;
    const rnd=mulberry32(987654);
    const world=generateWorld();
    const staticCanvas=buildStaticMap(world);
    const g=G.current={
      world, staticCanvas, coins:spawnCoins(rnd,90), traffic:makeTraffic(rnd),
      player:{x:2720,y:830,angle:Math.PI,vx:0,vy:0,cool:0}, cam:{x:2720,y:830,zoom:0.6,shake:0},
      taka:500, deliveries:0, damage:0, particles:[], floaters:[], skids:[], skidPrev:{},
      mission:null, time:0, attractT:0, hudT:0, tourIdx:0,
    };
    pickMission(g,'gulshan');
    const q=new URLSearchParams(window.location.search);
    if(q.has('autostart')) setTimeout(()=>{ if(screenRef.current==='menu') setScreen('playing'); },400);
    if(q.has('garage')) setTimeout(()=>setGarage(true),500);

    const ctx=canvas.getContext('2d');
    let raf=0, last=performance.now(), W=0,H=0,DPR=1;
    const resize=()=>{ DPR=Math.min(window.devicePixelRatio||1,2); W=window.innerWidth; H=window.innerHeight; canvas.width=W*DPR; canvas.height=H*DPR; canvas.style.width=W+'px'; canvas.style.height=H+'px'; };
    resize(); window.addEventListener('resize',resize);

    const burst=(x,y,color,n=16,text)=>{
      for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2,s=40+Math.random()*170; g.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-40,life:0,max:0.7+Math.random()*0.7,color,size:2.5+Math.random()*4}); }
      if(text) g.floaters.push({x,y:y-24,text,life:0,color:color||'#0f766e'});
    };

    const stepTraffic=(dt)=>{
      for(const v of g.traffic){
        let sp=v.speedBase;
        const p=g.player, dx=p.x-v.x, dy=p.y-v.y, d=Math.hypot(dx,dy);
        if(d<110 && Math.abs(wrapAngle(Math.atan2(dy,dx)-v.angle))<0.6) sp*=0.25;
        if(v.cool>0)v.cool-=dt;
        v.x+=v.dir.x*sp*dt; v.y+=v.dir.y*sp*dt;
        if(v.dir.x!==0){ const targetY=v.roadVal+(v.dir.x>0?-v.lane:v.lane); v.y+=(targetY-v.y)*Math.min(1,dt*2.5); }
        else { const targetX=v.roadVal+(v.dir.y>0?v.lane:-v.lane); v.x+=(targetX-v.x)*Math.min(1,dt*2.5); }
        v.angle=lerpAngle(v.angle,Math.atan2(v.dir.y,v.dir.x),dt*5);
        const cross=v.dir.x!==0?V_ROADS:H_ROADS;
        const pos=v.dir.x!==0?v.x:v.y;
        for(const cr of cross){
          if(Math.abs(pos-cr)<Math.max(7,sp*dt*0.7) && g.time-v.lastCross>1.2){
            v.lastCross=g.time;
            if(Math.random()<0.42){
              const turnSign=Math.random()<0.5?1:-1;
              if(v.dir.x!==0){ v.dir={x:0,y:turnSign}; v.roadVal=cr; }
              else { v.dir={x:turnSign,y:0}; v.roadVal=cr; }
              const lane=v.lane;
              if(v.dir.x!==0) v.y=v.roadVal+(v.dir.x>0?-lane:lane);
              else v.x=v.roadVal+(v.dir.y>0?lane:-lane);
            }
            break;
          }
        }
        if(v.x<60||v.x>WORLD_W-60||v.y<60||v.y>WORLD_H-60){ v.dir={x:-v.dir.x,y:-v.dir.y}; v.x=clamp(v.x,70,WORLD_W-70); v.y=clamp(v.y,70,WORLD_H-70); if(v.dir.x!==0)v.y=v.roadVal+(v.dir.x>0?-v.lane:v.lane); else v.x=v.roadVal+(v.dir.y>0?v.lane:-v.lane); }
        v.spec=trafficSpec(v);
      }
    };

    const updatePlayer=(dt)=>{
      const p=g.player, model=carById(fitRef.current.carModel);
      const k=keysRef.current, t=touchRef.current;
      const up=k.up||k.ArrowUp||k.w||t.btnGas||t.gas>0.35;
      const down=k.down||k.ArrowDown||k.s||t.btnBrake||t.gas<-0.35;
      const left=k.left||k.ArrowLeft||k.a||t.steer<-0.3;
      const right=k.right||k.ArrowRight||k.d||t.steer>0.3;
      const hand=k[' ']||k.Space;
      const fx=Math.cos(p.angle), fy=Math.sin(p.angle), rx=-Math.sin(p.angle), ry=Math.cos(p.angle);
      let vf=p.vx*fx+p.vy*fy, vr=p.vx*rx+p.vy*ry;
      const topPx=model.top*2.55, off=!onRoad(p.x,p.y);
      if(up) vf+=model.accel*dt*(1-Math.max(0,vf)/ (topPx*1.15));
      if(down){ if(vf>15) vf-=900*dt; else vf-=260*dt; }
      const steerIn=(left?-1:0)+(right?1:0)+(t.steer?clamp(t.steer,-1,1):0);
      const steerClamped=clamp(steerIn,-1,1);
      g.steer=(g.steer||0)+(steerClamped-(g.steer||0))*Math.min(1,dt*8);
      g.braking=!!(down||hand);
      if(Math.abs(vf)>8) p.angle+=steerClamped*dt*(hand?2.5:1.9)*clamp(Math.abs(vf)/160,0,1)*(vf>=0?1:-1)*(model.id==='rickshaw'?1.35:1);
      const grip=hand?model.grip*0.22:model.grip;
      vr*=Math.exp(-grip*dt);
      vf*=Math.exp(-(up||down?0.25:0.9)*dt);
      if(off){ vf*=Math.exp(-1.6*dt); vr*=Math.exp(-2*dt); if(Math.abs(vf)>120&&Math.random()<0.35) g.particles.push({x:p.x-fx*30,y:p.y-fy*30,vx:(Math.random()-0.5)*40,vy:(Math.random()-0.5)*40,life:0,max:0.6,color:'rgba(150,130,90,0.7)',size:4+Math.random()*5}); }
      vf=clamp(vf,-topPx*0.38,topPx);
      p.vx=fx*vf+rx*vr; p.vy=fy*vf+ry*vr;
      p.x=clamp(p.x+p.vx*dt,36,WORLD_W-36); p.y=clamp(p.y+p.vy*dt,36,WORLD_H-36);
      p.speed=Math.hypot(p.vx,p.vy); p.vf=vf; p.vr=vr; p.offroad=off;
      if((hand&&p.speed>140)||Math.abs(vr)>85){
        for(const side of [-1,1]){
          const wx=p.x-fx*model.len*0.33+rx*side*model.wid*0.42, wy=p.y-fy*model.len*0.33+ry*side*model.wid*0.42;
          const prev=g.skidPrev[side];
          if(prev&&Math.hypot(wx-prev.x,wy-prev.y)<60) g.skids.push({x1:prev.x,y1:prev.y,x2:wx,y2:wy,life:1});
          g.skidPrev[side]={x:wx,y:wy};
        }
        if(g.skids.length>600) g.skids.splice(0,g.skids.length-600);
      } else g.skidPrev={};
      if(p.cool>0)p.cool-=dt;
      const rad=Math.min(model.len,model.wid)*0.48;
      for(const b of g.world.blockers){
        if(p.x<b.x-60||p.x>b.x+b.w+60||p.y<b.y-60||p.y>b.y+b.h+60) continue;
        const cx=clamp(p.x,b.x,b.x+b.w), cy=clamp(p.y,b.y,b.y+b.h), ddx=p.x-cx, ddy=p.y-cy, dd=Math.hypot(ddx,ddy);
        if(dd<rad){
          const impact=p.speed;
          if(dd>0.01){ p.x=cx+ddx/dd*rad; p.y=cy+ddy/dd*rad; } else { p.x+=rad; }
          if(dd>0){ p.vx*=0.35; p.vy*=0.35; }
          if(impact>190&&p.cool<=0){ p.cool=1; g.damage=clamp(g.damage+impact/45,0,100); g.cam.shake=Math.min(14,impact/22); burst(p.x,p.y,'#f59e0b',10,'OUCH!'); beep(90,0.2,'sawtooth',0.2); }
          else if(impact>90&&p.cool<=0){ p.cool=0.6; g.cam.shake=Math.max(g.cam.shake,4); beep(140,0.1,'square',0.08); }
        }
      }
      for(const v of g.traffic){
        const d=Math.hypot(p.x-v.x,p.y-v.y), rr2=rad+Math.min(v.spec.len,v.spec.wid)*0.42;
        if(d<rr2&&p.cool<=0){
          p.cool=0.9; const impact=p.speed; g.damage=clamp(g.damage+impact/38,0,100); g.cam.shake=9; burst(p.x,p.y,'#ef4444',14,'Bump!');
          p.vx*=-0.25; p.vy*=-0.25; p.x+=(p.x-v.x)/(d||1)*14; p.y+=(p.y-v.y)/(d||1)*14; beep(110,0.25,'sawtooth',0.22);
          showToast('Watch out!','Dhaka traffic — use the horn (H) and leave a gap.','warn');
        }
      }
      if(g.damage>=100){ g.damage=0; const cost=Math.min(150,g.taka); g.taka-=cost; burst(p.x,p.y,'#38bdf8',26,`Repaired ৳${cost}`); showToast('Car repaired',`Mechanic charged ৳${cost}. Back on the road!`); beep(520,0.15,'sine',0.15); beep(780,0.2,'sine',0.15,0.12); }
      else if(g.damage>62&&Math.random()<0.12) g.particles.push({x:p.x+fx*30,y:p.y+fy*30,vx:0,vy:-30,life:0,max:0.9,color:'rgba(100,100,110,0.65)',size:6+Math.random()*6});
      for(const c of g.coins){
        if(c.taken){ if(g.time>c.respawnAt){c.taken=false;} continue; }
        if(Math.hypot(p.x-c.x,p.y-c.y)<48){ c.taken=true; c.respawnAt=g.time+7; g.taka+=10; burst(c.x,c.y,'#eab308',10,'+৳10'); beep(880,0.09,'sine',0.12); beep(1320,0.12,'sine',0.1,0.06); }
      }
      const m=g.mission;
      if(m){
        m.time-=dt;
        const md=Math.hypot(m.x-p.x,m.y-p.y);
        if(md<145){
          const reward=180+Math.round(m.startDist/9);
          g.taka+=reward; g.deliveries++;
          burst(m.x,m.y,'#16a34a',34,`Delivered! +৳${reward}`); burst(p.x,p.y,'#f472b6',20);
          [523,659,784,1046].forEach((f,i)=>beep(f,0.16,'sine',0.14,i*0.09));
          showToast(`Delivered to ${m.landmark.name}`,`+৳${reward} · ${g.deliveries} deliveries done. Biryani still hot! 🍗`);
          pickMission(g,m.landmark.id);
        } else if(m.time<=0){
          burst(p.x,p.y,'#94a3b8',12,'Time up');
          showToast('Time up — new route','No penalty. Follow the next beacon!','warn');
          pickMission(g,m.landmark.id);
        }
      }
      return {up,down};
    };

    const drawMinimap=()=>{
      const mc=miniRef.current; if(!mc) return; const c2=mc.getContext('2d'); const mw=mc.width,mh=mc.height,sx=mw/WORLD_W,sy=mh/WORLD_H;
      c2.fillStyle='#d3edc0'; c2.fillRect(0,0,mw,mh);
      c2.fillStyle='#8fd8ec'; c2.fillRect(0,(WORLD_H-102)*sy,mw,102*sy);
      const lake=LANDMARKS[1]; c2.fillStyle='#8fd8ec'; rr(c2,(lake.x-lake.w/2)*sx,(lake.y-lake.h/2)*sy,lake.w*sx,lake.h*sy,8); c2.fill();
      c2.strokeStyle='#7c8496'; c2.lineWidth=5;
      for(const x of V_ROADS){c2.beginPath();c2.moveTo(x*sx,0);c2.lineTo(x*sx,mh);c2.stroke();}
      for(const y of H_ROADS){c2.beginPath();c2.moveTo(0,y*sy);c2.lineTo(mw,y*sy);c2.stroke();}
      c2.fillStyle='#fff';
      for(const l of LANDMARKS){ c2.beginPath(); c2.arc(l.x*sx,l.y*sy,3,0,7); c2.fill(); }
      const m=g.mission;
      if(m){ const pul=4+Math.sin(g.time*6)*2; c2.fillStyle='#ec4899'; c2.beginPath(); c2.arc(m.x*sx,m.y*sy,6+pul*0.4,0,7); c2.fill(); c2.fillStyle='#fff'; c2.font='bold 10px sans-serif'; c2.textAlign='center'; c2.fillText('★',m.x*sx,m.y*sy+3); }
      const p=g.player; c2.save(); c2.translate(p.x*sx,p.y*sy); c2.rotate(p.angle); c2.fillStyle='#111827'; c2.beginPath(); c2.moveTo(9,0); c2.lineTo(-6,-5); c2.lineTo(-6,5); c2.closePath(); c2.fill(); c2.restore();
      const vw=(W/g.cam.zoom)*sx, vh=(H/g.cam.zoom)*sy; c2.strokeStyle='rgba(255,255,255,0.85)'; c2.lineWidth=1.5; c2.strokeRect(clamp(p.x*sx-vw/2,0,mw-vw),clamp(g.cam.y*sy-vh/2,0,mh-vh),vw,vh);
    };

    const frame=(now)=>{
      raf=requestAnimationFrame(frame);
      const rawDt=(now-last)/1000; let dt=(isFinite(rawDt)&&rawDt>0)?Math.min(0.033,rawDt):0.016; last=now;
      const playing=screenRef.current==='playing'&&!garageRef.current;
      const paused=screenRef.current==='paused';
      if(!paused) g.time+=dt;
      if(playing) updatePlayer(dt);
      if(!paused) stepTraffic(dt);
      for(let i=g.particles.length-1;i>=0;i--){const q=g.particles[i];q.life+=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=60*dt;if(q.life>q.max)g.particles.splice(i,1);}
      for(let i=g.floaters.length-1;i>=0;i--){const q=g.floaters[i];q.life+=dt;q.y-=32*dt;if(q.life>1.4)g.floaters.splice(i,1);}
      for(let i=g.skids.length-1;i>=0;i--){g.skids[i].life-=dt*0.08;if(g.skids[i].life<=0)g.skids.splice(i,1);}

      const p=g.player;
      if(screenRef.current==='menu'&&!garageRef.current){
        g.attractT+=dt; const segRaw=Math.floor(g.attractT/7), seg=((segRaw%LANDMARKS.length)+LANDMARKS.length)%LANDMARKS.length, nxt=(seg+1)%LANDMARKS.length, f=((g.attractT%7)+7)%7/7, sm=f*f*(3-2*f);
        const A=LANDMARKS[seg],B=LANDMARKS[nxt];
        g.cam.x=A.x+(B.x-A.x)*sm; g.cam.y=A.y+(B.y-A.y)*sm-40; g.cam.zoom+=((W<760?0.42:0.58)-g.cam.zoom)*0.03;
      } else {
        const lead=clamp((p.speed||0)*0.22,0,130);
        const tx=p.x+Math.cos(p.angle)*lead, ty=p.y+Math.sin(p.angle)*lead;
        const k=1-Math.exp(-4.5*dt); g.cam.x+=(tx-g.cam.x)*k; g.cam.y+=(ty-g.cam.y)*k;
        const speedNorm=clamp((p.speed||0)/620,0,1);
        let tz=(1.12-speedNorm*0.28)*(W<760?0.62:W<1100?0.85:1);
        g.cam.zoom+=(tz-g.cam.zoom)*Math.min(1,dt*2.2);
      }
      g.cam.shake*=Math.exp(-6*dt);
      { const vw2=W/g.cam.zoom, vh2=H/g.cam.zoom;
        g.cam.x = vw2<WORLD_W ? clamp(g.cam.x, vw2/2, WORLD_W-vw2/2) : WORLD_W/2;
        g.cam.y = vh2<WORLD_H ? clamp(g.cam.y, vh2/2, WORLD_H-vh2/2) : WORLD_H/2; }

      const au=audioRef.current;
      if(au&&au.ctx){ const on=playing&&!mutedRef.current; const target=on?0.028+clamp((p.speed||0)/620,0,1)*0.05:0; au.gain.gain.setTargetAtTime(target,au.ctx.currentTime,0.08); if(on) au.osc.frequency.setTargetAtTime(55+clamp((p.speed||0)/620,0,1)*165,au.ctx.currentTime,0.06); }

      ctx.setTransform(DPR,0,0,DPR,0,0);
      const zoom=g.cam.zoom, viewW=W/zoom, viewH=H/zoom;
      const shx=(Math.random()-0.5)*g.cam.shake, shy=(Math.random()-0.5)*g.cam.shake;
      const m=g.mission;
      if(screenRef.current!=='menu' && viewRef.current==='street'){
        ctx.save(); ctx.translate(shx,shy);
        renderStreet(ctx,W,H,g,fitRef.current,{showMission:true,steer:g.steer||0,braking:!!g.braking});
        const camF=createCamera(p);
        ctx.textAlign='center'; ctx.textBaseline='middle';
        for(const q of g.floaters){
          const pr=project(camF,W,H,q.x,q.y,48+q.life*40); if(!pr)continue;
          ctx.globalAlpha=clamp(1.4-q.life,0,1); ctx.font='bold 21px system-ui'; ctx.lineWidth=5;
          ctx.strokeStyle='rgba(255,255,255,0.9)'; ctx.strokeText(q.text,pr.sx,pr.sy);
          ctx.fillStyle=q.color; ctx.fillText(q.text,pr.sx,pr.sy);
        }
        ctx.globalAlpha=1;
        ctx.restore();
      } else {
        ctx.fillStyle='#c2e2ac'; ctx.fillRect(0,0,W,H);
        const left=g.cam.x-viewW/2+shx, top=g.cam.y-viewH/2+shy;
        { const sx0=clamp(left,0,WORLD_W), sy0=clamp(top,0,WORLD_H), sx1=clamp(left+viewW,0,WORLD_W), sy1=clamp(top+viewH,0,WORLD_H);
          if(sx1>sx0&&sy1>sy0) ctx.drawImage(g.staticCanvas,sx0,sy0,sx1-sx0,sy1-sy0,(sx0-left)*zoom,(sy0-top)*zoom,(sx1-sx0)*zoom,(sy1-sy0)*zoom); }
        ctx.save(); ctx.translate(W/2,H/2); ctx.scale(zoom,zoom); ctx.translate(-g.cam.x+shx,-g.cam.y+shy);
        ctx.lineWidth=5; ctx.lineCap='round';
        for(const s of g.skids){ ctx.strokeStyle=`rgba(35,35,40,${0.4*s.life})`; ctx.beginPath(); ctx.moveTo(s.x1,s.y1); ctx.lineTo(s.x2,s.y2); ctx.stroke(); }
        if(m&&screenRef.current!=='menu'){
          const pulse=1+Math.sin(g.time*5)*0.12;
          ctx.fillStyle='rgba(236,72,153,0.16)'; ctx.beginPath(); ctx.arc(m.x,m.y,86*pulse,0,7); ctx.fill();
          ctx.strokeStyle='#ec4899'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(m.x,m.y,52*pulse,0,7); ctx.stroke();
          ctx.fillStyle='#ec4899'; ctx.beginPath(); ctx.moveTo(m.x,m.y-92-Math.sin(g.time*4)*7); ctx.lineTo(m.x-17,m.y-122-Math.sin(g.time*4)*7); ctx.lineTo(m.x+17,m.y-122-Math.sin(g.time*4)*7); ctx.closePath(); ctx.fill();
          ctx.fillStyle='#fff'; ctx.font='bold 15px system-ui'; ctx.textAlign='center'; ctx.fillText('★',m.x,m.y-104-Math.sin(g.time*4)*7);
        }
        for(const c of g.coins){ if(c.taken)continue; const sc=Math.abs(Math.sin(g.time*3+c.phase))*0.75+0.25;
          ctx.save(); ctx.translate(c.x,c.y+Math.sin(g.time*3+c.phase)*3); ctx.scale(sc,1);
          ctx.fillStyle='#facc15'; ctx.beginPath(); ctx.arc(0,0,c.r,0,7); ctx.fill(); ctx.strokeStyle='#b45309'; ctx.lineWidth=2.5; ctx.stroke();
          ctx.fillStyle='#92400e'; ctx.font='bold 15px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('৳',0,1); ctx.restore(); }
        for(const v of g.traffic) drawVehicle(ctx,v,{});
        const currentFit=fitRef.current, model=carById(currentFit.carModel), col=colorById(currentFit.carColor), out=outfitById(currentFit.outfit);
        const rim=(RIMS.find(r=>r.id===currentFit.rim)||RIMS[0]).spoke;
        drawVehicle(ctx,{x:p.x,y:p.y,angle:p.angle,kind:model.id==='rickshaw'?'rickshaw':'car',spec:{len:model.len,wid:model.wid,color:col.hex,model:model.id}},
          {decal:currentFit.decal,rimSpoke:rim,isPlayer:true,showDriver:true,driverTop:out.top,skin:SKIN_TONES[currentFit.skin],headwear:currentFit.headwear,outfitId:currentFit.outfit,hair:currentFit.hair,glow:currentFit.underglow?'#38bdf8':null});
        for(const q of g.particles){ ctx.globalAlpha=1-q.life/q.max; ctx.fillStyle=q.color; ctx.beginPath(); ctx.arc(q.x,q.y,q.size,0,7); ctx.fill(); }
        ctx.globalAlpha=1;
        ctx.textAlign='center'; ctx.textBaseline='middle';
        for(const q of g.floaters){ ctx.globalAlpha=clamp(1.4-q.life,0,1); ctx.font='bold 21px system-ui'; ctx.lineWidth=5; ctx.strokeStyle='rgba(255,255,255,0.9)'; ctx.strokeText(q.text,q.x,q.y); ctx.fillStyle=q.color; ctx.fillText(q.text,q.x,q.y); }
        ctx.globalAlpha=1;
        if(zoom>0.45) for(const l of LANDMARKS){
          if(Math.abs(l.x-g.cam.x)>viewW/2+260||Math.abs(l.y-g.cam.y)>viewH/2+200) continue;
          const label=l.name, sub=l.bn; ctx.font='600 16px system-ui';
          const w1=ctx.measureText(label).width; ctx.font='15px system-ui'; const w2=ctx.measureText(sub).width;
          const bw=Math.max(w1,w2)+30, bx=l.x-bw/2, by=l.y-l.h/2-44;
          ctx.fillStyle='rgba(255,255,255,0.92)'; rr(ctx,bx,by,bw,38,12); ctx.fill(); ctx.strokeStyle='rgba(0,0,0,0.08)'; ctx.lineWidth=1.5; rr(ctx,bx,by,bw,38,12); ctx.stroke();
          ctx.fillStyle='#334155'; ctx.font='600 16px system-ui'; ctx.fillText(label,l.x,by+14);
          ctx.fillStyle='#64748b'; ctx.font='15px system-ui'; ctx.fillText(sub,l.x,by+30);
        }
        ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font='600 14px system-ui'; ctx.textAlign='center';
        V_ROADS.forEach((x,i)=>{ if(Math.abs(x-g.cam.x)<viewW/2){ ctx.save(); ctx.translate(x-ROAD_W/2+15,g.cam.y); ctx.rotate(-Math.PI/2); ctx.fillText(ROAD_NAMES_V[i],0,0); ctx.restore(); }});
        H_ROADS.forEach((y,i)=>{ if(Math.abs(y-g.cam.y)<viewH/2){ ctx.fillText(ROAD_NAMES_H[i],g.cam.x,y-ROAD_W/2+16); }});
        ctx.restore();
      }

      if(screenRef.current!=='menu'&&miniRef.current) drawMinimap();
      g.hudT+=dt;
      if(g.hudT>0.1&&m){
        g.hudT=0;
        const md=Math.hypot(m.x-p.x,m.y-p.y);
        setHud({speed:Math.round((p.speed||0)*0.36),taka:g.taka,damage:Math.round(g.damage),deliveries:g.deliveries,
          missionName:m.landmark.name,missionBn:m.landmark.bn,missionDesc:m.landmark.desc,dist:Math.round(md*1.6),rel:wrapAngle(Math.atan2(m.y-p.y,m.x-p.x)-p.angle),
          time:Math.max(0,m.time),timeMax:m.timeMax,gear:(p.vf!==undefined&&p.vf<-8)?'R':'D',offroad:!!p.offroad});
      }
    };
    raf=requestAnimationFrame(frame);
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);};
  },[]); // eslint-disable-line react-hooks/exhaustive-deps

  // keyboard
  useEffect(()=>{
    const map={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
    const down=e=>{
      if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
      const k=map[e.key]||e.key.toLowerCase(); keysRef.current[k]=true; keysRef.current.up=keysRef.current.up||e.key==='ArrowUp'; keysRef.current.down=keysRef.current.down||e.key==='ArrowDown'; keysRef.current.left=keysRef.current.left||e.key==='ArrowLeft'; keysRef.current.right=keysRef.current.right||e.key==='ArrowRight';
      if(e.key.toLowerCase()==='h') honk();
      if(e.key.toLowerCase()==='v') toggleView();
      if(e.key.toLowerCase()==='m') setMuted(m=>!m);
      if(e.key==='Escape'){ if(garage) setGarage(false); else if(screen==='playing') setScreen('paused'); else if(screen==='paused') setScreen('playing'); }
      if(e.key.toLowerCase()==='p'&&screen==='playing') setScreen('paused');
    };
    const up=e=>{ const k=map[e.key]||e.key.toLowerCase(); keysRef.current[k]=false;
      if(e.key==='ArrowUp')keysRef.current.up=false; if(e.key==='ArrowDown')keysRef.current.down=false; if(e.key==='ArrowLeft')keysRef.current.left=false; if(e.key==='ArrowRight')keysRef.current.right=false; };
    window.addEventListener('keydown',down); window.addEventListener('keyup',up);
    return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);};
  },[screen,garage,honk,toggleView]);

  const joyHandlers={
    onPointerDown:e=>{e.currentTarget.setPointerCapture(e.pointerId); joyMove(e);},
    onPointerMove:e=>{if(e.buttons)joyMove(e);},
    onPointerUp:()=>{touchRef.current.steer=0;touchRef.current.gas=0;if(joyKnobRef.current)joyKnobRef.current.style.transform='translate(-50%,-50%)';},
    onPointerCancel:()=>{touchRef.current.steer=0;touchRef.current.gas=0;},
  };
  const joyMove=e=>{
    const r=e.currentTarget.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
    let dx=e.clientX-cx, dy=e.clientY-cy; const len=Math.hypot(dx,dy),max=r.width/2-8;
    if(len>max){dx=dx/len*max;dy=dy/len*max;}
    touchRef.current.steer=dx/max; touchRef.current.gas=-dy/max;
    if(joyKnobRef.current) joyKnobRef.current.style.transform=`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };
  const hold=(key)=>({onPointerDown:e=>{e.preventDefault();touchRef.current[key]=true;},onPointerUp:()=>touchRef.current[key]=false,onPointerLeave:()=>touchRef.current[key]=false,onPointerCancel:()=>touchRef.current[key]=false,onContextMenu:e=>e.preventDefault()});
  const openGarage=()=>{ensureAudio();setGarage(true);};
  const model=carById(fit.carModel);
  const inGame=screen!=='menu';

  return (<div className="app">
    <canvas ref={canvasRef} className="game-canvas" aria-label="Dhaka city driving game"/>
    <div className="vignette"/>

    {screen==='menu' && !garage && (
      <div className="menu-overlay">
        <div className="menu-hero card">
          <div className="eyebrow">🇧🇩 DHAKA · BANGLADESH — ঢাকা</div>
          <h1>Dhaka <span>Drift</span></h1>
          <p className="hero-sub">Cruise a clean, sunlit mini-Dhaka — Parliament, Hatirjheel, Lalbagh Fort, the Metro Rail and the Buriganga. Dodge rickshaws, CNGs and buses, collect taka, and deliver hot biryani across the city.</p>
          <div className="hero-fit">
            <div className="hero-driver"><DriverAvatar fit={fit} size={118}/></div>
            <div className="hero-car"><CarSidePreview fit={fit}/><div className="hero-fit-label">{outfitById(fit.outfit).name} driver · {model.name} · {colorById(fit.carColor).name}</div></div>
          </div>
          <div className="view-switch">
            <span>📷 Camera:</span>
            <button className={'chip'+(view==='street'?' sel':'')} onClick={()=>setView('street')}>🛣 Street view</button>
            <button className={'chip'+(view==='top'?' sel':'')} onClick={()=>setView('top')}>🛰 Top-down</button>
          </div>
          <div className="hero-actions">
            <button className="btn-primary big" onClick={startPlay}>▶ Start driving</button>
            <button className="btn-ghost big" onClick={openGarage}>👕 Customise outfit & car</button>
          </div>
          <div className="chip-row center">
            <span className="chip-static">🏛️ 14 landmarks</span><span className="chip-static">🛺 Rickshaws & CNG traffic</span><span className="chip-static">💵 Collect ৳ taka</span><span className="chip-static">🏆 Best deliveries: {best}</span>
          </div>
          <div className="controls-hint">
            <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows — drive</span><span><kbd>Space</kbd> handbrake drift</span><span><kbd>V</kbd> camera view</span><span><kbd>H</kbd> horn</span><span><kbd>P</kbd> pause</span><span>📱 Touch joystick on mobile</span>
          </div>
          <button className="link-btn" onClick={()=>setHelp(h=>!h)}>{help?'Hide':'How to play'} ▾</button>
          {help && <div className="help-box">
            <p><b>Goal:</b> Follow the pink ★ beacon to the landmark shown in the mission card. Park within the ring to deliver biryani and earn taka.</p>
            <p><b>On the way:</b> Pick up gold ৳ coins (+৳10). Avoid — or gently bump — traffic and buildings; heavy crashes damage the car. Off-road (grass/parks) slows you down.</p>
            <p><b>Style:</b> Open the Garage any time to change car model, paint, decal, rims, driver outfit (panjabi, blazer, Bangladesh jersey…), glasses, headwear and more — saved automatically.</p>
          </div>}
        </div>
      </div>)}

    {inGame && (
      <>
        <div className="hud-top-left card">
          <div className="mission-head"><span className="mission-star">★</span><div><div className="eyebrow-sm">DELIVER BIRYANI TO</div><strong>{hud.missionName||'—'}</strong><div className="mission-bn">{hud.missionBn}</div></div>
            <div className="mission-nav"><div className="nav-arrow" style={{transform:`rotate(${(hud.rel*180/Math.PI-90).toFixed(0)}deg)`}}>➤</div><div className="mission-dist">{hud.dist} m</div></div></div>
          <div className="timer-bar"><span style={{width:`${hud.timeMax?hud.time/hud.timeMax*100:0}%`}}/></div>
          <div className="mission-foot"><span>⏱ {Math.ceil(hud.time)}s</span><span>{hud.missionDesc||''}</span></div>
        </div>
        <div className="hud-top-center">
          <div className="pill taka-pill">৳ {hud.taka.toLocaleString()}</div>
          <div className="pill">🍗 Deliveries {hud.deliveries}</div>
        </div>
        <div className="hud-top-right">
          <canvas ref={miniRef} width={300} height={216} className="minimap" aria-label="Minimap of Dhaka"/>
          <div className="hud-btns">
            <button className="icon-btn" title={view==='street'?'Switch to Top-down view (V)':'Switch to Street view (V)'} onClick={toggleView}>{view==='street'?'🛣':'🛰'}</button>
            <button className="icon-btn" title="Horn (H)" onClick={honk}>📯</button>
            <button className="icon-btn" title="Garage" onClick={openGarage}>👕</button>
            <button className="icon-btn" title={muted?'Unmute (M)':'Mute (M)'} onClick={()=>setMuted(m=>!m)}>{muted?'🔇':'🔊'}</button>
            <button className="icon-btn" title="Pause (P)" onClick={()=>setScreen(screen==='playing'?'paused':'playing')}>{screen==='paused'?'▶':'⏸'}</button>
          </div>
          <div className="legend"><span>Avenue roads</span><span>·</span><span>★ destination</span><span>·</span><span>▲ you</span></div>
        </div>
        <div className="hud-bottom-left card speedo">
          <div className="speed-num">{hud.speed}<span>km/h</span></div>
          <div className="gear">{hud.gear}{hud.offroad&&<em> off-road</em>}</div>
          <div className="damage-row"><span>Car condition</span><div className="damage-bar"><span style={{width:`${100-hud.damage}%`,background:hud.damage>65?'#ef4444':hud.damage>35?'#f59e0b':'#22c55e'}}/></div><b>{100-hud.damage}%</b></div>
        </div>
        <div className="touch-controls">
          <div className="joystick" {...joyHandlers} aria-label="Steering joystick"><div className="joy-knob" ref={joyKnobRef}>◉</div></div>
          <div className="pedals">
            <button className="pedal brake" {...hold('btnBrake')}>BRAKE</button>
            <button className="pedal gas" {...hold('btnGas')}>GAS</button>
          </div>
        </div>
      </>)}

    {screen==='paused' && !garage && (
      <div className="center-overlay"><div className="card pause-card">
        <div className="eyebrow">PAUSED · বিরতি</div><h2>Take a cha break ☕</h2>
        <p>৳ {hud.taka.toLocaleString()} earned · {hud.deliveries} deliveries · best {best}</p>
        <div className="pause-actions">
          <button className="btn-primary big" onClick={()=>setScreen('playing')}>▶ Resume</button>
          <button className="btn-ghost" onClick={toggleView}>{view==='street'?'🛰 Switch to Top-down view':'🛣 Switch to Street view'}</button>
          <button className="btn-ghost" onClick={openGarage}>👕 Garage & outfit</button>
          <button className="btn-ghost" onClick={()=>{resetMatch(false);setScreen('playing');}}>↺ Restart deliveries</button>
          <button className="btn-ghost" onClick={()=>setScreen('menu')}>⌂ Main menu</button>
        </div>
      </div></div>)}

    {toast && <div key={toast.id} className={'toast '+toast.tone}><strong>{toast.title}</strong>{toast.sub&&<span>{toast.sub}</span>}</div>}

    {garage && <Garage fit={fit} setFit={setFit} onClose={()=>setGarage(false)} onDone={()=>{setGarage(false); if(screen==='menu') showToast('Your look is saved','Press Start driving when you are ready.'); else {setScreen('playing'); showToast('Looking sharp!','Outfit updated — back on the road.');}}}/>}
  </div>);
}
