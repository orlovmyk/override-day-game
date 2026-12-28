import { has, SHIFT_UNITS } from "./perks";
import { tr } from "./i18n";
import type { PerkId } from "./types";

export interface ClockState {
  t: number;
  freeze: number;
  /** Bumped on each pair/ladder second; the puzzle fuse pauses for 1 s per bump. */
  fusePauseSeq: number;
  flash: number;
  label: string;
  /** Last displayed whole elapsed second. */
  lastWhole: number;
}

/** Elapsed seconds shown on the clock; t counts remaining seconds down. */
export const elapsedOf = (t: number) => Math.min(SHIFT_UNITS, Math.max(0, SHIFT_UNITS - t));

export const initClock = (total: number): ClockState => ({ t: total, freeze: 0, fusePauseSeq: 0, flash: 0, label: "", lastWhole: Math.floor(elapsedOf(total)) });

const pad2 = (n: number) => String(n).padStart(2, "0");

const EVEN_60 = Array.from({ length: 60 }, (_, i) => i).filter((n) => n % 2 === 0);

/** Two-character seconds field exactly as drawn; perks read this and never the ms tail. */
export const shownSec = (w: number, _perks: PerkId[]) => pad2(w % 60);

function skipped(w: number, perks: PerkId[]): boolean {
  if (has(perks, "hate4") && shownSec(w, perks).includes("4")) return true;
  if (has(perks, "onlyEven") && w % 2 !== 0) return true;
  return false;
}

export type UnitMode = "room" | "pc";

/** Perks read only the displayed whole elapsed seconds (MM:SS). Banned seconds are jumped over forward; the end of the shift is never skipped. */
export function tickClock(c: ClockState, dt: number, rate: number, perks: PerkId[], unitMode: UnitMode = "pc"): ClockState {
  let { t, freeze, fusePauseSeq, flash, label, lastWhole } = c;
  flash = Math.max(0, flash - dt);
  void unitMode;
  let step = dt;
  if (freeze > 0) {
    if (freeze > step) return { t, freeze: freeze - step, fusePauseSeq, flash, label, lastWhole };
    step -= freeze;
    freeze = 0;
  }
  t = Math.max(0, t - step * rate);
  let whole = Math.floor(elapsedOf(t));
  let w = whole;
  while (w < SHIFT_UNITS && skipped(w, perks)) w++;
  if (w !== whole) {
    whole = w;
    t = Math.max(0, SHIFT_UNITS - w);
  }
  if (whole !== lastWhole) {
    lastWhole = whole;
    if (whole > 0 && t > 0) {
      const s = shownSec(whole, perks);
      const pair = has(perks, "pair") && s[0] === s[1];
      const ladder = has(perks, "ladder") && Number(s[0]) - Number(s[1]) === 1;
      if (pair || ladder) {
        fusePauseSeq += 1;
        flash = 1.2;
        label = pair ? tr("ПАРА! +1 С", "PAIR! +1 S") : tr("ЛЕСЕНКА! +1 С", "LADDER! +1 S");
      }
    }
  }
  return { t, freeze, fusePauseSeq, flash, label, lastWhole };
}

export interface ClockText {
  /** Main 7-segment readout: MM:SS:ZZ (00–59 sub-seconds), same in the office and the PC. */
  text: string;
  /** Always empty: milliseconds are not rendered. */
  ms: string;
  unit: string;
}

export function fmtClock(t: number, perks: PerkId[], unitMode: UnitMode): ClockText {
  void unitMode;
  const elapsed = elapsedOf(t);
  const w = Number.isInteger(t) ? elapsed : SHIFT_UNITS - Math.ceil(Math.min(SHIFT_UNITS, Math.max(0, t)));
  const frac = elapsed >= SHIFT_UNITS || Number.isInteger(t) ? 0 : 1 - (t - Math.floor(t));
  const pool = has(perks, "onlyEven") ? EVEN_60 : null;
  const zz = pool ? pool[Math.min(pool.length - 1, Math.floor(frac * pool.length))] : Math.min(59, Math.floor(frac * 60));
  return { text: `${pad2(Math.floor(w / 60))}:${pad2(w % 60)}:${pad2(zz)}`, ms: "", unit: tr("МИНУТЫ", "MINUTES") };
}

/** Old HH:MM:SS shape of the PC seconds; the timer-code puzzle reads its digits from here. */
export function fmtPuzzleClock(t: number, _perks: PerkId[]): string {
  const w = Math.floor(t);
  return `${pad2(Math.floor(w / 3600))}:${pad2(Math.floor((w % 3600) / 60))}:${pad2(w % 60)}`;
}
