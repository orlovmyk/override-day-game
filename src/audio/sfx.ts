export interface AudioSettings {
  musicEnabled: boolean;
  musicVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
  hapticsEnabled: boolean;
  officeTheme: number;
  dnbTheme: number;
  lastDnbTheme: number | null;
}

export type SfxKind =
  | "step"
  | "toggle"
  | "keypad"
  | "keypadBack"
  | "stampApprove"
  | "stampReject"
  | "mistake"
  | "unlock"
  | "fanfare"
  | "flicker"
  | "breakerTrip"
  | "alarm"
  | "objectClick"
  | "medkitOpen"
  | "medkitClose"
  | "extinguisherHiss"
  | "scratch"
  | "stamp"
  | "notePaper"
  | "coolerBubble"
  | "fuseTick"
  | "buyCash"
  | "intercomVoice";

const MIN_INTERVAL_MS: Partial<Record<SfxKind, number>> = {
  step: 75,
  keypad: 35,
  keypadBack: 35,
  toggle: 40,
  objectClick: 40,
  coolerBubble: 120,
  fuseTick: 220,
  buyCash: 80,
  intercomVoice: 150,
};
const lastPlayedAt: Partial<Record<SfxKind, number>> = {};

export const SETTINGS_KEY = "exitform_roguelike_settings_v1";
export const OFFICE_THEME_COUNT = 2;
export const DNB_THEME_COUNT = 5;

const DEFAULTS: AudioSettings = {
  musicEnabled: true,
  musicVolume: 0.5,
  sfxEnabled: true,
  sfxVolume: 0.5,
  hapticsEnabled: true,
  officeTheme: 0,
  dnbTheme: 0,
  lastDnbTheme: null,
};

let settings: AudioSettings | null = null;
const listeners = new Set<(next: AudioSettings) => void>();

const level = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

const index = (value: unknown, count: number): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < count ? value : null;

// `musicTheme` is the legacy single-track key: 0/1 were the office tracks, 2 was the DnB track (now index 2 of the DnB list).
function normalize(parsed: Partial<Record<keyof AudioSettings | "musicTheme", unknown>>): AudioSettings {
  const legacy = parsed.musicTheme;
  return {
    musicEnabled: flag(parsed.musicEnabled, DEFAULTS.musicEnabled),
    musicVolume: level(parsed.musicVolume, DEFAULTS.musicVolume),
    sfxEnabled: flag(parsed.sfxEnabled, DEFAULTS.sfxEnabled),
    sfxVolume: level(parsed.sfxVolume, DEFAULTS.sfxVolume),
    hapticsEnabled: flag(parsed.hapticsEnabled, DEFAULTS.hapticsEnabled),
    officeTheme: index(parsed.officeTheme, OFFICE_THEME_COUNT) ?? index(legacy, OFFICE_THEME_COUNT) ?? DEFAULTS.officeTheme,
    dnbTheme: index(parsed.dnbTheme, DNB_THEME_COUNT) ?? (legacy === 2 ? 2 : DEFAULTS.dnbTheme),
    lastDnbTheme: index(parsed.lastDnbTheme, DNB_THEME_COUNT),
  };
}

function load(): AudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULTS };
    return normalize(JSON.parse(raw) as Record<string, unknown>);
  } catch {
    return { ...DEFAULTS };
  }
}

export function getAudioSettings(): AudioSettings {
  if (!settings) settings = load();
  return settings;
}

export function updateAudioSettings(patch: Partial<AudioSettings>): AudioSettings {
  const next = normalize({ ...getAudioSettings(), ...patch });
  settings = next;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Storage may be blocked; the settings still apply for this session.
  }
  listeners.forEach((listener) => listener(next));
  return next;
}

