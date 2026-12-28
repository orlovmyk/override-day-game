import { captureBrowser, eligibleBrowserKeys, type BrowserKey, type BrowserSnap } from "../game/browserInfo";
import { elapsedOf, fmtClock } from "../game/clock";
import { tr } from "../game/i18n";
import { SHIFT_UNITS } from "../game/perks";
import { has, mapChar, transformNumber } from "../game/perks";
import { MAX_JUMPERS_PER_PUZZLE, type PerkId, type PuzzleKind, type PuzzlePool } from "../game/types";

export const KINDS: PuzzleKind[] = ["timer-code", "memory-tiles", "order-seq", "sum-target", "parity-pick", "yes-no"];
export const NEW_KINDS: PuzzleKind[] = ["audit-grid", "circuit-swap", "swipe-forms", "wire-flow", "osc-stop", "valve-hold", "timer-code"];

export const KIND_LABEL: Record<PuzzleKind, string> = {
  get "timer-code"() { return tr("ТЕРМИНАЛ ОХРАНЫ", "SECURITY TERMINAL"); },
  get "memory-tiles"() { return tr("ТАЙЛЫ ПАМЯТИ", "MEMORY TILES"); },
  get "order-seq"() { return tr("ПОРЯДОК", "SEQUENCE"); },
  get "sum-target"() { return tr("СУММА", "SUM"); },
  get "parity-pick"() { return tr("ЧЁТ / НЕЧЁТ", "EVEN / ODD"); },
  get "yes-no"() { return tr("ДА / НЕТ", "YES / NO"); },
  get "audit-grid"() { return tr("АУДИТ 4×4", "AUDIT 4×4"); },
  get "circuit-swap"() { return tr("КОММУТАТОР 4×4", "SWITCHBOARD 4×4"); },
  get "swipe-forms"() { return tr("СВАЙП-БЛАНКИ", "SWIPE FORMS"); },
  get "wire-flow"() { return tr("ЖГУТ", "WIRE HARNESS"); },
  get "osc-stop"() { return tr("ОСЦИЛЛОГРАФ", "OSCILLOSCOPE"); },
  get "valve-hold"() { return tr("ДАВЛЕНИЕ", "PRESSURE"); },
};

export type YesNoMetaKey = "day" | "screwdriver" | "overclock" | "plan" | "mistakes" | "balance";

export type YesNoItem =
  | { type: "num"; a: number; b: number; op: ">" | "<"; yes: boolean; lhs?: { a: number; op: "+" | "-"; b: number } }
  | {
      type: "clock";
      /** Threshold clock value in t-seconds; displayed with fmtClock(at, perks, "pc"). */
      at: number;
      op: ">" | "<";
      /** Math fallback shown instead when the blind plate covers the clock. */
      fallback: { a: number; b: number; op: ">" | "<"; yes: boolean };
    }
  | {
      type: "meta";
      key: YesNoMetaKey;
      /** Compared value for "day" (N) and "balance" (X); unused otherwise. */
      value: number;
      /** Comparison for "balance" only; missing means ">". */
      op?: ">" | "<";
      /** Answer intended at generation time (used only for balancing / fallback). */
      yes: boolean;
      fallback: { a: number; b: number; op: ">" | "<"; yes: boolean };
    }
  | { type: "browser"; key: BrowserKey; snap: BrowserSnap; fallback: { a: number; b: number; op: ">" | "<"; yes: boolean } };

/** Displayed PC clock as a comparable number MMSSZZ (reads exactly what the player sees). */
export const clockShownValue = (t: number, perks: PerkId[]) => Number(fmtClock(t, perks, "pc").text.replace(/:/g, ""));
export const clockAnswer = (t: number, at: number, op: ">" | "<", perks: PerkId[]) =>
  op === ">" ? clockShownValue(t, perks) > clockShownValue(at, perks) : clockShownValue(t, perks) < clockShownValue(at, perks);

export interface YesNoLive {
  t: number;
  blindCovered: boolean;
  day: number;
  mistakes: number;
  credits: number;
  overclock: number;
  hasScrewdriver: boolean;
  planMet: boolean;
}

/** Live truth of a meta question, evaluated at click time. */
export function metaAnswer(key: YesNoMetaKey, value: number, live: YesNoLive, op: ">" | "<" = ">"): boolean {
  switch (key) {
    case "day":
      return live.day === value;
    case "screwdriver":
      return live.hasScrewdriver;
    case "overclock":
      return live.overclock > 1;
    case "plan":
      return live.planMet;
    case "mistakes":
      return live.mistakes > 0;
    case "balance":
      return op === "<" ? live.credits < value : live.credits > value;
  }
}

/** One rule per puzzle: digits A and B swap places. Targets are read through `swapDigit`. */
export type Rule = [number, number] | null;

export type CircuitTileType = "straight" | "corner" | "tee" | "cross" | "block";
export interface CircuitTile {
  type: CircuitTileType;
  rot: number;
  bonus?: 2 | 3;
}
export type SwipeRule = "seal" | "sign" | "noRed" | "noFake";
export interface SwipeCard {
  id: number;
  color: "green" | "amber" | "red";
  sealState: "none" | "ok" | "fake";
  hasSign: boolean;
  approve: boolean;
}

