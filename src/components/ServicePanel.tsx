import { useEffect, useRef, useState } from "react";
import { playFeedback } from "../audio/sfx";
import { SolvedStamp } from "./SolvedStamp";
import { tr, useLang } from "../game/i18n";

const CODE_LEN = 3;
const OVERRIDE_CODE = "483";
const COVER_SLIDE_MS = 520;
const WRONG_RESET_MS = 700;
const PULSE_MS = 700;
const ERASES_TO_COLLAPSE = 10;
const SCREWS = ["left-2 top-2", "right-2 top-2", "bottom-2 left-2", "bottom-2 right-2"];
const KEYPAD_W = 220;
const KEYPAD_H = 178;
const KEYPAD_ROWS = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"]];

const FIRST_SLOT_GLOW = "border-[#fbbf24]/90 text-[#fcd34d] shadow-[0_0_8px_rgba(255,154,60,0.45)]";
const SPARK_TICK_MS = 70;
const SPARK_FLASH_MS = 150;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function digitClass(backlightOff: boolean, glow: boolean) {
  if (glow) return "press border border-[#ff9a3c]/70 bg-[#2a1a0c] text-sm font-bold text-[#6b7178] !opacity-100";
  if (backlightOff) return "press border border-[#1f2225] bg-[#131517] text-sm font-bold text-[#6b7178]";
  return "press border border-[#3e444c] bg-[#25292d] text-sm font-bold text-[#e8eae9] shadow-[0_2px_0_#0f1113]";
}

function DigitGlyph({ digit, lit }: { digit: string; lit: boolean }) {
  if (!lit) return <>{digit}</>;
  return (
    <span style={{ color: "#ff9a3c", textShadow: "0 0 8px rgba(255,145,40,0.9), 0 0 16px rgba(255,115,20,0.55)" }}>{digit}</span>
  );
}

function EraseCrossIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="block">
      <path d="M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Dashed amber wire over the keypad grid linking the code digits in order. */
