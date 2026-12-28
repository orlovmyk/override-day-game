import { useEffect, useRef, useState } from "react";
import { playFeedback } from "../audio/sfx";
import { tr, useLang } from "../game/i18n";

const TELETYPE_LETTERS = [["A", "B", "C", "D"], ["E", "F"]] as const;
const LETTERS: string[] = [...TELETYPE_LETTERS[0], ...TELETYPE_LETTERS[1]];
const MAX_LEN = 16;
const SECRET_CODE = "CAFEBABE";
const JUMPER_CODE = "DEADBEEF";

type MsgId = "ready" | "secret" | "jumper" | "already" | "r0" | "r1" | "r2" | "r3";
type LogLine = { input: string } | { msg: MsgId };

const REPLY_IDS: MsgId[] = ["r0", "r1", "r2", "r3"];

function msgText(id: MsgId): string {
  switch (id) {
    case "ready":
      return tr("КАНАЛ ГОТОВ. ВВЕДИТЕ СООБЩЕНИЕ В ОТДЕЛ РАЗРАБОТКИ.", "CHANNEL READY. ENTER A MESSAGE FOR THE DEVELOPMENT DEPARTMENT.");
    case "secret":
      return tr("0xCAFEBABE :: СИГНАЛ ПРИНЯТ. ОТЛАДОЧНЫЙ КАНАЛ ОТКРЫТ.", "0xCAFEBABE :: SIGNAL ACCEPTED. DEBUG CHANNEL OPEN.");
    case "jumper":
      return tr("ОТДЕЛ РАЗРАБОТКИ: ПРИНЯТО. СЕРВИСНАЯ ПЕРЕМЫЧКА ВЫДАНА.", "DEVELOPMENT DEPARTMENT: ACKNOWLEDGED. SERVICE JUMPER ISSUED.");
    case "already":
      return tr("ОТДЕЛ РАЗРАБОТКИ: ПЕРЕМЫЧКА УЖЕ ВЫДАНА.", "DEVELOPMENT DEPARTMENT: JUMPER ALREADY ISSUED.");
    case "r0":
      return tr("ЗАПРОС ПРИНЯТ. ОТДЕЛ РАЗРАБОТКИ НЕ ОТВЕЧАЕТ.", "REQUEST RECEIVED. DEVELOPMENT DEPARTMENT IS NOT RESPONDING.");
    case "r1":
      return tr("СООБЩЕНИЕ ЗАРЕГИСТРИРОВАНО. СРОК РАССМОТРЕНИЯ: НЕ ОПРЕДЕЛЁН.", "MESSAGE LOGGED. REVIEW DEADLINE: UNDETERMINED.");
    case "r2":
      return tr("КАНАЛ ПЕРЕГРУЖЕН. ПРОДОЛЖАЙТЕ СМЕНУ.", "CHANNEL OVERLOADED. CONTINUE YOUR SHIFT.");
    case "r3":
      return tr("КОД НЕ РАСПОЗНАН. ОБРАТИТЕСЬ К РУКОВОДСТВУ.", "CODE NOT RECOGNIZED. CONTACT MANAGEMENT.");
  }
}

const KEY_CLS =
  "h-12 min-w-0 border border-b-[4px] border-[#3e444c] border-b-[#050807] bg-[#0d1210] font-mono text-lg font-bold text-[#7dffb0] active:border-b active:bg-[#1c2a22] active:pt-[3px]";
const KEY_AMBER_CLS = KEY_CLS.replace("text-[#7dffb0]", "text-[#e3a812]");
const SCREEN_CLS = "relative border-2 border-[#3e444c] bg-[#0f2a1a] font-mono font-bold tracking-wider text-[#7dffb0]";
const GLOW = { textShadow: "0 0 4px rgba(125,255,176,0.45)" } as const;
const SCANLINES = {
  backgroundImage:
    "repeating-linear-gradient(to bottom, rgba(0,0,0,0.22) 0, rgba(0,0,0,0.22) 1px, transparent 1px, transparent 3px)",
} as const;

