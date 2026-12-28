import { MAX_OVERTIME_STACKS, isPerkDisabled, offerBase, overtimeStacks, perkDef, PERKS, priceInfo, SHIFT_UNITS, START_CREDITS, START_SKIPS, STARTER_PERKS, TOOLS, toolDef } from "./perks";
import { decorStartCredits, loadDecor, type DecorId } from "./decor";
import { MAX_JUMPERS_PER_PUZZLE, type Meta, type Offer, type PerkId, type PuzzleKind, type RunState, type ToolId } from "./types";

const KEY = "exitform_roguelike_v2";

export const emptyMeta = (): Meta => ({
  runs: 0,
  bestDay: 0,
  bestEarned: 0,
  bestCredits: 0,
  bestMult: 1,
  manualFound: false,
  clue: null,
  perksSeen: [],
  unlockedPerks: [...STARTER_PERKS],
  lastUnlock: null,
  overriddenKinds: [],
  jumperLevels: {},
  serviceJumperTaken: false,
  intercomJumperTaken: false,
  ventJumperTaken: false,
  thermostatJumperTaken: false,
  extinguisherJumperTaken: false,
  teletypeJumperTaken: false,
  cctvJumperTaken: false,
  coolerJumperTaken: false,
  freeJumpers: 0,
  servicePanelUnscrewed: false,
  shopPanelUnscrewed: false,
  shopJumpersBought: 0,
});

const ALL_KINDS: string[] = ["timer-code", "memory-tiles", "order-seq", "sum-target", "parity-pick", "yes-no", "audit-grid", "circuit-swap", "swipe-forms", "wire-flow", "osc-stop", "valve-hold"];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** True once both panels were unscrewed for good, so the screwdriver is no longer needed. */
export const panelsUnscrewed = (m: Pick<Meta, "servicePanelUnscrewed" | "shopPanelUnscrewed">): boolean => !!m.servicePanelUnscrewed && !!m.shopPanelUnscrewed;

/** 3 regular slots (tools / perks) plus a hidden contraband shelf behind the service panel. */
export function makeShop(perks: PerkId[], tools: ToolId[], unlockedPerks: PerkId[], stacks?: number, credits = 0, hideScrewdriver = false): { offers: Offer[]; contraband: Offer[] } {
  const toolOffer = (id: ToolId, base: number): Offer => ({ key: `tool:${id}`, kind: "tool", id, base });
  const pool: Offer[] = [
    ...TOOLS.filter((t) => t.id !== "screwdriver" && t.id !== "jumper" && !tools.includes(t.id)).map((t) => toolOffer(t.id, t.base)),
    ...PERKS.filter((p) => !p.contraband && !p.disabled && unlockedPerks.includes(p.id) && (!perks.includes(p.id) || p.id === "intern" || (p.id === "overtime" && overtimeStacks(perks, stacks) < MAX_OVERTIME_STACKS))).map<Offer>((p) => ({ key: `perk:${p.id}`, kind: "perk", id: p.id, base: p.base })),
  ];
  const offers: Offer[] = [];
  if (!tools.includes("screwdriver") && !hideScrewdriver) offers.push(toolOffer("screwdriver", toolDef("screwdriver").base));
  const infoOf = (o: Offer) => priceInfo(offerBase(o, perks, stacks), perks);
  const rem = [...pool];
  const pick = (pred: (o: Offer) => boolean): Offer | null => {
    const m = rem.filter(pred);
    if (!m.length) return null;
    const o = m[Math.floor(Math.random() * m.length)];
    rem.splice(rem.indexOf(o), 1);
    return o;
  };
  if (offers.length < 3) {
    const a = pick((o) => { const info = infoOf(o); return !info.invalid && info.cost <= credits; });
    if (a) offers.push(a);
  }
  if (offers.length < 3) {
    const b = credits > 0
      ? pick((o) => { const info = infoOf(o); return !info.invalid && info.cost > credits && info.cost <= credits * 2; })
      : pick((o) => { const info = infoOf(o); return !info.invalid && info.cost <= 50; });
    if (b) offers.push(b);
  }
  offers.push(...shuffle(rem).slice(0, 3 - offers.length));
  const contraband: Offer[] = [];
  if (!perks.includes("tripleThree")) contraband.push({ key: "perk:tripleThree", kind: "perk", id: "tripleThree", base: perkDef("tripleThree").base });
  return { offers, contraband };
}

