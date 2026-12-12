import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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
    const point = landmarks[0][anchorIdx];

    this.anchorGroup.position.set((point.x - 0.5) * -2.2, -(point.y - 0.5) * 1.65, -point.z * 2);

    if (matrixData && matrixData.length === 16) {
      const m = new THREE.Matrix4().fromArray(matrixData);
      const rot = new THREE.Euler().setFromRotationMatrix(m);
      this.anchorGroup.rotation.set(-rot.x, -rot.y, rot.z);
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
