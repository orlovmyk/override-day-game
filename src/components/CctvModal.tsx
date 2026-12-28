import { useEffect, useRef, useState } from "react";
import { playFeedback } from "../audio/sfx";
import { SOLVED_BODY, SolvedStamp } from "./SolvedStamp";
import { tr, useLang } from "../game/i18n";

interface Props {
  jumperTaken?: boolean;
  onTakeJumper: () => void;
  onClose: () => void;
}

const CAMS = [
  { id: "CAM-01", target: 7, start: 1 },
  { id: "CAM-02", target: 3, start: 9 },
  { id: "CAM-03", target: 8, start: 2 },
] as const;
const camName = (i: number) => [tr("КОРИДОР", "CORRIDOR"), tr("АРХИВ", "ARCHIVE"), tr("ОФИС", "OFFICE")][i];
const MAX_FOCUS = 10;
const GREEN = "#3dff9a";
const RED = "#ff3b2f";
const AMBER = "#e3a812";

const SCANLINES = {
  backgroundImage:
    "repeating-linear-gradient(to bottom, rgba(0,0,0,0.25) 0, rgba(0,0,0,0.25) 1px, transparent 1px, transparent 3px)",
} as const;

const BTN =
  "press h-10 min-w-0 whitespace-nowrap border border-[#3dff9a]/60 bg-[#0f1412] text-xs font-bold text-[#3dff9a] disabled:opacity-40";