export type Spec = { rule: Rule } & (
  | { kind: "timer-code"; toleranceSec?: number }
  | { kind: "memory-tiles"; seq: number[] }
  | { kind: "order-seq"; row: number[]; dir: "asc" | "desc" }
  | { kind: "sum-target"; target: number }
  | { kind: "parity-pick"; parity: "even" | "odd"; needed?: number }
  | { kind: "yes-no"; items: YesNoItem[] }
  | { kind: "audit-grid"; grid: (0 | 1 | 2 | 3)[][]; safeHints: number[] }
  | { kind: "circuit-swap"; inRow: number; outRow: number; tiles: CircuitTile[][] }
  | { kind: "swipe-forms"; rules: SwipeRule[]; cards: SwipeCard[] }
  | { kind: "wire-flow"; size: 4 | 5; pairs: [number, number, number, number][]; gold: [number, number] | null }
  | { kind: "osc-stop"; rounds: { center: number; greenW: number; goldW: number }[]; speed: number }
  | { kind: "valve-hold"; valves: { min: number; max: number; goldMin: number; goldMax: number }[]; speed: number }
);

/** [size, endpoints as r1,c1,r2,c2 per color, gold r,c]; every one has a verified full solution. */
type WireTemplate = [4 | 5, [number, number, number, number][], [number, number]];
const WIRE_TEMPLATES: WireTemplate[] = [
  [4, [[0, 0, 0, 3], [1, 0, 1, 3], [2, 0, 2, 3]], [3, 2]],
  [4, [[0, 0, 3, 0], [0, 1, 3, 3], [3, 1, 1, 2]], [2, 2]],
  [4, [[0, 0, 3, 0], [0, 2, 3, 2], [1, 2, 3, 1]], [2, 1]],
  [4, [[0, 0, 0, 3], [2, 0, 1, 2], [3, 0, 3, 3]], [1, 2]],
  [4, [[0, 0, 3, 0], [0, 3, 3, 1], [1, 0, 1, 1]], [2, 1]],
  [4, [[0, 0, 0, 3], [3, 0, 1, 3], [1, 1, 0, 1]], [2, 2]],
  [5, [[0, 0, 0, 4], [1, 0, 1, 4], [1, 1, 3, 3]], [2, 2]],
  [5, [[0, 0, 0, 4], [1, 0, 1, 4], [2, 0, 2, 4], [3, 0, 3, 4]], [4, 2]],
  [5, [[0, 0, 4, 0], [0, 1, 4, 1], [0, 2, 4, 2], [0, 3, 1, 3]], [4, 3]],
  [5, [[0, 0, 4, 1], [0, 2, 4, 2], [1, 2, 3, 3]], [3, 2]],
  [5, [[0, 0, 0, 4], [2, 0, 2, 3], [3, 0, 3, 4], [4, 0, 4, 4]], [1, 3]],
  [5, [[0, 0, 2, 4], [1, 0, 4, 3], [2, 0, 3, 1]], [2, 1]],
];

function makeWireFlow(rng: () => number, day: number, lvl = 0): Extract<Spec, { kind: "wire-flow" }> {
  const size = lvl > 0 || difficultyTier(day) <= 1 ? 4 : 5;
  const bank = WIRE_TEMPLATES.filter((t) => t[0] === size);
  const [, pairs, gold] = bank[Math.floor(rng() * bank.length)];
  const rot = Math.floor(rng() * 4);
  const flip = rng() < 0.5;
  const last = size - 1;
  const tf = (r: number, c: number): [number, number] => {
    if (flip) c = last - c;
    for (let i = 0; i < rot; i++) [r, c] = [c, last - r];
    return [r, c];
  };
  const shuffled = shuffle(rng, pairs).map(([r1, c1, r2, c2]) => [...tf(r1, c1), ...tf(r2, c2)] as [number, number, number, number]);
  const out = lvl === 1 ? shuffled.slice(0, 2) : lvl === 2 ? shuffled.slice(0, 1) : shuffled;
  return { kind: "wire-flow", rule: null, size, pairs: out, gold: tf(gold[0], gold[1]) };
}

function makeOscStop(rng: () => number, day: number, lvl = 0): Extract<Spec, { kind: "osc-stop" }> {
  const tier = difficultyTier(day);
  let count = tier <= 1 ? 2 : 3;
  let greenW = 0.34 - 0.025 * tier;
  let goldW = 0.1 - 0.005 * tier;
  let speed = 1 / (1.6 - 0.15 * tier);
  let center = () => 0.25 + rng() * 0.5;
  if (lvl === 1) {
    count = Math.max(1, count - 1);
    greenW = Math.min(0.55, greenW * 1.45);
    goldW = Math.min(0.2, goldW * 1.35);
    speed *= 0.72;
  } else if (lvl === 2) {
    count = 1;
    greenW = 0.65;
    goldW = 0.2;
    speed *= 0.5;
    center = () => 0.35 + rng() * 0.3;
  }
  const rounds = Array.from({ length: count }, () => ({ center: center(), greenW, goldW }));
  return { kind: "osc-stop", rule: null, rounds, speed };
}

