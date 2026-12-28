import {
  getAudioSettings,
  getSharedAudioContext,
  isAudioUnlocked,
  onAudioHidden,
  onAudioUnlock,
  subscribeAudioSettings,
  unlockAudio,
  updateAudioSettings,
} from "./sfx";

const MASTER_LEVEL = 0.18;
const HUM_BASE_GAIN = 0.02;
const WOW_BASE_CENTS = 5;
const WOW_MAX_CENTS = 12;
const MAX_SPEED = 3;
const DNB_LEVEL = 2.2;
const SESSION_FADE_MS = 200;

// MIDI notes of each chord voicing (low to high).
const CHORDS: number[][] = [
  [50, 57, 60, 64, 65], // Dm9
  [53, 60, 64, 67, 69], // Fmaj7
  [57, 64, 67, 71, 72], // Am9
  [52, 59, 62, 67, 71], // Em7
  [46, 58, 62, 65, 69], // Bbmaj7
  [55, 62, 65, 69, 72], // Gm9
];

const CORRIDOR_CHORDS: number[][] = [
  [41, 56, 60, 63, 67], // Fm9
  [44, 56, 60, 63, 67], // Abmaj7
  [49, 56, 60, 63, 65], // Dbmaj9
  [48, 55, 58, 62, 67], // Cm9
];

export interface MusicThemeInfo {
  index: number;
  id: string;
  name: string;
}

export type MusicMode = "office" | "puzzles";

export const OFFICE_TRACKS: readonly MusicThemeInfo[] = [
  { index: 0, id: "severance-rhodes", name: "Severance Rhodes" },
  { index: 1, id: "corridor-pulse", name: "Corridor Pulse" },
] as const;

export const PUZZLE_TRACKS: readonly MusicThemeInfo[] = [
  { index: 0, id: "standup-dnb", name: "Standup" },
  { index: 1, id: "deadline-dnb", name: "Deadline" },
  { index: 2, id: "office-dnb", name: "Night Shift" },
  { index: 3, id: "coffee-break", name: "Coffee Break" },
  { index: 4, id: "archive", name: "Archive" },
] as const;

export const AUTO_SWITCH_MS = 3 * 60 * 1000;

const tracksOf = (mode: MusicMode) => (mode === "office" ? OFFICE_TRACKS : PUZZLE_TRACKS);

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const rand = (min: number, max: number) => min + Math.random() * (max - min);

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  gate: GainNode;
  bus: GainNode;
  humGain: GainNode;
  humFilter: BiquadFilterNode;
  hvacGain: GainNode;
  wowGain: GainNode;
  bend: ConstantSourceNode;
  statics: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

interface Chain {
  input: GainNode;
  dispose: () => void;
}

interface Session {
  mode: MusicMode;
  index: number;
  finale?: boolean;
  timer: number | null;
  stop: () => void;
}

interface GlitchNodes {
  ballast: OscillatorNode;
  ballastGain: GainNode;
  crackle: AudioBufferSourceNode;
  crackleGain: GainNode;
  stutterTimer: number;
  bendTimer: number;
}

let graph: Graph | null = null;
let glitchNodes: GlitchNodes | null = null;
let session: Session | null = null;
let running = false;
let speed = 1;
let glitch = false;
let musicMode: MusicMode = "office";
let finale = false;
let rotateTimer: number | null = null;
const currentTrack: Record<MusicMode, number> = { office: -1, puzzles: -1 };
const trackListeners = new Set<() => void>();

const clampTrack = (mode: MusicMode, index: number) => {
  const n = tracksOf(mode).length;
  return (((Math.trunc(index) || 0) % n) + n) % n;
};

function trackFor(mode: MusicMode): number {
  if (currentTrack[mode] < 0) {
    const s = getAudioSettings();
    currentTrack[mode] = clampTrack(mode, mode === "office" ? s.officeTheme : s.dnbTheme);
  }
  return currentTrack[mode];
}

function notifyTracks() {
  trackListeners.forEach((listener) => listener());
}

function speedFactor(): number {
  return Math.min(1, Math.max(0, (speed - 1) / (MAX_SPEED - 1)));
}

function makeNoiseBuffer(ctx: AudioContext, seconds: number, brown: boolean): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = brown ? (last + 0.02 * white) / 1.02 : white;
    data[i] = brown ? last * 3.5 : white;
  }
  return buffer;
}

function makeCrackleBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    if (Math.random() < 0.0008) data[i] = (Math.random() * 2 - 1) * rand(0.4, 1);
  }
  return buffer;
}

function lfo(g: Graph, freq: number, depth: number, target: AudioParam) {
  const { ctx } = g;
  const osc = ctx.createOscillator();
  const level = ctx.createGain();
  osc.frequency.value = freq;
  level.gain.value = depth;
  osc.connect(level);
  level.connect(target);
  osc.start();
  g.statics.push(osc);
  g.nodes.push(level);
}

function buildGraph(): Graph | null {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  const statics: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [];
  const keep = <T extends AudioNode>(n: T): T => {
    nodes.push(n);
    return n;
  };

  const master = keep(ctx.createGain());
  master.gain.value = 0;
  master.connect(ctx.destination);
  const gate = keep(ctx.createGain());
  gate.connect(master);
  const bus = keep(ctx.createGain());
  bus.connect(gate);

  const bend = ctx.createConstantSource();
  bend.offset.value = 0;
  bend.start();
  statics.push(bend);

  // Fluorescent hum
  const humGain = keep(ctx.createGain());
  humGain.gain.value = HUM_BASE_GAIN;
  const humFilter = keep(ctx.createBiquadFilter());
  humFilter.type = "lowpass";
  humFilter.frequency.value = 400;
  humFilter.connect(humGain);
  humGain.connect(bus);
  [
    { f: 50, g: 1 },
    { f: 100, g: 0.18 },
    { f: 150, g: 0.1 },
  ].forEach(({ f, g }) => {
    const osc = ctx.createOscillator();
    const level = keep(ctx.createGain());
    osc.type = "sine";
    osc.frequency.value = f;
    level.gain.value = g;
    osc.connect(level);
    level.connect(humFilter);
    bend.connect(osc.detune);
    osc.start();
    statics.push(osc);
  });

  // HVAC bed
  const hvac = ctx.createBufferSource();
  hvac.buffer = makeNoiseBuffer(ctx, 4, true);
  hvac.loop = true;
  const hvacFilter = keep(ctx.createBiquadFilter());
  hvacFilter.type = "bandpass";
  hvacFilter.frequency.value = 320;
  hvacFilter.Q.value = 0.6;
  const hvacGain = keep(ctx.createGain());
  hvacGain.gain.value = 0.05;
  hvac.connect(hvacFilter);
  hvacFilter.connect(hvacGain);
  hvacGain.connect(bus);
  hvac.start();
  statics.push(hvac);

  // Shared tape wow, in cents, feeds every voice's detune.
  const wowGain = keep(ctx.createGain());
  wowGain.gain.value = WOW_BASE_CENTS;
  const wowOsc = ctx.createOscillator();
  wowOsc.frequency.value = 0.6;
  wowOsc.connect(wowGain);
  wowOsc.start();
  statics.push(wowOsc);

  const g: Graph = { ctx, master, gate, bus, humGain, humFilter, hvacGain, wowGain, bend, statics, nodes };
  lfo(g, rand(0.05, 0.1), HUM_BASE_GAIN * 0.3, humGain.gain);
  lfo(g, 0.04, 110, hvacFilter.frequency);
  return g;
}