export function subscribeAudioSettings(listener: (next: AudioSettings) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let ctx: AudioContext | null = null;
const unlockListeners = new Set<() => void>();

function getContext(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const created = new Ctor();
    created.onstatechange = () => {
      if (created.state === "running") unlockListeners.forEach((listener) => listener());
    };
    ctx = created;
    return ctx;
  } catch {
    return null;
  }
}

export function getSharedAudioContext(): AudioContext | null {
  return getContext();
}

export const getAudioContext = getSharedAudioContext;

export const isAudioUnlocked = () => ctx?.state === "running";

/** Fires whenever the shared context enters the running state (first unlock or resume after suspend). */
export function onAudioUnlock(listener: () => void): () => void {
  unlockListeners.add(listener);
  return () => {
    unlockListeners.delete(listener);
  };
}

interface ToneOpts {
  type: OscillatorType;
  freqs: number[];
  start: number;
  dur: number;
  gain: number;
  filter?: number;
}

function tone(audio: AudioContext, out: AudioNode, opts: ToneOpts) {
  const t0 = audio.currentTime + opts.start;
  const t1 = t0 + opts.dur;
  const osc = audio.createOscillator();
  const env = audio.createGain();
  osc.type = opts.type;
  const last = opts.freqs.length - 1;
  opts.freqs.forEach((freq, index) => {
    const at = last === 0 ? t0 : t0 + (opts.dur * index) / last;
    if (index === 0) osc.frequency.setValueAtTime(freq, at);
    else osc.frequency.exponentialRampToValueAtTime(freq, at);
  });
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(opts.gain, t0 + Math.min(0.008, opts.dur / 3));
  env.gain.exponentialRampToValueAtTime(0.0001, t1);
  let node: AudioNode = osc;
  if (opts.filter) {
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = opts.filter;
    osc.connect(filter);
    node = filter;
  }
  node.connect(env);
  env.connect(out);
  osc.start(t0);
  osc.stop(t1 + 0.02);
}

