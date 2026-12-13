import React from 'react';
import { carById, colorById, outfitById, RIMS, SKIN_TONES } from '../game/outfits.js';

export function Skyline({className}){
  return (<svg className={className} viewBox="0 0 600 180" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g fill="#cbd8e8"><rect x="10" y="70" width="42" height="110"/><rect x="62" y="48" width="34" height="132"/><rect x="470" y="40" width="38" height="140"/><rect x="516" y="66" width="46" height="114"/><rect x="420" y="86" width="30" height="94"/></g>
    <g fill="#a9bfd8"><rect x="110" y="88" width="50" height="92"/><rect x="320" y="60" width="40" height="120"/><rect x="370" y="92" width="34" height="88"/></g>
    <g transform="translate(215,132)"><rect x="-58" y="-72" width="116" height="72" fill="#d8c096"/><rect x="-38" y="-96" width="76" height="30" fill="#c9a86a" transform="rotate(45 0 -80)"/><rect x="-14" y="-52" width="28" height="52" fill="#8fb6c9"/></g>
    <g transform="translate(300,150)"><rect x="-24" y="-28" width="48" height="28" fill="#e8f4fb"/><path d="M-24 -28 Q0 -58 24 -28Z" fill="#7cc7dc"/><rect x="-32" y="-44" width="6" height="44" fill="#e8f4fb"/><rect x="26" y="-44" width="6" height="44" fill="#e8f4fb"/></g>
    <g><rect x="0" y="118" width="600" height="6" fill="#94a3b8"/><rect x="60" y="104" width="150" height="18" rx="8" fill="#dc2626"/><rect x="76" y="109" width="118" height="7" rx="3" fill="#fecaca"/><rect x="100" y="124" width="8" height="26" fill="#94a3b8"/><rect x="180" y="124" width="8" height="26" fill="#94a3b8"/></g>
    <rect x="0" y="150" width="600" height="30" fill="#bcd9ea"/>
    <path d="M120 162 h54 l-8 -10 h-38Z" fill="#fdf6e3"/><path d="M430 166 h62 l-10 -12 h-42Z" fill="#e4572e"/>
  </svg>);
}

