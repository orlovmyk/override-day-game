import { START_SKIPS } from "../game/perks";
import { tr } from "../game/i18n";

interface Props { skips: number; max?: number }

export function SkipTokens({ skips, max = START_SKIPS }: Props) {
  const count = Math.max(max, skips);
  return (
    <span role="img" aria-label={tr(`Пропуски: ${skips} из ${max}`, `Skips: ${skips} of ${max}`)} title={`${skips}/${max}`} className="inline-flex shrink-0 items-center gap-1 align-middle">
      {Array.from({ length: count }, (_, i) => {
        const active = i < skips;
        return (
          <span key={i} className={`relative block h-3 w-[8px] border ${active ? "border-[#e3a812] bg-[#e3a812]" : "border-[#5c646c] bg-transparent"}`}>
            <span className={`mx-auto mt-[1px] block h-[2px] w-[2px] rounded-full ${active ? "bg-[#14171a]/70" : "border border-[#5c646c]"}`} />
            <span className={`absolute inset-x-0 top-[6px] h-px ${active ? "bg-[#14171a]/60" : "bg-[#30353b]"}`} />
          </span>
        );
      })}
    </span>
  );
}