function GlowWire({ on }: { on: boolean }) {
  if (!on) return null;
  const order = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
  const [p1, p2, p3] = ["4", "8", "3"].map((d) => {
    const idx = order.indexOf(d);
    const col = d === "0" ? 1 : idx % 3;
    const row = d === "0" ? 3 : Math.floor(idx / 3);
    return `${(((col * 2 + 1) * 100) / 6).toFixed(2)} ${(((row * 2 + 1) * 100) / 8).toFixed(2)}`;
  });
  const d = `M ${p1} L ${p2} L ${p3}`;
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-10 h-full w-full">
      <path d={d} fill="none" stroke="#ff9a3c" strokeWidth="3" opacity="0.35" strokeDasharray="4 3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke="#ffb347" strokeWidth="1.2" strokeDasharray="4 3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Random jagged arc across the 40x32 key area. */
function arcPath() {
  const pts = [`M${(Math.random() * 6).toFixed(1)} ${(8 + Math.random() * 8).toFixed(1)}`];
  const segs = 3 + Math.floor(Math.random() * 3);
  for (let i = 1; i <= segs; i++) {
    pts.push(`L${((i * 40) / segs + (Math.random() - 0.5) * 4).toFixed(1)} ${(Math.random() * 24).toFixed(1)}`);
  }
  return pts.join(" ");
}

const makeArcs = () => Array.from({ length: 2 + Math.floor(Math.random() * 3) }, arcPath);

function Cracks({ n }: { n: number }) {
  const crack = (d: string) => (
    <g key={d}>
      <path d={d} fill="none" stroke="#0b0c0e" strokeWidth="0.75" />
      <path d={d} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="0.75" transform="translate(0.8 0.8)" />
    </g>
  );
  return (
    <svg aria-hidden="true" viewBox="0 0 40 32" className="pointer-events-none absolute inset-0 h-full w-full">
      {n >= 6 && crack("M0 6 L6 9 L9 7 L13 12")}
      {n >= 7 && crack("M40 24 L34 22 L31 26 L26 24")}
      {n >= 8 && crack("M10 2 L16 12 L22 14 L27 24 L31 30")}
      {n >= 8 && <polygon points="40,0 33,0 40,7" fill="#0f1113" />}
      {n >= 9 && <polygon points="0,32 7,32 0,25" fill="#0f1113" />}
    </svg>
  );
}

/** Amber erase key that sinks with every press and, on the tenth, collapses into an exposed contact. */
function EraseKey({ clicks, sparkId, disabled, onPress }: { clicks: number; sparkId: number; disabled: boolean; onPress: () => void }) {
  const collapsed = clicks >= ERASES_TO_COLLAPSE;
  const [arcs, setArcs] = useState<string[]>([]);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (sparkId === 0) return;
    setArcs(makeArcs());
    setFlash(true);
    const tick = window.setInterval(() => setArcs(makeArcs()), SPARK_TICK_MS);
    const flashEnd = window.setTimeout(() => setFlash(false), SPARK_FLASH_MS);
    const end = window.setTimeout(() => {
      window.clearInterval(tick);
      setArcs([]);
    }, PULSE_MS);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(flashEnd);
      window.clearTimeout(end);
    };
  }, [sparkId]);

  if (collapsed) {
    return (
      <button
        type="button"
        aria-label={tr("Оголённый контакт", "Exposed contact")}
        disabled={disabled}
        onClick={onPress}
        className="relative flex h-10 select-none items-center justify-center gap-1 border border-[#ffb347]/40 bg-[#07080a] disabled:opacity-100"
        style={{ boxShadow: "inset 0 3px 8px #000, inset 0 0 0 1px #000" }}
      >
        <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true">
          <polyline points="7,1 12,4 2,7 12,10 2,13 7,17" fill="none" stroke="#ffb347" strokeOpacity="0.6" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        <span className="inline-block h-3 w-4 rounded-full bg-[#ffb347]" style={flash || arcs.length > 0 ? { boxShadow: "0 0 8px 3px #ffb347, 0 0 2px 1px #ffb347" } : undefined} />
        {arcs.length > 0 && (
          <svg aria-hidden="true" viewBox="0 0 40 32" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
            {arcs.map((d, i) => (
              <g key={i} fill="none">
                <path d={d} stroke="#ffb347" strokeWidth="2.2" opacity="0.5" />
                <path d={d} stroke="#ffb347" strokeWidth="0.8" />
              </g>
            ))}
          </svg>
        )}
      </button>
    );
  }
  const n = clicks;
  const d = Math.max(0, Math.min(n, 9) - 5);
  const k = d / 4;
  const shudder = n >= 6 ? n - 5 : 0;
  return (
    <button
      key={shudder}
      type="button"
      aria-label={tr("Стереть цифру", "Erase digit")}
      disabled={disabled}
      onClick={onPress}
      className={`press group relative h-10 overflow-hidden border border-[#ffb347]/80 text-sm font-bold hover:border-[#ffb347] disabled:opacity-100 ${shudder > 0 ? "erase-shudder" : ""}`}
      style={{
        backgroundColor: `rgb(${Math.round(lerp(0x25, 0x1c, k))}, ${Math.round(lerp(0x29, 0x1a, k))}, ${Math.round(lerp(0x2d, 0x1f, k))})`,
        transform: d === 0 ? "none" : `translateY(${(d * 0.8).toFixed(2)}px) rotate(${(d % 2 ? 1 : -1) * Math.min(d * 0.85, 3.5)}deg)`,
        boxShadow: `inset 0 ${d * 2}px ${d * 3}px rgba(0,0,0,${0.15 + d * 0.1}), 0 2px 0 #0f1113`,
      }}
    >
      <span aria-hidden="true" className="absolute inset-0 bg-[#ff9a3c]/15 group-active:bg-[#ff9a3c]/25" />
      <span className="relative inline-flex text-base font-bold text-[#ffb347]" style={{ opacity: 1 - 0.65 * k, textShadow: "0 0 3px rgba(255,154,60,0.9)" }}>
        <EraseCrossIcon />
      </span>
      <Cracks n={Math.min(n, 9)} />
    </button>
  );
}