/** Chord chain: voices -> input -> warm lowpass -> bus (+ feedback delay send). Owned by one session. */
function buildChain(g: Graph): Chain {
  const { ctx } = g;
  const input = ctx.createGain();
  const chordLP = ctx.createBiquadFilter();
  chordLP.type = "lowpass";
  chordLP.frequency.value = 2000;
  input.connect(chordLP);
  chordLP.connect(g.bus);
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.33;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.25;
  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  chordLP.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(g.bus);
  return {
    input,
    dispose() {
      const now = ctx.currentTime;
      input.gain.cancelScheduledValues(now);
      input.gain.setTargetAtTime(0, now, 0.015);
      window.setTimeout(() => {
        [input, chordLP, delay, feedback, wet].forEach((n) => n.disconnect());
      }, SESSION_FADE_MS);
    },
  };
}

function playRhodesChord(g: Graph, out: AudioNode) {
  const { ctx } = g;
  const chord = CHORDS[Math.floor(Math.random() * CHORDS.length)]!;
  const now = ctx.currentTime;
  chord.forEach((midi, i) => {
    const t0 = now + i * rand(0.03, 0.09);
    const freq = midiToHz(midi);
    const decay = rand(4, 6);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(0.09, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
    env.connect(out);

    const partialEnv = ctx.createGain();
    partialEnv.gain.setValueAtTime(0.0001, t0);
    partialEnv.gain.exponentialRampToValueAtTime(0.35, t0 + 0.006);
    partialEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
    partialEnv.connect(env);

    const triGain = ctx.createGain();
    triGain.gain.value = 0.25;
    triGain.connect(env);

    const voices: { osc: OscillatorNode; out: AudioNode }[] = [
      { osc: ctx.createOscillator(), out: env },
      { osc: ctx.createOscillator(), out: triGain },
      { osc: ctx.createOscillator(), out: partialEnv },
    ];
    voices[0]!.osc.type = "sine";
    voices[1]!.osc.type = "triangle";
    voices[2]!.osc.type = "sine";
    voices[0]!.osc.frequency.value = freq;
    voices[1]!.osc.frequency.value = freq;
    voices[2]!.osc.frequency.value = freq * 3;

    const cleanup = () => {
      voices.forEach(({ osc }) => {
        try {
          g.wowGain.disconnect(osc.detune);
          g.bend.disconnect(osc.detune);
        } catch {
          // Already disconnected.
        }
        osc.disconnect();
      });
      partialEnv.disconnect();
      triGain.disconnect();
      env.disconnect();
    };
    voices[0]!.osc.onended = cleanup;
    voices.forEach(({ osc, out: dest }) => {
      osc.connect(dest);
      g.wowGain.connect(osc.detune);
      g.bend.connect(osc.detune);
      osc.start(t0);
      osc.stop(t0 + decay + 0.1);
    });
  });
}

/** Tracks every node of one phrase and disconnects them once all oscillators have ended. */
function createPhrase(g: Graph) {
  const nodes: AudioNode[] = [];
  const oscs: OscillatorNode[] = [];
  let ended = 0;
  const cleanup = () => {
    oscs.forEach((osc) => {
      try {
        g.wowGain.disconnect(osc.detune);
        g.bend.disconnect(osc.detune);
      } catch {
        // Already disconnected.
      }
    });
    [...oscs, ...nodes].forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // Already disconnected.
      }
    });
  };
  return {
    gain(value?: number): GainNode {
      const n = g.ctx.createGain();
      if (value !== undefined) n.gain.value = value;
      nodes.push(n);
      return n;
    },
    filter(freq: number, q: number): BiquadFilterNode {
      const n = g.ctx.createBiquadFilter();
      n.type = "lowpass";
      n.frequency.value = freq;
      n.Q.value = q;
      nodes.push(n);
      return n;
    },
    osc(type: OscillatorType, freq: number, out: AudioNode, t0: number, dur: number, cents = 0) {
      const osc = g.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = cents;
      osc.connect(out);
      g.wowGain.connect(osc.detune);
      g.bend.connect(osc.detune);
      osc.onended = () => {
        ended += 1;
        if (ended === oscs.length) cleanup();
      };
      oscs.push(osc);
      osc.start(t0);
      osc.stop(t0 + dur + 0.1);
    },
  };
}

function swell(env: GainNode, t0: number, attack: number, peak: number, decay: number) {
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
}

function playCorridorPulsePhrase(g: Graph, out: AudioNode, step: number) {
  const { ctx } = g;
  const p = createPhrase(g);
  const chord = CORRIDOR_CHORDS[step % CORRIDOR_CHORDS.length]!;
  const t0 = ctx.currentTime;
  const pace = 1 - 0.25 * speedFactor();

  // Continuous pad bed: long overlapping envelopes so chords never drop to silence.
  const padLen = rand(6.5, 8);
  const lp = p.filter(1400, 0.4);
  lp.connect(out);
  chord.forEach((midi, i) => {
    const t = t0 + i * rand(0.03, 0.08);
    const freq = midiToHz(midi);
    const env = p.gain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.05, t + 1);
    env.gain.setValueAtTime(0.05, t + padLen * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, t + padLen);
    env.connect(lp);
    const triGain = p.gain(0.2);
    triGain.connect(env);
    const cents = rand(4, 7);
    p.osc("triangle", freq, triGain, t, padLen);
    p.osc("sine", freq, env, t, padLen, -cents);
    p.osc("sine", freq, env, t, padLen, cents);
  });

  // Steady low pulse alternating root and fifth/octave.
  const pulseGap = rand(1.1, 1.4) * pace;
  const root = chord[0]!;
  [root, root + 7, root, root + 12].forEach((midi, i) => {
    const t = t0 + i * pulseGap;
    const freq = midiToHz(midi);
    const decay = pulseGap * 1.5;
    const env = p.gain();
    swell(env, t, 0.06, 0.07, decay);
    env.connect(out);
    const triGain = p.gain(0.2);
    triGain.connect(env);
    p.osc("sine", freq, env, t, decay);
    p.osc("triangle", freq, triGain, t, decay);
  });

  // Always-present muted e-piano arpeggio from chord tones.
  const tones = chord.slice(1).map((m) => m + 12);
  const count = 4 + Math.floor(Math.random() * 3);
  const start = t0 + rand(0.3, 0.7) * pace;
  const gap = rand(0.7, 1.1) * pace;
  const pattern = [0, 1, 2, 3, 2, 1];
  for (let i = 0; i < count; i++) {
    const t = start + i * gap;
    const freq = midiToHz(tones[pattern[i]! % tones.length]!);
    const decay = rand(2, 2.8);
    const peak = 0.05 - i * 0.003;
    const env = p.gain();
    swell(env, t, 0.012, peak, decay);
    env.connect(out);
    const triGain = p.gain(0.15);
    triGain.connect(env);
    const bell = p.gain();
    swell(bell, t, 0.008, 0.12, 0.6);
    bell.connect(env);
    p.osc("sine", freq, env, t, decay);
    p.osc("triangle", freq, triGain, t, decay);
    p.osc("sine", freq * 2, bell, t, 0.6);
  }
}

function phraseInterval(theme: number): number {
  const pace = 1 - 0.25 * speedFactor();
  if (theme === 1) return rand(4.8, 6.4) * pace;
  return rand(7, 13) * pace;
}

// --- Office DnB: self-contained step scheduler (Standup 134.4, Deadline 140.8, Night Shift 128.8, Coffee Break 130, Archive 138 BPM) ---

const DNB_LOOKAHEAD_MS = 25;
const DNB_SCHEDULE_AHEAD = 0.1;

interface DnbBus {
  out: AudioNode;
  noise: AudioBuffer;
  /** Feedback echo send (Night Shift only). */
  send?: AudioNode;
  /** Short filtered slap-delay send (Night Shift only). */
  slap?: AudioNode;
}

