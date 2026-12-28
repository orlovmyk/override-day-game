import { type ClockState } from "../game/clock";
import { ClockHeader, type ClockIntro } from "./ClockHeader";
import { InlineMainMenuButton, InlineSettingsButton } from "./SettingsModal";
import { MultBadge } from "./MultBadge";
import { calcBaseSolve, calcMultiplier, has, dayTarget, fmtMult, isOneUse, isPerkDisabled, overtimeCap, overtimeStacks, perkDef, PERKS, TOOLS, toolDef } from "../game/perks";
import { useShake } from "../game/useShake";
import { MarqueeText } from "./MarqueeText";
import { PlanPips } from "./PlanPips";
import type { Meta, PuzzleKind, PuzzlePool, RunState } from "../game/types";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { playFeedback, playSfx, type SfxKind } from "../audio/sfx";
import { OfficeWindow } from "./OfficeWindow";
import { CeilingLamps } from "./CeilingLamps";
import { LeftWallDoor } from "./LeftWallDoor";
import { SevenSeg } from "./SevenSeg";
import { CreditIcon } from "./CreditIcon";
import { SkipTokens } from "./SkipTokens";
import { dayMod } from "../game/mods";
import { ServicePanel, ServicePlate } from "./ServicePanel";
import { BreakerBoxModal } from "./BreakerBoxModal";
import { KINDS, NEW_KINDS } from "../puzzles/generate";
import { CatalogModal } from "./CatalogModal";
import { TeletypeModal } from "./TeletypeModal";
import { CctvModal } from "./CctvModal";
import { IntercomModal } from "./IntercomModal";
import { FoldersModal } from "./FoldersModal";
import { VentModal } from "./VentModal";
import { TvModal } from "./TvModal";
// import { UnlockBoardSvg } from "./UnlockBoardSvg";
import { DECOR_ITEMS, decorBaseBonus, decorMistakeBonus, decorMultBonus, type DecorId } from "../game/decor";
import { AmbientPropSvg, isAmbientPropId, type AmbientPropId } from "./AmbientProps";
import { MANUAL_PAGES, type ManualPageId } from "../game/manual";
import { elapsedOf } from "../game/clock";
import { TIMELOCKS, isTimelockProp, type TimelockPropId } from "../game/timelocks";
import { getLang, tr } from "../game/i18n";
import { asset } from "../game/asset";

const OVERRIDE_MEMORY_WORDS_RU = ["ПАМЯТЬ", "ЗАБУДЬ", "ВЫХОД", "КТО ТЫ", "ПОВТОР"] as const;
const OVERRIDE_MEMORY_WORDS_EN = ["MEMORY", "FORGET", "EXIT", "WHO ARE YOU", "REPEAT"] as const;
const overrideMemoryWords = (): readonly string[] => (getLang() === "ru" ? OVERRIDE_MEMORY_WORDS_RU : OVERRIDE_MEMORY_WORDS_EN);
const OVERRIDE_BABEL_WORDS = ["覆盖", "記憶", "出口", "망각", "العودة", "ซ้ำ", "ΔΕΛΤΙΟ"] as const;

interface Props {
  overriddenCount?: number;
  onMainMenu?: () => void;
  puzzlePool?: PuzzlePool;
  run: RunState;
  clock: ClockState;
  clockIntro?: ClockIntro | null;
  meta: Meta;
  notice: string;
  creditsBlink?: number;
  decor: DecorId[];
  onBuyDecor: (id: DecorId) => boolean;
  manual: ManualPageId[];
  onBuyManual: (id: ManualPageId) => boolean;
  onComputer: () => void;
  onShop: () => void;
  onInstallJumper: (kind: PuzzleKind) => void;
  onMoveJumper: (from: PuzzleKind, to: PuzzleKind) => void;
  onTakeServiceJumper: () => void;
  onServicePanelUnscrewed: () => void;
  onTakeIntercomJumper: () => void;
  onTakeVentJumper: () => void;
  onTakeTeletypeJumper: () => void;
  onTakeCctvJumper: () => void;
  onTakeTimelockJumper: (propId: TimelockPropId) => void;
}

const fixedDecor = () => [
  { src: asset("/props/wall-vent.svg"), left: 82.812, top: 59.861, w: 5, label: tr("вентиляционная решётка", "ventilation grille") },
];

const decorLabels = (): Partial<Record<DecorId, string>> => ({
  ficus: tr("фикус", "ficus"),
  tv: tr("телевизор", "TV"),
  "reel-dictaphone": tr("диктофон", "dictaphone"),
  "breaker-box": tr("электрощиток", "electrical panel"),
});

const PLAIN_DECOR: DecorId[] = ["breaker-box", "reel-dictaphone"];

// function UnlockBoard({ unlocked }: { unlocked: string[] }) {
//   const enabled = PERKS.filter((p) => !p.disabled);
//   const count = unlocked.filter((id) => !isPerkDisabled(id)).length;
//   const all = count >= enabled.length;
//   return (
//     <div
//       aria-label={`Доска анлоков: ${count} из ${enabled.length}`}
//       className="pointer-events-none absolute"
//       style={{ left: "3.5%", top: "44%", width: "10%", boxShadow: "none" }}
//     >
//       <UnlockBoardSvg cells={enabled.map((p) => unlocked.includes(p.id))} all={all} />
//     </div>
//   );
// }

const NOTE_SLOTS = [
  { x: 94, y: 32, rot: -2, pin: "#A62626" },
  { x: 198, y: 32, rot: 1.5, pin: "#D95B26" },
  { x: 302, y: 32, rot: -1.5, pin: "#D4A024" },
  { x: 146, y: 140, rot: 2, pin: "#2E8EA8" },
  { x: 250, y: 140, rot: -2, pin: "#7C5CD6" },
];
const NOTE_W = 84;
const NOTE_H = 88;

const TEAR_BAND = 6;
const HEAD_H = 72;
const STRIP_H = 68;
const SHEET_H = HEAD_H + 5 * (STRIP_H - TEAR_BAND);
const RULE_STEP = 16;

/** Shared tear polylines: tooth depth in px (0..TEAR_BAND) sampled evenly across the width. */
const TEAR_H_1 = [2, 4, 1, 5, 3, 6, 2, 4, 0, 3, 5, 1, 4, 6, 2, 5, 3, 1];
const TEAR_1_2 = [3, 1, 5, 2, 6, 4, 1, 3, 5, 0, 4, 2, 6, 3, 5, 1, 4, 2];
const TEAR_2_3 = [5, 2, 4, 6, 1, 3, 5, 2, 0, 4, 6, 3, 1, 5, 2, 4, 6, 3];
const TEAR_3_4 = [1, 4, 6, 2, 5, 3, 0, 4, 2, 6, 3, 5, 1, 4, 2, 6, 3, 5];
const TEAR_4_5 = [4, 2, 5, 1, 3, 6, 4, 2, 5, 0, 3, 6, 2, 4, 1, 5, 3, 2];
const TEARS = [TEAR_H_1, TEAR_1_2, TEAR_2_3, TEAR_3_4, TEAR_4_5];

