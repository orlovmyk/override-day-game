import { useEffect, useRef, useState } from "react";
import { calcBaseSolve, calcMultiplier, has, isOneUse, offerBase, overtimeCap, overtimeStacks, perkDef, perkSellValue, priceInfo, rerollCost, toolDef } from "../game/perks";
import { decorBaseBonus, decorMistakeBonus, decorMultBonus, type DecorId } from "../game/decor";
import { useShake } from "../game/useShake";
import { SHOP_JUMPER_PRICES, type Meta, Offer, PerkId, RunState } from "../game/types";
import type { ClockState } from "../game/clock";
import { ClockHeader, type ClockIntro } from "./ClockHeader";
import { MultBadge } from "./MultBadge";
import { InlineSettingsButton } from "./SettingsModal";
import { SevenSeg } from "./SevenSeg";
import { CreditIcon } from "./CreditIcon";
import { tr } from "../game/i18n";

const NO_DECOR: DecorId[] = [];

interface Props {
  run: RunState;
  decor?: DecorId[];
  meta: Meta;
  clock: ClockState;
  clockIntro?: ClockIntro | null;
  onBuy: (o: Offer, cost: number) => void;
  onBuyShopJumper: (cost: number) => void;
  onPanelUnscrewed?: () => void;
  onReroll: () => void;
  onSellPerk: (id: PerkId) => void;
  onClose: () => void;
}

function describe(o: Offer): { name: string; desc: string } {
  if (o.kind === "perk") return perkDef(o.id);
  if (o.kind === "tool") return toolDef(o.id);
  return { name: tr("Руководство новичка", "Beginner's Manual"), desc: tr("Акт 2: «404 … 180». Не для всех.", "Act 2: «404 … 180». Not for everyone.") };
}

function OfferCard({ o, run, onBuy }: { o: Offer; run: RunState; onBuy: Props["onBuy"] }) {
  const { name, desc } = describe(o);
  const { text, cost, invalid } = priceInfo(offerBase(o, run.perks, run.overtimeStacks), run.perks);
  const sold = run.sold.includes(o.key);
  const afford = run.credits >= cost;
  const isOvertime = o.kind === "perk" && o.id === "overtime";
  const otCap = overtimeCap(run.perks, run.overtimeStacks);
  return (
    <div className="flex h-[72px] shrink-0 items-center gap-2 border-2 border-[#1b1e21] bg-[#e9e6da] p-2 font-mono text-[#1b1e21]">
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="min-w-0 truncate text-xs font-bold">{name}</span>
          {o.kind === "perk" && <span className="shrink-0 whitespace-nowrap text-[9px] text-[#5d656e]">{isOvertime ? `${otCap}/4 → ${Math.min(4, otCap + 1)}/4` : isOneUse(o.id) ? tr("РАЗОВЫЙ", "ONE-USE") : tr("ПОСТОЯННЫЙ", "PERMANENT")}</span>}
        </div>
        <div className="line-clamp-2 h-[28px] overflow-hidden text-[10px] leading-[14px]">{desc}</div>
      </div>
      <span className="flex h-9 w-[58px] shrink-0 items-center justify-center border-2 border-[#1b1e21] bg-[#14100f]">
        {invalid ? (
          <span className="err-blink" style={{ animationDuration: "0.55s" }}>
            <SevenSeg text={text} height={20} on="#ff3b2f" off="#3a1614" gap={2} />
          </span>
        ) : (
          <SevenSeg text={text} height={20} on="#3dff9a" off="#16362f" gap={2} />
        )}
      </span>
      <button
        type="button"
        disabled={sold || !afford || invalid}
        onClick={() => onBuy(o, cost)}
        className="h-11 w-[64px] shrink-0 whitespace-nowrap border-2 border-[#1b1e21] bg-[#e3a812] text-xs font-bold disabled:opacity-40 sm:h-9 sm:text-[11px]"
      >
        {sold ? tr("ВЫДАНО", "SOLD") : invalid ? tr("ОШИБКА", "ERROR") : tr("КУПИТЬ", "BUY")}
      </button>
    </div>
  );
}

