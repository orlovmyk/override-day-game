import { mulberry32 } from "../puzzles/generate";
import type { PuzzlePool } from "./types";
import { tr } from "./i18n";

/** Debug-toggled puzzle complications. Everything is off by default. */
export interface Mods {
  swap: boolean;
  shuffle: boolean;
  rotate: "off" | "random" | "right" | "flip" | "left";
  drum: boolean;
  hide: boolean;
  glyph: "off" | "roman" | "binary" | "words";
  mirror: boolean;
  flicker: boolean;
  glitch: boolean;
  invert: boolean;
  memory: boolean;
  vanish: boolean;
  babel: boolean;
}

export const NO_MODS: Mods = { swap: false, shuffle: false, rotate: "off", drum: false, hide: false, glyph: "off", mirror: false, flicker: false, glitch: false, invert: false, memory: false, vanish: false, babel: false };

export interface DayMod {
  label: string;
  short: string;
  mods: Partial<Mods>;
  fuseSec: number;
}

type Group = "vanish" | "words" | "rotate" | "mirror" | "flicker" | "glitch" | "invert" | "glyph" | "swap" | "drum";
const NEW_GROUPS: Group[] = ["vanish", "words", "rotate", "mirror", "flicker", "glitch", "invert"];
const CLASSIC_GROUPS: Group[] = ["vanish", "words", "rotate", "glyph", "swap", "drum"];

const NAMES = {
  base: ["БАЗА", "BASE"],
  vanish: ["ПРОПАДАНИЕ", "VANISH"],
  rot90: ["ПОВОРОТ 90°", "ROTATE 90°"],
  rot180: ["ПЕРЕВОРОТ 180°", "FLIP 180°"],
  mirror: ["ЗЕРКАЛЬНО", "MIRROR"],
  flicker: ["СВЕТ МОРГАЕТ", "FLICKER"],
  flickerShort: ["СВЕТ", "LIGHT"],
  glitch: ["ПОМЕХИ", "GLITCH"],
  invert: ["ИНВЕРСИЯ", "INVERT"],
  memory: ["ПАМЯТЬ", "MEMORY"],
  babel: ["ПЕРЕВОД", "TRANSLATE"],
  roman: ["РИМСКИЕ ЦИФРЫ", "ROMAN NUMERALS"],
  romanShort: ["РИМСКИЕ", "ROMAN"],
  swap: ["ПОДМЕНА", "SWAP"],
  drum: ["БАРАБАН", "DRUM"],
} as const;
const nm = (k: keyof typeof NAMES): string => tr(NAMES[k][0], NAMES[k][1]);

/** Daily ladder: fixed single complications first, then seeded stacked combos; each puzzle pool has its own rules. */
export function dayMod(day: number, seed = 1, poolKind: PuzzlePool = "new"): DayMod {
  const fuseSec = Math.max(5, 16 - Math.max(1, day));
  if (day <= 1) return { label: nm("base"), short: nm("base"), mods: {}, fuseSec };
  const fixed = (label: string, mods: Partial<Mods>, fuseSec: number, short = label): DayMod => ({ label, short, mods, fuseSec });
  const isNew = poolKind === "new";
  const rng = mulberry32(((seed | 0) ^ Math.imul(day, 0x9e3779b1)) | 0);
  const wordsPick = (): DayMod => (rng() < 0.5 ? fixed(nm("memory"), { memory: true }, fuseSec) : fixed(nm("babel"), { babel: true }, fuseSec));
  switch (day) {
    case 2:
      return fixed(nm("vanish"), { vanish: true }, fuseSec);
    case 3:
      return fixed(nm("rot90"), { rotate: "right" }, fuseSec);
    case 4:
      return fixed(nm("rot180"), { rotate: "flip" }, fuseSec);
    case 5:
      return isNew ? fixed(nm("mirror"), { mirror: true }, fuseSec) : fixed(nm("roman"), { glyph: "roman" }, fuseSec, nm("romanShort"));
    case 6:
      return isNew ? fixed(nm("flicker"), { flicker: true }, fuseSec, nm("flickerShort")) : fixed(nm("swap"), { swap: true }, fuseSec);
    case 7:
      return isNew ? fixed(nm("glitch"), { glitch: true }, fuseSec) : fixed(nm("drum"), { drum: true }, fuseSec);
    case 8:
      return isNew ? fixed(nm("invert"), { invert: true }, fuseSec) : wordsPick();
  }
  const groupOrder = isNew ? NEW_GROUPS.filter((g) => g !== "words") : CLASSIC_GROUPS;
  const pool: Group[] = [...groupOrder];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = new Set(pool.slice(0, day >= 16 ? 3 : 2));
  const rotate: Mods["rotate"] = rng() < 0.5 ? "right" : "flip";
  const labels: string[] = [];
  const shorts: string[] = [];
  const mods: Partial<Mods> = {};
  for (const g of groupOrder) {
    if (!picked.has(g)) continue;
    if (g === "vanish") {
      mods.vanish = true;
      labels.push(nm("vanish"));
      shorts.push(nm("vanish"));
    } else if (g === "rotate") {
      mods.rotate = rotate;
      const t = rotate === "right" ? nm("rot90") : nm("rot180");
      labels.push(t);
      shorts.push(t);
    } else if (g === "mirror") {
      mods.mirror = true;
      labels.push(nm("mirror"));
      shorts.push(nm("mirror"));
    } else if (g === "flicker") {
      mods.flicker = true;
      labels.push(nm("flicker"));
      shorts.push(nm("flickerShort"));
    } else if (g === "glitch") {
      mods.glitch = true;
      labels.push(nm("glitch"));
      shorts.push(nm("glitch"));
    } else if (g === "invert") {
      mods.invert = true;
      labels.push(nm("invert"));
      shorts.push(nm("invert"));
    } else if (g === "glyph") {
      mods.glyph = "roman";
      labels.push(nm("roman"));
      shorts.push(nm("romanShort"));
    } else if (g === "swap") {
      mods.swap = true;
      labels.push(nm("swap"));
      shorts.push(nm("swap"));
    } else if (g === "words") {
      if (rng() < 0.5) {
        mods.memory = true;
        labels.push(nm("memory"));
        shorts.push(nm("memory"));
      } else {
        mods.babel = true;
        labels.push(nm("babel"));
        shorts.push(nm("babel"));
      }
    } else {
      mods.drum = true;
      labels.push(nm("drum"));
      shorts.push(nm("drum"));
    }
  }
  return { label: labels.join(" + "), short: shorts.join(" + "), mods, fuseSec };
}

