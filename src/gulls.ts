// Ambient seagulls: circle over the beach and the surf, flap, dive now and
// then, and scatter when the pelican thunders past.

import * as THREE from 'three';

const SPAN = 480;
const BEHIND = 30;

interface Gull {
  group: THREE.Group;
  wings: THREE.Group[];
  cx: number;
  cz: number;
  r: number;
  h: number;
  ang: number;
  spd: number;
  scatter: number; // 0 = cruising, >0 seconds of scatter flight
  sx: number;
  sy: number;
}

function buildGull(): { group: THREE.Group; wings: THREE.Group[] } {
  const group = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.8 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.8 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe07b39, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), white);
  body.scale.set(0.9, 0.8, 1.7);
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), white);
  head.position.set(0, 0.08, -0.26);
  group.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 6), orange);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.07, -0.38);
  group.add(beak);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 6), grey);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0.02, 0.3);
  tail.scale.set(1, 1, 0.4);
  group.add(tail);

  const wings: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const wg = new THREE.Group();
    wg.position.set(side * 0.1, 0.05, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.2), white);
    wing.position.x = side * 0.3;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.16), grey);
    tip.position.x = side * 0.6;
    wg.add(wing, tip);
    wings.push(wg);
    group.add(wg);
  }
  return { group, wings };
}

export interface Gulls {
  group: THREE.Group;
  update(dt: number, speed: number, px: number, t: number): void;
  reset(): void;
}

export function buildGulls(): Gulls {
  const group = new THREE.Group();
  const gulls: Gull[] = [];
  const N = 8;
  for (let i = 0; i < N; i++) {
    const { group: g, wings } = buildGull();
    const gu: Gull = {
      group: g,
      wings,
      cx: -14 + Math.random() * 20,
      cz: BEHIND - ((i + Math.random()) / N) * SPAN,
      r: 2.5 + Math.random() * 4,
      h: 3.5 + Math.random() * 4.5,
      ang: Math.random() * Math.PI * 2,
      spd: 0.5 + Math.random() * 0.5,
      scatter: 0,
      sx: 0,
      sy: 0,
    };
    gulls.push(gu);
    group.add(g);
  }

  const recycle = (gu: Gull): void => {
    gu.cz -= SPAN;
    gu.cx = -14 + Math.random() * 20;
    gu.scatter = 0;
    gu.sx = 0;
    gu.sy = 0;
  };

  const update = (dt: number, speed: number, px: number, t: number): void => {
    for (const gu of gulls) {
      gu.cz += speed * 0.9 * dt;
      gu.ang += gu.spd * dt;
      let x = gu.cx + Math.cos(gu.ang) * gu.r;
      let z = gu.cz + Math.sin(gu.ang) * gu.r * 0.6;
      let y = gu.h + Math.sin(gu.ang * 2) * 0.4;

      // Scatter when the pelican closes in.
      if (gu.scatter === 0 && gu.cz > -8 && gu.cz < 6 && Math.abs(x - px) < 8) {
        gu.scatter = 1.6;
        gu.sx = Math.sign(x - px || 1) * 9;
        gu.sy = 7;
      }
      if (gu.scatter > 0) {
        gu.scatter -= dt;
        gu.sx *= 1 - 0.6 * dt;
        gu.sy *= 1 - 0.4 * dt;
        x += gu.sx * dt * 8;
        y += gu.sy * dt * 6;
      }

      gu.group.position.set(x, y, z);
      gu.group.rotation.y = -gu.ang - Math.PI / 2; // face the circle tangent
      const flap = Math.sin(t * 9 + gu.ang * 3) * (gu.scatter > 0 ? 0.9 : 0.45);
      for (let i = 0; i < gu.wings.length; i++) {
        const w = gu.wings[i];
        if (w === undefined) continue;
        const side = i === 0 ? -1 : 1;
        w.rotation.z = side * flap;
      }
      if (gu.cz > BEHIND) recycle(gu);
    }
  };

  const reset = (): void => {
    for (const gu of gulls) {
      gu.cz = BEHIND - Math.random() * SPAN;
      gu.cx = -14 + Math.random() * 20;
      gu.scatter = 0;
      gu.sx = 0;
      gu.sy = 0;
    }
  };

  return { group, update, reset };
}