/** Wall plate in the room; lights its wire once the bypass is accepted. */
export function ServicePlate({ solved, onOpen }: { solved: boolean; onOpen: () => void }) {
  const box = { left: "75.7%", top: "23.5%", width: "4.2%", height: "7.5%" };
  const art = (
    <svg viewBox="0 0 40 52" preserveAspectRatio="xMidYMid meet" className="pointer-events-none h-full w-full select-none" aria-hidden="true">
      <rect x="2" y="2" width="36" height="48" fill="#2a2f34" stroke="#4a525a" strokeWidth="2" />
      <rect x="5" y="5" width="30" height="42" fill="none" stroke="#14171a" strokeOpacity="0.6" strokeWidth="1" />
      {[[6, 6], [34, 6], [6, 46], [34, 46]].map(([cx, cy]) => (
        <g key={`${cx}-${cy}`}>
          <circle cx={cx} cy={cy} r="2.6" fill="#5b636b" stroke="#1a1d21" strokeWidth="0.8" />
          <line x1={cx - 1.6} y1={cy - 1.6} x2={cx + 1.6} y2={cy + 1.6} stroke="#1a1d21" strokeWidth="0.9" />
        </g>
      ))}
      <path d="M20 50 V34 Q20 30 24 30 H33" fill="none" stroke={solved ? "#ffb347" : "#7a4a1c"} strokeWidth="2" strokeLinecap="round" />
      <circle cx="33" cy="30" r="2.4" fill={solved ? "#34d399" : "#4a3018"} />
    </svg>
  );
  return (
    <button type="button" aria-label={tr("Стальная настенная панель", "Steel wall panel")} onClick={onOpen} className="office-hot absolute" style={box}>
      {art}
    </button>
  );
}

function Screw({ out, n, onClick }: { out: boolean; n: number; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={tr(`Винт ${n}`, `Screw ${n}`)}
      disabled={out}
      onClick={onClick}
      className="h-7 w-7 rounded-full border border-[#5b636b] bg-[#2b3036] shadow-[inset_0_1px_2px_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.6)] transition-[transform,opacity] duration-300 ease-out"
      style={{ transform: out ? "rotate(300deg) scale(0.4)" : "rotate(0deg)", opacity: out ? 0 : 1 }}
    >
      <span className="block h-[2px] w-full bg-[#10131a]/80" aria-hidden="true" />
    </button>
  );
}

interface Props {
  hasScrewdriver: boolean;
  jumperTaken: boolean;
  unscrewed?: boolean;
  onUnscrewed?: () => void;
  onTakeJumper: () => void;
  onScrewDenied?: () => void;
  onClose: () => void;
}

