import { useEffect, useReducer, useRef, useState } from "react";
import { OfficeRoom } from "./components/OfficeRoom";
import { TIMELOCKS, type TimelockPropId } from "./game/timelocks";
import { ShiftView } from "./components/ShiftView";
import { DebugPanel } from "./components/DebugPanel";
import { RunSummary, type Summary } from "./components/RunSummary";
import { effectiveMods, loadMods, loadPuzzlePool, saveMods, savePuzzlePool, type Mods } from "./game/mods";
import { ShopView } from "./components/ShopView";
import { NEW_KINDS } from "./puzzles/generate";
import { elapsedOf, fmtClock, initClock, tickClock, type ClockState } from "./game/clock";
import { dayCleanBonus, convertBalance, dayRent, dayTarget, has, isOneUse, isPerkDisabled, MAX_OVERTIME_STACKS, offerBase, overtimeMult, overtimeStacks, perkSellValue, priceInfo, rerollCost, runClockSpeed, shiftBank, SHIFT_UNITS, transformNumber, UNLOCK_ORDER } from "./game/perks";
import { registerSettingsOpener, SettingsButton, SettingsModal } from "./components/SettingsModal";
import { setFinaleMusic, setMusicMode, startOfficeAmbient } from "./audio/officeAmbient";
import { installAudioUnlock, playFeedback } from "./audio/sfx";
import { emptyMeta, load, hasProgress, clearProgressKeys, isStarted, makeShop, markStarted, newRun, panelsUnscrewed, save } from "./game/storage";
import { MainMenu } from "./components/MainMenu";
import type { ClockIntro } from "./components/ClockHeader";
import { DECOR_ITEMS, loadDecor, saveDecor, type DecorId } from "./game/decor";
import { MANUAL_PAGES, loadManual, saveManual, type ManualPageId } from "./game/manual";
import type { BrowserKey } from "./game/browserInfo";
import { tr, useLang } from "./game/i18n";
import { MAX_JUMPERS_PER_PUZZLE, SHOP_JUMPER_PRICES, type Meta, type Offer, type PerkId, type PuzzleKind, type PuzzlePool, type RunState, type ToolId } from "./game/types";

