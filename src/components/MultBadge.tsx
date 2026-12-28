import { SevenSeg } from "./SevenSeg";

interface Props {
  mult: number;
  /** Brief green flash right after a solve. */
  solved?: boolean;
  height?: number;
  blink?: boolean;
  tone?: "green" | "amber";
  blinkDuration?: number;
}

/** Live payout multiplier: × plus two-decimal seven-segment value in a fixed-width slot (fits ×99.99). */
export function MultBadge({ mult, solved, height = 12, blink, tone, blinkDuration }: Props) {
  const color = solved
    ? "#3dff9a"
    : tone === "amber"
      ? "#e3a812"
      : tone === "green"
        ? "#3dff9a"
        : mult >= 3
          ? "#ff5a36"
          : mult >= 1.5
            ? "#e3a812"
            : "#3dff9a";
  const off = color === "#3dff9a" ? "#16362f" : "#2a2418";
  const text = Math.min(99.99, mult).toFixed(2);
  return (
    <span
      aria-label={`×${text}`}
      className={`flex w-[62px] shrink-0 items-center justify-start gap-[3px] whitespace-nowrap font-mono text-[11px] font-bold leading-none tabular-nums${blink ? " ot-mult-blink" : ""}`}
      style={blink && blinkDuration !== undefined ? { color, animationDuration: `${blinkDuration}s` } : { color }}
    >
      <span aria-hidden="true">×</span>
      <SevenSeg text={text} height={height} on={color} off={off} gap={1} />
    </span>
  );
}
