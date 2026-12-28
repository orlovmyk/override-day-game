import { useEffect, useState } from "react";
import { InlineLangButton } from "./SettingsModal";
import { playFeedback } from "../audio/sfx";
import { tr } from "../game/i18n";
import { SevenSeg } from "./SevenSeg";

type View = "main" | "acts" | "confirm" | "exited";

const EXIT_STYLE = "border-[#ff7a18]/20 bg-[#120d09] text-[#b8a58f] hover:border-[#ff7a18] hover:text-[#ffb347]";

const PRIMARY = "border-[#ff7a18] bg-[#ff7a18] text-[#0b0e11] hover:border-[#ffb347] hover:bg-[#ffb347]";
const SECONDARY = "border-[#ff7a18]/30 bg-[#1a120c] text-[#e9e6da] hover:border-[#ff7a18] hover:text-[#ffb347]";
const DISABLED = "border-[#3a1e0a] bg-[#14100f] text-[#7a5a3e] opacity-70";
const BTN = "flex h-11 w-full shrink-0 items-center justify-center whitespace-nowrap border-2 px-2 text-xs font-bold uppercase tracking-[0.2em]";

const GLITCH_TERMS = ["覆盖", "OVERRIDE", "ПЕРЕОПРЕДЕЛЕНИЕ", "オーバーライド", "记忆", "ПАМЯТЬ", "MEMORY", "翻訳", "ПЕРЕВОД", "BABEL", "00:d0:00"];
const BLANKS = ["••••", "░░░░", "████"];
const TITLE = "OVERRIDE DAY";
const TITLE_GLITCHES = ["覆盖日", "OVER█IDE DAY", "•••RIDE •AY", "ПАМЯТЬ DAY", "OVERRIDE 記憶"];

const FRAGMENTS: { top: string; left?: string; right?: string; seed: number }[] = [
  { top: "3%", left: "2%", seed: 0 },
  { top: "9%", right: "3%", seed: 1 },
  { top: "17%", left: "4%", seed: 2 },
  { top: "24%", right: "2%", seed: 3 },
  { top: "33%", left: "1%", seed: 4 },
  { top: "42%", right: "4%", seed: 5 },
  { top: "51%", left: "3%", seed: 6 },
  { top: "60%", right: "2%", seed: 7 },
  { top: "69%", left: "2%", seed: 8 },
  { top: "77%", right: "4%", seed: 9 },
  { top: "86%", left: "4%", seed: 10 },
  { top: "93%", right: "3%", seed: 11 },
];

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Fragment({ top, left, right, seed }: { top: string; left?: string; right?: string; seed: number }) {
  const [text, setText] = useState(GLITCH_TERMS[seed % GLITCH_TERMS.length]);
  useEffect(() => {
    if (reducedMotion()) return;
    let timer: number;
    let revert: number;
    const tick = () => {
      const r = Math.random();
      setText(r < 0.35 ? pick(BLANKS) : pick(GLITCH_TERMS));
      if (r < 0.6) revert = window.setTimeout(() => setText(pick(GLITCH_TERMS)), 220);
      timer = window.setTimeout(tick, 2500 + Math.random() * 3500);
    };
    timer = window.setTimeout(tick, 800 + seed * 350);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(revert);
    };
  }, [seed]);
  return (
    <span
      aria-hidden="true"
      className="menu-frag pointer-events-none absolute w-[110px] select-none overflow-hidden whitespace-nowrap font-mono text-[10px] uppercase tracking-widest text-[#ff7a18]"
      style={{ top, left, right, textAlign: left ? "left" : "right", animationDelay: `${(seed % 5) * 0.7}s` }}
    >
      {text}
    </span>
  );
}

function useTitleGlitch() {
  const [title, setTitle] = useState(TITLE);
  useEffect(() => {
    if (reducedMotion()) return;
    let timer: number;
    let revert: number;
    const tick = () => {
      setTitle(pick(TITLE_GLITCHES));
      revert = window.setTimeout(() => setTitle(TITLE), 180);
      timer = window.setTimeout(tick, 4000 + Math.random() * 3000);
    };
    timer = window.setTimeout(tick, 2500);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(revert);
    };
  }, []);
  return title;
}

function useClockText() {
  const [on, setOn] = useState(() => reducedMotion());
  useEffect(() => {
    if (reducedMotion()) return;
    const id = window.setInterval(() => setOn((v) => !v), 1000);
    return () => window.clearInterval(id);
  }, []);
  return on ? "0d:00:00" : "00:00:00";
}

