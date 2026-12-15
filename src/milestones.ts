// Distance milestones: a pier, a lifeguard tower, a lighthouse and a row of
// beach huts slide past every 250 m as run-length markers.

import * as THREE from 'three';

const SPAN_AHEAD = 460;
const BEHIND = 40;
const GAP = 250;

type MSKind = 'pier' | 'tower' | 'lighthouse' | 'huts';
const KINDS: MSKind[] = ['pier', 'tower', 'lighthouse', 'huts'];

interface Slot {
  group: THREE.Group;
  kind: MSKind;
  m: number; // distance at which this prop crosses the player plane
  assigned: boolean;
}

function buildProp(kind: MSKind): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a7b52, roughness: 0.9 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.7 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc4453c, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 0.6 });

  switch (kind) {
    case 'pier': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(46, 0.35, 3.4), wood);
      deck.position.set(-30, 1.5, 0);
      deck.castShadow = true;
      g.add(deck);
      for (let i = 0; i < 8; i++) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 6), wood);
        pile.position.set(-10 - i * 6, 0.5, 0);
        g.add(pile);
      }
      const hut = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 2.6), white);
      hut.position.set(-9, 2.8, 0);
      hut.castShadow = true;
      g.add(hut);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.2, 4), red);
      roof.position.set(-9, 4.4, 0);
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      break;
    }
    case 'tower': {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 6), wood);
          leg.position.set(sx * 0.9, 1.3, sz * 0.9);
          g.add(leg);
        }
      }
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2, 2.4), red);
      cab.position.y = 3.6;
      cab.castShadow = true;
      g.add(cab);
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.8, 2.5), dark);
      win.position.y = 3.9;
      g.add(win);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1, 4), white);
      roof.position.y = 5.1;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      break;
    }
    case 'lighthouse': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 1.2, 12), white);
      base.position.y = 0.6;
      g.add(base);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.7, 9, 12), white);
      shaft.position.y = 5.5;
      shaft.castShadow = true;
      g.add(shaft);
      for (const y of [3.5, 6.5]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(1.62 - (y - 3.5) * 0.06, 1.68 - (y - 3.5) * 0.06, 1.1, 12), red);
        band.position.y = y;
        g.add(band);
      }
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.1, 10), dark);
      lamp.position.y = 10.4;
      g.add(lamp);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1, 10), red);
      cap.position.y = 11.4;
      g.add(cap);
      break;
    }
    case 'huts': {
      for (let i = 0; i < 3; i++) {
        const hut = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2, 2.4), white);
        hut.position.set(0, 1, (i - 1) * 3.6);
        hut.castShadow = true;
        g.add(hut);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1, 4), i === 1 ? red : dark);
        roof.position.set(0, 2.5, (i - 1) * 3.6);
        roof.rotation.y = Math.PI / 4;
        g.add(roof);
      }
      break;
    }
  }
  return g;
}

export interface Milestones {
  group: THREE.Group;
  update(dt: number, speed: number, distance: number, onPass: (m: number) => void): void;
  reset(): void;
}

export function buildMilestones(): Milestones {
  const group = new THREE.Group();
  let nextM = GAP;
  const slots: Slot[] = [];
  for (let i = 0; i < KINDS.length; i++) {
    const kind = KINDS[i] as MSKind;
    const g = buildProp(kind);
    g.visible = false;
    const slot: Slot = { group: g, kind, m: nextM, assigned: false };
    nextM += GAP;
    slots.push(slot);
    group.add(g);
  }

  const update = (dt: number, speed: number, distance: number, onPass: (m: number) => void): void => {
    for (const s of slots) {
      const g = s.group;
      if (!s.assigned) {
        if (s.m - distance <= SPAN_AHEAD) {
          s.assigned = true;
          g.visible = true;
          g.position.z = -(s.m - distance);
          // Sit the prop on its side of the beach.
          if (s.kind === 'pier') g.position.x = 0;
          else if (s.kind === 'tower') g.position.x = 7;
          else if (s.kind === 'lighthouse') g.position.x = 16;
          else g.position.x = 22;
        }
        continue;
      }
      const prevZ = g.position.z;
      g.position.z += speed * dt;
      if (prevZ <= 0 && g.position.z > 0) onPass(s.m);
      if (g.position.z > BEHIND) {
        s.assigned = false;
        g.visible = false;
        s.m = nextM;
        nextM += GAP;
      }
    }
  };

  const reset = (): void => {
    nextM = GAP;
    for (const s of slots) {
      s.assigned = false;
      s.group.visible = false;
      s.m = nextM;
      nextM += GAP;
    }
  };

  return { group, update, reset };
}
