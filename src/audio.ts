// All-synthesized WebAudio: wind that scales with speed, a little beach
// synth loop that gains layers as you go faster, gull cries, a bike bell for
// milestones, and a very undignified crash (squawk + clatter + splash).

export interface GameAudio {
  unlock(): void;
  setSpeed(v01: number): void;
  nearMiss(grade: number): void;
  milestone(): void;
  crash(): void;
  splash(): void;
  gull(): void;
}

const SCALE = [220, 246.94, 293.66, 329.63, 392];
const PENTA = [440, 493.88, 587.33, 659.25, 880];

export function buildAudio(): GameAudio {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let windGain: GainNode | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let beat = 0;
  let nextTime = 0;
  let timer: number | null = null;
  let speed01 = 0;

  const makeNoise = (): AudioBuffer => {
    const len = ctx!.sampleRate * 2;
    const buf = ctx!.createBuffer(1, len, ctx!.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  };

  const env = (
    node: AudioNode,
    t: number,
    peak: number,
    a: number,
    dec: number,
  ): GainNode => {
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    node.connect(g);
    g.connect(master!);
    return g;
  };

  const pluck = (freq: number, t: number, peak: number, type: OscillatorType): void => {
    const o = ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    env(o, t, peak, 0.01, 0.22);
    o.start(t);
    o.stop(t + 0.3);
  };

  const scheduleBeat = (t: number): void => {
    const bar = Math.floor(beat / 8) % 4;
    const root = [110, 98, 87.31, 98][bar] ?? 110;
    if (beat % 4 === 0) pluck(root, t, 0.16, 'triangle');
    if (beat % 8 === 4) pluck(root * 1.5, t, 0.1, 'triangle');
    if (speed01 > 0.35 && beat % 2 === 0) {
      const n = PENTA[(beat * 3 + bar) % PENTA.length] ?? 440;
      pluck(n, t, 0.05 + speed01 * 0.05, 'square');
    }
    if (speed01 > 0.7 && beat % 8 === 0) {
      // pad: two detuned sines swelling over the bar
      for (const f of [root * 2, root * 3.02]) {
        const o = ctx!.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, t);
        env(o, t, 0.05, 0.4, 1.6);
        o.start(t);
        o.stop(t + 2.2);
      }
    }
    beat++;
  };

  const unlock = (): void => {
    if (ctx !== null) {
      void ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC === undefined) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    noiseBuf = makeNoise();

    // Wind: looped noise through a lowpass whose brightness tracks speed.
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 500;
    windGain = ctx.createGain();
    windGain.gain.value = 0.04;
    src.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    src.start();

    nextTime = ctx.currentTime + 0.1;
    timer = window.setInterval(() => {
      if (ctx === null) return;
      while (nextTime < ctx.currentTime + 0.25) {
        scheduleBeat(nextTime);
        nextTime += 60 / 104 / 2; // eighth notes at 104 bpm
      }
    }, 90);
  };

  const setSpeed = (v01: number): void => {
    speed01 = Math.max(0, Math.min(1, v01));
    if (ctx === null || windGain === null || windFilter === null) return;
    const t = ctx.currentTime;
    windGain.gain.setTargetAtTime(0.04 + speed01 * 0.26, t, 0.2);
    windFilter.frequency.setTargetAtTime(400 + speed01 * 2200, t, 0.2);
  };

  const gull = (): void => {
    if (ctx === null || master === null) return;
    const t = ctx.currentTime;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(master);
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      const st = t + i * 0.22;
      o.frequency.setValueAtTime(1500 + Math.random() * 300, st);
      o.frequency.exponentialRampToValueAtTime(850, st + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.06, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.18);
      o.connect(g);
      g.connect(pan);
      o.start(st);
      o.stop(st + 0.25);
    }
  };

  const nearMiss = (grade: number): void => {
    if (ctx === null) return;
    pluck(660 + grade * 660, ctx.currentTime, 0.08, 'sine');
  };

  const milestone = (): void => {
    if (ctx === null) return;
    const t = ctx.currentTime;
    for (const [i, f] of [1567.98, 2093.0].entries()) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      env(o, t + i * 0.16, 0.12, 0.005, 0.5);
      o.start(t + i * 0.16);
      o.stop(t + i * 0.16 + 0.6);
    }
  };

  const crash = (): void => {
    if (ctx === null || noiseBuf === null) return;
    const t = ctx.currentTime;
    // squash: noise burst
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    n.connect(f);
    env(f, t, 0.5, 0.01, 0.5);
    n.start(t);
    // pelican squawk: falling saw
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(750, t);
    o.frequency.exponentialRampToValueAtTime(220, t + 0.45);
    env(o, t, 0.12, 0.02, 0.45);
    o.start(t);
    o.stop(t + 0.6);
    // metal clatter
    for (let i = 0; i < 4; i++) {
      const st = t + 0.08 + i * 0.09 + Math.random() * 0.05;
      const c = ctx.createOscillator();
      c.type = 'square';
      c.frequency.value = 300 + Math.random() * 700;
      env(c, st, 0.05, 0.005, 0.1);
      c.start(st);
      c.stop(st + 0.15);
    }
  };

  const splash = (): void => {
    if (ctx === null || noiseBuf === null) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100;
    f.Q.value = 0.8;
    n.connect(f);
    env(f, t, 0.4, 0.01, 0.45);
    n.start(t);
  };

  return { unlock, setSpeed, nearMiss, milestone, crash, splash, gull };
}