function makeValveHold(rng: () => number, day: number, lvl = 0): Extract<Spec, { kind: "valve-hold" }> {
  const tier = difficultyTier(day);
  let count = tier <= 1 ? 2 : 3;
  let speedMul = 1;
  if (lvl === 1) {
    count = Math.max(1, count - 1);
    speedMul = 0.75;
  } else if (lvl === 2) {
    count = 1;
    speedMul = 0.55;
  }
  const valves = Array.from({ length: count }, () => {
    let w = 0.22 + rng() * 0.06;
    let min = Math.min(0.92 - w, 0.48 + rng() * 0.14);
    if (lvl === 1) {
      w = Math.min(0.42, w * 1.45);
      min = Math.min(0.92 - w, min);
    } else if (lvl === 2) {
      w = 0.48;
      min = Math.min(0.92 - w, 0.34 + rng() * 0.1);
    }
    const gw = 0.08 + rng() * 0.02;
    const mid = min + w / 2;
    return { min, max: min + w, goldMin: mid - gw / 2, goldMax: mid + gw / 2 };
  });
  return { kind: "valve-hold", rule: null, valves, speed: (0.45 + 0.05 * tier) * speedMul };
}

/** Base ports (N, E, S, W = 0..3) of each circuit tile at rotation 0. */
export const CIRCUIT_PORTS: Record<CircuitTileType, number[]> = {
  straight: [0, 2],
  corner: [0, 1],
  tee: [0, 1, 2],
  cross: [0, 1, 2, 3],
  block: [],
};
export const tilePorts = (t: CircuitTile): number[] => CIRCUIT_PORTS[t.type].map((p) => (p + t.rot) % 4);

/** BFS from (inRow, 0) entering through W. Returns visited cells and whether OUT is reached through its E port. */
export function circuitFlow(tiles: CircuitTile[][], inRow: number, outRow: number) {
  const seen = tiles.map((row) => row.map(() => false));
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];
  if (tilePorts(tiles[inRow][0]).includes(3)) {
    const queue: [number, number][] = [[inRow, 0]];
    seen[inRow][0] = true;
    while (queue.length) {
      const [r, c] = queue.shift()!;
      for (const p of tilePorts(tiles[r][c])) {
        const nr = r + DR[p];
        const nc = c + DC[p];
        if (nr < 0 || nr > 3 || nc < 0 || nc > 3 || seen[nr][nc]) continue;
        if (!tilePorts(tiles[nr][nc]).includes((p + 2) % 4)) continue;
        seen[nr][nc] = true;
        queue.push([nr, nc]);
      }
    }
  }
  const connected = seen[outRow][3] && tilePorts(tiles[outRow][3]).includes(1);
  return { seen, connected };
}

export const swipeApproves = (rules: SwipeRule[], c: Omit<SwipeCard, "approve" | "id">): boolean =>
  rules.every((r) => (r === "seal" ? c.sealState === "ok" : r === "sign" ? c.hasSign : r === "noRed" ? c.color !== "red" : c.sealState !== "fake"));

function makeAuditGrid(rng: () => number, day: number, lvl = 0): { grid: (0 | 1 | 2 | 3)[][]; safeHints: number[] } {
  const N = 4;
  let mines = day <= 3 ? 2 : day <= 6 ? 3 : 4;
  if (lvl === 1) mines = Math.max(1, mines - 1);
  else if (lvl === 2) mines = 1;
  const twos = day <= 5 ? 2 : 3;
  const threes = 1;
  const all = Array.from({ length: N * N }, (_, i) => i);
  // No row or column may be entirely mines.
  const spread = (set: number[]) => set.every((i) => set.filter((j) => Math.floor(j / N) === Math.floor(i / N)).length < N && set.filter((j) => j % N === i % N).length < N);
  let picked = shuffle(rng, all).slice(0, mines);
  for (let tries = 0; tries < 500 && !spread(picked); tries++) picked = shuffle(rng, all).slice(0, mines);
  if (!spread(picked)) picked = [0, 1].flatMap((k) => [0, 1, 2, 3].map((r) => r * N + ((r + k) % N))).slice(0, mines);
  const grid: (0 | 1 | 2 | 3)[][] = Array.from({ length: N }, () => Array(N).fill(1));
  for (const i of picked) grid[Math.floor(i / N)][i % N] = 0;
  const safe = shuffle(rng, all.filter((i) => !picked.includes(i)));
  safe.slice(0, twos).forEach((i) => (grid[Math.floor(i / N)][i % N] = 2));
  safe.slice(twos, twos + threes).forEach((i) => (grid[Math.floor(i / N)][i % N] = 3));
  const ones = all.filter((i) => grid[Math.floor(i / N)][i % N] === 1);
  const safeHints = shuffle(rng, ones).slice(0, lvl === 1 ? Math.min(5, ones.length) : lvl === 2 ? Math.min(8, ones.length) : 3);
  return { grid, safeHints };
}