export function newRun(unlockedPerks: PerkId[] = STARTER_PERKS, decor: DecorId[] = loadDecor(), hideScrewdriver = false): RunState {
  const shop = makeShop([], [], unlockedPerks, undefined, 0, hideScrewdriver);
  return {
    credits: START_CREDITS + decorStartCredits(decor),
    day: 1,
    dayEarned: 0,
    daySolved: 0,
    dayMistakes: 0,
    totalEarned: 0,
    solvedTotal: 0,
    peakMult: 1,
    overclock: 1,
    skips: START_SKIPS,
    mistakes: 0,
    timeLeft: SHIFT_UNITS,
    perks: [],
    tools: [],
    offers: shop.offers,
    contraband: shop.contraband,
    sold: [],
    upsidePrice: false,
    rerolls: 0,
    modSeed: Math.floor(Math.random() * 0x7fffffff),
  };
}

export function load(): { meta: Meta; run: RunState } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as { meta?: Meta; run?: RunState };
      if (p.meta && p.run) {
        const meta = { ...emptyMeta(), ...p.meta };
        meta.unlockedPerks = [...new Set([...STARTER_PERKS, ...meta.unlockedPerks])];
        const validOverridden = Array.isArray(meta.overriddenKinds) ? [...new Set(meta.overriddenKinds.filter((k) => ALL_KINDS.includes(k)))] : [];
        const jumperLevels: Partial<Record<PuzzleKind, number>> = {};
        const rawLevels = (p.meta.jumperLevels && typeof p.meta.jumperLevels === "object" ? p.meta.jumperLevels : {}) as Record<string, unknown>;
        for (const k of ALL_KINDS) {
          const v = Number(rawLevels[k]);
          if (Number.isFinite(v)) jumperLevels[k as PuzzleKind] = Math.max(0, Math.floor(v));
        }
        // Legacy saves: an overridden kind without a full level counted as 3 jumpers.
        for (const k of validOverridden) if ((jumperLevels[k] ?? 0) < MAX_JUMPERS_PER_PUZZLE) jumperLevels[k] = 3;
        let refund = 0;
        for (const k of ALL_KINDS) {
          const lv = jumperLevels[k as PuzzleKind] ?? 0;
          if (lv > MAX_JUMPERS_PER_PUZZLE) {
            refund += lv - MAX_JUMPERS_PER_PUZZLE;
            jumperLevels[k as PuzzleKind] = MAX_JUMPERS_PER_PUZZLE;
          }
        }
        meta.overriddenKinds = ALL_KINDS.filter((k) => (jumperLevels[k as PuzzleKind] ?? 0) >= MAX_JUMPERS_PER_PUZZLE) as PuzzleKind[];
        meta.jumperLevels = jumperLevels;
        meta.serviceJumperTaken = meta.serviceJumperTaken === true;
        meta.servicePanelUnscrewed = meta.servicePanelUnscrewed === true || meta.serviceJumperTaken;
        meta.intercomJumperTaken = meta.intercomJumperTaken === true;
        meta.ventJumperTaken = meta.ventJumperTaken === true;
        meta.thermostatJumperTaken = meta.thermostatJumperTaken === true;
        meta.extinguisherJumperTaken = meta.extinguisherJumperTaken === true;
        meta.teletypeJumperTaken = meta.teletypeJumperTaken === true;
        meta.cctvJumperTaken = meta.cctvJumperTaken === true;
        meta.coolerJumperTaken = meta.coolerJumperTaken === true;
        const run = { ...newRun(meta.unlockedPerks), ...p.run };
        run.offers = (run.offers ?? []).filter((o) => o.key !== "tool:jumper");
        const legacyRun = p.run as RunState & { jumpers?: number };
        let leftover = Number.isFinite(legacyRun.jumpers) ? Math.max(0, Math.floor(legacyRun.jumpers as number)) : 0;
        delete (run as RunState & { jumpers?: number }).jumpers;
        if (run.tools.includes("jumper")) {
          leftover = Math.max(leftover, 1);
          run.tools = run.tools.filter((t) => t !== "jumper");
        }
        const savedShopJumpers = Number(p.meta.shopJumpersBought);
        meta.shopJumpersBought = Number.isFinite(savedShopJumpers) ? Math.min(3, Math.max(0, Math.floor(savedShopJumpers))) : 0;
        meta.shopPanelUnscrewed = meta.shopPanelUnscrewed === true || meta.shopJumpersBought > 0;
        if (meta.servicePanelUnscrewed && meta.shopPanelUnscrewed && !run.tools.includes("screwdriver") && run.offers.some((o) => o.key === "tool:screwdriver")) {
          run.offers = makeShop(run.perks, run.tools, meta.unlockedPerks, run.overtimeStacks, run.credits, true).offers;
          run.sold = run.sold.filter((k) => (run.contraband ?? []).some((c) => c.key === k));
        }
        const savedFree = Number(p.meta.freeJumpers);
        meta.freeJumpers = (Number.isFinite(savedFree) ? Math.max(0, Math.floor(savedFree)) : 0) + leftover + refund;
        run.daySolved = run.daySolved ?? 0;
        run.upsidePrice = false;
        run.rerolls = run.rerolls ?? 0;
        run.modSeed = p.run.modSeed ?? 1;
        run.overclock = run.overclock > 1 ? 2 : 1;
        run.timeLeft = Number.isFinite(run.timeLeft) ? Math.min(SHIFT_UNITS, Math.max(0, run.timeLeft)) : SHIFT_UNITS;
        const legacy = (id: string) => id === "eco" || id === "zero8" || id === "hate4ms" || id === "upside" || id === "allEights";
        const removedKeys = ["tool:uv", "tool:clip", "perk:allEights"];
        const hadRemovedOffer = run.offers.some((o) => removedKeys.includes(o.key));
        run.tools = (run.tools as string[]).filter((t) => t !== "uv" && t !== "clip") as ToolId[];
        run.sold = (run.sold ?? []).filter((k) => !removedKeys.includes(k));
        const hadUpsideOffer = run.offers.some((o) => o.id === "upside");
        meta.unlockedPerks = meta.unlockedPerks.filter((id) => !legacy(id));
        meta.perksSeen = (meta.perksSeen ?? []).filter((id) => !legacy(id));
        run.perks = run.perks.filter((id) => !legacy(id) && id !== "intern");
        run.offers = run.offers.filter((o) => !legacy(o.id) && !(o.kind === "perk" && isPerkDisabled(o.id)));
        run.contraband = (run.contraband ?? []).filter((o) => !legacy(o.id));
        run.sold = run.sold.filter((k) => !legacy(k.replace(/^perk:/, "")) || !k.startsWith("perk:"));
        if (hadUpsideOffer || hadRemovedOffer) {
          run.offers = makeShop(run.perks, run.tools, meta.unlockedPerks, run.overtimeStacks, run.credits, panelsUnscrewed(meta)).offers;
          run.sold = run.sold.filter((k) => (run.contraband ?? []).some((c) => c.key === k));
        }
        const baseOf = (o: Offer): Offer => {
          const b = o.kind === "perk" ? PERKS.find((p) => p.id === o.id)?.base : TOOLS.find((t) => t.id === o.id)?.base;
          return b === undefined ? o : { ...o, base: b };
        };
        run.offers = run.offers.map(baseOf);
        run.contraband = run.contraband.map(baseOf);
        meta.bestCredits = Math.max(Number(meta.bestCredits) || 0, run.credits);
        return { meta, run };
      }
    }
  } catch {
    /* corrupted storage falls back to a fresh save */
  }
  return { meta: emptyMeta(), run: newRun() };
}

