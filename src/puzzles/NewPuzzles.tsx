import { useContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { Actions, ActionBtn, Banner, TurnBox, TurnContext } from "./PuzzleKit";
import type { Mods } from "../game/mods";
import { tr } from "../game/i18n";
import { circuitFlow, tilePorts, type CircuitTile, type Spec, type SwipeRule } from "./generate";

// Largest square fitting the wrapper (minus insetPx of width); layout size, so TurnBox transforms don't affect it.
export function useSquareSide(insetPx: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(0, Math.floor(Math.min(el.clientWidth - insetPx, el.clientHeight)));
      setSide((prev) => (prev === next ? prev : next));
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el);
    else window.addEventListener("resize", measure);
    return () => {
      if (ro) ro.disconnect();
      else window.removeEventListener("resize", measure);
    };
  }, [insetPx]);
  return { ref, side };
}

interface NewProps<K extends Spec["kind"]> {
  spec: Extract<Spec, { kind: K }>;
  onSolve: (extraMult?: number) => void;
  onMistake: (reason?: string) => void;
  onBonusMult?: (mult: number) => void;
  rotate?: Mods["rotate"];
}

const GOLD = "#e3a812";
const GREEN = "#3dff9a";

/** 1. Audit: 4×4 grid. For the first 1.4 s of active play 3 safe "1" cells are flashed (mines and bonuses stay hidden); then all cells are hidden — hunt ×2 / ×3 cells, avoid 0. */
export function AuditGrid({ spec, onSolve, onMistake, onBonusMult, rotate = "off", active = true }: NewProps<"audit-grid"> & { active?: boolean }) {
  const { grid, safeHints } = spec;
  const [revealed, setRevealed] = useState<boolean[][]>(() => grid.map((row) => row.map(() => false)));
  const [mult, setMult] = useState(1);
  const [peeking, setPeeking] = useState(true);
  const peekDone = useRef(false);
  const done = useRef(false);
  useEffect(() => {
    if (!active || !peeking || peekDone.current) return;
    const t = window.setTimeout(() => {
      peekDone.current = true;
      setPeeking(false);
    }, 1400);
    return () => clearTimeout(t);
  }, [active, peeking]);
  const bonusTotal = grid.flat().filter((v) => v >= 2).length;
  const bonusFound = grid.flat().filter((v, i) => v >= 2 && revealed[Math.floor(i / grid.length)][i % grid.length]).length;
  const safeFound = grid.flat().filter((v, i) => v > 0 && revealed[Math.floor(i / grid.length)][i % grid.length]).length;
  const canTake = !peeking && (bonusFound >= 1 || safeFound >= 3);

  const open = (r: number, c: number) => {
    if (done.current || peeking || revealed[r][c]) return;
    const next = revealed.map((row) => [...row]);
    next[r][c] = true;
    setRevealed(next);
    const v = grid[r][c];
    if (v === 0) {
      onMistake(tr("МИНА В ОТЧЁТЕ", "MINE IN REPORT"));
      return;
    }
    let nextMult = mult;
    if (v >= 2) {
      nextMult = Math.min(8, mult * v);
      setMult(nextMult);
      onBonusMult?.(nextMult);
    }
    if (grid.every((row, i) => row.every((x, j) => x < 2 || next[i][j]))) {
      done.current = true;
      onSolve(nextMult);
    }
  };
  const take = () => {
    if (done.current || !canTake) return;
    done.current = true;
    onSolve(mult);
  };

  const { ref: sideRef, side: SIDE } = useSquareSide(0);

  return (
    <>
      <Banner>{peeking ? tr("АУДИТ 4×4 · ЗАПОМНИ 3 КЛЕТКИ", "AUDIT 4×4 · MEMORIZE 3 CELLS") : tr("АУДИТ 4×4 · ИЩИ ×2 / ×3", "AUDIT 4×4 · FIND ×2 / ×3")}</Banner>
      <TurnBox rotate={rotate} square>
      <div ref={sideRef} className="flex min-h-0 flex-1 items-center justify-center">
      <div className="grid shrink-0 grid-cols-4 grid-rows-4 gap-1.5" style={{ width: SIDE, height: SIDE }}>
        {grid.map((row, r) =>
          row.map((v, c) => {
            const hintFlash = peeking && safeHints.indexOf(r * 4 + c) >= 0;
            const shown = revealed[r][c] || hintFlash;
            const cls = !shown
              ? "border-[#15181C] bg-[#47505a] text-[#9AA0A6]"
              : v === 0
                ? "border-[#15181C] bg-[#b3261e] text-white"
                : v === 1
                  ? "border-[#15181C] bg-[#2F7D5B] text-[#e8eae9]"
                  : "border-[#15181C] bg-[#e3a812] text-[#14171a]";
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={shown || peeking}
                onClick={() => open(r, c)}
                className={`press flex min-h-0 min-w-0 items-center justify-center overflow-hidden whitespace-nowrap border font-mono text-base font-bold tabular-nums disabled:cursor-default [@media(max-width:639px)_and_(max-height:850px)]:text-sm ${cls}`}
              >
                {shown ? (v === 0 ? "✕" : v === 1 ? "1" : `×${v}`) : "?"}
              </button>
            );
          }),
        )}
      </div>
      </div>
      </TurnBox>
      <Actions>
        <div className="flex min-w-0 flex-1 items-center justify-center whitespace-nowrap border-2 border-[#15181C] bg-[#14171a] font-mono text-xs font-bold tabular-nums text-[#e9e6da]">
          {mult > 1 ? `${tr("МНОЖ", "MULT")} ×${mult.toFixed(2)}` : `×2/×3: ${bonusFound}/${bonusTotal}`}
        </div>
        <ActionBtn confirm disabled={!canTake} onClick={take}>
          {tr("ЗАБРАТЬ", "CLAIM")} ×{mult.toFixed(2)}
        </ActionBtn>
      </Actions>
    </>
  );
}