export function TeletypeModal({ onClose, teletypeJumperTaken, onTakeTeletypeJumper }: { onClose: () => void; teletypeJumperTaken?: boolean; onTakeTeletypeJumper?: () => void }) {
  useLang();
  const [buffer, setBuffer] = useState("");
  const [jumperRevealed, setJumperRevealed] = useState(false);
  const [log, setLog] = useState<LogLine[]>([{ msg: "ready" }]);
  const replyIdx = useRef(0);
  const bufRef = useRef("");
  const logRef = useRef<HTMLDivElement>(null);
  bufRef.current = buffer;
  const takenRef = useRef(false);
  takenRef.current = !!teletypeJumperTaken;

  const type = (ch: string) => {
    if (bufRef.current.length >= MAX_LEN) return;
    playFeedback("keypad");
    setBuffer(bufRef.current + ch);
  };
  const back = () => {
    playFeedback("keypadBack");
    setBuffer(bufRef.current.slice(0, -1));
  };
  const submit = () => {
    const text = bufRef.current.trim();
    if (!text) return;
    if (text.toUpperCase() === SECRET_CODE) {
      // TODO: Act 3 clock transition hook — trigger when CAFEBABE is accepted
      playFeedback("keypad");
      setLog((l) => [...l, { input: text }, { msg: "secret" }]);
      setBuffer("");
      return;
    }
    if (text.toUpperCase() === JUMPER_CODE) {
      playFeedback("keypad");
      if (takenRef.current) {
        setLog((l) => [...l, { input: text }, { msg: "already" }]);
      } else {
        setJumperRevealed(true);
        setLog((l) => [...l, { input: text }, { msg: "jumper" }]);
      }
      setBuffer("");
      return;
    }
    const reply = REPLY_IDS[replyIdx.current % REPLY_IDS.length];
    replyIdx.current += 1;
    playFeedback("keypad");
    setLog((l) => [...l, { input: text }, { msg: reply }]);
    setBuffer("");
  };

  const handlers = useRef({ type, back, submit, onClose });
  handlers.current = { type, back, submit, onClose };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const h = handlers.current;
      if (e.key === "Escape") {
        e.preventDefault();
        h.onClose();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        h.back();
      } else if (e.key === "Enter") {
        e.preventDefault();
        h.submit();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && LETTERS.indexOf(e.key.toUpperCase()) !== -1) {
        e.preventDefault();
        h.type(e.key.toUpperCase());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div
        className="flex h-[420px] max-h-[calc(100vh-24px)] w-full max-w-[420px] flex-col gap-2 overflow-hidden rounded-lg border-2 border-[#30353b] bg-[#14171a] p-2 shadow-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={tr("Телетайп связи", "Communications teletype")}
      >
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[#30353b] pb-1">
          <span className="min-w-0 truncate whitespace-nowrap text-[11px] font-bold tracking-wider text-[#7dffb0]">
            {tr("ВНУТРЕННЯЯ СВЯЗЬ · В ОТДЕЛ РАЗРАБОТКИ", "INTERNAL COMMS · TO DEVELOPMENT DEPT.")}
          </span>
          <button
            type="button"
            aria-label={tr("Закрыть", "Close")}
            onClick={onClose}
            className="h-7 w-7 shrink-0 border border-[#7dffb0] bg-[#0d1210] text-base leading-none text-[#7dffb0]"
          >
            ×
          </button>
        </div>
        <div className={`${SCREEN_CLS} h-[150px] shrink-0 overflow-hidden`}>
          <div ref={logRef} className="h-full overflow-y-auto p-2 text-sm leading-snug" style={GLOW}>
            {log.map((line, i) => (
              <div key={i} className="break-words" style={"msg" in line && line.msg === "secret" ? { color: "#e3a812" } : undefined}>
                {"input" in line ? "> " + line.input : msgText(line.msg)}
              </div>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-0" style={SCANLINES} />
        </div>
        <div className={`${SCREEN_CLS} h-9 shrink-0 overflow-hidden whitespace-nowrap px-2 text-sm leading-[32px]`}>
          <span style={GLOW}>{"> " + buffer}</span>
          <span
            className="inline-block h-[14px] w-[8px] translate-y-[2px] bg-[#7dffb0]"
            style={{ animation: "tt-blink 1s steps(1) infinite" }}
          />
          <div className="pointer-events-none absolute inset-0" style={SCANLINES} />
        </div>
        <div className="h-9 shrink-0">
          <button
            type="button"
            disabled={!jumperRevealed || !!teletypeJumperTaken}
            onClick={() => onTakeTeletypeJumper?.()}
            className={`press h-9 w-full whitespace-nowrap border border-[#e3a812] bg-[#0d1210] text-xs font-bold text-[#e3a812] disabled:opacity-40 ${jumperRevealed ? "" : "invisible"}`}
          >
            {teletypeJumperTaken ? tr("ПЕРЕМЫЧКА ЗАБРАНА", "JUMPER TAKEN") : tr("ЗАБРАТЬ ПЕРЕМЫЧКУ ⊔", "TAKE JUMPER ⊔")}
          </button>
        </div>
        <div className="grid shrink-0 grid-cols-4 gap-1.5">
          {TELETYPE_LETTERS[0].map((ch) => (
            <button key={ch} type="button" className={KEY_CLS} onClick={() => type(ch)}>
              {ch}
            </button>
          ))}
          {TELETYPE_LETTERS[1].map((ch) => (
            <button key={ch} type="button" className={KEY_CLS} onClick={() => type(ch)}>
              {ch}
            </button>
          ))}
          <button type="button" aria-label={tr("Удалить", "Delete")} className={KEY_AMBER_CLS} onClick={back}>
            ⌫
          </button>
          <button type="button" aria-label={tr("Отправить", "Send")} className={KEY_AMBER_CLS} onClick={submit}>
            ↵
          </button>
        </div>
      </div>
    </div>
  );
}
