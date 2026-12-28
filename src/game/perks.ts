import type { PerkId, PuzzlePool, ToolId } from "./types";
import { dayMod } from "./mods";
import { tr } from "./i18n";

export interface PerkDef {
  id: PerkId;
  name: string;
  desc: string;
  /** Shop price. Later perks use 180°-rotatable digits only (0, 1, 2, 5, 6, 8, 9); early ramp/combo perks may use any digits. */
  base: number;
  /** Contraband-only perks never appear in the regular shop slots. */
  contraband?: boolean;
  /** One-use perks do not occupy a permanent slot and are spent or expire at day close. */
  oneUse?: boolean;
  /** Temporarily disabled: hidden from the shop and from end-of-run unlocks. Remove the flag to re-enable. */
  disabled?: boolean;
}

const RAW_PERKS: PerkDef[] = [
  { id: "hate4", name: "Ненавижу 4", desc: "Четвёрки исчезают из пазлов и секунд. Время ×1.33, выплата +0.35.", base: 40, disabled: true },
  { id: "flip6", name: "Перевернуть 9", desc: "9 становится 6: таймер, пазлы, цены. Кредиты и время — один раз, при покупке.", base: 60, oneUse: true, disabled: true },
  { id: "pair", name: "Пара!", desc: "Секунды-пары (55, 44…) стопорят фитиль на 1 с.", base: 85 },
  { id: "ladder", name: "Лесенка", desc: "Секунды-лесенка (54, 43…) стопорят фитиль на 1 с.", base: 90 },
  { id: "blind", name: "Вслепую", desc: "Часы закрыты плитой на 2 винтах. Пока плита на месте — выплата +0.5.", base: 85 },
  { id: "typo", name: "Опечатка", desc: "Отматывает одну ошибку: первая ошибка не засчитывается, навык расходуется.", base: 25, oneUse: true },
  { id: "negerr", name: "Отрицательная ошибка", desc: "Даёт +1 допустимую ошибку: старт с −1. Бонус за чистый день — только при 0 ошибок.", base: 85 },
  { id: "onlyEven", name: "Is It Odd?", desc: "Только чётные: на таймере и в пазлах. Время ×2, множ. ×2.", base: 90 },
  { id: "overclock", name: "Оверклок", desc: "Часы идут ×2 быстрее, база ×2.", base: 125 },
  { id: "overtime", name: "Овертайм", desc: "+1 слот овертайма.", base: 95 },
  { id: "tripleThree", name: "Три тройки", desc: "Первые 3 с каждого пазла часы не идут.", base: 330, contraband: true },
  { id: "rush", name: "Спешка", desc: "Фитиль −30%, база +5.", base: 35 },
  { id: "ascetic", name: "Аскеза", desc: "Пропуски отключены, выплата +0.5.", base: 30 },
  { id: "smokeBreak", name: "Перекур", desc: "Фитиль +35%, выплата −0.25.", base: 15 },
  { id: "sprint", name: "Спринт", desc: "Решил до 40% фитиля — выплата +0.4, после 75% — −0.2.", base: 20 },
  { id: "fragile", name: "Хрупкая кнопка", desc: "−1 допустимая ошибка, база +10.", base: 65 },
  { id: "shortShift", name: "Короткая смена", desc: "Часы забега ×1.25 быстрее, выплата +0.6.", base: 85 },
  { id: "noMistake", name: "Без права", desc: "0 ошибок на пазле — база +5. Ошибка снимает 5 с фитиля.", base: 90 },
  { id: "easySched", name: "Лёгкий график", desc: "Часы забега ×0.8 медленнее, выплата −0.25.", base: 65 },
  { id: "stingyBoss", name: "Скупой босс", desc: "Реролл в 2 раза дороже, база +5.", base: 80 },
  { id: "rookie", name: "Премия новичка", desc: "След. пазл: база +5.", base: 10, oneUse: true, disabled: true },
  { id: "envelope", name: "Конверт", desc: "След. пазл: база +10.", base: 25, oneUse: true },
  { id: "crunch", name: "Аврал", desc: "След. пазл: фитиль ×2 быстрее, выплата ×2.", base: 35, oneUse: true },
  { id: "bonus13", name: "13-я зарплата", desc: "След. пазл: выплата +10.", base: 50, oneUse: true, disabled: true },
  { id: "tweezers", name: "Пинцет", desc: "Первая ошибка на след. пазле не снимает время от «Без права», не сбивает «Штиль» и бонус чистого дня.", base: 15, oneUse: true },
  { id: "coffee", name: "Кофе", desc: "Фитиль +15%.", base: 15 },
  { id: "pencil", name: "Карандаш", desc: "Выплата +0.15.", base: 20 },
  { id: "coupon", name: "Купон", desc: "Первый реролл в каждом магазине −50%.", base: 25 },
  { id: "intern", name: "Стажёр", desc: "+1 пропуск сразу.", base: 30, oneUse: true },
  { id: "glue", name: "Клей", desc: "Бонус за чистый день +10.", base: 30 },
  { id: "calm", name: "Штиль", desc: "0 ошибок на пазле — выплата +0.35.", base: 40 },
  { id: "lastMinute", name: "Горящая путёвка", desc: "Решил в последние 25% фитиля — база +10.", base: 45 },
];