const PORT_XY = [[50, 0], [100, 50], [50, 100], [0, 50]];

function TileGlyph({ tile, powered, bonusOn }: { tile: CircuitTile; powered: boolean; bonusOn: boolean }) {
  if (tile.type === "block") {
    return (
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <rect x="8" y="8" width="84" height="84" fill="#14171a" stroke="#47505a" strokeWidth="4" />
        <path d="M8 8 L92 92 M92 8 L8 92" stroke="#47505a" strokeWidth="6" />
      </svg>
    );
  }
  const color = powered ? (bonusOn ? GOLD : GREEN) : "#5d656e";
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
      {tilePorts(tile).map((p) => (
        <line key={p} x1="50" y1="50" x2={PORT_XY[p][0]} y2={PORT_XY[p][1]} stroke={color} strokeWidth="14" strokeLinecap="butt" />
      ))}
      <rect x="43" y="43" width="14" height="14" fill={color} />
    </svg>
  );
}

/** 2. Commutator: rotate tiles to route power IN → OUT; powered ×2 / ×3 nodes multiply the payout. */
export function CircuitSwap({ spec, onSolve, onBonusMult, rotate = "off" }: NewProps<"circuit-swap">) {
  const { inRow, outRow } = spec;
  const [tiles, setTiles] = useState<CircuitTile[][]>(() => spec.tiles.map((row) => row.map((t) => ({ ...t }))));
  const done = useRef(false);
  const { seen, connected } = circuitFlow(tiles, inRow, outRow);
  let routeMult = 1;
  let bonusOn = false;
  tiles.forEach((row, r) =>
    row.forEach((t, c) => {
      if (t.bonus && seen[r][c]) {
        routeMult *= t.bonus;
        bonusOn = true;
      }
    }),
  );
  routeMult = Math.min(4, routeMult);

  useEffect(() => {
    onBonusMult?.(connected ? routeMult : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, routeMult]);

  const turn = (r: number, c: number) => {
    if (done.current || tiles[r][c].type === "block") return;
    setTiles(tiles.map((row, i) => row.map((t, j) => (i === r && j === c ? { ...t, rot: (t.rot + 1) % 4 } : t))));
  };
  const fire = () => {
    if (done.current || !connected) return;
    done.current = true;
    onSolve(routeMult);
  };
  const { ref: sideRef, side: SIDE } = useSquareSide(0);

  return (
    <>
      <Banner>{tr("КОММУТАТОР 4×4 · IN → OUT", "SWITCHBOARD 4×4 · IN → OUT")}</Banner>
      <TurnBox rotate={rotate} square>
      <div ref={sideRef} className="flex min-h-0 flex-1 items-center justify-center">
          <div className="grid grid-cols-4 grid-rows-4 border border-[#15181C] bg-[#1a1e23]" style={{ width: SIDE, height: SIDE }}>
            {tiles.map((row, r) =>
              row.map((t, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={t.type === "block"}
                  aria-label={tr("Повернуть тайл", "Rotate tile")}
                  onClick={() => turn(r, c)}
                  className="relative min-h-0 min-w-0 overflow-hidden border border-[#2b3036] disabled:cursor-default"
                >
                  <TileGlyph tile={t} powered={seen[r][c]} bonusOn={bonusOn} />
                  {t.bonus && (
                    <span
                      className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap border px-1 font-mono text-[10px] font-bold leading-[14px] ${
                        seen[r][c] ? "border-[#15181C] bg-[#e3a812] text-[#14171a]" : "border-[#47505a] bg-[#14171a] text-[#868e96]"
                      }`}
                    >
                      ×{t.bonus}
                    </span>
                  )}
                  {c === 0 && r === inRow && (
                    <span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 whitespace-nowrap border border-[#3dff9a] bg-[#14171a]/90 px-0.5 py-0.5 font-mono text-[9px] font-black leading-none text-[#3dff9a]">IN▶</span>
                  )}
                  {c === 3 && r === outRow && (
                    <span className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 whitespace-nowrap border border-[#3dff9a] bg-[#14171a]/90 px-0.5 py-0.5 font-mono text-[9px] font-black leading-none text-[#3dff9a]">▶OUT</span>
                  )}
                </button>
              )),
            )}
          </div>
      </div>
      </TurnBox>
      <Actions>
        <button
          type="button"
          disabled={!connected}
          onClick={fire}
          className={`press flex-1 whitespace-nowrap border-2 border-[#15181C] font-mono text-sm font-bold tabular-nums sm:text-xs ${
            connected ? `${routeMult > 1 ? "bg-[#e3a812]" : "bg-[#3dff9a]"} text-[#14171a]` : "bg-[#47505a] text-[#9AA0A6] opacity-60"
          }`}
        >
          {connected ? `${tr("ПУСК", "RUN")} · ×${routeMult.toFixed(2)}` : tr("СОЕДИНИ IN → OUT", "CONNECT IN → OUT")}
        </button>
      </Actions>
    </>
  );
}

const RULE_TEXT: Record<SwipeRule, string> = {
  get seal() { return tr("● ПЕЧАТЬ ✓", "● STAMPED ✓"); },
  get sign() { return tr("✎ ПОДПИСЬ", "✎ SIGNED"); },
  get noRed() { return tr("■ НЕ КРАСНЫЙ", "■ NOT RED"); },
  get noFake() { return tr("⊘ БЕЗ БРАКА", "⊘ NO DEFECT"); },
};
const CARD_COLOR = {
  green: { hex: "#2f7d5b", get label() { return tr("ЗЕЛЁНЫЙ", "GREEN"); } },
  amber: { hex: "#e3a812", get label() { return tr("ЖЁЛТЫЙ", "YELLOW"); } },
  red: { hex: "#b3261e", get label() { return tr("КРАСНЫЙ", "RED"); } },
} as const;
const APPROVE_AT = 68;
const STAMP_AT = 20;

/** 3. Swipe forms: approve only forms that satisfy every active rule; drag or use the buttons. */
export function SwipeForms({ spec, onSolve, onMistake, onBonusMult, mirror = false, rotate = "off" }: NewProps<"swipe-forms"> & { mirror?: boolean }) {
  // Screen = mirror(scaleX(-1), outside) · rotate(deg) · scale(s) · local, so the card's local +X on screen is (±cos, sin).
  const { deg, scale } = useContext(TurnContext);
  const rad = (deg * Math.PI) / 180;
  const axisX = (mirror ? -1 : 1) * Math.cos(rad);
  const axisY = Math.sin(rad);
  const localX = (e: PointerEvent<HTMLDivElement>) => (e.clientX * axisX + e.clientY * axisY) / scale;
  const { cards, rules } = spec;
  const [index, setIndex] = useState(0);
  const [hadMistake, setHadMistake] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x0: number } | null>(null);
  const done = useRef(false);
  const card = cards[index];

  useEffect(() => {
    onBonusMult?.(hadMistake ? 1 : 1.25);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hadMistake]);

  const decide = (choice: boolean) => {
    if (done.current) return;
    setDragX(0);
    if (choice !== card.approve) {
      setHadMistake(true);
      onMistake(tr("НЕВЕРНЫЙ БЛАНК", "WRONG FORM"));
      return;
    }
    if (index === cards.length - 1) {
      done.current = true;
      onSolve(hadMistake ? 1 : 1.25);
    } else setIndex(index + 1);
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x0: localX(e) - dragX };
    setDragging(true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) setDragX(Math.max(-140, Math.min(140, localX(e) - drag.current.x0)));
  };
  const up = (cancel: boolean) => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    if (!cancel && Math.abs(dragX) >= APPROVE_AT) decide(dragX > 0);
    else setDragX(0);
  };
  const color = CARD_COLOR[card.color];

  return (
    <>
      <Banner>
        {tr("БЛАНКИ", "FORMS")} · {index + 1}/{cards.length}
        <span className="ml-2 flex shrink-0 items-center gap-0.5">
          {cards.map((c, i) => (
            <span key={c.id} className={`h-1.5 w-3 ${i < index ? "bg-[#3dff9a]" : i === index ? "bg-[#e3a812]" : "bg-[#47505a]"}`} />
          ))}
        </span>
      </Banner>
      <div className="flex h-7 shrink-0 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap border-2 border-dashed border-[#5d656e] bg-[#1a1e23] px-1 font-mono text-[10px] font-bold text-[#e9e6da] [@media(max-width:639px)_and_(max-height:850px)]:h-5">
        {rules.map((r) => (
          <span key={r} className="border border-[#e3a812] px-1 leading-[14px] text-[#e3a812]">{RULE_TEXT[r]}</span>
        ))}
      </div>
      <TurnBox rotate={rotate}>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          key={card.id}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => up(false)}
          onPointerCancel={() => up(true)}
          className="absolute inset-x-3 inset-y-0 flex touch-none select-none flex-col overflow-hidden border-2 border-[#1b1e21] bg-[#e9e6da] text-[#1b1e21]"
          style={{ transform: `translateX(${dragX}px) rotate(${Math.max(-10, Math.min(10, dragX * 0.06))}deg)`, transition: dragging ? "none" : "transform 150ms ease-out" }}
        >
          <div className="flex h-6 shrink-0 items-center justify-between px-2 font-mono text-[10px] font-bold text-white [@media(max-width:639px)_and_(max-height:850px)]:h-5" style={{ background: color.hex }}>
            <span className="whitespace-nowrap">{color.label}</span>
            <span className="whitespace-nowrap">{tr("БЛАНК", "FORM")} {index + 1}</span>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 p-2">
            <div className="flex min-h-0 items-center justify-center overflow-hidden border-2 border-dashed border-[#1b1e21]/50">
              {card.sealState === "ok" ? (
                <svg viewBox="0 0 60 60" className="h-full max-h-[84px] w-full [@media(max-width:639px)_and_(max-height:850px)]:max-h-[64px]">
                  <circle cx="30" cy="30" r="24" fill="none" stroke="#2f7d5b" strokeWidth="4" />
                  <circle cx="30" cy="30" r="18" fill="none" stroke="#2f7d5b" strokeWidth="1.5" />
                  <path d="M19 31 L27 39 L42 22" fill="none" stroke="#2f7d5b" strokeWidth="5" />
                </svg>
              ) : card.sealState === "fake" ? (
                <svg viewBox="0 0 60 60" className="h-full max-h-[84px] w-full [@media(max-width:639px)_and_(max-height:850px)]:max-h-[64px]">
                  <circle cx="30" cy="30" r="24" fill="none" stroke="#b3261e" strokeWidth="4" strokeDasharray="30 9 22 9 40 9" />
                  <path d="M52 14 L46 20 L50 24" fill="none" stroke="#b3261e" strokeWidth="2" />
                  <path d="M10 44 L15 40 L12 35" fill="none" stroke="#b3261e" strokeWidth="2" />
                  <path d="M20 20 L40 40 M40 20 L20 40" fill="none" stroke="#b3261e" strokeWidth="5" />
                </svg>
              ) : (
                <span className="whitespace-nowrap font-mono text-[10px] font-bold text-[#868e96]">{tr("НЕТ ПЕЧАТИ", "NO STAMP")}</span>
              )}
            </div>
            <div className="flex min-h-0 items-center justify-center overflow-hidden border-b-2 border-[#1b1e21]/60">
              {card.hasSign ? (
                <svg viewBox="0 0 80 40" className="h-full max-h-[72px] w-full [@media(max-width:639px)_and_(max-height:850px)]:max-h-[56px]">
                  <path d="M4 28 Q12 2 20 24 T36 20 T52 22 T76 8" fill="none" stroke="#1b3a8a" strokeWidth="3" />
                </svg>
              ) : (
                <span className="whitespace-nowrap font-mono text-[10px] font-bold text-[#868e96]">{tr("НЕТ ПОДПИСИ", "NO SIGNATURE")}</span>
              )}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" style={{ visibility: Math.abs(dragX) > STAMP_AT ? "visible" : "hidden" }}>
            <span
              className="-rotate-12 whitespace-nowrap border-4 bg-[#e9e6da] px-2 font-mono text-xl font-black"
              style={dragX > 0 ? { borderColor: "#2f7d5b", color: "#2f7d5b" } : { borderColor: "#b3261e", color: "#b3261e" }}
            >
              {dragX > 0 ? tr("ОДОБРИТЬ", "APPROVE") : tr("ОТКАЗ", "REJECT")}
            </span>
          </div>
        </div>
      </div>
      </TurnBox>
      <Actions>
        <button type="button" onClick={() => decide(false)} className="press flex-1 whitespace-nowrap border-2 border-[#15181C] bg-[#b3261e] font-mono text-sm font-bold text-white sm:text-xs">
          ← {tr("ОТКАЗ", "REJECT")}
        </button>
        <button type="button" onClick={() => decide(true)} className="press flex-1 whitespace-nowrap border-2 border-[#15181C] bg-[#2f7d5b] font-mono text-sm font-bold text-white sm:text-xs">
          {tr("ОДОБРИТЬ", "APPROVE")} →
        </button>
      </Actions>
    </>
  );
}

const WIRE_COLORS = ["#3dff9a", "#4dabf7", "#ff6b6b", "#c084fc"];

/** 4. Wire harness (Flow Free): drag wires between same-coloured terminals. Cells are hit-tested by elementFromPoint so mirror mode works. */
export function WireFlow({ spec, onSolve, onBonusMult, rotate = "off" }: NewProps<"wire-flow">) {
  const { size, pairs, gold } = spec;
  const ends = pairs.map(([r1, c1, r2, c2]) => [r1 * size + c1, r2 * size + c2]);
  const goldCell = gold ? gold[0] * size + gold[1] : -1;
  const endColor = (cell: number) => ends.findIndex((e) => e[0] === cell || e[1] === cell);
  const [paths, setPaths] = useState<number[][]>(() => pairs.map(() => []));
  const pr = useRef(paths);
  const active = useRef(-1);
  const boardRef = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const commit = (p: number[][]) => {
    pr.current = p;
    setPaths(p);
  };
  const linked = (k: number, path: number[]) => path.length > 1 && ends[k].includes(path[path.length - 1]);

  const cellAt = (e: PointerEvent<HTMLDivElement>) => {
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-cell]") as HTMLElement | null;
    if (!hit || !boardRef.current?.contains(hit)) return -1;
    const [r, c] = (hit.dataset.cell ?? "").split("-").map(Number);
    return r * size + c;
  };

  const step = (p: number[][], k: number, n: number) => {
    const path = p[k];
    if (path.length >= 2 && path[path.length - 2] === n) {
      path.pop();
      return;
    }
    if (path.includes(n)) return;
    const ec = endColor(n);
    if (ec >= 0 && ec !== k) return;
    const j = p.findIndex((a, i) => i !== k && a.includes(n));
    if (j >= 0) p[j] = p[j].slice(0, p[j].indexOf(n));
    path.push(n);
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (done.current) return;
    const cell = cellAt(e);
    if (cell < 0) return;
    const p = pr.current.map((a) => [...a]);
    let k = endColor(cell);
    if (k >= 0) p[k] = [cell];
    else {
      k = p.findIndex((a) => a.includes(cell));
      if (k >= 0) p[k] = p[k].slice(0, p[k].indexOf(cell) + 1);
    }
    if (k < 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    active.current = k;
    commit(p);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const k = active.current;
    if (k < 0 || done.current) return;
    const n = cellAt(e);
    if (n < 0) return;
    const p = pr.current.map((a) => [...a]);
    if (linked(k, p[k])) return;
    let cur = p[k][p[k].length - 1];
    if (n === cur) return;
    const sameRow = Math.floor(cur / size) === Math.floor(n / size);
    const sameCol = cur % size === n % size;
    if (!sameRow && !sameCol) return;
    const delta = sameRow ? Math.sign(n - cur) : Math.sign(n - cur) * size;
    while (cur !== n) {
      cur += delta;
      step(p, k, cur);
      if (p[k][p[k].length - 1] !== cur) break;
    }
    commit(p);
  };
  const up = () => {
    active.current = -1;
  };
  const reset = () => {
    if (done.current) return;
    active.current = -1;
    commit(pairs.map(() => []));
  };

  const count = paths.filter((p, k) => linked(k, p)).length;
  const goldUsed = goldCell >= 0 && paths.some((p) => p.includes(goldCell));

  useEffect(() => {
    onBonusMult?.(goldUsed ? 2 : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goldUsed]);
  useEffect(() => {
    if (done.current || count < pairs.length) return;
    done.current = true;
    active.current = -1;
    onSolve(goldUsed ? 2 : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const { ref: sideRef, side: SIDE } = useSquareSide(0);
  const pt = (cell: number) => `${(cell % size) * 100 + 50},${Math.floor(cell / size) * 100 + 50}`;

  return (
    <>
      <Banner>{tr("ЖГУТ", "HARNESS")} {size}×{size} · {tr("СОЕДИНИ ПАРЫ", "CONNECT PAIRS")}</Banner>
      <TurnBox rotate={rotate} square>
      <div ref={sideRef} className="flex min-h-0 flex-1 items-center justify-center">
        <div
          ref={boardRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          className="relative grid border border-[#15181C] bg-[#14171a]"
          style={{
            width: SIDE,
            height: SIDE,
            gridTemplateColumns: `repeat(${size}, 1fr)`,
            gridTemplateRows: `repeat(${size}, 1fr)`,
            touchAction: "none",
            userSelect: "none",
            WebkitUserSelect: "none",
            WebkitTouchCallout: "none",
          }}
        >
          {Array.from({ length: size * size }, (_, i) => (
            <div key={i} data-cell={`${Math.floor(i / size)}-${i % size}`} className="min-h-0 min-w-0 border border-[#2b3036]" />
          ))}
          <svg viewBox={`0 0 ${size * 100} ${size * 100}`} className="pointer-events-none absolute inset-0 h-full w-full">
            {gold && (
              <rect
                x={gold[1] * 100 + 8}
                y={gold[0] * 100 + 8}
                width="84"
                height="84"
                fill={goldUsed ? "rgba(227,168,18,0.25)" : "none"}
                stroke={GOLD}
                strokeWidth="6"
              />
            )}
            {paths.map((p, k) =>
              p.length > 1 ? (
                <polyline
                  key={k}
                  points={p.map(pt).join(" ")}
                  fill="none"
                  stroke={WIRE_COLORS[k]}
                  strokeWidth={linked(k, p) ? 34 : 28}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null,
            )}
            {ends.map((e, k) =>
              e.map((cell) => {
                const [x, y] = pt(cell).split(",");
                return (
                  <g key={`${k}-${cell}`}>
                    <circle cx={x} cy={y} r="26" fill={WIRE_COLORS[k]} stroke="#14171a" strokeWidth="4" />
                    {linked(k, paths[k]) && <circle cx={x} cy={y} r="38" fill="none" stroke={WIRE_COLORS[k]} strokeWidth="5" />}
                  </g>
                );
              }),
            )}
          </svg>
        </div>
      </div>
      </TurnBox>
      <Actions>
        <div className="flex min-w-0 flex-1 items-center justify-center whitespace-nowrap border-2 border-[#15181C] bg-[#14171a] font-mono text-xs font-bold tabular-nums text-[#e9e6da]">
          {tr("ЖГУТ", "HARNESS")} {count}/{pairs.length}
          <span className="ml-2 inline-block w-6 text-left" style={{ color: GOLD, visibility: goldUsed ? "visible" : "hidden" }}>×2</span>
        </div>
        <ActionBtn confirm onClick={reset}>
          {tr("СБРОС", "RESET")}
        </ActionBtn>
      </Actions>
    </>
  );
}

const goldMult = (golds: number) => Math.min(4, 1 + golds);

/** 5. Oscilloscope: stop the sweeping marker inside the green zone; the gold peak adds ×1 per round. */
export function OscStop({ spec, onSolve, onMistake, onBonusMult, active, rotate = "off" }: NewProps<"osc-stop"> & { active: boolean }) {
  const { rounds, speed } = spec;
  const [round, setRound] = useState(0);
  const [results, setResults] = useState<("gold" | "green")[]>([]);
  const [flash, setFlash] = useState(false);
  const pos = useRef(0);
  const dir = useRef(1);
  const markerRef = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const flashTimer = useRef<number | undefined>(undefined);
  const golds = results.filter((r) => r === "gold").length;

  useEffect(() => {
    onBonusMult?.(goldMult(golds));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [golds]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  useEffect(() => {
    if (!active || done.current) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let p = pos.current + dir.current * speed * dt;
      if (p >= 1) {
        p = 2 - p;
        dir.current = -1;
      } else if (p <= 0) {
        p = -p;
        dir.current = 1;
      }
      pos.current = Math.max(0, Math.min(1, p));
      if (markerRef.current) markerRef.current.style.left = `${pos.current * 100}%`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, speed, round]);

  const stop = () => {
    if (!active || done.current) return;
    const rd = rounds[round];
    const d = Math.abs(pos.current - rd.center);
    if (d > rd.greenW / 2) {
      onMistake(tr("МИМО ЗОНЫ", "OFF TARGET"));
      setFlash(true);
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(false), 250);
      return;
    }
    const next = [...results, d <= rd.goldW / 2 ? ("gold" as const) : ("green" as const)];
    setResults(next);
    if (round === rounds.length - 1) {
      done.current = true;
      onSolve(goldMult(next.filter((r) => r === "gold").length));
    } else setRound(round + 1);
  };
  const stopRef = useRef(stop);
  stopRef.current = stop;

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "Enter") return;
      e.preventDefault();
      if (e.repeat || done.current) return;
      stopRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  const rd = rounds[Math.min(round, rounds.length - 1)];
  const pct = (v: number) => `${v * 100}%`;

  return (
    <>
      <Banner>{tr("ОСЦИЛЛОГРАФ · ОСТАНОВИ В ЗОНЕ", "OSCILLOSCOPE · STOP IN ZONE")}</Banner>
      <div className="flex h-6 shrink-0 items-center justify-center gap-2 whitespace-nowrap font-mono text-sm font-bold leading-none">
        {rounds.map((_, i) => (
          <span key={i} style={{ color: i < results.length ? (results[i] === "gold" ? GOLD : GREEN) : i === round ? "#e9e6da" : "#5d656e" }}>
            {i < results.length ? "●" : i === round ? "◉" : "○"}
          </span>
        ))}
      </div>
      <TurnBox rotate={rotate}>
      <div className="relative min-h-0 flex-1 overflow-hidden border-2 border-[#15181C] bg-[#0f1214]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {[20, 40, 60, 80].map((y) => (
            <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#1f2a27" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
          ))}
          {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="100" stroke="#1f2a27" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <div className="absolute inset-y-0 bg-[#3dff9a]/20" style={{ left: pct(rd.center - rd.greenW / 2), width: pct(rd.greenW) }} />
        <div className="absolute inset-y-0 bg-[#e3a812]/60" style={{ left: pct(rd.center - rd.goldW / 2), width: pct(rd.goldW) }} />
        <div
          ref={markerRef}
          className="absolute inset-y-0 w-1 -translate-x-1/2"
          style={{ left: pct(pos.current), background: flash ? "#ff5a52" : "#e9e6da", opacity: flash ? 0.6 : 1 }}
        />
      </div>
      </TurnBox>
      <Actions>
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={(e) => {
            e.preventDefault();
            stop();
          }}
          className="press flex-1 whitespace-nowrap border-2 border-[#15181C] bg-[#e3a812] font-mono text-base font-black text-[#14171a]"
          style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
        >
          {tr("СТОП", "STOP")}
        </button>
      </Actions>
    </>
  );
}

/** 6. Pressure: hold to fill the active valve, release inside the green corridor (or the gold band). */
export function ValveHold({ spec, onSolve, onMistake, onBonusMult, active, rotate = "off" }: NewProps<"valve-hold"> & { active: boolean }) {
  const { valves, speed } = spec;
  const [locked, setLocked] = useState<({ kind: "gold" | "green"; level: number } | null)[]>(() => valves.map(() => null));
  const [press, setPress] = useState(0);
  const [holding, setHolding] = useState(false);
  const pressRef = useRef(0);
  const holdRef = useRef(false);
  const done = useRef(false);
  const idx = locked.findIndex((l) => l === null);
  const golds = locked.filter((l) => l?.kind === "gold").length;

  useEffect(() => {
    onBonusMult?.(goldMult(golds));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [golds]);

  const setLevel = (v: number) => {
    pressRef.current = v;
    setPress(v);
  };
  const release = (hold: boolean) => {
    holdRef.current = hold;
    setHolding(hold);
  };

  useEffect(() => {
    if (!active && holdRef.current) {
      release(false);
      setLevel(0);
    }
  }, [active]);

  useEffect(() => {
    if (!holding || !active || idx < 0) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const v = pressRef.current + speed * dt;
      if (v >= 1) {
        release(false);
        setLevel(0);
        onMistake(tr("ПЕРЕГРУЗКА", "OVERLOAD"));
        return;
      }
      setLevel(v);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding, active, idx, speed]);

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (!active || done.current || idx < 0 || holdRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    release(true);
  };
  const up = () => {
    if (!holdRef.current) return;
    release(false);
    const p = pressRef.current;
    if (done.current || idx < 0 || p <= 0) return;
    const v = valves[idx];
    if (p < v.min) {
      setLevel(0);
      onMistake(tr("НЕДОЛИВ", "UNDERFILL"));
    } else if (p > v.max) {
      setLevel(0);
      onMistake(tr("ПЕРЕЛИВ", "OVERFILL"));
    } else {
      const kind = p >= v.goldMin && p <= v.goldMax ? ("gold" as const) : ("green" as const);
      const next = locked.map((l, i) => (i === idx ? { kind, level: p } : l));
      setLocked(next);
      setLevel(0);
      if (next.every((l) => l)) {
        done.current = true;
        onSolve(goldMult(next.filter((l) => l?.kind === "gold").length));
      }
    }
  };
  const cancel = () => {
    if (!holdRef.current) return;
    release(false);
    setLevel(0);
  };

  const pct = (v: number) => `${v * 100}%`;

  return (
    <>
      <Banner>{tr("ДАВЛЕНИЕ · ОТПУСТИ В ЗОНЕ", "PRESSURE · RELEASE IN ZONE")}</Banner>
      <TurnBox rotate={rotate}>
      <div className="flex min-h-0 flex-1 gap-2">
        {valves.map((v, i) => {
          const l = locked[i];
          const level = l ? l.level : i === idx ? press : 0;
          const fill = l ? (l.kind === "gold" ? GOLD : GREEN) : "#4dabf7";
          return (
            <div key={i} className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex h-5 shrink-0 items-center justify-center whitespace-nowrap font-mono text-[10px] font-bold tabular-nums text-[#e9e6da]">
                {l ? (l.kind === "gold" ? tr("×ЗОЛОТО", "×GOLD") : "OK") : i === idx ? `${Math.round(press * 100)}%` : "—"}
              </div>
              <div
                className="relative min-h-0 flex-1 overflow-hidden border-2 bg-[#0f1214]"
                style={{ borderColor: i === idx ? GOLD : "#15181C" }}
              >
                <div className="absolute inset-x-0 bg-[#3dff9a]/20" style={{ bottom: pct(v.min), height: pct(v.max - v.min) }} />
                <div className="absolute inset-x-0 bg-[#e3a812]/60" style={{ bottom: pct(v.goldMin), height: pct(v.goldMax - v.goldMin) }} />
                <div className="absolute inset-x-3 bottom-0" style={{ height: pct(level), background: fill, opacity: l || i === idx ? 1 : 0.4 }} />
              </div>
            </div>
          );
        })}
      </div>
      </TurnBox>
      <Actions>
        <button
          type="button"
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={cancel}
          onContextMenu={(e) => e.preventDefault()}
          className={`flex-1 whitespace-nowrap border-2 border-[#15181C] font-mono text-base font-black ${holding ? "bg-[#e3a812] text-[#14171a]" : "bg-[#c8ced4] text-[#14171a]"}`}
          style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
        >
          {tr("ДЕРЖАТЬ", "HOLD")}
        </button>
      </Actions>
    </>
  );
}