function dnbOsc(
  c: AudioContext,
  out: AudioNode,
  type: OscillatorType,
  t: number,
  dur: number,
  f0: number,
  vol: number,
  opts: { f1?: number; attack?: number; lp?: number; detune?: number } = {},
) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.detune.value = opts.detune ?? 0;
  o.frequency.setValueAtTime(f0, t);
  if (opts.f1) o.frequency.exponentialRampToValueAtTime(opts.f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + (opts.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let tail: AudioNode = o;
  let f: BiquadFilterNode | null = null;
  if (opts.lp) {
    f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = opts.lp;
    o.connect(f);
    tail = f;
  }
  tail.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
  o.onended = () => {
    o.disconnect();
    f?.disconnect();
    g.disconnect();
  };
}

function dnbNoise(c: AudioContext, bus: DnbBus, t: number, dur: number, vol: number, filter: BiquadFilterType, freq: number, q = 0.7) {
  const src = c.createBufferSource();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  src.buffer = bus.noise;
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(bus.out);
  src.start(t, Math.random() * 0.5, dur + 0.05);
  src.onended = () => {
    src.disconnect();
    f.disconnect();
    g.disconnect();
  };
}

function dnbChord(c: AudioContext, out: AudioNode, t: number, notes: number[], dur: number, vol: number) {
  for (const n of notes) {
    const f = midiToHz(n);
    dnbOsc(c, out, "sine", t, dur, f, vol, { attack: 0.01, detune: -4 });
    dnbOsc(c, out, "sine", t, dur, f, vol * 0.6, { attack: 0.01, detune: 5 });
    dnbOsc(c, out, "sine", t, dur * 0.35, f * 4, vol * 0.12, { attack: 0.003 });
  }
}

// Cold FM bell: sine carrier with a decaying modulator, sent to the dry bus and the feedback echo.
function dnbFmBell(c: AudioContext, outs: [AudioNode, number][], t: number, notes: number[], dur: number, vol: number) {
  for (const n of notes) {
    const f = midiToHz(n);
    const car = c.createOscillator();
    const mod = c.createOscillator();
    const depth = c.createGain();
    const env = c.createGain();
    car.type = "sine";
    mod.type = "sine";
    car.frequency.value = f;
    mod.frequency.value = f * 3.5;
    depth.gain.setValueAtTime(f * 1.6, t);
    depth.gain.exponentialRampToValueAtTime(f * 0.05, t + dur * 0.5);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vol, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    mod.connect(depth).connect(car.frequency);
    car.connect(env);
    const sends = outs.map(([dest, level]) => {
      const send = c.createGain();
      send.gain.value = level;
      env.connect(send).connect(dest);
      return send;
    });
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.05);
    mod.stop(t + dur + 0.05);
    car.onended = () => {
      car.disconnect();
      mod.disconnect();
      depth.disconnect();
      env.disconnect();
      sends.forEach((send) => send.disconnect());
    };
  }
}

// Cm9 - Abmaj7 - Gm7 - Fm9
const NIGHT_CHORDS = [
  [63, 67, 70, 74],
  [60, 63, 67, 72],
  [58, 62, 65, 70],
  [60, 63, 67, 70],
];
const NIGHT_ROOTS = [36, 32, 31, 29];

function dnbNightStep(n: number, t: number, bus: DnbBus, c: AudioContext): number {
  const sixteenth = 60 / 128.8 / 4;
  const s = n % 16;
  const barNo = Math.floor(n / 16);
  const pb = barNo % 4;
  const bar = pb;
  const echo = bus.send ?? bus.out;
  const slapBus: DnbBus = { ...bus, out: bus.slap ?? bus.out };
  const varied = pb >= 2;

  // Half-time kick: beat 1 plus a syncopated offbeat; bars 3-4 break it up.
  const kicks = varied ? (pb === 2 ? [0, 6, 11] : [0, 3, 10]) : pb === 0 ? [0, 10] : [0, 7];
  if (kicks.includes(s)) {
    dnbOsc(c, bus.out, "sine", t, 0.2, 140, 0.5, { f1: 40, attack: 0.002 });
    dnbNoise(c, bus, t, 0.01, 0.08, "lowpass", 1800);
  }
  // Rimshot over a soft layered snare on beat 3, with a filtered slap tail.
  if (s === 8) {
    dnbNoise(c, slapBus, t, 0.16, 0.2, "bandpass", 1900, 0.9);
    dnbNoise(c, bus, t, 0.1, 0.12, "bandpass", 2200, 0.9);
    dnbOsc(c, bus.out, "triangle", t, 0.08, 330, 0.2, { f1: 190, attack: 0.001 });
    dnbOsc(c, slapBus.out, "square", t, 0.02, 1100, 0.04, { f1: 800, attack: 0.001, lp: 2500 });
  }
  // Ghost rim roll into the turnaround and sparse ghosts mid-phrase.
  if (varied) {
    const ghost = pb === 2 ? s === 5 || s === 13 : s >= 12 && s <= 15;
    if (ghost) {
      const vol = 0.04 + (pb === 3 ? (s - 12) * 0.018 : 0);
      dnbOsc(c, bus.out, "triangle", t, 0.03, 420, vol, { f1: 300, attack: 0.001 });
      dnbNoise(c, bus, t, 0.03, vol * 0.8, "bandpass", 2600, 1);
    }
  }
  // Airy ride and a sparse open-hat hiss.
  if (s % 4 === 0 && s !== 8) dnbNoise(c, bus, t, 0.09, s === 0 ? 0.035 : 0.025, "bandpass", 8600, 2);
  if (s === 14 && pb % 2 === 0) dnbNoise(c, bus, t, 0.2, 0.03, "highpass", 8000, 0.8);

  // Deep clean pulsing sub with slow octave glides.
  if (s === 0 || s === 10) {
    const root = NIGHT_ROOTS[bar]!;
    const len = s === 0 ? sixteenth * 9.5 : sixteenth * 5.5;
    const start = s === 10 ? midiToHz(root + 12) : midiToHz(root);
    const end = s === 10 ? midiToHz(root) : pb === 1 || pb === 3 ? midiToHz(root + 12) : midiToHz(root);
    dnbOsc(c, bus.out, "sine", t, len, start, 0.195, { attack: 0.03, f1: end });
    dnbOsc(c, bus.out, "triangle", t, len, start * 2, 0.026, { attack: 0.03, lp: 240, f1: end * 2 });
  }

  // Sparse dub-techno minor stab and a cold bell-pad, both through the feedback echo.
  if (s === 6 && (pb !== 3 || barNo % 8 < 4)) dnbFmBell(c, [[bus.out, 0.5], [echo, 1]], t, NIGHT_CHORDS[bar]!.slice(0, 3), sixteenth * 3, 0.024);
  if (s === 0 && pb % 2 === 0) dnbFmBell(c, [[bus.out, 0.4], [echo, 0.9]], t, [NIGHT_CHORDS[bar]![3]! + 12], sixteenth * 14, 0.016);

  // Rare quiet relay click and fluorescent flicker.
  if (barNo % 8 === 5 && (s === 12 || s === 13 || s === 15)) {
    dnbNoise(c, bus, t, 0.01, 0.035, "bandpass", 3200, 3);
    dnbOsc(c, bus.out, "square", t, 0.012, 120, 0.015, { attack: 0.001, lp: 2000 });
  }
  return sixteenth;
}

