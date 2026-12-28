import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ClockState } from "../game/clock";
import type { BrowserKey } from "../game/browserInfo";
import { activeOvertimeStage, calcBaseSolve, calcFuseSeconds, calcMultiplier, dayTarget, floor5, fuseSeconds, has, maxErrorsForRun, overtimeCap, overtimeFuseMult, overtimeMult, shiftBank, SOLVE_ONE_USE_PERKS, TOOLS } from "../game/perks";
import { MAX_JUMPERS_PER_PUZZLE, type PerkId, type PuzzleKind, type PuzzlePool, type RunState } from "../game/types";
import { useShake } from "../game/useShake";
import { KINDS, NEW_KINDS, activeDigits, makeSpec, newSeed, planKinds, planKindsForPool, type Spec, type YesNoLive } from "../puzzles/generate";
import { Shell } from "../puzzles/PuzzleKit";
import { MemoryTiles, OrderSeq, ParityPick, SumTarget, TimerCode, YesNo } from "../puzzles/Puzzles";
import { AuditGrid, CircuitSwap, OscStop, SwipeForms, ValveHold, WireFlow } from "../puzzles/NewPuzzles";
import { SevenSeg } from "./SevenSeg";
import { SkipTokens } from "./SkipTokens";
import { ClockHeader, type ClockIntro } from "./ClockHeader";
import { MultBadge } from "./MultBadge";
import { PlanPips } from "./PlanPips";
import { InlineSettingsButton } from "./SettingsModal";
import type { Mods } from "../game/mods";
import { decorBaseBonus, decorFuseBonusSec, decorMistakeBonus, decorMultBonus, type DecorId } from "../game/decor";
import { playFeedback } from "../audio/sfx";
import { OverrideShutter } from "./OverrideShutter";
import { getLang, tr } from "../game/i18n";

const NO_DECOR: DecorId[] = [];

const isAllOverridden = (overridden: PuzzleKind[], levels: Partial<Record<PuzzleKind, number>>) =>
  NEW_KINDS.every((k) => (levels[k] ?? 0) >= MAX_JUMPERS_PER_PUZZLE || overridden.includes(k));

interface Props {
  run: RunState;
  decor?: DecorId[];
  clock: ClockState;
  clockIntro?: ClockIntro | null;
  mods: Mods;
  onPenalty: (sec: number) => void;
  /** Pays the puzzle. */
  onSolve: (gain: number, mult: number) => void;
  onSkip: () => void;
  onMistake: (opts?: { keepClean?: boolean }) => void;
  /** Bumped by the app when the shift clock hits zero. */
  timeUp?: number;
  onDeath: (reason: string) => void;
  onConsumePerk?: (id: PerkId) => void;
  onExit: () => void;
  avoidKind?: PuzzleKind | null;
  onKind?: (k: PuzzleKind) => void;
  forcedLaunch?: { kind: PuzzleKind; seq: number; browser?: BrowserKey } | null;
  puzzlePool?: PuzzlePool;
  /** Reports whether the welcome banner is up (the parent pauses the shift clock meanwhile). */
  onGreetingChange?: (active: boolean) => void;
  /** Auto-override in progress: the run clock is paused. */
  onOverrideChange?: (active: boolean) => void;
  /** «Три тройки» freeze in progress: the run clock is paused. */
  onHeadStartChange?: (active: boolean) => void;
  /** All puzzles overridden: entering the finale code ends Act 1. */
  onAct1Complete?: () => void;
  overriddenKinds: PuzzleKind[];
  jumperLevels: Partial<Record<PuzzleKind, number>>;
}

interface Sim {
  fuse: number;
  /** Remaining seconds of active fuse time the fuse stays paused (pair/ladder). */
  fuseFreeze: number;
  fusePauseSeen: number;
  /** Remaining seconds of active play the run clock stays frozen («Три тройки»). */
  headStart: number;
  index: number;
  kinds: PuzzleKind[];
  /** Pool the current plan was built from. */
  pool: PuzzlePool;
  lastKind: PuzzleKind | null;
  spec: Spec | null;
  typoUsed: boolean;
  tweezersUsed: boolean;
  /** A real (non-forgiven) mistake was counted on the current puzzle. */
  puzzleMistake: boolean;
  plate: [boolean, boolean];
  notice: string;
  noticeUntil: number;
  toastUntil: number;
  brakUntil: number;
  overrideUntil: number;
  overrideDoneIndex: number;
  finaleOverride: boolean;
  // jackpot exit reached via auto-override keeps the clock paused
  overrideEnded: boolean;
  errUntil: number;
  lastPay: string;
  solvedUntil: number;
  errReason: string;
  errReasonUntil: number;
  firedStamp: boolean;
  fatal: boolean;
  ended: boolean;
  closedStamp: boolean;
  /** Mods the current puzzle was built with; debug changes apply from the next puzzle. */
  modsKey: string;
  /** Bumped when the spec is regenerated in place (jumper install) so the shell remounts. */
  specSeq: number;
  activeMods: Mods;
  /** Briefing greeting: fuse and puzzle input are frozen until it ends or is tapped away. */
  greeting: boolean;
  greetUntil: number;
  modsStartAt: number;
  /** Index of the puzzle that must be the shift's single guaranteed yes-no. */
  ynSlot: number;
  ynSeen: boolean;
}

/** Exactly one yes-no inside the base plan; overtime (index >= base) is left alone. */
function ensureYesNo(sim: Sim, base: number, plateOn: boolean, prev?: PuzzleKind | null) {
  const slot = sim.index % sim.kinds.length;
  const cur = sim.kinds[slot];
  const mustForce = !sim.ynSeen && prev !== "yes-no" && (sim.index === sim.ynSlot || sim.index === base - 1);
  if (mustForce) {
    if (cur !== "yes-no") {
      const j = sim.kinds.indexOf("yes-no");
      if (j >= 0) [sim.kinds[slot], sim.kinds[j]] = [sim.kinds[j], sim.kinds[slot]];
      else sim.kinds[slot] = "yes-no";
    }
  } else if (sim.index < base && cur === "yes-no") {
    const next = slot < sim.kinds.length - 1 ? sim.kinds[slot + 1] : undefined;
    const ok = (k: PuzzleKind) => k !== "yes-no" && k !== prev && !(plateOn && k === "timer-code");
    const spares = KINDS.filter(ok);
    const pick = spares.find((k) => !sim.kinds.includes(k) && k !== next) ?? spares.find((k) => k !== next) ?? spares[0];
    if (pick) sim.kinds[slot] = pick;
  }
  if (sim.kinds[slot] === "yes-no") sim.ynSeen = true;
}