function JumperCard({ run, bought, onBuy }: { run: RunState; bought: number; onBuy: (cost: number) => void }) {
  const soldOut = bought >= SHOP_JUMPER_PRICES.length;
  const { text, cost, invalid } = priceInfo(SHOP_JUMPER_PRICES[Math.min(bought, SHOP_JUMPER_PRICES.length - 1)], run.perks);
  const afford = run.credits >= cost;
  return (
    <div className="flex h-[72px] shrink-0 items-center gap-2 border-2 border-[#1b1e21] bg-[#e9e6da] p-2 font-mono text-[#1b1e21]">
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="min-w-0 truncate text-xs font-bold">{tr("Перемычка ⊔", "Jumper ⊔")}</span>
          <span className="shrink-0 whitespace-nowrap text-[9px] tabular-nums text-[#5d656e]">{`${bought}/3`}</span>
        </div>
        <div className="line-clamp-2 h-[28px] overflow-hidden text-[10px] leading-[14px]">{tr("Постоянная перемычка для электрощитка.", "Permanent jumper for the electrical panel.")}</div>
      </div>
      <span className="flex h-9 w-[58px] shrink-0 items-center justify-center border-2 border-[#1b1e21] bg-[#14100f]">
        {soldOut ? (
          <SevenSeg text="---" height={20} on="#16362f" off="#16362f" gap={2} />
        ) : invalid ? (
          <span className="err-blink" style={{ animationDuration: "0.55s" }}>
            <SevenSeg text={text} height={20} on="#ff3b2f" off="#3a1614" gap={2} />
          </span>
        ) : (
          <SevenSeg text={text} height={20} on="#3dff9a" off="#16362f" gap={2} />
        )}
      </span>
      <button
        type="button"
        disabled={soldOut || !afford || invalid}
        onClick={() => onBuy(cost)}
        className="h-11 w-[64px] shrink-0 whitespace-nowrap border-2 border-[#1b1e21] bg-[#e3a812] text-xs font-bold disabled:opacity-40 sm:h-9 sm:text-[11px]"
      >
        {soldOut ? tr("ВЫДАНО", "SOLD") : invalid ? tr("ОШИБКА", "ERROR") : tr("КУПИТЬ", "BUY")}
      </button>
    </div>
  );
}