function noise(
  audio: AudioContext,
  out: AudioNode,
  start: number,
  dur: number,
  gain: number,
  filter?: { type: BiquadFilterType; freq: number; q?: number },
) {
  const t0 = audio.currentTime + start;
  const length = Math.max(1, Math.floor(audio.sampleRate * dur));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = audio.createBufferSource();
  const env = audio.createGain();
  src.buffer = buffer;
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (filter) {
    const biquad = audio.createBiquadFilter();
    biquad.type = filter.type;
    biquad.frequency.value = filter.freq;
    if (filter.q) biquad.Q.value = filter.q;
    src.connect(biquad);
    biquad.connect(env);
  } else {
    src.connect(env);
  }
  env.connect(out);
  src.start(t0);
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function noiseSource(audio: AudioContext, dur: number): AudioBufferSourceNode {
  const length = Math.max(1, Math.floor(audio.sampleRate * dur));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = audio.createBufferSource();
  src.buffer = buffer;
  return src;
}

// Garbled, unintelligible muffled speech over a crackly carrier, ~0.6 s.
function intercomVoice(audio: AudioContext, out: AudioNode) {
  const t0 = audio.currentTime + 0.01;
  const syllables = 2 + Math.floor(Math.random() * 3);
  const total = rand(0.55, 0.72);
  const speechDur = total - 0.1;
  const slot = speechDur / syllables;
  const sylDur = slot * 0.87;
  const end = t0 + total;
  const nodes: AudioNode[] = [];
  const sources: AudioScheduledSourceNode[] = [];
  const make = <T extends AudioNode>(node: T): T => {
    nodes.push(node);
    return node;
  };

  const radioHp = make(audio.createBiquadFilter());
  radioHp.type = "highpass";
  radioHp.frequency.value = 320;
  const radioLp = make(audio.createBiquadFilter());
  radioLp.type = "lowpass";
  radioLp.frequency.value = 2600;
  const bus = make(audio.createGain());
  bus.gain.value = 1;
  radioHp.connect(radioLp);
  radioLp.connect(bus);
  bus.connect(out);

  const bed = noiseSource(audio, total);
  const bedBand = make(audio.createBiquadFilter());
  bedBand.type = "bandpass";
  bedBand.frequency.value = rand(1400, 2000);
  bedBand.Q.value = 0.8;
  const bedGain = make(audio.createGain());
  const bedLevel = rand(0.03, 0.05);
  bedGain.gain.setValueAtTime(bedLevel, t0);
  bedGain.gain.setValueAtTime(bedLevel, end - 0.15);
  bedGain.gain.exponentialRampToValueAtTime(0.0001, end);
  bed.connect(bedBand);
  bedBand.connect(bedGain);
  bedGain.connect(radioHp);
  sources.push(bed);
  bed.start(t0);

  const squelch = (at: number) => {
    const click = noiseSource(audio, 0.02);
    const hp = make(audio.createBiquadFilter());
    hp.type = "highpass";
    hp.frequency.value = 2200;
    const g = make(audio.createGain());
    g.gain.setValueAtTime(0.07, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.018);
    click.connect(hp);
    hp.connect(g);
    g.connect(bus);
    sources.push(click);
    click.start(at);
  };
  squelch(t0);
  squelch(end - 0.03);

  const voice = audio.createOscillator();
  voice.type = Math.random() < 0.5 ? "sawtooth" : "triangle";
  const voiceGain = make(audio.createGain());
  voiceGain.gain.setValueAtTime(0.0001, t0);
  const hiss = noiseSource(audio, speechDur + 0.05);
  const hissHp = make(audio.createBiquadFilter());
  hissHp.type = "highpass";
  hissHp.frequency.value = 1800;
  const hissGain = make(audio.createGain());
  hissGain.gain.value = 0.06;
  hiss.connect(hissHp);
  hissHp.connect(hissGain);
  hissGain.connect(voiceGain);
  voice.connect(voiceGain);
  sources.push(voice, hiss);

  const f1 = make(audio.createBiquadFilter());
  const f2 = make(audio.createBiquadFilter());
  f1.type = "bandpass";
  f2.type = "bandpass";
  f1.Q.value = rand(4, 6);
  f2.Q.value = rand(4, 6);
  const f1Gain = make(audio.createGain());
  const f2Gain = make(audio.createGain());
  f1Gain.gain.value = 1;
  f2Gain.gain.value = 0.7;
  voiceGain.connect(f1);
  voiceGain.connect(f2);
  f1.connect(f1Gain);
  f2.connect(f2Gain);
  f1Gain.connect(radioHp);
  f2Gain.connect(radioHp);

  const base = rand(105, 165);
  const peak = rand(0.2, 0.28);
  voice.frequency.setValueAtTime(base, t0);
  f1.frequency.setValueAtTime(rand(380, 780), t0);
  f2.frequency.setValueAtTime(rand(1050, 2250), t0);
  for (let i = 0; i < syllables; i += 1) {
    const s = t0 + 0.02 + i * slot;
    const pitch = base * rand(0.88, 1.18);
    voice.frequency.setValueAtTime(pitch, s);
    voice.frequency.linearRampToValueAtTime(pitch * rand(0.9, 1.1), s + sylDur);
    const mid = s + sylDur / 2;
    const steps = Math.max(1, Math.round(sylDur / 0.115));
    for (let k = 0; k < steps; k += 1) {
      const at = s + (sylDur * k) / steps;
      f1.frequency.setValueAtTime(rand(380, 780), at);
      f2.frequency.setValueAtTime(rand(1050, 2250), at);
    }
    voiceGain.gain.setValueAtTime(0.0001, s);
    voiceGain.gain.exponentialRampToValueAtTime(peak, s + 0.018);
    voiceGain.gain.exponentialRampToValueAtTime(peak * 0.6, mid);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, s + sylDur);
  }
  voice.start(t0);
  hiss.start(t0);

  const stopAt = end + 0.02;
  sources.forEach((src) => src.stop(stopAt));
  voice.onended = () => {
    nodes.forEach((node) => node.disconnect());
    [voice, hiss, ...sources].forEach((src) => src.disconnect());
  };
}

