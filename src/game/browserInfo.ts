import { tr } from "./i18n";

interface BatteryManagerLike {
  charging: boolean;
  level: number;
  addEventListener?: (type: string, cb: () => void) => void;
}

let battery: { charging: boolean; level: number } | null = null;

if (typeof navigator !== "undefined" && typeof (navigator as { getBattery?: unknown }).getBattery === "function") {
  (navigator as unknown as { getBattery: () => Promise<BatteryManagerLike> })
    .getBattery()
    .then((b) => {
      battery = { charging: b.charging, level: b.level };
      const upd = () => {
        battery = { charging: b.charging, level: b.level };
      };
      b.addEventListener?.("chargingchange", upd);
      b.addEventListener?.("levelchange", upd);
    })
    .catch(() => {});
}

export function getBatteryInfo() {
  return battery;
}

export type BrowserKey = "phone" | "ruLang" | "fullscreen" | "charging" | "charge50" | "weekday" | "weekend" | "hour";

const WEEKDAYS_RU = ["ВОСКРЕСЕНЬЕ", "ПОНЕДЕЛЬНИК", "ВТОРНИК", "СРЕДА", "ЧЕТВЕРГ", "ПЯТНИЦА", "СУББОТА"];
const WEEKDAYS_EN = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
export const weekdayName = (d: number) => tr(WEEKDAYS_RU[d], WEEKDAYS_EN[d]);

export interface BrowserSnap {
  day?: number;
  weekend?: boolean;
  phone?: boolean;
  lang?: string;
  fullscreen?: boolean;
  charging?: boolean;
  pct?: number;
  hour?: number;
  minute?: number;
}

const LANG_NAMES: Record<string, [string, string]> = {
  ru: ["РУССКИЙ", "RUSSIAN"],
  en: ["АНГЛИЙСКИЙ", "ENGLISH"],
  uk: ["УКРАИНСКИЙ", "UKRAINIAN"],
  bg: ["БОЛГАРСКИЙ", "BULGARIAN"],
  es: ["ИСПАНСКИЙ", "SPANISH"],
  de: ["НЕМЕЦКИЙ", "GERMAN"],
  fr: ["ФРАНЦУЗСКИЙ", "FRENCH"],
};

export function isPhone(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
}

function baseLang(): string {
  return (navigator.language || "").toLowerCase().split("-")[0];
}

function isFullscreen(): boolean {
  return typeof document !== "undefined" && Boolean(document.fullscreenElement);
}

export function captureBrowser(key: BrowserKey): BrowserSnap {
  const now = new Date();
  switch (key) {
    case "weekday":
      return { day: now.getDay() };
    case "weekend":
      return { weekend: weekendAnswer() };
    case "phone":
      return { phone: isPhone() };
    case "ruLang":
      return { lang: baseLang() };
    case "fullscreen":
      return { fullscreen: isFullscreen() };
    case "charging":
      return { charging: Boolean(getBatteryInfo()?.charging) };
    case "charge50":
      return { pct: Math.round((getBatteryInfo()?.level ?? 0) * 100) };
    case "hour":
      return { hour: now.getHours(), minute: now.getMinutes() };
  }
}

export function weekendAnswer(): boolean {
  const d = new Date().getDay();
  return d === 0 || d === 6;
}

export function hourFollowUp(h: number): string | null {
  return h >= 21 || h < 5 ? tr("ПОЗДНО ДЛЯ ТЕБЯ ?", "LATE FOR YOU ?") : h < 11 ? tr("РАНО ДЛЯ ТЕБЯ ?", "EARLY FOR YOU ?") : null;
}

