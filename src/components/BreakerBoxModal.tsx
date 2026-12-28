import { useEffect, useState } from "react";
import { KIND_LABEL } from "../puzzles/generate";
import { MAX_JUMPERS_PER_PUZZLE as MAX, SHOP_JUMPER_PRICES, type Meta, type PuzzleKind } from "../game/types";
import { TIMELOCKS } from "../game/timelocks";
import { tr, useLang } from "../game/i18n";

interface Props {
  meta: Meta;
  kinds: PuzzleKind[];
  levels: Partial<Record<PuzzleKind, number>>;
  free: number;
  onInstall: (kind: PuzzleKind) => void;
  onMove: (from: PuzzleKind, to: PuzzleKind) => void;
  onClose: () => void;
}

const btn =
  "h-7 w-8 shrink-0 whitespace-nowrap border-2 border-[#3a424b] bg-[#22282e] text-xs font-bold text-[#e9e6da] shadow-[inset_0_1px_0_#3a424b] disabled:opacity-30";
const tabBase = "h-8 min-w-0 flex-1 whitespace-nowrap border-2 text-[10px] font-bold";
const rail = { backgroundImage: "repeating-linear-gradient(180deg, transparent 0 38px, #1a1f24 38px 40px)" };
const hazard = { backgroundImage: "repeating-linear-gradient(135deg, #e3a812 0 8px, #18181b 8px 16px)" };

