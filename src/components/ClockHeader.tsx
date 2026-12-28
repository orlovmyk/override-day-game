import { fmtClock, type UnitMode } from "../game/clock";
import { maxErrorsForRun } from "../game/perks";
import type { PerkId } from "../game/types";
import { SevenSeg } from "./SevenSeg";
import { tr } from "../game/i18n";

interface Props {
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  subLeft?: React.ReactNode;
  subRight?: React.ReactNode;
  t: number;
  perks: PerkId[];
  unitMode: UnitMode;
  hot?: boolean;
  label?: string;
  mistakes: number;
  plate?: { removed: [boolean, boolean]; onScrew: (i: 0 | 1) => void };
  fuse?: { left: number; color: string; blink?: boolean; blinkDuration?: number; urgent?: boolean };
  children?: React.ReactNode;
  /** New-run intro: display-only clock value and blink state; replaces t while set. */
  intro?: ClockIntro | null;
  /** Display-only red code flash (timelock hint); replaces the clock text while set. */
  overrideText?: string | null;
  /** Clock frozen by a puzzle override: digits render orange (the red code flash keeps priority). */
  paused?: boolean;
  /** Colour of the overrideText flash; defaults to blinking red. */
  overrideTone?: "red" | "orange";
  /** Extra permitted mistakes from owned decor (wall-medkit). */
  decorBonus?: number;
  /** Raise the header above the override shutter backdrop (z-40 instead of z-20). */
  aboveOverlay?: boolean;
}

export interface ClockIntro {
  t: number;
  off: boolean;
}

const PAL = { on: "#3dff9a", off: "#16362f", hot: "#eafff0" };