export function CarSidePreview({fit}){
  const model=carById(fit.carModel), col=colorById(fit.carColor);
  const rim=(RIMS.find(r=>r.id===fit.rim)||RIMS[0]).spoke;
  if(model.id==='rickshaw') return (
    <svg viewBox="0 0 540 210" className="car-side" role="img" aria-label="Rickshaw preview">
      {fit.underglow && <ellipse cx="270" cy="178" rx="190" ry="16" fill="#facc15" opacity="0.35"/>}
      <ellipse cx="270" cy="176" rx="200" ry="12" fill="rgba(0,0,0,0.12)"/>
      <circle cx="150" cy="158" r="30" fill="#22252b"/><circle cx="150" cy="158" r="17" fill={rim}/><circle cx="150" cy="158" r="6" fill="#44403c"/>
      <circle cx="405" cy="158" r="30" fill="#22252b"/><circle cx="405" cy="158" r="17" fill={rim}/><circle cx="405" cy="158" r="6" fill="#44403c"/>
      <path d="M210 150 L300 88 L420 92 L405 150" fill="none" stroke="#57534e" strokeWidth="7"/>
      <rect x="105" y="72" width="175" height="82" rx="22" fill={col.hex}/>
      <path d="M105 94 Q192 42 280 94 L280 82 Q192 58 105 82Z" fill={outfitById(fit.outfit).accent}/>
      <rect x="122" y="102" width="140" height="34" rx="10" fill="#292524"/>
      <text x="192" y="126" textAnchor="middle" fontSize="17" fill="#fde68a" fontWeight="700">ঢাকা</text>
      <circle cx="330" cy="96" r="17" fill={SKIN_TONES[fit.skin]}/><path d="M313 92 a17 17 0 0 1 34 0Z" fill="#006a4e"/>
      <path d="M330 112 L405 152" stroke="#57534e" strokeWidth="6"/>
    </svg>);
  const isMicro=model.id==='micro', isSuv=model.id==='suv';
  const body=isMicro?"M62 138 L62 58 Q62 42 80 42 L392 42 Q414 42 424 66 L446 108 Q452 122 444 138 L420 150 L112 150Z":isSuv?"M58 142 L66 78 Q68 52 96 48 L300 44 Q340 44 366 66 L420 104 Q448 118 446 142 L418 152 L96 152Z":"M56 144 L76 104 Q92 82 132 76 L210 50 Q228 36 272 40 L340 48 Q390 54 430 96 L456 118 Q468 132 456 144 L420 152 L108 152Z";
  const win=isMicro?"M78 58 L388 58 L402 94 L78 94Z":isSuv?"M96 62 L292 60 Q326 62 350 80 L388 104 L96 104Z":"M150 84 L224 54 L276 56 L332 62 Q372 68 402 96 L150 96Z";
  return (<svg viewBox="0 0 540 210" className="car-side" role="img" aria-label={`${model.name} preview`}>
    {fit.underglow && <ellipse cx="270" cy="180" rx="205" ry="15" fill="#38bdf8" opacity="0.38"/>}
    <ellipse cx="268" cy="176" rx="215" ry="12" fill="rgba(0,0,0,0.13)"/>
    <path d={body} fill={col.hex} stroke="rgba(0,0,0,0.18)" strokeWidth="2"/><path d={win} fill="#243b55"/>
    <path d={win} fill="rgba(255,255,255,0.16)" transform="translate(-8 3) scale(0.96 1)"/>
    {!isMicro && <rect x={isSuv?205:250} y={isSuv?56:48} width="54" height="10" rx="4" fill="#1f2a3a"/>}
    {fit.decal==='stripe' && <g><rect x="70" y="116" width="372" height="9" fill="#fff" opacity="0.9"/><rect x="70" y="128" width="372" height="5" fill="#fff" opacity="0.55"/></g>}
    {fit.decal==='flag' && <g><rect x="215" y="106" width="92" height="26" rx="4" fill="#006a4e"/><circle cx="261" cy="119" r="10" fill="#f42a41"/></g>}
    {fit.decal==='gold' && <rect x="72" y="112" width="370" height="5" fill="#e5b83b"/>}
    {fit.decal==='check' && <g fill="#111827">{Array.from({length:16}).map((_,i)=><rect key={i} x={84+i*22} y={112+(i%2)*9} width="11" height="9"/>)}</g>}
    <rect x="428" y="106" width="22" height="12" rx="5" fill="#fef3a0"/><rect x="62" y="112" width="16" height="12" rx="5" fill="#ef4444"/>
    <rect x="76" y="142" width="376" height="8" rx="4" fill="rgba(0,0,0,0.18)"/>
    {[150,405].map(cx=>(<g key={cx}><circle cx={cx} cy="152" r="27" fill="#1c1f24"/><circle cx={cx} cy="152" r="16" fill={rim} stroke="#555" strokeWidth="2"/>{[0,60,120,180,240,300].map(a=><line key={a} x1={cx} y1="152" x2={cx+14*Math.cos(a*Math.PI/180)} y2={152+14*Math.sin(a*Math.PI/180)} stroke="#6b7280" strokeWidth="3"/>)}<circle cx={cx} cy="152" r="5" fill="#374151"/></g>))}
  </svg>);
}

