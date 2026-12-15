// Mii-style beach people: round heads, stubby limbs, simple faces.
// Poses: standing, walking (animated), crouching (the kid with the
// sandcastle). All procedural, shared geometry per limb kind.

import * as THREE from 'three';

export type Pose = 'stand' | 'walk' | 'crouch';

export interface Mii {
  group: THREE.Group;
  update(dt: number, t: number): void;
}

const SKINS = [0xf0c8a0, 0xd9a066, 0x8d5524, 0xe8b48c, 0x6b4423, 0xf5d7b0];
const SHIRTS = [0xe4574c, 0x4ca3e4, 0xf2c14e, 0x7fb069, 0xb565d8, 0xf78fb3, 0x35b5ac];
const HAIRS = [0x2b2118, 0x5a3b1e, 0x8a8a8a, 0xd9b44a, 0x101010];
const SHORTS = [0x3b6ea5, 0xc45b4e, 0x4a4a58, 0x7a9e5f, 0xd9c08a];

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;

const legGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.5, 8);
const armGeo = new THREE.CylinderGeometry(0.045, 0.04, 0.42, 8);
const headGeo = new THREE.SphereGeometry(0.26, 14, 12);
const torsoGeo = new THREE.SphereGeometry(0.3, 14, 12);
const eyeGeo = new THREE.SphereGeometry(0.028, 6, 6);
const hairGeo = new THREE.SphereGeometry(0.265, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);

export function buildMii(pose: Pose): Mii {
  const group = new THREE.Group();
  const scale = 0.85 + Math.random() * 0.35; // kids are small; adults vary
  const kid = pose === 'crouch';
  const s = kid ? 0.72 : scale;

  const skinMat = new THREE.MeshStandardMaterial({ color: pick(SKINS), roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: pick(SHIRTS), roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: pick(HAIRS), roughness: 0.95 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: pick(SHORTS), roughness: 0.9 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.3 });

  const hips = new THREE.Group();
  group.add(hips);

  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.scale.set(1, 1.15, 0.72);
  torso.position.y = 0.78;
  torso.castShadow = true;
  hips.add(torso);

  const shorts = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), shortsMat);
  shorts.scale.set(1, 0.62, 0.75);
  shorts.position.y = 0.52;
  hips.add(shorts);

  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 1.34;
  head.castShadow = true;
  hips.add(head);

  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.y = 1.36;
  hips.add(hair);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.09, 1.36, -0.235);
    hips.add(eye);
  }
  // Mouth: a tiny dark box, Mii-smile approximation.
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.02), eyeMat);
  mouth.position.set(0, 1.26, -0.25);
  hips.add(mouth);

  const arms: THREE.Mesh[] = [];
  const legs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, skinMat);
    arm.position.set(side * 0.3, 0.95, 0);
    arm.rotation.z = side * 0.18;
    arm.castShadow = true;
    arms.push(arm);
    hips.add(arm);
    const leg = new THREE.Mesh(legGeo, shortsMat);
    leg.position.set(side * 0.11, 0.26, 0);
    leg.castShadow = true;
    legs.push(leg);
    hips.add(leg);
    // Feet.
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skinMat);
    foot.scale.set(1, 0.6, 1.5);
    foot.position.set(side * 0.11, 0.03, -0.04);
    hips.add(foot);
  }

  group.scale.setScalar(s);

  if (pose === 'crouch') {
    hips.position.y = -0.28;
    hips.rotation.x = 0.5;
    for (const a of arms) a.rotation.x = -0.9;
    for (const l of legs) l.rotation.x = 0.9;
  }

  const walkPhase = Math.random() * Math.PI * 2;
  const update = (_dt: number, t: number): void => {
    if (pose !== 'walk') return;
    const sw = Math.sin(t * 6 + walkPhase) * 0.45;
    const l0 = legs[0];
    const l1 = legs[1];
    const a0 = arms[0];
    const a1 = arms[1];
    if (l0 && l1 && a0 && a1) {
      l0.rotation.x = sw;
      l1.rotation.x = -sw;
      a0.rotation.x = -sw * 0.7;
      a1.rotation.x = sw * 0.7;
    }
  };

  return { group, update };
}
