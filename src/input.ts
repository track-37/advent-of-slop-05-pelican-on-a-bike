// Steering input: tilt (deviceorientation) with a keyboard fallback for
// desktop/testing. Landscape-first: the steering axis depends on the screen
// orientation, and iOS needs a user-gesture permission request.

export interface InputHandle {
  steer: number; // smoothed, -1..1
  tiltActive: boolean;
  update(dt: number): void;
  requestPermission(): Promise<void>;
  dispose(): void;
}

const TILT_RANGE_DEG = 25; // tilt this far = full lock
const clamp1 = (v: number): number => Math.max(-1, Math.min(1, v));

export function buildInput(): InputHandle {
  let target = 0;
  let steer = 0;
  let tiltActive = false;
  let baseline: number | null = null;
  const keys = new Set<string>();

  const rawFromEvent = (e: DeviceOrientationEvent): number | null => {
    const angle = screen.orientation?.angle ?? 0;
    const beta = e.beta ?? 0;
    const gamma = e.gamma ?? 0;
    switch (angle) {
      case 90:
        return -beta; // landscape-primary: tilting the left edge down = left
      case 270:
        return beta;
      case 180:
        return -gamma;
      default:
        return gamma; // portrait
    }
  };

  const onOrient = (e: DeviceOrientationEvent): void => {
    const raw = rawFromEvent(e);
    if (raw === null) return;
    if (baseline === null) baseline = raw; // calibrate on first reading
    tiltActive = true;
    target = clamp1((raw - baseline) / TILT_RANGE_DEG);
  };

  const keyTarget = (): number => {
    let v = 0;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) v -= 1;
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) v += 1;
    return v;
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    keys.add(e.key);
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    keys.delete(e.key);
  };

  window.addEventListener('deviceorientation', onOrient);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    get steer() {
      return steer;
    },
    get tiltActive() {
      return tiltActive;
    },
    update(dt: number) {
      const k = keyTarget();
      const desired = k !== 0 ? k : target;
      steer += (desired - steer) * Math.min(1, dt * 9);
    },
    async requestPermission() {
      // iOS 13+: explicit permission from a user gesture.
      const DOE = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DOE.requestPermission === 'function') {
        try {
          await DOE.requestPermission();
        } catch {
          // denied or unavailable; keyboard fallback still works
        }
      }
    },
    dispose() {
      window.removeEventListener('deviceorientation', onOrient);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
