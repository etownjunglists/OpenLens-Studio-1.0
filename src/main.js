import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
// MediaPipe's WASM runtime, taken from the installed package so it is served
// from this site (no CDN) and always matches the JS API version above.
import simdLoaderUrl from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import simdBinaryUrl from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import nosimdLoaderUrl from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.js?url';
import nosimdBinaryUrl from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.wasm?url';
// Face Landmarker model, kept in the repo so the app loads nothing from other hosts.
import faceModelUrl from './assets/face_landmarker.task?url';
import JSZip from 'jszip';
import { ARRenderer } from './engine/renderer.js';
import { ForensicReverser } from './forensics/reverser.js';
import { convertProjectFilesToOpenLens } from './generator/browserConverter.js';

const video = document.getElementById('webcam');
const canvas = document.getElementById('arCanvas');
// arCanvas holds the WebGL context, so it can never hand out a 2D context.
// The watermark and the reversal view need pixel access, so they use this
// 2D canvas, which sits on top of the stage and shows the final frame.
const outputCanvas = document.getElementById('outputCanvas');
const outputCtx = outputCanvas.getContext('2d', { willReadFrequently: true });
const manifestEditor = document.getElementById('manifestEditor');
const forensicLog = document.getElementById('forensicLog');
const converterStatus = document.getElementById('converterStatus');

let currentManifest = {
  formatVersion: '1.0.0',
  name: 'OpenLens Cyber Visor',
  tracking: 'face_mesh_478',
  capabilities: { modifiesFacialGeometry: false, warpScale: 1.0, colorInvertible: true },
  anchors: [{ landmarkIndex: 168, scale: [1.0, 1.0, 1.0], offset: [0, 0, 0], rotation: [0, 0, 0] }]
};
manifestEditor.value = JSON.stringify(currentManifest, null, 2);

const arRenderer = new ARRenderer(canvas);
const reverser = new ForensicReverser();
let faceLandmarker;

async function init() {
  const vision = (await FilesetResolver.isSimdSupported())
    ? { wasmLoaderPath: simdLoaderUrl, wasmBinaryPath: simdBinaryUrl }
    : { wasmLoaderPath: nosimdLoaderUrl, wasmBinaryPath: nosimdBinaryUrl };
  faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: faceModelUrl
    },
    runningMode: 'VIDEO',
    outputFacialTransformationMatrixes: true,
    numFaces: 1
  });

  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
  video.srcObject = stream;
  // Once only: loading an evidence video fires loadeddata again, which would
  // start a second frame loop alongside the first.
  video.addEventListener('loadeddata', loop, { once: true });
}

async function loop() {
  if (video.readyState >= 2) {
    const results = faceLandmarker.detectForVideo(video, performance.now());
    if (reverser.active) {
      reverser.invertTransform(outputCtx, video, results.faceLandmarks, currentManifest);
      const extractedBits = reverser.extractWatermarkBits(outputCanvas);
      const expectedHash = await reverser.computeLensHash(manifestEditor.value);
      const isMatch = reverser.verifyHashMatchesWatermark(expectedHash, extractedBits);
      forensicLog.textContent = isMatch
        ? `VERIFIED MATCH: Video watermark matches loaded .openlens (${expectedHash.slice(0, 12)}...)`
        : `Reversal Active | Watermark signature: ${extractedBits.slice(0, 16)}...`;
    } else {
      // Hash first, so the frame is drawn and watermarked without yielding in between.
      const hash = await reverser.computeLensHash(manifestEditor.value);
      const matrix = results.facialTransformationMatrixes?.[0]?.data;
      arRenderer.updateFromLandmarks(results.faceLandmarks, currentManifest, matrix);
      arRenderer.render();
      // Composite camera frame + lens into the output canvas, then watermark it.
      outputCtx.drawImage(video, 0, 0, outputCanvas.width, outputCanvas.height);
      outputCtx.drawImage(canvas, 0, 0, outputCanvas.width, outputCanvas.height);
      reverser.embedWatermark(outputCanvas, hash);
    }
  }
  requestAnimationFrame(loop);
}

async function loadOpenLensBlob(blob) {
  const zip = await JSZip.loadAsync(blob);
  const manifestText = await zip.file('manifest.json').async('string');
  currentManifest = JSON.parse(manifestText);
  manifestEditor.value = JSON.stringify(currentManifest, null, 2);

  const shaderFile = zip.file('shader.glsl');
  if (shaderFile) {
    const glslCode = await shaderFile.async('string');
    arRenderer.applyCustomGLSL(glslCode, currentManifest.shaderUniforms);
  } else {
    arRenderer.applyCustomGLSL(null);
  }

  const primaryAnchor = currentManifest.anchors?.[0];
  if (primaryAnchor?.asset && zip.file(primaryAnchor.asset)) {
    const glbBuffer = await zip.file(primaryAnchor.asset).async('arraybuffer');
    await arRenderer.loadGLBFromArrayBuffer(glbBuffer);
  } else {
    arRenderer.buildFromManifest(currentManifest);
  }

  syncSlidersFromManifest();
  const hash = await reverser.computeLensHash(manifestText);
  forensicLog.textContent = `Active: ${currentManifest.name} | SHA-256: ${hash.slice(0, 16)}...`;
}