function Scene({ cam }: { cam: number }) {
  return (
    <svg viewBox="0 0 320 160" className="h-full w-full" aria-hidden>
      <rect width="320" height="160" fill="#0f1412" />
      {cam === 0 && (
        <g>
          <polygon points="0,0 320,0 220,50 100,50" fill="#16201b" />
          <polygon points="0,160 320,160 220,110 100,110" fill="#101a15" />
          <polygon points="0,0 100,50 100,110 0,160" fill="#1a2620" />
          <polygon points="320,0 220,50 220,110 320,160" fill="#1a2620" />
          <rect x="100" y="50" width="120" height="60" fill="#0a0f0c" />
          <rect x="132" y="62" width="56" height="48" fill="none" stroke={GREEN} strokeWidth="2" />
          <text x="160" y="90" textAnchor="middle" fontSize="16" fontWeight="bold" fill={GREEN}>
            07
          </text>
          <rect x="14" y="52" width="42" height="80" fill="none" stroke="#2f5a46" strokeWidth="2" />
          <rect x="264" y="52" width="42" height="80" fill="none" stroke="#2f5a46" strokeWidth="2" />
          <text x="285" y="96" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#2f5a46">
            03
          </text>
          <text x="35" y="96" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#2f5a46">
            05
          </text>
          <rect x="146" y="8" width="28" height="8" fill={RED} />
        </g>
      )}
      {cam === 1 && (
        <g>
          {[0, 1].map((c) => (
            <g key={c} transform={`translate(${14 + c * 160} 14)`}>
              <rect width="132" height="132" fill="#101a15" stroke="#2f5a46" strokeWidth="2" />
              {[0, 1, 2].map((r) => (
                <g key={r}>
                  <line x1="0" y1={r * 44 + 44} x2="132" y2={r * 44 + 44} stroke="#2f5a46" strokeWidth="3" />
                  {[0, 1, 2, 3].map((b) => (
                    <rect key={b} x={8 + b * 30} y={r * 44 + 14} width="22" height="30" fill={(b + r + c) % 2 ? "#1f3a2e" : "#2f5a46"} />
                  ))}
                </g>
              ))}
            </g>
          ))}
          <text x="160" y="152" textAnchor="middle" fontSize="11" fontWeight="bold" fill={AMBER}>
            A-17
          </text>
        </g>
      )}
      {cam === 2 && (
        <g>
          <rect x="0" y="118" width="320" height="42" fill="#16201b" />
          <rect x="30" y="104" width="260" height="14" fill="#2f5a46" />
          <rect x="40" y="118" width="10" height="42" fill="#2f5a46" />
          <rect x="270" y="118" width="10" height="42" fill="#2f5a46" />
          <rect x="100" y="24" width="120" height="76" fill="#0a0f0c" stroke={GREEN} strokeWidth="3" />
          <rect x="110" y="34" width="100" height="56" fill="#123324" />
          <polyline points="116,80 140,62 160,72 184,46 204,56" fill="none" stroke={GREEN} strokeWidth="2" />
          <rect x="150" y="100" width="20" height="4" fill="#2f5a46" />
          <rect x="236" y="88" width="34" height="16" fill="#1f3a2e" stroke={AMBER} strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

/** Wall CCTV: bring three blurred cameras into focus to get a spare jumper. */
export function CctvModal({ jumperTaken, onTakeJumper, onClose }: Props) {
  useLang();
  const [cam, setCam] = useState(0);
  const [focus, setFocus] = useState<number[]>(() => CAMS.map((c) => c.start));
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const camRef = useRef(cam);
  camRef.current = cam;

  const sharp = focus.map((f, i) => f === CAMS[i].target);
  const sharpCount = sharp.filter(Boolean).length;
  const all = sharpCount === CAMS.length;
  const current = CAMS[cam];

  const adjust = (delta: number) => {
    const i = camRef.current;
    const prev = focusRef.current[i];
    const next = Math.max(0, Math.min(MAX_FOCUS, prev + delta));
    if (next === prev) return;
    setFocus(focusRef.current.map((f, j) => (j === i ? next : f)));
    playFeedback(next === CAMS[i].target ? "unlock" : "toggle");
  };

  const handlers = useRef({ adjust, onClose });
  handlers.current = { adjust, onClose };
  const solved = !!jumperTaken;
  const solvedRef = useRef(solved);
  solvedRef.current = solved;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handlers.current.onClose();
      else if (solvedRef.current) return;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") handlers.current.adjust(-1);
      else if (e.key === "ArrowRight" || e.key === "ArrowUp") handlers.current.adjust(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const blur = Math.abs(focus[cam] - current.target) * 2.2;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3" onClick={onClose}>
      <div
        className="relative flex h-[440px] max-h-[calc(100vh-24px)] w-full max-w-[420px] flex-col gap-2 overflow-hidden border-2 border-[#30353b] bg-[#0f1412] p-2 font-mono"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={tr("Камера CCTV", "CCTV camera")}
      >
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[#30353b] pb-1">
          <span className="min-w-0 truncate whitespace-nowrap text-[11px] font-bold tracking-wider" style={{ color: GREEN }}>
            {current.id} · {camName(cam)}
          </span>
          <button type="button" aria-label={tr("Закрыть", "Close")} onClick={onClose} className="h-7 w-7 shrink-0 border border-[#3dff9a] bg-[#0f1412] text-base leading-none text-[#3dff9a]">
            ×
          </button>
        </div>
        <div inert={solved} className={solved ? SOLVED_BODY : "contents"}>
        <div className="grid h-10 shrink-0 grid-cols-3 gap-1">
          {CAMS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                if (i === cam) return;
                playFeedback("toggle");
                setCam(i);
              }}
              className="press flex min-w-0 flex-col items-center justify-center whitespace-nowrap border text-[10px] font-bold leading-tight"
              style={{ borderColor: i === cam ? GREEN : "#3e444c", background: i === cam ? "#16301f" : "#0f1412", color: i === cam ? GREEN : "#8fa39a" }}
            >
              <span>
                {c.id} {sharp[i] ? "✓" : ""}
              </span>
              <span className="text-[9px] opacity-80">{camName(i)}</span>
            </button>
          ))}
        </div>
        <div className="relative h-[160px] shrink-0 overflow-hidden border-2 border-[#3e444c] bg-[#0f1412]">
          <div className="h-full w-full" style={{ filter: `blur(${blur}px)`, transition: "filter 250ms ease-out" }}>
            <Scene cam={cam} />
          </div>
          <div className="pointer-events-none absolute inset-0" style={SCANLINES} />
          <span className="absolute left-1 top-1 whitespace-nowrap text-[10px] font-bold" style={{ color: RED }}>
            ● REC
          </span>
        </div>
        <div className="flex h-8 shrink-0 gap-[3px] border border-[#3e444c] bg-[#0a0f0c] p-1">
          {Array.from({ length: MAX_FOCUS + 1 }, (_, v) => (
            <div key={v} className="flex min-w-0 flex-1 flex-col items-center justify-between">
              <div className="w-full flex-1" style={{ background: v === focus[cam] ? (sharp[cam] ? GREEN : AMBER) : "#1a2620" }} />
              <span className="text-[8px] leading-none tabular-nums text-[#8fa39a]">{v}</span>
            </div>
          ))}
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-1">
          <button type="button" className={BTN} disabled={focus[cam] <= 0} onClick={() => adjust(-1)}>
            {tr("− ФОКУС", "− FOCUS")}
          </button>
          <button type="button" className={BTN} disabled={focus[cam] >= MAX_FOCUS} onClick={() => adjust(1)}>
            {tr("ФОКУС +", "FOCUS +")}
          </button>
        </div>
        <div className="flex h-5 shrink-0 items-center justify-center whitespace-nowrap text-xs font-bold" style={{ color: sharp[cam] ? GREEN : AMBER }}>
          {sharp[cam] ? tr("РЕЗКОСТЬ OK ✓", "SHARPNESS OK ✓") : tr("РАЗМЫТО", "BLURRED")}
        </div>
        <div className="mt-auto h-10 shrink-0">
          <button
            type="button"
            disabled={!all || !!jumperTaken}
            onClick={onTakeJumper}
            className="press h-10 w-full whitespace-nowrap border border-[#e3a812] bg-[#2a210a] text-xs font-bold text-[#e3a812] disabled:opacity-40"
          >
            {jumperTaken ? tr("КАМЕРЫ НАСТРОЕНЫ · ПЕРЕМЫЧКА ЗАБРАНА", "CAMERAS TUNED · JUMPER TAKEN") : all ? tr("ЗАБРАТЬ ПЕРЕМЫЧКУ ⊔", "TAKE JUMPER ⊔") : tr(`РЕЗКОСТЬ: ${sharpCount}/${CAMS.length}`, `SHARPNESS: ${sharpCount}/${CAMS.length}`)}
          </button>
        </div>
        </div>
        {solved && <SolvedStamp />}
      </div>
    </div>
  );
}
