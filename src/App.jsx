import React, {useEffect, useRef, useState, useCallback} from 'react';
import {VEHICLES, COLORS, DECALS, OUTFITS, SPOTS, ROAD_X, ROAD_Y, PASSENGER_STYLES} from './game/data.js';
import {drawVehicle, drawPersonFront, rr, circle} from './game/draw.js';
import {renderStreet, createCamera, project} from './game/streetview.js';
import {renderTop} from './game/topview.js';

const dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ROADW=46;
function onRoad(x,y){return ROAD_X.some(rx=>Math.abs(x-rx)<ROADW)||ROAD_Y.some(ry=>Math.abs(y-ry)<ROADW);}
function randomSpot(exclude){let s;do{s=SPOTS[Math.floor(Math.random()*SPOTS.length)];}while(exclude&&s.id===exclude.id);return s;}
function spawnTraffic(n=30){
  const kinds=['taxi','sedan','cng','rickshaw','bus','micro'];
  const cols=['#f7b731','#2f9df4','#ef4756','#2ed3b7','#f1f5f9','#ff7a29','#a855f7','#12a15c'];
  const out=[];
  for(let i=0;i<n;i++){
    const horiz=Math.random()<.5, dir=Math.random()<.5?1:-1;
    const road=(horiz?ROAD_Y:ROAD_X)[Math.floor(Math.random()*6)];
    const kind=kinds[Math.floor(Math.random()*kinds.length)];
    const isBus=kind==='bus', isRick=kind==='rickshaw';
    out.push({id:i,horiz,dir,road,pos:Math.random()*3300+50,
      kind, color:kind==='cng'?'#12a15c':kind==='bus'?shadePick(cols):cols[Math.floor(Math.random()*cols.length)],
      len:isBus?118:isRick?48:kind==='cng'?52:66, wid:isBus?38:30,
      speed:(isBus?62:isRick?48:kind==='cng'?78:95+Math.random()*45),
      decal:kind==='rickshaw'?'rickshaw':'none'});
  }
  return out;
}
function shadePick(a){return a[Math.floor(Math.random()*a.length)];}