/** Breaker box: install free jumpers on puzzle kinds or shift installed ones between neighbours. */
export function BreakerBoxModal({ meta, kinds, levels, free, onInstall, onMove, onClose }: Props) {
  useLang();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const [tab, setTab] = useState<"jumpers" | "sources">("jumpers");
  const lvl = (k: PuzzleKind) => levels[k] ?? 0;
  const one = (taken?: boolean) => (taken ? 1 : 0);
  const sealsCollected = Object.values(TIMELOCKS).reduce((sum, t) => sum + (meta[t.flag] ? t.reward : 0), 0);
  const sealsTotal = Object.values(TIMELOCKS).reduce((sum, t) => sum + t.reward, 0);
  const sources: { label: string; got: number; total: number }[] = [
    { label: tr("ИНТЕРКОМ", "INTERCOM"), got: one(meta.intercomJumperTaken) * 2, total: 2 },
    { label: tr("СЕРВИС", "SERVICE"), got: one(meta.serviceJumperTaken) * 2, total: 2 },
    { label: tr("ВЕНТИЛЯЦИЯ", "VENTILATION"), got: one(meta.ventJumperTaken) * 2, total: 2 },
    { label: tr("ТОРГОВЫЙ АВТОМАТ", "VENDING MACHINE"), got: Math.min(SHOP_JUMPER_PRICES.length, Math.max(0, meta.shopJumpersBought ?? 0)), total: SHOP_JUMPER_PRICES.length },
    { label: tr("ПЛОМБЫ", "SEALS"), got: sealsCollected, total: sealsTotal },
    { label: tr("ТЕЛЕТАЙП", "TELETYPE"), got: one(meta.teletypeJumperTaken), total: 1 },
    { label: tr("КАМЕРА", "CAMERA"), got: one(meta.cctvJumperTaken), total: 1 },
  ];
  const gotSum = sources.reduce((s, x) => s + x.got, 0);
  const totalSum = sources.reduce((s, x) => s + x.total, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr("Электрощиток", "Breaker box")}
        className="relative flex h-[470px] max-h-[calc(100vh-24px)] w-full max-w-[420px] flex-col border-[3px] border-[#262c33] bg-[#1c2126] p-3 font-mono text-xs font-bold text-[#e9e6da]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative mb-1.5 flex h-8 shrink-0 items-center justify-between gap-2 border border-[#3a424b] bg-[#262c33] px-3">
          <span className="flex min-w-0 items-baseline gap-2 whitespace-nowrap">
            <span className="text-[#e3a812]">{tr("ЭЛЕКТРОЩИТОК", "BREAKER BOX")}</span>
            <span className="text-[8px] text-[#8a939b]">{tr("ЩР-01", "DB-01")}</span>
          </span>
          <button type="button" aria-label={tr("Закрыть", "Close")} onClick={onClose} className="ml-auto h-6 w-6 shrink-0 border-2 border-[#e3a812] bg-[#e3a812] text-[#14171a]">
            ✕
          </button>
        </div>
        <div aria-hidden="true" className="mb-1.5 h-[5px] shrink-0" style={hazard} />
        <div className="flex min-h-0 flex-1 flex-col border border-[#0a0b0d] bg-[#0c0e10] p-2" style={rail}>
        <div role="tablist" className="mb-1.5 flex shrink-0 gap-2">
          {([["jumpers", tr("ПЕРЕМЫЧКИ", "JUMPERS")], ["sources", tr("ИСТОЧНИКИ", "SOURCES")]] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`${tabBase} ${tab === id ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] bg-[#14171a] text-[#8a939b]"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {tab === "jumpers" ? (
          <>
        <div className="relative flex h-8 shrink-0 items-center gap-2 border border-[#3e444c] bg-[#0c0e10] px-3">
          <span className="absolute left-[3px] top-1/2 h-[3px] w-[3px] -translate-y-1/2 bg-[#6f7882]" />
          <span className="absolute right-[3px] top-1/2 h-[3px] w-[3px] -translate-y-1/2 bg-[#6f7882]" />
          <span className="min-w-0 flex-1 truncate whitespace-nowrap text-[9px] text-[#8a939b]">{tr("СВОБОДНЫЕ ПЕРЕМЫЧКИ", "FREE JUMPERS")}</span>
          <span aria-hidden="true" className="flex w-[84px] shrink-0 items-center justify-end gap-0.5 whitespace-nowrap text-sm leading-none">
            {Array.from({ length: Math.min(free, 6) }, (_, s) => (
              <span key={s} className="text-[#ffb347]">
                ⊔
              </span>
            ))}
          </span>
          <span aria-label={tr(`Свободных: ${free}`, `Free: ${free}`)} className="w-9 shrink-0 whitespace-nowrap text-right tabular-nums text-[#ffb347]">
            ×{free}
          </span>
        </div>
        {kinds.map((k, i) => {
            const n = lvl(k);
            const prev = kinds[i - 1];
            const next = kinds[i + 1];
            return (
              <div key={k} className="flex h-9 shrink-0 items-center gap-1.5 border-2 border-[#30353b] bg-[#161a1e] px-1.5">
                <span aria-hidden="true" className={`h-2 w-2 shrink-0 ${n >= MAX ? "bg-[#4ade80]" : "bg-[#52525b]"}`} />
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate">{KIND_LABEL[k]}</span>
                  <span className="h-3 whitespace-nowrap text-[9px] text-[#ff7a18]">{n >= MAX ? "OVERRIDE" : "\u00A0"}</span>
                </span>
                <span aria-label={tr(`Перемычек: ${n}`, `Jumpers: ${n}`)} className="w-[54px] shrink-0 whitespace-nowrap text-center tabular-nums tracking-wider">
                  {Array.from({ length: MAX }, (_, s) => s).map((s) => (
                    <span key={s} className={s < n ? "text-[#e3a812]" : "text-[#3e444c]"}>
                      {s < n ? "⊔" : "·"}
                    </span>
                  ))}
                </span>
                <button type="button" aria-label={tr("Установить перемычку", "Install jumper")} disabled={free <= 0 || n >= MAX} onClick={() => onInstall(k)} className={`${btn} w-11`}>
                  +
                </button>
                <button type="button" aria-label={tr("Переставить выше", "Move up")} disabled={n === 0 || !prev || lvl(prev) >= MAX} onClick={() => prev && onMove(k, prev)} className={btn}>
                  ▲
                </button>
                <button type="button" aria-label={tr("Переставить ниже", "Move down")} disabled={n === 0 || !next || lvl(next) >= MAX} onClick={() => next && onMove(k, next)} className={btn}>
                  ▼
                </button>
              </div>
            );
          })}
          </>
        ) : (
          <>
            <div className="flex h-8 shrink-0 items-center gap-1.5 border-2 border-[#3a424b] bg-[#262c33] px-1.5 text-xs">
              <span className="min-w-0 flex-1 truncate whitespace-nowrap">{tr("ВСЕГО", "TOTAL")}</span>
              <span className="shrink-0 whitespace-nowrap tabular-nums text-[#e3a812]">
                {gotSum} / {totalSum}
              </span>
            </div>
            {sources.map((s) => (
              <div key={s.label} aria-label={tr(`${s.label}: ${s.got} из ${s.total}`, `${s.label}: ${s.got} of ${s.total}`)} className="flex h-8 shrink-0 items-center gap-2 border-2 border-[#30353b] bg-[#161a1e] px-1.5 text-xs">
                <span aria-hidden="true" className={`h-2 w-2 shrink-0 ${s.got >= s.total ? "bg-[#4ade80]" : "bg-[#52525b]"}`} />
                <span className="min-w-0 flex-1 truncate whitespace-nowrap">{s.label}</span>
                <span className="shrink-0 whitespace-nowrap text-right tabular-nums text-[#8a939b]">
                  {s.got}/{s.total}
                </span>
              </div>
            ))}
          </>
        )}
        </div>
        </div>
      </div>
    </div>
  );
}