const MEMORY_GLITCH_WORDS_RU = ["ПАМЯТЬ", "ЗАБУДЬ", "ВЫХОД", "КТО ТЫ", "ПОВТОР"] as const;
const MEMORY_GLITCH_WORDS_EN = ["MEMORY", "FORGET", "EXIT", "WHO ARE YOU", "REPEAT"] as const;
const memoryGlitchWords = (): readonly string[] => (getLang() === "ru" ? MEMORY_GLITCH_WORDS_RU : MEMORY_GLITCH_WORDS_EN);
const BABEL_GLITCH_WORDS = ["記憶", "出口", "망각", "العودة", "ซ้ำ", "ΔΕΛΤΙΟ"] as const;
const GREET_MS = 2400;
const ERR_LOCK_MS = 1000;
const SOLVED_MS = 1100;
const blinkDurSec = (stage: number) => Math.max(0.28, 1.1 / Math.pow(1.45, Math.max(0, stage - 1)));

function modsList(mods: Mods): string[] {
  const items: string[] = [];
  if (mods.rotate === "right") items.push(tr("ПОВОРОТ НА 90°", "ROTATED 90°"));
  else if (mods.rotate === "flip") items.push(tr("ПЕРЕВОРОТ НА 180°", "FLIPPED 180°"));
  else if (mods.rotate === "left") items.push(tr("ПОВОРОТ НА 90° ВЛЕВО", "ROTATED 90° LEFT"));
  else if (mods.rotate === "random") items.push(tr("ПОВОРОТ СЛУЧАЙНЫЙ", "RANDOM ROTATION"));
  if (mods.glyph === "roman") items.push(tr("РИМСКИЕ ЦИФРЫ", "ROMAN NUMERALS"));
  else if (mods.glyph === "binary") items.push(tr("ДВОИЧНЫЕ ЦИФРЫ", "BINARY DIGITS"));
  else if (mods.glyph === "words") items.push(tr("ЦИФРЫ СЛОВАМИ", "DIGITS AS WORDS"));
  if (mods.swap) items.push(tr("ПОДМЕНА ПРАВИЛ", "RULE SWAP"));
  if (mods.mirror) items.push(tr("ЗЕРКАЛЬНО", "MIRRORED"));
  if (mods.flicker) items.push(tr("СВЕТ МОРГАЕТ", "FLICKERING LIGHT"));
  if (mods.glitch) items.push(tr("ПОМЕХИ", "INTERFERENCE"));
  if (mods.invert) items.push(tr("ИНВЕРСИЯ", "INVERSION"));
  if (mods.memory) items.push(tr("ПАМЯТЬ", "MEMORY"));
  if (mods.vanish) items.push(tr("ПРОПАДАНИЕ", "VANISHING"));
  if (mods.babel) items.push(tr("ПЕРЕВОД", "TRANSLATION"));
  if (mods.shuffle) items.push(tr("ПЕРЕМЕШАННЫЙ КЕЙПАД", "SHUFFLED KEYPAD"));
  if (mods.drum) items.push(tr("БАРАБАН", "DRUM"));
  if (mods.hide) items.push(tr("СПРЯТАННЫЕ ЦИФРЫ", "HIDDEN DIGITS"));
  return items.length ? items : [tr("БЕЗ УСЛОЖНЕНИЙ", "NO COMPLICATIONS")];
}

// While the blind clock plate is attached the clock is unreadable, so "timer-code" is swapped for a kind outside the plan.
function planWithoutTimerCode(plateOn: boolean, avoid?: PuzzleKind): PuzzleKind[] {
  let kinds = planKinds(avoid);
  if (plateOn) {
    const spare = KINDS.filter((k) => k !== "timer-code" && !kinds.includes(k));
    kinds = kinds.map((k) => (k === "timer-code" ? spare.shift() ?? "memory-tiles" : k));
  }
  if (avoid && kinds[0] === avoid) {
    const j = kinds.findIndex((k) => k !== avoid);
    if (j > 0) [kinds[0], kinds[j]] = [kinds[j], kinds[0]];
  }
  return kinds;
}

const planFor = (pool: PuzzlePool, plateOn: boolean, avoid?: PuzzleKind): PuzzleKind[] =>
  pool === "new" ? planKindsForPool("new", avoid) : planWithoutTimerCode(plateOn, avoid);

const yesNoLiveOf = (r: RunState): Omit<YesNoLive, "t" | "blindCovered"> => ({
  day: r.day,
  mistakes: r.mistakes,
  credits: r.credits,
  overclock: has(r.perks, "overclock") ? 2 : 1,
  hasScrewdriver: r.tools.includes("screwdriver"),
  planMet: r.daySolved >= dayTarget(r.day),
});

function startSim(run: RunState, clockSec: number, mods: Mods, avoid?: PuzzleKind | null, pool: PuzzlePool = "new", pauseSeq = 0, jumperLevels: Partial<Record<PuzzleKind, number>> = {}): Sim {
  const kinds = planFor(pool, has(run.perks, "blind"), avoid ?? undefined);
  const base = dayTarget(run.day);
  let ynSlot = Math.floor(Math.random() * base);
  if (avoid === "yes-no" && ynSlot === 0) ynSlot = base > 1 ? 1 : 0;
  const sim: Sim = {
    fuse: 0,
    fuseFreeze: 0,
    fusePauseSeen: pauseSeq,
    index: 0,
    kinds,
    pool,
    lastKind: kinds[0],
    spec: null,
    typoUsed: false,
    tweezersUsed: false,
    puzzleMistake: false,
    plate: [false, false],
    notice: "",
    noticeUntil: 0,
    toastUntil: 0,
    brakUntil: 0,
    headStart: 0,
    overrideUntil: 0,
    overrideDoneIndex: -1,
    finaleOverride: false,
    overrideEnded: false,
    errUntil: 0,
    lastPay: "",
    solvedUntil: 0,
    errReason: "",
    errReasonUntil: 0,
    firedStamp: false,
    fatal: false,
    ended: false,
    closedStamp: false,
    modsKey: JSON.stringify(mods),
    specSeq: 0,
    activeMods: mods,
    greeting: true,
    greetUntil: performance.now() + GREET_MS,
    modsStartAt: 0,
    ynSlot,
    ynSeen: false,
  };
  if (pool === "classic") ensureYesNo(sim, base, has(run.perks, "blind"), avoid);
  sim.lastKind = sim.kinds[0];
  sim.spec = makeSpec(sim.kinds[0], run.perks, run.day, newSeed(), clockSec, mods.swap, { allowClock: !has(run.perks, "blind"), live: yesNoLiveOf(run) }, jumperLevels[sim.kinds[0]] ?? 0);
  if (!sim.spec) sim.brakUntil = performance.now() + 1400;
  return sim;
}

