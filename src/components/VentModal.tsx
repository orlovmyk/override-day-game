import { useEffect, useState } from "react";
import { playFeedback } from "../audio/sfx";
import { SOLVED_BODY, SolvedStamp } from "./SolvedStamp";
import { tr, useLang } from "../game/i18n";

type Move = "left" | "straight" | "right";
type View = "junction" | "deadend" | "pocket";

interface Props {
  jumperTaken: boolean;
  onTakeJumper: () => void;
  onClose: () => void;
}

const SOLUTION: Move[] = ["straight", "left", "straight", "right", "right"];
const landmarks = () => [
  tr("РЕШЁТКА КАБИНЕТА", "OFFICE GRATE"),
  tr("ПЕРВЫЙ СТЫК", "FIRST JUNCTION"),
  tr("СИЛОВОЙ КОРОБ", "POWER CONDUIT"),
  tr("ЗАГЛУШЕННЫЙ ОТВОД", "SEALED DUCT"),
  tr("ДЕМПФЕР", "DAMPER"),
  tr("РЕВИЗИОННЫЙ КАРМАН", "SERVICE POCKET"),
];
const deadendLabels = () => [
  tr("ТУПИК // ГЛУХАЯ ПЕРЕГОРОДКА", "DEAD END // SOLID PARTITION"),
  tr("ТУПИК // ЗАВАРЕНО РЕШЁТКОЙ", "DEAD END // WELDED GRATE"),
  tr("ТУПИК // ЗАГЛУШКА", "DEAD END // BLANKING PLUG"),
  tr("ТУПИК // ВЕНТИЛЯТОР ЗАКЛИНИЛ", "DEAD END // FAN JAMMED"),
];
const ARROWS: Record<Move, string> = { left: "←", straight: "↑", right: "→" };

function hashPath(path: Move[]): number {
  let h = 0;
  for (const c of path.slice(0, 3).join("-")) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h;
}

function isPrefix(path: Move[]): boolean {
  return path.length < SOLUTION.length && path.every((m, i) => m === SOLUTION[i]);
}

function viewOf(path: Move[]): View {
  if (path.length === SOLUTION.length && path.every((m, i) => m === SOLUTION[i])) return "pocket";
  if (isPrefix(path)) return "junction";
  return path.length >= 5 + (hashPath(path) % 3) ? "deadend" : "junction";
}

const MOVE_BTN =
  "press h-10 min-w-0 border border-[#6f8fae]/70 bg-[#1c2630] text-[11px] font-bold text-[#c8d6e5] disabled:opacity-40";