function render(audio: AudioContext, out: AudioNode, kind: SfxKind) {
  switch (kind) {
    case "intercomVoice":
      intercomVoice(audio, out);
      break;
    case "step":
      tone(audio, out, { type: "triangle", freqs: [190, 120], start: 0, dur: 0.022, gain: 0.28, filter: 750 });
      break;
    case "toggle":
      noise(audio, out, 0, 0.012, 0.25, { type: "highpass", freq: 1800 });
      tone(audio, out, { type: "square", freqs: [920, 520], start: 0.012, dur: 0.024, gain: 0.2, filter: 2600 });
      break;
    case "objectClick":
      noise(audio, out, 0, 0.014, 0.3, { type: "bandpass", freq: 3200, q: 0.9 });
      tone(audio, out, { type: "triangle", freqs: [1500, 900], start: 0.004, dur: 0.03, gain: 0.1 });
      break;
    case "medkitOpen":
      noise(audio, out, 0, 0.012, 0.32, { type: "bandpass", freq: 3000, q: 1.2 });
      tone(audio, out, { type: "triangle", freqs: [1800, 1200], start: 0.004, dur: 0.04, gain: 0.14 });
      noise(audio, out, 0.06, 0.01, 0.18, { type: "bandpass", freq: 2600, q: 1 });
      break;
    case "medkitClose":
      tone(audio, out, { type: "triangle", freqs: [220, 120], start: 0, dur: 0.05, gain: 0.3, filter: 600 });
      noise(audio, out, 0, 0.012, 0.14, { type: "bandpass", freq: 2000, q: 0.8 });
      break;
    case "extinguisherHiss":
      noise(audio, out, 0, 0.008, 0.25, { type: "bandpass", freq: 3000, q: 1 });
      noise(audio, out, 0.01, 0.42, 0.3, { type: "bandpass", freq: 3800, q: 0.7 });
      noise(audio, out, 0.01, 0.42, 0.12, { type: "highpass", freq: 1500 });
      break;
    case "keypad":
      tone(audio, out, { type: "sine", freqs: [740], start: 0, dur: 0.032, gain: 0.22 });
      tone(audio, out, { type: "triangle", freqs: [1180], start: 0, dur: 0.032, gain: 0.08 });
      break;
    case "keypadBack":
      tone(audio, out, { type: "triangle", freqs: [440, 340], start: 0, dur: 0.03, gain: 0.18 });
      break;
    case "stampApprove":
      tone(audio, out, { type: "triangle", freqs: [130, 65], start: 0, dur: 0.055, gain: 0.45, filter: 420 });
      tone(audio, out, { type: "triangle", freqs: [660, 880], start: 0.03, dur: 0.045, gain: 0.18 });
      break;
    case "stampReject":
      tone(audio, out, { type: "triangle", freqs: [120, 55], start: 0, dur: 0.055, gain: 0.45, filter: 420 });
      tone(audio, out, { type: "sawtooth", freqs: [240, 175], start: 0.03, dur: 0.06, gain: 0.18, filter: 700 });
      break;
    case "mistake":
      tone(audio, out, { type: "square", freqs: [260], start: 0, dur: 0.065, gain: 0.22, filter: 1100 });
      tone(audio, out, { type: "square", freqs: [185], start: 0.07, dur: 0.095, gain: 0.22, filter: 1100 });
      break;
    case "unlock":
      noise(audio, out, 0, 0.018, 0.2, { type: "highpass", freq: 1500 });
      tone(audio, out, { type: "triangle", freqs: [587], start: 0.025, dur: 0.055, gain: 0.3 });
      tone(audio, out, { type: "triangle", freqs: [880], start: 0.085, dur: 0.09, gain: 0.3 });
      break;
    case "flicker":
      [0, 0.12, 0.24, 0.42, 0.56].forEach((start, i) => {
        noise(audio, out, start, 0.03, i % 2 ? 0.06 : 0.1, { type: "bandpass", freq: 2400, q: 1.2 });
      });
      tone(audio, out, { type: "sawtooth", freqs: [100], start: 0, dur: 0.6, gain: 0.05, filter: 380 });
      break;
    case "breakerTrip":
      tone(audio, out, { type: "triangle", freqs: [90, 45], start: 0, dur: 0.09, gain: 0.5, filter: 300 });
      noise(audio, out, 0, 0.04, 0.22, { type: "bandpass", freq: 2800, q: 1 });
      tone(audio, out, { type: "sawtooth", freqs: [120, 40], start: 0.03, dur: 0.27, gain: 0.08, filter: 320 });
      break;
    case "alarm":
      tone(audio, out, { type: "square", freqs: [880], start: 0, dur: 0.12, gain: 0.12, filter: 2400 });
      tone(audio, out, { type: "square", freqs: [660], start: 0.14, dur: 0.16, gain: 0.12, filter: 2400 });
      break;
    case "scratch":
      noise(audio, out, 0, 0.12, 0.3, { type: "bandpass", freq: 2600, q: 1.4 });
      tone(audio, out, { type: "sawtooth", freqs: [900, 180, 700, 120], start: 0.02, dur: 0.3, gain: 0.14, filter: 2200 });
      noise(audio, out, 0.18, 0.2, 0.22, { type: "highpass", freq: 3500 });
      break;
    case "stamp":
      tone(audio, out, { type: "triangle", freqs: [110, 60], start: 0, dur: 0.06, gain: 0.22, filter: 320 });
      noise(audio, out, 0, 0.03, 0.06, { type: "lowpass", freq: 600 });
      break;
    case "notePaper":
      noise(audio, out, 0, 0.07, 0.1, { type: "bandpass", freq: 3800, q: 0.7 });
      noise(audio, out, 0.06, 0.05, 0.07, { type: "highpass", freq: 5000 });
      tone(audio, out, { type: "triangle", freqs: [260, 200], start: 0.09, dur: 0.03, gain: 0.05, filter: 700 });
      break;
    case "coolerBubble":
      tone(audio, out, { type: "sine", freqs: [280, 560], start: 0, dur: 0.042, gain: 0.2 });
      tone(audio, out, { type: "sine", freqs: [360, 740], start: 0.075, dur: 0.048, gain: 0.2 });
      tone(audio, out, { type: "sine", freqs: [420, 820], start: 0.16, dur: 0.055, gain: 0.2 });
      break;
    case "fuseTick":
      noise(audio, out, 0, 0.012, 0.1, { type: "highpass", freq: 2600 });
      tone(audio, out, { type: "triangle", freqs: [920, 580], start: 0, dur: 0.018, gain: 0.08 });
      break;
    case "buyCash":
      noise(audio, out, 0, 0.015, 0.12, { type: "highpass", freq: 2000 });
      tone(audio, out, { type: "triangle", freqs: [880], start: 0, dur: 0.015, gain: 0.2 });
      tone(audio, out, { type: "sine", freqs: [1320], start: 0.02, dur: 0.075, gain: 0.2 });
      break;
    case "fanfare":
      [523, 659, 784, 1047].forEach((freq, i, all) => {
        const dur = i === all.length - 1 ? 0.18 : 0.08;
        tone(audio, out, { type: "triangle", freqs: [freq], start: i * 0.075, dur, gain: 0.3 });
        tone(audio, out, { type: "square", freqs: [freq], start: i * 0.075, dur, gain: 0.07, filter: 2200 });
      });
      break;
  }
}