const PERKS_EN: Partial<Record<PerkId, { name: string; desc: string }>> = {
  hate4: { name: "I Hate 4", desc: "Fours vanish from puzzles and seconds. Time ×1.33, payout +0.35." },
  flip6: { name: "Flip the 9", desc: "9 becomes 6: timer, puzzles, prices. Credits and time convert once, on purchase." },
  pair: { name: "Pair!", desc: "Paired seconds (55, 44…) halt the fuse for 1 s." },
  ladder: { name: "Ladder", desc: "Ladder seconds (54, 43…) halt the fuse for 1 s." },
  blind: { name: "Blind", desc: "The clock is covered by a plate with 2 screws. While the plate stays on, payout +0.5." },
  typo: { name: "Typo", desc: "Rewinds one mistake: the first mistake is not counted, the skill is spent." },
  negerr: { name: "Negative Error", desc: "Grants +1 allowed mistake: start at −1. Clean-day bonus only at 0 mistakes." },
  onlyEven: { name: "Is It Odd?", desc: "Even digits only: on the timer and in puzzles. Time ×2, mult. ×2." },
  overclock: { name: "Overclock", desc: "The clock runs ×2 faster, base ×2." },
  overtime: { name: "Overtime", desc: "+1 overtime slot." },
  tripleThree: { name: "Three Threes", desc: "The clock does not run for the first 3 s of every puzzle." },
  rush: { name: "Rush", desc: "Fuse −30%, base +5." },
  ascetic: { name: "Asceticism", desc: "Skips disabled, payout +0.5." },
  smokeBreak: { name: "Smoke Break", desc: "Fuse +35%, payout −0.25." },
  sprint: { name: "Sprint", desc: "Solved within 40% of the fuse: payout +0.4; after 75%: −0.2." },
  fragile: { name: "Fragile Button", desc: "−1 allowed mistake, base +10." },
  shortShift: { name: "Short Shift", desc: "Run clock ×1.25 faster, payout +0.6." },
  noMistake: { name: "No Right", desc: "0 mistakes on a puzzle: base +5. A mistake removes 5 s from the fuse." },
  easySched: { name: "Easy Schedule", desc: "Run clock ×0.8 slower, payout −0.25." },
  stingyBoss: { name: "Stingy Boss", desc: "Reroll costs 2× more, base +5." },
  rookie: { name: "Rookie Bonus", desc: "Next puzzle: base +5." },
  envelope: { name: "Envelope", desc: "Next puzzle: base +10." },
  crunch: { name: "Crunch", desc: "Next puzzle: fuse ×2 faster, payout ×2." },
  bonus13: { name: "13th Salary", desc: "Next puzzle: payout +10." },
  tweezers: { name: "Tweezers", desc: "The first mistake on the next puzzle does not remove time from “No Right”, does not break “Calm” or the clean-day bonus." },
  coffee: { name: "Coffee", desc: "Fuse +15%." },
  pencil: { name: "Pencil", desc: "Payout +0.15." },
  coupon: { name: "Coupon", desc: "First reroll in each shop −50%." },
  intern: { name: "Intern", desc: "+1 skip immediately." },
  glue: { name: "Glue", desc: "Clean-day bonus +10." },
  calm: { name: "Calm", desc: "0 mistakes on a puzzle: payout +0.35." },
  lastMinute: { name: "Last-Minute Deal", desc: "Solved in the last 25% of the fuse: base +10." },
};

export const PERKS: PerkDef[] = RAW_PERKS.map((p) => ({
  ...p,
  get name() {
    return tr(p.name, PERKS_EN[p.id]?.name ?? p.name);
  },
  get desc() {
    return tr(p.desc, PERKS_EN[p.id]?.desc ?? p.desc);
  },
}));

export const SOLVE_ONE_USE_PERKS: PerkId[] = ["rookie", "envelope", "crunch", "bonus13"];

export const perkDef = (id: string) => PERKS.find((p) => p.id === id)!;
export const isOneUse = (id: string) => !!perkDef(id).oneUse;
export const isPerkDisabled = (id: string) => !!PERKS.find((p) => p.id === id)?.disabled;