// Detuned saw pair through a lowpass that sweeps open over the note.
function dnbReese(c: AudioContext, out: AudioNode, t: number, dur: number, f: number, vol: number, lp0: number, lp1: number) {
  const filter = c.createBiquadFilter();
  const g = c.createGain();
  filter.type = "lowpass";
  filter.Q.value = 2.5;
  filter.frequency.setValueAtTime(lp0, t);
  filter.frequency.exponentialRampToValueAtTime(lp1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  filter.connect(g).connect(out);
  const oscs = [-14, 14].map((cents) => {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    o.detune.value = cents;
    o.connect(filter);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  });
  oscs[0]!.onended = () => {
    oscs.forEach((o) => o.disconnect());
    filter.disconnect();
    g.disconnect();
  };
}

function dnbBell(c: AudioContext, out: AudioNode, t: number, notes: number[], dur: number, vol: number) {
  for (const n of notes) {
    const f = midiToHz(n);
    dnbOsc(c, out, "sine", t, dur, f, vol, { attack: 0.004 });
    dnbOsc(c, out, "sine", t, dur * 0.3, f * 4, vol * 0.3, { attack: 0.002 });
  }
}

// Em9 - Cmaj7 - Am7 - B7sus4
const STANDUP_CHORDS = [
  [55, 59, 62, 66],
  [55, 59, 60, 64],
  [57, 60, 64, 67],
  [57, 64, 66, 71],
];
const STANDUP_ROOTS = [28, 24, 33, 23];

function dnbStandupStep(n: number, t: number, bus: DnbBus, c: AudioContext): number {
  const sixteenth = 60 / 134.4 / 4;
  const s = n % 16;
  const barNo = Math.floor(n / 16);
  const bar = barNo % STANDUP_CHORDS.length;
  const at = t + (s % 2 === 1 ? sixteenth * 0.14 : 0);
  if (s === 0 || s === 10) {
    dnbOsc(c, bus.out, "sine", t, 0.16, 165, 0.55, { f1: 42, attack: 0.002 });
    dnbNoise(c, bus, t, 0.012, 0.15, "lowpass", 2500);
  }
  if (s === 4 || s === 12) {
    dnbNoise(c, bus, t, 0.14, 0.32, "bandpass", 2300, 0.8);
    dnbOsc(c, bus.out, "triangle", t, 0.1, 215, 0.3, { f1: 155, attack: 0.002 });
  } else if (s === 7 || s === 15 || (s === 9 && barNo % 2 === 1)) {
    dnbNoise(c, bus, at, 0.05, 0.07, "bandpass", 2400, 0.8);
  }
  // Bright 16th hats with a shaker shuffle underneath.
  dnbNoise(c, bus, at, 0.03, s % 4 === 2 ? 0.1 : s % 2 === 0 ? 0.07 : 0.045, "highpass", 8200, 1);
  if (s % 4 === 1) dnbNoise(c, bus, at, 0.045, 0.03, "bandpass", 5200, 1.4);
  // Keyboard ticks and an occasional stapler.
  if (s === 3 || s === 11) dnbNoise(c, bus, t, 0.01, 0.04, "bandpass", 4600, 2);
  if (s === 13 && barNo % 4 === 3) {
    dnbNoise(c, bus, t, 0.02, 0.06, "highpass", 3500);
    dnbOsc(c, bus.out, "square", t, 0.02, 1700, 0.03, { f1: 1100, attack: 0.001, lp: 3000 });
  }
  // Rolling sub: sine plus filtered triangle, with an occasional glide up an octave.
  if (s === 0 || s === 11) {
    const root = STANDUP_ROOTS[bar]!;
    const len = s === 0 ? sixteenth * 10 : sixteenth * 5;
    const glide = s === 11 && barNo % 2 === 1 ? midiToHz(root + 12) : undefined;
    dnbOsc(c, bus.out, "sine", t, len, midiToHz(root), 0.3, { attack: 0.01, f1: glide });
    dnbOsc(c, bus.out, "triangle", t, len, midiToHz(root + 12), 0.16, { attack: 0.01, lp: 300, f1: glide ? glide * 2 : undefined });
  }
  if (s === 0) dnbChord(c, bus.out, t, STANDUP_CHORDS[bar]!.map((m) => m + 12), sixteenth * 15, 0.02);
  if (s === 6 || s === 14) dnbBell(c, bus.out, at, STANDUP_CHORDS[bar]!.slice(1), sixteenth * 2.5, 0.022);
  return sixteenth;
}

// Fm9 - Dbmaj7 - Bbm7 - C7alt
const DEADLINE_CHORDS = [
  [56, 60, 63, 67],
  [53, 56, 60, 61],
  [58, 61, 65, 68],
  [52, 56, 58, 61],
];
const DEADLINE_ROOTS = [29, 25, 22, 24];

function dnbDeadlineStep(n: number, t: number, bus: DnbBus, c: AudioContext): number {
  const sixteenth = 60 / 140.8 / 4;
  const s = n % 16;
  const barNo = Math.floor(n / 16);
  const bar = barNo % DEADLINE_CHORDS.length;
  const fill = barNo % 4 === 3;
  const at = t + (s % 2 === 1 ? sixteenth * 0.08 : 0);
  if (s === 0 || s === 10) {
    dnbOsc(c, bus.out, "sine", t, 0.15, 170, 0.58, { f1: 40, attack: 0.002 });
    dnbNoise(c, bus, t, 0.012, 0.17, "lowpass", 2800);
  }
  if (s === 4 || s === 12) {
    dnbNoise(c, bus, t, 0.12, 0.34, "bandpass", 2100, 0.9);
    dnbOsc(c, bus.out, "triangle", t, 0.09, 205, 0.3, { f1: 140, attack: 0.002 });
  } else if (fill && s > 12) {
    // Double-snare roll closing the fourth bar.
    dnbNoise(c, bus, t, 0.08, 0.16 + (s - 12) * 0.06, "bandpass", 2300, 0.8);
    dnbOsc(c, bus.out, "triangle", t, 0.06, 215, 0.12 + (s - 12) * 0.03, { f1: 150, attack: 0.002 });
  } else if (s === 7 || s === 15) {
    dnbNoise(c, bus, at, 0.04, 0.06, "bandpass", 2400, 0.8);
  }
  // Sharper rolling 16th hats.
  dnbNoise(c, bus, at, 0.022, s % 4 === 2 ? 0.1 : s % 2 === 0 ? 0.065 : 0.04, "bandpass", 9500, 1.6);
  // Copier and relay ticks.
  if (s === 5 && barNo % 2 === 1) {
    dnbNoise(c, bus, t, 0.012, 0.07, "highpass", 4000);
    dnbOsc(c, bus.out, "square", t, 0.02, 2600, 0.025, { f1: 1500, attack: 0.001, lp: 3200 });
  }
  if (s === 14 && barNo % 2 === 0) dnbNoise(c, bus, t, 0.05, 0.05, "bandpass", 5600, 3);
  if (s === 0 || s === 11) {
    const root = DEADLINE_ROOTS[bar]!;
    const len = s === 0 ? sixteenth * 10 : sixteenth * 5;
    dnbOsc(c, bus.out, "sine", t, len, midiToHz(root), 0.3, { attack: 0.01 });
    dnbReese(c, bus.out, t, len, midiToHz(root + 12), 0.1, 220, 900);
  }
  if (s === 3 || s === 9 || s === 14) {
    const notes = DEADLINE_CHORDS[bar]!;
    dnbOsc(c, bus.out, "triangle", at, sixteenth * 1.6, midiToHz(notes[(s + bar) % notes.length]! + 12), 0.04, { attack: 0.002, lp: 3200 });
    dnbOsc(c, bus.out, "square", at, sixteenth * 1.2, midiToHz(notes[(s + bar + 2) % notes.length]!), 0.012, { attack: 0.002, lp: 1800 });
  }
  return sixteenth;
}

interface DnbPreset {
  step: (n: number, t: number, bus: DnbBus, c: AudioContext) => number;
}

// Dm7 - Em7 - Fmaj7 - Em7 (D dorian)
const COFFEE_CHORDS = [
  [53, 57, 60, 64],
  [55, 59, 62, 64],
  [60, 64, 65, 69],
  [55, 59, 62, 64],
];
const COFFEE_ROOTS = [38, 40, 41, 40];

function dnbCoffeeStep(n: number, t: number, bus: DnbBus, c: AudioContext): number {
  const sixteenth = 60 / 130 / 4;
  const s = n % 16;
  const barNo = Math.floor(n / 16);
  const bar = barNo % COFFEE_CHORDS.length;
  const swing = s % 2 === 1 ? sixteenth * 0.3 : 0;
  const at = t + swing;
  // 2-step: kick on 1 and the "and" of 3, with a pickup on the last bar.
  if (s === 0 || s === 10 || (bar === 3 && s === 13)) {
    dnbOsc(c, bus.out, "sine", t, 0.17, 150, 0.5, { f1: 48, attack: 0.002 });
    dnbNoise(c, bus, t, 0.01, 0.07, "lowpass", 1600);
  }
  // Clap-snare on 2 and 4 with ghost notes.
  if (s === 4 || s === 12) {
    dnbNoise(c, bus, t, 0.15, 0.26, "bandpass", 1700, 0.8);
    dnbNoise(c, bus, t + 0.012, 0.1, 0.12, "bandpass", 2400, 0.9);
    dnbOsc(c, bus.out, "triangle", t, 0.09, 230, 0.2, { f1: 170, attack: 0.002 });
  } else if (s === 7 || s === 9 || (s === 15 && bar % 2 === 1)) {
    dnbNoise(c, bus, at, 0.05, 0.06, "bandpass", 2000, 0.9);
  }
  // Shuffled hats: closed on every 16th, open hat on the swung "and" of 4.
  dnbNoise(c, bus, at, 0.028, s % 4 === 2 ? 0.075 : s % 2 === 0 ? 0.045 : 0.03, "highpass", 7600, 1);
  if (s === 14) dnbNoise(c, bus, at, 0.14, 0.035, "highpass", 7000, 0.8);
  // Round bass.
  if (s === 0 || s === 10 || (s === 6 && bar % 2 === 1)) {
    const root = COFFEE_ROOTS[bar]!;
    const len = s === 0 ? sixteenth * 8 : sixteenth * 4;
    dnbOsc(c, bus.out, "sine", t, len, midiToHz(root + (s === 6 ? 12 : 0)), 0.2, { attack: 0.01 });
    dnbOsc(c, bus.out, "triangle", t, len, midiToHz(root + 12), 0.05, { attack: 0.01, lp: 400 });
  }
  // Warm Rhodes-like stabs on offbeats.
  if (s === 3 || s === 7 || (s === 11 && bar % 2 === 0) || s === 14) {
    const notes = COFFEE_CHORDS[bar]!;
    const len = sixteenth * (s === 7 ? 3 : 2);
    for (const m of notes.slice(s === 14 ? 1 : 0)) {
      const f = midiToHz(m);
      dnbOsc(c, bus.out, "sine", at, len, f, 0.026, { attack: 0.004 });
      dnbOsc(c, bus.out, "triangle", at, len * 0.6, f * 2, 0.008, { attack: 0.002, lp: 2400 });
      dnbOsc(c, bus.out, "sine", at, len * 0.25, f * 5, 0.004, { attack: 0.002 });
    }
  }
  return sixteenth;
}

// Am - F - Dm - E (A minor / E phrygian colour)
const ARCHIVE_CHORDS = [
  [57, 60, 64],
  [57, 60, 65],
  [57, 62, 65],
  [56, 59, 64],
];
const ARCHIVE_ROOTS = [45, 41, 38, 40];

function dnbArchiveStep(n: number, t: number, bus: DnbBus, c: AudioContext): number {
  const sixteenth = 60 / 138 / 4;
  const s = n % 16;
  const barNo = Math.floor(n / 16);
  const bar = barNo % ARCHIVE_CHORDS.length;
  // Soft clockwork kick, light and sparse.
  if (s === 0 || (s === 8 && bar % 2 === 1) || (s === 11 && bar === 3)) {
    dnbOsc(c, bus.out, "sine", t, 0.13, 120, 0.32, { f1: 52, attack: 0.002 });
    dnbNoise(c, bus, t, 0.008, 0.05, "lowpass", 1500);
  }
  // Crisp rim in a 5-step cycle against the 16-step bar.
  if (n % 5 === 0) {
    dnbOsc(c, bus.out, "triangle", t, 0.035, 820, 0.12, { f1: 620, attack: 0.001 });
    dnbNoise(c, bus, t, 0.03, 0.1, "bandpass", 3000, 2);
  }
  // Shaker on every 16th, accented in 3s.
  dnbNoise(c, bus, t, 0.03, n % 3 === 0 ? 0.07 : 0.03, "bandpass", 6800, 1.2);
  // Muted clav/mallet arpeggio cycling five notes over the 16ths.
  const notes = ARCHIVE_CHORDS[bar]!;
  const pattern = [notes[0]!, notes[1]!, notes[2]!, notes[0]! + 12, notes[1]! + 12];
  if (s % 4 !== 3 || bar === 2) {
    const m = pattern[n % 5]! + (s === 0 ? 0 : 12);
    const f = midiToHz(m);
    dnbOsc(c, bus.out, "triangle", t, sixteenth * 1.1, f, 0.038, { attack: 0.002, lp: 2200 });
    dnbOsc(c, bus.out, "sine", t, sixteenth * 0.5, f * 3, 0.01, { attack: 0.001 });
  }
  // Light bass.
  if (s === 0 || s === 6) {
    const root = ARCHIVE_ROOTS[bar]!;
    dnbOsc(c, bus.out, "sine", t, s === 0 ? sixteenth * 5 : sixteenth * 3, midiToHz(root + (s === 6 ? 12 : 0)), 0.16, { attack: 0.01 });
  }
  // Tape and room ticks.
  if (s === 5 && barNo % 2 === 0) dnbNoise(c, bus, t, 0.012, 0.035, "bandpass", 4200, 3);
  if (s === 13 && barNo % 4 === 1) dnbNoise(c, bus, t, 0.04, 0.03, "lowpass", 900, 1);
  return sixteenth;
}

const DNB_PRESETS: readonly DnbPreset[] = [
  { step: dnbStandupStep },
  { step: dnbDeadlineStep },
  { step: dnbNightStep },
  { step: dnbCoffeeStep },
  { step: dnbArchiveStep },
];

function startDnbSession(g: Graph, index: number): Session {
  const { ctx } = g;
  const preset = DNB_PRESETS[index]!;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 12;
  comp.ratio.value = 8;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  const level = ctx.createGain();
  level.gain.value = DNB_LEVEL;
  level.connect(comp);
  comp.connect(g.bus);
  const bus: DnbBus = { out: level, noise: makeNoiseBuffer(ctx, 1, false) };
  const fxNodes: AudioNode[] = [];
  if (index === 2) {
    // Dotted-eighth feedback echo (damped each pass) and a short filtered slap.
    const beat = 60 / 128.8;
    const echoIn = ctx.createGain();
    const echoDelay = ctx.createDelay(1);
    const echoTone = ctx.createBiquadFilter();
    const echoFb = ctx.createGain();
    echoDelay.delayTime.value = beat * 0.75;
    echoTone.type = "lowpass";
    echoTone.frequency.value = 2600;
    echoFb.gain.value = 0.5;
    echoIn.connect(echoDelay).connect(echoTone);
    echoTone.connect(echoFb).connect(echoDelay);
    echoTone.connect(level);
    const slapIn = ctx.createGain();
    const slapDelay = ctx.createDelay(1);
    const slapTone = ctx.createBiquadFilter();
    const slapFb = ctx.createGain();
    slapDelay.delayTime.value = 0.11;
    slapTone.type = "bandpass";
    slapTone.frequency.value = 1800;
    slapTone.Q.value = 0.8;
    slapFb.gain.value = 0.3;
    slapIn.connect(slapDelay).connect(slapTone);
    slapTone.connect(slapFb).connect(slapDelay);
    slapTone.connect(level);
    slapIn.connect(level);
    bus.send = echoIn;
    bus.slap = slapIn;
    fxNodes.push(echoIn, echoDelay, echoTone, echoFb, slapIn, slapDelay, slapTone, slapFb);
  }
  let n = 0;
  let next = ctx.currentTime + 0.06;
  const s: Session = {
    mode: "puzzles",
    index,
    timer: window.setInterval(() => {
      while (next < ctx.currentTime + DNB_SCHEDULE_AHEAD) {
        next += preset.step(n, next, bus, ctx);
        n += 1;
      }
    }, DNB_LOOKAHEAD_MS),
    stop() {
      const now = ctx.currentTime;
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(0, now, 0.015);
      window.setTimeout(() => {
        level.disconnect();
        comp.disconnect();
        fxNodes.forEach((node) => node.disconnect());
      }, SESSION_FADE_MS);
    },
  };
  return s;
}

// --- OVERRIDE finale: slow, dark analog synth-glitch drone (84 BPM, 8 bars of 8ths) ---

const OVERRIDE_BPM = 84;
const OVERRIDE_STEPS = 64;
const OVERRIDE_MOTIF = [50, 51, 45, 53, 48, 44];
const OVERRIDE_SUB = [36.71, 36.71, 38.89, 36.71, 32.7, 36.71, 38.89, 32.7];
const OVERRIDE_PADS: { type: OscillatorType; hz: number; cents: number }[] = [
  { type: "sawtooth", hz: 73.42, cents: -9 },
  { type: "triangle", hz: 73.42, cents: 11 },
  { type: "sawtooth", hz: 110, cents: -9 },
  { type: "triangle", hz: 155.56, cents: 11 },
];

function startOverrideSession(g: Graph): Session {
  const { ctx } = g;
  const t0 = ctx.currentTime;
  const eighth = 60 / OVERRIDE_BPM / 2;
  const nodes: AudioNode[] = [];
  const oscs: OscillatorNode[] = [];
  const track = <T extends AudioNode>(node: T): T => {
    nodes.push(node);
    return node;
  };

  const comp = track(ctx.createDynamicsCompressor());
  comp.threshold.value = -14;
  comp.knee.value = 12;
  comp.ratio.value = 6;
  comp.attack.value = 0.01;
  comp.release.value = 0.3;
  const post = track(ctx.createBiquadFilter());
  post.type = "lowpass";
  post.frequency.value = 3200;
  const shaper = track(ctx.createWaveShaper());
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i += 1) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.round(Math.tanh(x * 1.45) * 28) / 28;
  }
  shaper.curve = curve;
  const level = track(ctx.createGain());
  level.gain.setValueAtTime(0.0001, t0);
  level.gain.linearRampToValueAtTime(DNB_LEVEL, t0 + 0.25);
  const glitchGate = track(ctx.createGain());
  glitchGate.gain.value = 1;
  level.connect(glitchGate);
  glitchGate.connect(shaper);
  shaper.connect(post);
  post.connect(comp);
  comp.connect(g.bus);
  const bus: DnbBus = { out: level, noise: makeNoiseBuffer(ctx, 1, false) };

  // Slow filter sweep and tape-warble LFOs.
  const makeLfo = (hz: number, depth: number) => {
    const lfo = ctx.createOscillator();
    const amt = track(ctx.createGain());
    lfo.frequency.value = hz;
    amt.gain.value = depth;
    lfo.connect(amt);
    lfo.start(t0);
    oscs.push(lfo);
    nodes.push(lfo);
    return amt;
  };
  const padFilter = track(ctx.createBiquadFilter());
  padFilter.type = "lowpass";
  padFilter.Q.value = 5;
  padFilter.frequency.value = 560;
  makeLfo(0.06, 340).connect(padFilter.frequency);
  const warbleA = makeLfo(0.43, 12);
  const warbleB = makeLfo(0.17, 7);

  const drone = track(ctx.createGain());
  drone.gain.value = 1;
  padFilter.connect(drone);
  drone.connect(level);

  const sub = ctx.createOscillator();
  const subGain = track(ctx.createGain());
  sub.type = "sine";
  sub.frequency.value = OVERRIDE_SUB[0]!;
  subGain.gain.value = 0.34;
  sub.connect(subGain).connect(drone);
  warbleB.connect(sub.detune);
  sub.start(t0);
  oscs.push(sub);
  nodes.push(sub);

  const pads = OVERRIDE_PADS.map((p) => {
    const o = ctx.createOscillator();
    const pg = track(ctx.createGain());
    o.type = p.type;
    o.frequency.value = p.hz;
    o.detune.value = p.cents;
    pg.gain.value = p.type === "sawtooth" ? 0.05 : 0.08;
    o.connect(pg).connect(padFilter);
    warbleA.connect(o.detune);
    warbleB.connect(o.detune);
    o.start(t0);
    oscs.push(o);
    nodes.push(o);
    return { o, hz: p.hz };
  });

  // Dotted-eighth feedback echo for the motif.
  const delayIn = track(ctx.createGain());
  const delay = track(ctx.createDelay(1));
  const delayTone = track(ctx.createBiquadFilter());
  const delayFb = track(ctx.createGain());
  const delayBase = (60 / OVERRIDE_BPM) * 0.75;
  delay.delayTime.value = delayBase;
  delayTone.type = "lowpass";
  delayTone.frequency.value = 1800;
  delayFb.gain.value = 0.42;
  delayIn.connect(delay).connect(delayTone);
  delayTone.connect(delayFb).connect(delay);
  delayTone.connect(level);
  const motifOut = track(ctx.createGain());
  motifOut.connect(level);
  motifOut.connect(delayIn);

  let motifIdx = 0;
  const motifNote = (t: number, midi: number, vol: number) => {
    const f = midiToHz(midi);
    const dur = 1.5 + Math.random() * 1.5;
    const attack = 0.15 + Math.random() * 0.25;
    dnbOsc(ctx, motifOut, "triangle", t, dur, f, vol, { attack, lp: 1500, detune: -6 });
    dnbOsc(ctx, motifOut, "sine", t, dur, f * 2, vol * 0.25, { attack, lp: 1500, detune: 5 });
  };

  const thud = (t: number, vol: number) => {
    dnbOsc(ctx, bus.out, "sine", t, 0.15, 90, vol, { f1: 40, attack: 0.004, lp: 160 });
  };

  const setSub = (t: number, target: number, sag: number) => {
    const fp = sub.frequency;
    fp.cancelScheduledValues(t);
    fp.setValueAtTime(fp.value, t);
    if (sag > 0) {
      const down = 0.3 + Math.random() * 0.3;
      fp.exponentialRampToValueAtTime(target * 2 ** (-sag / 12), t + down);
      fp.exponentialRampToValueAtTime(target, t + down + 0.9);
    } else {
      fp.setTargetAtTime(target, t, 0.4);
    }
  };

  const sagPads = (t: number, semis: number) => {
    const down = 0.3 + Math.random() * 0.3;
    for (const p of pads) {
      const fp = p.o.frequency;
      fp.cancelScheduledValues(t);
      fp.setValueAtTime(p.hz, t);
      fp.exponentialRampToValueAtTime(p.hz * 2 ** (-semis / 12), t + down);
      fp.exponentialRampToValueAtTime(p.hz, t + down + 0.9);
    }
  };

  let gateEnd = 0;
  let delayGlitchEnd = 0;
  let filterEnd = 0;
  let dropEnd = 0;

  // Frozen-sound-card stutter on the whole mix.
  const gateStutter = (t: number) => {
    if (t < gateEnd) return;
    const chops = 4 + Math.floor(Math.random() * 4);
    const gp = glitchGate.gain;
    let at = t;
    for (let i = 0; i < chops; i += 1) {
      const len = 0.028 + Math.random() * 0.027;
      gp.setValueAtTime(i % 2 === 0 ? 0.04 : 1, at);
      at += len;
    }
    gp.setValueAtTime(1, at);
    gateEnd = at + 0.02;
  };

  // Brief bright filter snap, then back into the dark base (LFO untouched).
  const filterSnap = (t: number) => {
    if (t < filterEnd) return;
    const fp = padFilter.frequency;
    const up = 2200 + Math.random() * 600;
    const hold = 0.07 + Math.random() * 0.06;
    fp.setValueAtTime(560, t);
    fp.linearRampToValueAtTime(up, t + 0.015);
    fp.setValueAtTime(up, t + hold);
    fp.linearRampToValueAtTime(560, t + hold + 0.04);
    filterEnd = t + hold + 0.06;
  };

  // Echo tail tears into a short metallic comb, then snaps back.
  const delayTear = (t: number) => {
    if (t < delayGlitchEnd) return;
    const len = 0.18 + Math.random() * 0.14;
    const dt = delay.delayTime;
    dt.setValueAtTime(delayBase, t);
    dt.setValueAtTime(0.035 + Math.random() * 0.05, t + 0.005);
    dt.linearRampToValueAtTime(delayBase, t + len + 0.03);
    delayFb.gain.setValueAtTime(0.42, t);
    delayFb.gain.setValueAtTime(0.3, t + 0.005);
    delayFb.gain.setValueAtTime(0.42, t + len + 0.03);
    delayGlitchEnd = t + len + 0.05;
  };

  const step = (n: number, t: number) => {
    const s = n % OVERRIDE_STEPS;
    const bar = Math.floor(s / 8);
    const k = s % 8;
    const settled = n >= 8;

    if (settled) {
      if ((k === 1 || k === 4 || k === 6) && Math.random() < 0.3) {
        gateStutter(t);
        if (Math.random() < 0.6) filterSnap(t);
        if (Math.random() < 0.5) dnbNoise(ctx, bus, t, 0.05 + Math.random() * 0.05, 0.08, "bandpass", 450 + Math.random() * 1950, 2);
      }
      if ((bar === 2 || bar === 5 || bar === 7) && k === 3 && Math.random() < 0.8) delayTear(t);
      if ((k === 2 || k === 7) && Math.random() < 0.3) {
        const cr = 2 + Math.floor(Math.random() * 3);
        for (let r = 0; r < cr; r += 1) {
          dnbNoise(ctx, bus, t + r * (0.03 + Math.random() * 0.05), 0.02 + Math.random() * 0.03, 0.07, "bandpass", 450 + Math.random() * 1950, 3);
        }
      }
    }

    if (k === 0) {
      const sag = settled && (bar === 2 || bar === 5 || (bar === 7 && Math.random() < 0.5)) ? 1 + Math.random() : 0;
      setSub(t, OVERRIDE_SUB[bar]!, sag);
      if (sag > 0) sagPads(t, sag);
    }

    // Sparse cold motif.
    const motifChance = k === 0 ? 0.55 : k === 3 ? 0.3 : k === 5 ? 0.35 : 0;
    if (settled && Math.random() < motifChance) {
      motifNote(t, OVERRIDE_MOTIF[motifIdx % OVERRIDE_MOTIF.length]!, 0.05 + Math.random() * 0.03);
      motifIdx += 1;
    }

    // Distant machinery heartbeat: sparse, sometimes doubled off-grid or missed.
    if (settled && k === 0 && Math.random() < 0.55) {
      thud(t, 0.32);
      if (Math.random() < 0.3) thud(t + 0.16 + Math.random() * 0.12, 0.2);
    }
    if (settled && k === 4 && Math.random() < 0.2) thud(t, 0.22);

    // Corrupted tape freeze: one note locks and trembles, then is cut.
    if (settled && ((k === 6 && bar % 3 === 1) || (k === 2 && bar % 2 === 0) || (k === 2 && bar === 6)) && Math.random() < 0.75) {
      const f = midiToHz(OVERRIDE_MOTIF[Math.floor(Math.random() * OVERRIDE_MOTIF.length)]!);
      const hits = 4 + Math.floor(Math.random() * 3);
      const gap = (0.2 + Math.random() * 0.15) / hits;
      for (let r = 0; r < hits; r += 1) {
        dnbOsc(ctx, bus.out, "sawtooth", t + r * gap, gap * 0.8, f, 0.05, { attack: 0.002, lp: 900 + Math.random() * 400 });
      }
    }

    // Dead-air dropout, then muted static as the drone bleeds back.
    const dropout =
      settled &&
      t >= dropEnd &&
      ((k === 0 && (bar === 3 || bar === 7)) || (k === 5 && bar === 5) || (k === 3 && Math.random() < 0.18)) &&
      Math.random() < 0.85;
    if (dropout) {
      const gapLen = 0.1 + Math.random() * 0.12;
      dropEnd = t + gapLen + 0.3;
      const lg = level.gain;
      lg.setValueAtTime(DNB_LEVEL, t);
      lg.linearRampToValueAtTime(DNB_LEVEL * (0.02 + Math.random() * 0.03), t + 0.015);
      lg.setValueAtTime(DNB_LEVEL * 0.03, t + gapLen);
      filterSnap(t + gapLen);
      lg.linearRampToValueAtTime(DNB_LEVEL, t + gapLen + 0.25);
      dnbNoise(ctx, bus, t + gapLen, 0.15 + Math.random() * 0.15, 0.1, "bandpass", 500 + Math.random() * 1100, 1.5);
    }
    return eighth;
  };

  let n = 0;
  let next = t0 + 0.06;
  let stopped = false;
  return {
    mode: "puzzles",
    index: -1,
    finale: true,
    timer: window.setInterval(() => {
      while (next < ctx.currentTime + DNB_SCHEDULE_AHEAD) {
        next += step(n, next);
        n += 1;
      }
    }, DNB_LOOKAHEAD_MS),
    stop() {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(0, now, 0.05);
      window.setTimeout(() => {
        for (const o of oscs) {
          try {
            o.stop();
          } catch {
            // already stopped
          }
        }
        nodes.forEach((node) => node.disconnect());
      }, SESSION_FADE_MS + 150);
    },
  };
}

