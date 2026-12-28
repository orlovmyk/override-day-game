import { useEffect, useRef, useState } from "react";
import type { Mods } from "../game/mods";
import { BROWSER_DEBUG_LIST, getBatteryInfo, type BrowserKey } from "../game/browserInfo";
import { PERKS, TOOLS } from "../game/perks";
import { CreditIcon } from "./CreditIcon";
import type { PerkId, PuzzleKind, PuzzlePool, ToolId } from "../game/types";
import { KINDS, KIND_LABEL, NEW_KINDS } from "../puzzles/generate";
import { tr, useLang } from "../game/i18n";

function newLabel(k: PuzzleKind): string {
  switch (k) {
    case "audit-grid": return tr("АУДИТ", "AUDIT");
    case "circuit-swap": return tr("КОММУТАТОР", "SWITCHBOARD");
    case "swipe-forms": return tr("БЛАНКИ", "FORMS");
    case "wire-flow": return tr("ЖГУТ", "WIRE HARNESS");
    case "osc-stop": return tr("ОСЦИЛЛОГРАФ", "OSCILLOSCOPE");
    case "valve-hold": return tr("ДАВЛЕНИЕ", "PRESSURE");
    default: return KIND_LABEL[k];
  }
}

interface Props {
  puzzlePool: PuzzlePool;
  onTogglePuzzlePool: () => void;
  onLaunchPuzzle: (k: PuzzleKind) => void;
  onLaunchBrowser: (k: BrowserKey) => void;
  mods: Mods;
  onChange: (m: Mods) => void;
  open: boolean;
  onClose: () => void;
  onHome: () => void;
  credits: number;
  onCreditsDelta: (delta: number) => void;
  elapsedSec: number;
  onClockDelta: (elapsedDeltaSec: number) => void;
  perks: PerkId[];
  tools: ToolId[];
  onTogglePerk: (id: PerkId) => void;
  onToggleTool: (id: ToolId) => void;
  overriddenCount: number;
  overrideTotal: number;
  onResetOverrides: () => void;
  jumpers: number;
  onAddJumper: () => void;
  onResetProgress: () => void;
}

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="flex h-10 w-full items-center justify-between border-2 border-[#30353b] px-3 text-left">
      <span>{label}</span>
      <span className={on ? "text-[#3dff9a]" : "text-[#868e96]"}>{on ? tr("ВКЛ", "ON") : tr("ВЫКЛ", "OFF")}</span>
    </button>
  );
}

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="border-2 border-[#30353b] p-2">
      <div className="mb-1.5">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onPick(v)}
            className={`h-8 whitespace-nowrap border-2 px-2 ${value === v ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] text-[#e9e6da]"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Debug: orange button at the bottom opens the list of every puzzle rule and complication. All start off. */
export function DebugPanel({ puzzlePool, onTogglePuzzlePool, mods, onChange, open, onClose, onHome, credits, onCreditsDelta, elapsedSec, onClockDelta, onLaunchPuzzle, onLaunchBrowser, perks, tools, onTogglePerk, onToggleTool, overriddenCount, overrideTotal, onResetOverrides, jumpers, onAddJumper, onResetProgress }: Props) {
  useLang();
  const set = (patch: Partial<Mods>) => onChange({ ...mods, ...patch });
  const [browserView, setBrowserView] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const resetTimer = useRef<number | null>(null);
  const clearResetTimer = () => {
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    resetTimer.current = null;
  };
  const clickReset = () => {
    if (confirmReset) {
      clearResetTimer();
      setConfirmReset(false);
      onResetProgress();
      return;
    }
    setConfirmReset(true);
    clearResetTimer();
    resetTimer.current = window.setTimeout(() => {
      resetTimer.current = null;
      setConfirmReset(false);
    }, 3000);
  };
  useEffect(() => clearResetTimer, []);
  useEffect(() => {
    if (!open) {
      setBrowserView(false);
      clearResetTimer();
      setConfirmReset(false);
    }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && browserView) setBrowserView(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, browserView]);
  if (!open) return null;
  return (
    <div data-no-memory-glitch="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
    <div className="flex max-h-[88vh] w-[94vw] max-w-[860px] flex-col border-2 border-[#e3a812] bg-[#0f1113] p-3 font-mono text-xs font-bold text-[#e9e6da]" onClick={(e) => e.stopPropagation()}>
      <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {browserView && (
            <button type="button" onClick={() => setBrowserView(false)} className="h-7 shrink-0 whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] px-2 text-[10px] text-[#e9e6da]">{tr("← НАЗАД", "← BACK")}</button>
          )}
          <span className="min-w-0 truncate whitespace-nowrap text-[#e3a812]">{browserView ? tr("ДЕБАГ · ДА / НЕТ · БРАУЗЕР", "DEBUG · YES / NO · BROWSER") : tr("ДЕБАГ · ПРАВИЛА И УСЛОЖНЕНИЯ", "DEBUG · RULES AND COMPLICATIONS")}</span>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button type="button" onClick={onHome} className="h-7 shrink-0 whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] px-2 text-[10px] text-[#e9e6da]">{tr("ДОМОЙ", "HOME")}</button>
          <button type="button" onClick={onClose} className="h-7 shrink-0 whitespace-nowrap border-2 border-[#e3a812] bg-[#e3a812] px-2 text-[10px] text-[#14171a]">
            {tr("ЗАКРЫТЬ", "CLOSE")}
          </button>
        </div>
      </div>
      {browserView ? (
      <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-1.5 overflow-y-auto md:grid-cols-4">
        {BROWSER_DEBUG_LIST.map(({ key, label }) => {
          const unavailable = (key === "charging" || key === "charge50") && getBatteryInfo() === null;
          return (
            <button
              key={key}
              type="button"
              disabled={unavailable}
              title={unavailable ? tr("Батарея недоступна в этом браузере", "Battery unavailable in this browser") : undefined}
              onClick={() => onLaunchBrowser(key)}
              className={"h-9 truncate whitespace-nowrap border-2 border-[#30353b] px-1 text-[10px] " + (unavailable ? "text-[#868e96] opacity-60" : "text-[#e9e6da]")}
            >
              {unavailable ? `${label} (${tr("НЕДОСТУПНО", "UNAVAILABLE")})` : label}
            </button>
          );
        })}
      </div>
      ) : (
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2 md:order-2">
        <div className="border-2 border-[#30353b] p-2">
          <div className="mb-1.5">{tr("ПАЗЛЫ", "PUZZLES")}</div>
          <button
            type="button"
            aria-pressed={puzzlePool === "new"}
            onClick={onTogglePuzzlePool}
            className={`mb-1.5 h-9 w-full whitespace-nowrap border-2 px-1 text-[10px] ${puzzlePool === "new" ? "border-[#3dff9a] bg-[#3dff9a] text-[#14171a]" : "border-[#30353b] text-[#e9e6da]"}`}
          >
            {puzzlePool === "new" ? tr("ПАЗЛЫ: НОВЫЕ (6)", "PUZZLES: NEW (6)") : tr("ПАЗЛЫ: КЛАССИКА", "PUZZLES: CLASSIC")}
          </button>
          {puzzlePool === "classic" ? (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                {KINDS.map((k) => (
                  <button key={k} type="button" onClick={() => onLaunchPuzzle(k)} className="h-9 truncate whitespace-nowrap border-2 border-[#30353b] px-1 text-[10px] text-[#e9e6da]">
                    {KIND_LABEL[k]}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setBrowserView(true)} className="mt-1.5 h-9 w-full whitespace-nowrap border-2 border-[#30353b] px-1 text-[10px] text-[#e9e6da]">
                {tr("ДА / НЕТ · БРАУЗЕР →", "YES / NO · BROWSER →")}
              </button>
            </>
          ) : (
            <>
              <div className="mb-1.5 mt-2">{tr("НОВЫЕ (6)", "NEW (6)")}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {NEW_KINDS.map((k) => (
                  <button key={k} type="button" onClick={() => onLaunchPuzzle(k)} className="h-9 truncate whitespace-nowrap border-2 border-[#e3a812] px-1 text-[10px] text-[#e3a812]">
                    {newLabel(k)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="border-2 border-[#30353b] p-2">
          <div className="mb-1.5">{tr("ПЕРКИ", "PERKS")}</div>
          <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3">
            {PERKS.map((p) => {
              const on = perks.includes(p.id);
              return (
                <button key={p.id} type="button" aria-pressed={on} title={p.desc + (p.disabled ? tr(" (выкл.)", " (off)") : "")} onClick={() => onTogglePerk(p.id)} className={"h-8 truncate whitespace-nowrap border-2 px-1 text-[10px] " + (on ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] text-[#868e96]") + (p.disabled && !on ? " opacity-50" : "")}>
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
        <div className="border-2 border-[#30353b] p-2">
          <div className="mb-1.5">{tr("ИНСТРУМЕНТЫ", "TOOLS")}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {TOOLS.filter((t) => t.id !== "jumper").map((t) => {
              const on = tools.includes(t.id);
              return (
                <button key={t.id} type="button" aria-pressed={on} title={t.desc} onClick={() => onToggleTool(t.id)} className={"h-8 truncate whitespace-nowrap border-2 px-1 text-[10px] " + (on ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] text-[#868e96]")}>
                  {t.glyph} {t.name}
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 flex h-8 items-center justify-between gap-2 whitespace-nowrap">
            <span className="tabular-nums text-[#ff7a18]">⊔ {tr("ПЕРЕМЫЧКИ", "JUMPERS")}: {jumpers}</span>
            <button type="button" onClick={onAddJumper} className="h-8 whitespace-nowrap border-2 border-[#30353b] px-2 text-[10px] text-[#e9e6da]">{tr("+1 ПЕРЕМЫЧКА", "+1 JUMPER")}</button>
          </div>
          <div className="mt-1.5 flex h-8 items-center justify-between gap-2 whitespace-nowrap">
            <span className="tabular-nums text-[#ff7a18]">OVERRIDE: {overriddenCount}/{overrideTotal}</span>
            <button type="button" onClick={onResetOverrides} className="h-8 whitespace-nowrap border-2 border-[#30353b] px-2 text-[10px] text-[#e9e6da]">{tr("СБРОСИТЬ", "RESET")}</button>
          </div>
          <button
            type="button"
            onClick={clickReset}
            className="mt-1.5 h-8 w-full whitespace-nowrap border-2 border-[#b3261e] bg-[#14171a] px-2 text-[10px] text-[#ff6b5e]"
          >
            {confirmReset ? tr("ТОЧНО СБРОСИТЬ?", "REALLY RESET?") : tr("СБРОСИТЬ ПРОГРЕСС", "RESET PROGRESS")}
          </button>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2 md:order-1">
        <div className="flex h-10 shrink-0 items-center justify-between gap-2 whitespace-nowrap border-2 border-[#30353b] px-3">
          <span className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap tabular-nums"><CreditIcon />{credits}</span>
          <span className="flex shrink-0 gap-1.5">
            <button type="button" onClick={() => onCreditsDelta(100)} className="h-8 whitespace-nowrap border-2 border-[#30353b] px-2 text-[#e9e6da]">
              +100
            </button>
            <button type="button" onClick={() => onCreditsDelta(-100)} className="h-8 whitespace-nowrap border-2 border-[#30353b] px-2 text-[#e9e6da]">
              −100
            </button>
          </span>
        </div>
        <div className="flex flex-col gap-1 border-2 border-[#30353b] px-3 py-1.5">
          <span className="whitespace-nowrap tabular-nums">
            {tr("ЧАСЫ", "CLOCK")}: {String(Math.floor(Math.floor(elapsedSec) / 60)).padStart(2, "0")}:{String(Math.floor(elapsedSec) % 60).padStart(2, "0")}
          </span>
          <div className="grid grid-cols-5 gap-1">
            {([[tr("-5м", "-5m"), -300], [tr("-1м", "-1m"), -60], [tr("+15с", "+15s"), 15], [tr("+1м", "+1m"), 60], [tr("+5м", "+5m"), 300]] as const).map(([label, delta]) => (
              <button key={label} type="button" onClick={() => onClockDelta(delta)} className="h-8 min-w-0 whitespace-nowrap border-2 border-[#30353b] px-1 text-[11px] tabular-nums text-[#e9e6da]">
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2 border-2 border-[#30353b] p-2">
        <div>
          {tr("ПРАВИЛА И УСЛОЖНЕНИЯ", "RULES AND COMPLICATIONS")}
          <span className="ml-2 text-[10px] font-normal text-[#868e96]">{tr("ПРИМЕНЯЕТСЯ К СЛЕДУЮЩЕМУ ПАЗЛУ", "APPLIES TO THE NEXT PUZZLE")}</span>
        </div>
        {puzzlePool === "classic" && (
          <>
            <Toggle label={tr("Правило: две цифры меняются местами", "Rule: two digits swap places")} on={mods.swap} onClick={() => set({ swap: !mods.swap })} />
            <Toggle label={tr("Перемешать кейпад (порядок, чёт/нечёт)", "Shuffle keypad (order, even/odd)")} on={mods.shuffle} onClick={() => set({ shuffle: !mods.shuffle })} />
            <Toggle label={tr("Барабан: ряды 1–9 сдвигаются", "Drum: rows 1–9 shift")} on={mods.drum} onClick={() => set({ drum: !mods.drum })} />
            <Toggle label={tr("Спрятанные цифры на клавишах", "Hidden digits on keys")} on={mods.hide} onClick={() => set({ hide: !mods.hide })} />
          </>
        )}
        {puzzlePool === "new" && (
          <>
            <Toggle label={tr("Зеркально: отразить пазл по горизонтали", "Mirror: flip the puzzle horizontally")} on={mods.mirror} onClick={() => set({ mirror: !mods.mirror })} />
            <Toggle label={tr("Свет моргает: 10%/с, темнота 0.5 с", "Flickering light: 10%/s, 0.5 s darkness")} on={mods.flicker} onClick={() => set({ flicker: !mods.flicker })} />
            <Toggle label={tr("Помехи: чёрные полосы раз в секунду", "Interference: black bars every second")} on={mods.glitch} onClick={() => set({ glitch: !mods.glitch })} />
            <Toggle label={tr("Инверсия: цвета пазла наоборот", "Inversion: puzzle colors reversed")} on={mods.invert} onClick={() => set({ invert: !mods.invert })} />
            <Toggle label={tr("ПАМЯТЬ: текст мигает словами («ПАМЯТЬ», «ЗАБУДЬ», «ВЫХОД»...)", "MEMORY: text flashes words (“MEMORY”, “FORGET”, “EXIT”...)")} on={mods.memory} onClick={() => set({ memory: !mods.memory })} />
            <Toggle label={tr("ПРОПАДАНИЕ: текст иногда исчезает на 0.5 с", "VANISH: text sometimes disappears for 0.5 s")} on={mods.vanish} onClick={() => set({ vanish: !mods.vanish })} />
            <Toggle label={tr("ПЕРЕВОД: слова из других языков на 0.5 с", "TRANSLATION: words from other languages for 0.5 s")} on={mods.babel} onClick={() => set({ babel: !mods.babel })} />
          </>
        )}
        <Choice
          label={puzzlePool === "new" ? tr("Поворот пазла", "Puzzle rotation") : tr("Поворот кейпада 1–9", "Keypad 1–9 rotation")}
          value={mods.rotate}
          options={[["off", tr("выкл", "off")], ["random", tr("случайно", "random")], ["right", tr("вправо", "right")], ["flip", tr("вверх ногами", "upside down")], ["left", tr("влево", "left")]]}
          onPick={(rotate) => set({ rotate })}
        />
        {puzzlePool === "classic" && (
          <Choice
            label={tr("Искажение цифр на клавишах", "Key digit distortion")}
            value={mods.glyph}
            options={[["off", tr("выкл", "off")], ["roman", tr("римские", "roman")], ["binary", tr("двоичные", "binary")], ["words", tr("словами", "words")]]}
            onPick={(glyph) => set({ glyph })}
          />
        )}
        </div>
      </div>
      </div>
      )}
    </div>
    </div>
  );
}
