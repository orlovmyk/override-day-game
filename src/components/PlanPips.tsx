import { BASE_OVERTIME_CAP } from "../game/perks";
import { tr } from "../game/i18n";

interface Props {
  solved: number;
  target: number;
  overtimeCap?: number;
}

export function PlanPips({ solved, target, overtimeCap = BASE_OVERTIME_CAP }: Props) {
  const ot = Math.max(0, solved - target);
  return (
    <span
      role="img"
      aria-label={tr(
        `План: ${Math.min(solved, target)} из ${target}, переработки: ${Math.min(ot, overtimeCap)} из ${overtimeCap}`,
        `Quota: ${Math.min(solved, target)} of ${target}, overtime: ${Math.min(ot, overtimeCap)} of ${overtimeCap}`,
      )}
      title={`${solved}/${target}(+${overtimeCap})`}
      className="inline-flex shrink-0 items-center gap-[2px]"
    >
      {Array.from({ length: target }, (_, i) => (
        <span key={`p${i}`} className={`block h-2 w-2 border ${i < solved ? "border-[#e3a812] bg-[#e3a812]" : "border-[#5c646c]"}`} />
      ))}
      <span className="ml-[1px] flex items-center gap-[2px]">
        {Array.from({ length: overtimeCap }, (_, i) => {
          const filled = solved > target + i;
          const cls = filled ? "border-solid border-[#e3a812] bg-[#e3a812]" : "border-dashed border-[#e3a812]";
          return <span key={`o${i}`} className={`block h-2 w-2 border ${cls}`} />;
        })}
      </span>
    </span>
  );
}
