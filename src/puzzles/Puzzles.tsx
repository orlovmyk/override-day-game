import { useEffect, useRef, useState } from "react";
import { SevenSeg } from "../components/SevenSeg";
import { fmtClock } from "../game/clock";
import { tr } from "../game/i18n";
import { glyphLabel, quarterTurns, type Mods } from "../game/mods";
import type { PerkId } from "../game/types";
import { Actions, ActionBtn, Banner, Display, Keypad, OPEN_DELAY, RuleRow, TURN_MS, TurnBox, type KeyState } from "./PuzzleKit";
import { useSquareSide } from "./NewPuzzles";
import { browserText, browserTruth, hourFollowUp } from "../game/browserInfo";
import { clockAnswer, metaAnswer, swapDigit, type Spec, type YesNoLive, type YesNoMetaKey } from "./generate";

export interface PuzzleProps<S extends Spec> {
  spec: S;
  digits: number[];
  perks: PerkId[];
  mods: Mods;
  onSolve: () => void;
  onMistake: (reason?: string) => void;
}

const TOLERANCE_SEC = 3;
const CODE_LEN = 4;

const clockDigits = (sec: number, perks: PerkId[]) => fmtClock(Math.max(0, sec), perks, "pc").text.replace(/:/g, "");

/** 1. Security terminal: type the first 4 digits (MM:SS) of the PC clock (±3 s, scaled by overclock). ZZ (00–59 sub-seconds) is locked and live. */
export function TimerCode({ spec, perks, t, mods, onSolve, onMistake, overclock = 1, jumperLevel = 0 }: PuzzleProps<Extract<Spec, { kind: "timer-code" }>> & { t: number; overclock?: number; jumperLevel?: number }) {
  const [typed, setTyped] = useState<number[]>([]);
  const simple = jumperLevel === 1;
  const codeLen = simple ? 2 : CODE_LEN;
  const { ref: sideRef, side: SIDE } = useSquareSide(0);
  const [verdict, setVerdict] = useState<"ok" | "bad" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const now = clockDigits(t, perks);
  const locked = verdict !== null;
  const press = (d: number) => {
    if (locked || typed.length >= codeLen) return;
    setTyped([...typed, d]);
  };
  const submit = () => {
    if (locked || typed.length !== codeLen) return;
    const entry = typed.join("");
    const base = Math.floor(t);
    let ok = false;
    const tol = (spec.toleranceSec ?? TOLERANCE_SEC) * Math.max(1, overclock);
    for (let d = -tol; d <= tol; d++) {
      if (
        clockDigits(base + d, perks)
          .slice(0, codeLen)
          .split("")
          .map((c) => swapDigit(Number(c), spec.rule))
          .join("") === entry
      )
        ok = true;
    }
    if (ok) {
      setVerdict("ok");
      onSolve();
      return;
    }
    setVerdict("bad");
    onMistake(tr("НЕВЕРНЫЙ КОД", "WRONG CODE"));
    timer.current = window.setTimeout(() => {
      setVerdict(null);
      setTyped([]);
    }, 600);
  };
  const tone = verdict === "ok" ? "#52b788" : verdict === "bad" ? "#e05a47" : "#e9e6da";
  const segH = Math.max(14, Math.min(26, Math.floor(SIDE * 0.11)));
  const segW = Math.round(segH * 1.1) + 4;
  const Seg = ({ ch, dim, locked: lockedSeg }: { ch: string; dim?: boolean; locked?: boolean }) => (
    <span
      className={`flex shrink-0 items-center justify-center border-2 bg-[#14171a] ${lockedSeg ? "border-dashed" : ""}`}
      style={{ width: segW, height: segH + 10, borderColor: dim || lockedSeg ? "#3a424a" : tone }}
    >
      <SevenSeg text={ch} height={segH} on={dim || lockedSeg ? "#868e96" : tone} off="#262b31" gap={0} />
    </span>
  );
  const colon = <span className="font-mono text-base font-bold text-[#5d656e]">:</span>;
  const cell = (i: number) => <Seg ch={typed[i] !== undefined ? String(typed[i]) : " "} />;
  const keyCls = "press flex min-h-0 items-center justify-center border border-[#15181C] bg-[#8b9299] font-mono text-lg font-bold tabular-nums text-[#14171a] disabled:cursor-default";
  const footCls = "press flex min-h-0 items-center justify-center border border-[#15181C] font-mono text-xl font-bold";
  const okStyle = verdict === "ok" ? { background: "#2F7D5B", color: "#e8eae9" } : verdict === "bad" ? { background: "#b3261e", color: "#ffffff" } : undefined;
  return (
    <>
      <Banner>{tr("ВВЕДИТЕ ВРЕМЯ", "ENTER TIME")}</Banner>
      <RuleRow rule={spec.rule} />
      <TurnBox rotate={mods.rotate} square>
        <div ref={sideRef} className="flex min-h-0 flex-1 items-center justify-center">
          <div className="box-border flex shrink-0 flex-col gap-1.5 border-2 border-[#15181C] bg-[#14171a] p-1.5" style={{ width: SIDE, height: SIDE }}>
            <div className="flex shrink-0 items-center justify-center gap-1 whitespace-nowrap border-2 border-[#47505a] bg-[#14171a] py-1 tabular-nums">
              {cell(0)}
              {cell(1)}
              {colon}
              {simple ? (
                <>
                  <Seg ch={now[2]} locked />
                  <Seg ch={now[3]} locked />
                </>
              ) : (
                <>
                  {cell(2)}
                  {cell(3)}
                </>
              )}
              {colon}
              <Seg ch={now[4]} dim />
              <Seg ch={now[5]} dim />
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-4 gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button key={d} type="button" disabled={locked} onClick={() => press(d)} className={keyCls}>
                  {glyphLabel(d, mods.glyph)}
                </button>
              ))}
              <button type="button" disabled={locked} aria-label={tr("Стереть", "Erase")} onClick={() => setTyped((x) => x.slice(0, -1))} className={`${footCls} bg-[#5d656e] text-[#e9e6da]`}>
                ⌫
              </button>
              <button type="button" disabled={locked} onClick={() => press(0)} className={keyCls}>
                {glyphLabel(0, mods.glyph)}
              </button>
              <button
                type="button"
                disabled={locked || typed.length !== codeLen}
                aria-label={tr("Ввод", "Enter")}
                onClick={submit}
                style={okStyle}
                className={`${footCls} bg-[#c8ced4] text-[#14171a] ${okStyle ? "" : "disabled:opacity-40"}`}
              >
                ↵
              </button>
            </div>
          </div>
        </div>
      </TurnBox>
    </>
  );
}

