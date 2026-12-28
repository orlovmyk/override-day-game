import { useCallback, useEffect, useRef, useState } from "react";
import { playFeedback } from "../audio/sfx";

const OVERRIDE_CODE = "404180";
const PANEL_H = 300;
const HANDLE_H = 36;
const CODE_LEN = 6;
const TAP_PX = 6;
const FLICK_PX_MS = 0.5;

type Status = "idle" | "wrong" | "ok";

const keyClass =
  "press h-11 border border-[#3e444c] bg-[#25292d] text-base font-bold text-[#e8eae9] shadow-[0_2px_0_#0f1113] disabled:opacity-50";

export function OverrideShutter({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [entered, setEntered] = useState(false);
  const [dragY, setDragY] = useState<number | null>(null);
  const [entry, setEntry] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const drag = useRef<{ startY: number; startOffset: number; lastY: number; lastT: number; v: number; moved: number } | null>(null);
  const wrongTimer = useRef<number | undefined>(undefined);
  const okTimer = useRef<number | undefined>(undefined);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setEntered(true));
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(wrongTimer.current);
      window.clearTimeout(okTimer.current);
    };
  }, []);

  const locked = status !== "idle";

  const press = useCallback((d: string) => {
    if (locked) return;
    setEntry((cur) => (cur.length >= CODE_LEN ? cur : cur + d));
    playFeedback("keypad");
  }, [locked]);

  const back = useCallback(() => {
    if (locked) return;
    setEntry((cur) => cur.slice(0, -1));
    playFeedback("keypadBack");
  }, [locked]);

  const submit = useCallback(() => {
    if (locked || entry.length !== CODE_LEN) return;
    if (entry === OVERRIDE_CODE) {
      setStatus("ok");
      playFeedback("fanfare");
      okTimer.current = window.setTimeout(() => onSuccessRef.current(), 900);
      return;
    }
    setStatus("wrong");
    playFeedback("mistake");
    wrongTimer.current = window.setTimeout(() => {
      setEntry("");
      setStatus("idle");
    }, 900);
  }, [locked, entry]);

  const toggle = useCallback(() => {
    playFeedback("toggle");
    setOpen((o) => !o);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      else if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
      else if (e.key === "Enter") submit();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, press, back, submit]);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const startOffset = open ? 0 : PANEL_H;
    drag.current = { startY: e.clientY, startOffset, lastY: e.clientY, lastT: e.timeStamp, v: 0, moved: 0 };
    setDragY(startOffset);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    d.moved = Math.max(d.moved, Math.abs(dy));
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.v = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    setDragY(Math.min(PANEL_H, Math.max(0, d.startOffset + dy)));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    setDragY(null);
    if (!d) return;
    if (d.moved < TAP_PX) {
      toggle();
      return;
    }
    const offset = Math.min(PANEL_H, Math.max(0, d.startOffset + (e.clientY - d.startY)));
    const shown = PANEL_H - offset;
    let next: boolean;
    if (d.v < -FLICK_PX_MS) next = true;
    else if (d.v > FLICK_PX_MS) next = false;
    else next = open ? shown > PANEL_H * 0.65 : shown > PANEL_H * 0.35;
    if (next !== open) playFeedback("toggle");
    setOpen(next);
  };

  const onPointerCancel = () => {
    drag.current = null;
    setDragY(null);
  };

  const offset = dragY ?? (!entered ? PANEL_H + HANDLE_H : open ? 0 : PANEL_H);
  const slots = Array.from({ length: CODE_LEN }, (_, i) => entry[i]);
  const canSubmit = entry.length === CODE_LEN && !locked;

  return (
    <>
      {open && <div className="fixed inset-0 z-[35] bg-black/40" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div
        className={`fixed left-1/2 z-[45] w-[min(340px,calc(100vw-24px))] font-mono ${
          dragY === null && entered ? "transition-transform duration-200 ease-out motion-reduce:transition-none" : ""
        }`}
        style={{
          bottom: "env(safe-area-inset-bottom, 0px)",
          transform: `translate(-50%, ${offset}px)`,
        }}
      >
        <button
          type="button"
          aria-expanded={open}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              toggle();
            }
          }}
          style={{ height: HANDLE_H, touchAction: "none" }}
          className="relative flex w-full cursor-grab select-none items-center justify-center whitespace-nowrap border border-b-0 border-[#ffb347]/70 bg-[#1f1408] text-xs font-bold tracking-[0.2em] text-[#ffb347]"
        >
          <span className="absolute left-3 flex flex-col gap-[3px]" aria-hidden="true">
            <span className="block h-px w-8 bg-[#ffb347]/40" />
            <span className="block h-px w-8 bg-[#ffb347]/40" />
          </span>
          {open ? "▼" : "▲"} OVERRIDE
          <span className="absolute right-3 flex flex-col gap-[3px]" aria-hidden="true">
            <span className="block h-px w-8 bg-[#ffb347]/40" />
            <span className="block h-px w-8 bg-[#ffb347]/40" />
          </span>
        </button>
        <div
          style={{ height: PANEL_H }}
          className="flex flex-col items-center gap-2 border border-[#ffb347]/40 bg-[#0f0d0a] px-4 pt-4"
        >
          <div className={`flex gap-2 ${status === "wrong" ? "override-shake" : ""}`}>
            {slots.map((d, i) => (
              <div
                key={i}
                className="flex h-10 w-9 items-center justify-center border border-[#ffb347]/40 bg-[#1a130b] text-xl font-bold tabular-nums text-[#ffb347]"
                style={d ? { textShadow: "0 0 6px rgba(255,154,60,0.9)" } : undefined}
              >
                {d ?? <span className="text-[#ffb347]/50">_</span>}
              </div>
            ))}
          </div>
          <div
            className={`h-5 whitespace-nowrap text-xs font-bold tracking-[0.15em] ${
              status === "wrong" ? "text-[#f87171]" : status === "ok" ? "text-[#ffb347]" : "text-[#ffb347]/70"
            }`}
            style={status === "ok" ? { textShadow: "0 0 6px rgba(255,154,60,0.9)" } : undefined}
            aria-live="polite"
          >
            {status === "wrong" ? "> ACCESS DENIED" : status === "ok" ? "> OVERRIDE ACCEPTED" : "> ENTER OVERRIDE CODE"}
          </div>
          <div className="grid w-full max-w-[220px] grid-cols-3 gap-1.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button key={d} type="button" tabIndex={open ? 0 : -1} disabled={locked} onClick={() => press(d)} className={keyClass}>
                {d}
              </button>
            ))}
            <button type="button" tabIndex={open ? 0 : -1} disabled={locked} onClick={back} aria-label="Backspace" className={keyClass}>
              ⌫
            </button>
            <button type="button" tabIndex={open ? 0 : -1} disabled={locked} onClick={() => press("0")} className={keyClass}>
              0
            </button>
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              disabled={!canSubmit}
              onClick={submit}
              aria-label="Enter"
              style={canSubmit ? { textShadow: "0 0 3px rgba(255,154,60,0.9)" } : undefined}
              className={`press h-11 border text-base font-bold shadow-[0_2px_0_#0f1113] ${
                canSubmit
                  ? "border-[#ffb347]/80 bg-[#ff9a3c]/15 text-[#ffb347]"
                  : "border-[#5c3b14] bg-[#1a130b] text-[#8a6a3a]"
              }`}
            >
              ↵
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