export function MainMenu({
  hasSave,
  onContinue,
  onNewGame,
  onSettings,
}: {
  hasSave: boolean;
  onContinue: () => void;
  onNewGame: () => void;
  onSettings: () => void;
}) {
  const [view, setView] = useState<View>("main");
  const title = useTitleGlitch();
  const clock = useClockText();
  const click = (fn: () => void) => () => {
    playFeedback("objectClick");
    fn();
  };

  const exit = () => {
    try {
      (window as unknown as { Telegram?: { WebApp?: { close?: () => void } } }).Telegram?.WebApp?.close?.();
    } catch {
      /* ignore */
    }
    try {
      window.close();
    } catch {
      /* ignore */
    }
    setView("exited");
  };

  const locked = [
    { ru: "Акт 2 · OVERRIDE", en: "Act 2 · OVERRIDE" },
    { ru: "Акт 3 · DEBUG", en: "Act 3 · DEBUG" },
    { ru: "Акт 4 · ЗАМЕТКИ", en: "Act 4 · NOTES" },
  ];

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-[#050507] p-3 font-mono">
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at center, rgba(92,40,8,0.28) 0%, rgba(58,24,6,0.18) 45%, rgba(26,11,4,0.5) 100%)" }} />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "repeating-linear-gradient(0deg, #ff7a18 0px, #ff7a18 1px, transparent 1px, transparent 3px)" }} />
      <div className="menu-glitch-slice pointer-events-none absolute inset-x-0 top-[28%] h-3 bg-[#ff7a18]/10" />
      <div className="menu-glitch-slice pointer-events-none absolute inset-x-0 top-[71%] h-1.5 bg-[#5c2808]/30" style={{ animationDelay: "-3s" }} />
      {FRAGMENTS.map((f) => (
        <Fragment key={f.seed} {...f} />
      ))}
      <div className="absolute right-2 top-2 z-10">
        <InlineLangButton />
      </div>
      <div className="relative flex h-[460px] w-full max-w-[340px] flex-col border-2 border-[#3a1806] border-t-[#ff7a18]/70 bg-[#070709] p-4" style={{ boxShadow: "0 0 28px rgba(255,122,24,0.1)" }}>
        <div className="shrink-0 text-center">
          <h1 className="flex h-8 items-center justify-center overflow-hidden whitespace-nowrap text-2xl font-black uppercase tracking-[0.18em] text-[#ff7a18]" style={{ textShadow: "0 0 8px rgba(255,122,24,0.4)" }}>
            {title}
          </h1>
        </div>
        <div className="relative mt-3 flex h-[60px] shrink-0 items-center justify-center border-2 border-[#5c2808] bg-[#0b0908]">
          <span className="absolute left-1 top-1 h-1.5 w-1.5 bg-[#ff7a18]/60" />
          <span className="absolute right-1 top-1 h-1.5 w-1.5 bg-[#ff7a18]/60" />
          <span className="absolute bottom-1 left-1 h-1.5 w-1.5 bg-[#ff7a18]/60" />
          <span className="absolute bottom-1 right-1 h-1.5 w-1.5 bg-[#ff7a18]/60" />
          <div className="flex items-center whitespace-nowrap" style={{ filter: "drop-shadow(0 0 4px rgba(255,122,24,0.55))" }}>
            <SevenSeg text={clock} height={38} on="#ff7a18" off="#3a1e0a" />
          </div>
        </div>
        <div className="mt-3 h-[272px] shrink-0 overflow-hidden">
          {view === "main" && (
            <div className="flex flex-col gap-2">
              <button type="button" disabled={!hasSave} onClick={click(onContinue)} className={`${BTN} ${hasSave ? PRIMARY : DISABLED}`}>
                {tr("Продолжить", "Continue")}
              </button>
              <button type="button" onClick={click(() => (hasSave ? setView("confirm") : onNewGame()))} className={`${BTN} ${hasSave ? SECONDARY : PRIMARY}`}>
                {tr("Новая игра", "New Game")}
              </button>
              <button type="button" onClick={click(() => setView("acts"))} className={`${BTN} ${SECONDARY}`}>
                {tr("Выбор акта", "Select Act")}
              </button>
              <button type="button" onClick={click(onSettings)} className={`${BTN} ${SECONDARY}`}>
                {tr("Настройки", "Settings")}
              </button>
              <button type="button" onClick={click(exit)} className={`${BTN} ${EXIT_STYLE}`}>
                {tr("ВЫХОД", "EXIT")}
              </button>
            </div>
          )}
          {view === "acts" && (
            <div className="flex flex-col gap-2">
              <button type="button" onClick={click(onContinue)} className={`${BTN} !h-12 ${PRIMARY}`}>
                {tr("Акт 1 · ОФИС", "Act 1 · OFFICE")}
              </button>
              {locked.map((a) => (
                <button key={a.en} type="button" disabled className={`${BTN} !h-12 flex-col gap-0.5 !tracking-[0.15em] ${DISABLED}`}>
                  <span>{tr(a.ru, a.en)}</span>
                  <span className="text-[9px] font-normal tracking-widest">
                    {tr("ЗАКРЫТО · Пройдите Акт 1", "LOCKED · Complete Act 1")}
                  </span>
                </button>
              ))}
              <button type="button" onClick={click(() => setView("main"))} className={`${BTN} ${SECONDARY}`}>
                {tr("Назад", "Back")}
              </button>
            </div>
          )}
          {view === "exited" && (
            <div className="flex h-full flex-col items-center justify-center gap-3">
              <div className="whitespace-nowrap text-center text-sm font-bold tracking-widest text-[#ffb347]">{tr("СЕАНС ЗАВЕРШЁН", "SESSION TERMINATED")}</div>
              <div className="whitespace-nowrap text-center text-xs text-[#b8a58f]">{tr("Вкладку можно закрыть.", "You can close this tab.")}</div>
              <button type="button" onClick={click(() => setView("main"))} className={`${BTN} mt-2 ${SECONDARY}`}>
                {tr("ВЕРНУТЬСЯ", "RETURN")}
              </button>
            </div>
          )}
          {view === "confirm" && (
            <div className="flex h-full flex-col items-center justify-center gap-4">
              <div className="whitespace-nowrap text-center text-sm font-bold tracking-widest text-[#ffb347]">{tr("СБРОСИТЬ ВЕСЬ ПРОГРЕСС?", "RESET ALL PROGRESS?")}</div>
              <div className="flex w-full gap-2">
                <button type="button" onClick={click(onNewGame)} className={`${BTN} min-w-0 flex-1 ${PRIMARY}`}>
                  {tr("ДА", "YES")}
                </button>
                <button type="button" onClick={click(() => setView("main"))} className={`${BTN} min-w-0 flex-1 ${SECONDARY}`}>
                  {tr("НЕТ", "NO")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