export default function App() {
  useLang();
  const [{ meta: m0, run: r0 }] = useState(load);
  const [meta, setMeta] = useState<Meta>(m0);
  const [run, setRun] = useState<RunState>(r0);
  const [screen, setScreen] = useState<"menu" | "room" | "shift">("menu");
  const [started, setStarted] = useState(isStarted);
  const [shopOpen, setShopOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [officeBlink, setOfficeBlink] = useState(0);
  const [mods, setMods] = useState<Mods>(loadMods);
  const [puzzlePool, setPuzzlePool] = useState<PuzzlePool>(loadPuzzlePool);
  const [decor, setDecor] = useState<DecorId[]>(loadDecor);
  const [manual, setManual] = useState<ManualPageId[]>(loadManual);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [act1Victory, setAct1Victory] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [debugLaunch, setDebugLaunch] = useState<{ kind: PuzzleKind; seq: number; browser?: BrowserKey } | null>(null);
  const launchSeq = useRef(0);
  const lastKindRef = useRef<PuzzleKind | null>(null);
  const unitMode = screen === "shift" ? "pc" : "room";

  const [, force] = useReducer((x: number) => x + 1, 0);
  const clockRef = useRef<ClockState>(initClock(r0.timeLeft));
  const live = useRef({ run, meta, unitMode: unitMode as "room" | "pc", screen: screen as "menu" | "room" | "shift", endRun: (_why: string) => {} });
  const timeUpSent = useRef(false);
  const progressResetRef = useRef(false);
  const [timeUp, setTimeUp] = useState(0);
  const [introSeq, setIntroSeq] = useState(0);
  const introRef = useRef<ClockIntro | null>(introSeq > 0 ? { t: 0, off: false } : null);
  const summaryRef = useRef<Summary | null>(null);
  const greetingPausedRef = useRef(false);
  const overridePausedRef = useRef(false);
  const headStartPausedRef = useRef(false);
  const lastSig = useRef<string | null>(null);

  useEffect(() => {
    if (screen !== "shift") {
      greetingPausedRef.current = false;
      overridePausedRef.current = false;
      headStartPausedRef.current = false;
    }
  }, [screen]);

  // New-run clock intro: display-only override (limit, 3 blinks, fast rewind); the real clock stays paused meanwhile.
  useEffect(() => {
    if (introSeq === 0) return;
    const BLINK = 360;
    const BLINKS = 3;
    const REWIND = 1300;
    const start = performance.now();
    introRef.current = { t: 0, off: false };
    let raf = 0;
    const step = (now: number) => {
      const e = now - start;
      if (e < BLINK * 2 * BLINKS) {
        introRef.current = { t: 0, off: e % (BLINK * 2) < BLINK };
      } else if (e < BLINK * 2 * BLINKS + REWIND) {
        const k = (e - BLINK * 2 * BLINKS) / REWIND;
        const eased = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        introRef.current = { t: SHIFT_UNITS * eased, off: false };
      } else {
        introRef.current = null;
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      introRef.current = null;
    };
  }, [introSeq]);

  // One shared clock: paused in the office and shop, ticking in real seconds only inside the computer.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      if (!summaryRef.current) {
        const { perks } = live.current.run;
        const pc = live.current.unitMode === "pc";
        const rate = (pc && has(perks, "overclock") ? 2 : 1) * runClockSpeed(perks);
        if (live.current.screen === "shift" && introRef.current) {
          // real clock paused while the intro plays
        } else if (live.current.screen === "shift" && !greetingPausedRef.current && !overridePausedRef.current && !headStartPausedRef.current) clockRef.current = tickClock(clockRef.current, dt, rate, perks, live.current.unitMode);
        else if (clockRef.current.flash > 0) clockRef.current = { ...clockRef.current, flash: Math.max(0, clockRef.current.flash - dt) };
        if (clockRef.current.t <= 0) {
          if (live.current.screen === "shift") {
            if (!timeUpSent.current) {
              timeUpSent.current = true;
              setTimeUp((n) => n + 1);
            }
          } else live.current.endRun(tr("ВРЕМЯ ВЫШЛО", "TIME EXPIRED"));
        }
      }
      const l = live.current;
      const intro = introRef.current;
      const sig = [
        fmtClock(clockRef.current.t, l.run.perks, l.unitMode).text,
        clockRef.current.flash > 0,
        clockRef.current.label,
        intro ? `${fmtClock(intro.t, [], l.unitMode).text}|${intro.off}` : "-",
        l.screen,
      ].join("§");
      if (sig !== lastSig.current) {
        lastSig.current = sig;
        force();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const persist = () => !progressResetRef.current && save(live.current.meta, { ...live.current.run, timeLeft: clockRef.current.t });
    const timer = setInterval(persist, 1000);
    window.addEventListener("beforeunload", persist);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
      window.removeEventListener("beforeunload", persist);
    };
  }, []);

  useEffect(() => {
    const offUnlock = installAudioUnlock();
    const offAmbient = startOfficeAmbient();
    return () => {
      offUnlock();
      offAmbient();
    };
  }, []);

  useEffect(() => {
    registerSettingsOpener(() => setSettingsOpen(true));
    return () => registerSettingsOpener(null);
  }, []);

  useEffect(() => {
    setMusicMode(screen === "shift" ? "puzzles" : "office");
  }, [screen]);

  const overriddenCount = NEW_KINDS.filter((k) => ((meta.jumperLevels || {})[k] ?? 0) >= MAX_JUMPERS_PER_PUZZLE || (meta.overriddenKinds || []).includes(k)).length;
  const allOverridden = overriddenCount === NEW_KINDS.length;

  const [puzzleOverride, setPuzzleOverride] = useState(false);

  useEffect(() => {
    setFinaleMusic(screen === "shift" && (allOverridden || puzzleOverride));
  }, [screen, allOverridden, puzzleOverride]);

  useEffect(() => () => setFinaleMusic(false), []);

  useEffect(() => {
    setMeta((m) => (run.credits > (m.bestCredits ?? 0) ? { ...m, bestCredits: run.credits } : m));
  }, [run.credits]);

  useEffect(() => {
    if (!progressResetRef.current) save(meta, { ...run, timeLeft: clockRef.current.t });
  }, [meta, run]);

  const endRun = (reason: string) => {
    const { run: r, meta: m } = live.current;
    if (summaryRef.current) return;
    playFeedback("alarm");
    timeUpSent.current = false;
    greetingPausedRef.current = false;
    const unlock = UNLOCK_ORDER.find((p) => !isPerkDisabled(p) && !m.unlockedPerks.includes(p)) ?? null;
    const unlockedPerks = unlock ? [...m.unlockedPerks, unlock] : m.unlockedPerks;
    const sum: Summary = { reason, day: r.day, totalEarned: r.totalEarned, solvedTotal: r.solvedTotal, peakMult: r.peakMult, unlock };
    summaryRef.current = sum;
    setSummary(sum);
    setMeta({
      ...m,
      runs: m.runs + 1,
      bestDay: Math.max(m.bestDay, r.day),
      bestEarned: Math.max(m.bestEarned, r.totalEarned),
      bestMult: Math.max(m.bestMult, r.peakMult),
      unlockedPerks,
      lastUnlock: unlock,
    });
    const fresh = newRun(unlockedPerks, undefined, panelsUnscrewed(m));
    clockRef.current = initClock(fresh.timeLeft);
    setRun(fresh);
    setShopOpen(false);
    setNotice("");
    setDebugLaunch(null);
    setScreen("room");
  };

  const completeAct1 = () => {
    const { run: r, meta: m } = live.current;
    timeUpSent.current = false;
    greetingPausedRef.current = false;
    overridePausedRef.current = false;
    headStartPausedRef.current = false;
    setMeta({
      ...m,
      runs: m.runs + 1,
      bestDay: Math.max(m.bestDay, r.day),
      bestEarned: Math.max(m.bestEarned, r.totalEarned),
      bestMult: Math.max(m.bestMult, r.peakMult),
    });
    const fresh = newRun(m.unlockedPerks, undefined, panelsUnscrewed(m));
    clockRef.current = initClock(fresh.timeLeft);
    setRun(fresh);
    setShopOpen(false);
    setNotice("");
    setDebugLaunch(null);
    setScreen("room");
    setAct1Victory(true);
  };

  const startNewShift = () => {
    summaryRef.current = null;
    greetingPausedRef.current = false;
    introRef.current = { t: 0, off: false };
    setIntroSeq((n) => n + 1);
    setSummary(null);
  };

  const hasSave = started || hasProgress(meta, run, decor, manual);

  const playIntro = () => {
    introRef.current = { t: 0, off: false };
    setIntroSeq((n) => n + 1);
  };

  const enterOffice = () => {
    if (!hasSave) playIntro();
    markStarted();
    setStarted(true);
    setShopOpen(false);
    setNotice("");
    setDebugLaunch(null);
    setScreen("room");
  };

  const newGame = () => {
    clearProgressKeys();
    const freshMeta = emptyMeta();
    const freshDecor = loadDecor();
    const freshRun = newRun(undefined, freshDecor);
    timeUpSent.current = false;
    summaryRef.current = null;
    greetingPausedRef.current = false;
    overridePausedRef.current = false;
    headStartPausedRef.current = false;
    live.current.meta = freshMeta;
    live.current.run = freshRun;
    clockRef.current = initClock(freshRun.timeLeft);
    setMeta(freshMeta);
    setRun(freshRun);
    setDecor(freshDecor);
    setManual(loadManual());
    setMods(loadMods());
    setSummary(null);
    setAct1Victory(false);
    playIntro();
    markStarted();
    setStarted(true);
    setShopOpen(false);
    setNotice("");
    setDebugLaunch(null);
    setScreen("room");
  };

  /** Pays a solved puzzle; the Day is only closed by the exit arrow once the plan is met. */
  const onSolve = (gain: number, mult: number) => {
    const r = live.current.run;
    playFeedback("stampApprove");
    const next: RunState = { ...r, credits: r.credits + gain, totalEarned: r.totalEarned + gain, dayEarned: r.dayEarned + gain, daySolved: r.daySolved + 1, solvedTotal: r.solvedTotal + 1, peakMult: Math.max(r.peakMult, mult) };
    live.current.run = next;
    setRun(next);
  };

  const closeDay = () => {
    const r = live.current.run;
    const target = dayTarget(r.day);
    const bank = shiftBank(r.dayEarned, r.daySolved, target);
    const otBonus = Math.max(0, bank - r.dayEarned);
    const clean = r.dayMistakes === 0 && r.daySolved >= target;
    const bonus = clean ? dayCleanBonus(r.day, r.perks) : 0;
    const rent = dayRent(r.day);
    const afterBonus = r.credits + otBonus + bonus;
    if (afterBonus < rent) {
      live.current.endRun(tr(`НЕ ХВАТИЛО КРЕДИТОВ · ДЕНЬ ${r.day}`, `INSUFFICIENT CREDITS · DAY ${r.day}`));
      return;
    }
    playFeedback("fanfare");
    const nextPerks = r.perks.filter((id) => !isOneUse(id));
    const nextCredits = afterBonus - rent;
    const shop = makeShop(nextPerks, r.tools, live.current.meta.unlockedPerks, r.overtimeStacks, nextCredits, panelsUnscrewed(live.current.meta));
    setRun({ ...r, credits: nextCredits, totalEarned: r.totalEarned + otBonus + bonus, perks: nextPerks, day: r.day + 1, dayEarned: 0, daySolved: 0, dayMistakes: 0, rerolls: 0, offers: shop.offers, contraband: shop.contraband, sold: [] });
    const otMult = overtimeMult(r.daySolved, target);
    setNotice(tr(
      `ДЕНЬ ${r.day} ЗАКРЫТ · СМЕНА +${r.dayEarned}${otBonus > 0 ? ` · ОВЕРТАЙМ +${otBonus} (×${otMult})` : ""}${bonus ? ` · ЧИСТО +${bonus}` : ""}`,
      `DAY ${r.day} CLOSED · SHIFT +${r.dayEarned}${otBonus > 0 ? ` · OVERTIME +${otBonus} (×${otMult})` : ""}${bonus ? ` · CLEAN +${bonus}` : ""}`,
    ));
    setDebugLaunch(null);
    if (r.dayEarned > 0) setOfficeBlink((k) => k + 1);
    setScreen("room");
  };

  // Perks that change the time itself rewrite the remaining time once, on purchase.
  const bendClock = (id: PerkId) => {
    const c = clockRef.current;
    if (id === "flip6") {
      const e = elapsedOf(c.t);
      const mins = transformNumber(Math.floor(e / 60), [...run.perks, id]);
      const newElapsed = mins * 60 + (e % 60);
      clockRef.current = { ...c, t: Math.min(SHIFT_UNITS, Math.max(0, SHIFT_UNITS - newElapsed)) };
    }
  };

  const buy = (o: Offer, _cost: number) => {
    const info = priceInfo(offerBase(o, run.perks, run.overtimeStacks), run.perks);
    if (info.invalid) return;
    const charged = info.cost;
    const isOvertime = o.kind === "perk" && o.id === "overtime";
    const overtimeOwned = isOvertime && run.perks.includes("overtime");
    if (run.credits < charged || run.sold.includes(o.key)) return;
    let { perks, tools } = run;
    let credits = run.credits - charged;
    let newStacks = run.overtimeStacks;
    let skips = run.skips;
    let keepOnShelf = false;
    playFeedback(o.kind === "perk" ? "buyCash" : "stamp");
    if (o.kind === "perk") {
      if (isOvertime) {
        newStacks = overtimeStacks(perks, run.overtimeStacks) + 1;
        keepOnShelf = newStacks < MAX_OVERTIME_STACKS;
        if (!overtimeOwned) perks = [...perks, "overtime"];
      } else if (o.id === "intern") {
        skips += 1;
      } else {
        perks = [...perks, o.id as PerkId];
      }
      credits = convertBalance(credits, perks, o.id as PerkId);
      bendClock(o.id as PerkId);
      setMeta((m) => ({ ...m, perksSeen: m.perksSeen.includes(o.id as PerkId) ? m.perksSeen : [...m.perksSeen, o.id as PerkId] }));
    } else if (o.kind === "tool") {
      tools = [...tools, o.id as ToolId];
    } else {
      setMeta((m) => ({ ...m, manualFound: true, clue: "404180" }));
    }
    setRun({ ...run, mistakes: o.id === "negerr" ? run.mistakes - 1 : run.mistakes, credits, skips, perks, tools, overtimeStacks: newStacks, sold: keepOnShelf ? run.sold : [...run.sold, o.key] });
  };

  const buyShopJumper = (_cost?: number) => {
    const bought = live.current.meta.shopJumpersBought ?? 0;
    if (bought >= SHOP_JUMPER_PRICES.length) return;
    const info = priceInfo(SHOP_JUMPER_PRICES[bought], run.perks);
    if (info.invalid || run.credits < info.cost) return;
    playFeedback("buyCash");
    setRun({ ...run, credits: run.credits - info.cost });
    const next: Meta = { ...live.current.meta, shopJumpersBought: bought + 1, freeJumpers: (live.current.meta.freeJumpers ?? 0) + 1 };
    live.current.meta = next;
    setMeta(next);
  };

  const buyDecor = (id: DecorId) => {
    const item = DECOR_ITEMS.find((d) => d.id === id);
    if (!item || decor.includes(id) || run.credits < item.price) return false;
    playFeedback("buyCash");
    const next = [...decor, id];
    setDecor(next);
    saveDecor(next);
    const nextRun = { ...run, credits: run.credits - item.price };
    live.current.run = nextRun;
    setRun(nextRun);
    return true;
  };

  const buyManual = (id: ManualPageId) => {
    const page = MANUAL_PAGES.find((p) => p.id === id);
    if (!page || !decor.includes("notes-board") || manual.includes(id) || run.credits < page.price) return false;
    playFeedback("buyCash");
    const next = [...manual, id];
    setManual(next);
    saveManual(next);
    const nextRun = { ...run, credits: run.credits - page.price };
    live.current.run = nextRun;
    setRun(nextRun);
    return true;
  };

  const applyJumperLevels = (levels: Partial<Record<PuzzleKind, number>>, extra: Partial<Meta> = {}) => {
    const nextMeta: Meta = { ...live.current.meta, ...extra, jumperLevels: levels, overriddenKinds: (Object.keys(levels) as PuzzleKind[]).filter((k) => (levels[k] ?? 0) >= MAX_JUMPERS_PER_PUZZLE) };
    live.current.meta = nextMeta;
    setMeta(nextMeta);
  };

  const installJumperOn = (kind: PuzzleKind) => {
    const free = live.current.meta.freeJumpers ?? 0;
    if (free <= 0) return;
    const curLevel = live.current.meta.jumperLevels?.[kind] ?? 0;
    if (curLevel >= MAX_JUMPERS_PER_PUZZLE) return;
    playFeedback("keypad");
    applyJumperLevels({ ...(live.current.meta.jumperLevels || {}), [kind]: curLevel + 1 }, { freeJumpers: free - 1 });
  };

  const moveJumper = (from: PuzzleKind, to: PuzzleKind) => {
    const levels = live.current.meta.jumperLevels || {};
    const fromLevel = levels[from] ?? 0;
    const toLevel = levels[to] ?? 0;
    if (from === to || fromLevel <= 0 || toLevel >= MAX_JUMPERS_PER_PUZZLE) return;
    playFeedback("toggle");
    applyJumperLevels({ ...levels, [from]: fromLevel - 1, [to]: toLevel + 1 });
  };

  const markPanelUnscrewed = (flag: "servicePanelUnscrewed" | "shopPanelUnscrewed") => {
    if (live.current.meta[flag]) return;
    const next: Meta = { ...live.current.meta, [flag]: true };
    live.current.meta = next;
    setMeta(next);
  };

  const takeServiceJumper = () => {
    if (live.current.meta.serviceJumperTaken) return;
    playFeedback("unlock");
    const nextMeta: Meta = { ...live.current.meta, serviceJumperTaken: true, freeJumpers: (live.current.meta.freeJumpers ?? 0) + 2 };
    live.current.meta = nextMeta;
    setMeta(nextMeta);
  };

  const takeIntercomJumper = () => {
    if (live.current.meta.intercomJumperTaken) return;
    playFeedback("unlock");
    const nextMeta: Meta = { ...live.current.meta, intercomJumperTaken: true, freeJumpers: (live.current.meta.freeJumpers ?? 0) + 2 };
    live.current.meta = nextMeta;
    setMeta(nextMeta);
  };

  const takeVentJumper = () => {
    if (live.current.meta.ventJumperTaken) return;
    playFeedback("unlock");
    const nextMeta: Meta = { ...live.current.meta, ventJumperTaken: true, freeJumpers: (live.current.meta.freeJumpers ?? 0) + 2 };
    live.current.meta = nextMeta;
    setMeta(nextMeta);
  };

  const takeTeletypeJumper = () => {
    if (live.current.meta.teletypeJumperTaken) return;
    playFeedback("unlock");
    const nextMeta: Meta = { ...live.current.meta, teletypeJumperTaken: true, freeJumpers: (live.current.meta.freeJumpers ?? 0) + 1 };
    live.current.meta = nextMeta;
    setMeta(nextMeta);
  };

  const takeCctvJumper = () => {
    if (live.current.meta.cctvJumperTaken) return;
    playFeedback("unlock");
    const nextMeta: Meta = { ...live.current.meta, cctvJumperTaken: true, freeJumpers: (live.current.meta.freeJumpers ?? 0) + 1 };
    live.current.meta = nextMeta;
    setMeta(nextMeta);
  };

  const takeTimelockJumper = (propId: TimelockPropId) => {
    const lock = TIMELOCKS[propId];
    if (live.current.meta[lock.flag]) return;
    playFeedback("unlock");
    const nextMeta: Meta = { ...live.current.meta, [lock.flag]: true, freeJumpers: (live.current.meta.freeJumpers ?? 0) + lock.reward };
    live.current.meta = nextMeta;
    setMeta(nextMeta);
  };

  const rerollShop = () => {
    const cost = rerollCost(run.rerolls ?? 0, run.perks);
    if (run.credits < cost) return;
    const nextCredits = run.credits - cost;
    const shop = makeShop(run.perks, run.tools, meta.unlockedPerks, run.overtimeStacks, nextCredits, panelsUnscrewed(meta));
    playFeedback("notePaper");
    setRun({ ...run, credits: nextCredits, rerolls: (run.rerolls ?? 0) + 1, offers: shop.offers, sold: run.sold.filter((k) => run.contraband.some((c) => c.key === k)) });
  };

  const sellPerk = (id: PerkId) => {
    if (isOneUse(id) || !run.perks.includes(id)) return;
    playFeedback("objectClick");
    setRun({ ...run, perks: run.perks.filter((p) => p !== id), ...(id === "overtime" ? { overtimeStacks: 0 } : {}), credits: run.credits + perkSellValue(id) });
  };

  live.current = { run, meta, unitMode, screen, endRun };

  const finaleMods = (() => {
    const base = effectiveMods(run.day, mods, run.modSeed ?? 1, puzzlePool);
    const levels = meta.jumperLevels || {};
    const overridden = meta.overriddenKinds || [];
    const allOv = NEW_KINDS.every((k) => (levels[k] ?? 0) >= MAX_JUMPERS_PER_PUZZLE || overridden.includes(k));
    return allOv ? { ...base, memory: true, babel: true } : base;
  })();

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0f1113] text-[#e9e6da]">
      <div className="relative min-h-0 flex-1">
      {screen === "menu" ? (
        <MainMenu
          hasSave={hasSave}
          onContinue={enterOffice}
          onNewGame={newGame}
          onSettings={() => setSettingsOpen(true)}
        />
      ) : screen === "room" ? (
        <OfficeRoom
          puzzlePool={puzzlePool}
          run={run}
          clock={clockRef.current}
          clockIntro={introRef.current}
          overriddenCount={overriddenCount}
          onMainMenu={() => setScreen("menu")}
          meta={meta}
          notice={notice}
          creditsBlink={officeBlink}
          decor={decor}
          onBuyDecor={buyDecor}
          manual={manual}
          onBuyManual={buyManual}
          onComputer={() => {
            setNotice("");
            setDebugLaunch(null);
            setScreen("shift");
          }}
          onShop={() => setShopOpen(true)}
          onInstallJumper={installJumperOn}
          onMoveJumper={moveJumper}
          onTakeServiceJumper={takeServiceJumper}
          onServicePanelUnscrewed={() => markPanelUnscrewed("servicePanelUnscrewed")}
          onTakeIntercomJumper={takeIntercomJumper}
          onTakeVentJumper={takeVentJumper}
          onTakeTeletypeJumper={takeTeletypeJumper}
          onTakeCctvJumper={takeCctvJumper}
          onTakeTimelockJumper={takeTimelockJumper}
        />
      ) : (
        <ShiftView
          run={run}
          decor={decor}
          clock={clockRef.current}
          clockIntro={introRef.current}
          mods={finaleMods}
          onPenalty={(sec) => (clockRef.current = { ...clockRef.current, t: Math.max(0, clockRef.current.t - sec) })}
          onSolve={onSolve}
          onSkip={() => {
            playFeedback("toggle");
            setRun((r) => { const next = { ...r, skips: r.skips - 1 }; live.current.run = next; return next; });
          }}
          onMistake={(opts) => {
            playFeedback("mistake");
            setRun((r) => { const next = { ...r, mistakes: r.mistakes + 1, dayMistakes: opts?.keepClean ? r.dayMistakes : r.dayMistakes + 1 }; live.current.run = next; return next; });
          }}
          onDeath={endRun}
          onConsumePerk={(id) => setRun((r) => { const next = { ...r, perks: r.perks.filter((p) => p !== id) }; live.current.run = next; return next; })}
          onExit={closeDay}
          avoidKind={lastKindRef.current}
          onKind={(k) => { lastKindRef.current = k; }}
          forcedLaunch={debugLaunch}
          puzzlePool={puzzlePool}
          timeUp={timeUp}
          onGreetingChange={(active) => { greetingPausedRef.current = active; }}
          onOverrideChange={(active) => { overridePausedRef.current = active; setPuzzleOverride(active); }}
          onHeadStartChange={(active) => { headStartPausedRef.current = active; }}
          onAct1Complete={completeAct1}
          overriddenKinds={meta.overriddenKinds || []}
          jumperLevels={meta.jumperLevels || {}}
        />
      )}
      {shopOpen && <ShopView run={run} decor={decor} meta={meta} clock={clockRef.current} clockIntro={introRef.current} onBuy={buy} onReroll={rerollShop} onBuyShopJumper={buyShopJumper} onPanelUnscrewed={() => markPanelUnscrewed("shopPanelUnscrewed")} onSellPerk={sellPerk} onClose={() => setShopOpen(false)} />}
      {summary && <RunSummary summary={summary} onNew={startNewShift} />}
      </div>
      {settingsOpen && (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          onDebug={() => {
            setSettingsOpen(false);
            setDebugOpen(true);
          }}
          onMainMenu={
            screen === "menu"
              ? undefined
              : () => {
                  setSettingsOpen(false);
                  summaryRef.current = null;
                  setSummary(null);
                  setShopOpen(false);
                  setDebugLaunch(null);
                  setScreen("menu");
                }
          }
        />
      )}
      {summary && <SettingsButton onClick={() => setSettingsOpen(true)} className="max-sm:!left-2 max-sm:!right-auto max-sm:!top-[calc(env(safe-area-inset-top,0px)+12px)] max-sm:!h-7 max-sm:!w-7" />}
      {act1Victory && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] px-6 text-center font-mono">
          <div>
            <h1 className="text-xl font-black tracking-[0.2em] text-[#f4f1ea] sm:text-2xl">{tr("АКТ 1 - ЗАВЕРШЕНО", "ACT 1 - COMPLETE")}</h1>
            <p className="mt-4 text-sm font-bold tracking-[0.25em] text-[#ff7a18] sm:text-base">{tr("ПОЗДРАВЛЯЕМ", "CONGRATULATIONS")}</p>
          </div>
          <button
            type="button"
            onClick={() => setAct1Victory(false)}
            className="mt-12 border border-[#30353b] bg-[#0f1113] px-5 py-2 text-xs font-bold tracking-widest text-[#868e96] hover:border-[#ff7a18] hover:text-[#f4f1ea]"
          >
            {tr("В ОФИС", "TO OFFICE")}
          </button>
        </div>
      )}
      <button type="button" onClick={() => setDebugOpen((v) => !v)} className="fixed left-2 top-2 z-40 hidden h-7 items-center border-2 border-[#30353b] bg-[#14171a] px-2 font-mono text-[10px] font-bold text-[#868e96] sm:inline-flex">{tr("ДЕБАГ", "DEBUG")}</button>
      <DebugPanel
        onResetProgress={() => {
          progressResetRef.current = true;
          clearProgressKeys();
          window.location.reload();
        }}
        elapsedSec={elapsedOf(clockRef.current.t)}
        onClockDelta={(elapsedDeltaSec) => {
          const t = Math.min(SHIFT_UNITS, Math.max(0, clockRef.current.t - elapsedDeltaSec));
          clockRef.current = { ...clockRef.current, t, lastWhole: Math.floor(elapsedOf(t)), flash: 0, label: "" };
          if (t > 0) timeUpSent.current = false;
          save(live.current.meta, { ...live.current.run, timeLeft: t });
          force();
        }}
        puzzlePool={puzzlePool}
        onTogglePuzzlePool={() =>
          setPuzzlePool((p) => {
            const next = p === "classic" ? "new" : "classic";
            savePuzzlePool(next);
            return next;
          })
        }
        open={debugOpen}
        onLaunchPuzzle={(kind) => {
          if (summary) return;
          setDebugOpen(false);
          setShopOpen(false);
          setNotice("");
          setDebugLaunch({ kind, seq: ++launchSeq.current });
          setScreen("shift");
        }}
        onLaunchBrowser={(browser) => {
          if (summary) return;
          setDebugOpen(false);
          setShopOpen(false);
          setNotice("");
          setDebugLaunch({ kind: "yes-no", seq: ++launchSeq.current, browser });
          setScreen("shift");
        }}
        onClose={() => setDebugOpen(false)}
        onHome={() => {
          setDebugOpen(false);
          setShopOpen(false);
          setDebugLaunch(null);
          setScreen("room");
        }}
        perks={run.perks}
        tools={run.tools}
        overriddenCount={overriddenCount}
        overrideTotal={NEW_KINDS.length}
        onResetOverrides={() => setMeta((m) => { const next = { ...m, overriddenKinds: [], jumperLevels: {} }; live.current.meta = next; return next; })}
        jumpers={meta.freeJumpers ?? 0}
        onAddJumper={() => { const next: Meta = { ...live.current.meta, freeJumpers: (live.current.meta.freeJumpers ?? 0) + 1 }; live.current.meta = next; setMeta(next); }}
        onTogglePerk={(id) => setRun((r) => {
          const owned = r.perks.includes(id);
          const perks = owned ? r.perks.filter((p) => p !== id) : [...r.perks, id];
          const next = { ...r, perks, ...(id === "overtime" ? { overtimeStacks: owned ? 0 : 1 } : {}) };
          live.current.run = next;
          return next;
        })}
        onToggleTool={(id) => setRun((r) => {
          const next = { ...r, tools: r.tools.includes(id) ? r.tools.filter((t) => t !== id) : [...r.tools, id] };
          live.current.run = next;
          return next;
        })}
        mods={mods}
        credits={run.credits}
        onCreditsDelta={(d) => setRun((r) => ({ ...r, credits: Math.max(0, r.credits + d) }))}
        onChange={(m) => {
          saveMods(m);
          setMods(m);
        }}
      />
    </div>
  );
}
