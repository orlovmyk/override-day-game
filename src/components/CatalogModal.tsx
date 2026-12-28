import { useEffect, useRef, useState } from "react";
import { DECOR_ITEMS, type DecorId } from "../game/decor";
import { FREE_PAGE, MANUAL_PAGES, type ManualPageId } from "../game/manual";
import type { RunState } from "../game/types";
import { SevenSeg } from "./SevenSeg";
import { CreditIcon } from "./CreditIcon";
import { AmbientPropSvg, isAmbientPropId } from "./AmbientProps";
import { tr, useLang } from "../game/i18n";
// import { UnlockBoardSvg } from "./UnlockBoardSvg";

interface Props {
  run: RunState;
  owned: DecorId[];
  onBuy: (id: DecorId) => void;
  manual: ManualPageId[];
  onBuyManual: (id: ManualPageId) => void;
  onClose: () => void;
}

const catalogRank = (d: (typeof DECOR_ITEMS)[number]) =>
  d.id === "notes-board" ? 0 : d.bonus ? 1 : 2;

export function CatalogModal({ run, owned, onBuy, manual, onBuyManual, onClose }: Props) {
  useLang();
  const [spendFlash, setSpendFlash] = useState(0);
  const prev = useRef(run.credits);
  const left = DECOR_ITEMS.filter((d) => d.id !== "notes-board").sort(
    (a, b) => catalogRank(a) - catalogRank(b),
  );
  const hasBoard = owned.includes("notes-board");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (run.credits < prev.current) setSpendFlash((k) => k + 1);
    prev.current = run.credits;
  }, [run.credits]);

  const padded = String(Math.max(0, run.credits)).padStart(4, "0");
  const text = padded;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={tr("Каталог", "Catalog")} className="flex max-h-[86vh] w-[94vw] max-w-[720px] flex-col border-2 border-[#e3a812] bg-[#0f1113] p-3 font-mono text-xs font-bold text-[#e9e6da]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex h-7 shrink-0 items-center justify-between">
          <span className="whitespace-nowrap text-[#e3a812]">{tr("КАТАЛОГ", "CATALOG")}</span>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-2 overflow-y-auto sm:grid-cols-2">
          <div className="whitespace-nowrap text-[10px] text-[#e3a812] sm:col-span-2">{tr("ДЕКОР ОФИСА", "OFFICE DECOR")}</div>
          {left.every((d) => owned.includes(d.id)) && <div className="py-3 text-center text-[#868e96] sm:col-span-2">{tr("ВСЁ ЗАКАЗАНО", "ALL ORDERED")}</div>}
          {left.map((d) => {
            const isOwned = owned.includes(d.id);
            const can = !isOwned && run.credits >= d.price;
            return (
              <div key={d.id} className="flex flex-col gap-1 border-2 border-[#30353b] p-2">
                <div className="flex h-20 items-center justify-center overflow-hidden bg-[#14171a]">
                  {d.src ? (
                    <img src={d.src} alt="" draggable={false} className="h-20 w-full object-contain" style={{ boxShadow: "none", filter: "none" }} />
                  ) : isAmbientPropId(d.id) ? (
                    <AmbientPropSvg id={d.id} className="h-full w-full" tvScreen={d.id === "tv" ? "black" : undefined} />
                  ) : d.id === "notes-board" ? (
                    <svg viewBox="0 0 480 304" className="h-16 w-auto" aria-hidden="true">
                      <defs>
                        <linearGradient id="cat-nb-frame" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#454B52" />
                          <stop offset="100%" stopColor="#262A30" />
                        </linearGradient>
                        <linearGradient id="cat-nb-cork" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#A8926F" />
                          <stop offset="100%" stopColor="#6F5F45" />
                        </linearGradient>
                      </defs>
                      <rect x="1" y="1" width="478" height="302" rx="8" fill="url(#cat-nb-frame)" stroke="#15181C" strokeWidth="2" />
                      <rect x="14" y="14" width="452" height="248" rx="3" fill="url(#cat-nb-cork)" stroke="#2B3036" strokeWidth="1.4" />
                      <rect x="170" y="268" width="140" height="28" rx="3" fill="#A6ACB2" stroke="#2B3036" strokeWidth="1.2" />
                      <g transform="rotate(-2 94 79)">
                        <rect x="50" y="34" width="88" height="90" rx="1.5" fill="#E4E6E8" stroke="#2B3036" strokeWidth="1.2" />
                        <rect x="62" y="52" width="40" height="6" fill="#454B52" />
                        <rect x="62" y="64" width="64" height="4" fill="#8C939B" />
                        <rect x="62" y="72" width="52" height="4" fill="#8C939B" />
                        <circle cx="94" cy="42" r="6" fill="#A62626" stroke="#15181C" strokeWidth="1.2" />
                      </g>
                      <g transform="rotate(1.5 240 79)">
                        <rect x="196" y="34" width="88" height="90" rx="1.5" fill="#E4E6E8" stroke="#2B3036" strokeWidth="1.2" />
                        <rect x="208" y="52" width="40" height="6" fill="#454B52" />
                        <rect x="208" y="64" width="64" height="4" fill="#8C939B" />
                        <rect x="208" y="72" width="52" height="4" fill="#8C939B" />
                        <circle cx="240" cy="42" r="6" fill="#D4A024" stroke="#15181C" strokeWidth="1.2" />
                      </g>
                      <g transform="rotate(2 164 189)">
                        <rect x="120" y="144" width="88" height="90" rx="1.5" fill="#E4E6E8" stroke="#2B3036" strokeWidth="1.2" />
                        <rect x="132" y="162" width="40" height="6" fill="#454B52" />
                        <rect x="132" y="174" width="64" height="4" fill="#8C939B" />
                        <circle cx="164" cy="152" r="6" fill="#2E8EA8" stroke="#15181C" strokeWidth="1.2" />
                      </g>
                    </svg>
                  ) : d.id === "service-panel" ? (
                    <svg viewBox="0 0 40 52" className="h-16 w-auto" aria-hidden="true">
                      <rect x="2" y="2" width="36" height="48" fill="#2a2f34" stroke="#4a525a" strokeWidth="2" />
                      <rect x="5" y="5" width="30" height="42" fill="none" stroke="#14171a" strokeOpacity="0.6" strokeWidth="1" />
                      {[[6, 6], [34, 6], [6, 46], [34, 46]].map(([cx, cy]) => (
                        <g key={`${cx}-${cy}`}>
                          <circle cx={cx} cy={cy} r="2.6" fill="#5b636b" stroke="#1a1d21" strokeWidth="0.8" />
                          <line x1={cx - 1.6} y1={cy - 1.6} x2={cx + 1.6} y2={cy + 1.6} stroke="#1a1d21" strokeWidth="0.9" />
                        </g>
                      ))}
                      <path d="M20 50 V34 Q20 30 24 30 H33" fill="none" stroke="#7a4a1c" strokeWidth="2" strokeLinecap="round" />
                      <circle cx="33" cy="30" r="2.4" fill="#4a3018" />
                    </svg>
                  ) : (
                    <span className="block h-full w-[104px]" aria-hidden="true">
                      {/* <UnlockBoardSvg cells={Array.from({ length: 10 }, (_, i) => i < 4)} all={false} /> */}
                    </span>
                  )}
                </div>
                <div className="truncate uppercase text-[#e3a812]">{d.name}</div>
                <div className="h-4 truncate text-[10px] font-normal text-[#c9c6ba]">{d.desc}</div>
                <div className="h-4 truncate text-[10px] text-[#3dff9a]">{d.bonus ?? "\u00A0"}</div>
                {isOwned ? (
                  <div className="flex h-9 items-center justify-center whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] text-[10px] text-[#3dff9a]">{tr("КУПЛЕНО", "OWNED")}</div>
                ) : (
                  <div className="flex h-9 items-stretch gap-1.5">
                    <span className="flex h-9 w-[58px] shrink-0 items-center justify-center border-2 border-[#1b1e21] bg-[#14100f]">
                      <SevenSeg text={String(d.price)} height={20} on="#3dff9a" off="#16362f" gap={2} />
                    </span>
                    <button
                      type="button"
                      disabled={!can}
                      onClick={() => onBuy(d.id)}
                      className={`flex h-9 min-w-0 flex-1 items-center justify-center whitespace-nowrap border-2 text-[10px] ${can ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] bg-[#14171a] text-[#868e96]"}`}
                    >
                      {tr("ЗАКАЗАТЬ", "ORDER")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          <div className="whitespace-nowrap text-[10px] text-[#e3a812] sm:col-span-2">{tr("РУКОВОДСТВО НОВИЧКА", "BEGINNER'S MANUAL")}</div>
          <div className={`h-4 whitespace-nowrap text-[10px] text-[#ff6b5a] sm:col-span-2 ${hasBoard ? "invisible" : ""}`}>{tr("СНАЧАЛА КУПИТЕ ДОСКУ ЗАМЕТОК", "BUY THE NOTES BOARD FIRST")}</div>
          {MANUAL_PAGES.filter((p) => p.id !== FREE_PAGE).map((p) => {
            const has = manual.includes(p.id);
            const can = hasBoard && !has && run.credits >= p.price;
            return (
              <div key={p.id} className="flex flex-col gap-1 border-2 border-[#30353b] p-2">
                <div className="flex h-20 items-center justify-center overflow-hidden bg-[#14171a]">
                  <svg viewBox="0 0 40 48" className="h-16 w-auto" aria-hidden="true">
                    <polygon points="4,4 36,4 36,42 30,45 24,42 18,45 12,42 6,45 4,42" fill="#e9e6da" stroke="#1b1e21" strokeWidth="1" />
                    <circle cx="20" cy="8" r="2.5" fill="#c0392b" />
                    <rect x="9" y="16" width="22" height="2" fill="#5d656e" />
                    <rect x="9" y="22" width="16" height="2" fill="#5d656e" />
                    <rect x="9" y="28" width="19" height="2" fill="#5d656e" />
                  </svg>
                </div>
                <div className="truncate uppercase text-[#e3a812]">{p.catalogName}</div>
                <div className="h-4 truncate text-[10px] font-normal text-[#c9c6ba]">{p.desc}</div>
                {has ? (
                  <div className="flex h-9 items-center justify-center whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] text-[10px] text-[#3dff9a]">{tr("КУПЛЕНО", "OWNED")}</div>
                ) : (
                  <div className="flex h-9 items-stretch gap-1.5">
                    <span className="flex h-9 w-[58px] shrink-0 items-center justify-center border-2 border-[#1b1e21] bg-[#14100f]">
                      <SevenSeg text={String(p.price)} height={20} on="#3dff9a" off="#16362f" gap={2} />
                    </span>
                    <button
                      type="button"
                      disabled={!can}
                      onClick={() => onBuyManual(p.id)}
                      className={`flex h-9 min-w-0 flex-1 items-center justify-center whitespace-nowrap border-2 text-[10px] ${can ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] bg-[#14171a] text-[#868e96]"}`}
                    >
                      {tr("КУПИТЬ", "BUY")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="relative mt-2 flex h-11 shrink-0 items-center justify-between gap-2 whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] px-2.5 font-mono text-sm font-bold sm:h-10">
          <div className="flex items-center gap-2">
            <CreditIcon />
            <span key={spendFlash} className={spendFlash > 0 ? "inline-flex balance-blink" : "inline-flex"}>
              <SevenSeg text={text} height={18} on="#3dff9a" off="#16362f" gap={2} />
            </span>
          </div>
          <button type="button" onClick={onClose} className="h-8 whitespace-nowrap border-2 border-[#30353b] px-3 text-[11px] sm:h-7">
            {tr("ЗАКРЫТЬ", "CLOSE")}
          </button>
        </div>
      </div>
    </div>
  );
}
