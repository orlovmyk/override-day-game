import { dayMod } from "../game/mods";
import { playFeedback } from "../audio/sfx";
import { tr } from "../game/i18n";
import type { PuzzlePool } from "../game/types";

interface Props {
  day: number;
  modSeed?: number;
  puzzlePool?: PuzzlePool;
  overclock: 1 | 2 | 3 | 5;
  onOverclock: (n: 1 | 2 | 3 | 5) => void;
  lightOn: boolean;
  onToggleLight: () => void;
}

const OVERCLOCKS = [1, 2, 3, 5] as const;

/** Status strip under the clock header: Day, overclock switch (×1/×2/×3/×5), light switch. */
export function ShiftStatus({ day, modSeed, puzzlePool = "new", overclock, onOverclock, lightOn, onToggleLight }: Props) {
  return (
    <div className="flex h-9 shrink-0 items-center justify-between gap-1 border-2 border-[#1b1e21] bg-[#e9e6da] px-1.5 font-mono text-[10px] font-bold text-[#1b1e21] sm:text-[11px]">
      <span className="w-[62px] shrink-0 whitespace-nowrap border-2 border-[#1b1e21] bg-[#14171a] px-1 py-0.5 text-center text-[10px] tabular-nums text-[#e3a812] sm:text-[10px]">{tr("ДЕНЬ", "DAY")} {day}</span>
      <span className="hidden min-w-0 truncate whitespace-nowrap text-[9px] text-[#4a4f55] sm:inline sm:text-[10px]">{dayMod(day, modSeed ?? 1, puzzlePool).label}</span>
      <span className="flex items-center gap-0.5" role="group" aria-label={tr("Оверклок", "Overclock")}>
        {OVERCLOCKS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={overclock === n}
            onClick={() => {
              playFeedback("toggle");
              onOverclock(n);
            }}
            className={`h-6 w-[30px] whitespace-nowrap border-2 border-[#1b1e21] tabular-nums ${overclock === n ? "bg-[#e3a812]" : "bg-[#d9d5c6]"}`}
          >
            ×{n}
          </button>
        ))}
      </span>
      <button
        type="button"
        aria-pressed={lightOn}
        onClick={() => {
          playFeedback("toggle");
          onToggleLight();
        }}
        className="flex shrink-0 items-center gap-1 whitespace-nowrap border-2 border-[#1b1e21] bg-[#d9d5c6] px-1 py-0.5"
      >
        {tr("СВЕТ", "LIGHT")}
        <span className="relative h-3.5 w-7 border-2 border-[#1b1e21] bg-[#14171a]">
          <span className={`absolute top-0 h-2.5 w-3 ${lightOn ? "right-0 bg-[#e3a812]" : "left-0 bg-[#868e96]"}`} />
        </span>
      </button>
    </div>
  );
}