function startPhraseSession(g: Graph, theme: number): Session {
  const chain = buildChain(g);
  let step = 0;
  const s: Session = { mode: "office", index: theme, timer: null, stop: () => chain.dispose() };
  const schedule = (delayMs: number) => {
    s.timer = window.setTimeout(() => {
      s.timer = null;
      if (session !== s) return;
      try {
        if (g.ctx.state === "running") {
          if (theme === 1) playCorridorPulsePhrase(g, chain.input, step);
          else playRhodesChord(g, chain.input);
          step += 1;
        } else unlockAudio();
      } catch {
        // Best-effort; keep rescheduling.
      }
      schedule(phraseInterval(theme) * 1000);
    }, delayMs);
  };
  schedule(rand(1500, 3000));
  return s;
}

function clearRotation() {
  if (rotateTimer !== null) {
    window.clearTimeout(rotateTimer);
    rotateTimer = null;
  }
}

function armRotation() {
  clearRotation();
  if (musicMode === "puzzles") return;
  rotateTimer = window.setTimeout(() => {
    rotateTimer = null;
    if (!isActive()) return;
    currentTrack[musicMode] = clampTrack(musicMode, trackFor(musicMode) + 1);
    notifyTracks();
    reconcile(0.24);
  }, AUTO_SWITCH_MS);
}

