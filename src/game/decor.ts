import { tr } from "./i18n";
import { asset } from "./asset";

export type DecorId =
  // | "poster-lumon-grid"
  | "trash-bin"
  // | "sign-exit-protocol"
  | "wall-thermostat"
  // | "sign-caution-panel"
  | "breaker-box"
  | "ficus"
  | "window-blinds"
  | "reel-dictaphone"
  // | "unlock-board"
  | "tv"
  // | "power-strip"
  | "desk-folders"
  | "archive-boxes"
  | "notes-board"
  | "service-panel"
  | "wall-intercom"
  | "fire-extinguisher"
  | "cctv-camera"
  | "water-cooler"
  | "wall-medkit"
  | "wall-teletype";

export interface DecorItem {
  id: DecorId;
  name: string;
  desc: string;
  price: number;
  src: string | null;
  left: number;
  top: number;
  w: number;
  note: string;
  bonus?: string;
}

const RAW_DECOR_ITEMS: DecorItem[] = [
  // { id: "poster-lumon-grid", name: "Плакат: сетка", desc: "Строгая сетка для строгих мыслей.", price: 30, src: asset("/props/poster-lumon-grid.svg"), left: 58, top: 36, w: 7, note: "СЕТКА ОДОБРЕНА. ОТКЛОНЕНИЯ НЕ ПРЕДУСМОТРЕНЫ." },
  { id: "trash-bin", name: "Мусорная корзина", desc: "Для лишних бумаг и лишних надежд.", price: 30, src: asset("/props/trash-bin.svg"), left: 63.3, top: 62.25, w: 3.5, note: "КОРЗИНА ПУСТА. ПОКА.", bonus: "+0.25 К МНОЖИТЕЛЮ НАВСЕГДА" },
  // { id: "sign-exit-protocol", name: "Табличка: протокол выхода", desc: "Порядок эвакуации из рабочего дня.", price: 35, src: asset("/props/sign-exit-protocol.svg"), left: 35.5, top: 25, w: 5, note: "ПРОТОКОЛ ВЫХОДА УТВЕРЖДЁН. ВЫХОДА НЕТ." },
  { id: "wall-thermostat", name: "Настенный термостат", desc: "Поддерживает корпоративную прохладу.", price: 35, src: null, left: 36.6, top: 27.5, w: 2.3, note: "ТЕМПЕРАТУРА: 19.5°C. ЖАЛОБЫ НА ХОЛОД НЕ ПРИНИМАЮТСЯ." },
  // { id: "sign-caution-panel", name: "Табличка: осторожно", desc: "Предупреждает о том, что и так очевидно.", price: 35, src: asset("/props/sign-caution-panel.svg"), left: 88.101, top: 12.483, w: 8.798, note: "ОСТОРОЖНО: ПАНЕЛЬ. ВНУТРИ ТОЖЕ ПАНЕЛЬ." },
  { id: "breaker-box", name: "Электрощиток", desc: "Распределяет электричество и ответственность.", price: 35, src: asset("/props/breaker-box.svg"), left: 21.8, top: 22.5, w: 4.5, note: "ЩИТОК ЗАКРЫТ. НАПРЯЖЕНИЕ В НОРМЕ.", bonus: "ОТКРЫВАЕТ ЭЛЕКТРОЩИТОК" },
  { id: "ficus", name: "Фикус", desc: "Единственный сотрудник без жалоб.", price: 50, src: asset("/props/ficus.svg"), left: 29.3, top: 52.3, w: 3.67, note: "ФИКУС ПОЛИТ. ЖАЛОБ НЕ ПОСТУПАЛО.", bonus: "+5 К БАЗЕ НАВСЕГДА" },
  { id: "window-blinds", name: "Жалюзи", desc: "Концентрация: скрывают вид, которого всё равно нет.", price: 60, src: asset("/props/window-blinds.svg"), left: 42.5, top: 21, w: 15, note: "ЖАЛЮЗИ ПЕРЕКЛЮЧЕНЫ.", bonus: "+1 С К ФИТИЛЮ НАВСЕГДА" },
  { id: "reel-dictaphone", name: "Катушечный диктофон", desc: "Записывает то, что вы не говорили.", price: 80, src: asset("/props/reel-dictaphone.svg"), left: 90.2, top: 86.3, w: 6, note: "ЗАПИСЬ: ТИШИНА. ЗАПИСЬ ПРИОБЩЕНА К ДЕЛУ." },
  // { id: "unlock-board", name: "Доска анлоков", desc: "Наглядно показывает открытые модификаторы.", price: 90, src: null, left: 3.5, top: 44, w: 10, note: "ДОСКА ОБНОВЛЕНА ПО РЕЗУЛЬТАТАМ ПРОШЛЫХ СМЕН." },
  { id: "tv", name: "Телевизор", desc: "Транслирует корпоративное ничего.", price: 120, src: null, left: 59.5, top: 21.5, w: 9.5, note: "ПРОГРАММА: ОТЧЁТ ОБ ОТЧЁТАХ." },
  // { id: "power-strip", name: "Удлинитель", desc: "Питает всё, что нельзя отключать.", price: 20, src: null, left: 44, top: 84.5, w: 8.5, note: "КРАСНУЮ КНОПКУ НЕ НАЖИМАТЬ. НА НЕЙ ВСЁ ДЕРЖИТСЯ." },
  { id: "desk-folders", name: "Стопка папок", desc: "Дела, которые давно закрыты и не закрыты.", price: 25, src: null, left: 76.4, top: 51.3, w: 4.6, note: "ПАПКИ РАЗЛОЖЕНЫ ПО СРОЧНОСТИ. ВСЕ СРОЧНЫЕ." },
  { id: "archive-boxes", name: "Архив", desc: "Архивные коробки со статистикой прошлых смен.", price: 35, src: null, left: 20.9, top: 39.07, w: 6.2, note: "АРХИВ 1998. ПРОНУМЕРОВАНО И ПОДШИТО.", bonus: "ОТКРЫВАЕТ СТАТИСТИКУ" },
  { id: "notes-board", name: "Доска заметок", desc: "Пробковая доска для страниц руководства новичка.", price: 30, src: null, left: 45.25, top: 42, w: 9.5, note: "ДОСКА ЗАМЕТОК УСТАНОВЛЕНА.", bonus: "ОТКРЫВАЕТ РУКОВОДСТВО НОВИЧКА" },
  { id: "service-panel", name: "Сервисная панель", desc: "Запечатанный люк с кодовой панелью.", price: 45, src: null, left: 75.7, top: 23.5, w: 4.2, note: "СЕРВИСНАЯ ПАНЕЛЬ ЗАПЕЧАТАНА.", bonus: "ОТКРЫВАЕТ СЕРВИСНУЮ ПАНЕЛЬ" },
  { id: "wall-intercom", name: "Интерком", desc: "Связь с руководством. Односторонняя.", price: 40, src: null, left: 38.8, top: 42.3, w: 4.8, note: "ИНТЕРКОМ МОЛЧИТ. ЭТО ХОРОШИЙ ЗНАК." },
  { id: "fire-extinguisher", name: "Огнетушитель", desc: "На случай пожара в отчётности.", price: 40, src: null, left: 56.4, top: 42.4, w: 2.25, note: "СРОК ПРОВЕРКИ ИСТЁК В 1998 ГОДУ." },
  { id: "cctv-camera", name: "Камера CCTV", desc: "Следит за тем, чтобы всё было спокойно.", price: 45, src: null, left: 84, top: 6, w: 6.5, note: "КАМЕРА ВКЛЮЧЕНА. НАБЛЮДЕНИЕ ПРОДОЛЖАЕТСЯ." },
  { id: "water-cooler", name: "Кулер с водой", desc: "Место для неформального молчания.", price: 65, src: null, left: 70.6, top: 50, w: 6.2, note: "ВОДА ХОЛОДНАЯ. СТАКАНЧИКИ ПО ТАЛОНАМ.", bonus: "+30 К СТАРТОВЫМ КРЕДИТАМ" },
  { id: "wall-medkit", name: "Настенная аптечка", desc: "Бинт, йод и две таблетки от переработки.", price: 35, src: null, left: 76.3, top: 37.5, w: 4.5, note: "АПТЕЧКА ОПЕЧАТАНА. ВСКРЫВАТЬ ТОЛЬКО ПО ФОРМЕ 9-Б.", bonus: "+1 К ОШИБКАМ НАВСЕГДА" },
  { id: "wall-teletype", name: "Телетайп связи", desc: "Настенный пейджер-терминал для сообщений в отдел разработки.", price: 40, src: null, left: 27.6, top: 22.8, w: 4.2, note: "КАНАЛ СВЯЗИ ОТКРЫТ." },
];

