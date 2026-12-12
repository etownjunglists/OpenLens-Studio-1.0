import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';

const outDir = path.resolve('public/lenses');
fs.mkdirSync(outDir, { recursive: true });

const starterLenses = [
  {
    fileName: 'cyber-visor.openlens',
    thumbnail: '🕶️',
    description: 'High-contrast neon visor anchored to the nose bridge.',
    manifest: {
      formatVersion: '1.0.0',
      name: 'Cyberpunk Visor',
      author: 'OpenLens Core',
      tracking: 'face_mesh_478',
      capabilities: { modifiesFacialGeometry: false, warpScale: 1.0, colorInvertible: true },
      anchors: [{ landmarkIndex: 168, scale: [1.0, 1.0, 1.0], offset: [0, 0, 0], rotation: [0, 0, 0] }],
      primitive: { shape: 'box', args: [0.58, 0.15, 0.05], color: '#38bdf8', emissive: '#0284c7' }
    }
  },
  {
    fileName: 'halo-crown.openlens',
    thumbnail: '😇',
    description: 'Floating golden torus halo tracked above the forehead.',
    manifest: {
      formatVersion: '1.0.0',
      name: 'Solar Halo',
      author: 'OpenLens Core',
      tracking: 'face_mesh_478',
      capabilities: { modifiesFacialGeometry: false, warpScale: 1.0, colorInvertible: true },
      anchors: [{ landmarkIndex: 10, scale: [1.0, 1.0, 1.0], offset: [0, 0.35, -0.1], rotation: [1.3, 0, 0] }],
      primitive: { shape: 'torus', args: [0.32, 0.03, 16, 48], color: '#facc15', emissive: '#ca8a04' }
    }
  },
  {
    fileName: 'forensic-audit-grid.openlens',
    thumbnail: '📐',
    description: 'Diagnostic wireframe sphere for calibration and landmark verification.',
    manifest: {
      formatVersion: '1.0.0',
      name: 'Calibration Mesh',
      author: 'OpenLens Forensics',
      tracking: 'face_mesh_478',
      capabilities: { modifiesFacialGeometry: false, warpScale: 1.0, colorInvertible: true },
      anchors: [{ landmarkIndex: 4, scale: [0.35, 0.35, 0.35], offset: [0, 0, 0.05], rotation: [0, 0, 0] }],
      primitive: { shape: 'icosahedron', args: [0.4, 1], color: '#4ade80', emissive: '#16a34a', wireframe: true }
    }
  }
];

async function buildPack() {
  const galleryIndex = [];
  for (const lens of starterLenses) {
    const zip = new JSZip();
    zip.file('manifest.json', JSON.stringify(lens.manifest, null, 2));
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    fs.writeFileSync(path.join(outDir, lens.fileName), buffer);

    galleryIndex.push({
      name: lens.manifest.name,
      author: lens.manifest.author,
      description: lens.description,
      thumbnail: lens.thumbnail,
      url: `./lenses/${lens.fileName}`,
      modifiesFacialGeometry: lens.manifest.capabilities.modifiesFacialGeometry
    });
  }
  fs.writeFileSync(path.resolve('public/gallery.json'), JSON.stringify(galleryIndex, null, 2));
  console.log(`Generated ${starterLenses.length} starter .openlens files and public/gallery.json`);
}

buildPack();