function stopSession() {
  clearRotation();
  const s = session;
  if (!s) return;
  session = null;
  if (s.timer !== null) {
    window.clearInterval(s.timer);
    window.clearTimeout(s.timer);
    s.timer = null;
  }
  s.stop();
}

function isActive(): boolean {
  const s = getAudioSettings();
  return running && s.musicEnabled && s.musicVolume > 0 && (typeof document === "undefined" || !document.hidden);
}

function rampMaster(seconds: number) {
  if (!graph) return;
  const { master, ctx } = graph;
  const target = isActive() ? MASTER_LEVEL * getAudioSettings().musicVolume : 0;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.setTargetAtTime(target, now, seconds / 3);
}

/** Reconciles the running session with settings: starts, stops or switches the track without overlap. */
function reconcile(fadeIn = 1.2) {
  if (!graph) return;
  if (!isActive()) {
    rampMaster(0.3);
    stopSession();
    return;
  }
  if (!isAudioUnlocked()) {
    unlockAudio();
    return;
  }
  const wantFinale = finale && musicMode === "puzzles";
  const index = trackFor(musicMode);
  if (session && (!!session.finale !== wantFinale || session.mode !== musicMode || (!wantFinale && session.index !== index))) {
    stopSession();
  }
  if (!session) {
    session = wantFinale
      ? startOverrideSession(graph)
      : musicMode === "puzzles"
        ? startDnbSession(graph, index)
        : startPhraseSession(graph, index);
    armRotation();
  }
  rampMaster(fadeIn);
}