export function browserText(key: BrowserKey, snap: BrowserSnap): string {
  switch (key) {
    case "weekday":
      return tr(`СЕЙЧАС ${weekdayName(snap.day ?? 0)} ?`, `IT IS ${weekdayName(snap.day ?? 0)} ?`);
    case "weekend":
      return snap.weekend ? tr("СЕГОДНЯ ВЫХОДНОЙ ?", "IS TODAY A DAY OFF ?") : tr("СЕГОДНЯ БУДНИ ?", "IS TODAY A WORKDAY ?");
    case "phone":
      return snap.phone ? tr("ТЫ С ТЕЛЕФОНА ?", "ARE YOU ON A PHONE ?") : tr("ТЫ С КОМПЬЮТЕРА ?", "ARE YOU ON A COMPUTER ?");
    case "ruLang": {
      const base = snap.lang ?? "";
      const names = LANG_NAMES[base];
      const name = names ? tr(names[0], names[1]) : base.toUpperCase();
      return tr(`ЯЗЫК ${name} ?`, `LANGUAGE ${name} ?`);
    }
    case "fullscreen":
      return snap.fullscreen ? tr("ПОЛНЫЙ ЭКРАН ?", "FULLSCREEN ?") : tr("ИГРАЕШЬ В ОКНЕ ?", "PLAYING IN A WINDOW ?");
    case "charging":
      return snap.charging ? tr("НА ЗАРЯДКЕ ?", "CHARGING ?") : tr("БЕЗ ЗАРЯДКИ ?", "NOT CHARGING ?");
    case "charge50":
      return tr(`ЗАРЯД ${snap.pct ?? 0}% ?`, `BATTERY ${snap.pct ?? 0}% ?`);
    case "hour": {
      const hm = `${String(snap.hour ?? 0).padStart(2, "0")}:${String(snap.minute ?? 0).padStart(2, "0")}`;
      return tr(`НА ЧАСАХ ${hm} ?`, `CLOCK SHOWS ${hm} ?`);
    }
  }
}

export function browserTruth(key: BrowserKey, snap: BrowserSnap): boolean {
  switch (key) {
    case "weekday":
      return new Date().getDay() === snap.day;
    case "weekend":
      return weekendAnswer() === Boolean(snap.weekend);
    case "phone":
      return isPhone() === Boolean(snap.phone);
    case "ruLang":
      return baseLang() === snap.lang;
    case "fullscreen":
      return isFullscreen() === Boolean(snap.fullscreen);
    case "charging":
      return Boolean(getBatteryInfo()?.charging) === Boolean(snap.charging);
    case "charge50": {
      const b = getBatteryInfo();
      return b !== null && Math.abs(Math.round(b.level * 100) - (snap.pct ?? -99)) <= 1;
    }
    case "hour": {
      const now = new Date();
      let diff = Math.abs(now.getHours() * 60 + now.getMinutes() - ((snap.hour ?? 0) * 60 + (snap.minute ?? 0)));
      diff = Math.min(diff, 1440 - diff);
      return diff <= 1;
    }
  }
}

export function eligibleBrowserKeys(): BrowserKey[] {
  const keys: BrowserKey[] = ["phone", "ruLang", "fullscreen", "weekday", "weekend", "hour"];
  if (getBatteryInfo() !== null) keys.push("charging", "charge50");
  return keys;
}

export const BROWSER_DEBUG_LIST: { key: BrowserKey; readonly label: string }[] = [
  { key: "phone", get label() { return tr("ТЕЛЕФОН", "PHONE"); } },
  { key: "ruLang", get label() { return tr("ЯЗЫК", "LANGUAGE"); } },
  { key: "fullscreen", get label() { return tr("ЭКРАН", "SCREEN"); } },
  { key: "weekday", get label() { return tr("ДЕНЬ НЕДЕЛИ", "WEEKDAY"); } },
  { key: "weekend", get label() { return tr("ВЫХОДНОЙ", "DAY OFF"); } },
  { key: "hour", get label() { return tr("НА ЧАСАХ", "ON CLOCK"); } },
  { key: "charging", get label() { return tr("НА ЗАРЯДКЕ", "CHARGING"); } },
  { key: "charge50", get label() { return tr("ЗАРЯД %", "BATTERY %"); } },
];
