# 🚗 Dhaka Drift — ঢাকা ড্রাইভ

A clean, sunlit car & outfit driving game set in **Dhaka, Bangladesh**, built with **React + Vite + Canvas 2D** (zero external image or audio assets — every vehicle, landmark, outfit, and sound effect is generated in code).

## Run it
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## How to play
- **WASD / Arrow keys** — drive & steer
- **Space** — handbrake drift (leaves skid marks)
- **V** — switch between **🛣 Street view** (3D chase-cam, default) and **🛰 Top-down view**
- **H** — horn · **M** — mute/unmute · **P / Esc** — pause
- **Mobile** — on-screen steering joystick & Brake/Gas pedals
- Follow the pink **★** beacon and compass arrow to deliver hot biryani across Dhaka landmarks, collect spinning **৳** coins (`+৳10`), and avoid heavy crashes (or get repaired for `৳150`).

## Features
- **Garage & Driver Customisation** — 4 vehicles (*Sedan*, *SUV*, *Microbus*, *Rickshaw*), 12 paint colours, 5 decals (including *Bangladesh Stripe* and *Taxi Check*), 4 rim styles, neon underglow, 8 driver outfits (*White Panjabi*, *Festive Panjabi*, *Formal Shirt*, *T-Shirt & Jeans*, *Blazer Suit*, *Bangladesh Jersey*, *Kurti & Scarf*, *Rickshaw Puller*), skin tones, glasses, headwear, and extras with live SVG previews and persistence in `localStorage`.
- **14 Dhaka Landmarks** — *Jatiya Sangsad Bhaban*, *Hatirjheel Lake*, *Ahsan Manzil*, *Lalbagh Fort*, *Baitul Mukarram*, *Curzon Hall*, *Suhrawardy Uddyan*, *Gulshan Avenue*, *Metro Rail Station*, *Sadarghat Riverfront*, *Mirpur Zoo & Garden*, *Hazrat Shahjalal Intl Airport*, *Mirpur Sher-e-Bangla Stadium*, and *Motijheel*.
- **Living Left-Hand Dhaka Traffic** — cars, rickshaws, CNGs, and buses driving on the left side, braking for your car ahead, and turning at intersections.