function needsResume(a: AudioContext): boolean {
  return (a.state as string) !== "running" && a.state !== "closed";
}

const SILENT_WAV =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

let silentFallbackDone = false;
let warmedUp = false;

function configureIosAudioSession(): void {
  try {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) {
      try {
        session.type = "playback";
      } catch {
        // Best-effort.
      }
      return;
    }
    if (silentFallbackDone) return;
    silentFallbackDone = true;
    const el = new Audio(SILENT_WAV);
    el.setAttribute("playsinline", "");
    el.play().catch(() => {});
  } catch {
    // Best-effort.
  }
}

export function unlockAudio(): void {
  if (isPageHidden()) return;
  try {
    configureIosAudioSession();
    const audio = getContext();
    if (!audio) return;
    if (needsResume(audio)) audio.resume().catch(() => {});
    if (!warmedUp) {
      warmedUp = true;
      try {
        const src = audio.createBufferSource();
        src.buffer = audio.createBuffer(1, 1, audio.sampleRate);
        src.connect(audio.destination);
        src.start(0);
      } catch {
        // Best-effort.
      }
    }
  } catch {
    // Best-effort.
  }
}

const hiddenListeners = new Set<() => void>();

export function onAudioHidden(listener: () => void): () => void {
  hiddenListeners.add(listener);
  return () => {
    hiddenListeners.delete(listener);
  };
}

