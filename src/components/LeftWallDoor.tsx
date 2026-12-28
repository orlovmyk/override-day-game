const T0 = 0.18;
const T1 = 0.78;
const V_TOP = 0.725;
const TI0 = 0.225;
const TI1 = 0.735;
const VI_TOP = 0.692;
const LC0 = "#A8AEB4";
const LC1 = "#8E959C";

type Pt = [number, number];

function wallPt(t: number, v: number): Pt {
  const x = 240 * t;
  const yFloor = 610 - 90 * t;
  const yCeil = 136 * t;
  return [x, yFloor - v * (yFloor - yCeil)];
}

function recessDepth(t: number): number {
  return 0.045 * (610 - 226 * t);
}

function leafPt(t: number, v: number): Pt {
  const [x, y] = wallPt(t, v);
  return [x - recessDepth(t), y];
}

const pts = (list: Pt[]) => list.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

const w = wallPt;
const l = leafPt;
const tMid = (TI0 + TI1) / 2;

const casing = pts([w(T0, 0), w(T0, V_TOP), w(T1, V_TOP), w(T1, 0)]);
const bevel = pts([w(T0 + 0.012, 0), w(T0 + 0.012, V_TOP - 0.012), w(T1 - 0.012, V_TOP - 0.012), w(T1 - 0.012, 0)]);
const opening = pts([w(TI0, 0), w(TI0, VI_TOP), w(TI1, VI_TOP), w(TI1, 0)]);
const leafA = pts([l(TI0, VI_TOP), l(tMid, VI_TOP), l(tMid, 0), l(TI0, 0)]);
const leafB = pts([l(tMid, VI_TOP), l(TI1, VI_TOP), l(TI1, 0), l(tMid, 0)]);
const soffit = pts([w(TI0, VI_TOP), w(TI1, VI_TOP), l(TI1, VI_TOP), l(TI0, VI_TOP)]);
const jamb = pts([w(TI1, VI_TOP), l(TI1, VI_TOP), l(TI1, 0), w(TI1, 0)]);
const splitLine = pts([l(tMid, 0), l(tMid, VI_TOP)]);
const splitHighlight = pts([l(tMid + 0.006, 0), l(tMid + 0.006, VI_TOP)]);
const topLine = pts([l(TI0, VI_TOP - 0.01), l(TI1, VI_TOP - 0.01)]);

export function LeftWallDoor() {
  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="lwd-casing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2B3036" />
          <stop offset="1" stopColor="#1F2429" />
        </linearGradient>
        <linearGradient id="lwd-leafA" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={LC0} />
          <stop offset="1" stopColor={LC1} />
        </linearGradient>
        <linearGradient id="lwd-leafB" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={LC1} />
          <stop offset="1" stopColor={LC0} />
        </linearGradient>
        <linearGradient id="lwd-jamb" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2A3037" />
          <stop offset="1" stopColor="#1B1F24" />
        </linearGradient>
        <clipPath id="lwd-clip">
          <polygon points={opening} />
        </clipPath>
      </defs>
      <polygon points={casing} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={5} strokeLinejoin="miter" />
      <polygon points={casing} fill="url(#lwd-casing)" stroke="#16191D" strokeWidth={1.2} strokeLinejoin="miter" />
      <polyline points={bevel} fill="none" stroke="#4B525B" strokeOpacity={0.45} strokeWidth={1} />
      <g clipPath="url(#lwd-clip)">
        <polygon points={opening} fill="#181C21" />
        <polygon points={leafA} fill="url(#lwd-leafA)" />
        <polygon points={leafB} fill="url(#lwd-leafB)" />
        <polyline points={splitLine} fill="none" stroke="#15181C" strokeWidth={2.2} />
        <polyline points={splitHighlight} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={0.8} />
        <polyline points={topLine} fill="none" stroke="#23282D" strokeWidth={1.5} />
        <polygon points={soffit} fill="#181C21" />
        <polygon points={jamb} fill="url(#lwd-jamb)" />
      </g>
    </svg>
  );
}
