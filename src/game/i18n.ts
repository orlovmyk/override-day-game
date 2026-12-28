import { useSyncExternalStore } from "react";

export type Lang = "ru" | "en";

const LANG_KEY = "exitform_roguelike_lang";

function loadLang(): Lang {
  try {
    const v = typeof localStorage !== "undefined" ? localStorage.getItem(LANG_KEY) : null;
    if (v === "ru" || v === "en") return v;
  } catch {
    /* storage unavailable */
  }
  return "en";
}

let currentLang: Lang = loadLang();
const listeners = new Set<() => void>();

if (typeof document !== "undefined") document.documentElement.lang = currentLang;

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* storage unavailable */
  }
  if (typeof document !== "undefined") document.documentElement.lang = lang;
  listeners.forEach((fn) => fn());
}

export function toggleLang(): void {
  setLang(currentLang === "ru" ? "en" : "ru");
}

export function subscribeLang(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribeLang, getLang, () => "en" as Lang);
}

export function tr(ru: string, en: string): string {
  return getLang() === "ru" ? ru : en;
}