const DECOR_EN: Record<DecorId, { name: string; desc: string; note: string; bonus?: string }> = {
  "trash-bin": { name: "Trash Bin", desc: "For surplus paper and surplus hope.", note: "BIN IS EMPTY. FOR NOW.", bonus: "+0.25 TO MULTIPLIER PERMANENTLY" },
  "wall-thermostat": { name: "Wall Thermostat", desc: "Maintains the corporate chill.", note: "TEMPERATURE: 19.5°C. COMPLAINTS OF COLD NOT ACCEPTED." },
  "breaker-box": { name: "Breaker Box", desc: "Distributes electricity and responsibility.", note: "BOX CLOSED. VOLTAGE NORMAL.", bonus: "UNLOCKS THE BREAKER BOX" },
  ficus: { name: "Ficus", desc: "The only employee with no complaints.", note: "FICUS WATERED. NO COMPLAINTS FILED.", bonus: "+5 TO BASE PERMANENTLY" },
  "window-blinds": { name: "Blinds", desc: "Focus: hide a view that isn't there anyway.", note: "BLINDS TOGGLED.", bonus: "+1 S TO FUSE PERMANENTLY" },
  "reel-dictaphone": { name: "Reel Dictaphone", desc: "Records what you did not say.", note: "RECORDING: SILENCE. RECORDING ADDED TO THE FILE." },
  tv: { name: "Television", desc: "Broadcasts corporate nothing.", note: "PROGRAM: REPORT ON REPORTS." },
  "desk-folders": { name: "Stack of Folders", desc: "Cases long closed and not closed.", note: "FOLDERS SORTED BY URGENCY. ALL URGENT." },
  "archive-boxes": { name: "Archive", desc: "Archive boxes with statistics of past shifts.", note: "ARCHIVE 1998. NUMBERED AND FILED.", bonus: "UNLOCKS STATISTICS" },
  "notes-board": { name: "Notes Board", desc: "A cork board for pages of the Newcomer's Manual.", note: "NOTES BOARD INSTALLED.", bonus: "UNLOCKS THE NEWCOMER'S MANUAL" },
  "service-panel": { name: "Service Panel", desc: "A sealed hatch with a code panel.", note: "SERVICE PANEL SEALED.", bonus: "UNLOCKS THE SERVICE PANEL" },
  "wall-intercom": { name: "Intercom", desc: "Line to management. One-way.", note: "INTERCOM IS SILENT. THIS IS A GOOD SIGN." },
  "fire-extinguisher": { name: "Fire Extinguisher", desc: "In case of a fire in reporting.", note: "INSPECTION EXPIRED IN 1998." },
  "cctv-camera": { name: "CCTV Camera", desc: "Ensures everything stays calm.", note: "CAMERA ON. OBSERVATION CONTINUES." },
  "water-cooler": { name: "Water Cooler", desc: "A place for informal silence.", note: "WATER IS COLD. CUPS BY VOUCHER ONLY.", bonus: "+30 TO STARTING CREDITS" },
  "wall-medkit": { name: "Wall Medkit", desc: "A bandage, iodine and two pills for overwork.", note: "MEDKIT SEALED. OPEN ONLY WITH FORM 9-B.", bonus: "+1 TO MISTAKES PERMANENTLY" },
  "wall-teletype": { name: "Comms Teletype", desc: "A wall pager terminal for messages to the dev department.", note: "COMMS CHANNEL OPEN." },
};

