// Entry point: canvas, scene, beach, pelican rig, tilt input, game loop.
// Day 5 — Pelican on a bike. Round 1: the beach, the rig, tilt steering and
// the speed ramp. Obstacles, swash, audio and the wreck come in later rounds.

import * as THREE from 'three';
import { buildScene } from './scene';
import { buildBeach, PLAY_MIN, PLAY_MAX } from './beach';
import { buildPelicanRig } from './pelican';
import { buildInput } from './input';

const V0 = 6; // starting speed, m/s
const RAMP = 0.34; // m/s^2 — "slowly, but it never stops increasing"
const VMAX = 20;
const LATERAL_MAX = 8.5; // m/s across the sand

const canvasEl = document.getElementById('game');
if (!(canvasEl instanceof HTMLCanvasElement)) throw new Error('#game canvas missing');
const canvas: HTMLCanvasElement = canvasEl;

const sceneHandle = buildScene(canvas);
const beach = buildBeach();
sceneHandle.scene.add(beach.group);
const rig = buildPelicanRig();
sceneHandle.scene.add(rig.group);
const input = buildInput();

const speedEl = document.getElementById('hud-speed');
const distEl = document.getElementById('hud-dist');
const tiltEl = document.getElementById('hud-tilt');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('start-btn');
const rotateEl = document.getElementById('rotate');

type Mode = 'menu' | 'run';
let mode: Mode = 'menu';
let t = 0; // seconds since the run started
let speed = 0;
let distance = 0;
let px = 0; // lateral position on the sand
let lateralVel = 0;
let steerOverride: number | null = null; // headless-test hook
let camFreeze = false;

function resize(): void {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w > 0 && h > 0) sceneHandle.resize(w, h);
}
resize();
new ResizeObserver(resize).observe(canvas);
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);

function startRun(): void {
  mode = 'run';
  t = 0;
  speed = V0;
  distance = 0;
  px = 0;
  lateralVel = 0;
  if (overlay !== null) overlay.classList.add('hidden');
}

startBtn?.addEventListener('click', () => {
  void input.requestPermission();
  startRun();
});

const SUBSTEP = 1 / 120;
let acc = 0;
let last = performance.now();
let elapsed = 0;

function step(h: number): void {
  elapsed += h;
  const steer = steerOverride ?? input.steer;
  if (mode === 'run') {
    t += h;
    speed = Math.min(VMAX, V0 + RAMP * t);
    distance += speed * h;
    input.update(h);
    const s = steerOverride ?? input.steer;
    lateralVel = s * LATERAL_MAX;
    px = THREE.MathUtils.clamp(px + lateralVel * h, PLAY_MIN, PLAY_MAX);
    beach.update(h, speed, elapsed);
  } else {
    // Menu: the beach idles, the pelican waits at the start line.
    beach.update(h, 0.6, elapsed);
  }
  rig.group.position.x = px;
  rig.update(h, {
    speed: mode === 'run' ? speed : 0.6,
    steer,
    lateralVel: mode === 'run' ? lateralVel : 0,
    t: elapsed,
  });

  // Chase camera, lagging laterally; FOV widens a little with speed.
  const cam = sceneHandle.camera;
  if (!camFreeze) {
    cam.position.x += (px * 0.55 - cam.position.x) * Math.min(1, h * 4);
    cam.position.y = 2.4;
    cam.position.z = 6.2;
    cam.lookAt(px * 0.85, 1.15, -8);
  }
  const fov = 56 + (mode === 'run' ? speed / VMAX : 0) * 10;
  if (Math.abs(cam.fov - fov) > 0.01) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}

function frame(now: number): void {
  try {
    let dt = (now - last) / 1000;
    last = now;
    dt = Math.min(dt, 0.1);
    acc += dt;
    while (acc >= SUBSTEP) {
      step(SUBSTEP);
      acc -= SUBSTEP;
    }
    sceneHandle.render();
    if (speedEl !== null) speedEl.textContent = `${Math.round(speed * 3.6)} km/h`;
    if (distEl !== null) distEl.textContent = `${Math.round(distance)} m`;
    if (tiltEl !== null) {
      tiltEl.textContent = input.tiltActive ? 'tilt' : '← → keys';
    }
  } catch (err) {
    window.lastFrameError = err instanceof Error ? (err.stack ?? err.message) : String(err);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug handle for headless tests.
declare global {
  interface Window {
    lastFrameError?: string;
    pelicanGame?: {
      get mode(): Mode;
      get speed(): number;
      get distance(): number;
      get px(): number;
      get steer(): number;
      start(): void;
      setSteer(v: number | null): void;
      freezeCam(f: boolean): void;
      camera(): THREE.PerspectiveCamera;
    };
  }
}
window.pelicanGame = {
  get mode() {
    return mode;
  },
  get speed() {
    return speed;
  },
  get distance() {
    return distance;
  },
  get px() {
    return px;
  },
  get steer() {
    return steerOverride ?? input.steer;
  },
  start() {
    startRun();
  },
  setSteer(v) {
    steerOverride = v;
  },
  freezeCam(f) {
    camFreeze = f;
  },
  camera() {
    return sceneHandle.camera;
  },
};
