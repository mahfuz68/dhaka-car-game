// Dhaka world generation — seeded, deterministic, collision rects included.

export const WORLD_W = 3600, WORLD_H = 2600, ROAD_W = 156;
export const V_ROADS = [320, 920, 1520, 2120, 2720, 3320];
export const H_ROADS = [300, 830, 1360, 1890, 2420];
export const ROAD_NAMES_V = ['Mirpur Road','Kazi Nazrul Islam Avenue','Tejgaon Road','Gulshan Avenue','Airport Road','Pragati Sarani'];
export const ROAD_NAMES_H = ['Uttara Avenue','Hatirjheel Link Road','Shahbagh Road','Old Dhaka Road','Buriganga Riverfront Road'];

export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const dist=(x1,y1,x2,y2)=>Math.hypot(x2-x1,y2-y1);
export const onRoad=(x,y)=>{
  for(const rx of V_ROADS) if(Math.abs(x-rx)<ROAD_W/2) return true;
  for(const ry of H_ROADS) if(Math.abs(y-ry)<ROAD_W/2) return true;
  return false;
};
export const nearestRoadX=x=>V_ROADS.reduce((p,c)=>Math.abs(c-x)<Math.abs(p-x)?c:p,V_ROADS[0]);
export const nearestRoadY=y=>H_ROADS.reduce((p,c)=>Math.abs(c-y)<Math.abs(p-y)?c:p,H_ROADS[0]);

// Landmarks: x,y is centre; block rects are carved out of building scatter.
export const LANDMARKS = [
  { id:'parliament', name:'Jatiya Sangsad Bhaban', bn:'জাতীয় সংসদ ভবন', en:'National Parliament', x:620,  y:565,  w:380,h:320, type:'parliament', color:'#c9a86a', desc:'Louis Kahn’s iconic parliament — geometric beauty by the lake.' },
  { id:'hatirjheel', name:'Hatirjheel Lake', bn:'হাতিরঝিল', en:'Hatirjheel', x:2420, y:1095, w:500,h:380, type:'lake', color:'#38bdf8', desc:'The city’s shining lake with bridges & evening amphitheatre.' },
  { id:'ahsan', name:'Ahsan Manzil', bn:'আহসান মঞ্জিল', en:'The Pink Palace', x:3020, y:2155, w:360,h:300, type:'palace', color:'#f9a8c9', desc:'Old Dhaka’s Pink Palace on the Buriganga — Nawab heritage.' },
  { id:'lalbagh', name:'Lalbagh Fort', bn:'লালবাগ কেল্লা', en:'Lalbagh Fort', x:620,  y:2155, w:360,h:300, type:'fort', color:'#d6b48a', desc:'17th-century Mughal fort — walls, gardens & the three-domed mosque.' },
  { id:'baitul', name:'Baitul Mukarram', bn:'বায়তুল মুকাররম', en:'National Mosque', x:1820, y:1625, w:300,h:260, type:'mosque', color:'#bae6fd', desc:'Bangladesh’s national mosque — white marble & a single dome.' },
  { id:'curzon', name:'Curzon Hall', bn:'কার্জন হল', en:'Dhaka University', x:620,  y:1625, w:380,h:280, type:'university', color:'#fecaca', desc:'Dhaka University’s red-brick Curzon Hall — the heart of DU.' },
  { id:'suhrawardy', name:'Suhrawardy Uddyan', bn:'সোহরাওয়ার্দী উদ্যান', en:'City Park', x:1820, y:565,  w:340,h:300, type:'park', color:'#86efac', desc:'Green lungs of the city — Shikha Chirantan & book-fair memories.' },
  { id:'gulshan', name:'Gulshan Avenue', bn:'গুলশান', en:'Gulshan Skyscrapers', x:3020, y:565,  w:400,h:320, type:'towers', color:'#c4b5fd', desc:'Glass towers, cafés and wide, clean avenues of Gulshan.' },
  { id:'metro', name:'Metro Rail Station', bn:'মেট্রো রেল', en:'Dhaka Metro', x:1220, y:565,  w:360,h:300, type:'metro', color:'#fca5a5', desc:'Ride the metro! Uttara to Motijheel in minutes.' },
  { id:'sadarghat', name:'Sadarghat Riverfront', bn:'সদরঘাট', en:'Buriganga', x:1820, y:2420-260, w:380,h:180, type:'riverfront', color:'#7dd3fc', desc:'Launches, boats and the busy Buriganga riverfront.' },
  { id:'zoo', name:'Mirpur Zoo & Garden', bn:'মিরপুর চিড়িয়াখানা', en:'Zoo & Botanical Garden', x:620,  y:1095, w:380,h:300, type:'park', color:'#4ade80', desc:'Zoo, botanical gardens & Stadium — family day out.' },
  { id:'airport', name:'Hazrat Shahjalal Intl', bn:'শাহজালাল বিমানবন্দর', en:'Airport', x:3020, y:1095, w:440,h:300, type:'airport', color:'#fde68a', desc:'The country’s gateway — planes landing over Uttara.' },
  { id:'stadium', name:'Mirpur Sher-e-Bangla Stadium', bn:'মিরপুর স্টেডিয়াম', en:'Cricket Stadium', x:1220, y:2155, w:360,h:300, type:'stadium', color:'#86efac', desc:'Home of the Tigers! Green gallery, roar of the crowd.' },
  { id:'motijheel', name:'Motijheel', bn:'মতিঝিল', en:'Commercial Heart', x:2420, y:1625, w:340,h:280, type:'towers', color:'#a5b4fc', desc:'Banks, offices & the famous Motijheel lake.' },
];