/** Daily complication plus debug toggles; debug can only add or replace, never switch a daily one off. Mods foreign to the pool are neutralised. */
export function effectiveMods(day: number, debug: Mods, seed = 1, poolKind: PuzzlePool = "new"): Mods {
  const out: Mods = { ...NO_MODS, ...dayMod(day, seed, poolKind).mods };
  const o = out as unknown as Record<string, unknown>;
  for (const k of Object.keys(NO_MODS) as (keyof Mods)[]) {
    if (debug[k] !== NO_MODS[k]) o[k] = debug[k];
  }
  if (poolKind === "new") {
    out.swap = false;
    out.shuffle = false;
    out.drum = false;
    out.hide = false;
    out.glyph = "off";
  } else {
    out.mirror = false;
    out.flicker = false;
    out.glitch = false;
    out.invert = false;
  }
  return out;
}

const KEY = "exitform_roguelike_act1_mods_v1";

export function loadMods(): Mods {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...NO_MODS, ...(JSON.parse(raw) as Partial<Mods>) };
  } catch {
    /* corrupted debug state falls back to everything off */
  }
  return NO_MODS;
}

export function saveMods(m: Mods) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* storage unavailable */
  }
}

const POOL_KEY = "exitform_roguelike_act1_puzzle_pool_v1";

export function loadPuzzlePool(): PuzzlePool {
  try {
    const v = localStorage.getItem(POOL_KEY);
    if (v === "classic" || v === "new") return v;
  } catch {
    /* storage unavailable */
  }
  return "new";
}

export function savePuzzlePool(pool: PuzzlePool) {
  try {
    localStorage.setItem(POOL_KEY, pool);
  } catch {
    /* storage unavailable */
  }
}

const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
const WORDS_RU = ["НОЛЬ", "ОДИН", "ДВА", "ТРИ", "ЧЕТЫРЕ", "ПЯТЬ", "ШЕСТЬ", "СЕМЬ", "ВОСЕМЬ", "ДЕВЯТЬ"];
const WORDS_EN = ["ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE"];

/** Key label under the digit-distortion mod. */
export function glyphLabel(d: number, glyph: Mods["glyph"]): string {
  if (glyph === "roman") return ROMAN[d];
  if (glyph === "binary") return d.toString(2);
  if (glyph === "words") return tr(WORDS_RU[d], WORDS_EN[d]);
  return String(d);
}

/** Quarter turns (-1, 1, 2) for the rotate mod; "random" picks right, flip or left once per puzzle. */
export function quarterTurns(r: Mods["rotate"]): number {
  if (r === "right") return 1;
  if (r === "flip") return 2;
  if (r === "left") return -1;
  if (r === "random") return [1, 2, -1][Math.floor(Math.random() * 3)];
  return 0;
}