/** 2. Memory tiles: watch the lit sequence, repeat it in order. */
export function MemoryTiles({ spec, digits, mods, onSolve, onMistake }: PuzzleProps<Extract<Spec, { kind: "memory-tiles" }>>) {
  const [phase, setPhase] = useState<"show" | "input">("show");
  const [lit, setLit] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [round, setRound] = useState(0);
  const [good, setGood] = useState<number[]>([]);
  const [bad, setBad] = useState<number | null>(null);
  const badTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(badTimer.current), []);
  useEffect(() => {
    setPhase("show");
    setStep(0);
    setGood([]);
    const timers: ReturnType<typeof setTimeout>[] = [];
    spec.seq.forEach((d, i) => {
      timers.push(setTimeout(() => setLit(d), 500 + i * 700));
      timers.push(setTimeout(() => setLit(null), 500 + i * 700 + 450));
    });
    timers.push(setTimeout(() => setPhase("input"), 500 + spec.seq.length * 700));
    return () => timers.forEach(clearTimeout);
  }, [spec, round]);
  const press = (d: number) => {
    if (phase !== "input" || bad !== null) return;
    if (d !== swapDigit(spec.seq[step], spec.rule)) {
      onMistake(tr("НЕВЕРНАЯ ПЛИТКА", "WRONG TILE"));
      setBad(d);
      badTimer.current = setTimeout(() => {
        setBad(null);
        setRound((r) => r + 1);
      }, 600);
      return;
    }
    setGood((g) => [...g, d]);
    setStep(step + 1);
    if (step + 1 === spec.seq.length) onSolve();
  };
  const tileState: Partial<Record<number, KeyState>> = {};
  if (phase === "show") {
    if (lit !== null) tileState[lit] = "lit";
  } else {
    good.forEach((d) => (tileState[d] = "ok"));
    if (bad !== null) tileState[bad] = "bad";
  }
  return (
    <>
      <Banner>{phase === "show" ? tr("ЗАПОМНИ ПОРЯДОК", "MEMORIZE ORDER") : tr("ПОВТОРИ ПОРЯДОК", "REPEAT ORDER")}</Banner>
      <RuleRow rule={spec.rule} />
      <Display>
        {spec.seq.map((_, i) => (
          <span key={i}>{i < step ? "●" : "○"}</span>
        ))}
      </Display>
      <Keypad mods={mods} digits={digits} disabled={phase !== "input"} state={tileState} onPress={press} />
      <Actions>
        <ActionBtn onClick={() => setRound((r) => r + 1)} disabled={phase === "show" || bad !== null}>
          {tr("ПОКАЗАТЬ СНОВА", "SHOW AGAIN")}
        </ActionBtn>
      </Actions>
    </>
  );
}