export function ShiftView({ run, decor = NO_DECOR, clock, mods: pendingMods, onPenalty, onSolve, onSkip, onMistake, onDeath, onConsumePerk, onExit, avoidKind, onKind, forcedLaunch, puzzlePool = "new", timeUp = 0, clockIntro, onGreetingChange, onOverrideChange, onHeadStartChange, onAct1Complete, overriddenKinds, jumperLevels }: Props) {
  const simRef = useRef<Sim>(null as unknown as Sim);
  if (!simRef.current) simRef.current = startSim(run, clock.t, pendingMods, avoidKind, puzzlePool, clock.fusePauseSeq, jumperLevels);
  const poolRef = useRef(puzzlePool);
  poolRef.current = puzzlePool;
  const [liveBonusMult, setLiveBonusMult] = useState(1);
  const sim = simRef.current;
  const curKindNow = sim.kinds[sim.index % sim.kinds.length];
  const overridePuzzle = overriddenKinds.includes(curKindNow) || sim.finaleOverride || sim.overrideEnded;
  const baseMods = sim.activeMods;
  const mods = useMemo<Mods>(
    () => (overridePuzzle && !(baseMods.memory && baseMods.babel) ? { ...baseMods, memory: true, babel: true } : baseMods),
    [overridePuzzle, baseMods],
  );
  const onKindRef = useRef(onKind);
  onKindRef.current = onKind;
  const lastLaunchSeq = useRef(0);
  const lastTickSec = useRef<number | null>(null);
  const lastSig = useRef<string | null>(null);
  useEffect(() => { onKindRef.current?.(simRef.current.kinds[simRef.current.index % simRef.current.kinds.length]); }, []);
  const [, force] = useReducer((x: number) => x + 1, 0);
  const live = useRef({ run, onSolve, onSkip, onDeath, onPenalty, onMistake, mods: pendingMods, clock, overriddenKinds, jumperLevels });
  live.current = { run, onSolve, onSkip, onDeath, onPenalty, onMistake, mods: pendingMods, clock, overriddenKinds, jumperLevels };
  const prevCredits = useRef(run.credits);
  const [balanceFlash, setBalanceFlash] = useState(0);
  useEffect(() => {
    if (run.credits > prevCredits.current) setBalanceFlash((k) => k + 1);
    prevCredits.current = run.credits;
  }, [run.credits]);
  const onExitRef = useRef(onExit);
  const onAct1CompleteRef = useRef(onAct1Complete);
  onAct1CompleteRef.current = onAct1Complete;
  onExitRef.current = onExit;
  const onConsumePerkRef = useRef(onConsumePerk);
  onConsumePerkRef.current = onConsumePerk;
  const [shakeCls, shake] = useShake();
  const textFxRootRef = useRef<HTMLDivElement>(null);
  const textFxActive = (mods.memory || mods.vanish || mods.babel) && !sim.greeting && !sim.ended;
  useEffect(() => {
    const root = textFxRootRef.current;
    if (!textFxActive || !root) return;
    const map = new Map<Text, { orig: string; mask: string; timer: number }>();
    const restore = (node: Text, orig: string, mask: string) => {
      if (node.isConnected && node.nodeValue === mask) node.nodeValue = orig;
    };
    const memoryMask = () => {
      const words = memoryGlitchWords();
      return words[Math.floor(Math.random() * words.length)] as string;
    };
    const babelMask = () => BABEL_GLITCH_WORDS[Math.floor(Math.random() * BABEL_GLITCH_WORDS.length)] as string;
    const vanishMask = (v: string) => "\u00A0".repeat(Math.max(1, v.trim().length));
    const iv = window.setInterval(() => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const found: Text[] = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) found.push(n as Text);
      for (const node of found) {
        if (map.has(node)) continue;
        const v = node.nodeValue;
        if (!v || !v.trim()) continue;
        if (node.parentElement?.closest("script, style, svg, [data-no-memory-glitch='true']")) continue;
        if ((MEMORY_GLITCH_WORDS_RU as readonly string[]).includes(v) || (MEMORY_GLITCH_WORDS_EN as readonly string[]).includes(v) || (BABEL_GLITCH_WORDS as readonly string[]).includes(v)) continue;
        if (Math.random() >= 0.3) continue;
        const effects: Array<() => string> = [];
        if (mods.memory) effects.push(memoryMask);
        if (mods.vanish) effects.push(() => vanishMask(v));
        if (mods.babel) effects.push(babelMask);
        const mask = (effects[Math.floor(Math.random() * effects.length)] as () => string)();
        const applied = mask;
        node.nodeValue = applied;
        const timer = window.setTimeout(() => {
          restore(node, v, applied);
          map.delete(node);
        }, 500);
        map.set(node, { orig: v, mask: applied, timer });
      }
    }, 900);
    return () => {
      window.clearInterval(iv);
      for (const [node, { orig, mask, timer }] of map) {
        window.clearTimeout(timer);
        restore(node, orig, mask);
      }
      map.clear();
    };
  }, [textFxActive, mods.memory, mods.vanish, mods.babel]);
  const exitCalled = useRef(false);
  const exitTimer = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => {
    if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    timers.current.forEach((id) => window.clearTimeout(id));
  }, []);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const showReason = (reason: string, ms = 2500) => {
    sim.errReason = reason;
    sim.errReasonUntil = performance.now() + ms;
  };
  // Fatal sequence: reason stays visible, then the red УВОЛЕН stamp, then the run ends.
  const fatal = (reason: string, deathReason: string) => {
    if (sim.fatal) return;
    sim.fatal = true;
    sim.ended = true;
    sim.solvedUntil = 0;
    showReason(reason, Infinity);
    force();
    later(() => {
      sim.firedStamp = true;
      force();
      later(() => live.current.onDeath(deathReason), 1400);
    }, 1000);
  };
  const lastTimeUp = useRef(timeUp);
  useEffect(() => {
    if (timeUp > lastTimeUp.current) {
      lastTimeUp.current = timeUp;
      if (!sim.ended) {
        sim.ended = true;
        sim.solvedUntil = 0;
        sim.closedStamp = true;
        force();
        later(() => live.current.onDeath(tr("ВРЕМЯ ВЫШЛО", "TIME EXPIRED")), 1400);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp]);
  const say = (text: string, ms = 1600) => {
    sim.notice = text;
    sim.noticeUntil = performance.now() + ms;
  };
  const advance = () => {
    const prev = sim.kinds[sim.index % sim.kinds.length];
    sim.index += 1;
    sim.fuse = 0;
    sim.fuseFreeze = 0;
    sim.headStart = has(live.current.run.perks, "tripleThree") ? 3 : 0;
    sim.fusePauseSeen = live.current.clock.fusePauseSeq;
    sim.puzzleMistake = false;
    setLiveBonusMult(1);
    // Puzzles keep coming: a fresh plan every lap (3 classic kinds, all 6 new ones), or at once when the debug pool changed.
    const r = live.current.run;
    let slot = sim.index % sim.kinds.length;
    const pool = poolRef.current;
    if (slot === 0 || sim.pool !== pool) {
      sim.kinds = planFor(pool, has(r.perks, "blind") && !(sim.plate[0] && sim.plate[1]), prev);
      sim.pool = pool;
      slot = sim.index % sim.kinds.length;
      if (sim.kinds[slot] === prev) {
        const b = (slot + 1) % sim.kinds.length;
        [sim.kinds[slot], sim.kinds[b]] = [sim.kinds[b], sim.kinds[slot]];
      }
    } else if (sim.kinds[slot] === prev) {
      const a = slot;
      const b = (slot + 1) % sim.kinds.length;
      if (sim.kinds[b] !== prev) [sim.kinds[a], sim.kinds[b]] = [sim.kinds[b], sim.kinds[a]];
    }
    if (pool === "classic") ensureYesNo(sim, dayTarget(r.day), plateCovered(), prev);
    sim.lastKind = sim.kinds[sim.index % sim.kinds.length];
    onKindRef.current?.(sim.lastKind);
    sim.activeMods = live.current.mods;
    sim.modsKey = JSON.stringify(sim.activeMods);
    sim.spec = makeSpec(sim.kinds[sim.index % sim.kinds.length], r.perks, r.day, newSeed(), clock.t, sim.activeMods.swap, { allowClock: !plateCovered(), live: yesNoLiveOf(r) }, live.current.jumperLevels[sim.lastKind] ?? 0);
    sim.brakUntil = sim.spec ? 0 : performance.now() + 1400;
  };
  const plateCovered = () => has(live.current.run.perks, "blind") && !(sim.plate[0] && sim.plate[1]);
  if (forcedLaunch && forcedLaunch.seq !== lastLaunchSeq.current && !sim.ended) {
    const { kind, seq, browser } = forcedLaunch;
    lastLaunchSeq.current = seq;
    const slot = sim.index % sim.kinds.length;
    if (sim.kinds[slot] !== kind) {
      const j = sim.kinds.indexOf(kind);
      if (j >= 0) [sim.kinds[slot], sim.kinds[j]] = [sim.kinds[j], sim.kinds[slot]];
      else sim.kinds[slot] = kind;
    }
    sim.lastKind = kind;
    if (kind === "yes-no") sim.ynSeen = true;
    onKindRef.current?.(kind);
    sim.activeMods = pendingMods;
    sim.modsKey = JSON.stringify(pendingMods);
    sim.spec = makeSpec(kind, run.perks, run.day, newSeed(), clock.t, sim.activeMods.swap, { allowClock: !plateCovered(), live: yesNoLiveOf(run), ...(kind === "yes-no" && browser ? { forcedBrowser: browser } : {}) }, live.current.jumperLevels[kind] ?? 0);
    sim.fuse = 0;
    sim.fuseFreeze = 0;
    sim.headStart = has(live.current.run.perks, "tripleThree") ? 3 : 0;
    sim.fusePauseSeen = clock.fusePauseSeq;
    sim.errUntil = 0;
    sim.puzzleMistake = false;
    setLiveBonusMult(1);
    sim.greeting = false;
    sim.modsStartAt = performance.now();
    sim.brakUntil = sim.spec ? 0 : performance.now() + 1400;
  }
  const overrideLabel = (kind: PuzzleKind) => {
    const poolKinds = sim.pool === "new" ? NEW_KINDS : KINDS;
    const count = poolKinds.filter((k) => live.current.overriddenKinds.includes(k) || (live.current.jumperLevels[k] ?? 0) >= MAX_JUMPERS_PER_PUZZLE || k === kind).length;
    return `OVERRIDE ${count}/${poolKinds.length}`;
  };
  const beginAutoOverride = () => {
    const curKind = sim.kinds[sim.index % sim.kinds.length];
    const autoOverride = !!sim.spec && sim.overrideDoneIndex !== sim.index && live.current.overriddenKinds.includes(curKind);
    if (!autoOverride || sim.ended || sim.greeting) return false;
    const allOv = isAllOverridden(live.current.overriddenKinds, live.current.jumperLevels);
    const isLastPuzzle = live.current.run.daySolved + 1 >= dayTarget(live.current.run.day) + overtimeCap(live.current.run.perks, live.current.run.overtimeStacks);
    if (allOv && isLastPuzzle) {
      sim.overrideDoneIndex = sim.index;
      sim.finaleOverride = true;
      sim.overrideUntil = 0;
      sim.notice = "";
      sim.noticeUntil = 0;
    } else {
      sim.overrideDoneIndex = sim.index;
      sim.overrideUntil = performance.now() + 1400;
      say(overrideLabel(curKind), 1600);
    }
    return true;
  };
  // instant: auto-override completion, no «РЕШЕНО» phase so the run clock stays paused between override puzzles.
  const solve = (extraMult = 1, instant = false) => {
    if (sim.ended || sim.errUntil > 0 || sim.solvedUntil > 0 || sim.overrideUntil > 0) return;
    const r = live.current.run;
    const puzzleErrors = sim.puzzleMistake ? 1 : 0;
    const base = calcBaseSolve(r.day, r.perks, { puzzleErrors, fuseElapsedRatio: sim.fuse, decorBase: decorBaseBonus(decor) });
    const mult = calcMultiplier(r.perks, plateCovered(), { fuseElapsedRatio: sim.fuse, puzzleErrors, decorMult: decorMultBonus(decor) }) * extraMult;
    const gain = Math.max(5, floor5(base * mult));
    sim.lastPay = tr(`РЕШЕНО · +${gain} (${base} × ${mult.toFixed(2)})`, `SOLVED · +${gain} (${base} × ${mult.toFixed(2)})`);
    sim.toastUntil = performance.now() + 2200;
    const nextSolved = r.daySolved + 1;
    const tgt = dayTarget(r.day);
    const nextBank = shiftBank(r.dayEarned + gain, nextSolved, tgt);
    const nextOtBonus = Math.max(0, nextBank - (r.dayEarned + gain));
    live.current.onSolve(gain, mult);
    for (const id of SOLVE_ONE_USE_PERKS) { if (has(r.perks, id)) onConsumePerkRef.current?.(id); }
    if (!instant) sim.solvedUntil = performance.now() + SOLVED_MS;
    const otCap = overtimeCap(r.perks, r.overtimeStacks);
    if (nextSolved >= tgt + otCap) {
      if (instant && isAllOverridden(live.current.overriddenKinds, live.current.jumperLevels)) {
        // All puzzles overridden: the shift must not end by jackpot — go to the Act 1 finale stalemate instead.
        sim.finaleOverride = true;
        sim.overrideUntil = 0;
        sim.overrideEnded = false;
        sim.solvedUntil = 0;
        sim.notice = "";
        sim.noticeUntil = 0;
        force();
        return;
      }
      sim.ended = true;
      if (instant) sim.overrideEnded = true;
      sim.notice = tr(`ДЖЕКПОТ ×${overtimeMult(nextSolved, tgt)} · +${nextOtBonus}`, `JACKPOT ×${overtimeMult(nextSolved, tgt)} · +${nextOtBonus}`);
      sim.noticeUntil = 0;
      force();
      exitTimer.current = window.setTimeout(() => { if (!exitCalled.current) { exitCalled.current = true; onExitRef.current(); } }, 1200);
      return;
    }
    if (nextSolved === tgt) say(tr("ПЛАН ВЫПОЛНЕН · ← ВЫХОД", "QUOTA MET · ← EXIT"), 2600);
    if (instant) {
      advance();
      beginAutoOverride();
      force();
      return;
    }
    later(() => {
      sim.solvedUntil = 0;
      advance();
      force();
    }, SOLVED_MS);
  };
  const mistake = (reason?: string) => {
    if (sim.ended || sim.errUntil > 0 || sim.solvedUntil > 0) return;
    const { perks } = live.current.run;
    if (has(perks, "typo") && !sim.typoUsed) {
      sim.typoUsed = true;
      onConsumePerkRef.current?.("typo");
      say(tr("ОПЕЧАТКА · ОШИБКА ОТМОТАНА", "TYPO · ERROR REWOUND"));
      showReason(tr("ОПЕЧАТКА ПРОЩЕНА", "TYPO FORGIVEN"));
      return;
    }
    const usedTweezers = has(perks, "tweezers") && !sim.tweezersUsed;
    if (usedTweezers) {
      sim.tweezersUsed = true;
      onConsumePerkRef.current?.("tweezers");
      live.current.onMistake({ keepClean: true });
      say(tr("ПИНЦЕТ · БЕЗ ШТРАФА", "TWEEZERS · NO PENALTY"));
    } else {
      sim.puzzleMistake = true;
      live.current.onMistake();
      say(tr("ОШИБКА", "ERROR"));
    }
    const why = reason ?? tr("ОШИБКА", "ERROR");
    const maxErr = maxErrorsForRun(perks, decorMistakeBonus(decor));
    if (live.current.run.mistakes + 1 >= maxErr) {
      sim.errUntil = performance.now() + ERR_LOCK_MS;
      fatal(why, tr(`${maxErr} ${maxErr === 1 ? "ОШИБКА" : "ОШИБКИ"} — СМЕНА ОКОНЧЕНА`, `${maxErr} ${maxErr === 1 ? "ERROR" : "ERRORS"} — SHIFT OVER`));
      return;
    }
    if (has(perks, "noMistake") && !usedTweezers) {
      const totalSec = calcFuseSeconds(live.current.run.day, live.current.run.modSeed ?? 1, perks, poolRef.current, decorFuseBonusSec(decor));
      sim.fuse = Math.min(1, sim.fuse + 5 / totalSec);
    }
    showReason(why);
    sim.errUntil = performance.now() + ERR_LOCK_MS;
    force();
  };
  const endGreeting = () => {
    if (!sim.greeting) return;
    sim.greeting = false;
    sim.headStart = has(live.current.run.perks, "tripleThree") ? 3 : 0;
    sim.modsStartAt = performance.now();
    beginAutoOverride();
  };
  const skip = () => {
    if (sim.greeting || sim.ended || sim.solvedUntil > 0 || sim.brakUntil || sim.overrideUntil > 0 || sim.errUntil > 0 || live.current.run.skips <= 0 || has(live.current.run.perks, "ascetic")) return;
    live.current.onSkip();
    say(tr("ПРОПУСК · БЕЗ НАГРАДЫ", "SKIP · NO REWARD"));
    advance();
    beginAutoOverride();
  };
  const api = useRef({ solve, mistake, endGreeting });
  api.current = { solve, mistake, endGreeting };

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (sim.ended && sim.errUntil && now >= sim.errUntil) sim.errUntil = 0;
      const pauseSeq = live.current.clock.fusePauseSeq;
      if (pauseSeq > sim.fusePauseSeen) sim.fuseFreeze = 1;
      sim.fusePauseSeen = pauseSeq;
      if (sim.ended) sim.fuseFreeze = 0;
      if (!sim.ended) {
        const { day, perks: livePerks, daySolved, modSeed } = live.current.run;
        if (sim.noticeUntil && now > sim.noticeUntil) {
          sim.notice = "";
          sim.noticeUntil = 0;
        }
        if (sim.greeting) {
          if (now >= sim.greetUntil) api.current.endGreeting();
          else if (sim.brakUntil) sim.brakUntil += dt * 1000;
          else if (sim.overrideUntil) sim.overrideUntil += dt * 1000;
        } else if (sim.overrideUntil) {
          if (now >= sim.overrideUntil) {
            sim.overrideUntil = 0;
            api.current.solve(1, true);
          }
        } else if (sim.brakUntil) {
          if (now >= sim.brakUntil) {
            sim.brakUntil = 0;
            api.current.solve();
          }
        } else if (sim.errUntil) {
          if (now >= sim.errUntil) sim.errUntil = 0;
        } else if (!sim.solvedUntil) {
          if (!beginAutoOverride() && !sim.finaleOverride) {
            if (sim.headStart > 0) sim.headStart = Math.max(0, sim.headStart - dt);
            const fuseRate = (has(livePerks, "overclock") ? 2 : 1) * overtimeFuseMult(daySolved, dayTarget(day));
            let fuseDt = dt;
            if (sim.fuseFreeze > 0) {
              const paused = Math.min(sim.fuseFreeze, dt);
              sim.fuseFreeze -= paused;
              fuseDt = dt - paused;
            }
            sim.fuse += (fuseDt * fuseRate) / fuseSeconds(day, modSeed ?? 1, livePerks, poolRef.current, decorFuseBonusSec(decor));
            const remainingRealSec = ((1 - sim.fuse) * fuseSeconds(day, modSeed ?? 1, livePerks, poolRef.current, decorFuseBonusSec(decor))) / fuseRate;
            if (sim.fuse < 1 && sim.fuseFreeze <= 0 && remainingRealSec <= 3) {
              const remainingSec = Math.ceil(remainingRealSec);
              const prev = lastTickSec.current;
              if (prev === null || remainingSec < prev) playFeedback("fuseTick");
              lastTickSec.current = remainingSec;
            } else if (sim.fuseFreeze <= 0) {
              lastTickSec.current = null;
            }
            if (sim.fuse >= 1) {
              sim.fuse = 0;
              lastTickSec.current = null;
              api.current.mistake(tr("ФИТИЛЬ СГОРЕЛ", "FUSE BURNED OUT"));
            }
          }
        }
      }
      if (sim.ended || sim.greeting || sim.solvedUntil || sim.overrideUntil || sim.brakUntil || sim.errUntil) lastTickSec.current = null;
      const t = performance.now();
      const sig = [
        sim.greeting, sim.ended, sim.firedStamp, sim.closedStamp, sim.index,
        sim.errUntil > 0, sim.solvedUntil > 0, sim.brakUntil > 0, sim.overrideUntil > 0, sim.overrideDoneIndex, sim.finaleOverride, sim.overrideEnded,
        t < sim.noticeUntil, t < sim.toastUntil, t < sim.errReasonUntil,
        sim.notice, sim.errReason, sim.lastPay,
        sim.fuseFreeze > 0, sim.headStart > 0,
        sim.plate[0], sim.plate[1], sim.puzzleMistake,
        Math.round(sim.fuse * 1000),
        sim.fuse >= 0.75, sim.fuse <= 0.4,
        Math.floor(Math.max(0, t - sim.modsStartAt) / 5000), sim.modsStartAt,
      ].join("§");
      if (sig !== lastSig.current) {
        lastSig.current = sig;
        force();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { perks, tools } = run;
  const digits = activeDigits(perks);
  const hasScrewdriver = tools.includes("screwdriver");
  const now = performance.now();
  const puzzleErrors = sim.puzzleMistake ? 1 : 0;
  const base = calcBaseSolve(run.day, perks, { puzzleErrors, fuseElapsedRatio: sim.fuse, decorBase: decorBaseBonus(decor) });
  const mult = calcMultiplier(perks, has(perks, "blind") && !(sim.plate[0] && sim.plate[1]), { fuseElapsedRatio: sim.fuse, puzzleErrors, decorMult: decorMultBonus(decor) });
  const target = dayTarget(run.day);
  const planMet = run.daySolved >= target;
  const kind = sim.kinds[sim.index % sim.kinds.length];
  const ownedTools = TOOLS.filter((t) => t.id !== "jumper" && tools.includes(t.id));
  const greeting = sim.greeting;
  const greetingCb = useRef(onGreetingChange);
  greetingCb.current = onGreetingChange;
  useLayoutEffect(() => {
    greetingCb.current?.(greeting);
    return () => greetingCb.current?.(false);
  }, [greeting]);
  const errLock = sim.errUntil > 0;
  const solvedLock = sim.solvedUntil > 0;
  const overrideLock = sim.overrideUntil > 0;
  const finaleOverride = sim.finaleOverride;
  const overrideActive = overrideLock || finaleOverride || sim.overrideEnded;
  const overrideCb = useRef(onOverrideChange);
  overrideCb.current = onOverrideChange;
  useLayoutEffect(() => {
    overrideCb.current?.(overrideActive);
  }, [overrideActive]);
  useLayoutEffect(() => () => overrideCb.current?.(false), []);
  const headStartActive = sim.headStart > 0 && has(perks, "tripleThree") && !greeting && !sim.ended;
  const headStartCb = useRef(onHeadStartChange);
  headStartCb.current = onHeadStartChange;
  useLayoutEffect(() => {
    headStartCb.current?.(headStartActive);
    return () => headStartCb.current?.(false);
  }, [headStartActive]);
  const inputLock = greeting || errLock || solvedLock || overrideLock || finaleOverride || sim.ended;
  const reasonShown = now < sim.errReasonUntil && sim.errReason !== "";
  const otCap = overtimeCap(perks, run.overtimeStacks);
  const fuseStage = Math.min(otCap, activeOvertimeStage(run.daySolved, target));
  const otMult = fuseStage >= 1 ? 1 + 0.5 * fuseStage : 1;
  const fuseLeftSec = Math.max(0, 1 - sim.fuse) * fuseSeconds(run.day, run.modSeed ?? 1, perks, poolRef.current, decorFuseBonusSec(decor)) / ((has(perks, "overclock") ? 2 : 1) * overtimeFuseMult(run.daySolved, target));
  const fuseLow = fuseLeftSec > 0 && fuseLeftSec <= 3 && !greeting && !sim.ended && !errLock && !solvedLock && !overrideLock && !finaleOverride && !sim.overrideEnded && !(sim.brakUntil > 0) && !(sim.fuseFreeze > 0);
  const bank = shiftBank(run.dayEarned, run.daySolved, target);
  const otBonus = Math.max(0, bank - run.dayEarned);
  const activeMods = modsList(mods);
  const shownMod = activeMods[Math.floor(Math.max(0, now - sim.modsStartAt) / 5000) % activeMods.length];
  const flash = reasonShown ? sim.errReason : sim.notice || (now < sim.toastUntil ? sim.lastPay : "");
  const common = { digits, perks, mods, onSolve: solve, onMistake: mistake };

  const denyScrew = () => {
    shake();
    say(tr("НУЖНА ОТВЁРТКА", "NEED SCREWDRIVER"));
  };

  const onPlateScrew = (i: 0 | 1) => {
    if (sim.errUntil > 0) return;
    if (!hasScrewdriver) return denyScrew();
    sim.plate = i === 0 ? [true, sim.plate[1]] : [sim.plate[0], true];
    playFeedback("scratch");
  };

  const body = () => {
    const s = sim.spec;
    if (!s) return null;
    switch (s.kind) {
      case "timer-code":
        return <TimerCode spec={s} t={clock.t} overclock={has(perks, "overclock") ? 2 : 1} jumperLevel={jumperLevels["timer-code"] ?? 0} {...common} />;
      case "memory-tiles":
        return <MemoryTiles spec={s} {...common} />;
      case "order-seq":
        return <OrderSeq spec={s} {...common} />;
      case "sum-target":
        return <SumTarget spec={s} {...common} />;
      case "parity-pick":
        return <ParityPick spec={s} {...common} />;
      case "yes-no":
        return (
          <YesNo
            spec={s}
            live={{ t: clock.t, blindCovered: has(perks, "blind") && !(sim.plate[0] && sim.plate[1]), ...yesNoLiveOf(run) }}
            {...common}
          />
        );
      case "audit-grid":
        return <AuditGrid spec={s} onSolve={solve} onMistake={mistake} onBonusMult={setLiveBonusMult} rotate={mods.rotate} active={!greeting && !sim.ended && !solvedLock && !errLock && !(sim.brakUntil > 0) && !overrideActive} />;
      case "circuit-swap":
        return <CircuitSwap spec={s} onSolve={solve} onMistake={mistake} onBonusMult={setLiveBonusMult} rotate={mods.rotate} />;
      case "swipe-forms":
        return <SwipeForms spec={s} onSolve={solve} onMistake={mistake} onBonusMult={setLiveBonusMult} mirror={mods.mirror} rotate={mods.rotate} />;
      case "wire-flow":
        return <WireFlow spec={s} onSolve={solve} onMistake={mistake} onBonusMult={setLiveBonusMult} rotate={mods.rotate} />;
      case "osc-stop":
        return <OscStop spec={s} onSolve={solve} onMistake={mistake} onBonusMult={setLiveBonusMult} rotate={mods.rotate} active={!greeting && !sim.ended && !solvedLock && !errLock && !(sim.brakUntil > 0) && !overrideActive} />;
      case "valve-hold":
        return <ValveHold spec={s} onSolve={solve} onMistake={mistake} onBonusMult={setLiveBonusMult} rotate={mods.rotate} active={!greeting && !sim.ended && !solvedLock && !errLock && !(sim.brakUntil > 0) && !overrideActive} />;
    }
  };

  const paddedCredits = String(Math.max(0, run.credits)).padStart(4, "0");
  const creditsText = paddedCredits;

  return (
    <div ref={textFxRootRef} className={`relative mx-auto h-full w-full max-w-[420px] ${shakeCls}`}>
    <div className="flex h-full w-full flex-col gap-2 [@media(max-width:639px)_and_(max-height:850px)]:gap-1 overflow-y-auto px-3">
      <ClockHeader
        rightSlot={<InlineSettingsButton />}
        subRight={
          ownedTools.length > 0 ? (
            <span className="flex shrink-0 items-center gap-1.5 text-xs leading-none text-[#e9e6da] sm:text-sm">
              {ownedTools.map((t) => (
                <span key={t.id} title={t.name}>{t.glyph}</span>
              ))}
            </span>
          ) : undefined
        }
        t={clock.t}
        intro={clockIntro}
        perks={perks}
        unitMode="pc"
        hot={clock.flash > 0}
        paused={overrideActive}
        overrideText={finaleOverride ? "404180" : undefined}
        overrideTone={finaleOverride ? "orange" : undefined}
        aboveOverlay={finaleOverride}
        label={clock.label}
        mistakes={run.mistakes}
        decorBonus={decorMistakeBonus(decor)}
        plate={has(perks, "blind") ? { removed: sim.plate, onScrew: onPlateScrew } : undefined}
        fuse={{ left: Math.max(0, 100 - sim.fuse * 100), color: sim.fuseFreeze > 0 ? "#8fd8e8" : fuseLow ? "#ff3b2f" : "#e3a812", urgent: fuseLow, blink: fuseStage >= 1, blinkDuration: blinkDurSec(fuseStage) }}
      />

      <div className="flex min-h-[342px] max-h-[572px] flex-1 flex-col">
        <div className="h-3 shrink-0 border-2 border-b-0 border-[#30353b] bg-[#14171a]" />
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className={`flex min-h-0 flex-1 flex-col${inputLock ? " pointer-events-none" : ""}`}>
            <Shell key={`${sim.index}-${sim.modsKey}-${sim.specSeq}`} kind={kind} greeting={greeting} idleText={shownMod} mirror={mods.mirror} invert={mods.invert} glitch={mods.glitch && !greeting && !sim.ended && !solvedLock && !errLock && !(sim.brakUntil > 0) && !overrideActive} flicker={mods.flicker && !greeting && !sim.ended && !solvedLock && !errLock && !(sim.brakUntil > 0) && !overrideActive}>
              {body()}
            </Shell>
          </div>
          {greeting && (
            <div className="absolute inset-0 z-20 flex cursor-pointer items-center justify-center bg-[#050607] p-3" onClick={endGreeting}>
              <span className="greet-blink whitespace-nowrap border-2 border-[#e3a812] bg-[#e3a812] px-4 py-2 font-mono text-sm font-black tracking-wider text-[#14171a] sm:text-base">{tr("ДОБРО ПОЖАЛОВАТЬ", "WELCOME")}</span>
            </div>
          )}
          {sim.brakUntil > 0 && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="-rotate-6 whitespace-nowrap border-4 border-[#b3261e] bg-[#e9e6da] px-3 py-2 font-mono text-base font-bold text-[#b3261e]">
                {tr("БРАК ОТК · ПРИНЯТО", "QC REJECT · ACCEPTED")}
              </span>
            </div>
          )}
          {finaleOverride && (
            <div className="pointer-events-none absolute inset-0 z-30">
              <div className="absolute inset-0 flex flex-col overflow-hidden border-2 border-[#ff7a18] bg-[rgba(255,122,24,0.30)]">
                <div className="override-verdict-blink flex h-7 shrink-0 items-center justify-center whitespace-nowrap border-b-2 border-[#ff7a18] bg-[#ff7a18] font-mono text-[10px] font-black tracking-wider text-[#14171a] sm:text-xs">
                  OVERRIDE // {tr("РУЧНОЙ ПЕРЕХВАТ", "MANUAL TAKEOVER")}
                </div>
                <div className="override-verdict-blink h-3 shrink-0" style={{ backgroundImage: "repeating-linear-gradient(135deg, #ff7a18 0 10px, #14171a 10px 20px)" }} />
                <div className="override-verdict-blink flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-3">
                  <span className="whitespace-nowrap border-4 border-[#ff7a18] bg-[#14171a] px-4 py-2 font-mono text-3xl font-black tracking-widest text-[#f4f1ea]">OVERRIDE</span>
                  <span className="flex items-center gap-2 whitespace-nowrap border border-[#ff7a18] bg-[#14171a] px-3 py-1 font-mono text-[11px] font-bold tracking-widest text-[#ffd4a8]">
                    <span className="h-2 w-2 shrink-0 bg-[#ff7a18]" />
                    {tr("ОБХОД · ПРИНЯТО", "BYPASS · ACCEPTED")}
                    <span className="h-2 w-2 shrink-0 bg-[#ff7a18]" />
                  </span>
                </div>
                <div className="override-verdict-blink h-3 shrink-0" style={{ backgroundImage: "repeating-linear-gradient(135deg, #ff7a18 0 10px, #14171a 10px 20px)" }} />
              </div>
            </div>
          )}
          {(overrideLock || sim.overrideEnded) && !finaleOverride && (
            <div className="pointer-events-none absolute inset-0 z-30">
              <div className="absolute inset-0 flex flex-col overflow-hidden border-2 border-[#ff7a18] bg-[rgba(255,122,24,0.30)]">
                <div className="flex h-7 shrink-0 items-center justify-center whitespace-nowrap border-b-2 border-[#ff7a18] bg-[#ff7a18] font-mono text-[10px] font-black tracking-wider text-[#14171a] sm:text-xs">
                  OVERRIDE // {tr("РУЧНОЙ ПЕРЕХВАТ", "MANUAL TAKEOVER")}
                </div>
                <div className="h-3 shrink-0" style={{ backgroundImage: "repeating-linear-gradient(135deg, #ff7a18 0 10px, #14171a 10px 20px)" }} />
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-3">
                  <span className="whitespace-nowrap border-4 border-[#ff7a18] bg-[#14171a] px-4 py-2 font-mono text-3xl font-black tracking-widest text-[#f4f1ea]">OVERRIDE</span>
                  <span className="flex items-center gap-2 whitespace-nowrap border border-[#ff7a18] bg-[#14171a] px-3 py-1 font-mono text-[11px] font-bold tracking-widest text-[#ffd4a8]">
                    <span className="h-2 w-2 shrink-0 bg-[#ff7a18]" />
                    {tr("ОБХОД · ПРИНЯТО", "BYPASS · ACCEPTED")}
                    <span className="h-2 w-2 shrink-0 bg-[#ff7a18]" />
                  </span>
                </div>
                <div className="h-3 shrink-0" style={{ backgroundImage: "repeating-linear-gradient(135deg, #ff7a18 0 10px, #14171a 10px 20px)" }} />
              </div>
            </div>
          )}
          {solvedLock && (
            <div className="pointer-events-none absolute inset-0 z-30">
              <div className="absolute inset-0 bg-[rgba(47,125,91,0.28)]" />
              <span className="stamp-slam absolute left-1/2 top-1/2 whitespace-nowrap border-4 border-[#52b788] bg-[#14171a]/80 px-4 py-2 font-mono text-3xl font-black tracking-widest text-[#52b788]">
                {tr("РЕШЕНО", "SOLVED")}
              </span>
            </div>
          )}
          {sim.closedStamp && (
            <div className="pointer-events-none absolute inset-0 z-40">
              <div className="absolute inset-0 bg-[rgba(227,168,18,0.32)]" />
              <span className="stamp-slam absolute left-1/2 top-1/2 whitespace-nowrap border-4 border-[#e3a812] bg-[#14171a]/80 px-4 py-2 font-mono text-3xl font-black tracking-widest text-[#e3a812]">
                {tr("ВРЕМЯ ВЫШЛО", "TIME'S UP")}
              </span>
            </div>
          )}
          {errLock && (
            <div className="absolute inset-0 z-20 flex items-center justify-center">
              <span className="whitespace-nowrap border-4 border-[#ff3b2f] bg-[#14171a] px-5 py-2.5 font-mono text-lg font-bold tracking-widest text-[#ff3b2f]">
                {tr("ОШИБКА", "ERROR")}
              </span>
            </div>
          )}
        </div>
      </div>

      <div
        onClick={greeting ? endGreeting : undefined}
        className={`flex h-14 shrink-0 items-center gap-2 overflow-hidden whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] px-2.5 font-mono ${greeting ? "cursor-pointer" : ""}`}
      >
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
          <span className="h-3 shrink-0 whitespace-nowrap text-left font-mono text-[10px] font-bold leading-3 tabular-nums text-[#e3a812]">{tr("ДЕНЬ", "DAY")} {run.day}</span>
          <div className="flex min-h-[15px] min-w-0 items-center gap-1.5 overflow-hidden text-[10px] font-bold leading-[15px]">
            <PlanPips solved={run.daySolved} target={target} overtimeCap={otCap} />
            {flash ? (
              <span className={`min-w-0 truncate ${reasonShown ? "text-[#ff6b6b]" : "text-[#e9e6da]"}`}>{flash}</span>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          disabled={inputLock || !planMet}
          onClick={() => { if (!exitCalled.current) { exitCalled.current = true; onExit(); } }}
          aria-label={planMet ? tr("Завершить смену", "End shift") : tr("Сначала закрой план", "Meet the quota first")}
          title={planMet ? tr("Завершить смену", "End shift") : tr("Сначала закрой план", "Meet the quota first")}
          className={`h-10 w-[104px] shrink-0 whitespace-nowrap border-2 font-mono text-[10px] font-bold tabular-nums ${planMet && !greeting ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] bg-[#14171a] text-[#868e96] opacity-65"}`}
        >
          {planMet && !greeting ? (otBonus > 0 ? `${tr("← ВЫХОД", "← EXIT")} +${otBonus}` : tr("← ВЫХОД", "← EXIT")) : `${tr("ПЛАН", "QUOTA")} ${run.daySolved}/${target}`}
        </button>
      </div>

      <div className="grid h-11 shrink-0 grid-cols-[auto_1fr_auto] items-center gap-1.5 sm:gap-2 font-mono text-sm font-bold sm:h-10 sm:text-xs">
        <span className="flex shrink-0 items-center justify-self-start gap-1.5 whitespace-nowrap">
          <span key={balanceFlash} className={"flex w-[50px] shrink-0 items-center" + (balanceFlash > 0 ? " balance-blink" : "")}><SevenSeg text={creditsText} height={18} on="#3dff9a" off="#16362f" gap={2} /></span>
        </span>
        <span className="flex min-w-0 shrink-0 items-center justify-self-center gap-[3px] whitespace-nowrap">
          <span className="flex min-w-[18px] shrink-0 items-center justify-end"><SevenSeg text={String(base)} height={12} on="#e3a812" off="#2a2418" /></span>
          <MultBadge mult={mult * liveBonusMult * otMult} solved={now < sim.toastUntil} tone={otMult > 1 ? "amber" : "green"} blink={otMult > 1} blinkDuration={blinkDurSec(fuseStage)} />
        </span>
        <div className="flex h-full shrink-0 justify-self-end gap-1.5">
          <button
            type="button"
            disabled={inputLock || run.skips <= 0 || has(perks, "ascetic") || sim.brakUntil > 0 || overrideActive}
            onClick={skip}
            className="inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap px-1.5 sm:px-3 text-xs border-2 border-[#e3a812] bg-[#14171a] text-[#e3a812] disabled:opacity-40"
          >
            {tr("ПРОПУСК", "SKIP")} <SkipTokens skips={run.skips} />
          </button>
        </div>
      </div>
      <div aria-hidden="true" className="pointer-events-none -mt-2 grid shrink-0 [@media(max-width:639px)_and_(max-height:850px)]:-mt-1">
        <div className="col-start-1 row-start-1 h-[8px]" />
        <div className="col-start-1 row-start-1" style={{ height: "env(safe-area-inset-bottom, 0px)" }} />
      </div>
    </div>
    {errLock && (
      <div className="err-blink pointer-events-none absolute inset-0 z-30 shadow-[inset_0_0_0_4px_#ff3b2f]" />
    )}
    {sim.firedStamp && (
      <div className="pointer-events-none absolute inset-0 z-40">
        <div className="absolute inset-0 bg-[rgba(179,38,30,0.32)]" />
        <span className="stamp-slam absolute left-1/2 top-1/2 whitespace-nowrap border-4 border-[#ff3b2f] bg-[#14171a]/80 px-4 py-2 font-mono text-3xl font-black tracking-widest text-[#ff3b2f]">
          {tr("УВОЛЕН", "FIRED")}
        </span>
      </div>
    )}
    {finaleOverride && (
      <OverrideShutter
        onSuccess={() => {
          if (exitTimer.current !== null) {
            window.clearTimeout(exitTimer.current);
            exitTimer.current = null;
          }
          exitCalled.current = true;
          sim.ended = true;
          onAct1CompleteRef.current?.();
        }}
      />
    )}
    </div>
  );
}