function applySpeed() {
  if (!graph) return;
  const f = speedFactor();
  const now = graph.ctx.currentTime;
  graph.wowGain.gain.setTargetAtTime(WOW_BASE_CENTS + (WOW_MAX_CENTS - WOW_BASE_CENTS) * f, now, 0.6);
  graph.humGain.gain.setTargetAtTime(HUM_BASE_GAIN * (1 + 0.3 * f), now, 0.6);
  graph.humFilter.frequency.setTargetAtTime(400 + 300 * f, now, 0.6);
}

function startGlitch(g: Graph) {
  if (glitchNodes) return;
  const { ctx } = g;
  const now = ctx.currentTime;

  const ballast = ctx.createOscillator();
  ballast.type = "sawtooth";
  ballast.frequency.value = Math.random() < 0.5 ? 50 : 60;
  const ballastLP = ctx.createBiquadFilter();
  ballastLP.type = "lowpass";
  ballastLP.frequency.value = 700;
  const ballastGain = ctx.createGain();
  ballastGain.gain.setValueAtTime(0, now);
  ballastGain.gain.linearRampToValueAtTime(0.035, now + 0.15);
  ballast.connect(ballastLP);
  ballastLP.connect(ballastGain);
  ballastGain.connect(g.bus);
  ballast.start();

  const crackle = ctx.createBufferSource();
  crackle.buffer = makeCrackleBuffer(ctx, 2);
  crackle.loop = true;
  const crackleHP = ctx.createBiquadFilter();
  crackleHP.type = "highpass";
  crackleHP.frequency.value = 1500;
  const crackleGain = ctx.createGain();
  crackleGain.gain.value = 0.08;
  crackle.connect(crackleHP);
  crackleHP.connect(crackleGain);
  crackleGain.connect(g.hvacGain);
  crackle.start();

  const depth = rand(600, 1200);
  g.bend.offset.cancelScheduledValues(now);
  g.bend.offset.setValueAtTime(g.bend.offset.value, now);
  g.bend.offset.linearRampToValueAtTime(-depth, now + 1.2);
  const bendTimer = window.setInterval(() => {
    if (!graph) return;
    const t = graph.ctx.currentTime;
    graph.bend.offset.cancelScheduledValues(t);
    graph.bend.offset.setValueAtTime(graph.bend.offset.value, t);
    graph.bend.offset.linearRampToValueAtTime(-depth + rand(-120, 120), t + 0.15);
  }, 180);

  const rate = rand(8, 12);
  let open = false;
  const stutterTimer = window.setInterval(() => {
    if (!graph) return;
    open = !open;
    graph.gate.gain.setTargetAtTime(open ? 1 : 0.08, graph.ctx.currentTime, 0.004);
  }, 500 / rate);

  glitchNodes = { ballast, ballastGain, crackle, crackleGain, stutterTimer, bendTimer };
}