export function isPageHidden(): boolean {
  return typeof document !== "undefined" && document.hidden;
}

/** Creates/resumes the shared context on user gestures and suspends it while the page is hidden; returns a cleanup. */
export function installAudioUnlock(): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    if (ctx && ctx.state === "running") return;
    unlockAudio();
  };
  const opts = { capture: true, passive: true } as const;
  const gestures = ["pointerdown", "touchend", "click", "keydown"];
  for (const type of gestures) window.addEventListener(type, handler, opts);
  const tryResume = () => {
    try {
      if (ctx && needsResume(ctx)) ctx.resume().catch(() => {});
    } catch {
      // Best-effort.
    }
  };
  const suspend = () => {
    try {
      ctx?.suspend().catch(() => {});
    } catch {
      // Best-effort.
    }
  };
  const onVisibility = () => {
    if (document.hidden) {
      suspend();
      hiddenListeners.forEach((listener) => listener());
    } else tryResume();
  };
  const onPageHide = () => {
    suspend();
    hiddenListeners.forEach((listener) => listener());
  };
  const onPageShow = () => {
    if (!document.hidden) tryResume();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  return () => {
    for (const type of gestures) window.removeEventListener(type, handler, opts);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
  };
}

export const canVibrate = () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

export function vibrate(pattern: number | number[]) {
  if (getAudioSettings().hapticsEnabled && canVibrate()) navigator.vibrate(pattern);
}

export function playSfx(kind: SfxKind): void {
  if (isPageHidden()) return;
  const current = getAudioSettings();
  if (!current.sfxEnabled || current.sfxVolume <= 0) return;
  const minGap = MIN_INTERVAL_MS[kind];
  if (minGap) {
    const now = performance.now();
    if (now - (lastPlayedAt[kind] ?? -Infinity) < minGap) return;
    lastPlayedAt[kind] = now;
  }
  try {
    const audio = getContext();
    if (!audio) return;
    if (needsResume(audio)) audio.resume().catch(() => {});
    const master = audio.createGain();
    master.gain.value = current.sfxVolume;
    master.connect(audio.destination);
    render(audio, master, kind);
    window.setTimeout(() => master.disconnect(), 1500);
  } catch {
    // Audio is best-effort; never break gameplay.
  }
}

export function playFeedback(kind: SfxKind) {
  playSfx(kind);
  if (kind === "mistake" || kind === "stampReject") vibrate([60, 40, 60]);
  else if (kind === "stampApprove" || kind === "fanfare" || kind === "unlock") vibrate(30);
  else vibrate(10);
}