/** 3. Order: tap the shown digits strictly ascending or descending. */
export function OrderSeq({ spec, mods, onSolve, onMistake }: PuzzleProps<Extract<Spec, { kind: "order-seq" }>>) {
  const [taps, setTaps] = useState<number[]>([]);
  const [bad, setBad] = useState<number | null>(null);
  const badTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(badTimer.current), []);
  const long = spec.row.length >= 6;
  const sorted = [...spec.row].sort((a, b) => (spec.dir === "asc" ? 1 : -1) * (swapDigit(a, spec.rule) - swapDigit(b, spec.rule)));
  const press = (d: number) => {
    if (bad !== null) return;
    if (d !== sorted[taps.length]) {
      onMistake(tr("НЕ ТОТ ПОРЯДОК", "WRONG ORDER"));
      setTaps([]);
      setBad(d);
      badTimer.current = setTimeout(() => setBad(null), 600);
      return;
    }
    const next = [...taps, d];
    setTaps(next);
    if (next.length === sorted.length) onSolve();
  };
  return (
    <>
      <Banner>{spec.dir === "asc" ? tr("ПО ВОЗРАСТАНИЮ ↑", "ASCENDING ↑") : tr("ПО УБЫВАНИЮ ↓", "DESCENDING ↓")}</Banner>
      <RuleRow rule={spec.rule} />
      <Display>
        <span className={`flex items-center ${long ? "gap-1" : "gap-2"} sm:gap-2`}>
          {sorted.map((_, i) => (
            <span
              key={i}
              className={`flex h-10 ${long ? "w-7" : "w-9"} items-center justify-center border-2 border-[#3a424a] text-[#e9e6da] sm:h-9 sm:w-8`}
            >
              {taps[i] ?? "\u00A0"}
            </span>
          ))}
        </span>
      </Display>
      <Keypad mods={mods}
        shuffle
        digits={spec.row.filter((d) => !taps.includes(d))}
        state={{ ...Object.fromEntries(taps.map((d) => [d, "ok" as const])), ...(bad !== null ? { [bad]: "bad" as const } : {}) }}
        onPress={press}
      />
      <Actions>
        <ActionBtn onClick={() => setTaps([])}>{tr("СБРОС", "RESET")}</ActionBtn>
      </Actions>
    </>
  );
}

