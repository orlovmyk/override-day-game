import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { glyphLabel, quarterTurns, type Mods } from "../game/mods";
import { SevenSeg } from "../components/SevenSeg";
import type { PuzzleKind } from "../game/types";
import { tr } from "../game/i18n";

type Pos = { left?: number | string; right?: number | string; top?: number | string; bottom?: number | string };

interface Layout {
  screws: Pos[];
  /** Decor only: latch bars and seal strips never move. */
  latches: { pos: Pos; w: number; h: number; color: string }[];
}

const LAYOUTS: Record<PuzzleKind, Layout> = {
  "timer-code": {
    screws: [{ left: 6, top: 6 }, { right: 6, top: 6 }],
    latches: [{ pos: { left: "50%", bottom: 6 }, w: 56, h: 10, color: "#5d656e" }],
  },
  "yes-no": {
    screws: [{ left: "calc(50% - 9px)", top: 6 }, { left: "calc(50% - 9px)", bottom: 6 }],
    latches: [],
  },
  "memory-tiles": {
    screws: [{ left: 6, top: 6 }, { left: "calc(50% - 9px)", top: 6 }, { right: 6, top: 6 }],
    latches: [],
  },
  "order-seq": {
    screws: [{ left: 6, top: "calc(50% - 30px)" }, { left: 6, top: "calc(50% + 12px)" }],
    latches: [{ pos: { right: 6, top: "50%" }, w: 10, h: 64, color: "#868e96" }],
  },
  "sum-target": {
    screws: [{ left: "calc(50% - 9px)", bottom: 6 }],
    latches: [],
  },
  "parity-pick": {
    screws: [{ left: 6, top: 6 }, { right: 6, bottom: 6 }],
    latches: [{ pos: { left: 6, top: "50%" }, w: 10, h: 48, color: "#47505a" }],
  },
  "audit-grid": {
    screws: [{ left: 6, top: 6 }, { right: 6, top: 6 }],
    latches: [],
  },
  "circuit-swap": {
    screws: [{ left: 6, bottom: 6 }, { right: 6, bottom: 6 }, { right: 6, top: 6 }],
    latches: [],
  },
  "swipe-forms": {
    screws: [{ left: 6, top: 6 }, { right: 6, top: 6 }],
    latches: [{ pos: { left: "50%", bottom: 6 }, w: 40, h: 8, color: "#868e96" }],
  },
  "wire-flow": {
    screws: [{ left: 6, top: 6 }, { left: 6, bottom: 6 }, { right: 6, top: 6 }],
    latches: [],
  },
  "osc-stop": {
    screws: [{ right: 6, top: 6 }, { right: 6, bottom: 6 }],
    latches: [{ pos: { left: 6, top: "50%" }, w: 10, h: 40, color: "#47505a" }],
  },
  "valve-hold": {
    screws: [{ left: 6, bottom: 6 }, { right: 6, top: 6 }],
    latches: [{ pos: { right: 6, top: "50%" }, w: 10, h: 56, color: "#868e96" }],
  },
};

interface ShellProps {
  kind: PuzzleKind;
  children: ReactNode;
  greeting?: boolean;
  idleText?: string;
  mirror?: boolean;
  flicker?: boolean;
  glitch?: boolean;
  invert?: boolean;
}

interface GlitchBar { top: number; h: number; dx: number }

const makeGlitchBars = (): GlitchBar[] =>
  Array.from({ length: 2 + Math.floor(Math.random() * 2) }, () => ({
    top: Math.random() * 92,
    h: 8 + Math.random() * 14,
    dx: Math.round((Math.random() - 0.5) * 24),
  }));

/** Corporate hardware shell. Stretches between 330px and 560px of height; each puzzle kind has its own decorative screw / latch / seal layout (puzzle screws do not turn). */
const COMPACT_QUERY = "(max-width: 639px) and (max-height: 850px)";

