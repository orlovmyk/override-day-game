import { fmtMult, perkDef } from "../game/perks";
import { tr } from "../game/i18n";
import type { PerkId } from "../game/types";

export interface Summary {
  reason: string;
  day: number;
  totalEarned: number;
  solvedTotal: number;
  peakMult: number;
  unlock: PerkId | null;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex h-7 items-center justify-between border-b border-[#30353b] font-mono text-[11px] font-bold">
      <span className="whitespace-nowrap text-[#868e96]">{label}</span>
      <span className="whitespace-nowrap tabular-nums text-[#e9e6da]">{value}</span>
    </div>
  );
}

/** Run-end card. The new modifier it unlocks is already in the permanent pool. */
export function RunSummary({ summary, onNew }: { summary: Summary; onNew: () => void }) {
  const u = summary.unlock ? perkDef(summary.unlock) : null;
  const timeUp = ["ВРЕМЯ ВЫШЛО", "TIME EXPIRED", "TIME'S UP"].includes(summary.reason);
  const accent = timeUp ? "#e3a812" : "#b3261e";
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#0f1113]/95 px-3">
      <div className="flex w-full max-w-[380px] flex-col gap-2 border-2 bg-[#14171a] p-3" style={{ borderColor: accent }}>
        <div className="flex h-8 items-center justify-center whitespace-nowrap border-2 font-mono text-xs font-bold" style={{ borderColor: accent, color: accent }}>{summary.reason}</div>
        {timeUp && (
          <div className="whitespace-nowrap text-center font-mono text-[10px] font-bold leading-4 tabular-nums text-[#e3a812]">{tr("ЛИМИТ 15:00 · НАЧНИТЕ НОВУЮ СМЕНУ", "LIMIT 15:00 · START A NEW SHIFT")}</div>
        )}
        <div className="flex flex-col">
          <Row label={tr("ДЕНЬ", "DAY")} value={String(summary.day)} />
          <Row label={tr("ВСЕГО ЗАРАБОТАНО", "TOTAL EARNED")} value={String(summary.totalEarned)} />
          <Row label={tr("РЕШЕНО ПАЗЛОВ", "PUZZLES SOLVED")} value={String(summary.solvedTotal)} />
          <Row label={tr("ПИК ×", "PEAK ×")} value={fmtMult(summary.peakMult)} />
        </div>
        <div className="flex h-[96px] flex-col justify-center gap-1 border-2 border-[#e3a812] bg-[#e9e6da] p-2 font-mono text-[#1b1e21]">
          <div className="whitespace-nowrap text-[10px] font-bold text-[#b3261e]">{u ? tr("НОВЫЙ АНЛОК:", "NEW UNLOCK:") : "\u00A0"}</div>
          <div className="truncate text-sm font-bold">{u ? u.name : tr("ВСЕ МОДИФИКАТОРЫ ОТКРЫТЫ", "ALL MODIFIERS UNLOCKED")}</div>
          <div className="h-[30px] overflow-y-auto text-[11px] leading-[15px]">{u ? u.desc : "\u00A0"}</div>
        </div>
        <button type="button" onClick={onNew} className="h-12 whitespace-nowrap border-2 border-[#1b1e21] bg-[#e3a812] font-mono text-sm font-bold text-[#1b1e21] sm:h-11 sm:text-xs">
          {tr("НОВАЯ СМЕНА", "NEW SHIFT")}
        </button>
      </div>
    </div>
  );
}