export function hasSavedRun(): boolean {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const p = JSON.parse(raw) as { meta?: Meta; run?: RunState };
    return !!(p.meta && p.run);
  } catch {
    return false;
  }
}

const STARTED_KEY = "exitform_roguelike_started_v1";

export function isStarted(): boolean {
  try {
    return localStorage.getItem(STARTED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markStarted() {
  try {
    localStorage.setItem(STARTED_KEY, "1");
  } catch {
    /* storage unavailable */
  }
}

/** Wipes all progress keys (language and audio settings are kept). */
export function clearProgressKeys() {
  try {
    for (const k of [KEY, STARTED_KEY, "exitform_roguelike_decor_v1", "exitform_roguelike_manual_v1", "exitform_roguelike_act1_mods_v1"]) localStorage.removeItem(k);
  } catch {
    /* storage unavailable */
  }
}

/** Progress made before the menu existed (or beyond the starting state) counts as a save. */
export function hasProgress(meta: Meta, run: RunState, decor: string[], manual: string[]): boolean {
  return (
    meta.runs > 0 ||
    run.day > 1 ||
    run.solvedTotal > 0 ||
    run.credits > 0 ||
    decor.some((d) => d !== "notes-board") ||
    manual.some((p) => p !== "manual-1") ||
    Object.values(meta.jumperLevels || {}).some((v) => (v ?? 0) > 0) ||
    (meta.overriddenKinds || []).length > 0 ||
    (meta.freeJumpers ?? 0) > 0 ||
    !!(meta.serviceJumperTaken || meta.intercomJumperTaken || meta.ventJumperTaken || meta.thermostatJumperTaken || meta.extinguisherJumperTaken || meta.teletypeJumperTaken || meta.cctvJumperTaken || meta.coolerJumperTaken) ||
    !!(meta.servicePanelUnscrewed || meta.shopPanelUnscrewed) ||
    (meta.shopJumpersBought ?? 0) > 0
  );
}

export function save(meta: Meta, run: RunState) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ meta, run }));
  } catch {
    /* storage unavailable: progress is session-only */
  }
}