export const DECOR_ITEMS: DecorItem[] = RAW_DECOR_ITEMS.map((d) => ({
  ...d,
  get name() {
    return tr(d.name, DECOR_EN[d.id].name);
  },
  get desc() {
    return tr(d.desc, DECOR_EN[d.id].desc);
  },
  get note() {
    return tr(d.note, DECOR_EN[d.id].note);
  },
  get bonus() {
    return d.bonus === undefined ? undefined : tr(d.bonus, DECOR_EN[d.id].bonus ?? d.bonus);
  },
}));

export const decorBaseBonus = (owned: DecorId[]): number => (owned.includes("ficus") ? 5 : 0);
export const decorMistakeBonus = (owned: DecorId[]): number => (owned.includes("wall-medkit") ? 1 : 0);
export const decorMultBonus = (owned: DecorId[]): number => (owned.includes("trash-bin") ? 0.25 : 0);
export const decorStartCredits = (owned: DecorId[]): number => (owned.includes("water-cooler") ? 30 : 0);
export const decorFuseBonusSec = (owned: DecorId[]): number => (owned.includes("window-blinds") ? 1 : 0);

const KEY = "exitform_roguelike_decor_v1";

/** Decor that hangs in the office from the very start. */
const STARTING_DECOR: DecorId[] = ["notes-board"];

export function loadDecor(): DecorId[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [...STARTING_DECOR];
    const known = new Set<string>(DECOR_ITEMS.map((d) => d.id));
    const stored = raw.filter((id, i): id is DecorId => typeof id === "string" && known.has(id) && raw.indexOf(id) === i);
    return [...new Set<DecorId>([...STARTING_DECOR, ...stored])];
  } catch {
    return [...STARTING_DECOR];
  }
}

export function saveDecor(ids: DecorId[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // storage unavailable
  }
}