const pct = (i: number, n: number) => `${((i * 100) / (n - 1)).toFixed(2)}%`;

/** Clip-path for a strip: top edge follows `top` (or is straight), bottom edge follows `bottom` (or is straight). */
function tearPolygon(top: number[] | null, bottom: number[] | null): string {
  const pts: string[] = [];
  if (top) top.forEach((t, i) => pts.push(`${pct(i, top.length)} ${t}px`));
  else pts.push("0% 0px", "100% 0px");
  if (bottom) [...bottom].map((t, i) => `${pct(i, bottom.length)} calc(100% - ${TEAR_BAND - t}px)`).reverse().forEach((p) => pts.push(p));
  else pts.push("100% 100%", "0% 100%");
  return `polygon(${pts.join(", ")})`;
}

/** Aged yellow paper; ruled lines are aligned to the whole sheet via `top` (strip offset in px). */
function sheetPaper(top: number, clip: string): CSSProperties {
  return {
    clipPath: clip,
    backgroundColor: "#edd98b",
    backgroundImage: [
      "linear-gradient(90deg, transparent 29px, rgba(175, 70, 55, 0.22) 29px, rgba(175, 70, 55, 0.22) 31px, transparent 31px)",
      "linear-gradient(90deg, rgba(150, 115, 50, 0.22) 0, transparent 8px, transparent calc(100% - 8px), rgba(150, 115, 50, 0.22) 100%)",
      `linear-gradient(180deg, transparent ${RULE_STEP - 1}px, rgba(120, 100, 60, 0.16) ${RULE_STEP - 1}px)`,
      "linear-gradient(180deg, #f3e3a3, #edd98b)",
    ].join(", "),
    backgroundSize: `100% 100%, 100% 100%, 100% ${RULE_STEP}px, 100% 100%`,
    backgroundPosition: `0 0, 0 0, 0 ${-top}px, 0 0`,
  };
}