async function initGallery() {
  const galleryContainer = document.getElementById('galleryList');
  try {
    const res = await fetch('./gallery.json');
    const items = await res.json();
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.setAttribute('role', 'listitem');
      btn.style.textAlign = 'left';
      btn.innerHTML = `<strong>${item.thumbnail} ${item.name}</strong><br><span style="font-size:0.75rem; color:#9ca3af;">${item.description}</span>`;
      btn.addEventListener('click', async () => {
        const lensRes = await fetch(item.url);
        const blob = await lensRes.blob();
        await loadOpenLensBlob(blob);
      });
      galleryContainer.appendChild(btn);
    });
  } catch {
    galleryContainer.textContent = 'Run npm run generate-lenses to populate starter pack.';
  }
}

const anchorLandmark = document.getElementById('anchorLandmark');
const sliderScale = document.getElementById('sliderScale');
const sliderOffsetY = document.getElementById('sliderOffsetY');
const sliderOffsetZ = document.getElementById('sliderOffsetZ');
const sliderRotX = document.getElementById('sliderRotX');

function syncSlidersFromManifest() {
  const anchor = currentManifest.anchors?.[0] ?? {};
  anchorLandmark.value = String(anchor.landmarkIndex ?? 168);
  sliderScale.value = anchor.scale?.[0] ?? 1.0;
  sliderOffsetY.value = anchor.offset?.[1] ?? 0;
  sliderOffsetZ.value = anchor.offset?.[2] ?? 0;
  sliderRotX.value = anchor.rotation?.[0] ?? 0;

  document.getElementById('valScale').textContent = Number(sliderScale.value).toFixed(2);
  document.getElementById('valOffsetY').textContent = Number(sliderOffsetY.value).toFixed(2);
  document.getElementById('valOffsetZ').textContent = Number(sliderOffsetZ.value).toFixed(2);
  document.getElementById('valRotX').textContent = Number(sliderRotX.value).toFixed(2);
}

function updateManifestFromSliders() {
  if (!currentManifest.anchors || currentManifest.anchors.length === 0) {
    currentManifest.anchors = [{}];
  }
  const s = parseFloat(sliderScale.value);
  const offY = parseFloat(sliderOffsetY.value);
  const offZ = parseFloat(sliderOffsetZ.value);
  const rotX = parseFloat(sliderRotX.value);

  currentManifest.anchors[0].landmarkIndex = parseInt(anchorLandmark.value, 10);
  currentManifest.anchors[0].scale = [s, s, s];
  currentManifest.anchors[0].offset = [0, offY, offZ];
  currentManifest.anchors[0].rotation = [rotX, 0, 0];

  document.getElementById('valScale').textContent = s.toFixed(2);
  document.getElementById('valOffsetY').textContent = offY.toFixed(2);
  document.getElementById('valOffsetZ').textContent = offZ.toFixed(2);
  document.getElementById('valRotX').textContent = rotX.toFixed(2);

  manifestEditor.value = JSON.stringify(currentManifest, null, 2);
}

[anchorLandmark, sliderScale, sliderOffsetY, sliderOffsetZ, sliderRotX].forEach((el) => {
  el.addEventListener('input', updateManifestFromSliders);
});

document.getElementById('exportLensBtn').addEventListener('click', async () => {
  const zip = new JSZip();
  zip.file('manifest.json', manifestEditor.value);
  const blob = await zip.generateAsync({ type: 'blob' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'custom-filter.openlens';
  a.click();
});

document.getElementById('lensUpload').addEventListener('change', async (e) => {
  if (e.target.files[0]) await loadOpenLensBlob(e.target.files[0]);
});

document.getElementById('lsprojFolderInput').addEventListener('change', async (e) => {
  if (!e.target.files || e.target.files.length === 0) return;
  try {
    converterStatus.textContent = 'Converting Lens Studio project...';
    const { blob, fileName, statusNote } = await convertProjectFilesToOpenLens(e.target.files);
    await loadOpenLensBlob(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = URL.createObjectURL(blob);
    downloadLink.download = fileName;
    downloadLink.click();
    converterStatus.textContent = statusNote;
  } catch (err) {
    converterStatus.textContent = `Conversion error: ${err.message}`;
  }
});

document.getElementById('toggleReversalBtn').addEventListener('click', (e) => {
  reverser.active = !reverser.active;
  e.target.textContent = reverser.active ? 'Disable Forensic Reversal Mode' : 'Enable Forensic Reversal Mode';
  forensicLog.textContent = reverser.active ? 'Reversal Active: Inverting lens geometry.' : 'Live AR Mode Active.';
});

document.getElementById('forensicVideoUpload').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  video.srcObject = null;
  video.src = URL.createObjectURL(file);
  video.loop = true;
  video.play();
  reverser.active = true;
  forensicLog.textContent = `Inspecting evidence file: ${file.name}`;
});

const virtualCamModal = document.getElementById('virtualCamModal');
document.getElementById('openVirtualCamGuide').addEventListener('click', () => virtualCamModal.showModal());
document.getElementById('closeVirtualCamGuide').addEventListener('click', () => virtualCamModal.close());

init();
initGallery();
syncSlidersFromManifest();
