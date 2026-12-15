// Entry point: canvas, scene, beach, obstacles, pelican rig, tilt input,
// score, and the run -> wreck -> game-over flow.
// Day 5 — Pelican on a bike.

import * as THREE from 'three';
import { buildScene } from './scene';
import { buildBeach, PLAY_MIN, PLAY_MAX } from './beach';
import { buildPelicanRig } from './pelican';
import { buildInput } from './input';
import { buildObstacles, type NearMiss } from './obstacles';
import { buildWreck } from './wreck';

const V0 = 6; // starting speed, m/s
const RAMP = 0.34; // m/s^2 — "slowly, but it never stops increasing"
const VMAX = 20;
const LATERAL_MAX = 8.5; // m/s across the sand
const BEST_KEY = 'pelican-best';

const canvasEl = document.getElementById('game');
if (!(canvasEl instanceof HTMLCanvasElement)) throw new Error('#game canvas missing');
const canvas: HTMLCanvasElement = canvasEl;

const sceneHandle = buildScene(canvas);
const beach = buildBeach();
sceneHandle.scene.add(beach.group);
const obstacles = buildObstacles();
sceneHandle.scene.add(obstacles.group);
const rig = buildPelicanRig();
sceneHandle.scene.add(rig.group);
const wreck = buildWreck();
sceneHandle.scene.add(wreck.group);
const input = buildInput();

const $ = (id: string): HTMLElement | null => document.getElementById(id);
const speedEl = $('hud-speed');
const distEl = $('hud-dist');
const scoreEl = $('hud-score');
const multEl = $('hud-mult');
const tiltEl = $('hud-tilt');
const popupEl = $('popup');
const overlay = $('overlay');
const startBtn = $('start-btn');
const overEl = $('over');
const overScore = $('over-score');
const overDist = $('over-dist');
const overBest = $('over-best');
const againBtn = $('again-btn');

type Mode = 'menu' | 'run' | 'wreck' | 'over';
let mode: Mode = 'menu';
let t = 0;
let speed = 0;
let wreckSpeed = 0;
let distance = 0;
let px = 0;
let lateralVel = 0;
let score = 0;
let mult = 1;
let best = Number(localStorage.getItem(BEST_KEY) ?? 0);
let steerOverride: number | null = null; // headless-test hook
let camFreeze = false;

// wreck state
let wreckT = 0;
let slowT = 0;
const wreckVel = new THREE.Vector3();
const wreckAng = new THREE.Vector3();

function resize(): void {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w > 0 && h > 0) sceneHandle.resize(w, h);
}
resize();
new ResizeObserver(resize).observe(canvas);
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);

function showPopup(text: string): void {
  if (popupEl === null) return;
  popupEl.textContent = text;
  popupEl.classList.remove('pop');
  void popupEl.offsetWidth; // restart the CSS animation
  popupEl.classList.add('pop');
}

function onNearMiss(n: NearMiss): void {
  mult = Math.min(8, mult + 0.25);
  const pts = Math.round(100 * (0.4 + 0.6 * n.grade) * mult);
  score += pts;
  showPopup(`+${pts}${n.grade > 0.75 ? '  razor!' : ''}`);
}

function startRun(): void {
  mode = 'run';
  t = 0;
  speed = V0;
  wreckSpeed = 0;
  distance = 0;
  px = 0;
  lateralVel = 0;
  score = 0;
  mult = 1;
  obstacles.reset();
  wreck.clear();
  rig.group.position.set(0, 0, 0);
  rig.group.rotation.set(0, 0, 0);
  if (overlay !== null) overlay.classList.add('hidden');
  if (overEl !== null) overEl.classList.add('hidden');
}

function startWreck(): void {
  mode = 'wreck';
  wreckT = 0;
  slowT = 0.9;
  wreckSpeed = speed;
  wreckVel.set(
    lateralVel * 0.5 + (Math.random() - 0.5) * 2.5,
    5.5,
    -2.5 - speed * 0.15,
  );
  wreckAng.set(
    (Math.random() - 0.5) * 12,
    (Math.random() - 0.5) * 12,
    (Math.random() - 0.5) * 14,
  );
  wreck.burst(rig.group.position);
}

function endRun(): void {
  mode = 'over';
  if (score > best) {
    best = score;
    localStorage.setItem(BEST_KEY, String(best));
  }
  if (overScore !== null) overScore.textContent = String(score);
  if (overDist !== null) overDist.textContent = `${Math.round(distance)} m`;
  if (overBest !== null) overBest.textContent = String(best);
  if (overEl !== null) overEl.classList.remove('hidden');
}

startBtn?.addEventListener('click', () => {
  void input.requestPermission();
  startRun();
});
againBtn?.addEventListener('click', () => {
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
    obstacles.update(h, speed, px, elapsed, onNearMiss);
    if (obstacles.hit(px) !== null) startWreck();
    rig.group.position.x = px;
    rig.update(h, { speed, steer: s, lateralVel, t: elapsed });
  } else if (mode === 'wreck') {
    const ts = slowT > 0 ? 0.4 : 1;
    slowT = Math.max(0, slowT - h);
    wreckSpeed = Math.max(0, wreckSpeed - 6 * h);
    beach.update(h * ts, wreckSpeed, elapsed);
    obstacles.update(h * ts, wreckSpeed, px, elapsed, () => {});
    // Tumble.
    wreckVel.y -= 9.8 * h;
    rig.group.position.addScaledVector(wreckVel, h * ts);
    rig.group.rotation.x += wreckAng.x * h * ts;
    rig.group.rotation.y += wreckAng.y * h * ts;
    rig.group.rotation.z += wreckAng.z * h * ts;
    if (rig.group.position.y <= 0 && wreckVel.y < 0) {
      rig.group.position.y = 0;
      wreckVel.y *= -0.38;
      wreckVel.x *= 0.65;
      wreckVel.z *= 0.65;
      wreckAng.multiplyScalar(0.55);
      if (Math.abs(wreckVel.y) < 1.2) wreckVel.y = 0;
    }
    wreck.update(h);
    wreckT += h;
    if (wreckT > 2.6) endRun();
  } else if (mode === 'menu') {
    beach.update(h, 0.6, elapsed);
    rig.update(h, { speed: 0.6, steer: 0, lateralVel: 0, t: elapsed });
  }

  // Camera.
  const cam = sceneHandle.camera;
  if (!camFreeze) {
    if (mode === 'wreck' || mode === 'over') {
      cam.position.x += (rig.group.position.x * 0.7 - cam.position.x) * Math.min(1, h * 3);
      cam.position.y = 2.2;
      cam.position.z = 6.4;
      cam.lookAt(rig.group.position.x, rig.group.position.y + 0.9, rig.group.position.z);
      if (mode === 'wreck' && wreckT < 0.6) {
        const sh = (0.6 - wreckT) * 0.12;
        cam.position.x += (Math.random() - 0.5) * sh;
        cam.position.y += (Math.random() - 0.5) * sh;
      }
    } else {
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
    const shown = mode === 'run' || mode === 'wreck' ? speed : wreckSpeed;
    if (speedEl !== null) speedEl.textContent = `${Math.round(shown * 3.6)} km/h`;
    if (distEl !== null) distEl.textContent = `${Math.round(distance)} m`;
    if (scoreEl !== null) scoreEl.textContent = String(score);
    if (multEl !== null) multEl.textContent = `x${mult.toFixed(2).replace(/0$/, '')}`;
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
      get score(): number;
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
  get score() {
    return score;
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
