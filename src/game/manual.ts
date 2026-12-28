import { getLang, tr } from "./i18n";

export type ManualPageId = "manual-1" | "manual-2" | "manual-3" | "manual-4" | "manual-5";

export interface ManualPage {
  id: ManualPageId;
  num: number;
  title: string;
  catalogName: string;
  desc: string;
  price: number;
  lines: string[];
}

const RAW_MANUAL_PAGES: ManualPage[] = [
  {
    id: "manual-1",
    num: 1,
    title: "Обрывок бумаги",
    catalogName: "Обрывок бумаги",
    desc: "Обрывок жёлтой бумаги.",
    price: 20,
    lines: ["Первым купите электрощиток и камеру наблюдения."],
  },
  {
    id: "manual-2",
    num: 2,
    title: "Обрывок бумаги",
    catalogName: "Обрывок бумаги",
    desc: "Обрывок жёлтой бумаги.",
    price: 25,
    lines: ["Перемычки ⊔ ставятся в электрощитке. ПОЖАЛУЙСТА не ставьте перемычки на все задания сразу!"],
  },
  {
    id: "manual-3",
    num: 3,
    title: "Обрывок бумаги",
    catalogName: "Обрывок бумаги",
    desc: "Обрывок жёлтой бумаги.",
    price: 30,
    lines: ["«НЕ ВСКРЫВАТЬ» вскрывается инструментом."],
  },
  {
    id: "manual-4",
    num: 4,
    title: "Обрывок бумаги",
    catalogName: "Обрывок бумаги",
    desc: "Обрывок жёлтой бумаги.",
    price: 35,
    lines: ["Сообщения в отдел разработки начинать с DEADBEEF."],
  },
  {
    id: "manual-5",
    num: 5,
    title: "Обрывок бумаги",
    catalogName: "Обрывок бумаги",
    desc: "Обрывок жёлтой бумаги.",
    price: 40,
    lines: ["dN:MM:SS ПЛОМБЫ на часах = добеги до дня N быстрее MM:SS. Пропуски могут сильно помочь. Удачи."],
  },
];

const MANUAL_LINES_EN: Record<ManualPageId, string> = {
  "manual-1": "Buy the breaker box and CCTV camera first.",
  "manual-2": "Jumpers ⊔ are installed in the breaker box. PLEASE do not put jumpers on all tasks at once!",
  "manual-3": "«DO NOT OPEN» can be opened with a tool.",
  "manual-4": "Start messages to the dev department with DEADBEEF.",
  "manual-5": "dN:MM:SS SEALS on the clock = reach day N faster than MM:SS. Skips can help a lot. Good luck.",
};

export const MANUAL_PAGES: ManualPage[] = RAW_MANUAL_PAGES.map((p) => ({
  ...p,
  get title() {
    return tr(p.title, "Scrap of Paper");
  },
  get catalogName() {
    return tr(p.catalogName, "Scrap of Paper");
  },
  get desc() {
    return tr(p.desc, "A scrap of yellow paper.");
  },
  get lines() {
    return getLang() === "ru" ? p.lines : [MANUAL_LINES_EN[p.id]];
  },
}));

const KEY = "exitform_roguelike_manual_v1";

/** The first hint is pinned to the board from the start and is not sold. */
export const FREE_PAGE: ManualPageId = "manual-1";

export function loadManual(): ManualPageId[] {
  try {
    const stored = localStorage.getItem(KEY);
    const raw = JSON.parse(stored === null ? "[]" : stored);
    const saved: unknown[] = Array.isArray(raw) ? raw : [];
    return MANUAL_PAGES.map((p) => p.id).filter((id) => id === FREE_PAGE || saved.includes(id));
  } catch {
    return [FREE_PAGE];
  }
}

export function saveManual(ids: ManualPageId[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // storage unavailable
  }
}
