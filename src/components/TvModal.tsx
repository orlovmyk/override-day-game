import { useEffect, useRef, useState } from "react";
import { playFeedback } from "../audio/sfx";
import { TV_CHANNELS, TvScreen } from "./TvChannels";
import { tr, useLang } from "../game/i18n";

const BTN_CLS =
  "h-9 min-w-0 whitespace-nowrap border border-b-[3px] border-[#3e444c] border-b-[#050807] bg-[#0d1210] px-2 font-mono text-xs font-bold text-[#7dffb0] active:border-b active:pt-[2px]";

export function TvModal({ channel, onChannel, onClose }: { channel: number; onChannel: (n: number) => void; onClose: () => void }) {
  useLang();
  const [flash, setFlash] = useState(false);
  const flashTimer = useRef<number | undefined>(undefined);
  const count = TV_CHANNELS.length;

  const go = (n: number) => {
    const next = ((n % count) + count) % count;
    if (next === channel) return;
    playFeedback("toggle");
    onChannel(next);
    setFlash(true);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(false), 120);
  };

  const handlers = useRef({ go, onClose });
  handlers.current = { go, onClose };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handlers.current.onClose();
      } else if (e.key === "ArrowLeft") {
        handlers.current.go(channel - 1);
      } else if (e.key === "ArrowRight") {
        handlers.current.go(channel + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [channel]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div
        className="flex h-[420px] max-h-[calc(100vh-24px)] w-full max-w-[480px] flex-col gap-2 overflow-hidden rounded-lg border-2 border-[#30353b] bg-[#14171a] p-2 shadow-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={tr("Телевизор", "Television")}
      >
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[#30353b] pb-1">
          <span className="min-w-0 truncate whitespace-nowrap text-[11px] font-bold tabular-nums tracking-wider text-[#7dffb0]">
            {`${tr("ТЕЛЕВИЗОР", "TELEVISION")} · ${TV_CHANNELS[channel].label}`}
          </span>
          <button
            type="button"
            aria-label={tr("Закрыть", "Close")}
            onClick={onClose}
            className="h-7 w-7 shrink-0 border border-[#7dffb0] bg-[#0d1210] text-base leading-none text-[#7dffb0]"
          >
            ✕
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden border-4 border-[#262a30] bg-black">
          <div className="relative aspect-[16/9] max-h-full w-full">
            <TvScreen channel={channel} flash={flash} fit="meet" />
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-[auto_1fr_auto] items-center gap-1.5">
          <button type="button" className={BTN_CLS} onClick={() => go(channel - 1)}>
            {tr("◀ КАНАЛ", "◀ CHANNEL")}
          </button>
          <div className="flex min-w-0 justify-center gap-1">
            {TV_CHANNELS.map((c, i) => (
              <button
                key={c.id}
                type="button"
                aria-label={c.label}
                onClick={() => go(i)}
                className={`${BTN_CLS} tabular-nums ${i === channel ? "border-[#7dffb0] bg-[#1c2a22]" : "opacity-70"}`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <button type="button" className={BTN_CLS} onClick={() => go(channel + 1)}>
            {tr("КАНАЛ ▶", "CHANNEL ▶")}
          </button>
        </div>
      </div>
    </div>
  );
}