export function DriverAvatar({fit,size=200}){
  const o=outfitById(fit.outfit), skin=SKIN_TONES[fit.skin]||SKIN_TONES[1];
  const beard=fit.extras?.includes('beard'), smile=fit.extras?.includes('smile'), watch=fit.extras?.includes('watch');
  const scarfHead=fit.headwear==='scarf';
  const torso={
    panjabi:<g><path d="M38 230 L48 132 Q52 108 105 104 Q158 108 162 132 L172 230Z" fill={o.top}/><rect x="96" y="110" width="18" height="120" fill={o.accent} opacity="0.85"/><circle cx="105" cy="128" r="4" fill="#fff7d6"/><circle cx="105" cy="148" r="4" fill="#fff7d6"/><circle cx="105" cy="168" r="4" fill="#fff7d6"/><path d="M82 106 Q105 124 128 106 L120 128 Q105 138 90 128Z" fill={o.accent}/></g>,
    shirt:<g><path d="M42 230 L52 134 Q56 108 105 104 Q154 108 158 134 L168 230Z" fill={o.top}/><path d="M92 104 L105 132 L118 104 L112 150 L105 230 L98 150Z" fill="#eff6ff"/><circle cx="105" cy="168" r="3" fill="#334155"/><circle cx="105" cy="188" r="3" fill="#334155"/><path d="M52 160 H162" stroke="rgba(255,255,255,0.5)" strokeWidth="5"/></g>,
    tshirt:<g><path d="M44 230 L54 136 Q58 108 105 104 Q152 108 156 136 L166 230Z" fill={o.top}/><ellipse cx="105" cy="114" rx="20" ry="10" fill="none" stroke={o.accent} strokeWidth="6"/><rect x="82" y="172" width="46" height="26" rx="6" fill={o.accent}/><text x="105" y="190" textAnchor="middle" fontSize="13" fontWeight="800" fill="#7c2d12">DHAKA</text></g>,
    blazer:<g><path d="M42 230 L52 134 Q56 108 105 104 Q154 108 158 134 L168 230Z" fill={o.top}/><path d="M84 104 L105 150 L126 104 L118 104 L105 124 L92 104Z" fill="#f8fafc"/><path d="M84 104 L99 150 L82 230 L52 230 L60 150Z" fill="#16283f"/><path d="M126 104 L111 150 L128 230 L158 230 L150 150Z" fill="#16283f"/><rect x="100" y="126" width="10" height="34" fill="#b91c1c"/><circle cx="132" cy="178" r="6" fill="#facc15"/></g>,
    jersey:<g><path d="M44 230 L54 136 Q58 108 105 104 Q152 108 156 136 L166 230Z" fill={o.top}/><path d="M54 150 Q105 132 156 150 L156 166 Q105 148 54 166Z" fill={o.accent} opacity="0.9"/><ellipse cx="105" cy="196" rx="15" ry="15" fill="#f42a41"/><path d="M88 104 Q105 122 122 104 L118 132 Q105 140 92 132Z" fill="#fff"/></g>,
    kurti:<g><path d="M44 230 L54 136 Q58 108 105 104 Q152 108 156 136 L166 230Z" fill={o.top}/><path d="M78 108 Q105 132 132 108 L126 140 Q105 154 84 140Z" fill={o.accent}/><path d="M126 108 Q162 140 158 230 L132 230 Q138 160 118 118Z" fill={o.accent} opacity="0.9"/><circle cx="105" cy="168" r="4" fill="#fff"/><circle cx="105" cy="190" r="4" fill="#fff"/></g>,
    puller:<g><path d="M44 230 L54 136 Q58 108 105 104 Q152 108 156 136 L166 230Z" fill={o.top}/><path d="M70 110 Q105 132 140 110 L140 132 Q105 150 70 132Z" fill={o.accent}/><rect x="118" y="118" width="16" height="112" fill="#dc2626" transform="rotate(8 126 170)"/><path d="M58 230 L66 190 H144 L152 230Z" fill={o.bottom}/></g>,
  }[o.style]||null;
  return (<svg viewBox="0 0 210 230" width={size} height={size*1.1} className="driver-avatar" role="img" aria-label="Driver outfit preview">
    {torso}
    <rect x="92" y="82" width="26" height="30" rx="8" fill={skin}/>
    {scarfHead && <ellipse cx="105" cy="62" rx="48" ry="52" fill={o.top}/>}
    <ellipse cx="105" cy="62" rx="34" ry="38" fill={skin}/>
    <ellipse cx="71" cy="66" rx="7" ry="10" fill={skin}/><ellipse cx="139" cy="66" rx="7" ry="10" fill={skin}/>
    {fit.headwear==='none' && <path d="M71 58 Q72 16 105 16 Q138 16 139 58 Q128 34 105 36 Q82 34 71 58Z" fill={fit.hair||'#2b211b'}/>}
    {fit.headwear==='cap-bd' && <g><path d="M70 52 Q74 14 105 14 Q136 14 140 52Z" fill="#006a4e"/><ellipse cx="105" cy="52" rx="42" ry="8" fill="#004d37"/><circle cx="105" cy="24" r="7" fill="#f42a41"/><rect x="128" y="46" width="30" height="8" rx="4" fill="#006a4e"/></g>}
    {fit.headwear==='cap' && <g><path d="M70 52 Q74 16 105 16 Q136 16 140 52Z" fill="#334155"/><rect x="126" y="46" width="32" height="8" rx="4" fill="#1e293b"/></g>}
    {fit.headwear==='tupi' && <g><path d="M72 50 Q76 18 105 18 Q134 18 138 50Z" fill="#f8fafc"/><path d="M84 30 Q105 22 126 30" stroke="#cbd5e1" strokeWidth="4" fill="none"/><path d="M80 42 Q105 34 130 42" stroke="#e2e8f0" strokeWidth="4" fill="none"/></g>}
    {fit.headwear==='gamcha' && <g><path d="M70 54 Q74 18 105 18 Q136 18 140 54 Q122 36 105 36 Q88 36 70 54Z" fill="#2b211b"/><rect x="68" y="40" width="74" height="13" rx="6" fill="#dc2626"/><rect x="68" y="44" width="74" height="4" fill="#facc15"/></g>}
    {scarfHead && <path d="M74 44 Q105 24 136 44 L136 58 Q105 42 74 58Z" fill={o.accent}/>}
    {beard && <path d="M76 70 Q80 104 105 104 Q130 104 134 70 Q126 88 105 88 Q84 88 76 70Z" fill="#2b211b" opacity="0.92"/>}
    {fit.glasses==='sun' && <g><rect x="74" y="54" width="26" height="17" rx="6" fill="#111827"/><rect x="110" y="54" width="26" height="17" rx="6" fill="#111827"/><rect x="98" y="59" width="14" height="4" fill="#111827"/><rect x="79" y="58" width="8" height="4" fill="#fff" opacity="0.5"/><rect x="115" y="58" width="8" height="4" fill="#fff" opacity="0.5"/></g>}
    {fit.glasses==='round' && <g fill="none" stroke="#111827" strokeWidth="4"><circle cx="88" cy="62" r="13"/><circle cx="122" cy="62" r="13"/><path d="M101 60 H109"/></g>}
    {fit.glasses==='shade2' && <g><path d="M73 52 H137 L132 72 Q122 82 108 74 L102 74 Q88 82 78 72Z" fill="#92400e"/></g>}
    {fit.glasses==='none' && <g fill="#2b211b"><ellipse cx="89" cy="62" rx="5" ry="6"/><ellipse cx="121" cy="62" rx="5" ry="6"/></g>}
    <path d="M80 50 Q89 45 98 50" stroke="#2b211b" strokeWidth="3" fill="none" strokeLinecap="round"/>
    <path d="M112 50 Q121 45 130 50" stroke="#2b211b" strokeWidth="3" fill="none" strokeLinecap="round"/>
    <path d="M105 64 Q101 76 107 79" stroke="rgba(0,0,0,0.25)" strokeWidth="3" fill="none" strokeLinecap="round"/>
    {smile ? <path d="M90 84 Q105 97 120 84" stroke="#7c2d12" strokeWidth="4" fill="none" strokeLinecap="round"/> : <path d="M95 86 H115" stroke="#7c2d12" strokeWidth="4" fill="none" strokeLinecap="round"/>}
    {watch && <g><rect x="146" y="196" width="24" height="17" rx="5" fill="#111827" transform="rotate(-14 158 204)"/><circle cx="158" cy="204" r="6" fill="#f8fafc" transform="rotate(-14 158 204)"/></g>}
  </svg>);
}