function makeCircuit(rng: () => number, day: number, lvl = 0): Extract<Spec, { kind: "circuit-swap" }> {
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];
  const rint = (n: number) => Math.floor(rng() * n);
  const inRow = rint(4);
  const outRow = lvl === 2 ? inRow : lvl === 1 ? Math.max(0, Math.min(3, inRow + rint(3) - 1)) : rint(4);
  // Column by column: walk vertically to a chosen row, then step east. Never revisits a cell.
  const path: [number, number][] = [];
  let row = inRow;
  for (let c = 0; c < 4; c++) {
    const exit = c === 3 ? outRow : lvl === 2 ? inRow : rint(4);
    const step = exit >= row ? 1 : -1;
    for (let r = row; r !== exit + step; r += step) path.push([r, c]);
    row = exit;
  }
  const req: Set<number>[][] = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => new Set<number>()));
  const onPath = new Set(path.map(([r, c]) => r * 4 + c));
  req[inRow][0].add(3);
  req[outRow][3].add(1);
  for (let i = 0; i + 1 < path.length; i++) {
    const [r, c] = path[i];
    const [nr, nc] = path[i + 1];
    const p = DR.findIndex((dr, k) => r + dr === nr && c + DC[k] === nc);
    req[r][c].add(p);
    req[nr][nc].add((p + 2) % 4);
  }
  // Bonus stubs: an off-path cell hangs on a path cell that has a free port, so rotating a tee into it powers the bonus.
  const stubs: { r: number; c: number; pr: number; pc: number; port: number }[] = [];
  for (const [pr, pc] of path) {
    if (req[pr][pc].size !== 2) continue;
    for (let p = 0; p < 4; p++) {
      const r = pr + DR[p];
      const c = pc + DC[p];
      if (r < 0 || r > 3 || c < 0 || c > 3 || onPath.has(r * 4 + c) || req[pr][pc].has(p)) continue;
      stubs.push({ r, c, pr, pc, port: p });
    }
  }
  const used = new Set<number>();
  const bonusAt = new Map<number, 2 | 3>();
  const wanted = 2 + rint(2);
  for (const s of shuffle(rng, stubs)) {
    if (bonusAt.size >= wanted) break;
    if (used.has(s.r * 4 + s.c) || req[s.pr][s.pc].size !== 2) continue;
    used.add(s.r * 4 + s.c);
    bonusAt.set(s.r * 4 + s.c, rng() < 0.5 ? 2 : 3);
    req[s.pr][s.pc].add(s.port);
    req[s.r][s.c].add((s.port + 2) % 4);
  }
  let blockAt = -1;
  if (day >= 4 && lvl === 0) {
    const free = [...Array(16).keys()].filter((i) => !onPath.has(i) && !bonusAt.has(i));
    if (free.length) blockAt = free[rint(free.length)];
  }
  const fits = (type: CircuitTileType, need: Set<number>) =>
    [0, 1, 2, 3].some((rot) => [...need].every((p) => CIRCUIT_PORTS[type].map((q) => (q + rot) % 4).includes(p)));
  const tiles: CircuitTile[][] = [];
  for (let r = 0; r < 4; r++) {
    tiles.push([]);
    for (let c = 0; c < 4; c++) {
      const i = r * 4 + c;
      const need = req[r][c];
      if (i === blockAt) {
        tiles[r].push({ type: "block", rot: 0 });
        continue;
      }
      const opts = (["straight", "corner", "tee"] as const).filter((t) => fits(t, need));
      const type: CircuitTileType = need.size === 4 ? "cross" : opts[rint(opts.length)];
      const tile: CircuitTile = { type, rot: rint(4) };
      const b = bonusAt.get(i);
      if (b) tile.bonus = b;
      tiles[r].push(tile);
    }
  }
  const spec = { kind: "circuit-swap" as const, rule: null, inRow, outRow, tiles };
  const portsAt = (t: CircuitTile, rot: number) => CIRCUIT_PORTS[t.type].map((q) => (q + rot) % 4);
  const fitsRot = (t: CircuitTile, rot: number, need: Set<number>) => [...need].every((p) => portsAt(t, rot).includes(p));
  if (lvl >= 1) {
    const rotatable = shuffle(rng, path).filter(([r, c]) => tiles[r][c].type !== "cross");
    // Level 1 aligns half of the path (leaving 2 rotatable tiles); level 2 aligns all but one.
    const keep = lvl === 2 ? 1 : 2;
    const aligned = lvl === 2 ? path.length : Math.floor(path.length / 2);
    const loose = new Set(rotatable.slice(0, keep).map(([r, c]) => r * 4 + c));
    let done = 0;
    for (const [r, c] of shuffle(rng, path)) {
      const key = r * 4 + c;
      if (loose.has(key)) continue;
      if (lvl === 1 && done >= aligned) break;
      const t = tiles[r][c];
      const rot = [0, 1, 2, 3].find((k) => fitsRot(t, k, req[r][c]));
      if (rot !== undefined) t.rot = rot;
      done++;
    }
    for (const key of loose) {
      const r = Math.floor(key / 4);
      const t = tiles[r][key % 4];
      const bad = [0, 1, 2, 3].filter((k) => !fitsRot(t, k, req[r][key % 4]));
      if (bad.length) t.rot = bad[rint(bad.length)];
    }
    return spec;
  }
  // Never start already solved: turn one rotatable path tile until the route breaks.
  for (const [r, c] of shuffle(rng, path)) {
    if (!circuitFlow(tiles, inRow, outRow).connected) break;
    const t = tiles[r][c];
    if (t.type === "cross") continue;
    for (let k = 0; k < 3 && circuitFlow(tiles, inRow, outRow).connected; k++) t.rot = (t.rot + 1) % 4;
  }
  return spec;
}