function useCompact() {
  const [compact, setCompact] = useState(() => window.matchMedia(COMPACT_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(COMPACT_QUERY);
    const on = () => setCompact(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return compact;
}

export type PuzzleSkin = "security" | "rack" | "mail";

export const skinFor = (kind: PuzzleKind): PuzzleSkin => (kind === "timer-code" || kind === "osc-stop" ? "security" : kind === "memory-tiles" || kind === "order-seq" || kind === "audit-grid" || kind === "circuit-swap" || kind === "wire-flow" || kind === "valve-hold" ? "rack" : "mail");

const SkinContext = createContext<PuzzleSkin>("mail");
const RuleSlotContext = createContext<{ greeting: boolean; idleText?: string } | null>(null);
export const usePuzzleSkin = () => useContext(SkinContext);

const SHELL_CLS: Record<PuzzleSkin, string> = {
  security: "border-[#15181C] bg-[#2B3036]",
  rack: "border-[#15181C] bg-[#2B3036]",
  mail: "border-[#15181C] bg-[#2B3036]",
};
const LATCH_BORDER: Record<PuzzleSkin, string> = { security: "border-[#15181C]", rack: "border-[#15181C]", mail: "border-[#15181C]" };

export function Shell({ kind, children, greeting = false, idleText, mirror = false, flicker = false, glitch = false, invert = false }: ShellProps) {
  const lay = LAYOUTS[kind];
  const skin = skinFor(kind);
  const [dark, setDark] = useState(false);
  const [bars, setBars] = useState<GlitchBar[]>([]);
  const flickerOn = flicker;
  const glitchOn = glitch;
  useEffect(() => {
    if (!glitchOn) return;
    let off: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => {
      setBars(makeGlitchBars());
      clearTimeout(off);
      off = setTimeout(() => setBars([]), 300);
    }, 1000);
    return () => {
      clearInterval(id);
      clearTimeout(off);
      setBars([]);
    };
  }, [glitchOn]);
  useEffect(() => {
    if (!flickerOn) return;
    let dim: ReturnType<typeof setTimeout> | undefined;
    let isDark = false;
    const id = setInterval(() => {
      if (isDark || Math.random() >= 0.1) return;
      isDark = true;
      setDark(true);
      dim = setTimeout(() => {
        isDark = false;
        setDark(false);
      }, 500);
    }, 1000);
    return () => {
      clearInterval(id);
      clearTimeout(dim);
      setDark(false);
    };
  }, [flickerOn]);
  const BG = "#2B3036";
  return (
    <RuleSlotContext.Provider value={{ greeting, idleText }}>
    <SkinContext.Provider value={skin}>
      <div className={`relative flex-1 min-h-[330px] max-h-[560px] w-full overflow-hidden border-2 ${SHELL_CLS[skin]}`}>
        <div
          className="absolute inset-0 p-5 [@media(max-width:639px)_and_(max-height:850px)]:p-4 sm:p-7"
          style={{ background: BG }}
        >
          {lay.latches.map((l, i) => (
            <span
              key={i}
              className={`absolute border-2 ${LATCH_BORDER[skin]}`}
              style={{ ...l.pos, width: l.w, height: l.h, background: l.color, marginLeft: l.pos.left === "50%" ? -l.w / 2 : 0, marginTop: l.pos.top === "50%" ? -l.h / 2 : 0 }}
            />
          ))}
          <div
            className="flex h-full w-full flex-col gap-2 [@media(max-width:639px)_and_(max-height:850px)]:gap-1"
            style={mirror || invert ? { transform: mirror ? "scaleX(-1)" : undefined, filter: invert ? "invert(1)" : undefined } : undefined}
          >
            {children}
          </div>
          {dark && <div aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-[#050607]/95" />}
          {bars.length > 0 && (
            <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {bars.map((b, i) => (
                <div key={i} className="absolute bg-black" style={{ top: `${b.top}%`, height: b.h, left: b.dx - 12, right: -b.dx - 12 }} />
              ))}
            </div>
          )}
        </div>
      </div>
    </SkinContext.Provider>
    </RuleSlotContext.Provider>
  );
}

/** The single per-puzzle rule: two digits swap places. Always rendered so the layout never shifts. */
const RULE_CLS: Record<PuzzleSkin, string> = {
  security: "border-[#5d656e] bg-[#1a1e23] text-[#d7dde2]",
  rack: "border-[#5d656e] bg-[#1a1e23] text-[#d7dde2]",
  mail: "border-[#5d656e] bg-[#1a1e23] text-[#d7dde2]",
};

export const RuleRow = ({ rule }: { rule: [number, number] | null }) => {
  const skin = useContext(SkinContext);
  const slot = useContext(RuleSlotContext);
  return (
  <div className={`flex h-7 [@media(max-width:639px)_and_(max-height:850px)]:h-5 min-w-0 shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap border-2 border-dashed px-1.5 ${RULE_CLS[skin]} font-mono text-[10px] font-bold sm:text-[11px]`}>
    {rule ? (
      <>
        {tr("ПРАВИЛО", "RULE")}
        <span className="flex items-center gap-1.5 bg-[#14171a] px-1.5 py-0.5">
          <SevenSeg text={String(rule[0])} height={14} gap={0} on="#e9e6da" off="#262b31" />
          <span className="text-[#9AA0A6]">⇄</span>
          <SevenSeg text={String(rule[1])} height={14} gap={0} on="#e9e6da" off="#262b31" />
        </span>
        {tr("МЕНЯЮТСЯ МЕСТАМИ", "SWAPPED")}
      </>
    ) : (
      <span className="min-w-0 truncate text-[#e9e6da]">{slot?.idleText ?? tr("ПРАВИЛ НЕТ", "NO RULES")}</span>
    )}
  </div>
  );
};

const BANNER_CLS: Record<PuzzleSkin, string> = {
  security: "border-[#15181C] bg-[#1a1e23] text-[#d7dde2]",
  rack: "border-[#15181C] bg-[#1a1e23] text-[#d7dde2]",
  mail: "border-[#15181C] bg-[#1a1e23] text-[#d7dde2]",
};

export const Banner = ({ children }: { children: ReactNode }) => {
  const skin = useContext(SkinContext);
  return (
    <div className={`relative z-10 flex h-9 [@media(max-width:639px)_and_(max-height:850px)]:h-7 shrink-0 items-center justify-center whitespace-nowrap border-2 ${BANNER_CLS[skin]} px-1 font-mono text-[11px] font-bold tabular-nums sm:text-[13px]`}>
      {skin === "security" && (
        <span className="mr-2 flex shrink-0 items-center gap-1">
          <span className="h-1.5 w-6 bg-[#5d656e]" />
          <span className="text-[9px] tracking-widest text-[#9AA0A6]">ACCESS</span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#868e96]" />
        </span>
      )}
      {children}
    </div>
  );
};

const DISPLAY_CLS: Record<PuzzleSkin, string> = {
  security: "border-[#47505a] bg-[#14171a] text-[#e9e6da]",
  rack: "border-[#47505a] bg-[#14171a] text-[#e9e6da]",
  mail: "border-[#47505a] bg-[#14171a] text-[#e9e6da]",
};

export const Display = ({ children }: { children: ReactNode }) => {
  const skin = useContext(SkinContext);
  return (
    <div className={`flex h-[52px] [@media(max-width:639px)_and_(max-height:850px)]:h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap border-2 ${DISPLAY_CLS[skin]} font-mono text-2xl font-bold tabular-nums`}>
      {children}
    </div>
  );
};

export const Actions = ({ children }: { children: ReactNode }) => <div className="relative z-10 flex h-11 [@media(max-width:639px)_and_(max-height:850px)]:h-9 shrink-0 gap-2 sm:h-9">{children}</div>;

const ACTION_CLS: Record<PuzzleSkin, string> = {
  security: "border-[#15181C] bg-[#5d656e] text-[#e9e6da] shadow-[0_2px_0_#15181C]",
  rack: "border-[#15181C] bg-[#5d656e] text-[#e9e6da] shadow-[0_2px_0_#15181C]",
  mail: "border-[#15181C] bg-[#5d656e] text-[#e9e6da] shadow-[0_2px_0_#15181C]",
};

export function ActionBtn({ children, onClick, disabled, confirm }: { children: ReactNode; onClick: () => void; disabled?: boolean; confirm?: boolean }) {
  const skin = useContext(SkinContext);
  const cls = confirm ? "border-[#15181C] bg-[#c8ced4] text-[#14171a] shadow-[0_2px_0_#15181C]" : ACTION_CLS[skin];
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`press flex-1 whitespace-nowrap border-2 ${cls} font-mono text-sm font-bold disabled:opacity-40 sm:text-xs`}
    >
      {children}
    </button>
  );
}

export type KeyState = "sel" | "lit" | "ok" | "bad";

interface KeypadProps {
  digits: number[];
  state?: Partial<Record<number, KeyState>>;
  disabled?: boolean;
  onPress: (d: number) => void;
  mods: Mods;
  /** Shuffle the cell order once when the puzzle opens (order and parity puzzles). */
  shuffle?: boolean;
  /** Bottom row ⌫ 0 ✓ (security terminal): never rotated, never drummed. */
  footer?: { onBack: () => void; onOk: () => void; okDisabled: boolean; okTone?: "ok" | "bad" };
}

const KEY_BG: Record<PuzzleSkin, Record<KeyState, { bg: string; fg: string }>> = {
  security: {
    sel: { bg: "#1f2428", fg: "#f1f3f5" },
    lit: { bg: "#f1f3f5", fg: "#14171a" },
    ok: { bg: "#2F7D5B", fg: "#e8eae9" },
    bad: { bg: "#b3261e", fg: "#ffffff" },
  },
  rack: {
    sel: { bg: "#1f2428", fg: "#f1f3f5" },
    lit: { bg: "#f1f3f5", fg: "#14171a" },
    ok: { bg: "#2F7D5B", fg: "#e8eae9" },
    bad: { bg: "#b3261e", fg: "#ffffff" },
  },
  mail: {
    sel: { bg: "#1f2428", fg: "#f1f3f5" },
    lit: { bg: "#f1f3f5", fg: "#14171a" },
    ok: { bg: "#2F7D5B", fg: "#e8eae9" },
    bad: { bg: "#b3261e", fg: "#ffffff" },
  },
};

const KEY_CLS: Record<PuzzleSkin, string> = {
  security: "border border-[#15181C] bg-[#8b9299] text-[#14171a] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_0_#15181C]",
  rack: "border border-[#15181C] bg-[#8b9299] text-[#14171a] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_0_#15181C]",
  mail: "border border-[#15181C] bg-[#8b9299] text-[#14171a] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_0_#15181C]",
};
const DEAD_CLS: Record<PuzzleSkin, string> = {
  security: "!bg-[#454b52] !text-[#2b3036] opacity-55",
  rack: "!bg-[#454b52] !text-[#2b3036] opacity-55",
  mail: "!bg-[#454b52] !text-[#2b3036] opacity-55",
};
const PAD_CLS: Record<PuzzleSkin, string> = {
  security: "border border-[#15181C] bg-[#1a1e23]",
  rack: "border border-[#15181C] bg-[#1a1e23]",
  mail: "border border-[#15181C] bg-[#1a1e23]",
};
const KEY_FOOT = {
  back: {
    security: "border-[#15181C] bg-[#5d656e] text-[#e9e6da] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_0_#15181C]",
    rack: "border-[#15181C] bg-[#5d656e] text-[#e9e6da] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_0_#15181C]",
    mail: "border-[#15181C] bg-[#5d656e] text-[#e9e6da] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_0_#15181C]",
  },
  ok: {
    security: "border-[#15181C] bg-[#c8ced4] text-[#14171a] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_0_#15181C]",
    rack: "border-[#15181C] bg-[#c8ced4] text-[#14171a] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_0_#15181C]",
    mail: "border-[#15181C] bg-[#c8ced4] text-[#14171a] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_0_#15181C]",
  },
} as const;

const shuffledCells = () => {
  const a = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const DRUM_SHIFT = [1, -1, 1];
export const OPEN_DELAY = 350;
export const TURN_MS = 700;

/** Local-axis rotation of a turned new puzzle: degrees and the fit scale (1 until the turn starts). */
export const TurnContext = createContext({ deg: 0, scale: 1 });

/** Turns only the puzzle field of a new puzzle (banner, rules and buttons stay upright) by the rotate mod. 90° turns are scaled to fit the box so nothing clips, except centered square content (`square`) which already fits at scale 1; the box itself never changes size. */
export function TurnBox({ rotate, square = false, children }: { rotate: Mods["rotate"]; square?: boolean; children: ReactNode }) {
  const [rot] = useState(() => quarterTurns(rotate));
  const [turned, setTurned] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!rot) return;
    const t = window.setTimeout(() => setTurned(true), OPEN_DELAY);
    return () => clearTimeout(t);
  }, [rot]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || Math.abs(rot) !== 1) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rot]);
  const fit = !square && Math.abs(rot) === 1 && size.w > 0 && size.h > 0 ? Math.min(size.w / size.h, size.h / size.w) : 1;
  const deg = turned ? rot * 90 : 0;
  const scale = turned ? fit : 1;
  return (
    <TurnContext.Provider value={{ deg, scale }}>
      <div ref={ref} className="relative h-full min-h-0 w-full flex-1 overflow-hidden">
        <div
          className="absolute inset-0 flex min-h-0 flex-col"
          style={rot ? { transform: `rotate(${deg}deg) scale(${scale})`, transition: `transform ${TURN_MS}ms ease-in-out` } : undefined}
        >
          {children}
        </div>
      </div>
    </TurnContext.Provider>
  );
}
const DRUM_MS = 600;
const HIDE_AFTER_MS = 2000;

