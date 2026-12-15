// The star: a brown-ish pelican on a stolen red bicycle. All procedural.
// The rig faces -Z, origin on the ground between the wheels.
//
// Character notes from the research: pelicans have short legs set far back,
// fully webbed feet, a long bill with a stretchy gular pouch, and they
// "gular flutter" — rippling the pouch with the bill open to cool off. At
// speed the pouch flutters; when steering it sloshes.

import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();

const BODY = 0xf5f1e6;
const WINGTIP = 0x57534c;
const BILL = 0xe8a23c;
const POUCH = 0xe9b8a4;
const FEET = 0xe07b39;
const FRAME = 0xc4453c;
const TYRE = 0x2b2b2b;

function limb(
  mesh: THREE.Mesh,
  from: THREE.Vector3,
  to: THREE.Vector3,
): void {
  _d.subVectors(to, from);
  const len = _d.length();
  mesh.position.copy(from).addScaledVector(_d, 0.5);
  _d.normalize();
  mesh.quaternion.setFromUnitVectors(UP, _d);
  mesh.scale.set(1, len, 1);
}

function tube(r: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), mat);
  m.castShadow = true;
  return m;
}

export interface PelicanRig {
  group: THREE.Group;
  update(dt: number, opts: { speed: number; steer: number; lateralVel: number; t: number }): void;
  head(): THREE.Object3D;
  birdGroup(): THREE.Group;
  /** Swap the pedal legs for stubby waddle legs (intro arrival on foot). */
  setWalking(w: boolean): void;
}

