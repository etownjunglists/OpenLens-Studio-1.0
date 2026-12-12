# Changelog

## 1.0.1 - 2026-12-12

### Fixed
- **Lens tracking.** The lens was drawn mirrored left to right, so it only lined up when the face was in the centre of the frame and moved the opposite way otherwise. It now sits on its anchor landmark wherever the face is.
- **Lens size.** The lens kept one fixed size. It now scales with the measured face width, so it follows the face as it moves nearer to or farther from the camera.
- **Lens rotation.** Head pitch and yaw were applied with the wrong sign. The rotation of MediaPipe's face matrix is now applied unchanged.
- **Forensic reversal mode.** Enabling it threw an error and stopped the frame loop, because the AR canvas is WebGL-only and cannot provide a 2D context. Reversal now draws to a separate 2D output canvas.
- **Watermark.** For the same reason the watermark was never written. Each live frame is now composited (camera plus lens) into the output canvas and watermarked there.
- **Duplicate frame loop.** Loading an evidence video started a second frame loop alongside the first.

### Changed
- The MediaPipe WASM runtime is bundled from the installed `@mediapipe/tasks-vision` package instead of being loaded from jsDelivr. It now always matches the JavaScript API version.
- The face landmarker model is included in the repository (`src/assets/face_landmarker.task`) instead of being loaded from Google Cloud Storage. The app loads nothing from other hosts at runtime.
- The release zip is expanded into the repository root, with a lockfile and `.gitignore`, so the GitHub Pages workflow and issue templates take effect.

## 1.0.0

Initial release.