/** Shop terminal. Three regular slots; the DO NOT OPEN service panel hides the contraband shelf behind 2 screws. */
export function ShopView({ run, decor = NO_DECOR, meta, clock, clockIntro, onBuy, onBuyShopJumper, onPanelUnscrewed, onReroll, onSellPerk, onClose }: Props) {
  const rerollPrice = rerollCost(run.rerolls ?? 0, run.perks);
  const canReroll = run.credits >= rerollPrice;
  const owned = run.perks;
  const [removed, setRemoved] = useState<[boolean, boolean]>(() => {
    const done = !!meta.shopPanelUnscrewed || (meta.shopJumpersBought ?? 0) > 0;
    return [done, done];
  });
  const [tab, setTab] = useState<"front" | "back">("front");
  const [notice, setNotice] = useState("");
  const prevCredits = useRef(run.credits);
  const [spendFlash, setSpendFlash] = useState(0);
  useEffect(() => {
    if (run.credits < prevCredits.current) setSpendFlash((k) => k + 1);
    prevCredits.current = run.credits;
  }, [run.credits]);
  const creditsPadded = String(Math.max(0, run.credits)).padStart(4, "0");
  const creditsText = creditsPadded;
  const open = removed[0] && removed[1];
  useEffect(() => {
    if (open) onPanelUnscrewed?.();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasScrewdriver = run.tools.includes("screwdriver");
  const [shakeCls, shake] = useShake();
  const unscrew = (i: 0 | 1) => {
    if (!hasScrewdriver) {
      shake();
      return setNotice(tr("НУЖНА ОТВЁРТКА", "NEED SCREWDRIVER"));
    }
    setNotice("");
    setRemoved((r) => (i === 0 ? [true, r[1]] : [r[0], true]));
  };
  return (
    <div className={`absolute inset-0 z-30 flex items-start justify-center overflow-y-auto bg-[#0f1113] ${shakeCls}`}>
      <div className="flex w-full max-w-[420px] flex-col gap-2 px-3 pb-4">
        <ClockHeader rightSlot={<InlineSettingsButton />} t={clock.t} intro={clockIntro} perks={run.perks} unitMode="room" hot={clock.flash > 0} label={clock.label} mistakes={run.mistakes} decorBonus={decorMistakeBonus(decor)} />
        <div className="flex h-10 shrink-0 items-center justify-between font-mono text-[11px] font-bold text-[#e9e6da] sm:h-9 sm:text-xs">
          <span className="whitespace-nowrap">{tr("ТОРГОВЫЙ АВТОМАТ", "VENDING MACHINE")}</span>
          <div className="ml-auto flex min-w-0 shrink-0 gap-1 text-[10px]">
            <button type="button" onClick={() => setTab("front")} aria-pressed={tab === "front"} className={`h-7 whitespace-nowrap border-2 px-2 ${tab === "front" ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] bg-[#14171a] text-[#e9e6da]"}`}>
              {tr("ПЕРЕДНЯЯ ПАНЕЛЬ", "FRONT PANEL")}
            </button>
            <button type="button" onClick={() => setTab("back")} aria-pressed={tab === "back"} className={`h-7 whitespace-nowrap border-2 px-2 ${tab === "back" ? "border-[#e3a812] bg-[#e3a812] text-[#14171a]" : "border-[#30353b] bg-[#14171a] text-[#e9e6da]"}`}>
              {tr("ЗАДНЯЯ ПАНЕЛЬ", "BACK PANEL")}
            </button>
          </div>
        </div>
        <div className="relative h-[280px] shrink-0 sm:h-[276px]">
          {tab === "front" ? (
            <div className="flex h-full flex-col gap-2">
              <div className="flex h-[232px] shrink-0 flex-col gap-2">
                {[0, 1, 2].map((i) => (run.offers[i] ? <OfferCard key={run.offers[i].key} o={run.offers[i]} run={run} onBuy={onBuy} /> : <div key={i} className="h-[72px] shrink-0 border-2 border-dashed border-[#30353b]" />))}
              </div>
              <div className="flex h-10 shrink-0 items-center justify-between gap-1.5 border-2 border-[#30353b] bg-[#14171a] px-2 font-mono text-xs font-bold text-[#e9e6da] sm:h-9">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="whitespace-nowrap text-[11px] text-[#868e96]">{tr("ВИТРИНА", "SHELF")}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="flex h-7 w-[50px] items-center justify-center border border-[#30353b] bg-[#14100f]">
                    <SevenSeg text={String(rerollPrice)} height={18} on="#3dff9a" off="#16362f" gap={2} />
                  </span>
                  <button type="button" disabled={!canReroll} onClick={onReroll} className="h-7 whitespace-nowrap border-2 border-[#e3a812] bg-[#14171a] px-2.5 text-[11px] font-bold text-[#e3a812] disabled:opacity-40">
                    {tr("РЕРОЛЛ", "REROLL")}
                  </button>
                </span>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col gap-2">
              <div className="relative h-[232px] shrink-0">
                <div className={`flex h-full flex-col gap-2 ${open ? "bg-[#14171a]" : ""}`}>
                  {(() => {
                    const offers = run.contraband.filter((o) => o.kind !== "manual").slice(0, 2);
                    return (
                      <>
                        {offers.map((o) => <OfferCard key={o.key} o={o} run={run} onBuy={onBuy} />)}
                        <JumperCard run={run} bought={meta.shopJumpersBought ?? 0} onBuy={onBuyShopJumper} />
                        {Array.from({ length: 2 - offers.length }, (_, i) => <div key={`pad${i}`} className="h-[72px] shrink-0" aria-hidden="true" />)}
                      </>
                    );
                  })()}                </div>
                {!open && (
                  <div className="absolute inset-0 flex items-center justify-center border-2 border-[#3a414a] bg-[#22272d]">
                    <span className="whitespace-nowrap font-mono text-sm font-bold text-[#ff3b2f]">{tr("НЕ ВСКРЫВАТЬ", "DO NOT OPEN")}</span>
                    {([0, 1] as const).map((i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={removed[i]}
                        aria-label={tr("винт панели", "panel screw")}
                        onClick={() => unscrew(i)}
                        className="absolute top-1/2 -mt-[9px] flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-[#0f1113]"
                        style={{ [i === 0 ? "left" : "right"]: 10, background: removed[i] ? "#0f1113" : "#8a939b" }}
                      >
                        {!removed[i] && <span className="block h-[2px] w-2.5 rotate-45 bg-[#0f1113]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex h-10 shrink-0 items-center justify-center gap-2 overflow-hidden border-2 border-[#30353b] bg-[#14171a] px-2 font-mono text-xs font-bold sm:h-9">
                <span aria-hidden="true" className="h-[5px] w-[5px] shrink-0 rounded-full border border-[#30353b] bg-[#8a939b]" />
                <span aria-hidden="true" className="h-px min-w-0 flex-1 bg-[#2e343b]" />
                <span className="shrink-0 whitespace-nowrap text-[11px] tracking-[0.2em] text-[#e3a812]">{tr("СЕРВИСНЫЙ ОТСЕК", "SERVICE BAY")}</span>
                <span aria-hidden="true" className="h-px min-w-0 flex-1 bg-[#2e343b]" />
                <span aria-hidden="true" className="h-[5px] w-[5px] shrink-0 rounded-full border border-[#30353b] bg-[#8a939b]" />
              </div>
            </div>
          )}
        </div>
        <div className="h-4 shrink-0 whitespace-nowrap text-center font-mono text-[10px] font-bold text-[#e3a812] sm:text-[11px]">
          {notice || "\u00A0"}
        </div>
        <div className="flex h-8 shrink-0 items-center gap-1.5 overflow-x-auto overflow-y-hidden whitespace-nowrap font-mono text-[10px] font-bold">
          {owned.length === 0 ? (
            <span className="text-[#868e96]">{tr("ПЕРКИ: НЕТ", "PERKS: NONE")}</span>
          ) : (
            owned.map((id) => (
              <button key={id} type="button" onClick={() => onSellPerk(id)} title={tr("Продать перк", "Sell perk")} className="flex h-7 shrink-0 items-center gap-1 border border-[#30353b] bg-[#14171a] px-1.5 text-[#e9e6da]">
                <span>{perkDef(id).name}{id === "overtime" && overtimeStacks(run.perks, run.overtimeStacks) > 1 ? ` ×${overtimeStacks(run.perks, run.overtimeStacks)}` : ""}</span>
                <span className="tabular-nums text-[#3dff9a]">+{perkSellValue(id)}</span>
                <span className="text-[#ff3b2f]">×</span>
              </button>
            ))
          )}
        </div>
        <div className="h-8 shrink-0 overflow-y-auto font-mono text-[11px] font-bold text-[#e9e6da]">
          {meta.manualFound ? tr(`РУКОВОДСТВО НОВИЧКА: ${meta.clue ?? ""} — для Акта 2`, `BEGINNER'S MANUAL: ${meta.clue ?? ""} — for Act 2`) : "\u00A0"}
        </div>
        <div className="grid h-11 shrink-0 grid-cols-[auto_1fr_auto] items-center gap-2 whitespace-nowrap border-2 border-[#30353b] bg-[#14171a] px-2.5 font-mono text-sm font-bold sm:h-10">
          <div className="flex items-center justify-self-start gap-2">
            <CreditIcon />
            <span key={spendFlash} className={"flex w-[50px] shrink-0 items-center" + (spendFlash > 0 ? " balance-blink" : "")}>
              <SevenSeg text={creditsText} height={18} on="#3dff9a" off="#16362f" gap={2} />
            </span>
          </div>
          <div className="flex min-w-0 shrink-0 items-center justify-self-center gap-[3px] whitespace-nowrap">
            <span className="flex min-w-[18px] shrink-0 items-center justify-end"><SevenSeg text={String(calcBaseSolve(run.day, run.perks, { decorBase: decorBaseBonus(decor) }))} height={12} on="#e3a812" off="#2a2418" /></span>
            <MultBadge mult={calcMultiplier(run.perks, has(run.perks, "blind"), { decorMult: decorMultBonus(decor) })} />
          </div>
          <button type="button" onClick={onClose} className="h-8 justify-self-end whitespace-nowrap border-2 border-[#30353b] px-3 text-[11px] sm:h-7">
            {tr("ЗАКРЫТЬ", "CLOSE")}
          </button>
        </div>
      </div>
    </div>
  );
}
