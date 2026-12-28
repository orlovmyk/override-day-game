export type PerkId =
  | "hate4" | "flip6" | "pair" | "ladder" | "blind" | "upside" | "typo" | "negerr"
  | "onlyEven" | "tripleThree" | "overclock" | "overtime"
  | "rush" | "ascetic" | "smokeBreak" | "sprint" | "fragile" | "shortShift" | "noMistake" | "easySched" | "stingyBoss"
  | "rookie" | "envelope" | "crunch" | "bonus13" | "tweezers" | "coffee" | "pencil" | "coupon" | "intern" | "glue" | "calm" | "lastMinute";
export type ToolId = "screwdriver" | "jumper";
export type PuzzleKind =
  | "timer-code" | "memory-tiles" | "order-seq" | "sum-target" | "parity-pick" | "yes-no"
  | "audit-grid" | "circuit-swap" | "swipe-forms" | "wire-flow" | "osc-stop" | "valve-hold";
export type PuzzlePool = "classic" | "new";

/** Jumpers needed on one puzzle kind for full OVERRIDE (1 = simplify). */
export const MAX_JUMPERS_PER_PUZZLE = 2;

export interface Offer {
  key: string;
  kind: "perk" | "tool" | "manual";
  id: string;
  base: number;
}

export interface RunState {
  /** Seed for the daily complication combos. */
  modSeed?: number;
  rerolls?: number;
  /** Purchased "overtime" stacks; a legacy save owning the perk without this field counts as 1. */
  overtimeStacks?: number;
  credits: number;
  /** Current Day (Ante): solve dayTarget(day) puzzles, then the player may close it by leaving the PC. */
  day: number;
  dayEarned: number;
  /** Puzzles solved during the current Day. */
  daySolved: number;
  /** Mistakes made during the current Day; the clean bonus needs 0. */
  dayMistakes: number;
  totalEarned: number;
  solvedTotal: number;
  peakMult: number;
  overclock: 1 | 2 | 3 | 5;
  skips: number;
  /** Global mistakes for the whole run (limit reached = run failed). Negative with the negerr perk. */
  mistakes: number;
  /** remaining seconds 0..900; the display shows elapsed MM:SS:ZZ, 00:00:00 -> 15:00:00. */
  timeLeft: number;
  perks: PerkId[];
  tools: ToolId[];
  offers: Offer[];
  contraband: Offer[];
  sold: string[];
  upsidePrice?: boolean;
}

export interface Meta {
  runs: number;
  bestDay: number;
  bestEarned: number;
  /** Peak credit balance ever held. */
  bestCredits: number;
  bestMult: number;
  unlockedPerks: PerkId[];
  lastUnlock: PerkId | null;
  manualFound: boolean;
  clue: string | null;
  perksSeen: PerkId[];
  /** Puzzle kinds permanently bypassed via the J1 jumper. */
  overriddenKinds: PuzzleKind[];
  /** Jumper progress per puzzle kind: 0..2 (2 = full override). */
  jumperLevels: Partial<Record<PuzzleKind, number>>;
  /** The jumper hidden in the service panel was already taken. */
  serviceJumperTaken: boolean;
  intercomJumperTaken: boolean;
  ventJumperTaken: boolean;
  thermostatJumperTaken?: boolean;
  extinguisherJumperTaken?: boolean;
  teletypeJumperTaken?: boolean;
  cctvJumperTaken?: boolean;
  coolerJumperTaken?: boolean;
  /** Permanent free (uninstalled) jumpers; persist across runs. */
  freeJumpers: number;
  /** Jumpers bought at the shop back panel (0..3). */
  shopJumpersBought?: number;
  /** Service panel screws were removed once; the cover stays off for the whole game. */
  servicePanelUnscrewed?: boolean;
  /** Shop back panel screws were removed once; stays open for the whole game. */
  shopPanelUnscrewed?: boolean;
}

export const SHOP_JUMPER_PRICES = [95, 550, 665] as const;
