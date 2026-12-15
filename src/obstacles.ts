// The obstacle field: Mii beachgoers, tents, giant stones, sandcastles,
// umbrellas, coolers and planted surfboards. Pooled and recycled along the
// strip; reports near-misses as the player passes them.

import * as THREE from 'three';
import { buildMii, type Mii, type Pose } from './people';
import { PLAY_MIN, PLAY_MAX } from './beach';

const SPAN = 480;
const BEHIND = 40;
const NEAR_R = 2.3; // near-miss window, metres
const PLAYER_R = 0.45;

type Kind =
  | 'walker'
  | 'stander'
  | 'kid'
  | 'tent'
  | 'rock'
  | 'castle'
  | 'umbrella'
  | 'cooler'
  | 'surf';

interface Obstacle {
  kind: Kind;
  group: THREE.Group;
  mii: Mii | null;
  radius: number;
  vx: number;
  vz: number;
  passed: boolean;
}

const RADII: Record<Kind, number> = {
  walker: 0.42,
  stander: 0.42,
  kid: 0.38,
  tent: 1.05,
  rock: 0.85,
  castle: 0.75,
  umbrella: 0.5,
  cooler: 0.42,
  surf: 0.55,
};

const COUNTS: Array<[Kind, number]> = [
  ['walker', 10],
  ['stander', 6],
  ['kid', 4],
  ['tent', 5],
  ['rock', 6],
  ['castle', 6],
  ['umbrella', 6],
  ['cooler', 5],
  ['surf', 4],
];

const randX = (): number => PLAY_MIN + 0.6 + Math.random() * (PLAY_MAX - PLAY_MIN - 1.2);

// Never spawn on top of the rider's start lane.
const safeZ = (): number => {
  let z = BEHIND - Math.random() * SPAN;
  while (Math.abs(z) < 10) z = BEHIND - Math.random() * SPAN;
  return z;
};

function buildProp(kind: Kind): { group: THREE.Group; mii: Mii | null } {
  const group = new THREE.Group();
  let mii: Mii | null = null;
  switch (kind) {
    case 'walker':
    case 'stander':
    case 'kid': {
      const pose: Pose = kind === 'walker' ? 'walk' : kind === 'stander' ? 'stand' : 'crouch';
      const m = buildMii(pose);
      mii = m;
      group.add(m.group);
      group.rotation.y = Math.random() * Math.PI * 2;
      break;
    }
    case 'tent': {
      const canvasMat = new THREE.MeshStandardMaterial({
        color: [0xe4574c, 0x4ca3e4, 0xf2c14e, 0x35b5ac][Math.floor(Math.random() * 4)] ?? 0xe4574c,
        roughness: 0.9,
      });
      const tent = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.25, 4), canvasMat);
      tent.position.y = 0.62;
      tent.rotation.y = Math.PI / 4;
      tent.castShadow = true;
      group.add(tent);
      break;
    }
    case 'rock': {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.8, 0),
        new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95 }),
      );
      rock.scale.set(0.8 + Math.random() * 0.7, 0.6 + Math.random() * 0.6, 0.8 + Math.random() * 0.7);
      rock.position.y = 0.45;
      rock.rotation.y = Math.random() * Math.PI;
      rock.castShadow = true;
      group.add(rock);
      break;
    }
    case 'castle': {
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xdcc08a, roughness: 1 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.35, 10), sandMat);
      base.position.y = 0.17;
      base.castShadow = true;
      group.add(base);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 8), sandMat);
        tower.position.set(Math.cos(a) * 0.45, 0.25, Math.sin(a) * 0.45);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 8), sandMat);
        cap.position.set(Math.cos(a) * 0.45, 0.6, Math.sin(a) * 0.45);
        group.add(tower, cap);
      }
      const keep = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.6, 8), sandMat);
      keep.position.y = 0.3;
      const keepCap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.3, 8), sandMat);
      keepCap.position.y = 0.72;
      group.add(keep, keepCap);
      break;
    }
    case 'umbrella': {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 2, 6),
        new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.6 }),
      );
      pole.position.y = 1;
      group.add(pole);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.15, 0.5, 10),
        new THREE.MeshStandardMaterial({
          color: [0xe4574c, 0xf2c14e, 0x4ca3e4][Math.floor(Math.random() * 3)] ?? 0xe4574c,
          roughness: 0.85,
        }),
      );
      canopy.position.y = 2;
      canopy.castShadow = true;
      group.add(canopy);
      group.rotation.z = (Math.random() - 0.5) * 0.25;
      break;
    }
    case 'cooler': {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.42, 0.42),
        new THREE.MeshStandardMaterial({
          color: Math.random() > 0.5 ? 0x4ca3e4 : 0xe4574c,
          roughness: 0.5,
        }),
      );
      box.position.y = 0.21;
      box.rotation.y = Math.random() * Math.PI;
      box.castShadow = true;
      group.add(box);
      break;
    }
    case 'surf': {
      const board = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.22, 1.3, 4, 10),
        new THREE.MeshStandardMaterial({
          color: [0xf2c14e, 0x35b5ac, 0xf78fb3][Math.floor(Math.random() * 3)] ?? 0xf2c14e,
          roughness: 0.4,
        }),
      );
      board.scale.set(0.35, 1, 1);
      board.rotation.z = 0.5 + Math.random() * 0.4;
      board.rotation.y = Math.random() * Math.PI;
      board.position.y = 0.75;
      board.castShadow = true;
      group.add(board);
      break;
    }
  }
  return { group, mii };
}

