// The payoff: when the run ends, the pelican tumbles and the feathers fly.
// Feather burst + rig tumble controller + camera shake.

import * as THREE from 'three';

const FEATHERS = 42;
const GRAV = 6.5;

interface Feather {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
}

export interface Wreck {
  group: THREE.Group;
  burst(at: THREE.Vector3): void;
  update(dt: number): void;
  clear(): void;
}

export function buildWreck(): Wreck {
  const group = new THREE.Group();
  const feathers: Feather[] = [];
  const geo = new THREE.PlaneGeometry(0.16, 0.1);
  for (let i = 0; i < FEATHERS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 5 === 0 ? 0x57534c : 0xf5f1e6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    feathers.push({
      mesh,
      vel: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      life: 0,
    });
    group.add(mesh);
  }

  let anyActive = false;

  const burst = (at: THREE.Vector3): void => {
    anyActive = true;
    for (const f of feathers) {
      f.mesh.visible = true;
      f.mesh.position.copy(at).add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 0.6,
          0.8 + Math.random() * 0.8,
          (Math.random() - 0.5) * 0.6,
        ),
      );
      f.vel.set(
        (Math.random() - 0.5) * 7,
        2.5 + Math.random() * 4.5,
        (Math.random() - 0.5) * 7 - 2,
      );
      f.spin.set(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
      );
      f.life = 2.2 + Math.random() * 0.8;
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
    }
  };

  const update = (dt: number): void => {
    if (!anyActive) return;
    let alive = 0;
    for (const f of feathers) {
      if (f.life <= 0) continue;
      alive++;
      f.life -= dt;
      f.vel.y -= GRAV * dt;
      f.vel.x *= 1 - 0.8 * dt; // air drag: feathers float
      f.vel.z *= 1 - 0.8 * dt;
      f.mesh.position.addScaledVector(f.vel, dt);
      f.mesh.rotation.x += f.spin.x * dt;
      f.mesh.rotation.y += f.spin.y * dt;
      f.mesh.rotation.z += f.spin.z * dt;
      const m = f.mesh.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, Math.min(1, f.life / 1.2));
      if (f.life <= 0) f.mesh.visible = false;
    }
    if (alive === 0) anyActive = false;
  };

  const clear = (): void => {
    anyActive = false;
    for (const f of feathers) {
      f.life = 0;
      f.mesh.visible = false;
    }
  };

  return { group, burst, update, clear };
}