/** Shared square 3×3 pad (1–9). The mods turn it, drum its rows, hide or distort the digits; all one-shot on open. */
export function Keypad({ digits, state = {}, disabled, onPress, mods, shuffle, footer }: KeypadProps) {
  // Square keys: 3 rows of 84 px, or 3 rows of 61 px plus the ⌫ 0 ✓ row, both filling the 268 px pad area (compact: 156 px area, 46/36 px keys, 4 px gaps).
  const compact = useCompact();
  const skin = useContext(SkinContext);
  const cell = compact ? (footer ? 36 : 46) : footer ? 61 : 84;
  const gap = compact ? 4 : 8;
  const gapCls = compact ? "gap-1" : "gap-2";
  const [order] = useState(() => (shuffle ? shuffledCells() : [1, 2, 3, 4, 5, 6, 7, 8, 9]));
  const [rot] = useState(() => quarterTurns(mods.rotate));
  const [turned, setTurned] = useState(false);
  const [drum, setDrum] = useState<0 | 1 | 2>(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const timers: number[] = [];
    let t = OPEN_DELAY;
    if (rot) {
      timers.push(window.setTimeout(() => setTurned(true), t));
      t += TURN_MS + 150;
    }
    if (mods.drum) {
      timers.push(window.setTimeout(() => setDrum(1), t));
      timers.push(window.setTimeout(() => setDrum(2), t + DRUM_MS));
      t += DRUM_MS + 150;
    }
    if (mods.hide) timers.push(window.setTimeout(() => setHidden(true), t + HIDE_AFTER_MS));
    return () => timers.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = [0, 1, 2].map((r) => {
    const cells = order.slice(r * 3, r * 3 + 3);
    if (drum !== 2) return cells;
    return DRUM_SHIFT[r] > 0 ? [cells[2], cells[0], cells[1]] : [cells[1], cells[2], cells[0]];
  });
  const size = mods.glyph === "words" ? "text-[11px]" : mods.glyph === "off" ? "text-3xl" : "text-xl";
  const label = (d: number, visible: boolean) => (
    <span className={`transition-opacity ${hidden ? "opacity-0 group-active:opacity-100" : ""}`}>{visible ? glyphLabel(d, mods.glyph) : "·"}</span>
  );

  return (
    <div className={`flex h-[268px] shrink-0 flex-col items-center justify-center ${gapCls} ${PAD_CLS[skin]} box-border [@media(max-width:639px)_and_(max-height:850px)]:h-[156px]`}>
      <div className={`flex flex-col ${gapCls}`} style={{ transform: `rotate(${turned ? rot * 90 : 0}deg)`, transition: `transform ${TURN_MS}ms ease-in-out` }}>
        {rows.map((row, r) => (
          <div
            key={r}
            className={`flex ${gapCls}`}
            style={{ transform: drum === 1 ? `translateX(${DRUM_SHIFT[r] * (cell + gap)}px)` : "none", transition: drum === 1 ? `transform ${DRUM_MS}ms ease-in-out` : "none" }}
          >
            {row.map((d) => {
              const live = digits.includes(d);
              const st = state[d];
              return (
                <button
                  key={d}
                  type="button"
                  disabled={!live || disabled}
                  onClick={() => onPress(d)}
                  className={`press group ${KEY_CLS[skin]} ${!live && !st ? DEAD_CLS[skin] : ""} font-mono ${size} font-bold tabular-nums disabled:cursor-default`}
                  style={{ width: cell, height: cell, ...(st ? { background: KEY_BG[skin][st].bg, color: KEY_BG[skin][st].fg } : {}) }}
                >
                  {label(d, live || !!st)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {footer && (
        <div className={`flex ${gapCls}`}>
          <button type="button" disabled={disabled} onClick={footer.onBack} aria-label={tr("Стереть", "Erase")} style={{ width: cell, height: cell }} className={`press border ${KEY_FOOT.back[skin]} font-mono text-2xl font-bold`}>
            ⌫
          </button>
          <button type="button" disabled={disabled} onClick={() => onPress(0)} style={{ width: cell, height: cell }} className={`press group ${KEY_CLS[skin]} font-mono ${size} font-bold tabular-nums`}>
            {label(0, true)}
          </button>
          <button type="button" disabled={disabled || footer.okDisabled} onClick={footer.onOk} aria-label={tr("Ввод", "Enter")} style={{ width: cell, height: cell, ...(footer.okTone ? { background: KEY_BG[skin][footer.okTone].bg, color: KEY_BG[skin][footer.okTone].fg } : {}) }} className={`press border ${KEY_FOOT.ok[skin]} font-mono text-2xl font-bold ${footer.okTone ? "" : "disabled:opacity-40"}`}>
            ✓
          </button>
        </div>
      )}
    </div>
  );
}