export default function App(){
  const canvasRef=useRef(null), previewRef=useRef(null), miniRef=useRef(null);
  const keysRef=useRef({}), touchRef=useRef({});
  const audioRef=useRef(null);
  const [screen,setScreen]=useState('garage'); // garage | playing | paused | done
  const screenRef=useRef('garage'); screenRef.current=screen;
  const [vehIdx,setVehIdx]=useState(1), [colorIdx,setColorIdx]=useState(1), [decalIdx,setDecalIdx]=useState(3), [outfitIdx,setOutfitIdx]=useState(1);
  const [muted,setMuted]=useState(false);
  const [view,setView]=useState(()=>localStorage.getItem('dhaka-view')==='top'?'top':'street');
  const viewRef=useRef(view); viewRef.current=view;
  useEffect(()=>{localStorage.setItem('dhaka-view',view);},[view]);
  const toggleView=useCallback(()=>setView(v=>v==='street'?'top':'street'),[]);
  const [hud,setHud]=useState({fare:0,time:150,speed:0,trips:0,stage:'pickup',dest:'—',pickup:'—',dist:0,msg:'',score:0,offroad:false});
  const [best,setBest]=useState(()=>Number(localStorage.getItem('dhaka-best')||0));
  const cfgRef=useRef({}); cfgRef.current={veh:VEHICLES[vehIdx],color:COLORS[colorIdx].hex,decal:DECALS[decalIdx].id,outfit:OUTFITS[outfitIdx],muted};

  const G=useRef(null);
  if(!G.current){
    G.current={
      player:{x:1400,y:2000,angle:-Math.PI/2,speed:0},
      traffic:spawnTraffic(30),
      mission:null, particles:[], floaters:[], shake:0, t:0, last:performance.now(),
      timeLeft:150, fare:0, trips:0, score:0, hornCd:0, bumpCd:0, steer:0,
    };
  }
  const beep=useCallback((freq=880,dur=.12,type='sine',vol=.06)=>{
    if(cfgRef.current.muted) return;
    try{
      if(!audioRef.current) audioRef.current=new (window.AudioContext||window.webkitAudioContext)();
      const ac=audioRef.current, o=ac.createOscillator(), g=ac.createGain();
      o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);
      o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+dur);
    }catch(e){}
  },[]);
  const honk=useCallback(()=>{beep(392,.18,'square',.05);setTimeout(()=>beep(392,.2,'square',.05),90);},[beep]);

  const newMission=useCallback((fromSpot)=>{
    const g=G.current; const pickup=randomSpot(fromSpot); let dest=randomSpot(pickup);
    // ensure spots are far enough
    for(let tries=0;dist(pickup.x,pickup.y,dest.x,dest.y)<1100&&tries<10;tries++)dest=randomSpot(pickup);
    g.mission={pickup,dest,stage:'pickup',style:PASSENGER_STYLES[Math.floor(Math.random()*PASSENGER_STYLES.length)],px:pickup.x+74,py:pickup.y-74};
  },[]);

  const startGame=useCallback(()=>{
    const g=G.current;
    g.player={x:1400,y:2000,angle:-Math.PI/2,speed:0};
    g.traffic=spawnTraffic(30); g.particles=[];g.floaters=[];g.timeLeft=150;g.fare=0;g.trips=0;g.score=0;g.shake=0;
    newMission(SPOTS[0]); setScreen('playing'); beep(660,.1); setTimeout(()=>beep(880,.14),110);
  },[newMission,beep]);

  // ---- garage preview ----
  useEffect(()=>{
    const c=previewRef.current; if(!c)return;
    const ctx=c.getContext('2d'); const W=c.width,H=c.height;
    ctx.clearRect(0,0,W,H);
    // backdrop street
    const grad=ctx.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#dff2e3');grad.addColorStop(.62,'#e8eef2');grad.addColorStop(.62,'#4b5563');grad.addColorStop(1,'#3f4754');
    ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
    ctx.fillStyle='rgba(255,255,255,.8)';for(let x=8;x<W;x+=44)ctx.fillRect(x,H*.81,26,5);
    ctx.fillStyle='#facc15';ctx.fillRect(0,H*.63,W,5);
    // trees
    for(let i=0;i<9;i++){const tx=30+i*112;ctx.fillStyle='#2f9e44';circle(ctx,tx,42+(i%2)*16,20);ctx.fill();ctx.fillStyle='#7c4a2d';ctx.fillRect(tx-3,54+(i%2)*16,6,26);}
    // sign
    ctx.fillStyle='#065f46';rr(ctx,14,14,150,34,9);ctx.fill();ctx.fillStyle='#fff';ctx.font='700 12px sans-serif';ctx.textAlign='center';ctx.fillText('গুলশান • GULSHAN',89,36);
    const veh={...VEHICLES[vehIdx],color:COLORS[colorIdx].hex,decal:DECALS[decalIdx].id,outfit:OUTFITS[outfitIdx],len:VEHICLES[vehIdx].len*2.1,wid:VEHICLES[vehIdx].wid*2.1};
    drawVehicle(ctx,veh,W*.42,H*.78,-.10);
    drawPersonFront(ctx,W*.83,H*.62,.92,OUTFITS[outfitIdx]);
  },[vehIdx,colorIdx,decalIdx,outfitIdx,screen]);

  // ---- main loop ----
  useEffect(()=>{
    const canvas=canvasRef.current, ctx=canvas.getContext('2d');
    let raf, hudTimer=0;
    const resize=()=>{
      const dpr=Math.min(1.5,window.devicePixelRatio||1);
      canvas.width=canvas.clientWidth*dpr; canvas.height=canvas.clientHeight*dpr;
      canvas.dataset.dpr=dpr;
    };
    resize(); window.addEventListener('resize',resize);
    const kd=e=>{keysRef.current[e.key.toLowerCase()]=true; if(e.key.toLowerCase()==='v')toggleView(); if(e.key==='h'||e.key==='H')honk();
      if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase()))e.preventDefault();
      if(e.key==='Escape'&&screenRef.current==='playing')setScreen('paused'); else if(e.key==='Escape'&&screenRef.current==='paused')setScreen('playing');};
    const ku=e=>{keysRef.current[e.key.toLowerCase()]=false;};
    window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);

    const loop=(now)=>{
      raf=requestAnimationFrame(loop);
      const g=G.current, cfg=cfgRef.current;
      let dt=Math.min(.033,(now-g.last)/1000||.016); g.last=now;
      const playing=screenRef.current==='playing';
      const demo=!playing&&screenRef.current==='garage';
      if(demo){g.t+=dt*.35;} else if(playing){g.t+=dt;}
      const dpr=Number(canvas.dataset.dpr||1);
      const W=canvas.width/dpr,H=canvas.height/dpr;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const p=g.player;

      if(playing){
        g.timeLeft-=dt; if(g.timeLeft<=0){g.timeLeft=0; setScreen('done');
          setBest(b=>{const nb=Math.max(b,g.score);localStorage.setItem('dhaka-best',nb);return nb;});}
        // input
        const k=keysRef.current,t=touchRef.current;
        const up=k['arrowup']||k['w']||t.up, down=k['arrowdown']||k['s']||t.down;
        const left=k['arrowleft']||k['a']||t.left, right=k['arrowright']||k['d']||t.right;
        const brake=k[' ']||t.brake, boost=k['shift']||t.boost;
        const veh=cfg.veh;
        const max=veh.speed*(boost?1.25:1);
        if(up)p.speed+=veh.accel*dt*(boost?1.25:1);
        if(down)p.speed-=(p.speed>10?420:220)*dt;
        if(brake)p.speed*=Math.pow(.12,dt);
        const off=!onRoad(p.x,p.y);
        p.speed*=Math.pow(off?.18:.55,dt); // rolling resistance (stronger off-road)
        p.speed=clamp(p.speed,-veh.speed*.38,max);
        if(Math.abs(p.speed)>.5){
          const steer=(left?-1:0)+(right?1:0);
          p.angle+=steer*dt*(2.1/(1+Math.abs(p.speed)/420))*(p.speed>=0?1:-1)*Math.min(1,Math.abs(p.speed)/60+.25);
        }
        p.x+=Math.cos(p.angle)*p.speed*dt; p.y+=Math.sin(p.angle)*p.speed*dt;
        p.x=clamp(p.x,40,3360);p.y=clamp(p.y,40,3360);
        {const si=((right?1:0)-(left?1:0)); g.steer=(g.steer||0)+(si-(g.steer||0))*Math.min(1,dt*7);}

        // traffic movement
        for(const tr of g.traffic){
          tr.pos+=tr.dir*tr.speed*dt;
          if(tr.pos>3380)tr.pos=20; if(tr.pos<20)tr.pos=3380;
          // occasional turn at intersection
          if(Math.random()<dt*.06){
            const roads=tr.horiz?ROAD_X:ROAD_Y; const near=roads.find(r=>Math.abs(tr.pos-r)<7);
            if(near&&Math.random()<.6){const oldRoad=tr.road;tr.horiz=!tr.horiz;tr.road=near;tr.dir=Math.random()<.5?1:-1;tr.pos=oldRoad;}
          }
          const lane=22;
          tr.x=tr.horiz?tr.pos:tr.road+(tr.dir>0?lane:-lane);
          tr.y=tr.horiz?tr.road+(tr.dir>0?-lane:lane):tr.pos;
          tr.angle=tr.horiz?(tr.dir>0?0:Math.PI):(tr.dir>0?Math.PI/2:-Math.PI/2);
          // collision (gentle)
          const d=dist(p.x,p.y,tr.x,tr.y);
          const rr2=(veh.len+tr.len)/2.35;
          if(d<rr2&&g.bumpCd<=0){g.shake=7;g.bumpCd=.7;p.speed*=.32;beep(160,.15,'sawtooth',.07);
            g.floaters.push({x:p.x,y:p.y-46,text:'💥 Thukko! Slow down',t:0,color:'#ef4444'});}
        }
        if(g.bumpCd>0)g.bumpCd-=dt;
        if(g.hornCd>0)g.hornCd-=dt;

        // mission logic
        const m=g.mission;
        if(m){
          const tx=m.stage==='pickup'?m.px:m.dest.x, ty=m.stage==='pickup'?m.py:m.dest.y;
          const targetDist=dist(p.x,p.y,tx,ty);
          const stopped=Math.abs(p.speed)<42;
          if(m.stage==='pickup'&&targetDist<78&&stopped){
            m.stage='dropoff'; beep(740,.12);setTimeout(()=>beep(990,.16),120);
            g.floaters.push({x:p.x,y:p.y-50,text:'Passenger picked up! ✓',t:0,color:'#059669'});
          } else if(m.stage==='dropoff'&&targetDist<86&&stopped){
            const tripDist=dist(m.pickup.x,m.pickup.y,m.dest.x,m.dest.y);
            const earn=Math.round(120+tripDist*.14);
            g.fare+=earn;g.trips++;g.score+=earn;g.timeLeft=Math.min(180,g.timeLeft+14);
            beep(880,.12);setTimeout(()=>beep(1174,.18),120);
            g.floaters.push({x:p.x,y:p.y-56,text:`+৳${earn}  Fare paid! 🎉`,t:0,color:'#059669'});
            for(let i=0;i<16;i++)g.particles.push({x:p.x+(Math.random()-.5)*30,y:p.y-10,vx:(Math.random()-.5)*90,vy:-60-Math.random()*90,t:0,life:.9+Math.random()*.5,rot:Math.random()*6});
            const dest=m.dest; setTimeout(()=>{if(screenRef.current==='playing')newMission(dest);},900);
            // put passenger at dest briefly celebration then clear
            m.stage='done'; m.px=m.dest.x+60;m.py=m.dest.y-50;
          }
        }
        // speed dust offroad
        if(!onRoad(p.x,p.y)&&Math.abs(p.speed)>120&&Math.random()<.5)
          g.particles.push({x:p.x-Math.cos(p.angle)*20,y:p.y-Math.sin(p.angle)*20,vx:(Math.random()-.5)*20,vy:-14,t:0,life:.5,dust:true});
      }

      // camera
      const sx=g.shake>0?(Math.random()-.5)*g.shake:0, sy=g.shake>0?(Math.random()-.5)*g.shake:0; if(g.shake>0)g.shake*=.86;
      for(const pt of g.particles){pt.t+=dt;pt.rot=(pt.rot||0)+dt*3;}
      g.particles=g.particles.filter(pt=>pt.t<pt.life);
      ctx.save();ctx.translate(sx,sy);
      if(viewRef.current==='top')renderTop(ctx,W,H,g,cfg,{showMission:screenRef.current==='playing'||screenRef.current==='paused'});
      else {
        const k=keysRef.current, tIn=touchRef.current;
        const braking=playing&&(k[' ']||k['arrowdown']||k['s']||tIn.brake||tIn.down);
        const boosting=playing&&(k['shift']||tIn.boost);
        renderStreet(ctx,W,H,g,cfg,{showMission:screenRef.current==='playing'||screenRef.current==='paused',steer:g.steer||0,braking,boosting});
      }
      ctx.restore();
      // vignette
      const vg=ctx.createRadialGradient(W/2,H/2,H*.45,W/2,H/2,H*.95);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(15,23,42,.14)');ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);

      // floaters
      for(const f of g.floaters){f.t+=dt;}
      g.floaters=g.floaters.filter(f=>f.t<1.9);
      ctx.textAlign='center';ctx.font='800 15px Inter,sans-serif';
      if(viewRef.current==='top'){
        const tcx=clamp(p.x-W/2,0,Math.max(0,3400-W)), tcy=clamp(p.y-H/2,0,Math.max(0,3400-H));
        for(const f of g.floaters){ctx.globalAlpha=1-f.t/1.9;const tw=ctx.measureText(f.text).width+20;
          ctx.fillStyle='rgba(255,255,255,.94)';rr(ctx,f.x-tcx-tw/2,f.y-tcy-f.t*22-18,tw,26,13);ctx.fill();
          ctx.fillStyle=f.color;ctx.fillText(f.text,f.x-tcx,f.y-tcy-f.t*22);ctx.globalAlpha=1;}
      } else {
        const camF=createCamera(p);
        for(const f of g.floaters){const pr=project(camF,W,H,f.x,f.y,120+f.t*36); if(!pr)continue;
          const fx=clamp(pr.sx,90,W-90), fy=Math.max(90,pr.sy);
          ctx.globalAlpha=1-f.t/1.9;const tw=ctx.measureText(f.text).width+20;
          ctx.fillStyle='rgba(255,255,255,.94)';rr(ctx,fx-tw/2,fy-18,tw,26,13);ctx.fill();
          ctx.fillStyle=f.color;ctx.fillText(f.text,fx,fy);ctx.globalAlpha=1;}
      }

      // minimap
      const m=g.mission;
      const mc=miniRef.current;
      if(mc){const mctx=mc.getContext('2d');const S=mc.width;mctx.clearRect(0,0,S,S);mctx.fillStyle='#dff2e3';rr(mctx,0,0,S,S,14);mctx.fill();
        mctx.strokeStyle='#94a3b8';mctx.lineWidth=5;for(const rx of ROAD_X){mctx.beginPath();mctx.moveTo(rx/3400*S,0);mctx.lineTo(rx/3400*S,S);mctx.stroke();}
        for(const ry of ROAD_Y){mctx.beginPath();mctx.moveTo(0,ry/3400*S);mctx.lineTo(S,ry/3400*S);mctx.stroke();}
        mctx.fillStyle='#7dd3fc';mctx.fillRect(0,S*.92,S,S*.08);
        for(const s of SPOTS){mctx.fillStyle=s.color;circle(mctx,s.x/3400*S,s.y/3400*S,2.6);mctx.fill();}
        if(m){const tx=m.stage==='pickup'?m.px:m.dest.x,ty=m.stage==='pickup'?m.py:m.dest.y;mctx.fillStyle='#f59e0b';circle(mctx,tx/3400*S,ty/3400*S,5);mctx.fill();mctx.fillStyle='#fff';circle(mctx,tx/3400*S,ty/3400*S,2);mctx.fill();}
        mctx.fillStyle='#dc2626';circle(mctx,p.x/3400*S,p.y/3400*S,4.5);mctx.fill();mctx.strokeStyle='#fff';mctx.lineWidth=1.6;circle(mctx,p.x/3400*S,p.y/3400*S,4.5);mctx.stroke();
      }

      // hud throttle
      hudTimer+=dt;
      if(hudTimer>.12){hudTimer=0;const mm=g.mission;
        setHud({fare:g.fare,time:Math.ceil(g.timeLeft),speed:Math.round(Math.abs(p.speed)/3.2),trips:g.trips,score:g.score,
          stage:mm?mm.stage:'—',dest:mm?mm.dest.name:'—',pickup:mm?mm.pickup.name:'—',
          dist:mm?Math.round(dist(p.x,p.y,mm.stage==='pickup'?mm.px:mm.dest.x,mm.stage==='pickup'?mm.py:mm.dest.y)/10):0,
          offroad:!onRoad(p.x,p.y),msg:mm?(mm.stage==='pickup'?'Pick up the passenger 🙋':'Drive to destination 📍'):''});
      }
    };
    raf=requestAnimationFrame(loop);
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);};
  },[beep,honk,newMission,toggleView]);

  const veh=VEHICLES[vehIdx], outfit=OUTFITS[outfitIdx];
  const press=(k,v)=>{touchRef.current[k]=v;};
  const bindBtn=k=>({onPointerDown:e=>{e.preventDefault();press(k,true);},onPointerUp:()=>press(k,false),onPointerLeave:()=>press(k,false),onPointerCancel:()=>press(k,false)});

  return (
    <div className="app">
      <canvas ref={canvasRef} className="game-canvas"/>
      {/* top bar */}
      <header className="topbar">
        <div className="brand"><span className="logo">🚕</span><div><strong>Dhaka Ride</strong><small>ঢাকার গাড়ি খেলা • Car Game</small></div></div>
        {screen==='playing'||screen==='paused' ? (
          <div className="hud-pills">
            <span className="pill money">৳ {hud.fare}</span>
            <span className="pill">⭐ {hud.score}</span>
            <span className={`pill ${hud.time<20?'danger':''}`}>⏱ {hud.time}s</span>
            <span className="pill">🏁 {hud.trips} trips</span>
            <span className="pill speed">{hud.speed} km/h</span>
          </div>
        ):<span className="pill ghost">🏆 Best: ৳{best}</span>}
        <div className="top-actions">
          <button className="view-btn" onClick={toggleView} title="Toggle camera view (V)">{view==='street'?'🛣 Street view':'🛰 Top view'}</button>
          <button className="icon-btn" onClick={()=>setMuted(m=>!m)} title="Sound">{muted?'🔇':'🔊'}</button>
          {(screen==='playing')&&<button className="icon-btn" onClick={()=>setScreen('paused')}>⏸</button>}
          {(screen==='paused')&&<button className="icon-btn" onClick={()=>setScreen('playing')}>▶</button>}
          {screen!=='garage'&&<button className="icon-btn" onClick={()=>setScreen('garage')}>🏠</button>}
        </div>
      </header>

      {/* mission banner */}
      {(screen==='playing'||screen==='paused')&&hud.msg&&(
        <div className="mission">
          <div>{hud.msg} <b>{hud.stage==='pickup'?hud.pickup+' → '+hud.dest:hud.dest}</b></div>
          <small>{hud.dist}m away {hud.offroad&&<span className="offroad">• Off-road! Find a street 🛣</span>} • Stop gently at the marker</small>
        </div>
      )}

      {/* minimap + horn */}
      {(screen==='playing'||screen==='paused')&&(
        <div className="map-box">
          <canvas ref={miniRef} width={148} height={148}/>
          <div className="map-label">ঢাকা • Dhaka Map</div>
          <button className="horn-btn" onPointerDown={honk}>📯 Horn <kbd>H</kbd></button>
        </div>
      )}

      {/* touch controls */}
      {(screen==='playing')&&(
        <div className="touch">
          <div className="touch-left">
            <button {...bindBtn('left')}>◀</button><button {...bindBtn('right')}>▶</button>
          </div>
          <div className="touch-right">
            <button {...bindBtn('boost')} className="boost">⚡</button>
            <button {...bindBtn('brake')} className="brake">🛑</button>
            <button {...bindBtn('down')}>▼</button>
            <button {...bindBtn('up')} className="go">▲</button>
          </div>
        </div>
      )}

      {/* GARAGE */}
      {screen==='garage'&&(
        <main className="garage-wrap">
          <section className="garage">
            <div className="garage-head">
              <div><h1>Choose your ride & outfit</h1><p>আপনার গাড়ি ও পোশাক বেছে নিন — then cruise Dhaka from Uttara to Old Dhaka!</p></div>
              <span className="free-badge">ALL FREE • কোনো টাকা লাগবে না 😄</span>
            </div>
            <canvas ref={previewRef} width={960} height={260} className="preview"/>

            <h3>🚗 1 · Vehicle — গাড়ি</h3>
            <div className="cards row">
              {VEHICLES.map((v,i)=>(
                <button key={v.id} className={`card ${i===vehIdx?'sel':''}`} onClick={()=>setVehIdx(i)}>
                  <span className="card-emoji">{v.emoji}</span><b>{v.name}</b><small>{v.bn}</small>
                  <span className="dot" style={{background:COLORS[colorIdx].hex}}/>
                </button>
              ))}
            </div>
            <p className="desc">{veh.desc} <b>Speed {Math.round(veh.speed/3.2)} km/h</b></p>

            <h3>🎨 2 · Paint & Decal — রঙ</h3>
            <div className="swatches">
              {COLORS.map((c,i)=>(<button key={c.name} title={c.name} className={`sw ${i===colorIdx?'sel':''}`} style={{background:c.hex}} onClick={()=>setColorIdx(i)}/>))}
              <span className="sw-name">{COLORS[colorIdx].name}</span>
              <span className="sep"/>
              {DECALS.map((d,i)=>(<button key={d.id} className={`chip ${i===decalIdx?'sel':''}`} onClick={()=>setDecalIdx(i)}>{d.icon} {d.name}</button>))}
            </div>

            <h3>🧑‍🎨 3 · Driver Outfit — চালকের পোশাক</h3>
            <div className="cards row">
              {OUTFITS.map((o,i)=>(
                <button key={o.id} className={`card outfit-card ${i===outfitIdx?'sel':''}`} onClick={()=>setOutfitIdx(i)}>
                  <span className="avatar" style={{background:o.torso}}><span className="face">{o.glasses?'🕶️':'😊'}</span>{o.scarf&&<span className="scarf" style={{background:o.scarf}}/>}</span>
                  <b>{o.name}</b><small>{o.bn}</small>
                </button>
              ))}
            </div>
            <p className="desc">{outfit.desc}</p>

            <div className="view-switch"><span>📷 Camera view:</span>
              <button className={view==='street'?'sel':''} onClick={()=>setView('street')}>🛣 Street view <small>new</small></button>
              <button className={view==='top'?'sel':''} onClick={()=>setView('top')}>🛰 Top-down <small>previous</small></button>
              <span className="vs-hint">press <kbd>V</kbd> anytime</span>
            </div>
            <div className="garage-foot">
              <div className="controls-help">
                <span><kbd>W A S D</kbd> / <kbd>↑↓←→</kbd> Drive</span>
                <span><kbd>Space</kbd> Brake</span><span><kbd>Shift</kbd> Boost ⚡</span><span><kbd>H</kbd> Horn 📯</span><span><kbd>Esc</kbd> Pause</span><span><kbd>V</kbd> Camera view 📷</span>
              </div>
              <button className="play-btn" onClick={startGame}>▶ Start Driving — চলুন শুরু করি!</button>
            </div>
            <p className="places">📍 Gulshan • Banani • Motijheel • Dhanmondi • Mirpur • Uttara • Hatirjheel • Old Dhaka • Sadarghat • Airport</p>
          </section>
        </main>
      )}

      {screen==='paused'&&(
        <div className="overlay"><div className="modal">
          <h2>⏸ Paused — বিরতি</h2><p>Take a tea break ☕ — Dhaka traffic can wait a moment.</p>
          <button className="play-btn" onClick={()=>setScreen('playing')}>▶ Resume</button>
          <button className="ghost-btn" onClick={startGame}>↻ Restart</button>
          <button className="ghost-btn" onClick={()=>setScreen('garage')}>🏠 Garage / Outfit</button>
        </div></div>
      )}
      {screen==='done'&&(
        <div className="overlay"><div className="modal">
          <h2>🏁 Time’s up!</h2>
          <p className="big-score">৳{hud.fare} earned • {hud.trips} trips ⭐ {hud.score}</p>
          <p>{hud.score>=best&&hud.score>0?'🏆 New best score! অসাধারণ!':'Best so far: ৳'+best}</p>
          <button className="play-btn" onClick={startGame}>↻ Drive Again</button>
          <button className="ghost-btn" onClick={()=>setScreen('garage')}>🏠 Change Car & Outfit</button>
        </div></div>
      )}
    </div>
  );
}