function makeSwipeForms(rng: () => number, day: number, lvl = 0): Extract<Spec, { kind: "swipe-forms" }> {
  let count = day <= 3 ? 4 : day <= 6 ? 5 : 6;
  const pairs: SwipeRule[][] = [
    ["seal", "sign"],
    ["seal", "noRed"],
    ["sign", "noRed"],
    ["sign", "noFake"],
    ["noRed", "noFake"],
  ];
  let rules: SwipeRule[] = day <= 1 ? ["seal"] : day <= 3 ? ["seal", "sign"] : pairs[Math.floor(rng() * pairs.length)];
  if (lvl === 2) {
    rules = ["seal"];
    const good: Omit<SwipeCard, "id"> = { color: "green", sealState: "ok", hasSign: true, approve: true };
    const bad: Omit<SwipeCard, "id"> = { color: rng() < 0.5 ? "amber" : "green", sealState: "none", hasSign: rng() < 0.5, approve: false };
    return { kind: "swipe-forms", rule: null, rules, cards: shuffle(rng, [good, bad]).map((c, id) => ({ id, ...c })) };
  }
  if (lvl === 1) {
    rules = [rules[0]];
    count = Math.max(3, count - 1);
  }
  const colors = ["green", "amber", "red"] as const;
  const raw = Array.from({ length: count }, () => {
    const color = colors[Math.floor(rng() * 3)];
    const hasSign = rng() < 0.5;
    const r = rng();
    let sealState: SwipeCard["sealState"];
    if (day <= 3 || (!rules.includes("noFake") && !rules.includes("seal"))) sealState = r < 0.5 ? "ok" : "none";
    else if (rules.includes("noFake")) sealState = r < 0.45 ? "fake" : r < 0.75 ? "ok" : "none";
    else sealState = r < 0.45 ? "ok" : r < 0.75 ? "none" : "fake";
    return { color, sealState, hasSign };
  });
  const ok = (c: (typeof raw)[number]) => swipeApproves(rules, c);
  if (!raw.some(ok)) Object.assign(raw[0], { color: "green", sealState: "ok", hasSign: true });
  if (raw.every(ok)) {
    const c = raw[1];
    const r = rules[0];
    if (r === "seal") c.sealState = "none";
    else if (r === "noFake") c.sealState = "fake";
    else if (r === "sign") c.hasSign = false;
    else c.color = "red";
  }
  return { kind: "swipe-forms", rule: null, rules, cards: raw.map((c, id) => ({ id, ...c, approve: ok(c) })) };
}

export const swapDigit = (d: number, rule: Rule): number => (!rule ? d : d === rule[0] ? rule[1] : d === rule[1] ? rule[0] : d);

export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = () => (Math.random() * 2147483647) | 0;

function shuffle<T>(rng: () => number, arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Distinct digits 1–9 still usable under the active perks (Is It Odd?, Ненавижу 4, 9→6, All Eights). */
export function activeDigits(perks: PerkId[]): number[] {
  const out = new Set<number>();
  for (let d = 1; d <= 9; d++) {
    if (has(perks, "hate4") && d === 4) continue;
    if (has(perks, "onlyEven") && d % 2 !== 0) continue;
    out.add(Number(mapChar(String(d), perks)));
  }
  return [...out].sort((a, b) => a - b);
}

/** Difficulty step once every 3 days: days 1–3 → 0, 4–6 → 1, 7–9 → 2, 10+ → 3. */
export const difficultyTier = (day: number): 0 | 1 | 2 | 3 => Math.min(3, Math.floor((Math.max(1, day) - 1) / 3)) as 0 | 1 | 2 | 3;

function allPairs(rng: () => number, pool: number[]): [number, number][] {
  const pairs: [number, number][] = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) pairs.push([pool[i], pool[j]]);
  return shuffle(rng, pairs);
}

/** First random pair accepted by `accept`; `null` when no pair actually changes the puzzle. */
function pickRuleRaw(rng: () => number, pool: number[], accept: (r: [number, number]) => boolean): Rule {
  return allPairs(rng, pool).find(accept) ?? null;
}

