export const WORLD = 3400;
export const ROAD_X = [400,900,1400,1900,2400,2900];
export const ROAD_Y = [500,1000,1500,2000,2500,3000];
export const SPOTS = [
  {id:'motijheel', name:'Motijheel', bn:'মতিঝিল', x:1400, y:2000, color:'#ff8a3d'},
  {id:'gulshan', name:'Gulshan-2', bn:'গুলশান', x:2400, y:1000, color:'#19b37a'},
  {id:'banani', name:'Banani', bn:'বনানী', x:1900, y:1000, color:'#2f9df4'},
  {id:'dhanmondi', name:'Dhanmondi 27', bn:'ধানমন্ডি', x:900, y:2000, color:'#9b6df3'},
  {id:'uttara', name:'Uttara Sector 7', bn:'উত্তরা', x:1400, y:500, color:'#e8487a'},
  {id:'mirpur', name:'Mirpur-10', bn:'মিরপুর', x:400, y:1000, color:'#00a8a8'},
  {id:'old', name:'Old Dhaka • Lalbagh', bn:'পুরান ঢাকা', x:900, y:3000, color:'#d97706'},
  {id:'sadarghat', name:'Sadarghat', bn:'সদরঘাট', x:1900, y:3000, color:'#2563eb'},
  {id:'hatirjheel', name:'Hatirjheel', bn:'হাতিরঝিল', x:2400, y:1500, color:'#0ea5b7'},
  {id:'airport', name:'Hazrat Shahjalal Airport', bn:'হযরত শাহজালাল বিমানবন্দর', x:2900, y:500, color:'#475569'},
  {id:'ramna', name:'Ramna Park', bn:'রমনা পার্ক', x:1400, y:1500, color:'#16a34a'},
  {id:'parliament', name:'National Parliament', bn:'জাতীয় সংসদ', x:400, y:2000, color:'#7c3aed'},
];
export const VEHICLES = [
  {id:'cng', name:'Green CNG Auto', bn:'সবুজ সিএনজি', emoji:'🛺', desc:'Nimble in Dhaka jam. Perfect for narrow Old Dhaka streets.', speed:255, accel:340, grip:7.5, len:52, wid:30, kind:'cng', price:'Free'},
  {id:'taxi', name:'Dhaka Taxi Cab', bn:'ঢাকা ট্যাক্সি', emoji:'🚕', desc:'The classic yellow-black cab. Balanced and cheerful.', speed:285, accel:310, grip:7, len:66, wid:32, kind:'taxi', price:'Free'},
  {id:'sedan', name:'Silver Sedan Pro', bn:'সেডান প্রো', emoji:'🚗', desc:'Smooth Gulshan cruiser with a calm, premium ride.', speed:330, accel:300, grip:6.2, len:70, wid:33, kind:'sedan', price:'Free'},
  {id:'micro', name:'Family Microbus', bn:'মাইক্রোবাস', emoji:'🚐', desc:'Roomy and steady. Carries the whole family to Uttara.', speed:265, accel:220, grip:5.2, len:82, wid:36, kind:'micro', price:'Free'},
  {id:'rickshawcar', name:'Rickshaw-Art Special', bn:'রিকশা-আর্ট স্পেশাল', emoji:'🎨', desc:'Hand-painted Dhaka art, parrots and all. Pure joy.', speed:300, accel:330, grip:7.8, len:68, wid:32, kind:'art', price:'Free'},
];
export const COLORS = [
  {name:'Dhaka Green', hex:'#12a15c'},{name:'Taxi Yellow', hex:'#f7b731'},{name:'Sky Blue', hex:'#2f9df4'},
  {name:'Coral Red', hex:'#ef4756'},{name:'Mint', hex:'#2ed3b7'},{name:'Royal Purple', hex:'#7c5cf0'},
  {name:'Pearl White', hex:'#f1f5f9'},{name:'Sunset Orange', hex:'#ff7a29'},{name:'Panjabi Pink', hex:'#f687b3'},
];
export const DECALS = [
  {id:'none', name:'Clean', icon:'○'},{id:'stripe', name:'Speed Stripe', icon:'≡'},
  {id:'rickshaw', name:'Rickshaw Art', icon:'✿'},{id:'flag', name:'BD Flag', icon:'🇧🇩'},
  {id:'neon', name:'Neon Glow', icon:'✦'},
];
export const OUTFITS = [
  {id:'shirt', name:'Classic Shirt', bn:'ক্লাসিক শার্ট', desc:'Crisp shirt, cool shades — ready for Banani.', torso:'#2f9df4', sleeve:'#2f9df4', hat:'hair', glasses:true, scarf:null, skin:'#b9784f'},
  {id:'panjabi', name:'White Panjabi', bn:'সাদা পাঞ্জাবি', desc:'Elegant white panjabi with a teal gamcha.', torso:'#f8fafc', sleeve:'#f8fafc', hat:'topi', glasses:false, scarf:'#14b8a6', skin:'#a66a42'},
  {id:'hero', name:'Traffic Hero', bn:'ট্রাফিক হিরো', desc:'Hi-vis vest. You are the jam’s best friend.', torso:'#facc15', sleeve:'#334155', hat:'cap', glasses:true, scarf:null, skin:'#8d5a33'},
  {id:'artist', name:'Rickshaw Artist', bn:'রিকশা শিল্পী', desc:'Rainbow kurta, gamcha and endless colour.', torso:'#ec4899', sleeve:'#f97316', hat:'hair', glasses:false, scarf:'#facc15', skin:'#b9784f'},
  {id:'blazer', name:'Gulshan Blazer', bn:'গুলশান ব্লেজার', desc:'Sharp blazer for Motijheel meetings.', torso:'#1e293b', sleeve:'#1e293b', hat:'hair', glasses:true, scarf:null, skin:'#c98a5a'},
  {id:'cricketer', name:'Cricket Fan', bn:'ক্রিকেট ফ্যান', desc:'Bangladesh green & red. Cheer for the Tigers!', torso:'#16a34a', sleeve:'#16a34a', hat:'cap-green', glasses:true, scarf:'#dc2626', skin:'#a66a42'},
];
export const PASSENGER_STYLES = [
  {torso:'#ef4756',skin:'#b9784f'},{torso:'#f59e0b',skin:'#8d5a33'},{torso:'#2f9df4',skin:'#c98a5a'},
  {torso:'#a855f7',skin:'#a66a42'},{torso:'#14b8a6',skin:'#b9784f'},{torso:'#f8fafc',skin:'#8d5a33'},
];
