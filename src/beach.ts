// The beach: sand, sea with rolling swell, dunes and the house row behind.
// Everything scrolls toward the camera (+Z) and recycles; the world is one
// long recycled strip, as on day 14.

import * as THREE from 'three';

export const WATER_EDGE = -8.5; // x of the shoreline
export const WET_SAND_EDGE = -5.5;
export const DUNE_TOE = 12.5; // dunes start here
export const HOUSE_LINE = 27;
export const PLAY_MIN = WATER_EDGE + 2.2; // rider can't ride into the surf (yet)
export const PLAY_MAX = DUNE_TOE - 1.5;

const SPAN = 480; // recycle span in metres
const BEHIND = 40; // how far behind the camera things live before recycling
const SAND_LEN = SPAN + 160;

interface Pool {
  mesh: THREE.Object3D;
}

function recycleZ(o: THREE.Object3D): void {
  if (o.position.z > BEHIND) o.position.z -= SPAN;
}

function scatterZ(i: number, count: number, jitter: number): number {
  return BEHIND - (i / count) * SPAN + (Math.random() - 0.5) * jitter;
}

function makeRoofGeometry(): THREE.BufferGeometry {
  // Triangular prism, ridge up, axis along Z.
  const geo = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
  geo.rotateX(Math.PI / 2); // axis Y -> Z
  geo.rotateZ(Math.PI); // ridge up
  return geo;
}

const HOUSE_COLORS = [0xf6e7c7, 0xdce8f0, 0xf0d9d2, 0xe3eedc, 0xefe6f2, 0xf2ecdc];

export interface Beach {
  group: THREE.Group;
  update(dt: number, speed: number, t: number): void;
  /** Current swash line: where the foam sheet reaches, and whether it is
   *  still running in (the in-rush trips the rider). */
  swash(): { edge: number; advancing: boolean };
}