/** Global clock header, always on screen. Office and computer both show MM:SS:ZZ (ZZ = 00–59 sub-seconds). Same six-digit look, no .mmm tail. */
export function ClockHeader({ leftSlot, rightSlot, subLeft, subRight, t, perks, unitMode, hot, label, mistakes, plate, fuse, children, intro, overrideText, paused, overrideTone, decorBonus = 0, aboveOverlay = false }: Props) {
  const { text: clockText } = intro ? fmtClock(intro.t, [], unitMode) : fmtClock(t, perks, unitMode);
  const text = overrideText ?? clockText;
  const orangeCode = !!overrideText && overrideTone === "orange";
  const segOn = orangeCode ? "#ff7a18" : overrideText ? "#ff3b2f" : paused ? "#ff7a18" : hot ? PAL.hot : PAL.on;
  const segOff = orangeCode ? "#3a1e0a" : overrideText ? "#3a1614" : paused ? "#3a1e0a" : PAL.off;
  const blinkCls = orangeCode
    ? " override-verdict-blink"
    : overrideText
      ? " err-blink"
      : "";
  const maxErr = maxErrorsForRun(perks, decorBonus);
  const plateOn = !!plate && !(plate.removed[0] && plate.removed[1]);
  const scratch = !!plate && !plateOn;
  const strip = hot && label ? label : scratch ? tr("ЦАРАПИНА НА ПЛИТЕ: «404 … 180»", "SCRATCH ON PLATE: «404 … 180»") : "";
  return (
    <header className={`sticky top-0 ${aboveOverlay ? "z-[40]" : "z-20"} -mx-3 w-full shrink-0 self-stretch bg-[#0f1113] px-3 pb-1 pt-[calc(env(safe-area-inset-top,0px)+8px)]`}>
      <div className="relative mx-auto flex w-full max-w-[420px] items-center justify-center">
        {leftSlot && <div className="absolute left-0 top-1/2 -translate-y-1/2">{leftSlot}</div>}
      <div className="relative mx-[42px] min-w-0 max-w-[336px] flex-1 overflow-hidden bg-[#14100f]">
        <div
          className="flex h-[36px] items-center justify-center gap-1 px-1 sm:h-[44px] sm:gap-2 sm:px-2"
          style={{ opacity: intro?.off ? 0 : 1 }}
        >
          <span className={`flex h-[21px] w-[122px] shrink-0 items-end justify-center gap-1 sm:hidden${blinkCls}`}>
            <SevenSeg text={text} height={21} on={segOn} off={segOff} gap={3} />
          </span>
          <span className={`hidden h-[28px] w-[158px] shrink-0 items-end justify-center gap-1 sm:flex${blinkCls}`}>
            <SevenSeg text={text} height={28} on={segOn} off={segOff} gap={3} />
          </span>
        </div>
        {plateOn && plate && (
          <div className="absolute inset-0 flex items-center justify-center border-2 border-[#1b1e21] bg-[#b9b5a6]">
            <span className="whitespace-nowrap font-mono text-[10px] font-bold text-[#1b1e21] sm:text-xs">{tr("ЧАСЫ ЗАКРЫТЫ", "CLOCK COVERED")}</span>
            {([0, 1] as const).map((i) => (
              <button
                key={i}
                type="button"
                disabled={plate.removed[i]}
                aria-label={tr("винт плиты", "plate screw")}
                onClick={() => plate.onScrew(i)}
                className="absolute top-1/2 -mt-[18px] flex h-[36px] w-[36px] items-center justify-center"
                style={{ [i === 0 ? "left" : "right"]: -1 }}
              >
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-[#1b1e21]" style={{ background: plate.removed[i] ? "#1b1e21" : "#d9d5c6" }}>
                  {!plate.removed[i] && <span className="block h-[2px] w-2.5 rotate-45 bg-[#1b1e21]" />}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
        {rightSlot && <div className="absolute right-0 top-1/2 -translate-y-1/2">{rightSlot}</div>}
      </div>
      <div className="relative mx-auto mt-[3px] flex h-[6px] max-w-[420px] items-center">
        {fuse && (
          <div
            className={`pointer-events-none relative h-[6px] w-full overflow-hidden ${fuse.urgent ? "fuse-low-blink" : fuse.blink ? "fuse-ot-blink" : "opacity-85"}`}
            style={fuse.blink && !fuse.urgent ? { animationDuration: `${fuse.blinkDuration ?? 1.1}s` } : undefined}
          >
            <div className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2" style={{ width: `${fuse.left}%`, backgroundColor: fuse.color }}>
              <span className="absolute right-0 top-1/2 h-[6px] w-[6px] -translate-y-1/2" style={{ backgroundColor: "#fff3c4" }} />
            </div>
          </div>
        )}
      </div>
      <div className="relative mx-auto mt-[2px] h-4 max-w-[420px] sm:h-5">
      {strip && (
        <div className="absolute inset-0 z-[11] flex items-center justify-center overflow-hidden whitespace-nowrap bg-[#0f1113] text-center font-mono text-[9px] font-bold leading-3 text-[#3dff9a] sm:text-[10px] sm:leading-4">{strip}</div>
      )}
      <div className="grid h-full grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex min-w-0 items-center justify-self-start">{subLeft}</div>
        <div role="img" aria-label={tr(`Ошибки: ${Math.max(0, mistakes)} из ${maxErr}`, `Errors: ${Math.max(0, mistakes)} of ${maxErr}`)} className="relative z-10 flex items-center justify-center gap-2.5">
          {Array.from({ length: maxErr }, (_, i) => i).map((i) => (
            <svg
              key={i}
              viewBox="0 0 12 12"
              aria-hidden="true"
              className={`h-[11px] w-[11px] sm:h-[14px] sm:w-[14px] ${i < Math.max(0, mistakes) ? "text-red-500 drop-shadow-[0_0_4px_rgba(239,68,68,0.65)]" : "text-[#3e444c]"}`}
            >
              <line x1="2" y1="2" x2="10" y2="10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="10" y1="2" x2="2" y2="10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          ))}
        </div>
        <div className="flex min-w-0 items-center justify-self-end">{subRight}</div>
      </div>
      </div>
      {children}
    </header>
  );
}