/** Service panel: unscrew four screws, slide the cover off, then find the override (erase key x10, code 483) to open the jumper compartment. */
export function ServicePanel({ hasScrewdriver, jumperTaken, unscrewed = false, onUnscrewed, onTakeJumper, onScrewDenied, onClose }: Props) {
  useLang();
  const [denied, setDenied] = useState(false);
  const [removed, setRemoved] = useState(() => [unscrewed, unscrewed, unscrewed, unscrewed]);
  const [coverOff, setCoverOff] = useState(unscrewed);
  const [entry, setEntry] = useState("");
  const [wrong, setWrong] = useState(false);
  const [eraseClicks, setEraseClicks] = useState(0);
  const [pulse, setPulse] = useState(false);
  const [sparkId, setSparkId] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const timers = useRef<number[]>([]);
  const pulseTimer = useRef<number | undefined>(undefined);
  const allOut = removed.every(Boolean);
  const locked = wrong || accepted;
  const backlightOff = eraseClicks >= ERASES_TO_COLLAPSE;

  useEffect(
    () => () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(pulseTimer.current);
    },
    [],
  );
  useEffect(() => {
    if (!allOut || coverOff) return;
    onUnscrewed?.();
    timers.current.push(
      window.setTimeout(() => {
        playFeedback("toggle");
        setCoverOff(true);
      }, COVER_SLIDE_MS),
    );
  }, [allOut, coverOff]);

  const firePulse = () => {
    setPulse(true);
    setSparkId((s) => s + 1);
    window.clearTimeout(pulseTimer.current);
    pulseTimer.current = window.setTimeout(() => setPulse(false), PULSE_MS);
  };

  const press = (d: string) => {
    if (locked || !coverOff) return;
    playFeedback("keypad");
    setEntry((e) => (e.length < CODE_LEN ? e + d : e));
  };
  const erase = () => {
    if (locked || !coverOff) return;
    if (eraseClicks >= ERASES_TO_COLLAPSE) {
      playFeedback("scratch");
      playFeedback("flicker");
      firePulse();
      return;
    }
    const n = eraseClicks + 1;
    setEraseClicks(n);
    if (n === ERASES_TO_COLLAPSE) {
      playFeedback("breakerTrip");
      playFeedback("scratch");
      playFeedback("flicker");
      firePulse();
      return;
    }
    playFeedback(n >= 7 ? "scratch" : "keypadBack");
    setEntry((e) => e.slice(0, -1));
  };
  const submit = () => {
    if (locked || !coverOff || entry.length !== CODE_LEN) return;
    if (entry === OVERRIDE_CODE) {
      playFeedback("unlock");
      setAccepted(true);
      return;
    }
    playFeedback("mistake");
    setWrong(true);
    timers.current.push(
      window.setTimeout(() => {
        setWrong(false);
        setEntry("");
      }, WRONG_RESET_MS),
    );
  };

  const handlers = useRef({ press, erase, submit, onClose, solved: jumperTaken });
  handlers.current = { press, erase, submit, onClose, solved: jumperTaken };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const h = handlers.current;
      if (e.key === "Escape") h.onClose();
      else if (h.solved) return;
      else if (/^[0-9]$/.test(e.key)) h.press(e.key);
      else if (e.key === "Backspace") h.erase();
      else if (e.key === "Enter") h.submit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const keyBase = "h-10 disabled:opacity-100";
  const keyOff = locked || !coverOff;
  const lit = (d: string) => pulse && OVERRIDE_CODE.includes(d);
  const jumperOpen = accepted || jumperTaken;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-2">
      <div className="relative flex w-full max-w-[400px] flex-col border border-[#6f8fae]/70 bg-[#181b1e] text-[#e9e6da] shadow-2xl">
        <div className="flex items-center gap-2 border-b border-line px-3 py-2">
          <h2 className="min-w-0 flex-1 truncate text-sm font-bold tracking-wider text-[#e8eae9]">{tr("СЕРВИСНАЯ ПАНЕЛЬ", "SERVICE PANEL")}</h2>
          <button type="button" aria-label={tr("Закрыть панель", "Close panel")} onClick={onClose} className="press h-7 w-7 border border-line text-xs text-[#b5bcc2]">
            ✕
          </button>
        </div>
        {jumperTaken && <SolvedStamp />}
        <div className="p-3 pb-4" inert={jumperTaken}>
        <div className={`flex flex-col items-center gap-3 ${jumperTaken ? "[&_button]:!opacity-50" : ""}`}>
        <div className="relative h-[330px] w-full overflow-hidden">
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-2 font-mono" aria-hidden={!jumperOpen}>
            <span className="whitespace-nowrap text-[11px] font-bold tracking-wider text-[#ffb347]">{tr("ОТСЕК ПЕРЕМЫЧЕК", "JUMPER COMPARTMENT")}</span>
            <div className={`flex h-16 w-[220px] items-center justify-center border border-[#3e444c] bg-[#0c0e10] text-3xl ${jumperTaken ? "text-[#6b7178]" : "text-[#ffb347]"}`} aria-hidden="true">⊔</div>
            <button
              type="button"
              disabled={!jumperOpen || jumperTaken}
              tabIndex={jumperOpen ? 0 : -1}
              onClick={onTakeJumper}
              className="press h-10 w-[220px] whitespace-nowrap border border-[#f59e0b]/70 bg-[#3a2a14] text-xs font-bold tracking-wider text-[#fcd34d] shadow-[0_2px_0_#0f1113] disabled:opacity-50"
            >
              {jumperTaken ? tr("ПЕРЕМЫЧКА ЗАБРАНА", "JUMPER TAKEN") : tr("ЗАБРАТЬ ПЕРЕМЫЧКУ ⊔", "TAKE JUMPER ⊔")}
            </button>
          </div>
          <div
            aria-hidden={!coverOff || jumperOpen}
            className="absolute inset-0 flex flex-col items-center gap-2 bg-[#181b1e] p-2 font-mono transition-[transform,opacity] ease-in motion-reduce:transition-none"
            style={{ transitionDuration: `${COVER_SLIDE_MS}ms`, transform: jumperOpen ? "translateY(40px)" : "none", opacity: jumperOpen ? 0 : 1, pointerEvents: jumperOpen ? "none" : "auto" }}
          >
            <svg aria-hidden="true" viewBox="0 0 120 26" className="h-6 w-full max-w-[200px] shrink-0">
              {accepted && <path d="M0 6 H44 Q60 6 60 20 V26" fill="none" stroke="#ff9a3c" strokeWidth="6" strokeLinecap="round" opacity="0.25" />}
              <path d="M0 6 H44 Q60 6 60 20 V26" fill="none" stroke={accepted ? "#ffb347" : "#7a4a1c"} strokeWidth="2.5" strokeLinecap="round" opacity={accepted ? 1 : 0.75} />
              <circle cx="4" cy="6" r="2.5" fill={accepted ? "#ffb347" : "#4a3018"} />
            </svg>
            <div role="group" aria-label={tr("Код обхода", "Bypass code")} className={`flex gap-1.5 border bg-[#0c0e10] p-2 ${wrong ? "border-red-500/80" : accepted ? "border-[#ffb347]/70" : "border-[#3e444c]"}`}>
              {Array.from({ length: CODE_LEN }, (_, i) => (
                <span
                  key={i}
                  className={`flex h-11 w-9 items-center justify-center border bg-[#08090a] font-mono text-xl font-bold tabular-nums ${
                    wrong ? "border-red-500/80 text-red-400" : accepted ? "border-[#ffb347]/50 text-[#ffb347]" : i === 0 ? FIRST_SLOT_GLOW : "border-[#3e444c] text-[#e8eae9]"
                  }`}
                >
                  {entry[i] ?? ""}
                </span>
              ))}
            </div>
            <div className="relative" style={{ width: KEYPAD_W, height: KEYPAD_H }}>
              <div className="relative grid h-full w-full grid-cols-3 gap-1.5">
                {KEYPAD_ROWS.flat().map((k) => (
                  <button key={k} type="button" disabled={keyOff} tabIndex={coverOff ? 0 : -1} onClick={() => press(k)} className={`${keyBase} ${digitClass(backlightOff, lit(k))}`}>
                    <DigitGlyph digit={k} lit={lit(k)} />
                  </button>
                ))}
                <EraseKey clicks={eraseClicks} sparkId={sparkId} disabled={keyOff} onPress={erase} />
                <button type="button" disabled={keyOff} tabIndex={coverOff ? 0 : -1} onClick={() => press("0")} className={`${keyBase} ${digitClass(backlightOff, lit("0"))}`}>
                  <DigitGlyph digit="0" lit={lit("0")} />
                </button>
                <button
                  type="button"
                  aria-label={tr("Подтвердить обход", "Confirm bypass")}
                  disabled={keyOff || entry.length !== CODE_LEN}
                  tabIndex={coverOff ? 0 : -1}
                  onClick={submit}
                  className="press h-10 border border-[#f59e0b]/70 bg-[#3a2a14] text-sm font-bold text-[#fcd34d] shadow-[0_2px_0_#0f1113] disabled:opacity-100"
                >
                  ↵
                </button>
                <GlowWire on={pulse} />
              </div>
            </div>
          </div>
          {!coverOff && (
            <div
              role="group"
              aria-label={tr("Сервисная пластина", "Service plate")}
              className="absolute inset-0 border border-[#4a525a] bg-[#2a2f34] shadow-[inset_0_0_18px_rgba(0,0,0,0.55)] transition-[transform,opacity] ease-in motion-reduce:transition-none"
              style={{ transitionDuration: `${COVER_SLIDE_MS}ms`, transform: allOut ? "translateY(24px)" : "none", opacity: allOut ? 0 : 1, pointerEvents: allOut ? "none" : "auto" }}
            >
              {SCREWS.map((cls, i) => (
                <span key={cls} className={`absolute ${cls}`}>
                  <Screw out={removed[i]} n={i + 1} onClick={() => {
                    if (!hasScrewdriver) {
                      setDenied(true);
                      onScrewDenied?.();
                      return;
                    }
                    playFeedback("scratch");
                    setRemoved((r) => r.map((v, j) => (j === i ? true : v)));
                  }} />
                </span>
              ))}
            </div>
          )}
        </div>
        <p className={`mt-3 h-[30px] w-full truncate whitespace-nowrap border px-2 py-1.5 text-center text-[11px] font-bold tracking-wider ${wrong ? "border-red-500/70 bg-red-500/10 text-red-400" : "border-[#ffb347]/70 bg-[#ffb347]/10 text-[#ffb347]"} ${wrong || (denied && !accepted) ? "" : "invisible"}`}>{wrong ? tr("НЕВЕРНЫЙ КОД", "WRONG CODE") : denied && !accepted ? tr("НУЖНА ОТВЁРТКА", "SCREWDRIVER NEEDED") : "\u00A0"}</p>
        </div>
        </div>
      </div>
    </div>
  );
}