export interface NearMiss {
  grade: number; // 0..1, 1 = centimetres away
  x: number;
}

export interface Obstacles {
  group: THREE.Group;
  update(dt: number, speed: number, px: number, t: number, onNearMiss: (n: NearMiss) => void): void;
  hit(px: number): Obstacle | null;
  reset(): void;
}

export function buildObstacles(): Obstacles {
  const group = new THREE.Group();
  const list: Obstacle[] = [];

  for (const [kind, count] of COUNTS) {
    for (let i = 0; i < count; i++) {
      const { group: g, mii } = buildProp(kind);
      const o: Obstacle = {
        kind,
        group: g,
        mii,
        radius: RADII[kind],
        vx: 0,
        vz: 0,
        passed: false,
      };
      if (kind === 'walker') {
        o.vx = (Math.random() - 0.5) * 1.6;
        o.vz = (Math.random() - 0.5) * 1.2;
      }
      g.position.set(randX(), 0, safeZ());
      list.push(o);
      group.add(g);
    }
  }

  const place = (o: Obstacle): void => {
    o.group.position.x = randX();
    o.passed = false;
    if (o.kind === 'walker') {
      o.vx = (Math.random() - 0.5) * 1.6;
      o.vz = (Math.random() - 0.5) * 1.2;
      o.group.rotation.y = Math.random() * Math.PI * 2;
    }
  };

  const update = (
    dt: number,
    speed: number,
    px: number,
    t: number,
    onNearMiss: (n: NearMiss) => void,
  ): void => {
    for (const o of list) {
      const p = o.group.position;
      const prevZ = p.z;
      p.z += (speed + o.vz) * dt;
      if (o.kind === 'walker') {
        p.x += o.vx * dt;
        if (p.x < PLAY_MIN + 0.4 || p.x > PLAY_MAX - 0.4) o.vx = -o.vx;
      }
      if (o.mii !== null) o.mii.update(dt, t);
      // Near-miss: crossing the player plane inside the window.
      if (!o.passed && prevZ <= 0 && p.z > 0) {
        o.passed = true;
        const dx = Math.abs(p.x - px);
        if (dx < NEAR_R && dx > o.radius + PLAYER_R) {
          onNearMiss({ grade: 1 - dx / NEAR_R, x: p.x });
        }
      }
      if (p.z > BEHIND) {
        p.z -= SPAN;
        place(o);
      }
    }
  };

  const hit = (px: number): Obstacle | null => {
    for (const o of list) {
      const p = o.group.position;
      if (p.z < -1.2 || p.z > 1.2) continue;
      const dx = p.x - px;
      const r = o.radius + PLAYER_R;
      if (dx * dx + p.z * p.z < r * r) return o;
    }
    return null;
  };

  const reset = (): void => {
    for (const o of list) {
      o.group.position.z = safeZ();
      place(o);
    }
  };

  return { group, update, hit, reset };
}
