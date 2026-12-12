import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const projectDir = process.argv[2];
const outputName = process.argv[3] || 'converted-creator-lens.openlens';

if (!projectDir || !fs.existsSync(projectDir)) {
  console.error('Usage: node scripts/convert-lsproj.js <path-to-lens-studio-project-folder> [output.openlens]');
  process.exit(1);
}

function walkFiles(dir, fileList = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(fullPath, fileList);
    else fileList.push(fullPath);
  }
  return fileList;
}

async function convertProject() {
  const allFiles = walkFiles(projectDir);
  const zip = new JSZip();
  const glbFile = allFiles.find(f => /\.(glb|gltf)$/i.test(f));
  const fbxOrObj = allFiles.find(f => /\.(fbx|obj)$/i.test(f));
  const textures = allFiles.filter(f => /\.(png|jpg|jpeg)$/i.test(f) && !f.includes('Preview'));

  const manifest = {
    formatVersion: '1.0.0',
    name: path.basename(projectDir),
    author: 'Verified Lens Studio Creator',
    tracking: 'face_mesh_478',
    capabilities: { modifiesFacialGeometry: false, warpScale: 1.0, colorInvertible: true },
    anchors: [{ landmarkIndex: 168, scale: [1.0, 1.0, 1.0], offset: [0, 0, 0], rotation: [0, 0, 0] }]
  };

  if (glbFile) {
    const assetName = `assets/${path.basename(glbFile)}`;
    zip.file(assetName, fs.readFileSync(glbFile));
    manifest.anchors[0].asset = assetName;
    console.log(`Bundled 3D model: ${path.basename(glbFile)}`);
  } else if (fbxOrObj) {
    console.warn(`Found ${path.basename(fbxOrObj)}. Convert FBX/OBJ to .glb in Blender for WebGL rendering.`);
  }

  for (const tex of textures.slice(0, 5)) {
    zip.file(`assets/textures/${path.basename(tex)}`, fs.readFileSync(tex));
  }

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  fs.writeFileSync(outputName, buffer);
  console.log(`Success! Exported ${outputName} ready for OpenLens Studio.`);
}

convertProject();
