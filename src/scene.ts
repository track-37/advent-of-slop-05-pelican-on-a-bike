// Renderer, sky, lights, camera rig. Morning beach: sun out over the water
// (left), warm sand bounce, PMREM sky for image-based lighting.

import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export interface SceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  render(): void;
  resize(w: number, h: number): void;
}

interface SkyParams {
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  elevation: number; // degrees above horizon
  azimuth: number; // degrees; puts the sun over the sea (left, ahead)
}

const MORNING: SkyParams = {
  turbidity: 5.5,
  rayleigh: 1.6,
  mieCoefficient: 0.005,
  mieDirectionalG: 0.82,
  elevation: 38,
  azimuth: 215,
};

function sunDirection(p: SkyParams): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - p.elevation);
  const theta = THREE.MathUtils.degToRad(p.azimuth);
  return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
}

function applySkyParams(sky: Sky, p: SkyParams): void {
  const mat = sky.material as THREE.ShaderMaterial;
  const uni = mat.uniforms as Record<string, THREE.IUniform>;
  const set = (name: string, value: THREE.Vector3 | number): void => {
    const u = uni[name];
    if (u === undefined) return;
    if (typeof value === 'number') u.value = value;
    else (u.value as THREE.Vector3).copy(value);
  };
  set('turbidity', p.turbidity);
  set('rayleigh', p.rayleigh);
  set('mieCoefficient', p.mieCoefficient);
  set('mieDirectionalG', p.mieDirectionalG);
  set('sunPosition', sunDirection(p));
}

export function buildScene(canvas: HTMLCanvasElement): SceneHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.58;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd4e6f2, 70, 420);

  // Visible sky backdrop + a PMREM copy for IBL.
  const sky = new Sky();
  sky.scale.setScalar(800); // inside the far plane
  applySkyParams(sky, MORNING);

  const sunDir = sunDirection(MORNING);
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
  sun.position.copy(sunDir).multiplyScalar(70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -32;
  sun.shadow.camera.right = 32;
  sun.shadow.camera.top = 32;
  sun.shadow.camera.bottom = -32;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 180;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(0, 0, -12);

  const hemi = new THREE.HemisphereLight(0xbfd9e8, 0xe8d5a3, 0.25);

  const skyScene = new THREE.Scene();
  skyScene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(skyScene).texture;
  scene.environmentIntensity = 0.22; // r187: Sky IBL is HDR-bright; keep it low
  pmrem.dispose();
  scene.add(sky); // move the sky into the main scene for the backdrop

  scene.add(sun, sun.target, hemi);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900);
  camera.position.set(0, 2.4, 6.2);

  const handle: SceneHandle = {
    renderer,
    scene,
    camera,
    render() {
      renderer.render(scene, camera);
    },
    resize(w: number, h: number) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    },
  };
  return handle;
}
