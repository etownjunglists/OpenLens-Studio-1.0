# OpenLens Studio

An open-source, browser-based AR lens engine and `.openlens` file standard built on MediaPipe and Three.js—designed for universal accessibility, AI-assisted creation, and forensic accountability.

## Key Features
- **Open `.openlens` Format:** Standard ZIP archives containing `manifest.json`, `.glb` 3D models, and `.glsl` shaders.
- **6-DoF Face & Head Tracking:** Real-time 478-point facial landmark tracking with full 3D pitch, yaw, and roll matrix alignment running 100% locally in your browser.
- **Creator Migration Tool:** Convert local Lens Studio project folders into portable `.openlens` packages directly in the browser or via CLI.
- **Forensic Reversal & C2PA Watermarking:** Embeds cryptographic lens hashes into output frames and provides an inverse-transformation mode to verify and reconstruct unedited footage.

## Quick Start
```bash
npm install
npm run dev
```

## Project Structure
```
index.html                  App shell and UI
src/main.js                 App entry: tracking loop, lens loading, UI wiring
src/engine/renderer.js      Three.js AR renderer
src/forensics/reverser.js   Lens hashing, watermarking and reversal
src/generator/              In-browser Lens Studio project converter
scripts/                    CLI tools: starter pack builder, Lens Studio converter
public/                     Static files; starter lenses and gallery.json are generated here
.github/                    Pages deploy workflow and issue templates
```

## Using in Zoom, Discord, or Teams
1. Run the app locally or open your deployed GitHub Pages URL.
2. Open **OBS Studio** (free & open-source), add a **Window Capture** or **Browser Source** pointed at OpenLens Studio, and click **Start Virtual Camera**.
3. Select **OBS Virtual Camera** inside your video call app.
