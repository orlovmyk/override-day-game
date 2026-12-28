import { useEffect, useRef, useState } from "react";
import { playFeedback, playSfx } from "../audio/sfx";
import { SOLVED_BODY, SolvedStamp } from "./SolvedStamp";
import { tr, useLang } from "../game/i18n";

const CODE_LEN = 4;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
type Reply = "" | "ok" | "bad" | "given";
const replyText = (r: Reply) =>
  r === "ok" ? tr("УРОВЕНЬ ДОПУСКА 2", "CLEARANCE LEVEL 2") : r === "bad" ? tr("УРОВЕНЬ ДОПУСКА 0. ПОКА.", "CLEARANCE LEVEL 0. FOR NOW.") : r === "given" ? tr("ПЕРЕМЫЧКА ВЫДАНА", "JUMPER ISSUED") : "";

interface Props {
  code: string;
  jumperTaken: boolean;
  onTakeJumper: () => void;
  onClose: () => void;
}

const KEY_CLS =
  "h-11 min-w-0 border-2 border-[#1b1e21] bg-[#e9e6da] font-mono text-lg font-bold text-[#1b1e21] disabled:opacity-50";

/** Wall intercom: enter the number from the dictaphone to get clearance 2, then request a jumper. */
export function IntercomModal({ code, jumperTaken, onTakeJumper, onClose }: Props) {
  useLang();
  const [entry, setEntry] = useState("");
  const [reply, setReply] = useState<Reply>("");
  const [clearance, setClearance] = useState(0);
  const [wrong, setWrong] = useState(false);
  const wrongTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(wrongTimer.current), []);

  const press = (d: string) => {
    if (wrong) return;
    playFeedback("keypad");
    setEntry((e) => (e.length < CODE_LEN ? e + d : e));
  };
  const erase = () => {
    if (wrong) return;
    playFeedback("keypadBack");
    setEntry((e) => e.slice(0, -1));
  };
  const submit = () => {
    if (wrong || entry.length !== CODE_LEN) return;
    if (entry === code) {
      playSfx("intercomVoice");
      playFeedback("unlock");
      setClearance(2);
      setReply("ok");
      return;
    }
    playFeedback("mistake");
    setReply("bad");
    setClearance(0);
    setWrong(true);
    window.clearTimeout(wrongTimer.current);
    wrongTimer.current = window.setTimeout(() => {
      setWrong(false);
      setEntry("");
    }, 700);
  };
  const order = () => {
    if (clearance < 2 || jumperTaken) return;
    playFeedback("unlock");
    onTakeJumper();
    setReply("given");
  };

  const handlers = useRef({ press, erase, submit, onClose });
  handlers.current = { press, erase, submit, onClose };
  const jumperTakenRef = useRef(jumperTaken);
  jumperTakenRef.current = jumperTaken;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const h = handlers.current;
      if (e.key === "Escape") h.onClose();
      else if (jumperTakenRef.current) return;
      else if (/^[0-9]$/.test(e.key)) h.press(e.key);
      else if (e.key === "Backspace") h.erase();
      else if (e.key === "Enter") h.submit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const canOrder = clearance >= 2 && !jumperTaken;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-3" onClick={onClose}>
      <div role="dialog" aria-label={tr("Интерком", "Intercom")} onClick={(e) => e.stopPropagation()} className="relative w-full max-w-[320px] border-2 border-[#30353b] bg-[#14171a] p-3 font-mono text-[#e9e6da]">
        <div className="mb-3 flex items-center justify-between text-xs font-bold">
          <span className="whitespace-nowrap text-[#e3a812]">{tr("ИНТЕРКОМ", "INTERCOM")}</span>
          <button type="button" aria-label={tr("Закрыть интерком", "Close intercom")} onClick={onClose} className="h-7 border-2 border-[#30353b] px-2">
            ✕
          </button>
        </div>
        <div inert={jumperTaken} className={jumperTaken ? SOLVED_BODY : "contents"}>
        <div className="mb-3 flex h-10 items-center justify-center border-2 border-[#3e444c] bg-[#0d1210] px-1 text-center text-[11px] font-bold text-[#7dffb0]" style={{ textShadow: "0 0 4px rgba(125,255,176,0.45)" }}>
          <span className="whitespace-nowrap">{tr("НАЗОВИТЕ ВАШ НОМЕР И ЗАПРОС", "STATE YOUR NUMBER AND REQUEST")}</span>
        </div>
        <div className="flex flex-col items-center gap-3">
          <div role="group" aria-label={tr("Номер", "Number")} className={`flex gap-1.5 border bg-[#0c0e10] p-2 ${wrong ? "border-red-500/80" : clearance >= 2 ? "border-[#7dffb0]/70" : "border-[#3e444c]"}`}>
            {Array.from({ length: CODE_LEN }, (_, i) => (
              <span key={i} className={`flex h-11 w-9 items-center justify-center border bg-[#08090a] text-xl font-bold tabular-nums ${wrong ? "border-red-500/80 text-red-400" : "border-[#3e444c] text-[#7dffb0]"}`}>
                {entry[i] ?? ""}
              </span>
            ))}
          </div>
          <div className="grid w-full max-w-[220px] grid-cols-3 gap-1.5">
            {KEYS.map((k) => (
              <button key={k} type="button" onClick={() => press(k)} className={KEY_CLS}>
                {k}
              </button>
            ))}
            <button type="button" aria-label={tr("Стереть цифру", "Erase digit")} onClick={erase} className={`${KEY_CLS} bg-[#d9d5c6]`}>
              ⌫
            </button>
            <button type="button" onClick={() => press("0")} className={KEY_CLS}>
              0
            </button>
            <button
              type="button"
              aria-label={tr("Отправить номер", "Submit number")}
              disabled={wrong || entry.length !== CODE_LEN}
              onClick={submit}
              className="h-11 border-2 border-[#f59e0b]/70 bg-[#3a2a14] text-sm font-bold text-[#fcd34d] disabled:opacity-40"
            >
              ↵
            </button>
          </div>
          <p className={`flex h-[34px] w-full items-center justify-center overflow-hidden whitespace-nowrap border px-1 text-center text-[11px] font-bold ${wrong ? "border-red-500/70 text-red-400" : "border-[#3e444c] text-[#7dffb0]"} bg-[#0f2a1a]`}>
            {replyText(reply) || "\u00A0"}
          </p>
          {clearance >= 2 ? (
            <button
              type="button"
              disabled={!canOrder}
              onClick={order}
              className="h-10 w-full max-w-[220px] whitespace-nowrap border-2 border-[#ff7a18]/70 bg-[#3a2a14] text-xs font-bold text-[#fcd34d] disabled:opacity-40"
            >
              {jumperTaken ? tr("ПЕРЕМЫЧКА УЖЕ ВЫДАНА", "JUMPER ALREADY ISSUED") : tr("ЗАКАЗАТЬ ПЕРЕМЫЧКУ", "ORDER JUMPER")}
            </button>
          ) : (
            <div aria-hidden="true" className="h-10 w-full max-w-[220px]" />
          )}
        </div>
        </div>
        {jumperTaken && <SolvedStamp />}
      </div>
    </div>
  );
}
