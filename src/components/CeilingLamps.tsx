import { useId, type KeyboardEvent } from "react";
import { tr } from "../game/i18n";

type Lamp = { cx: number; y: number; w: number; h: number };
type Pt = [number, number];

const LAMPS: Lamp[] = [
  { cx: 50, y: 0, w: 30, h: 21.77 },
];

// u: 0..1 across the ceiling; d: 0 = screen top edge, 1 = back wall line.
function ceilPt(u: number, d: number): Pt {
  const y = 136 * d;
  const xL = 240 * d;
  const xR = 1280 - 236 * d;
  return [xL + u * (xR - xL), y];
}

const LAMP_D_NEAR = 0.38;
const LAMP_D_FAR = 0.78;

function lampRange(l: Lamp) {
  const half = (l.w / 200) * 0.9;
  return { u0: l.cx / 100 - half, u1: l.cx / 100 + half, d0: LAMP_D_NEAR, d1: LAMP_D_FAR };
}

// near-left, near-right, far-right, far-left
function quadAt(u0: number, u1: number, d0: number, d1: number): [Pt, Pt, Pt, Pt] {
  return [ceilPt(u0, d0), ceilPt(u1, d0), ceilPt(u1, d1), ceilPt(u0, d1)];
}

const pts = (q: Pt[]) => q.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function insetQuad(l: Lamp, f: number) {
  const { u0, u1, d0, d1 } = lampRange(l);
  const du = (u1 - u0) * f;
  const dd = (d1 - d0) * f;
  return quadAt(u0 + du, u1 - du, d0 + dd, d1 - dd);
}

function LampShape({
  lamp,
  index,
  uid,
  flicker,
  flickerKey,
  onClick,
}: {
  lamp: Lamp;
  index: number;
  uid: string;
  flicker: boolean;
  flickerKey: number;
  onClick: () => void;
}) {
  const { u0, u1, d0, d1 } = lampRange(lamp);
  const housing = quadAt(u0, u1, d0, d1);
  const bevel = insetQuad(lamp, 0.06);
  const diffuser = insetQuad(lamp, 0.12);
  const [dnl, , dfr] = diffuser;
  const lip = pts([bevel[0], bevel[1], [bevel[1][0], bevel[1][1] + 2], [bevel[0][0], bevel[0][1] + 2]]);
  const [cx] = ceilPt((u0 + u1) / 2, (d0 + d1) / 2);
  const rx = (housing[1][0] - housing[0][0]) * 0.75;
  const gradId = `${uid}-diff-${index}`;
  const glowId = `${uid}-glow-${index}`;
  const du0 = u0 + (u1 - u0) * 0.12;
  const du1 = u1 - (u1 - u0) * 0.12;
  const seams = [0.25, 0.5, 0.75].map((t) => {
    const u = du0 + (du1 - du0) * t;
    return [ceilPt(u, d0 + (d1 - d0) * 0.12), ceilPt(u, d1 - (d1 - d0) * 0.12)] as const;
  });

  return (
    <g
      className="office-hot cursor-pointer outline-none"
      role="button"
      tabIndex={0}
      aria-label={tr("Потолочный светильник", "Ceiling lamp")}
      pointerEvents="auto"
      onClick={onClick}
      onKeyDown={(e: KeyboardEvent<SVGGElement>) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <defs>
        <linearGradient id={gradId} x1={dnl[0]} y1={dnl[1]} x2={dfr[0]} y2={dfr[1]} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E4E9EE" />
          <stop offset="1" stopColor="#D6E6EC" />
        </linearGradient>
        <radialGradient id={glowId}>
          <stop offset="0" stopColor="#D7E8FF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#BED7FF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={168} rx={rx} ry={34} fill={`url(#${glowId})`} pointerEvents="none" />
      <polygon points={pts(housing)} fill="#2B3036" stroke="#3B4046" strokeWidth={1} />
      <polygon points={pts(bevel)} fill="#3B4046" />
      <polygon points={lip} fill="#1E2227" />
      <polygon points={pts(diffuser)} fill={`url(#${gradId})`} />
      <polygon points={pts(diffuser)} fill="#D7E8FF" opacity={0.12} style={{ mixBlendMode: "screen" }} />
      {seams.map(([a, b], i) => (
        <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#B9C6CE" strokeWidth={0.8} />
      ))}
      {flicker && <polygon key={`flick-${flickerKey}`} className="lamp-flicker" points={pts(diffuser)} fill="#000000" pointerEvents="none" />}
      <polygon points={pts(housing)} fill="transparent" />
    </g>
  );
}

export function CeilingLamps({
  flickerIndex,
  flickerKey,
  onLampClick,
}: {
  flickerIndex: number | null;
  flickerKey: number;
  onLampClick: (i: number) => void;
}) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 1280 720" className="absolute inset-0 z-[5] h-full w-full select-none" pointerEvents="none">
      {LAMPS.map((l, i) => (
        <LampShape
          key={`lamp-${i}`}
          lamp={l}
          index={i}
          uid={uid}
          flicker={flickerIndex === i}
          flickerKey={flickerKey}
          onClick={() => onLampClick(i)}
        />
      ))}
    </svg>
  );
}
