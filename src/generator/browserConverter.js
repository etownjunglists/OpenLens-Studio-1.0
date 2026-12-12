import JSZip from 'jszip';

export async function convertProjectFilesToOpenLens(fileList) {
  const files = Array.from(fileList);
  if (files.length === 0) throw new Error('No files selected.');

  const zip = new JSZip();
  const rootFolderName = files[0].webkitRelativePath?.split('/')[0] || 'Converted-Creator-Lens';
  const glbFile = files.find(f => /\.(glb|gltf)$/i.test(f.name));
  const legacy3D = files.find(f => /\.(fbx|obj)$/i.test(f.name));
  const textures = files.filter(f => /\.(png|jpg|jpeg)$/i.test(f.name) && !f.name.toLowerCase().includes('preview'));

  const manifest = {
    formatVersion: '1.0.0',
    name: rootFolderName,
    author: 'Verified Lens Studio Creator',
    tracking: 'face_mesh_478',
    capabilities: { modifiesFacialGeometry: false, warpScale: 1.0, colorInvertible: true },
    anchors: [{ landmarkIndex: 168, scale: [1.0, 1.0, 1.0], offset: [0, 0, 0], rotation: [0, 0, 0] }]
  };

  let statusNote = `Converted "${rootFolderName}"`;

  if (glbFile) {
    const assetPath = `assets/${glbFile.name}`;
    zip.file(assetPath, await glbFile.arrayBuffer());
    manifest.anchors[0].asset = assetPath;
    statusNote += ` with 3D model (${glbFile.name}).`;
  } else if (legacy3D) {
    statusNote += ` — Warning: Found ${legacy3D.name}. Convert FBX/OBJ to .glb in Blender for WebGL rendering.`;
  } else {
    statusNote += ' (no 3D .glb found; loaded default anchor mesh).';
  }

  for (const tex of textures.slice(0, 5)) {
    zip.file(`assets/textures/${tex.name}`, await tex.arrayBuffer());
  }

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  const blob = await zip.generateAsync({ type: 'blob' });

  return {
    blob,
    fileName: `${rootFolderName.toLowerCase().replace(/\s+/g, '-')}.openlens`,
    statusNote
  };
}
