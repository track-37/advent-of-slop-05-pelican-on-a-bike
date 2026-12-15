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
import { buildGulls } from './gulls';
import { buildMilestones } from './milestones';
import { buildMii } from './people';
import { buildAudio } from './audio';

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
const gulls = buildGulls();
sceneHandle.scene.add(gulls.group);
const milestones = buildMilestones();
sceneHandle.scene.add(milestones.group);
const input = buildInput();
const audio = buildAudio();
let gullTimer = 4;

// --- intro vignette: the fisherman and his non-negotiable fish --------------
const fisherman = new THREE.Group();
{
  const mii = buildMii('stand');
  mii.group.rotation.y = Math.PI; // face the pelican (and the camera)
  fisherman.add(mii.group);
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 0.9 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 12), hatMat);
  brim.position.y = 1.52;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.22, 12), hatMat);
  top.position.y = 1.62;
  fisherman.add(brim, top);
  // The catch: a big silver fish held up in one hand.
  const fish = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.5, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0xb9c4cc, roughness: 0.35, metalness: 0.5 }),
  );
  fish.scale.set(0.5, 1, 1);
  fish.rotation.z = 0.9;
  fish.position.set(0.42, 1.15, -0.25);
  fisherman.add(fish);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 4), new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.5 }));
  tail.scale.set(0.4, 1, 1);
  tail.position.set(0.62, 1.42, -0.25);
  fisherman.add(tail);
  const bucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.18, 0.3, 10),
    new THREE.MeshStandardMaterial({ color: 0xe4574c, roughness: 0.6 }),
  );
  bucket.position.set(-0.5, 0.15, 0.3);
  fisherman.add(bucket);
}
fisherman.position.set(-5.6, 0, -9.8);
fisherman.visible = false;
sceneHandle.scene.add(fisherman);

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
const bubbleEl = $('bubble');
const skipBtn = $('skip-intro');
const menuBest = $('menu-best');

type Mode = 'menu' | 'intro' | 'run' | 'wreck' | 'over';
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

// intro state
let introT = 0;
let bubbleStep = -1;
let godMode = false; // headless-test hook: survive for screenshots

function resize(): void {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w > 0 && h > 0) sceneHandle.resize(w, h);
}
resize();
new ResizeObserver(resize).observe(canvas);
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
if (menuBest !== null && best > 0) menuBest.textContent = `Best so far: ${best}`;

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
  audio.nearMiss(n.grade);
  showPopup(`+${pts}${n.grade > 0.75 ? '  razor!' : ''}`);
}

function setBubble(text: string | null): void {
  if (bubbleEl === null) return;
  if (text === null) {
    bubbleEl.classList.add('hidden');
  } else {
    bubbleEl.textContent = text;
    bubbleEl.classList.remove('hidden');
  }
}

function startIntro(): void {
  mode = 'intro';
  introT = 0;
  bubbleStep = -1;
  fisherman.visible = true;
  rig.group.position.set(-2.2, 0, 2);
  rig.group.rotation.set(0, 0, 0);
  if (overlay !== null) overlay.classList.add('hidden');
  if (overEl !== null) overEl.classList.add('hidden');
  if (skipBtn !== null) skipBtn.classList.remove('hidden');
}

function endIntro(): void {
  fisherman.visible = false;
  setBubble(null);
  if (skipBtn !== null) skipBtn.classList.add('hidden');
  startRun();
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
  gulls.reset();
  milestones.reset();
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
  audio.crash();
  wreck.burst(rig.group.position);
}

function endRun(): void {
  mode = 'over';
  if (score > best) {
    best = score;
    localStorage.setItem(BEST_KEY, String(best));
  }
  if (menuBest !== null) {
    menuBest.textContent = best > 0 ? `Best so far: ${best}` : '';
  }
  if (overScore !== null) overScore.textContent = String(score);
  if (overDist !== null) overDist.textContent = `${Math.round(distance)} m`;
  if (overBest !== null) overBest.textContent = String(best);
  if (overEl !== null) overEl.classList.remove('hidden');
}

startBtn?.addEventListener('click', () => {
  void input.requestPermission();
  audio.unlock();
  startIntro();
});
skipBtn?.addEventListener('click', () => {
  endIntro();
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
    gulls.update(h, speed, px, elapsed);
    milestones.update(h, speed, distance, (m) => {
      audio.milestone();
      showPopup(`${m} m`);
    });
    gullTimer -= h;
    if (gullTimer <= 0) {
      gullTimer = 5 + Math.random() * 7;
      audio.gull();
    }
    // The swash trips you if it runs in while you're in its reach.
    const sw = beach.swash();
    if (!godMode && sw.advancing && sw.edge > px + 0.15) {
      showPopup('Soaked!');
      audio.splash();
      startWreck();
    }
    if (!godMode && obstacles.hit(px) !== null) startWreck();
    rig.group.position.x = px;
    rig.update(h, { speed, steer: s, lateralVel, t: elapsed });
  } else if (mode === 'intro') {
    introT += h;
    const it = introT;
    // Roll in from behind the camera and stop beside the fisherman.
    const roll = Math.min(1, it / 1.6);
    const eased = 1 - (1 - roll) * (1 - roll);
    let rz = 2 - 9.5 * eased;
    if (it > 4.0) {
      const gone = it - 4.0;
      rz = -7.5 - gone * gone * 26; // rides off into the distance
    }
    rig.group.position.z = rz;
    rig.update(h, { speed: it > 4.0 ? 8 : it < 1.6 ? 6 : 0, steer: 0, lateralVel: 0, t: elapsed });
    beach.update(h, 0, elapsed);
    const step = it < 1.6 ? -1 : it < 2.8 ? 0 : it < 4.0 ? 1 : 2;
    if (step !== bubbleStep) {
      bubbleStep = step;
      setBubble(
        step === 0
          ? 'Pelican: “That fish.”'
          : step === 1
            ? 'Fisherman: “No.”'
            : step === 2
              ? '…he takes the bike.'
              : null,
      );
    }
    if (it > 5.0) endIntro();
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
    if (mode === 'intro') {
      cam.position.set(1.2, 1.9, -2.6);
      cam.lookAt(-3.6, 1.2, -9.8);
    } else if (mode === 'wreck' || mode === 'over') {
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
    audio.setSpeed(
      mode === 'run' || mode === 'wreck' ? shown / VMAX : 0,
    );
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
      setGod(g: boolean): void;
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
  setGod(g) {
    godMode = g;
  },
  freezeCam(f) {
    camFreeze = f;
  },
  camera() {
    return sceneHandle.camera;
  },
};
