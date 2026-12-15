# Aboardwise 3D Life & Cruise Simulator — `v0.5.0` (Vite + Three.js + PBR + `.glb`)

Production-ready, offline-first 3D mobile Progressive Web App (PWA) built with **Vite**, **Three.js (`PCFSoftShadowMap`, `ACESFilmicToneMapping`, `RoomEnvironment` PMREM reflections)**, **Workbox (`vite-plugin-pwa`)**, and a drop-in **glTF / `.glb` 3D Asset Pipeline**.

## What Is Included in `v0.5.0`
- **Real Three.js PBR Engine (`src/three/ThreeEngine.js`):** Real-time directional shadow maps, studio metallic/glass environment reflections, bump-mapped brick/paving/tarmac/wood textures, and UK drizzle weather with animated windscreen wipers.
- **Live `.glb` Asset Pipeline (`src/three/AssetPipeline.js`):** Preloads `public/models/starter-car.glb` (a real glTF 2.0 contoured UK hatchback with 15 nodes, 9 PBR materials, and spinning wheels). Drop any custom `.glb` car model into `public/models/starter-car.glb` and it automatically normalises scale, grounds at `Y=0`, enables shadows, and tints traffic cars!
- **Overtime Transparency + Instant Cash Side-Gig:** `Phone → Bank` displays a live **Next Payday Forecast** showing accrued overtime hours and estimated net bonus; the Work Terminal also offers a same-day **Instant Cash Parcel Run (+£45.00)**.
- **Zero-Rebuild 60 FPS Scene Graphs (`src/three/WorldBuilder.js`):** Scenes build once on transition and update only dynamic transforms (doors, traffic, wheels, NPCs, pump LCD, rain, trolley) each frame.
- **100% Offline PWA (`vite.config.js`):** Automatically bundles and precaches all JS, CSS, icons, JSON data, and `.glb` models via Workbox for Airplane Mode & sea-day play.

## Run Locally
```bash
npm install
npm run dev
```

## Deploy Automatically to Cloudflare Pages via GitHub
1. Push this folder to a new GitHub repository (e.g. `aboardwise-sim`).
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select the repository.
3. Configure the build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Click **Save and Deploy**. Every future `git push` automatically builds and updates the live offline PWA!