/** Wall vent: blind maze following the route from the desk-folders report. */
export function VentModal({ jumperTaken, onTakeJumper, onClose }: Props) {
  useLang();
  const [path, setPath] = useState<Move[]>([]);
  const view = viewOf(path);
  const hash = hashPath(path);
  const onPath = path.length <= SOLUTION.length && path.every((m, i) => m === SOLUTION[i]);

  const move = (m: Move) => {
    if (view !== "junction") return;
    const next = [...path, m];
    setPath(next);
    playFeedback(viewOf(next) === "deadend" ? "mistake" : "step");
  };
  const back = () => {
    if (path.length === 0) return;
    setPath(path.slice(0, -1));
    playFeedback("keypadBack");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (jumperTaken) return;
      if (e.key === "ArrowLeft") move("left");
      else if (e.key === "ArrowUp") move("straight");
      else if (e.key === "ArrowRight") move("right");
      else if (e.key === "ArrowDown" || e.key === "Backspace") back();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2" onClick={onClose}>
      <div
        className="relative w-full max-w-[360px] border-2 border-[#30353b] bg-[#141618] p-2 font-mono"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex h-8 items-center justify-between border border-[#30353b] bg-[#1b1e21] px-2 text-[11px] font-bold tracking-wider text-[#c8cdd2]">
          <span className="whitespace-nowrap">{tr("ВЕНТШАХТА", "VENT SHAFT")}</span>
          <button type="button" aria-label={tr("Закрыть", "Close")} onClick={onClose} className="press h-6 w-6 text-sm">
            ✕
          </button>
        </div>
        <div inert={jumperTaken} className={jumperTaken ? SOLVED_BODY : "contents"}>
        <div className="mb-1 flex h-4 items-center justify-between text-[10px] tabular-nums text-[#8fa3b8]">
          <span className="whitespace-nowrap">{tr("ВЕНТШАХТА // СЕКЦИЯ", "VENT SHAFT // SECTION")} {String(path.length).padStart(2, "0")}</span>
          <span className="overflow-hidden whitespace-nowrap">{path.map((m) => ARROWS[m]).join(" ")}</span>
        </div>
        <div className="relative aspect-[8/5] w-full overflow-hidden border border-[#6f8fae]/70 bg-[#0b0c0d]">
          <svg viewBox="0 0 320 200" className="absolute inset-0 h-full w-full" aria-hidden>
            <polygon points="0,0 320,0 230,60 90,60" fill="#1a1e22" />
            <polygon points="0,200 320,200 230,140 90,140" fill="#16191c" />
            <polygon points="0,0 90,60 90,140 0,200" fill="#1e2328" />
            <polygon points="320,0 230,60 230,140 320,200" fill="#1e2328" />
            <rect x="90" y="60" width="140" height="80" fill="#0b0c0d" />
            <g stroke="#3a424a" strokeWidth="1">
              <line x1="0" y1="0" x2="90" y2="60" />
              <line x1="320" y1="0" x2="230" y2="60" />
              <line x1="0" y1="200" x2="90" y2="140" />
              <line x1="320" y1="200" x2="230" y2="140" />
            </g>
            {view === "junction" && (
              <g>
                <rect x="6" y="70" width="64" height="60" fill="#050607" stroke="#6f8fae" strokeWidth="3" />
                <rect x="256" y="70" width="58" height="60" fill="#050607" stroke="#6f8fae" strokeWidth="3" />
                <rect x="112" y="72" width="96" height="56" fill="#050607" stroke="#6f8fae" strokeWidth="3" />
                <g stroke="#2b333b" strokeWidth="1">
                  <line x1="120" y1="100" x2="200" y2="100" />
                  <line x1="14" y1="100" x2="62" y2="100" />
                  <line x1="264" y1="100" x2="306" y2="100" />
                </g>
              </g>
            )}
            {view === "deadend" && (
              <g>
                <rect x="90" y="60" width="140" height="80" fill="#2a2f34" stroke="#6f8fae" strokeWidth="3" />
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <line key={i} x1="90" y1={72 + i * 12} x2="230" y2={72 + i * 12} stroke="#14171a" strokeWidth="3" />
                ))}
                <rect x="112" y="87" width="96" height="26" fill="#14171a" stroke="#c0392b" strokeWidth="2" />
                <text x="160" y="105" textAnchor="middle" fontSize="16" fontWeight="bold" fill="#c0392b" letterSpacing="3">
                  {tr("ТУПИК", "DEAD END")}
                </text>
              </g>
            )}
            {view === "pocket" && (
              <g>
                <rect x="70" y="40" width="180" height="120" fill="#2a1f0d" stroke="#f59e0b" strokeWidth="3" />
                <text x="160" y="68" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#fcd34d" letterSpacing="1">
                  {tr("РЕВИЗИОННЫЙ КАРМАН", "SERVICE POCKET")}
                </text>
                <text x="160" y="130" textAnchor="middle" fontSize="52" fontWeight="bold" fill={jumperTaken ? "#5b4a28" : "#ffb347"}>
                  ⊔
                </text>
              </g>
            )}
          </svg>
          {view === "deadend" && (
            <div className="absolute inset-x-0 bottom-1 whitespace-nowrap text-center text-[10px] font-bold text-[#c0392b]">
              {deadendLabels()[hash % 4]}
            </div>
          )}
        </div>
        <div className="mt-2 grid h-10 grid-cols-1">
          <button
            type="button"
            disabled={view !== "pocket" || jumperTaken}
            onClick={onTakeJumper}
            className={`press h-10 whitespace-nowrap border border-[#f59e0b]/70 bg-[#3a2a14] text-xs font-bold text-[#fcd34d] disabled:opacity-40 ${view === "pocket" ? "" : "invisible"}`}
          >
            {jumperTaken ? tr("ПЕРЕМЫЧКА ЗАБРАНА", "JUMPER TAKEN") : tr("ЗАБРАТЬ ПЕРЕМЫЧКУ ⊔", "TAKE JUMPER ⊔")}
          </button>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1">
          <button type="button" className={MOVE_BTN} disabled={view !== "junction"} onClick={() => move("left")}>
            {tr("← НАЛЕВО", "← LEFT")}
          </button>
          <button type="button" className={MOVE_BTN} disabled={view !== "junction"} onClick={() => move("straight")}>
            {tr("↑ ПРЯМО", "↑ STRAIGHT")}
          </button>
          <button type="button" className={MOVE_BTN} disabled={view !== "junction"} onClick={() => move("right")}>
            {tr("→ НАПРАВО", "→ RIGHT")}
          </button>
        </div>
        <button type="button" className={`${MOVE_BTN} mt-1 w-full`} disabled={path.length === 0} onClick={back}>
          {tr("↓ НАЗАД", "↓ BACK")}
        </button>
        <div
          className={`mt-1 h-5 truncate whitespace-nowrap text-center font-mono text-[10px] uppercase leading-5 ${onPath ? "text-[#c8d6e5]" : "text-[#8fa3b8]/60"}`}
        >
          {onPath ? landmarks()[path.length] : tr("НЕМАРКИРОВАННАЯ СЕКЦИЯ", "UNMARKED SECTION")}
        </div>
        </div>
        {jumperTaken && <SolvedStamp />}
      </div>
    </div>
  );
}