/** Deterministic torn scrap outline for a pinned note. */
function scrapPoints(x: number, y: number, w: number, h: number, seed: number): string {
  const r = (k: number) => {
    const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const pts: string[] = [];
  let k = 0;
  const teeth = 9;
  for (let i = 0; i <= teeth; i++) pts.push(`${(x + (w * i) / teeth).toFixed(1)},${(y + r(k++) * 2.2).toFixed(1)}`);
  for (let i = 1; i < 5; i++) pts.push(`${(x + w - r(k++) * 2).toFixed(1)},${(y + (h * i) / 5).toFixed(1)}`);
  for (let i = teeth; i >= 0; i--) pts.push(`${(x + (w * i) / teeth).toFixed(1)},${(y + h - r(k++) * 4.5).toFixed(1)}`);
  for (let i = 4; i >= 1; i--) pts.push(`${(x + r(k++) * 2).toFixed(1)},${(y + (h * i) / 5).toFixed(1)}`);
  return pts.join(" ");
}

/** Cork board under the window: purchased manual pages show up as pinned notes. */
function NotesBoard({ manual, onOpen }: { manual: ManualPageId[]; onOpen: () => void }) {
  return (
    <button
      type="button"
      aria-label={tr("Руководство новичка", "Beginner's Manual")}
      onClick={onOpen}
      className="office-hot absolute"
      style={{ left: "45.25%", top: "42%", width: "9.5%", boxShadow: "none", filter: "none" }}
    >
      <svg viewBox="0 0 480 304" className="block h-auto w-full" aria-hidden="true">
        <defs>
          <linearGradient id="nb-frame" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#454B52" />
            <stop offset="50%" stopColor="#353A40" />
            <stop offset="100%" stopColor="#262A30" />
          </linearGradient>
          <linearGradient id="nb-cork" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A8926F" />
            <stop offset="35%" stopColor="#9B8666" />
            <stop offset="70%" stopColor="#867353" />
            <stop offset="100%" stopColor="#6F5F45" />
          </linearGradient>
          <linearGradient id="nb-recess" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#15181C" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#15181C" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="nb-plate" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B8BDC2" />
            <stop offset="50%" stopColor="#A6ACB2" />
            <stop offset="100%" stopColor="#90969E" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="478" height="302" rx="8" fill="url(#nb-frame)" stroke="#15181C" strokeWidth="2" />
        <line x1="10" y1="3.2" x2="470" y2="3.2" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.28" />
        <line x1="10" y1="301" x2="470" y2="301" stroke="#15181C" strokeWidth="1.6" strokeOpacity="0.8" />
        <rect x="14" y="14" width="452" height="248" rx="3" fill="url(#nb-cork)" stroke="#2B3036" strokeWidth="1.4" />
        <rect x="15" y="15" width="450" height="26" fill="url(#nb-recess)" />
        <rect x="15" y="258" width="450" height="3" fill="#15181C" fillOpacity="0.3" />
        {Array.from({ length: 40 }, (_, i) => (
          <circle
            key={i}
            cx={26 + ((i * 149) % 430)}
            cy={22 + ((i * 97) % 232)}
            r={i % 3 ? 1.6 : 2.4}
            fill={i % 2 ? "#7A6A4E" : "#927E5E"}
            fillOpacity="0.7"
          />
        ))}
        {[
          [8, 8],
          [472, 8],
          [8, 296],
          [472, 296],
        ].map(([sx, sy]) => (
          <g key={`${sx}-${sy}`}>
            <circle cx={sx} cy={sy} r="4" fill="#868E96" stroke="#15181C" strokeWidth="1.2" />
            <line x1={sx - 2.4} y1={sy + 0.6} x2={sx + 2.4} y2={sy - 0.6} stroke="#555B62" strokeWidth="1.1" />
          </g>
        ))}
        <rect x="120" y="268" width="240" height="28" rx="3" fill="url(#nb-plate)" stroke="#2B3036" strokeWidth="1.2" />
        <line x1="122" y1="269.4" x2="358" y2="269.4" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.3" />
        <text
          x="240"
          y="287"
          textAnchor="middle"
          fontFamily="Inter, Helvetica Neue, Arial, sans-serif"
          fontSize="13"
          fontWeight="700"
          letterSpacing="1"
          fill="#23282E"
        >
          {tr("РУКОВОДСТВО НОВИЧКА", "BEGINNER'S GUIDE")}
        </text>
        {NOTE_SLOTS.map((s, i) => {
          const owned = !!MANUAL_PAGES[i] && manual.includes(MANUAL_PAGES[i].id);
          const cx = s.x + NOTE_W / 2;
          const cy = s.y + NOTE_H / 2;
          if (!owned) {
            return (
              <g key={i}>
                <circle cx={cx} cy={s.y + 8} r="4" fill="#4A3F2E" />
                <circle cx={cx} cy={s.y + 7} r="2" fill="#2B3036" fillOpacity="0.7" />
              </g>
            );
          }
          return (
            <g key={i} transform={`rotate(${s.rot} ${cx} ${cy})`}>
              <polygon points={scrapPoints(s.x, s.y, NOTE_W, NOTE_H, i + 1)} fill="#f0df98" stroke="#c9b46a" strokeWidth="1.2" strokeLinejoin="round" />
              {[26, 38, 50, 62, 74].map((dy) => (
                <line key={dy} x1={s.x + 8} y1={s.y + dy} x2={s.x + NOTE_W - 8} y2={s.y + dy} stroke="#6b5a3a" strokeWidth="0.8" strokeOpacity="0.22" />
              ))}
              <rect x={s.x + 12} y={s.y + 20} width={34 + ((i * 7) % 14)} height="3" rx="0.8" fill="#6b5a3a" fillOpacity="0.55" />
              <rect x={s.x + 12} y={s.y + 32} width={54 - ((i * 5) % 12)} height="2.4" rx="0.8" fill="#6b5a3a" fillOpacity="0.4" />
              <rect x={s.x + 12} y={s.y + 44} width={44 + ((i * 11) % 18)} height="2.4" rx="0.8" fill="#6b5a3a" fillOpacity="0.4" />
              <circle cx={cx} cy={s.y + 8} r="6" fill={s.pin} stroke="#15181C" strokeWidth="1.2" />
              <circle cx={cx - 1.8} cy={s.y + 6} r="1.8" fill="#FFFFFF" fillOpacity="0.55" />
            </g>
          );
        })}
      </svg>
    </button>
  );
}

/** Interactive trash bin: wobbles on clicks 1–2, tips over on click 3. Flat, no shadow. */
function TrashBin({ guard, onTouch }: { guard: (fn: () => void) => () => void; onTouch: (text: string) => void }) {
  const [clicks, setClicks] = useState(0);
  const [tilt, setTilt] = useState(0);
  const tipped = clicks >= 3;
  const click = guard(() => {
    playFeedback("objectClick");
    if (tipped) return;
    const n = clicks + 1;
    setClicks(n);
    if (n >= 3) {
      onTouch(tr("КОРЗИНА ОПРОКИНУТА. ИНЦИДЕНТ НЕ ЗАРЕГИСТРИРОВАН.", "BIN KNOCKED OVER. INCIDENT NOT RECORDED."));
      return setTilt(0);
    }
    setTilt(n % 2 ? -9 : 9);
    window.setTimeout(() => setTilt(0), 160);
  });
  return (
    <button
      type="button"
      aria-label={tr("Мусорная корзина", "Trash bin")}
      onClick={click}
      className="office-hot absolute"
      style={{ left: "63.3%", top: "62.25%", width: "3.5%", boxShadow: "none", filter: "none" }}
    >
      <img
        src={asset("/props/trash-bin.svg")}
        alt=""
        draggable={false}
        className="h-auto w-full"
        style={{
          boxShadow: "none",
          filter: "none",
          transformOrigin: "50% 100%",
          transition: "transform 160ms ease-out",
          transform: tipped ? "translate(40%, 0) rotate(84deg)" : `rotate(${tilt}deg)`,
        }}
      />
    </button>
  );
}

/** One sound per decor click. */
const dictaphoneLines = () =>
  getLang() === "ru"
    ? ["ЗАПИСЬ: НОМЕР —", "ДВА", "ЧЕТЫРЕ", "ТРИ", "ВОСЕМЬ", "КОНЕЦ ЗАПИСИ"]
    : ["RECORDING: NUMBER —", "TWO", "FOUR", "THREE", "EIGHT", "END OF RECORDING"];

function decorSfx(id: DecorId): SfxKind {
  switch (id) {
    case "water-cooler":
      return "coolerBubble";
    case "breaker-box":
      return "breakerTrip";
    case "wall-intercom":
    case "tv":
    case "wall-thermostat":
      return "toggle";
    case "wall-teletype":
      return "keypad";
    case "notes-board":
    case "archive-boxes":
    case "desk-folders":
      return "notePaper";
    default:
      return "objectClick";
  }
}

/** The single Act 1 room: open-space backdrop, clickable main computer, side shop terminal. */
export function OfficeRoom({ overriddenCount = 0, onMainMenu, run, clock, clockIntro, meta, notice, creditsBlink = 0, decor, onBuyDecor, manual, onBuyManual, onComputer, onShop, puzzlePool = "new", onInstallJumper, onMoveJumper, onTakeServiceJumper, onServicePanelUnscrewed, onTakeIntercomJumper, onTakeVentJumper, onTakeTeletypeJumper, onTakeCctvJumper, onTakeTimelockJumper }: Props) {
  const freeJumpers = meta.freeJumpers ?? 0;
  const [panelOpen, setPanelOpen] = useState(false);
  const [breakerOpen, setBreakerOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [menu, setMenu] = useState<null | "tools" | "perks">(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [teletypeOpen, setTeletypeOpen] = useState(false);
  const [cctvOpen, setCctvOpen] = useState(false);
  const [intercomOpen, setIntercomOpen] = useState(false);
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [ventOpen, setVentOpen] = useState(false);
  const [tvOpen, setTvOpen] = useState(false);
  const [tvChannel, setTvChannel] = useState(0);
  const [decorNotice, setDecorNotice] = useState("");
  const [shakeCls, shake] = useShake();
  const [blindsDown, setBlindsDown] = useState(false);
  const [coolerBurst, setCoolerBurst] = useState(0);
  const [medkitOpen, setMedkitOpen] = useState(false);
  const [fx, setFx] = useState<{ id: DecorId | null; n: number }>({ id: null, n: 0 });
  const noticeTimer = useRef<number | undefined>(undefined);
  const [clockCode, setClockCode] = useState<string | null>(null);
  const clockCodeTimer = useRef<number | undefined>(undefined);
  const flashClockCode = (code: string) => {
    window.clearTimeout(clockCodeTimer.current);
    setClockCode(code);
    clockCodeTimer.current = window.setTimeout(() => setClockCode(null), 1800);
  };
  const intercomTimers = useRef<number[]>([]);
  const [lampFlicker, setLampFlicker] = useState<{ n: number; lamp: number } | null>(null);
  const [blackout, setBlackout] = useState(false);
  const blackoutActive = useRef(false);
  const blackoutTimers = useRef<number[]>([]);
  const lampStreak = useRef({ count: 0, last: 0 });
  const [brownout, setBrownout] = useState({ dark: 0, orange: 0 });

  useEffect(() => {
    if (overriddenCount <= 5) {
      setBrownout({ dark: 0, orange: 0 });
      return;
    }
    const timers: number[] = [];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const schedule = () => {
      const [lo, hi] = overriddenCount >= 7 ? [4000, 9000] : [6000, 13000];
      timers.push(window.setTimeout(sequence, rnd(lo, hi)));
    };
    const sequence = () => {
      const flashes = reduced ? 1 : 1 + Math.floor(Math.random() * 3);
      const step = reduced ? 320 : 120 + Math.floor(Math.random() * 60);
      let at = 0;
      const at$ = (delay: number, v: { dark: number; orange: number }) => timers.push(window.setTimeout(() => setBrownout(v), delay));
      for (let i = 0; i < flashes; i++) {
        at$(at, { dark: rnd(0.55, 0.72), orange: 0 });
        at += step;
        at$(at, { dark: 0.2, orange: rnd(0.22, 0.36) });
        at += step;
      }
      at$(at, { dark: reduced ? 0.4 : rnd(0.55, 0.72), orange: 0 });
      at += step;
      at$(at, { dark: 0, orange: 0 });
      timers.push(window.setTimeout(schedule, at));
    };
    schedule();
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      setBrownout({ dark: 0, orange: 0 });
    };
  }, [overriddenCount]);

  const brownoutActive = brownout.dark > 0 || brownout.orange > 0;
  const [overrideWord, setOverrideWord] = useState("OVERRIDE");
  useEffect(() => {
    setOverrideWord("OVERRIDE");
    if (!brownoutActive || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
    const tick = () => {
      const r = Math.random();
      setOverrideWord(r < 0.5 ? "OVERRIDE" : r < 0.78 ? pick(OVERRIDE_BABEL_WORDS) : pick(overrideMemoryWords()));
      timer = window.setTimeout(tick, 120 + Math.floor(Math.random() * 130));
    };
    timer = window.setTimeout(tick, 120 + Math.floor(Math.random() * 130));
    return () => {
      window.clearTimeout(timer);
      setOverrideWord("OVERRIDE");
    };
  }, [brownoutActive]);

  const clearIntercom = () => {
    intercomTimers.current.forEach((t) => window.clearTimeout(t));
    intercomTimers.current = [];
  };
  const showNotice = (text: string) => {
    setDecorNotice(text);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setDecorNotice(""), 3500);
  };
  const say = (text: string) => {
    clearIntercom();
    showNotice(text);
  };
  useEffect(
    () => () => {
      window.clearTimeout(noticeTimer.current);
      window.clearTimeout(clockCodeTimer.current);
      intercomTimers.current.forEach((t) => window.clearTimeout(t));
      blackoutTimers.current.forEach((t) => window.clearTimeout(t));
    },
    [],
  );
  const claimTimelock = (id: TimelockPropId) => {
    const lock = TIMELOCKS[id];
    clearIntercom();
    if (run.day >= lock.minDay && elapsedOf(clock.t) <= lock.maxElapsedSec) {
      onTakeTimelockJumper(id);
      showNotice(tr(`ПЛОМБА СНЯТА: +${lock.reward} ⊔`, `SEAL REMOVED: +${lock.reward} ⊔`));
    } else {
      flashClockCode(lock.code);
      playFeedback("mistake");
      showNotice(run.day < lock.minDay ? tr("НЕ ТОТ ДЕНЬ", "WRONG DAY") : tr("НЕ УСПЕЛ", "TOO LATE"));
    }
  };
  const pokeDoor = () => {
    if (meta[TIMELOCKS["left-door"].flag]) {
      playFeedback("objectClick");
      say(tr("ЗАПАСНОЙ ВЫХОД. ЗАВАРЕН ДЛЯ ВАШЕЙ БЕЗОПАСНОСТИ.", "EMERGENCY EXIT. WELDED SHUT FOR YOUR SAFETY."));
      return;
    }
    claimTimelock("left-door");
  };
  const poke = (id: DecorId) => {
    if (isTimelockProp(id) && !meta[TIMELOCKS[id].flag]) {
      claimTimelock(id);
      setFx((f) => ({ id, n: f.n + 1 }));
      return;
    }
    if (id === "wall-medkit") {
      playFeedback(medkitOpen ? "medkitClose" : "medkitOpen");
      setMedkitOpen(!medkitOpen);
    } else if (id === "fire-extinguisher") {
      playFeedback("extinguisherHiss");
    } else {
      playFeedback(decorSfx(id));
    }
    if (id === "reel-dictaphone") {
      clearIntercom();
      const lines = dictaphoneLines();
      showNotice(lines[0]);
      playSfx("intercomVoice");
      intercomTimers.current = lines.slice(1).map((line, i) =>
        window.setTimeout(() => {
          showNotice(line);
          playSfx("intercomVoice");
        }, (i + 1) * 1000),
      );
    } else if (id === "wall-intercom") {
      clearIntercom();
    } else if (id === "desk-folders") {
      // opens FoldersModal instead of showing the note
    } else {
      if (id === "breaker-box") setBreakerOpen(true);
      const item = DECOR_ITEMS.find((d) => d.id === id);
      if (item) say(item.note);
    }
    setFx((f) => ({ id, n: f.n + 1 }));
  };
  const buyDecor = (id: DecorId) => {
    const item = DECOR_ITEMS.find((d) => d.id === id);
    if (item && onBuyDecor(id)) say(tr(`ДОСТАВЛЕНО: ${item.name.toUpperCase()}`, `DELIVERED: ${item.name.toUpperCase()}`));
  };
  const buyManual = (id: ManualPageId) => {
    const page = MANUAL_PAGES.find((p) => p.id === id);
    if (page && onBuyManual(id)) say(tr("ДОСТАВЛЕНО: ОБРЫВОК БУМАГИ", "DELIVERED: SCRAP OF PAPER"));
  };
  const owns = (id: DecorId) => decor.includes(id);

  useEffect(() => {
    if (!manualOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setManualOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [manualOpen]);

  useEffect(() => {
    if (menu === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  useEffect(() => {
    if (!statsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStatsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [statsOpen]);

  const creditsPadded = String(Math.max(0, run.credits)).padStart(4, "0");
  const creditsText = creditsPadded;
  const panelSolved = meta.serviceJumperTaken;
  const panelCode = "2438";
  const hostRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState({ w: 0, h: 0 });
  const [scroll, setScroll] = useState({ left: 0, max: 0 });
  // The room fills the screen under the clock at its native 16:9 height and pans sideways when wider than the screen.
  const canvasW = Math.floor((host.h * 16) / 9);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => setHost({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const sync = () => {
    const el = scrollRef.current;
    if (!el) return;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    setScroll({ left: Math.max(0, Math.min(max, el.scrollLeft)), max });
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || canvasW === 0) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    sync();
  }, [canvasW, host.w]);

  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  // Non-passive so vertical wheel / trackpad pans the room instead of the page.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, el.scrollLeft + e.deltaY + e.deltaX));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [canvasW]);

  const startBlackout = () => {
    blackoutActive.current = true;
    blackoutTimers.current.forEach((t) => window.clearTimeout(t));
    setBlackout(true);
    const t1 = window.setTimeout(() => {
      setBlackout(false);
      const t2 = window.setTimeout(() => {
        setBlackout(true);
        const t3 = window.setTimeout(() => {
          setBlackout(false);
          blackoutActive.current = false;
        }, 130);
        blackoutTimers.current.push(t3);
      }, 60);
      blackoutTimers.current.push(t2);
    }, 2500);
    blackoutTimers.current = [t1];
  };
  const clickLamp = (i: number) => {
    if (suppressClick.current || blackoutActive.current) return;
    setLampFlicker((f) => ({ n: (f?.n ?? 0) + 1, lamp: i }));
    const now = Date.now();
    const s = lampStreak.current;
    s.count = now - s.last <= 1800 ? s.count + 1 : 1;
    s.last = now;
    if (s.count >= 3) {
      s.count = 0;
      startBlackout();
    }
  };

  const progress = scroll.max > 0 ? scroll.left / scroll.max : 0.5;
  const viewFrac = canvasW > 0 ? Math.min(1, host.w / canvasW) : 1;
  const guard = (fn: () => void) => () => {
    if (!suppressClick.current) fn();
  };

  // Three views: left, middle (default), right. Arrows step between them; a released drag settles on the nearest.
  const goTo = (left: number) => scrollRef.current?.scrollTo({ left, behavior: "smooth" });
  const stops = () => {
    const el = scrollRef.current;
    const max = el ? Math.max(0, el.scrollWidth - el.clientWidth) : 0;
    return [0, max / 2, max];
  };
  const panBy = (dir: -1 | 1) => {
    const cur = scrollRef.current?.scrollLeft ?? 0;
    const st = stops();
    const next = dir > 0 ? st.find((x) => x > cur + 4) : [...st].reverse().find((x) => x < cur - 4);
    if (next !== undefined) goTo(next);
  };
  const settle = useRef<number | undefined>(undefined);
  const settleSoon = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      if (drag.current) return;
      const cur = scrollRef.current?.scrollLeft ?? 0;
      const st = stops();
      const near = st.reduce((b, x) => (Math.abs(x - cur) < Math.abs(b - cur) ? x : b), st[0]);
      if (Math.abs(near - cur) > 1) goTo(near);
    }, 140);
  };
  const arrow =
    "absolute top-1/2 z-20 flex h-12 w-11 -translate-y-1/2 items-center justify-center text-3xl font-bold leading-none text-white [text-shadow:0_0_3px_#000,0_1px_3px_#000] active:opacity-70";

  return (
    <div className={`mx-auto flex h-full w-full max-w-[1100px] flex-col items-center gap-2 overflow-y-auto overflow-x-hidden px-3 pb-3 ${shakeCls}`}>
      <ClockHeader leftSlot={<InlineMainMenuButton onClick={() => onMainMenu?.()} />} rightSlot={<InlineSettingsButton />} t={clock.t} intro={clockIntro} perks={run.perks} unitMode="room" hot={clock.flash > 0} label={clock.label} mistakes={run.mistakes} decorBonus={decorMistakeBonus(decor)} overrideText={clockCode} />

      <div ref={hostRef} className="relative min-h-[240px] w-full flex-1 overflow-hidden border-2 border-[#30353b] bg-[#0f1113]">
        {host.h > 0 && (
          <div
            ref={scrollRef}
            onScroll={() => {
              sync();
              settleSoon();
            }}
            onPointerDown={(e) => {
              if (e.pointerType !== "mouse" || e.button !== 0) return;
              drag.current = { x: e.clientX, left: scrollRef.current?.scrollLeft ?? 0, moved: false };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || !scrollRef.current) return;
              const dx = e.clientX - d.x;
              if (!d.moved && Math.abs(dx) > 6) d.moved = true;
              if (d.moved) scrollRef.current.scrollLeft = Math.max(0, Math.min(scrollRef.current.scrollWidth - scrollRef.current.clientWidth, d.left - dx));
            }}
            onPointerUp={() => {
              if (drag.current?.moved) {
                suppressClick.current = true;
                window.setTimeout(() => (suppressClick.current = false), 0);
              }
              drag.current = null;
            }}
            onPointerLeave={() => (drag.current = null)}
            className="absolute inset-0 flex overflow-x-auto overflow-y-hidden overscroll-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ touchAction: "pan-x", cursor: scroll.max > 1 ? "grab" : undefined }}
          >
            <div className="relative mx-auto shrink-0 overflow-hidden" style={{ width: canvasW, height: host.h }}>
          <img src={asset("/rooms/bg-02-open-space.svg")} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
          <CeilingLamps flickerIndex={lampFlicker?.lamp ?? null} flickerKey={lampFlicker?.n ?? 0} onLampClick={clickLamp} />
          <button
            type="button"
            aria-label={tr("Дверь", "Door")}
            onClick={guard(() => pokeDoor())}
            className="office-hot absolute inset-0 h-full w-full"
            style={{ clipPath: "polygon(3.375% 82.47%, 3.375% 25.14%, 14.625% 31.30%, 14.625% 74.97%)" }}
          >
            <LeftWallDoor />
          </button>
          <div className="pointer-events-none absolute" style={{ left: "42.5%", top: "21%", width: "15%", height: canvasW * 0.15 * (312 / 512) }}>
            <OfficeWindow />
          </div>
          {owns("window-blinds") && (
            <button
              type="button"
              aria-label={tr("Жалюзи", "Blinds")}
              onClick={guard(() => {
                playFeedback("objectClick");
                setBlindsDown((v) => !v);
                say(blindsDown ? tr("ЖАЛЮЗИ ПОДНЯТЫ.", "BLINDS RAISED.") : tr("ЖАЛЮЗИ ОПУЩЕНЫ.", "BLINDS LOWERED."));
              })}
              className="office-hot absolute"
              style={{ left: "42.5%", top: "21%", width: "15%", height: canvasW * 0.15 * (312 / 512), boxShadow: "none", filter: "none" }}
            >
              <img
                src={asset("/props/window-blinds.svg")}
                alt=""
                draggable={false}
                className="h-full w-full"
                style={{ boxShadow: "none", filter: "none", clipPath: blindsDown ? "inset(0)" : "inset(0 0 82% 0)" }}
              />
            </button>
          )}
          {fixedDecor().map((d) => (
            <button
              key={d.src}
              type="button"
              aria-label={tr("Вентиляционная решётка", "Ventilation grille")}
              onClick={guard(() => {
                playFeedback("toggle");
                setVentOpen(true);
              })}
              className="office-hot absolute"
              style={{ left: `${d.left}%`, top: `${d.top}%`, width: `${d.w}%`, boxShadow: "none", filter: "none" }}
            >
              <img src={d.src} alt="" draggable={false} className="pointer-events-none h-auto w-full" style={{ boxShadow: "none", filter: "none" }} />
            </button>
          ))}
          {owns("service-panel") && <ServicePlate solved={panelSolved} onOpen={guard(() => {
            playFeedback("objectClick");
            setPanelOpen(true);
          })} />}
          {DECOR_ITEMS.filter((d) => d.src && owns(d.id) && (PLAIN_DECOR.includes(d.id) || d.id === "ficus")).map((d) => (
            <button
              key={d.id}
              type="button"
              aria-label={decorLabels()[d.id]}
              onClick={guard(() => poke(d.id))}
              className="office-hot absolute"
              style={{ left: `${d.left}%`, top: `${d.top}%`, width: `${d.w}%`, boxShadow: "none", filter: "none" }}
            >
              <img
                key={fx.id === d.id ? fx.n : 0}
                src={d.src!}
                alt=""
                draggable={false}
                className={`h-auto w-full ${fx.id === d.id ? (d.id === "ficus" ? "ficus-sway" : d.id === "tv" ? "tv-flicker" : "") : ""}`}
                style={{ boxShadow: "none", filter: "none" }}
              />
            </button>
          ))}

          {owns("breaker-box") && freeJumpers > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute flex -translate-x-1/2 items-center justify-center"
              style={{ left: "24.05%", top: `calc(22.5% + ${canvasW * 0.045 * (512 / 312)}px + 3px)` }}
            >
              <span className="whitespace-nowrap border-2 border-[#1b1e21] bg-[#e3a812] px-1.5 font-mono text-[9px] font-bold tabular-nums text-[#1b1e21] sm:text-xs">
                {`⊔ ×${freeJumpers > 6 ? `6 +${freeJumpers - 6}` : freeJumpers}`}
              </span>
            </div>
          )}
          {owns("notes-board") && <NotesBoard manual={manual} onOpen={guard(() => {
            playFeedback("notePaper");
            setManualOpen(true);
          })} />}
          {DECOR_ITEMS.filter((d) => d.src === null && d.id !== "archive-boxes" && isAmbientPropId(d.id) && owns(d.id)).map((d) => {
            const boxStyle = { left: `${d.left}%`, top: `${d.top}%`, width: `${d.w}%`, boxShadow: "none", filter: "none" };
            const art = <AmbientPropSvg id={d.id as AmbientPropId} burstKey={d.id === "water-cooler" ? coolerBurst : undefined} tvChannel={tvChannel} medkitOpen={medkitOpen} />;
            return (
            <button
              key={d.id}
              type="button"
              aria-label={d.name}
              onClick={guard(() => {
                poke(d.id);
                if (d.id === "water-cooler") setCoolerBurst((n) => n + 1);
                if (d.id === "wall-teletype") setTeletypeOpen(true);
                if (d.id === "cctv-camera") setCctvOpen(true);
                if (d.id === "tv") setTvOpen(true);
                if (d.id === "wall-intercom") setIntercomOpen(true);
                if (d.id === "desk-folders") setFoldersOpen(true);
              })}
              className="office-hot absolute"
              style={boxStyle}
            >
              {art}
            </button>
            );
          })}
          {/* {owns("unlock-board") && <UnlockBoard unlocked={meta.unlockedPerks} />} */}
          {owns("trash-bin") && <TrashBin guard={guard} onTouch={say} />}

          <button
            type="button"
            aria-label={tr("Каталог", "Catalog")}
            onClick={guard(() => {
              playFeedback("notePaper");
              setCatalogOpen(true);
            })}
            className="office-hot absolute"
            style={{ left: "76.2%", top: "57%", width: "5%", boxShadow: "none", filter: "none" }}
          >
            <img src={asset("/props/filing-cabinet.svg")} alt="" draggable={false} className="h-auto w-full" />
          </button>
          <button
            type="button"
            aria-label={tr("Компьютер: начать работу", "Computer: start work")}
            onClick={guard(() => {
              playFeedback("toggle");
              onComputer();
            })}
            className="office-hot absolute flex items-center justify-center"
            style={{ left: "37.7%", top: "57.4%", width: "24.6%", height: "23.6%" }}
          >
            <img src={asset("/props/computer.svg")} alt="" draggable={false} className="h-full w-full object-contain" />
            <span className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap border-2 border-[#1b1e21] bg-[#e3a812] px-1.5 font-mono text-[9px] font-bold text-[#1b1e21] sm:text-xs">
              ▶ {tr("ДЕНЬ", "DAY")} {run.day}
            </span>
          </button>
          <div
            className="pointer-events-none absolute flex h-4 -translate-x-1/2 items-center justify-center"
            style={{ left: "50%", top: "calc(57.4% + 23.6% + 22px)" }}
          >
            <span className="inline-flex h-4 items-center gap-1 whitespace-nowrap border-2 border-[#1b1e21] bg-[#14171a] px-1 font-mono text-[9px] font-bold leading-none tabular-nums text-[#868e96]">
              {tr("ПЛАН", "QUOTA")}
              <PlanPips solved={run.daySolved} target={dayTarget(run.day)} overtimeCap={overtimeCap(run.perks, run.overtimeStacks)} />
            </span>
          </div>

          {/* <button
            type="button"
            aria-label={tr("Работник месяца: статистика", "Employee of the month: stats")}
            onClick={guard(() => setStatsOpen(true))}
            className="office-hot absolute"
            style={{ left: "2.227%", top: "20.486%", width: "3.203%", boxShadow: "none", filter: "none" }}
          >
            <img src={asset("/props/employee-of-month-left.svg")} alt="" className="block h-auto w-full" draggable={false} />
          </button> */}
          {owns("archive-boxes") && (
            <button
              type="button"
              aria-label={tr("Архив: статистика", "Archive: statistics")}
              onClick={guard(() => {
                playFeedback("notePaper");
                setStatsOpen(true);
              })}
              className="office-hot absolute"
              style={{ left: "20.9%", top: "39.07%", width: "6.2%", boxShadow: "none", filter: "none" }}
            >
              <AmbientPropSvg id="archive-boxes" />
            </button>
          )}

          <button type="button" aria-label={tr("Торговый автомат: магазин", "Vending machine: shop")} onClick={guard(() => {
            playFeedback("objectClick");
            onShop();
          })} className="office-hot absolute flex items-end justify-center" style={{ left: "19.5%", top: "49.1%", width: "9.1%", height: "24.9%" }}>
            <img src={asset("/props/vending-machine.svg")} alt="" draggable={false} className="h-full w-full object-contain object-bottom" />
          </button>
          {lampFlicker && <div key={lampFlicker.n} className="room-flicker pointer-events-none absolute inset-0 z-[37] bg-black" aria-hidden="true" />}
          {brownout.dark > 0 && <div className="pointer-events-none absolute inset-0 z-[36] bg-[#040302]" style={{ opacity: brownout.dark }} aria-hidden="true" />}
          {brownout.orange > 0 && <div className="pointer-events-none absolute inset-0 z-[36]" style={{ opacity: brownout.orange, background: "radial-gradient(ellipse at 50% 30%, #ff7a18 0%, #ff5500 100%)" }} aria-hidden="true" />}
          {brownoutActive && (
            <div className="pointer-events-none absolute inset-0 z-[37] flex items-center justify-center overflow-hidden" aria-hidden="true">
              <span className="whitespace-nowrap font-mono text-3xl font-black uppercase tracking-widest text-[#ff7a18] sm:text-4xl" style={{ textShadow: "0 2px 0 #040302, 0 0 6px #040302", opacity: brownout.orange > 0 ? 1 : 0.8 }}>
                {overrideWord}
              </span>
            </div>
          )}
          {blackout && <div className="pointer-events-none absolute inset-0 z-[38] bg-[#040506]/[0.75]" aria-hidden="true" />}
            </div>
          </div>
        )}
        {scroll.max > 1 && (
          <>
            {scroll.left > 4 && (
              <button type="button" onClick={() => panBy(-1)} aria-label="←" className={`${arrow} left-0`}>
                ‹
              </button>
            )}
            {scroll.left < scroll.max - 4 && (
              <button type="button" onClick={() => panBy(1)} aria-label="→" className={`${arrow} right-0`}>
                ›
              </button>
            )}
            <div className="pointer-events-none absolute inset-x-12 bottom-1 z-20 h-1 bg-black/50" aria-hidden="true">
              <div className="absolute h-full bg-[#6f8fae]/80" style={{ width: `${viewFrac * 100}%`, left: `${progress * (1 - viewFrac) * 100}%` }} />
            </div>
          </>
        )}
      </div>

      <div className="flex h-5 w-full min-w-0 shrink-0 items-center gap-2 overflow-hidden font-mono text-[11px] font-bold text-[#e3a812] sm:text-xs">
        <button type="button" onClick={() => setMenu("perks")} className="flex h-5 shrink-0 items-center whitespace-nowrap border border-[#30353b] bg-[#14171a] px-1.5 font-mono text-[9px] font-bold tabular-nums text-[#e9e6da] sm:text-[10px]">{tr("НАВЫКИ", "SKILLS")} {run.perks.length}</button>
        <MarqueeText text={decorNotice || notice || "\u00A0"} className="w-0 min-w-0 flex-1 max-w-full overflow-hidden" />
        <button type="button" onClick={() => setMenu("tools")} className="ml-auto flex h-5 shrink-0 items-center whitespace-nowrap border border-[#30353b] bg-[#14171a] px-1.5 font-mono text-[9px] font-bold tabular-nums text-[#e9e6da] sm:text-[10px]">{tr("ИНВЕНТАРЬ", "INVENTORY")} {run.tools.length + (freeJumpers > 0 ? 1 : 0)}</button>
      </div>

      <div className="grid w-full shrink-0 grid-cols-2 gap-px border-2 border-[#30353b] border-t-[#e3a812] bg-[#30353b] font-mono text-[10px] font-bold tabular-nums sm:grid-cols-4">
        <div className="order-3 flex h-9 min-w-0 flex-col items-center justify-center whitespace-nowrap bg-[#14171a] px-1 sm:order-1">
          <span className="text-[#e3a812]">{tr("ДЕНЬ", "DAY")} {run.day}</span>
          <span className="max-w-full truncate text-[9px] text-[#868e96]">{dayMod(run.day, run.modSeed ?? 1, puzzlePool).label}</span>
        </div>
        <div className="order-1 flex h-9 min-w-0 flex-row items-center justify-center gap-2 whitespace-nowrap bg-[#14171a] px-1 sm:order-2">
          <CreditIcon />
          <span key={creditsBlink} className={creditsBlink > 0 ? "inline-flex balance-blink" : "inline-flex"}><SevenSeg text={creditsText} height={18} on="#3dff9a" off="#16362f" gap={2} /></span>
        </div>
        <div className="order-2 flex h-9 min-w-0 items-center justify-center whitespace-nowrap bg-[#14171a] px-1 sm:order-3">
          <div className="flex min-w-0 shrink-0 items-center justify-self-center gap-[3px] whitespace-nowrap">
            <span className="flex min-w-[18px] shrink-0 items-center justify-end"><SevenSeg text={String(calcBaseSolve(run.day, run.perks, { decorBase: decorBaseBonus(decor) }))} height={12} on="#e3a812" off="#2a2418" /></span>
            <MultBadge mult={calcMultiplier(run.perks, has(run.perks, "blind"), { decorMult: decorMultBonus(decor) })} />
          </div>
        </div>
        <div className="order-4 flex h-9 min-w-0 flex-col items-center justify-center whitespace-nowrap bg-[#14171a] px-1">
          <span className="text-[10px] text-[#868e96]">{tr("ПРОПУСКИ", "SKIPS")}</span>
          <span className="flex h-[18px] items-center"><SkipTokens skips={run.skips} /></span>
        </div>
      </div>

      {statsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={() => setStatsOpen(false)}>
          <div role="dialog" aria-modal="true" className="flex w-[94vw] max-w-[560px] flex-col border-2 border-[#e3a812] bg-[#0f1113] p-3 font-mono text-xs font-bold text-[#e9e6da]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex shrink-0 items-center justify-between">
              <span className="whitespace-nowrap text-[#e3a812]">{tr("СТАТИСТИКА", "STATISTICS")}</span>
              <button type="button" onClick={() => setStatsOpen(false)} className="h-7 border-2 border-[#e3a812] bg-[#e3a812] px-2 text-[10px] text-[#14171a]">{tr("ЗАКРЫТЬ", "CLOSE")}</button>
            </div>
            <div className="flex flex-col gap-2 tabular-nums">
              <div className="flex items-center justify-between gap-2 whitespace-nowrap border-2 border-[#30353b] p-2"><span>{tr("ЗАПУСКОВ", "RUNS")}</span><span className="text-[#e3a812]">{meta.runs}</span></div>
              <div className="flex items-center justify-between gap-2 whitespace-nowrap border-2 border-[#30353b] p-2"><span>{tr("МАКС.", "MAX")}</span><span className="inline-flex items-center gap-1 text-[#e3a812] tabular-nums"><CreditIcon />{meta.bestCredits ?? 0}</span></div>
              <div className="flex items-center justify-between gap-2 whitespace-nowrap border-2 border-[#30353b] p-2"><span>{tr("РЕКОРД", "BEST")}</span><span className="text-[#e3a812]">{tr("ДЕНЬ", "DAY")} {meta.bestDay}</span></div>
              <div className="flex items-center justify-between gap-2 whitespace-nowrap border-2 border-[#30353b] p-2"><span>{tr("ПИК", "PEAK")}</span><span className="text-[#e3a812]">{fmtMult(meta.bestMult)}</span></div>
              <div className="flex items-center justify-between gap-2 whitespace-nowrap border-2 border-[#30353b] p-2"><span>{tr("АНЛОКИ", "UNLOCKS")}</span><span className="text-[#e3a812]">{meta.unlockedPerks.filter((id) => !isPerkDisabled(id)).length} / {PERKS.filter((p) => !p.disabled).length}</span></div>
            </div>
          </div>
        </div>
      )}
      {panelOpen && (
        <ServicePanel
          hasScrewdriver={run.tools.includes("screwdriver")}
          onScrewDenied={() => {
            shake();
            say(tr("НУЖНА ОТВЁРТКА", "NEED SCREWDRIVER"));
          }}
          jumperTaken={meta.serviceJumperTaken}
          unscrewed={meta.servicePanelUnscrewed || meta.serviceJumperTaken}
          onUnscrewed={onServicePanelUnscrewed}
          onTakeJumper={onTakeServiceJumper}
          onClose={() => setPanelOpen(false)}
        />
      )}
      {breakerOpen && (
        <BreakerBoxModal
          kinds={puzzlePool === "new" ? NEW_KINDS : KINDS}
          levels={meta.jumperLevels}
          meta={meta}
          free={freeJumpers}
          onInstall={onInstallJumper}
          onMove={onMoveJumper}
          onClose={() => setBreakerOpen(false)}
        />
      )}
      {teletypeOpen && <TeletypeModal teletypeJumperTaken={meta.teletypeJumperTaken} onTakeTeletypeJumper={onTakeTeletypeJumper} onClose={() => setTeletypeOpen(false)} />}
      {cctvOpen && <CctvModal jumperTaken={meta.cctvJumperTaken} onTakeJumper={onTakeCctvJumper} onClose={() => setCctvOpen(false)} />}
      {foldersOpen && <FoldersModal onClose={() => setFoldersOpen(false)} />}
      {ventOpen && <VentModal jumperTaken={meta.ventJumperTaken} onTakeJumper={onTakeVentJumper} onClose={() => setVentOpen(false)} />}
      {intercomOpen && <IntercomModal code={panelCode} jumperTaken={meta.intercomJumperTaken} onTakeJumper={onTakeIntercomJumper} onClose={() => setIntercomOpen(false)} />}
      {tvOpen && <TvModal channel={tvChannel} onChannel={setTvChannel} onClose={() => setTvOpen(false)} />}
      {catalogOpen && <CatalogModal run={run} owned={decor} onBuy={buyDecor} manual={manual} onBuyManual={buyManual} onClose={() => setCatalogOpen(false)} />}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={() => setManualOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={tr("Руководство новичка", "Beginner's Manual")} className="flex max-h-[90vh] w-[94vw] max-w-[440px] flex-col border-2 border-[#e3a812] bg-[#0f1113] p-3 font-mono text-xs font-bold text-[#e9e6da]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex h-7 shrink-0 items-center justify-between gap-2">
              <span className="whitespace-nowrap text-[#e3a812]">{tr("РУКОВОДСТВО НОВИЧКА", "BEGINNER'S MANUAL")}</span>
              <button type="button" aria-label={tr("Закрыть", "Close")} onClick={() => setManualOpen(false)} className="h-7 w-7 shrink-0 border-2 border-[#e3a812] bg-[#e3a812] text-[#14171a]">×</button>
            </div>
            <div className="mb-2 h-4 shrink-0 whitespace-nowrap text-[10px] text-[#c9c6ba]">{manual.length === 0 ? tr("ОТРЫВКИ ПРОДАЮТСЯ В КАТАЛОГЕ (КАРТОТЕКА СПРАВА).", "SCRAPS ARE SOLD IN THE CATALOG (FILING CABINET ON THE RIGHT).") : "\u00A0"}</div>
            <div className="min-h-0 overflow-y-auto">
              <div className="flex flex-col" style={{ height: SHEET_H }}>
                <div className="relative shrink-0" style={{ height: HEAD_H, ...sheetPaper(0, tearPolygon(null, TEAR_H_1)) }}>
                  <div className="absolute inset-0 flex flex-col justify-center text-[#261e14]" style={{ padding: `6px 14px ${TEAR_BAND + 4}px 38px` }}>
                    <div className="whitespace-nowrap text-center text-[13px] font-bold uppercase leading-tight tracking-wide" style={{ marginLeft: -8 }}>{tr("РУКОВОДСТВО НОВИЧКА", "BEGINNER'S MANUAL")}</div>
                    <div className="mt-1 text-[11px] font-normal leading-snug">{tr("1. Вещи, купленные в Ваш офис в каталоге, остаются НАВСЕГДА!", "1. Items bought for your office in the catalog stay FOREVER!")}</div>
                  </div>
                </div>
                {MANUAL_PAGES.map((p, i) => (
                  <div
                    key={p.id}
                    className="relative shrink-0"
                    style={{
                      height: STRIP_H,
                      marginTop: -TEAR_BAND,
                      ...(manual.includes(p.id)
                        ? sheetPaper(HEAD_H - TEAR_BAND + i * (STRIP_H - TEAR_BAND), tearPolygon(TEARS[i], i === 4 ? null : TEARS[i + 1]))
                        : {}),
                    }}
                  >
                    {manual.includes(p.id) && (
                      <div className="absolute inset-0 flex flex-col justify-center font-normal leading-snug text-[#261e14]" style={{ padding: `${TEAR_BAND + 4}px 14px ${TEAR_BAND + 4}px 38px` }}>
                        {p.lines.map((l, k) => (
                          <div key={k}>{k === 0 ? `${i + 2}. ${l}` : l}</div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {menu !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={() => setMenu(null)}>
          <div role="dialog" aria-modal="true" className="flex max-h-[80vh] w-[94vw] max-w-[560px] flex-col border-2 border-[#e3a812] bg-[#0f1113] p-3 font-mono text-xs font-bold text-[#e9e6da]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex shrink-0 items-center justify-between">
              <span className="flex items-center gap-2 whitespace-nowrap text-[#e3a812]">
                {menu === "tools" ? tr("ИНВЕНТАРЬ", "INVENTORY") : tr("НАВЫКИ", "SKILLS")}
              </span>
              <button type="button" onClick={() => setMenu(null)} className="h-7 border-2 border-[#e3a812] bg-[#e3a812] px-2 text-[10px] text-[#14171a]">{tr("ЗАКРЫТЬ", "CLOSE")}</button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
              {menu === "perks" && (run.perks.length ? (
                run.perks.map((p) => (
                  <div key={p} className="border-2 border-[#30353b] p-2">
                    <div className="flex items-center justify-between gap-2 text-[#e3a812]">
                      <span className="min-w-0 truncate">{perkDef(p).name}{p === "overtime" && overtimeStacks(run.perks, run.overtimeStacks) > 1 ? ` ×${overtimeStacks(run.perks, run.overtimeStacks)}` : ""}</span>
                      <span className="shrink-0 whitespace-nowrap text-[9px] text-[#868e96]">{isOneUse(p) ? tr("РАЗОВЫЙ", "ONE-USE") : tr("ПОСТОЯННЫЙ", "PERMANENT")}</span>
                    </div>
                    <div className="text-[10px] font-normal text-[#c9c6ba]">{perkDef(p).desc}</div>
                  </div>
                ))
              ) : (
                <div className="text-[#868e96]">{tr("ПОКА ПУСТО", "NOTHING YET")}</div>
              ))}
              {menu === "tools" && (run.tools.length > 0 || freeJumpers > 0 ? (
                <>
                  {TOOLS.filter((t) => t.id !== "jumper" && run.tools.includes(t.id)).map((t) => (
                    <div key={t.id} className="border-2 border-[#30353b] p-2">
                      <div className="text-[#e3a812]">
                        {t.glyph} {t.name}
                      </div>
                      <div className="text-[10px] font-normal text-[#c9c6ba]">{t.desc}</div>
                    </div>
                  ))}
                  {freeJumpers > 0 && (
                    <div className="border-2 border-[#30353b] p-2">
                      <div className="whitespace-nowrap tabular-nums text-[#e3a812]">⊔ {tr("Перемычка", "Jumper")} ×{freeJumpers}</div>
                      <div className="text-[10px] font-normal text-[#c9c6ba]">{toolDef("jumper").desc}</div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-[#868e96]">{tr("ПОКА ПУСТО", "NOTHING YET")}</div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