/** 4. Sum target: toggle distinct keypad digits so they add up to N. */
export function SumTarget({ spec, digits, mods, onSolve, onMistake }: PuzzleProps<Extract<Spec, { kind: "sum-target" }>>) {
  const [sel, setSel] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<"ok" | "bad" | null>(null);
  const badTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(badTimer.current), []);
  const toggle = (d: number) => {
    if (verdict) return;
    setSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d].sort((a, b) => a - b)));
  };
  const confirm = () => {
    if (verdict) return;
    if (sel.reduce((a, b) => a + swapDigit(b, spec.rule), 0) === spec.target) {
      setVerdict("ok");
      onSolve();
      return;
    }
    onMistake(tr("НЕВЕРНАЯ СУММА", "WRONG SUM"));
    setVerdict("bad");
    badTimer.current = setTimeout(() => {
      setVerdict(null);
      setSel([]);
    }, 600);
  };
  const state: Partial<Record<number, KeyState>> = {};
  sel.forEach((d) => (state[d] = verdict ?? "sel"));
  return (
    <>
      <Banner>{tr(`СОБЕРИ В СУММЕ ${spec.target}`, `MAKE A SUM OF ${spec.target}`)}</Banner>
      <RuleRow rule={spec.rule} />
      <Display>
        <span className={`whitespace-nowrap ${sel.length > 6 ? "text-xs" : sel.length > 4 ? "text-base" : sel.length > 3 ? "text-xl" : ""}`}>
          {sel.length ? sel.join(" + ") : "\u00A0"}
        </span>
      </Display>
      <Keypad mods={mods} digits={digits} state={state} onPress={toggle} />
      <Actions>
        <ActionBtn onClick={() => !verdict && setSel([])}>{tr("СБРОС", "RESET")}</ActionBtn>
        <ActionBtn onClick={confirm} confirm disabled={sel.length < 2}>
          {tr("ПОДТВЕРДИТЬ", "CONFIRM")}
        </ActionBtn>
      </Actions>
    </>
  );
}

/** 5. Parity pick: press every even / odd digit on the same keypad. */
export function ParityPick({ spec, digits, mods, onSolve, onMistake }: PuzzleProps<Extract<Spec, { kind: "parity-pick" }>>) {
  const want = spec.parity === "even" ? 0 : 1;
  const targets = digits.filter((d) => swapDigit(d, spec.rule) % 2 === want);
  const need = Math.min(targets.length, spec.needed ?? targets.length);
  const [done, setDone] = useState<number[]>([]);
  const [bad, setBad] = useState<number | null>(null);
  const badTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(badTimer.current), []);
  const press = (d: number) => {
    if (done.includes(d)) return;
    if (swapDigit(d, spec.rule) % 2 !== want) {
      onMistake(tr("НЕ ТА ЧЁТНОСТЬ", "WRONG PARITY"));
      setBad(d);
      clearTimeout(badTimer.current);
      badTimer.current = setTimeout(() => setBad(null), 600);
      return;
    }
    const next = [...done, d];
    setDone(next);
    if (next.length >= need) onSolve();
  };
  const state: Partial<Record<number, KeyState>> = {};
  done.forEach((d) => (state[d] = "ok"));
  if (bad !== null) state[bad] = "bad";
  const partial = need < targets.length;
  return (
    <>
      <Banner>{partial ? tr(`НАЖМИ ${need} ${spec.parity === "even" ? "ЧЁТНЫХ" : "НЕЧЁТНЫХ"}`, `PRESS ${need} ${spec.parity === "even" ? "EVEN" : "ODD"}`) : spec.parity === "even" ? tr("НАЖМИ ВСЕ ЧЁТНЫЕ", "PRESS ALL EVEN") : tr("НАЖМИ ВСЕ НЕЧЁТНЫЕ", "PRESS ALL ODD")}</Banner>
      <RuleRow rule={spec.rule} />
      <Display>
        {done.length}/{need}
      </Display>
      <Keypad mods={mods} shuffle digits={digits} state={state} onPress={press} />
      <Actions>
        <ActionBtn onClick={() => setDone([])} disabled={!done.length}>
          {tr("СБРОС", "RESET")}
        </ActionBtn>
      </Actions>
    </>
  );
}