function stopGlitch(g: Graph, immediate = false) {
  const nodes = glitchNodes;
  if (!nodes) return;
  glitchNodes = null;
  window.clearInterval(nodes.stutterTimer);
  window.clearInterval(nodes.bendTimer);
  const release = () => {
    nodes.ballast.stop();
    nodes.crackle.stop();
    nodes.ballast.disconnect();
    nodes.ballastGain.disconnect();
    nodes.crackle.disconnect();
    nodes.crackleGain.disconnect();
  };
  if (immediate) {
    release();
    return;
  }
  const now = g.ctx.currentTime;
  g.gate.gain.cancelScheduledValues(now);
  g.gate.gain.setTargetAtTime(1, now, 0.08);
  g.bend.offset.cancelScheduledValues(now);
  g.bend.offset.setValueAtTime(g.bend.offset.value, now);
  g.bend.offset.linearRampToValueAtTime(0, now + 0.4);
  nodes.ballastGain.gain.cancelScheduledValues(now);
  nodes.ballastGain.gain.setTargetAtTime(0, now, 0.08);
  nodes.crackleGain.gain.cancelScheduledValues(now);
  nodes.crackleGain.gain.setTargetAtTime(0, now, 0.08);
  window.setTimeout(release, 500);
}

function applyGlitch() {
  if (!graph) return;
  if (glitch && running) startGlitch(graph);
  else stopGlitch(graph);
}

export function setFinaleMusic(active: boolean): void {
  if (finale === active) return;
  finale = active;
  reconcile(0.24);
}

export function setMusicMode(mode: MusicMode): void {
  if (musicMode === mode) return;
  musicMode = mode;
  if (mode === "puzzles") {
    const s = getAudioSettings();
    const next = s.lastDnbTheme === null ? clampTrack("puzzles", s.dnbTheme) : (s.lastDnbTheme + 1) % PUZZLE_TRACKS.length;
    currentTrack.puzzles = next;
    updateAudioSettings({ lastDnbTheme: next });
  }
  notifyTracks();
  reconcile(0.24);
}

export function getMusicMode(): MusicMode {
  return musicMode;
}

/** Index of the track currently selected (and playing, when audible) for the mode. */
export function getCurrentTrack(mode: MusicMode): number {
  return trackFor(mode);
}

export function subscribeMusicTracks(listener: () => void): () => void {
  trackListeners.add(listener);
  return () => {
    trackListeners.delete(listener);
  };
}

/** Manual pick: saved for the mode; if that mode is playing it switches immediately and the auto-switch timer restarts. */
export function setMusicTrack(mode: MusicMode, index: number): void {
  const next = clampTrack(mode, index);
  currentTrack[mode] = next;
  updateAudioSettings(mode === "office" ? { officeTheme: next } : { dnbTheme: next, lastDnbTheme: next });
  if (mode === musicMode && session && isActive()) armRotation();
  notifyTracks();
}

export function setAmbientSpeed(next: number): void {
  speed = Number.isFinite(next) ? Math.max(1, next) : 1;
  applySpeed();
}

export function setAmbientGlitch(active: boolean): void {
  if (glitch === active) return;
  glitch = active;
  applyGlitch();
}

/** Starts the ambient music; it begins playing once audio is unlocked. Returns a cleanup that tears everything down. */
export function startOfficeAmbient(): () => void {
  if (typeof window === "undefined" || running) return () => {};
  try {
    graph = buildGraph();
  } catch {
    graph = null;
  }
  if (!graph) return () => {};
  const g = graph;
  running = true;

  const offSettings = subscribeAudioSettings(() => reconcile(0.24));
  const offUnlock = onAudioUnlock(() => reconcile());
  const offHidden = onAudioHidden(() => {
    const now = g.ctx.currentTime;
    g.master.gain.cancelScheduledValues(now);
    g.master.gain.setValueAtTime(0, now);
    stopSession();
  });
  const onVisibility = () => {
    if (!document.hidden) unlockAudio();
    reconcile();
  };
  document.addEventListener("visibilitychange", onVisibility);

  applySpeed();
  applyGlitch();
  reconcile();

  return () => {
    if (graph !== g) return;
    running = false;
    offSettings();
    offUnlock();
    offHidden();
    document.removeEventListener("visibilitychange", onVisibility);
    stopSession();
    stopGlitch(g, true);
    graph = null;
    g.master.gain.cancelScheduledValues(g.ctx.currentTime);
    g.master.gain.value = 0;
    g.statics.forEach((n) => {
      try {
        n.stop();
      } catch {
        // Already stopped.
      }
      n.disconnect();
    });
    g.nodes.forEach((n) => n.disconnect());
  };
}
