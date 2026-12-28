import { useId } from "react";

const GL = { x: 34, y: 34, w: 444, h: 230 };
const GROUND = GL.y + GL.h;

function lcg(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

type Tower = { x: number; w: number; h: number; antenna: number };

function buildSkyline(seed: number, minW: number, maxW: number, minH: number, maxH: number): Tower[] {
  const r = lcg(seed);
  const out: Tower[] = [];
  let x = GL.x - 6;
  while (x < GL.x + GL.w) {
    const w = minW + r() * (maxW - minW);
    const h = minH + r() * (maxH - minH);
    out.push({ x, w, h, antenna: r() < 0.28 ? 10 + r() * 16 : 0 });
    x += w + r() * 3;
  }
  return out;
}

const FAR = buildSkyline(7, 22, 44, 60, 128);
const NEAR = buildSkyline(23, 26, 56, 34, 96);

const NEAR_LIGHTS = NEAR.flatMap((t) => {
  const r = lcg(Math.floor(t.x * 13) + 5);
  const dots: { x: number; y: number; warm: boolean }[] = [];
  const count = Math.floor(r() * 4);
  for (let i = 0; i < count; i += 1) {
    dots.push({ x: t.x + 4 + r() * Math.max(2, t.w - 9), y: GROUND - t.h + 8 + r() * Math.max(2, t.h - 16), warm: r() < 0.65 });
  }
  return dots;
});

const FAR_LIGHTS = FAR.flatMap((t) => {
  const r = lcg(Math.floor(t.x * 7) + 11);
  return r() < 0.5 ? [{ x: t.x + 3 + r() * Math.max(2, t.w - 7), y: GROUND - t.h + 8 + r() * Math.max(2, t.h - 16), warm: r() < 0.4 }] : [];
});

const BLINKERS = [...FAR, ...NEAR].filter((t) => t.antenna > 0).slice(0, 5);

// Streaks span two tile heights so a translate of one tile loops seamlessly.
function buildRain(seed: number, count: number, len: number, tile: number) {
  const r = lcg(seed);
  return Array.from({ length: count }, () => {
    const x = GL.x - 40 + r() * (GL.w + 80);
    const y = r() * tile;
    return { x, y, len: len * (0.7 + r() * 0.6) };
  });
}
const RAIN_TILE_A = 160;
const RAIN_TILE_B = 230;
const RAIN_A = buildRain(3, 46, 16, RAIN_TILE_A);
const RAIN_B = buildRain(9, 30, 26, RAIN_TILE_B);

const SLANT = 0.22;

function RainLayer({ drops, tile, className, opacity, width }: { drops: ReturnType<typeof buildRain>; tile: number; className: string; opacity: number; width: number }) {
  return (
    <g className={className} style={{ ["--rain-tile" as string]: `${tile}px` }} stroke="#bfe3ff" strokeOpacity={opacity} strokeWidth={width} strokeLinecap="round">
      {[0, -tile].flatMap((dy) => drops.map((d, i) => <line key={`${dy}-${i}`} x1={d.x + dy * SLANT} y1={d.y + dy} x2={d.x + dy * SLANT + d.len * SLANT} y2={d.y + dy + d.len} />))}
    </g>
  );
}

export function OfficeWindow({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `ow-${uid}-${n}`;
  const mullionsX = [GL.x + GL.w / 3, GL.x + (GL.w * 2) / 3];
  const mullionY = GL.y + GL.h / 2;
  const blindsH = 40;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 312"
      preserveAspectRatio="xMidYMid meet"
      className={className ?? "pointer-events-none absolute inset-0 h-full w-full select-none"}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a121d" />
          <stop offset="55%" stopColor="#132234" />
          <stop offset="100%" stopColor="#1b2f43" />
        </linearGradient>
        <linearGradient id={id("haze")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5f9bbd" stopOpacity="0" />
          <stop offset="100%" stopColor="#d49a5a" stopOpacity="0.32" />
        </linearGradient>
        <linearGradient id={id("alu")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a424b" />
          <stop offset="100%" stopColor="#222830" />
        </linearGradient>
        <linearGradient id={id("sill")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c4c9ce" />
          <stop offset="100%" stopColor="#8e969e" />
        </linearGradient>
        <linearGradient id={id("sillShadow")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0b0f14" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0b0f14" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("slat")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#aab2ba" />
          <stop offset="100%" stopColor="#6f7882" />
        </linearGradient>
        <linearGradient id={id("sheen")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="45%" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id("glass")}>
          <rect x={GL.x} y={GL.y} width={GL.w} height={GL.h} />
        </clipPath>
      </defs>

      <rect x="14" y="296" width="484" height="14" rx="3" fill={`url(#${id("sillShadow")})`} />
      <rect x="10" y="10" width="492" height="272" rx="4" fill="#15191e" stroke="#0b0d10" strokeWidth="2" />
      <line x1="14" y1="12.5" x2="498" y2="12.5" stroke="#fff" strokeOpacity="0.12" />
      <rect x="20" y="20" width="472" height="254" fill={`url(#${id("alu")})`} stroke="#0f1215" strokeWidth="1.2" />
      <rect x="28" y="28" width="456" height="242" fill="#0f1317" />

      <g clipPath={`url(#${id("glass")})`}>
        <rect x={GL.x} y={GL.y} width={GL.w} height={GL.h} fill={`url(#${id("sky")})`} />
        <rect x={GL.x} y={GROUND - 90} width={GL.w} height="90" fill={`url(#${id("haze")})`} />

        <g fill="#1d3247" fillOpacity="0.95">
          {FAR.map((t, i) => (
            <g key={`f${i}`}>
              <rect x={t.x} y={GROUND - t.h} width={t.w} height={t.h} />
              {t.antenna > 0 && <rect x={t.x + t.w / 2 - 0.6} y={GROUND - t.h - t.antenna} width="1.2" height={t.antenna} />}
            </g>
          ))}
        </g>
        {FAR_LIGHTS.map((d, i) => (
          <rect key={`fl${i}`} x={d.x} y={d.y} width="2" height="2.4" fill={d.warm ? "#f2b45f" : "#6fd6e8"} fillOpacity="0.55" />
        ))}

        <g fill="#0a1119">
          {NEAR.map((t, i) => (
            <g key={`n${i}`}>
              <rect x={t.x} y={GROUND - t.h} width={t.w} height={t.h} />
              {t.antenna > 0 && <rect x={t.x + t.w / 2 - 0.6} y={GROUND - t.h - t.antenna} width="1.2" height={t.antenna} />}
            </g>
          ))}
        </g>
        {NEAR_LIGHTS.map((d, i) => (
          <rect key={`nl${i}`} x={d.x} y={d.y} width="2.4" height="2.8" fill={d.warm ? "#ffc069" : "#7fe3f2"} fillOpacity="0.85" />
        ))}

        {BLINKERS.map((t, i) => (
          <circle key={`b${i}`} className="office-window-blinker" style={{ animationDelay: `${(i * 0.7).toFixed(1)}s` }} cx={t.x + t.w / 2} cy={GROUND - t.h - t.antenna} r="1.8" fill="#ff3b3b" />
        ))}

        <RainLayer drops={RAIN_A} tile={RAIN_TILE_A} className="office-window-rain-a" opacity={0.28} width={0.9} />
        <RainLayer drops={RAIN_B} tile={RAIN_TILE_B} className="office-window-rain-b" opacity={0.42} width={1.3} />

        <rect x={GL.x} y={GL.y} width={GL.w} height={GL.h} fill={`url(#${id("sheen")})`} />
        <polygon points={`${GL.x + 60},${GL.y} ${GL.x + 120},${GL.y} ${GL.x + 40},${GL.y + GL.h} ${GL.x - 20},${GL.y + GL.h}`} fill="#fff" fillOpacity="0.035" />

        {mullionsX.map((x) => (
          <rect key={x} x={x - 2} y={GL.y} width="4" height={GL.h} fill="#1b2128" />
        ))}
        <rect x={GL.x} y={mullionY - 2} width={GL.w} height="4" fill="#1b2128" />

        <g>
          <rect x={GL.x} y={GL.y} width={GL.w} height={blindsH} fill="#1a1f25" />
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} x={GL.x} y={GL.y + 1 + i * 5.6} width={GL.w} height="4.2" fill={`url(#${id("slat")})`} />
          ))}
          <rect x={GL.x} y={GL.y + blindsH} width={GL.w} height="3" fill="#59616a" />
        </g>
      </g>

      <rect x={GL.x - 0.5} y={GL.y - 0.5} width={GL.w + 1} height={GL.h + 1} fill="none" stroke="#06080a" strokeOpacity="0.8" />

      <rect x="4" y="274" width="504" height="14" rx="2" fill={`url(#${id("sill")})`} stroke="#4b535b" strokeWidth="1" />
      <line x1="6" y1="275.5" x2="506" y2="275.5" stroke="#fff" strokeOpacity="0.35" />
    </svg>
  );
}

export function isWindowSprite(src: string | undefined): boolean {
  return !!src && src.includes("/props/window-");
}