const PALETTE=['#f5eedd','#dbeafe','#fee2e2','#dcfce7','#e7e5ff','#fef3c7','#ffe4e6','#d9f99d','#ede9fe','#ffedd5'];
const rectsOverlap=(a,b)=>!(a.x+a.w<b.x||b.x+b.w<a.x||a.y+a.h<b.y||b.y+b.h<a.y);

export function generateWorld(){
  const rnd=mulberry32(20261213);
  const buildings=[]; // {x,y,w,h,color,kind,roof}  — also colliders
  const trees=[];     // {x,y,r,shade}
  const lamps=[];
  const blockers=[];  // rects player/traffic cannot enter (buildings, water, landmark structures)

  // Block columns/rows between roads
  const colEdges=[]; // [start,end] gaps
  let prev=0; for(const r of V_ROADS){ colEdges.push([prev, r-ROAD_W/2]); prev=r+ROAD_W/2; } colEdges.push([prev,WORLD_W]);
  const rowEdges=[]; prev=0; for(const r of H_ROADS){ rowEdges.push([prev, r-ROAD_W/2]); prev=r+ROAD_W/2; } rowEdges.push([prev,WORLD_H]);

  const landmarkRects=LANDMARKS.map(l=>({x:l.x-l.w/2,y:l.y-l.h/2,w:l.w,h:l.h,id:l.id}));

  for(let ci=0;ci<colEdges.length;ci++) for(let ri=0;ri<rowEdges.length;ri++){
    const [x0,x1]=colEdges[ci],[y0,y1]=rowEdges[ri];
    const bw=x1-x0, bh=y1-y0; if(bw<70||bh<70) continue;
    const pad=18, bx=x0+pad, by=y0+pad, bwid=bw-pad*2, bhei=bh-pad*2;
    // Buriganga riverfront strip along the very bottom
    if(ri===rowEdges.length-1){ continue; }
    let cx=bx;
    while(cx<bx+bwid-80){
      let cy=by; const pw=95+rnd()*95;
      while(cy<by+bhei-70){
        const ph=80+rnd()*100, w=Math.min(pw,bx+bwid-cx), h=Math.min(ph,by+bhei-cy);
        const rect={x:cx+6,y:cy+6,w:w-12,h:h-12};
        const isLandmark=landmarkRects.some(l=>rectsOverlap(rect,l));
        const isLakeBlock=LANDMARKS[7] && rectsOverlap(rect,{x:2420-250,y:1095-190,w:500,h:380});
        if(!isLandmark && !isLakeBlock){
          const r=rnd();
          if(r<0.16){ // park pocket / trees
            for(let t=0;t<7;t++) trees.push({x:rect.x+rnd()*rect.w,y:rect.y+rnd()*rect.h,r:13+rnd()*14,shade:rnd()});
          } else if(r<0.22){ // empty court with a tree or two
            trees.push({x:rect.x+rect.w/2,y:rect.y+rect.h/2,r:16+rnd()*8,shade:rnd()});
          } else {
            const b={...rect,color:PALETTE[Math.floor(rnd()*PALETTE.length)],kind:rnd()<0.18?'tower':'block',roof:rnd()};
            buildings.push(b); blockers.push(b);
          }
        } else if(isLandmark){
          // scatter trees around landmark grounds
          for(let t=0;t<4;t++){ const tx=rect.x+rnd()*rect.w, ty=rect.y+rnd()*rect.h; if(!landmarkRects.some(l=>tx>l.x&&tx<l.x+l.w&&ty>l.y&&ty<l.y+l.h&&rnd()<0.5)) trees.push({x:tx,y:ty,r:12+rnd()*12,shade:rnd()}); }
        }
        cy+=ph+10;
      }
      cx+=pw+10;
    }
  }
  // Extra street trees along roads
  for(const rx of V_ROADS) for(let y=40;y<WORLD_H;y+=130+rnd()*90){ trees.push({x:rx-ROAD_W/2-14,y:y+rnd()*40,r:11+rnd()*9,shade:rnd()}); trees.push({x:rx+ROAD_W/2+14,y:y+55+rnd()*40,r:11+rnd()*9,shade:rnd()}); }
  for(const ry of H_ROADS) for(let x=40;x<WORLD_W;x+=150+rnd()*90){ if(rnd()<0.7) trees.push({x:x+rnd()*40,y:ry-ROAD_W/2-14,r:11+rnd()*9,shade:rnd()}); }

  // Landmark structure blockers (kept smaller than grounds so you can drive up to them)
  for(const l of LANDMARKS){
    if(l.type==='lake'){ blockers.push({x:l.x-l.w/2+30,y:l.y-l.h/2+30,w:l.w-60,h:l.h-60,water:true}); }
    else if(l.type==='park'){ /* drivable park */ }
    else if(l.type==='riverfront'){ blockers.push({x:l.x-l.w/2,y:l.y+40,w:l.w,h:l.h-40,water:true}); }
    else { blockers.push({x:l.x-l.w*0.32,y:l.y-l.h*0.32,w:l.w*0.64,h:l.h*0.64}); }
  }
  // Street lamps at intersections
  for(const rx of V_ROADS) for(const ry of H_ROADS) lamps.push({x:rx-ROAD_W/2+10,y:ry-ROAD_W/2+10},{x:rx+ROAD_W/2-10,y:ry+ROAD_W/2-10});

  return { buildings, trees, blockers, lamps };
}

// Coins spawn on roads
export function spawnCoins(rnd,n=90){
  const coins=[];
  for(let i=0;i<n;i++){
    const v=rnd()<0.5;
    if(v){ const rx=V_ROADS[Math.floor(rnd()*V_ROADS.length)]; coins.push({x:rx+(rnd()-0.5)*70,y:rnd()*WORLD_H,r:13,taken:false,phase:rnd()*6}); }
    else { const ry=H_ROADS[Math.floor(rnd()*H_ROADS.length)]; coins.push({x:rnd()*WORLD_W,y:ry+(rnd()-0.5)*70,r:13,taken:false,phase:rnd()*6}); }
  }
  return coins;
}
