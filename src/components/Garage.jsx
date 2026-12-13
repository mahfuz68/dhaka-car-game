import React, { useState } from 'react';
import { CAR_MODELS, CAR_COLORS, DECALS, RIMS, DRIVER_OUTFITS, GLASSES, HEADWEAR, EXTRAS, SKIN_TONES, DEFAULT_FIT, carById, colorById, outfitById } from '../game/outfits.js';
import { CarSidePreview, DriverAvatar, Skyline } from './Previews.jsx';

export default function Garage({ fit, setFit, onClose, onDone }){
  const [tab,setTab]=useState('car');
  const set=(patch)=>setFit(f=>({...f,...patch}));
  const toggleExtra=(id)=>setFit(f=>({...f,extras:f.extras.includes(id)?f.extras.filter(e=>e!==id):[...f.extras,id]}));
  const model=carById(fit.carModel), outfit=outfitById(fit.outfit);
  return (<div className="garage-overlay" role="dialog" aria-modal="true" aria-label="Garage customisation">
    <div className="garage-panel">
      <header className="garage-head">
        <div><div className="eyebrow">GARAGE · গ্যারেজ</div><h2>Your look, your Dhaka ride</h2><p>Pick a car, paint, decal — then dress the driver. Everything updates live here and in-game.</p></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close garage">✕</button>
      </header>
      <div className="garage-body">
        <aside className="preview-card">
          <div className="preview-sky"><Skyline className="skyline-svg"/></div>
          <DriverAvatar fit={fit} size={150}/>
          <div className="preview-car"><CarSidePreview fit={fit}/></div>
          <div className="preview-name">
            <strong>{outfit.name} driver</strong><span>{model.name} · {colorById(fit.carColor).name}</span>
            <div className="preview-tags"><span>{model.badge}</span><span>{outfit.bn}</span>{fit.underglow&&<span>Underglow</span>}</div>
          </div>
          <div className="fit-actions">
            <button className="btn-primary" onClick={onDone}>✓ Ready to drive</button>
            <button className="btn-ghost" onClick={()=>setFit(DEFAULT_FIT)}>Reset look</button>
          </div>
        </aside>
        <section className="garage-options">
          <nav className="tabs" aria-label="Garage tabs">
            {[['car','🚗 Car & Paint'],['driver','👕 Driver Outfit'],['extras','🕶️ Finishing touches']].map(([id,label])=>(
              <button key={id} className={tab===id?'tab active':'tab'} onClick={()=>setTab(id)}>{label}</button>))}
          </nav>
          {tab==='car' && <>
            <h3>Car model</h3>
            <div className="opt-grid">
              {CAR_MODELS.map(m=>(<button key={m.id} className={'opt-card'+(fit.carModel===m.id?' sel':'')} onClick={()=>set({carModel:m.id})}>
                <strong>{m.name}</strong><span className="bn">{m.bn}</span><p>{m.desc}</p><em>{m.badge} · {m.top} km/h</em></button>))}
            </div>
            <h3>Paint colour</h3>
            <div className="swatches">{CAR_COLORS.map(c=>(<button key={c.id} title={c.name} aria-label={c.name} className={'swatch'+(fit.carColor===c.id?' sel':'')} style={{background:c.hex}} onClick={()=>set({carColor:c.id})}>{fit.carColor===c.id&&'✓'}</button>))}</div>
            <p className="pick-label">{colorById(fit.carColor).name}</p>
            <h3>Decal & wheels</h3>
            <div className="chip-row">{DECALS.map(d=>(<button key={d.id} className={'chip'+(fit.decal===d.id?' sel':'')} onClick={()=>set({decal:d.id})}>{d.name}{d.sub&&<small>{d.sub}</small>}</button>))}</div>
            <div className="chip-row">{RIMS.map(r=>(<button key={r.id} className={'chip'+(fit.rim===r.id?' sel':'')} onClick={()=>set({rim:r.id})}><span className="rim-dot" style={{background:r.spoke}}/> {r.name}</button>))}</div>
            <label className="toggle-row"><input type="checkbox" checked={!!fit.underglow} onChange={e=>set({underglow:e.target.checked})}/> Neon underglow <span>soft cyan pool under the car</span></label>
          </>}
          {tab==='driver' && <>
            <h3>What is the driver wearing?</h3>
            <div className="opt-grid">
              {DRIVER_OUTFITS.map(o=>(<button key={o.id} className={'opt-card'+(fit.outfit===o.id?' sel':'')} onClick={()=>set({outfit:o.id})}>
                <span className="cloth-preview"><DriverAvatar fit={{...fit,outfit:o.id,headwear:'none',glasses:'none',extras:[]}} size={54}/></span>
                <strong>{o.name}</strong><span className="bn">{o.bn}</span><p>{o.desc}</p></button>))}
            </div>
            <h3>Skin tone</h3>
            <div className="swatches">{SKIN_TONES.map((s,i)=>(<button key={s} aria-label={'Skin tone '+(i+1)} className={'swatch skin'+(fit.skin===i?' sel':'')} style={{background:s}} onClick={()=>set({skin:i})}>{fit.skin===i&&'✓'}</button>))}</div>
          </>}
          {tab==='extras' && <>
            <h3>Glasses</h3>
            <div className="chip-row">{GLASSES.map(g=>(<button key={g.id} className={'chip'+(fit.glasses===g.id?' sel':'')} onClick={()=>set({glasses:g.id})}>{g.name}</button>))}</div>
            <h3>Headwear / hair</h3>
            <div className="chip-row">{HEADWEAR.map(h=>(<button key={h.id} className={'chip'+(fit.headwear===h.id?' sel':'')} onClick={()=>set({headwear:h.id})}>{h.name}</button>))}</div>
            <h3>Extras</h3>
            <div className="chip-row">{EXTRAS.map(e=>(<button key={e.id} className={'chip'+(fit.extras.includes(e.id)?' sel':'')} onClick={()=>toggleExtra(e.id)}>{fit.extras.includes(e.id)?'✓ ':''}{e.name}</button>))}</div>
            <div className="notice">💡 In-game you will see your driver’s outfit colour through the car roof — and a rickshaw driver pedalling in your colours. Try the <b>Bangladesh Jersey + Cap</b> on match day!</div>
          </>}
        </section>
      </div>
    </div>
  </div>);
}