/** Sum → subsets (2..maxSize distinct digits) of `digits` that reach it under value mapping `val`. */
function subsetsBySum(digits: number[], val: (d: number) => number, maxSize: number): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>();
  const walk = (start: number, sub: number[]) => {
    if (sub.length >= 2) {
      const sum = sub.reduce((a, d) => a + val(d), 0);
      if (!out.has(sum)) out.set(sum, new Set());
      out.get(sum)!.add(sub.join());
    }
    if (sub.length === maxSize) return;
    for (let i = start; i < digits.length; i++) walk(i + 1, [...sub, digits[i]]);
  };
  walk(0, []);
  return out;
}

/** Returns null when the perks leave too few digits: the puzzle is stamped БРАК ОТК · ПРИНЯТО and auto-accepted. */
export function makeSpec(
  kind: PuzzleKind,
  perks: PerkId[],
  day: number,
  seed: number,
  clockSec = 0,
  rules = false,
  yesNoCtx?: { allowClock: boolean; forcedBrowser?: BrowserKey; live?: Omit<YesNoLive, "t" | "blindCovered"> },
  jumperLevel = 0,
): Spec | null {
  const rng = mulberry32(seed);
  const lvl = Math.max(0, Math.min(MAX_JUMPERS_PER_PUZZLE, Math.floor(jumperLevel) || 0));
  if (kind === "audit-grid") {
    const { grid, safeHints } = makeAuditGrid(rng, day, lvl);
    return { kind, rule: null, grid, safeHints };
  }
  if (kind === "circuit-swap") {
    let spec = makeCircuit(rng, day, lvl);
    for (let i = 0; i < 8 && !spec.tiles.flat().some((t) => t.bonus); i++) spec = makeCircuit(rng, day, lvl);
    return spec;
  }
  if (kind === "swipe-forms") return makeSwipeForms(rng, day, lvl);
  if (kind === "wire-flow") return makeWireFlow(rng, day, lvl);
  if (kind === "osc-stop") return makeOscStop(rng, day, lvl);
  if (kind === "valve-hold") return makeValveHold(rng, day, lvl);
  const easy = lvl === 1 || lvl === 2;
  const pickRule: typeof pickRuleRaw = rules && !easy ? pickRuleRaw : () => null;
  const digits = activeDigits(perks);
  switch (kind) {
    case "timer-code": {
      if (easy) return { kind, rule: null, toleranceSec: lvl === 1 ? 8 : 20 };
      // The rule must hit a digit the player types right now: the current minute or second digits (MM:SS).
      const shown = fmtClock(clockSec, perks, "pc").text.replace(/:/g, "").slice(0, 4).split("").map(Number);
      const live = new Set(shown.filter((d) => d > 0));
      const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      return { kind, rule: pickRule(rng, pool, ([a, b]) => live.has(a) || live.has(b)) ?? pickRule(rng, pool, () => true) };
    }
    case "memory-tiles": {
      if (digits.length < 3) return null;
      const baseLen = Math.min(digits.length, [3, 4, 5, 6][difficultyTier(day)]);
      const len = lvl === 1 ? Math.max(2, baseLen - 1) : lvl === 2 ? Math.min(digits.length, 2) : baseLen;
      const seq = shuffle(rng, digits).slice(0, len);
      return { kind, rule: pickRule(rng, digits, ([a, b]) => seq.includes(a) || seq.includes(b)), seq };
    }
    case "order-seq": {
      if (digits.length < 3) return null;
      const baseLen = Math.min(digits.length, [4, 5, 6, 7][difficultyTier(day)]);
      const len = lvl === 1 ? Math.max(3, baseLen - 1) : lvl === 2 ? Math.min(digits.length, 3) : baseLen;
      const row = shuffle(rng, digits).slice(0, len);
      const dir: "asc" | "desc" = lvl === 2 ? "asc" : rng() < 0.5 ? "asc" : "desc";
      const order = (r: Rule) => [...row].sort((x, y) => (dir === "asc" ? 1 : -1) * (swapDigit(x, r) - swapDigit(y, r))).join();
      const plain = order(null);
      return { kind, rule: pickRule(rng, digits, (r) => order(r) !== plain), row, dir };
    }
    case "sum-target": {
      const tier = difficultyTier(day);
      const maxSize = easy ? 2 : tier === 3 ? 4 : 3;
      const [lo, hi] = lvl === 1 ? [3, 11] : lvl === 2 ? [3, 9] : [[3, 9], [6, 12], [10, 15], [12, 18]][tier];
      const inRange = (t: number) => t >= lo && t <= hi;
      const pickOne = (xs: number[]) => xs[Math.floor(rng() * xs.length)];
      const raw = subsetsBySum(digits, (d) => d, 4);
      if (rules && !easy) {
        const rawAll = subsetsBySum(digits, (d) => d, digits.length);
        const found = allPairs(rng, digits)
          .map((r) => {
            const eff = subsetsBySum(digits, (d) => swapDigit(d, r), maxSize);
            const effAll = subsetsBySum(digits, (d) => swapDigit(d, r), digits.length);
            // The rule must be needed: no subset of any size that works under the rule also works without it.
            const targets = [...eff.keys()].filter((t) => ![...(effAll.get(t) ?? [])].some((x) => rawAll.get(t)?.has(x)));
            return { r, targets };
          })
          .filter((x) => x.targets.length);
        const best = found.map((x) => ({ r: x.r, targets: x.targets.filter(inRange) })).find((x) => x.targets.length);
        if (best) return { kind, rule: best.r, target: pickOne(best.targets) };
        if (found.length) return { kind, rule: found[0].r, target: pickOne(found[0].targets) };
      }
      let cands = [...subsetsBySum(digits, (d) => d, maxSize).keys()].filter(inRange);
      if (!cands.length && easy) cands = [...subsetsBySum(digits, (d) => d, 2).keys()].sort((a, b) => a - b).slice(0, 1);
      if (!cands.length) cands = [...raw.keys()];
      return cands.length ? { kind, rule: null, target: pickOne(cands) } : null;
    }
    case "parity-pick": {
      if (!digits.length) return null;
      const rule = pickRule(rng, digits, ([a, b]) => (a + b) % 2 === 1);
      const eff = digits.map((d) => swapDigit(d, rule));
      const evens = eff.filter((d) => d % 2 === 0).length;
      const odds = eff.length - evens;
      let parity: "even" | "odd" = rng() < 0.5 ? "even" : "odd";
      if (parity === "even" && !evens) parity = "odd";
      if (parity === "odd" && !odds) parity = "even";
      return { kind, rule, parity, ...(easy ? { needed: lvl === 1 ? 2 : 1 } : {}) };
    }
    case "yes-no": {
      const shownSet = new Set<number>();
      for (let n = 10; n <= 99; n++) {
        const s = String(n);
        if (has(perks, "hate4") && s.includes("4")) continue;
        if (has(perks, "onlyEven") && s.split("").some((c) => Number(c) % 2 !== 0)) continue;
        shownSet.add(transformNumber(n, perks));
      }
      const pool = [...shownSet];
      const pairs: [number, number][] = [];
      for (const x of pool) for (const y of pool) if (x !== y && Math.abs(x - y) >= 2) pairs.push([x, y]);
      if (!pairs.length) return null;
      const tier = difficultyTier(day);
      const n = lvl === 1 ? Math.max(3, [4, 5, 6, 7][tier] - 2) : lvl === 2 ? 2 : [4, 5, 6, 7][tier];
      const k = rng() < 0.5 ? Math.floor(n / 2) : Math.ceil(n / 2);
      const answers = shuffle(rng, [...Array(k).fill(true), ...Array(n - k).fill(false)] as boolean[]);
      const bigGap = pairs.filter(([x, y]) => Math.abs(x - y) >= 5);
      const mathFor = (yes: boolean) => {
        const src = (tier === 0 || easy) && bigGap.length ? bigGap : pairs;
        const [x, y] = src[Math.floor(rng() * src.length)];
        const op: ">" | "<" = rng() < 0.5 ? ">" : "<";
        const truth = op === ">" ? x > y : x < y;
        return truth === yes ? { a: x, b: y, op, yes } : { a: y, b: x, op, yes };
      };
      const safeNum = (v: number) => {
        const s = String(v);
        if (has(perks, "hate4") && s.includes("4")) return false;
        if (has(perks, "onlyEven") && s.split("").some((c) => Number(c) % 2 !== 0)) return false;
        if (has(perks, "flip6") && s.includes("9")) return false;
        return transformNumber(v, perks) === v;
      };
      const arithFor = (yes: boolean): YesNoItem | null => {
        for (let tries = 0; tries < 60; tries++) {
          const a = 1 + Math.floor(rng() * 99);
          const b = 1 + Math.floor(rng() * 99);
          const op: "+" | "-" = rng() < 0.5 ? "+" : "-";
          const res = op === "+" ? a + b : a - b;
          if (res < 1 || res > 99 || !safeNum(a) || !safeNum(b) || !safeNum(res)) continue;
          const right = pool[Math.floor(rng() * pool.length)];
          if (!safeNum(right) || Math.abs(res - right) < 2) continue;
          let cmp: ">" | "<" = rng() < 0.5 ? ">" : "<";
          if ((cmp === ">" ? res > right : res < right) !== yes) cmp = cmp === ">" ? "<" : ">";
          return { type: "num", a: res, b: right, op: cmp, yes, lhs: { a, op, b } };
        }
        return null;
      };
      const clockItem = (yes: boolean): YesNoItem | null => {
        const shown = clockShownValue(clockSec, perks);
        const offs = tier >= 2 ? [20, 30, 40] : [60, 90];
        const minGap = tier >= 2 ? 10 : 30;
        const e = elapsedOf(clockSec);
        const ats = offs.flatMap((o) => [e + o, e - o]).filter((c) => c >= 0 && c <= SHIFT_UNITS).map((c) => SHIFT_UNITS - c);
        const options: { at: number; op: ">" | "<" }[] = [];
        for (const at of ats) {
          if (Math.abs(shown - clockShownValue(at, perks)) < minGap) continue;
          for (const op of [">", "<"] as const) if (clockAnswer(clockSec, at, op, perks) === yes) options.push({ at, op });
        }
        if (!options.length) return null;
        const pick = options[Math.floor(rng() * options.length)];
        return { type: "clock", ...pick, fallback: mathFor(yes) };
      };
      const live = yesNoCtx?.live;
      const usedMeta = new Set<YesNoMetaKey>();
      const metaItem = (yes: boolean): YesNoItem | null => {
        if (!live) return null;
        const full: YesNoLive = { ...live, t: clockSec, blindCovered: false };
        const options: YesNoItem[] = [];
        const boolKeys: YesNoMetaKey[] = ["screwdriver", "overclock", "plan", "mistakes"];
        for (const key of boolKeys) {
          if (!usedMeta.has(key) && metaAnswer(key, 0, full) === yes) options.push({ type: "meta", key, value: 0, yes, fallback: mathFor(yes) });
        }
        if (!usedMeta.has("day")) {
          const value = yes ? live.day : live.day === 1 ? 2 : live.day + (rng() < 0.5 ? 1 : -1);
          options.push({ type: "meta", key: "day", value, yes, fallback: mathFor(yes) });
        }
        if (!usedMeta.has("balance")) {
          const credits = live.credits;
          const delta = Math.max(20, Math.round((20 + Math.floor(rng() * 61)) / 10) * 10);
          let op: ">" | "<" = rng() < 0.5 ? ">" : "<";
          let value: number;
          if (op === ">") {
            if (yes) {
              if (credits < 1) {
                op = "<";
                value = credits + delta;
              } else {
                value = Math.max(0, credits - delta);
                if (value >= credits) value = credits - 1;
              }
            } else value = credits + delta;
          } else if (yes) value = credits + delta;
          else if (credits < 1) value = 0;
          else value = Math.min(credits, Math.max(0, credits - delta));
          options.push({ type: "meta", key: "balance", value, op, yes, fallback: mathFor(yes) });
        }
        if (!options.length) return null;
        const pick = options[Math.floor(rng() * options.length)];
        if (pick.type === "meta") usedMeta.add(pick.key);
        return pick;
      };
      const clockCount = !easy && tier > 0 && yesNoCtx?.allowClock ? (rng() < 0.5 ? 1 : 2) : 0;
      const metaCount = lvl === 1 ? 1 : easy ? 0 : n - (tier === 0 ? n : tier === 3 ? 3 : 2) - clockCount;
      const mathCount = n - clockCount - metaCount;
      const slots = shuffle(rng, [
        ...Array(mathCount).fill("math"),
        ...Array(clockCount).fill("clock"),
        ...Array(metaCount).fill("meta"),
      ] as ("math" | "clock" | "meta")[]);
      let arithLeft = !easy && tier === 3 ? Math.ceil(mathCount / 2) : 0;
      const items: YesNoItem[] = answers.map((yes, i) => {
        const slot = slots[i];
        const made = slot === "clock" ? clockItem(yes) : slot === "meta" ? metaItem(yes) : null;
        if (made) return made;
        if (slot === "math" && arithLeft > 0) {
          arithLeft--;
          const ar = arithFor(yes);
          if (ar) return ar;
        }
        return { type: "num", ...mathFor(yes) };
      });
      const browserKeys = eligibleBrowserKeys();
      const forced = yesNoCtx?.forcedBrowser;
      if (forced || (!easy && day >= 2 && rng() < 0.7 && browserKeys.length)) {
        const key = forced ?? browserKeys[Math.floor(rng() * browserKeys.length)];
        const slot = rng() < 0.5 ? n - 1 : n - 2;
        const replaced = items[slot];
        const yes = "yes" in replaced ? replaced.yes : rng() < 0.5;
        items[slot] = {
          type: "browser",
          key,
          snap: captureBrowser(key),
          fallback: mathFor(yes),
        };
      }
      return { kind, rule: null, items };
    }
  }
}

export function planKinds(avoid?: PuzzleKind): PuzzleKind[] {
  const kinds = shuffle(Math.random, KINDS).slice(0, 3);
  if (avoid && kinds[0] === avoid) {
    const j = kinds.findIndex((k) => k !== avoid);
    if (j > 0) [kinds[0], kinds[j]] = [kinds[j], kinds[0]];
    else {
      const alt = KINDS.find((k) => k !== avoid && !kinds.includes(k));
      if (alt) kinds[0] = alt;
    }
  }
  return kinds;
}

export function planKindsForPool(pool: PuzzlePool, avoid?: PuzzleKind): PuzzleKind[] {
  if (pool === "classic") return planKinds(avoid);
  const kinds = shuffle(Math.random, NEW_KINDS);
  if (avoid && kinds[0] === avoid) [kinds[0], kinds[1]] = [kinds[1], kinds[0]];
  return kinds;
}
