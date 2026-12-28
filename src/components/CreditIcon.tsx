import { tr } from "../game/i18n";

export function CreditIcon({ className = "inline-block h-3 w-3 shrink-0" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 12 12" role="img" aria-label={tr("Кредиты", "Credits")} shapeRendering="crispEdges">
      <path d="M3 0h6v1h2v2h1v6h-1v2H9v1H3v-1H1V9H0V3h1V1h2z" fill="#e3a812" />
      <path d="M6 3l3 3-3 3-3-3z" fill="#14171a" />
    </svg>
  );
}
