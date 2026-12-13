# 🚕 Dhaka Ride — ঢাকার গাড়ি খেলা

A clean, top-down car game set in **Dhaka, Bangladesh**, built with **React + Vite + Canvas 2D** (no image assets — every vehicle, building, outfit and landmark is drawn in code).

## Run it
```bash
cd dhaka-car-game
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## 📷 Two camera views
- **Street view (🛣, default)** — chase-cam driving view: perspective roads, building facades, trees, lamps, Metro Rail train, and your car from behind (driver outfit visible through the rear window).
- **Top-down view (🛰, the previous view)** — the original clean satellite-style map view, kept fully playable.
Toggle anytime with the **"🛣 Street view / 🛰 Top view"** button (top-right), the **V** key, or the camera selector in the garage. Your choice is remembered.
Street view is optimised with a low-resolution ground pass + crisp projected road overlays, spatial bucketing of city props, and adaptive quality that lowers resolution/draw-distance automatically on slower devices.

## How to play
- **WASD / Arrow keys** — drive & steer · **Space** — brake · **Shift** — boost · **H** — horn · **Esc** — pause · **V** — switch camera view
- Touch buttons appear on mobile. Follow the orange arrow to your passenger, stop gently at the marker, then drive them to the destination and earn **৳ (taka)**. Each delivery adds time.

## Features
- **Garage with visual outfit customisation** — 5 vehicles (Green CNG, Dhaka Taxi, Sedan, Microbus, Rickshaw-Art Special), 9 paints, 5 decals (incl. rickshaw art & BD flag), and 6 driver outfits (Panjabi + gamcha, Traffic Hero hi-vis, Rickshaw Artist, Gulshan Blazer, Cricket Fan…) with a live illustrated preview.
- **A recognisable Dhaka** — Gulshan-2, Banani, Motijheel, Dhanmondi 27, Mirpur-10, Uttara, Hatirjheel lake, Ramna Park, National Parliament, Lalbagh Fort, Ahsan Manzil, Hazrat Shahjalal Airport, the elevated Metro Rail, and the Buriganga River — with Bangla + English signs.
- **Living traffic** — taxis, buses, CNGs and colourful rickshaws driving on the correct (left) side, turning at intersections, with gentle collisions and off-road slowdown.
- Clean pastel graphics, soft shadows, minimap, taka particle rewards, synthesized horn/chime sounds, and a persistent best score.
