# Contributing to OpenLens Studio

Thank you for helping build an open, accessible, and transparent AR ecosystem! Everyone is welcome to contribute code, 3D assets, or community `.openlens` filters.

## Submitting a Community `.openlens` Filter
1. **Fork & Clone** this repository.
2. **Create your `.openlens` archive** using OpenLens Studio's export tool or by zipping a valid `manifest.json` alongside your `.glb` 3D models (`< 5 MB` recommended).
3. **Declare Capabilities Honestly:** Your `manifest.json` must accurately declare whether the lens modifies facial geometry (`modifiesFacialGeometry: true/false`) and include its deterministic `warpScale`.
4. **Add to the Gallery:** Place your `.openlens` file inside `public/lenses/` and add an entry to `scripts/build-starter-pack.js`.
5. **Open a Pull Request:** Submit a PR confirming that you hold an open license (CC0, CC-BY, MIT, or Apache-2.0) for all bundled assets.

## Safety & Ethical Standards
Pull Requests will be rejected if a lens:
- Impersonates a real living person or public official without consent.
- Attempts to strip, spoof, or obscure the C2PA spatial watermark layer.
- Contains malicious scripts or obfuscated payloads.