export interface ToolDef {
  id: ToolId;
  name: string;
  glyph: string;
  desc: string;
  base: number;
}

export const TOOLS: ToolDef[] = [
  {
    id: "screwdriver",
    get name() {
      return tr("Отвёртка", "Screwdriver");
    },
    glyph: "⚙",
    get desc() {
      return tr("Откручивает винты: часы, сервисные панели.", "Unscrews screws: clock, service panels.");
    },
    base: 50,
  },
  {
    id: "jumper",
    get name() {
      return tr("Перемычка", "Jumper");
    },
    glyph: "⊔",
    get desc() {
      return tr("НЕ ДЛЯ СМЕНЫ", "NOT FOR SHIFT USE");
    },
    base: 15,
  },
];

export const toolDef = (id: string) => TOOLS.find((t) => t.id === id)!;

export const MANUAL_BASE = 25;
export const START_CREDITS = 0;
export const REROLL_STEPS = [25, 65, 85] as const;
export const REROLL_COST = REROLL_STEPS[0];
/** Rounds down to a multiple of 5. */
export const floor5 = (n: number): number => Math.floor(n / 5) * 5;
export function rerollCost(rerolls = 0, perks: PerkId[] = []): number {
  let cost: number = REROLL_STEPS[Math.min(rerolls, REROLL_STEPS.length - 1)];
  if (has(perks, "stingyBoss")) cost *= 2;
  if (rerolls === 0 && has(perks, "coupon")) cost = Math.max(5, floor5(cost * 0.5));
  return cost;
}
export const dayRent = (day: number): number => (day <= 1 ? 0 : 5 * day);
export const perkSellValue = (id: PerkId) => floor5(perkDef(id).base / 2);
export const START_SKIPS = 2;
export const BASE_SOLVE = 5;
export const CLEAN_BONUS = 10;
export const BASE_OVERTIME_CAP = 1;
export const MAX_OVERTIME_CAP = 4;
export const MAX_OVERTIME_STACKS = MAX_OVERTIME_CAP - BASE_OVERTIME_CAP;
export const overtimeStacks = (perks: PerkId[], stacks?: number): number => (perks.includes("overtime") ? Math.min(MAX_OVERTIME_STACKS, Math.max(1, stacks ?? 1)) : 0);
export const overtimeCap = (perks: PerkId[], stacks?: number): number => Math.min(MAX_OVERTIME_CAP, BASE_OVERTIME_CAP + overtimeStacks(perks, stacks));
export const overtimePrice = (stacks: number): number => floor5(95 * Math.pow(2, stacks));
export const offerBase = (o: { kind: string; id: string; base: number }, perks: PerkId[], stacks?: number): number => (o.kind === "perk" && o.id === "overtime" ? overtimePrice(overtimeStacks(perks, stacks)) : o.base);
/** 900 seconds = 15 minutes; the clock displays elapsed time MM:SS:ZZ 00:00:00 -> 15:00:00. */
export const SHIFT_UNITS = 900;

export const STARTER_PERKS: PerkId[] = ["hate4", "flip6", "pair", "typo", "overtime", "rush", "ascetic", "smokeBreak", "sprint", "rookie", "envelope", "crunch", "bonus13", "coffee", "pencil", "coupon", "intern"];
export const UNLOCK_ORDER: PerkId[] = ["onlyEven", "ladder", "blind", "negerr", "overclock", "fragile", "shortShift", "noMistake", "easySched", "stingyBoss", "tweezers", "glue", "calm", "lastMinute"];

export function dayTarget(day: number): number {
  return 1 + Math.floor((Math.max(1, day) - 1) / 2);
}

export const overtimeCount = (solved: number, target: number): number => Math.max(0, solved - target);
export const overtimeMult = (solved: number, target: number): number => {
  const ot = overtimeCount(solved, target);
  return 1 + 0.5 * ot;
};
export const shiftBank = (dayEarned: number, solved: number, target: number): number =>
  floor5(dayEarned * overtimeMult(solved, target));
/** Stage of the puzzle currently being played: 0 before plan, N while risking overtime #N (callers clamp to the overtime cap). */
export const activeOvertimeStage = (solved: number, target: number): number => (solved < target ? 0 : solved - target + 1);
export const overtimeFuseMult = (solved: number, target: number): number => {
  const s = activeOvertimeStage(solved, target);
  return 1 + 0.25 * s;
};