export function buildPelicanRig(): PelicanRig {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({ color: FRAME, roughness: 0.35, metalness: 0.4 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: TYRE, roughness: 0.9 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.3, metalness: 0.8 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.85 });
  const tipMat = new THREE.MeshStandardMaterial({ color: WINGTIP, roughness: 0.85 });
  const billMat = new THREE.MeshStandardMaterial({ color: BILL, roughness: 0.5 });
  const pouchMat = new THREE.MeshStandardMaterial({ color: POUCH, roughness: 0.6 });
  const feetMat = new THREE.MeshStandardMaterial({ color: FEET, roughness: 0.7 });

  // --- bicycle ---------------------------------------------------------------
  const WHEEL_R = 0.34;
  const wheelGeo = new THREE.TorusGeometry(WHEEL_R, 0.045, 10, 24);
  const hubGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10);
  const spokeGeo = new THREE.CylinderGeometry(0.008, 0.008, WHEEL_R * 2 - 0.05, 4);

  function makeWheel(): THREE.Group {
    const w = new THREE.Group();
    const tyre = new THREE.Mesh(wheelGeo, tyreMat);
    tyre.rotation.y = Math.PI / 2; // axle along X, ring in the Y-Z plane
    tyre.castShadow = true;
    w.add(tyre);
    const hub = new THREE.Mesh(hubGeo, metalMat);
    hub.rotation.z = Math.PI / 2;
    w.add(hub);
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(spokeGeo, metalMat);
      s.rotation.x = (i * Math.PI) / 3; // spokes radiate in the wheel's plane
      w.add(s);
    }
    return w;
  }

  const rearWheel = makeWheel();
  rearWheel.position.set(0, WHEEL_R, 0.55);
  const frontWheel = makeWheel();
  frontWheel.position.set(0, WHEEL_R, -0.55);
  group.add(rearWheel, frontWheel);

  // Frame key points (x, y, z).
  const BB = new THREE.Vector3(0, 0.3, 0.1); // bottom bracket
  const SEAT = new THREE.Vector3(0, 0.95, 0.45);
  const HEAD = new THREE.Vector3(0, 0.95, -0.42);
  const REAR_AXLE = new THREE.Vector3(0, WHEEL_R, 0.55);
  const FRONT_AXLE = new THREE.Vector3(0, WHEEL_R, -0.55);

  const frame = new THREE.Group();
  const stays: Array<[THREE.Vector3, THREE.Vector3]> = [
    [REAR_AXLE, BB],
    [BB, SEAT],
    [SEAT, HEAD],
    [REAR_AXLE, SEAT],
  ];
  for (const [a, b] of stays) {
    const m = tube(0.028, frameMat);
    limb(m, a, b);
    frame.add(m);
  }
  group.add(frame);

  // Seat.
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), tyreMat);
  saddle.scale.set(0.9, 0.45, 1.5);
  saddle.position.set(0, SEAT.y + 0.06, SEAT.z);
  saddle.castShadow = true;
  group.add(saddle);

  // Front assembly (wheel + fork + bars) yaws with steering. Its origin is the
  // head tube, so children use HEAD-relative coordinates.
  const frontAssembly = new THREE.Group();
  frontAssembly.position.copy(HEAD);
  const fw = makeWheel();
  fw.position.copy(FRONT_AXLE).sub(HEAD);
  frontAssembly.add(fw);
  const fork = tube(0.024, frameMat);
  limb(fork, new THREE.Vector3(0, 0, 0), fw.position);
  frontAssembly.add(fork);
  const bars = tube(0.022, metalMat);
  bars.rotation.z = Math.PI / 2;
  bars.position.set(0, 0.06, -0.02);
  bars.scale.y = 0.56;
  frontAssembly.add(bars);
  for (const side of [-1, 1]) {
    const grip = tube(0.032, tyreMat);
    grip.rotation.z = Math.PI / 2;
    grip.scale.y = 0.12;
    grip.position.set(side * 0.26, 0.06, -0.02);
    frontAssembly.add(grip);
  }
  group.add(frontAssembly);

  // Cranks + pedals.
  const crank = new THREE.Group();
  crank.position.copy(BB);
  group.add(crank);
  const crankArmGeo = new THREE.BoxGeometry(0.02, 0.3, 0.05);
  const pedalGeo = new THREE.BoxGeometry(0.09, 0.02, 0.12);
  const pedals: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(crankArmGeo, metalMat);
    arm.position.set(side * 0.09, 0, 0);
    arm.rotation.x = side > 0 ? 0 : Math.PI;
    crank.add(arm);
    const pedal = new THREE.Mesh(pedalGeo, tyreMat);
    pedal.position.set(side * 0.15, side > 0 ? 0.15 : -0.15, 0);
    crank.add(pedal);
    pedals.push(pedal);
  }

  // --- pelican ----------------------------------------------------------------
  const bird = new THREE.Group();
  bird.position.set(0, 0, 0);
  group.add(bird);

  // Body: egg, pitched forward a little.
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), bodyMat);
  body.scale.set(0.92, 0.88, 1.25);
  body.position.set(0, 1.16, 0.3);
  body.rotation.x = 0.18;
  body.castShadow = true;
  bird.add(body);

  // Tail.
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 8), tipMat);
  tail.scale.set(1, 1, 0.45);
  tail.position.set(0, 1.24, 0.66);
  tail.rotation.x = -Math.PI / 2 + 0.5;
  bird.add(tail);

  // Wings, folded at the sides.
  const wings: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const wg = new THREE.Group();
    wg.position.set(side * 0.2, 1.22, 0.32);
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), bodyMat);
    wing.scale.set(0.42, 0.75, 1.35);
    wing.castShadow = true;
    wg.add(wing);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), tipMat);
    tip.scale.set(0.5, 0.9, 1.1);
    tip.position.set(side * 0.02, -0.1, 0.22);
    wg.add(tip);
    wg.rotation.z = side * -0.25;
    wings.push(wg);
    bird.add(wg);
  }

  // Neck + head + bill + pouch.
  const neckBase = new THREE.Vector3(0, 1.34, 0.14);
  const headPos = new THREE.Vector3(0, 1.66, -0.14);
  const neck = tube(0.055, bodyMat);
  limb(neck, neckBase, headPos);
  bird.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.copy(headPos);
  bird.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), bodyMat);
  head.scale.set(0.9, 0.95, 1.15);
  head.castShadow = true;
  headGroup.add(head);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.3 }),
    );
    eye.position.set(side * 0.085, 0.045, -0.09);
    headGroup.add(eye);
  }

  // Bill: long tapered cylinder, slight downward tilt.
  const bill = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.05, 0.46, 8), billMat);
  bill.rotation.x = Math.PI / 2 + 0.12;
  bill.position.set(0, -0.02, -0.32);
  bill.castShadow = true;
  headGroup.add(bill);

  // Pouch hangs from the bill base; pivots for the slosh/flutter.
  const pouchPivot = new THREE.Group();
  pouchPivot.position.set(0, -0.05, -0.14);
  headGroup.add(pouchPivot);
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), pouchMat);
  pouch.scale.set(0.75, 0.95, 1.5);
  pouch.position.set(0, -0.06, -0.16);
  pouchPivot.add(pouch);

  // Legs: hip -> knee -> foot, feet ride the pedals. Computed in rig-local
  // space (the same space the crank lives in).
  const legs: Array<{ thigh: THREE.Mesh; shin: THREE.Mesh; foot: THREE.Mesh; side: number }> = [];
  const thighGeo = new THREE.CylinderGeometry(0.035, 0.03, 1, 8);
  const shinGeo = new THREE.CylinderGeometry(0.024, 0.02, 1, 8);
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(thighGeo, feetMat);
    const shin = new THREE.Mesh(shinGeo, feetMat);
    const foot = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), feetMat);
    foot.scale.set(1.3, 1, 0.5); // webbed, splayed
    foot.rotation.x = -Math.PI / 2;
    thigh.castShadow = true;
    legs.push({ thigh, shin, foot, side });
    group.add(thigh, shin, foot);
  }

  // Stubby waddle legs for the intro arrival; the pedal legs hide while walking.
  const walkLegs = new THREE.Group();
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.45, 8), feetMat);
    leg.position.set(side * 0.09, 0.75, 0.08);
    const foot = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), feetMat);
    foot.scale.set(1.3, 1, 0.5);
    foot.rotation.x = -Math.PI / 2;
    foot.position.set(side * 0.09, 0.59, 0);
    walkLegs.add(leg, foot);
  }
  walkLegs.visible = false;
  bird.add(walkLegs);

  // --- animation state ---------------------------------------------------------
  let crankAngle = 0;
  let pouchAngle = 0;
  let pouchVel = 0;

  const hipLocal = new THREE.Vector3();
  const footWorld = new THREE.Vector3();
  const knee = new THREE.Vector3();

  const update = (
    dt: number,
    opts: { speed: number; steer: number; lateralVel: number; t: number },
  ): void => {
    const { speed, steer, lateralVel, t } = opts;

    // Wheels and cranks.
    const wheelOmega = speed / WHEEL_R;
    rearWheel.rotation.x -= wheelOmega * dt;
    frontWheel.rotation.x -= wheelOmega * dt;
    const crankOmega = wheelOmega / 3; // gear ratio; pelican cadence
    crankAngle += crankOmega * dt;
    crank.rotation.x = crankAngle;

    // Steering: lean into the turn, yaw the front end.
    group.rotation.z = THREE.MathUtils.clamp(-lateralVel * 0.05, -0.4, 0.4);
    group.rotation.y = steer * 0.12;
    frontAssembly.rotation.y = steer * 0.4;

    // Body bob with the pedalling.
    bird.position.y = Math.sin(crankAngle * 2) * 0.012;

    // Legs follow the pedals (rig-local space).
    for (const leg of legs) {
      const s = leg.side;
      footWorld.set(
        s * 0.15,
        BB.y + s * 0.15 * Math.cos(crankAngle) + 0.03,
        BB.z + s * 0.15 * Math.sin(crankAngle),
      );
      hipLocal.set(s * 0.09, 1.02 + bird.position.y, 0.28);
      // Knee: forward of the hip-foot line, like a bird's ankle bend.
      knee.lerpVectors(hipLocal, footWorld, 0.55);
      knee.z -= 0.09;
      knee.y += 0.02;
      limb(leg.thigh, hipLocal, knee);
      limb(leg.shin, knee, footWorld);
      leg.foot.position.copy(footWorld);
    }

    // Pouch slosh: spring driven by lateral acceleration, plus gular flutter
    // (the real cooling ripple) that strengthens with speed.
    const target = THREE.MathUtils.clamp(-lateralVel * 0.09, -0.5, 0.5);
    pouchVel += (target - pouchAngle) * 30 * dt;
    pouchVel *= Math.max(0, 1 - 6 * dt);
    pouchAngle += pouchVel * dt;
    pouchPivot.rotation.x = pouchAngle;
    const flutter = Math.min(1, speed / 14);
    const rip = 1 + 0.07 * flutter * Math.sin(t * 21);
    pouch.scale.set(0.75 * rip, 0.95 / rip, 1.5);

    // Wing flutter on hard steering.
    const flap = THREE.MathUtils.clamp(Math.abs(steer) - 0.45, 0, 0.55) * 2.2;
    for (let i = 0; i < wings.length; i++) {
      const w = wings[i];
      if (w === undefined) continue;
      const side = i === 0 ? -1 : 1;
      w.rotation.z = side * -0.25 + side * flap * Math.sin(t * 14);
    }

    // Head: steady, with a slight bob against the wind at speed.
    headGroup.rotation.x = 0.05 * Math.sin(t * 3.1) * Math.min(1, speed / 10);
  };

  return {
    group,
    update,
    head: () => headGroup,
    birdGroup: () => bird,
    setWalking(w: boolean) {
      walkLegs.visible = w;
      for (const leg of legs) {
        leg.thigh.visible = !w;
        leg.shin.visible = !w;
        leg.foot.visible = !w;
      }
    },
  };
}
