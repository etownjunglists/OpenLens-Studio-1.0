import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Face-mesh landmarks at the left and right edge of the face.
const FACE_EDGE_LEFT = 234;
const FACE_EDGE_RIGHT = 454;
// Lens geometry is authored for a face this wide, in scene units (about a
// quarter of the frame). The lens is scaled by measured width / this value.
const REFERENCE_FACE_WIDTH = 0.55;

export class ARRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.01, 100);
    this.camera.position.z = 2;

    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(640, 480);

    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(0, 1, 2);
    this.scene.add(light, new THREE.AmbientLight(0xffffff, 0.8));

    this.anchorGroup = new THREE.Group();
    this.modelContainer = new THREE.Group();
    this.anchorGroup.add(this.modelContainer);
    this.scene.add(this.anchorGroup);

    this.gltfLoader = new GLTFLoader();
    this.customShaderMaterial = null;
    this.clock = new THREE.Clock();
    this.faceMatrix = new THREE.Matrix4();
    this.buildDefaultVisor();
  }

  buildDefaultVisor() {
    this.modelContainer.clear();
    const geometry = new THREE.BoxGeometry(0.55, 0.16, 0.05);
    const material = this.customShaderMaterial ?? new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      roughness: 0.2,
      metalness: 0.8
    });
    this.modelContainer.add(new THREE.Mesh(geometry, material));
  }

  buildFromManifest(manifest) {
    this.modelContainer.clear();
    const prim = manifest?.primitive;
    let geometry;

    if (prim?.shape === 'torus') {
      geometry = new THREE.TorusGeometry(...(prim.args ?? [0.32, 0.03, 16, 48]));
    } else if (prim?.shape === 'icosahedron') {
      geometry = new THREE.IcosahedronGeometry(...(prim.args ?? [0.4, 1]));
    } else {
      geometry = new THREE.BoxGeometry(...(prim?.args ?? [0.55, 0.16, 0.05]));
    }

    const material = this.customShaderMaterial ?? new THREE.MeshStandardMaterial({
      color: prim?.color ?? '#38bdf8',
      emissive: prim?.emissive ?? '#0284c7',
      roughness: 0.25,
      metalness: 0.75,
      wireframe: Boolean(prim?.wireframe)
    });

    this.modelContainer.add(new THREE.Mesh(geometry, material));
  }

  applyCustomGLSL(fragmentShaderCode, uniformsConfig = {}) {
    if (!fragmentShaderCode) {
      this.customShaderMaterial = null;
      return;
    }
    this.customShaderMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uTint: { value: new THREE.Color(uniformsConfig.tint ?? '#38bdf8') }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'void main() {',
        '  vUv = uv;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: fragmentShaderCode,
      transparent: true
    });
  }

  async loadGLBFromArrayBuffer(arrayBuffer) {
    return new Promise((resolve, reject) => {
      this.gltfLoader.parse(
        arrayBuffer,
        '',
        (gltf) => {
          this.modelContainer.clear();
          this.modelContainer.add(gltf.scene);
          resolve(gltf.scene);
        },
        (error) => reject(error)
      );
    });
  }

  updateFromLandmarks(landmarks, manifest, matrixData = null) {
    if (!landmarks || landmarks.length === 0) {
      this.anchorGroup.visible = false;
      return;
    }
    this.anchorGroup.visible = true;

    if (this.customShaderMaterial) {
      this.customShaderMaterial.uniforms.uTime.value = this.clock.getElapsedTime();
    }

    const anchor = manifest?.anchors?.[0] ?? {};
    const anchorIdx = anchor.landmarkIndex ?? 168;
    const face = landmarks[0];
    const point = face[anchorIdx];

    // Size of the camera's view at the z = 0 plane, where the lens is placed.
    const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.position.z;
    const viewWidth = viewHeight * this.camera.aspect;

    // Landmarks are normalized image coordinates: x grows right, y grows down.
    // Staying on the z = 0 plane makes the anchor project exactly onto the landmark.
    this.anchorGroup.position.set((point.x - 0.5) * viewWidth, -(point.y - 0.5) * viewHeight, 0);

    // Follow the face as it moves nearer or farther. Landmark z uses the same
    // scale as x, so this 3D width holds up when the head turns.
    const left = face[FACE_EDGE_LEFT];
    const right = face[FACE_EDGE_RIGHT];
    const faceWidth = Math.hypot(
      (right.x - left.x) * viewWidth,
      (right.y - left.y) * viewHeight,
      (right.z - left.z) * viewWidth
    );
    this.anchorGroup.scale.setScalar(faceWidth / REFERENCE_FACE_WIDTH);

    if (matrixData && matrixData.length === 16) {
      // MediaPipe's face matrix uses the same axes as the Three.js camera
      // (x right, y up, looking down -z), so its rotation applies unchanged.
      this.anchorGroup.quaternion.setFromRotationMatrix(this.faceMatrix.fromArray(matrixData));
    }

    const offset = anchor.offset ?? [0, 0, 0];
    const rotation = anchor.rotation ?? [0, 0, 0];
    const scale = anchor.scale ?? [1.0, 1.0, 1.0];

    this.modelContainer.position.set(offset[0], offset[1], offset[2]);
    this.modelContainer.rotation.set(rotation[0], rotation[1], rotation[2]);
    this.modelContainer.scale.set(scale[0], scale[1], scale[2]);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