/** 6. Yes / No: answer 5 simple comparisons like "55 > 60 ?". */
export function YesNo({ spec, live, perks, mods, onSolve, onMistake }: PuzzleProps<Extract<Spec, { kind: "yes-no" }>> & { live: YesNoLive }) {
  const { ref: boxRef, side } = useSquareSide(0);
  const [rot] = useState(() => quarterTurns(mods.rotate));
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    if (!rot) return;
    const t = window.setTimeout(() => setTurned(true), OPEN_DELAY);
    return () => window.clearTimeout(t);
  }, [rot]);
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(false);
  const item = spec.items[Math.min(idx, spec.items.length - 1)];
  const math =
    item.type === "num"
      ? item
      : item.type === "clock"
        ? live.blindCovered
          ? item.fallback
          : null
        : item.type === "browser"
          ? null
          : null;
  const lhs = math && "lhs" in math ? (math.lhs as { a: number; op: "+" | "-"; b: number } | undefined) : undefined;
  const [followUp, setFollowUp] = useState<string | null>(null);
  const [ring, setRing] = useState<{ btn: "yes" | "no"; tone: "ok" | "bad" } | null>(null);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(ringTimer.current), []);
  const ringStyle = (btn: "yes" | "no") =>
    ring && ring.btn === btn ? { outline: `4px solid ${ring.tone === "ok" ? "#52b788" : "#ff3b2f"}`, outlineOffset: "-4px" } : undefined;
  const answer = (yes: boolean) => {
    if (done) return;
    clearTimeout(ringTimer.current);
    setRing(null);
    const btn = yes ? "yes" : "no";
    if (followUp !== null) {
      setFollowUp(null);
      setRing({ btn, tone: "ok" });
      if (idx + 1 === spec.items.length) {
        setDone(true);
        onSolve();
        return;
      }
      setIdx(idx + 1);
      return;
    }
    if (item.type === "browser" && item.key === "hour") {
      const f = hourFollowUp(item.snap.hour ?? new Date().getHours());
      if (f) {
        setFollowUp(f);
        return;
      }
    }
    const truth = math
      ? math.yes
      : item.type === "clock"
        ? clockAnswer(live.t, item.at, item.op, perks)
        : item.type === "browser"
          ? browserTruth(item.key, item.snap)
          : item.type === "meta"
          ? metaAnswer(item.key, item.value, live, item.op ?? ">")
          : item.yes;
    if (yes !== truth) {
      if (item.type === "browser") {
        const prompts = [tr("ТОЧНО ?", "SURE ?"), tr("УВЕРЕН ?", "CERTAIN ?"), tr("НЕ ВРЁШЬ ?", "NO LIES ?")];
        setFollowUp(prompts[Math.floor(Math.random() * prompts.length)]);
        return;
      }
      onMistake(tr("НЕВЕРНЫЙ ОТВЕТ", "WRONG ANSWER"));
      setRing({ btn, tone: "bad" });
      ringTimer.current = setTimeout(() => setRing(null), 600);
      return;
    }
    setRing({ btn, tone: "ok" });
    if (idx + 1 === spec.items.length) {
      setDone(true);
      onSolve();
      return;
    }
    setIdx(idx + 1);
  };
  const metaText = (key: YesNoMetaKey, value: number, op: ">" | "<") =>
    ({
      day: tr(`СЕГОДНЯ ДЕНЬ ${value} ?`, `TODAY IS DAY ${value} ?`),
      screwdriver: tr("ЕСТЬ ОТВЁРТКА ?", "HAVE SCREWDRIVER ?"),
      overclock: tr("×2 ВКЛЮЧЁН ?", "×2 ACTIVE ?"),
      plan: tr("ПЛАН ВЫПОЛНЕН ?", "QUOTA MET ?"),
      mistakes: tr("ЕСТЬ ОШИБКИ ?", "ANY ERRORS ?"),
      balance: tr(`КРЕДИТЫ ${op} ${value} ?`, `CREDITS ${op} ${value} ?`),
    })[key];
  return (
    <>
      <Banner>{tr("ДА / НЕТ", "YES / NO")}</Banner>
      <RuleRow rule={spec.rule} />
      <Display>
        <span className="flex min-w-0 max-w-full flex-col items-center justify-center gap-1 [@media(max-width:639px)_and_(max-height:850px)]:gap-0.5">
          <span className="flex h-1.5 items-center gap-1.5">
            {spec.items.map((_, i) => (
              <span key={i} className={`block h-1.5 w-1.5 ${i < idx || done ? "bg-[#52b788]" : i === idx ? "bg-[#e9e6da]" : "bg-[#262b31]"}`} />
            ))}
          </span>
          {math ? (
            <span
              className={`max-w-full whitespace-nowrap px-2 text-center font-mono font-bold leading-none tabular-nums text-[#e9e6da] ${
                lhs
                  ? "text-xl sm:text-2xl [@media(max-width:639px)_and_(max-height:850px)]:text-base"
                  : "text-2xl sm:text-2xl [@media(max-width:639px)_and_(max-height:850px)]:text-lg"
              }`}
            >
              {lhs ? `${lhs.a} ${lhs.op} ${lhs.b} ${math.op} ${math.b} ?` : `${math.a} ${math.op} ${math.b} ?`}
            </span>
          ) : item.type === "clock" ? (
            <span className="max-w-full whitespace-nowrap px-2 text-center font-mono text-sm font-bold leading-none tabular-nums text-[#e9e6da] sm:text-base [@media(max-width:639px)_and_(max-height:850px)]:text-[13px]">
              {tr("НА ЧАСАХ", "CLOCK")} {item.op} {fmtClock(item.at, perks, "pc").text} ?
            </span>
          ) : item.type === "meta" || item.type === "browser" ? (
            <span className="max-w-full whitespace-nowrap px-2 text-center font-mono text-sm font-bold leading-none text-[#e9e6da] sm:text-base [@media(max-width:639px)_and_(max-height:850px)]:text-sm">
              {followUp !== null ? followUp : item.type === "browser" ? browserText(item.key, item.snap) : metaText(item.key, item.value, item.op ?? ">")}
            </span>
          ) : null}
        </span>
      </Display>
      <div className="box-border flex min-h-0 flex-1 items-stretch justify-center gap-3 border border-[#15181C] bg-[#1a1e23] p-3 [@media(max-width:639px)_and_(max-height:850px)]:gap-2 [@media(max-width:639px)_and_(max-height:850px)]:p-2">
        <div ref={boxRef} className="flex min-h-0 min-w-0 w-full items-center justify-center">
        <div
          className="flex shrink-0 items-stretch justify-center gap-3 [@media(max-width:639px)_and_(max-height:850px)]:gap-2"
          style={{ width: side, height: side, transform: `rotate(${turned ? rot * 90 : 0}deg)`, transition: `transform ${TURN_MS}ms ease-in-out` }}
        >
        <button
          type="button"
          disabled={done}
          onClick={() => answer(true)}
          style={ringStyle("yes")}
          className="press flex min-w-0 flex-1 basis-0 items-center justify-center border-2 border-[#1d4f39] bg-[#2F7D5B] font-mono text-2xl font-bold tracking-wider text-[#e9e6da] shadow-[inset_0_2px_0_rgba(255,255,255,0.25),0_4px_0_#1d4f39] sm:text-3xl [@media(max-width:639px)_and_(max-height:850px)]:text-lg"
        >
          {tr("ДА", "YES")}
        </button>
        <button
          type="button"
          disabled={done}
          onClick={() => answer(false)}
          style={ringStyle("no")}
          className="press flex min-w-0 flex-1 basis-0 items-center justify-center border-2 border-[#731813] bg-[#b3261e] font-mono text-2xl font-bold tracking-wider text-[#e9e6da] shadow-[inset_0_2px_0_rgba(255,255,255,0.2),0_4px_0_#731813] sm:text-3xl [@media(max-width:639px)_and_(max-height:850px)]:text-lg"
        >
          {tr("НЕТ", "NO")}
        </button>
        </div>
        </div>
      </div>
    </>
  );
}