export function calcBaseSolve(_day: number, perks: PerkId[] = [], opts?: { puzzleErrors?: number; fuseElapsedRatio?: number; decorBase?: number }): number {
  let base = BASE_SOLVE + (opts?.decorBase ?? 0);
  if (has(perks, "rush")) base += 5;
  if (has(perks, "fragile")) base += 10;
  if (has(perks, "stingyBoss")) base += 5;
  if (has(perks, "noMistake") && opts?.puzzleErrors === 0) base += 5;
  if (has(perks, "rookie")) base += 5;
  if (has(perks, "envelope")) base += 10;
  if (has(perks, "lastMinute") && opts?.fuseElapsedRatio !== undefined && opts.fuseElapsedRatio >= 0.75) base += 10;
  base = Math.max(5, base);
  if (has(perks, "overclock")) base *= 2;
  return base;
}

export function dayBaseSolve(day: number, perks: PerkId[] = [], opts?: { puzzleErrors?: number; fuseElapsedRatio?: number; decorBase?: number }): number {
  return calcBaseSolve(day, perks, opts);
}

export function dayCleanBonus(_day: number, perks: PerkId[] = []): number {
  return CLEAN_BONUS + (has(perks, "glue") ? 10 : 0);
}

/** Live payout multiplier: every perk that speeds up or breaks the clock raises it. */
export function calcMultiplier(perks: PerkId[], plateCovered = false, opts?: { fuseElapsedRatio?: number; puzzleErrors?: number; decorMult?: number }): number {
  let m = 1 + (opts?.decorMult ?? 0);
  if (has(perks, "pencil")) m += 0.15;
  if (has(perks, "bonus13")) m += 10;
  if (has(perks, "calm") && opts?.puzzleErrors === 0) m += 0.35;
  if (has(perks, "hate4")) m += 0.35;
  if (has(perks, "blind") && plateCovered) m += 0.5;
  if (has(perks, "ascetic")) m += 0.5;
  if (has(perks, "smokeBreak")) m -= 0.25;
  if (has(perks, "shortShift")) m += 0.6;
  if (has(perks, "easySched")) m -= 0.25;
  if (has(perks, "sprint") && opts?.fuseElapsedRatio !== undefined) {
    if (opts.fuseElapsedRatio <= 0.4) m += 0.4;
    else if (opts.fuseElapsedRatio >= 0.75) m -= 0.2;
  }
  m = Math.max(0.5, m);
  if (has(perks, "onlyEven")) m *= 2;
  if (has(perks, "crunch")) m *= 2;
  return Math.max(0.5, m);
}

export function runClockSpeed(perks: PerkId[]): number {
  return (has(perks, "shortShift") ? 1.25 : 1) * (has(perks, "easySched") ? 0.8 : 1);
}

export function maxErrorsForRun(perks: PerkId[], decorBonus = 0): number {
  return Math.max(1, 1 + decorBonus - (has(perks, "fragile") ? 1 : 0));
}

export const fmtMult = (m: number) => `×${m.toFixed(2)}`;

export const has = (perks: PerkId[], id: PerkId) => perks.includes(id);

/** Per-character digit bending (9→6). */
export function mapChar(c: string, perks: PerkId[]): string {
  if (c === "9" && has(perks, "flip6")) return "6";
  return c;
}

/** Decimal bend. A 0 or negative number is returned untouched, so nothing loops at 0. */
export function transformNumber(n: number, perks: PerkId[]): number {
  if (n <= 0) return n;
  return parseInt(String(n).split("").map((c) => mapChar(c, perks)).join(""), 10);
}

/** Shop price: `text` is drawn on the 7-segment tag; `cost` is what is charged. */
export function priceInfo(base: number, perks: PerkId[]): { text: string; cost: number; invalid: boolean } {
  const rawText = String(transformNumber(base, perks));
  return { text: rawText, cost: parseInt(rawText, 10), invalid: false };
}

/** Balance conversion done once when a digit-bending perk is bought. */
export function convertBalance(credits: number, perks: PerkId[], id: PerkId): number {
  if (credits <= 0) return credits;
  if (id === "flip6") return transformNumber(credits, perks);
  return credits;
}

/** Fuse fill time in seconds: linear daily fuse, 15 s on Day 1, -1 s per day, min 5 s. */
export function calcFuseSeconds(day: number, seed = 1, perks: PerkId[] = [], poolKind: PuzzlePool = "new", bonusSec = 0): number {
  let sec = dayMod(day, seed, poolKind).fuseSec;
  if (has(perks, "rush")) sec *= 0.7;
  if (has(perks, "smokeBreak")) sec *= 1.35;
  if (has(perks, "coffee")) sec *= 1.15;
  if (has(perks, "crunch")) sec *= 0.5;
  return Math.max(5, Math.round(sec)) + bonusSec;
}

export const fuseSeconds = (day: number, seed = 1, perks: PerkId[] = [], poolKind: PuzzlePool = "new", bonusSec = 0) => calcFuseSeconds(day, seed, perks, poolKind, bonusSec);
