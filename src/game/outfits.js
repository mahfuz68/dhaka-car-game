// ---- Car & driver outfit catalogue ---------------------------------------

export const CAR_MODELS = [
  { id:'sedan',   name:'Sedan',      bn:'সেডান',       desc:'Toyota-style family car — smooth & balanced for Dhaka traffic', len:86,  wid:44,  top:238, accel:520,  grip:6.2, badge:'Corolla Class' },
  { id:'suv',     name:'SUV',        bn:'এসইউভি',      desc:'High seating, tough suspension — great off-road shortcuts',  len:94,  wid:48,  top:212, accel:460,  grip:5.4, badge:'Prado Class' },
  { id:'micro',   name:'Microbus',   bn:'মাইক্রোবাস', desc:'HiAce-style van. Big, comfy, carries the whole family',          len:102, wid:50,  top:186, accel:380,  grip:5.0, badge:'HiAce Class' },
  { id:'rickshaw',name:'Rickshaw',   bn:'রিকশা',       desc:'The king of Dhaka lanes — light, nimble, pure nostalgia',        len:64,  wid:38,  top:128, accel:340,  grip:7.5, badge:'Dhaka Classic' },
];

export const CAR_COLORS = [
  { id:'pearl',  name:'Pearl White',    hex:'#f4f6f8', trim:'#1f2937' },
  { id:'black',  name:'Midnight Black', hex:'#23272e', trim:'#e5e7eb' },
  { id:'silver', name:'Silver',         hex:'#c7ccd4', trim:'#1f2937' },
  { id:'yellow', name:'Dhaka Yellow',   hex:'#f6c945', trim:'#1f2937' },
  { id:'green',  name:'Rickshaw Green', hex:'#1faa74', trim:'#083344' },
  { id:'red',    name:'Jamuna Red',     hex:'#d63a3a', trim:'#7f1d1d' },
  { id:'blue',   name:'Padma Blue',     hex:'#2f7fd0', trim:'#0c2d4d' },
  { id:'teal',   name:'Hatirjheel Teal',hex:'#14b8a6', trim:'#134e4a' },
  { id:'orange', name:'Orange',         hex:'#f97316', trim:'#7c2d12' },
  { id:'purple', name:'Dusk Purple',    hex:'#7c5cb8', trim:'#2e1065' },
  { id:'pink',   name:'Old Dhaka Pink', hex:'#e88bb0', trim:'#831843' },
  { id:'brown',  name:'Savar Bronze',   hex:'#a97c50', trim:'#451a03' },
];

export const DECALS = [
  { id:'none',   name:'Clean — No Decal' },
  { id:'stripe', name:'Centre Stripe' },
  { id:'flag',   name:'Bangladesh Stripe', sub:'Green + red disc' },
  { id:'gold',   name:'Gold Trim' },
  { id:'check',  name:'Taxi Check' },
];

export const RIMS = [
  { id:'classic', name:'Classic', spoke:'#9aa3ad' },
  { id:'sport',   name:'Sport Black', spoke:'#27272a' },
  { id:'gold',    name:'Gold', spoke:'#d4a017' },
  { id:'white',   name:'Pearl White', spoke:'#f8fafc' },
];

// Clothes the driver can wear. `top` is the visible torso colour in-game.
export const DRIVER_OUTFITS = [
  { id:'panjabi-white', name:'White Panjabi', bn:'পাঞ্জাবি', desc:'Classic white panjabi + pajama — Jummah fresh', top:'#f8fafc', bottom:'#e2e8f0', accent:'#b6a58a', style:'panjabi' },
  { id:'panjabi-green', name:'Festive Panjabi', bn:'উৎসবের পাঞ্জাবি', desc:'Deep green panjabi with gold buttons', top:'#0f766e', bottom:'#f1f5f9', accent:'#facc15', style:'panjabi' },
  { id:'shirt', name:'Formal Shirt', bn:'শার্ট', desc:'Checked shirt & trousers — office ready', top:'#60a5fa', bottom:'#334155', accent:'#dbeafe', style:'shirt' },
  { id:'tshirt', name:'T-Shirt & Jeans', bn:'টি-শার্ট', desc:'Casual tee and jeans for a Gulshan cruise', top:'#f97316', bottom:'#2563eb', accent:'#ffedd5', style:'tshirt' },
  { id:'blazer', name:'Blazer Suit', bn:'ব্লেজার', desc:'Navy blazer, white shirt — boardroom style', top:'#1e3a5f', bottom:'#111827', accent:'#f8fafc', style:'blazer' },
  { id:'jersey', name:'Bangladesh Jersey', bn:'বাংলাদেশ জার্সি', desc:'Green Tigers jersey — match day pride', top:'#006a4e', bottom:'#f8fafc', accent:'#f42a41', style:'jersey' },
  { id:'kurti', name:'Kurti & Scarf', bn:'কুর্তি', desc:'Elegant kurti with a matching scarf', top:'#db2777', bottom:'#fdf2f8', accent:'#fbcfe8', style:'kurti' },
  { id:'puller', name:'Rickshaw Puller', bn:'রিকশা চালক', desc:'Lungi & gamcha — the original Dhaka driver', top:'#eab308', bottom:'#16a34a', accent:'#dc2626', style:'puller' },
];

export const GLASSES = [
  { id:'none', name:'No Glasses' },
  { id:'sun', name:'Black Sunglasses' },
  { id:'round', name:'Round Glasses' },
  { id:'shade2', name:'Aviator Shades' },
];

export const HEADWEAR = [
  { id:'none', name:'Natural Hair' },
  { id:'cap-bd', name:'Bangladesh Cap' },
  { id:'cap', name:'Plain Cap' },
  { id:'tupi', name:'White Tupi' },
  { id:'scarf', name:'Scarf / Hijab' },
  { id:'gamcha', name:'Gamcha Band' },
];

export const EXTRAS = [
  { id:'beard', name:'Beard' },
  { id:'smile', name:'Big Smile' },
  { id:'watch', name:'Wrist Watch' },
];

export const SKIN_TONES = ['#8d5524','#c68642','#e0ac69','#f1c27d','#ffdbac'];

export const DEFAULT_FIT = {
  carModel:'sedan', carColor:'pearl', decal:'stripe', rim:'classic', underglow:false,
  outfit:'panjabi-white', glasses:'sun', headwear:'cap-bd', extras:['beard','smile'], skin:1, hair:'#2b211b',
};

export const carById = id => CAR_MODELS.find(c=>c.id===id) || CAR_MODELS[0];
export const colorById = id => CAR_COLORS.find(c=>c.id===id) || CAR_COLORS[0];
export const outfitById = id => DRIVER_OUTFITS.find(o=>o.id===id) || DRIVER_OUTFITS[0];
