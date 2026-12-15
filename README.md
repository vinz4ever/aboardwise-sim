# Aboardwise 3D Life & Cruise Simulator — `v0.7.0` (Full-Bleed 60 FPS + Artist `.glb` Pipeline)

Offline-first mobile 3D UK Life & Cruise Simulator built with **Vite**, **Three.js**, **Workbox PWA**, and a manifest-driven **glTF / `.glb` 3D Asset Pipeline**.

## What Is New in `v0.7.0`
- **Full-Bleed 100% Screen 3D Mobile UI:** Edge-to-edge 3D viewport with frosted glassmorphic floating HUD, collapsible guide pill, smooth black fade transitions between scenes, and a single contextual interaction pill (no floating label clutter).
- **Zero-Drop Driving & Touch Steering Wheel:** Interactive floating touch-drag steering wheel with real analog steering + floating translucent GAS and BRAKE pedals that never drop your touch when approaching stops.
- **True Dual-Thumb FPS Movement:** Left floating joystick handles forward/back + left/right strafing while dragging anywhere on screen smoothly orbits the camera.
- **60 FPS GPU Optimisations:** Replaced 6-pass indoor cubemap shadows with fast 1-pass `SpotLight` shadows, added proper GPU geometry/material disposal on scene switches, throttled raycasting (10 Hz) & mini-map (15 Hz), and capped DPR cleanly.
- **Multi-Model `.glb` Asset Pipeline (`src/data/modelsManifest.json`):** Ships with 3 real `.glb` models (`starter-car.glb`, `sofa.glb`, `fridge.glb`) and 7 ready-to-enable drop-in slots (`traffic-sedan`, `house-exterior`, `tree`, `dining-table`, `human-character` with `AnimationMixer`, `petrol-pump`, `shopping-trolley`).

## Dropping In Free CC0 Artist `.glb` Models (Kenney.nl / Quaternius)
1. Download any CC0 `.glb` pack (e.g., **Kenney Car Kit**, **Kenney Furniture Kit**, **Kenney Nature Kit**, **Kenney City Kit Suburban**, **Kenney Mini Characters 1**).
2. Rename your chosen `.glb` file to match a slot in `src/data/modelsManifest.json` (for example `house-exterior.glb` or `tree.glb`) and drop it into `public/models/`.
3. Flip `"enabled": true` for that slot in `src/data/modelsManifest.json` and commit to GitHub — Cloudflare Pages builds and precaches the new 3D model automatically!