export function buildBeach(): Beach {
  const group = new THREE.Group();

  // --- sand ------------------------------------------------------------------
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6b678, roughness: 1 });
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(130, SAND_LEN), sandMat);
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(WATER_EDGE + 65 - 1, 0, -SPAN / 2 + 20);
  sand.receiveShadow = true;
  group.add(sand);

  // Wet sand strip near the waterline, a touch darker.
  const wetMat = new THREE.MeshStandardMaterial({ color: 0xb99a68, roughness: 0.85 });
  const wet = new THREE.Mesh(
    new THREE.PlaneGeometry(WET_SAND_EDGE - WATER_EDGE, SAND_LEN),
    wetMat,
  );
  wet.rotation.x = -Math.PI / 2;
  wet.position.set((WATER_EDGE + WET_SAND_EDGE) / 2, 0.012, sand.position.z);
  wet.receiveShadow = true;
  group.add(wet);

  // --- swash foam: a sheet that runs up the sand and drains back ----------
  let swashPrev = WATER_EDGE + 0.7;
  let swashAdvancing = false;
  let normalTick = 0;
  const foamSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1, SAND_LEN),
    new THREE.MeshBasicMaterial({
      color: 0xeaf4f8,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    }),
  );
  foamSheet.rotation.x = -Math.PI / 2;
  foamSheet.position.set(WATER_EDGE, 0.02, sand.position.z);
  group.add(foamSheet);
  const foamCrest = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, SAND_LEN),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    }),
  );
  foamCrest.rotation.x = -Math.PI / 2;
  foamCrest.position.set(WATER_EDGE, 0.025, sand.position.z);
  group.add(foamCrest);

  // --- sea -------------------------------------------------------------------
  const waterGeo = new THREE.PlaneGeometry(160, SAND_LEN, 24, 90);
  waterGeo.rotateX(-Math.PI / 2);
  const waterBase = Float32Array.from(
    (waterGeo.getAttribute('position') as THREE.BufferAttribute).array,
  );
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x17608d,
    roughness: 0.3,
    metalness: 0,
    transparent: true,
    opacity: 0.95,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(WATER_EDGE - 80 + 4, -0.12, sand.position.z);
  group.add(water);
  const waterPos = waterGeo.getAttribute('position') as THREE.BufferAttribute;

  // --- dunes: a dense, tall ridge so the horizon never shows on the right ---
  const duneMat = new THREE.MeshStandardMaterial({ color: 0xdcc08a, roughness: 1 });
  const duneGeo = new THREE.SphereGeometry(1, 14, 10);
  const dunes: Pool[] = [];
  const DUNES = 30;
  for (let i = 0; i < DUNES; i++) {
    const m = new THREE.Mesh(duneGeo, duneMat);
    const sx = 5 + Math.random() * 5;
    m.scale.set(sx, 2.8 + Math.random() * 2, 5 + Math.random() * 4);
    m.position.set(
      DUNE_TOE + 0.5 + Math.random() * 4,
      -1.3,
      scatterZ(i, DUNES, SPAN / DUNES),
    );
    m.receiveShadow = true;
    dunes.push({ mesh: m });
    group.add(m);
  }

  // --- house row ---------------------------------------------------------------
  const roofGeo = makeRoofGeometry();
  const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
  const winGeo = new THREE.BoxGeometry(0.08, 0.7, 0.9);
  const houses: Pool[] = [];
  const HOUSES = 16;
  for (let i = 0; i < HOUSES; i++) {
    const h = new THREE.Group();
    const w = 5.5 + Math.random() * 2.5;
    const d = 4.5 + Math.random() * 2;
    const bh = 4.2 + Math.random() * 1.8;
    const rh = 2 + Math.random() * 0.8;
    const color = HOUSE_COLORS[i % HOUSE_COLORS.length] ?? 0xf6e7c7;
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.scale.set(w, bh, d);
    body.position.y = bh / 2;
    body.receiveShadow = true;
    h.add(body);

    const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0x9a5b4f, roughness: 0.85 }));
    const sy = rh / 1.5;
    roof.scale.set(w / 2 / 0.866 * 1.15, sy, d * 1.06);
    roof.position.y = bh + rh / 3;
    h.add(roof);

    // Door + two windows on the beach-facing side (-X).
    const dark = new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.7 });
    const door = new THREE.Mesh(winGeo, dark);
    door.scale.set(1, 1.6, 1.1);
    door.position.set(-w / 2 - 0.02, 1.1, 0);
    h.add(door);
    for (const zz of [-d / 4, d / 4]) {
      const win = new THREE.Mesh(winGeo, dark);
      win.position.set(-w / 2 - 0.02, bh * 0.62, zz);
      h.add(win);
    }

    h.position.set(HOUSE_LINE - 3 + Math.random() * 5, 0, scatterZ(i, HOUSES, SPAN / HOUSES));
    h.rotation.y = -Math.PI / 2 + (Math.random() - 0.5) * 0.2;
    houses.push({ mesh: h });
    group.add(h);
  }

  const update = (dt: number, speed: number, t: number): void => {
    const dz = speed * dt;
    for (const p of dunes) {
      p.mesh.position.z += dz;
      recycleZ(p.mesh);
    }
    for (const p of houses) {
      p.mesh.position.z += dz;
      recycleZ(p.mesh);
    }
    // Rolling swell: two interfering sine waves on the water vertices.
    for (let i = 0; i < waterPos.count; i++) {
      const x = waterBase[i * 3] as number;
      const z = waterBase[i * 3 + 2] as number;
      const y =
        0.09 * Math.sin(x * 0.24 + t * 1.25) +
        0.06 * Math.sin(z * 0.16 - t * 0.85 + x * 0.08);
      waterPos.setY(i, y);
    }
    waterPos.needsUpdate = true;
    normalTick++;
    // Normals are the expensive half; the swell is subtle enough that every
    // fourth frame is invisible on moving water.
    if (normalTick % 4 === 0) waterGeo.computeVertexNormals();

    // Swash: the foam sheet runs up the sand and drains back, on a tide
    // cycle. The in-rush is what trips the rider.
    const s = 0.5 + 0.5 * Math.sin(t * 0.5);
    const edge = WATER_EDGE + 0.7 + 2.9 * s * s;
    swashAdvancing = edge > swashPrev;
    swashPrev = edge;
    const sheetW = Math.max(0.05, edge - (WATER_EDGE - 1));
    foamSheet.scale.x = sheetW;
    foamSheet.position.x = WATER_EDGE - 1 + sheetW / 2;
    foamCrest.position.x = edge - 0.3;
    foamSheet.visible = true;
    foamCrest.visible = true;
  };

  return { group, update, swash: () => ({ edge: swashPrev, advancing: swashAdvancing }) };
}
