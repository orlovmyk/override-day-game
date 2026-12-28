import { useId, type ReactElement } from "react";

export type TvFit = "slice" | "meet";

const svgProps = (fit: TvFit) =>
  ({
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: "0 0 160 90",
    preserveAspectRatio: fit === "meet" ? "xMidYMid meet" : "xMidYMid slice",
    className: "block h-full w-full",
  }) as const;

interface ChannelProps {
  fit?: TvFit;
}

const MONO = "ui-monospace, Menlo, Consolas, monospace";

/** CH 03: emergency override keypad hint (ported from the old game's FoundedInChannel). */
export function OverrideHintChannel({ fit = "slice" }: ChannelProps): ReactElement {
  const clipId = `tv-override-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const topKeys = [
    { x: 19, t: "7" },
    { x: 63, t: "8" },
    { x: 107, t: "9" },
  ];
  return (
    <svg {...svgProps(fit)}>
      <rect width="160" height="90" fill="#0b1427" />
      <text x="6" y="10" fontFamily={MONO} fontSize="7.5" fontWeight="bold" fill="#ffb347" letterSpacing="0.8">
        SERVICE MODE
      </text>
      <line x1="0" x2="160" y1="14" y2="14" stroke="#ffb347" strokeOpacity="0.5" strokeWidth="0.6" />
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="30" width="160" height="15" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {topKeys.map((k) => (
          <g key={k.t}>
            <rect x={k.x} y="15" width="34" height="30" rx="3" fill="#25292d" stroke="#3e444c" strokeWidth="1.5" />
            <text x={k.x + 17} y="36" textAnchor="middle" fontFamily={MONO} fontSize="16" fontWeight="bold" fill="#e8eae9" fillOpacity="0.35">
              {k.t}
            </text>
          </g>
        ))}
      </g>
      <g className="tv-override-tap">
        <rect x="19" y="50" width="34" height="30" rx="3" fill="#3a2410" stroke="#ffb347" strokeWidth="2" />
        <path d="M30 59 L42 71 M42 59 L30 71" stroke="#ffb347" strokeWidth="3" strokeLinecap="round" />
      </g>
      <rect x="63" y="50" width="34" height="30" rx="3" fill="#25292d" stroke="#3e444c" strokeWidth="1.5" />
      <text x="80" y="71" textAnchor="middle" fontFamily={MONO} fontSize="16" fontWeight="bold" fill="#e8eae9" fillOpacity="0.7">
        0
      </text>
      <rect x="107" y="50" width="34" height="30" rx="3" fill="#3a2a14" stroke="#f59e0b" strokeOpacity="0.7" strokeWidth="1.5" />
      <text x="124" y="71" textAnchor="middle" fontFamily={MONO} fontSize="16" fontWeight="bold" fill="#fcd34d">
        ↵
      </text>
    </svg>
  );
}

/** CH 01: MEGADROP -99% financial news. */
export function MegadropChannel({ fit = "slice" }: ChannelProps): ReactElement {
  const gridX = [20, 40, 60, 80, 100, 120, 140];
  const gridY = [30, 44, 58, 72];
  return (
    <svg {...svgProps(fit)}>
      <rect width="160" height="90" fill="#0a1226" />
      {gridX.map((x) => (
        <line key={x} x1={x} y1="16" x2={x} y2="90" stroke="#1d2c52" strokeWidth="0.5" />
      ))}
      {gridY.map((y) => (
        <line key={y} x1="0" y1={y} x2="160" y2={y} stroke="#1d2c52" strokeWidth="0.5" />
      ))}
      <rect x="0" y="0" width="160" height="14" fill="#c8202a" />
      <text x="6" y="11" fontFamily={MONO} fontSize="10" fontWeight="bold" fill="#ffffff" letterSpacing="1">
        MEGADROP
      </text>
      <text x="154" y="10" textAnchor="end" fontFamily={MONO} fontSize="5" fontWeight="bold" fill="#ffd0d0">
        ▼ MDRP
      </text>
      <path className="tv-md-area" d="M0 66 L16 62 L30 56 L44 50 L58 44 L70 38 L80 36 L84 90 L84 96 L0 96 Z" fill="#c8202a" fillOpacity="0.12" />
      <path
        className="tv-md-climb"
        pathLength={1}
        d="M0 70 L10 66 L16 68 L26 60 L32 62 L42 54 L48 56 L58 46 L64 48 L72 40 L76 41 L80 36"
        fill="none"
        stroke="#3dff7a"
        strokeWidth="2.2"
        strokeLinejoin="miter"
      />
      <text className="tv-md-up" x="8" y="30" fontFamily={MONO} fontSize="7" fontWeight="bold" fill="#3dff7a" fillOpacity="0.8">
        +42%
      </text>
      <path
        className="tv-md-plunge"
        pathLength={1}
        d="M80 36 L84 100"
        fill="none"
        stroke="#ff3b3b"
        strokeWidth="2.6"
        strokeLinejoin="miter"
      />
      <g className="tv-md-badge">
        <circle cx="80" cy="36" r="2.4" fill="#ffffff" />
        <rect x="92" y="28" width="58" height="22" fill="#c8202a" stroke="#ffffff" strokeWidth="1" />
        <text x="121" y="45" textAnchor="middle" fontFamily={MONO} fontSize="16" fontWeight="bold" fill="#ffffff">
          -99%
        </text>
      </g>
      <rect className="tv-md-flash" width="160" height="90" fill="#ff1a1a" />
      <text x="6" y="86" fontFamily={MONO} fontSize="5.5" fontWeight="bold" fill="#ff8a8a" letterSpacing="0.5">
        CH-01 · LIVE
      </text>
      <circle cx="58" cy="84" r="1.6" fill="#ff3b3b" />
    </svg>
  );
}

function Chip({ x, y, r, main, edge }: { x: number; y: number; r: number; main: string; edge: string }): ReactElement {
  const circ = 2 * Math.PI * (r * 0.86);
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={main} stroke="#0b0b0b" strokeWidth="1" />
      <circle cx={x} cy={y} r={r * 0.86} fill="none" stroke={edge} strokeWidth={r * 0.28} strokeDasharray={`${circ / 16} ${circ / 16}`} />
      <circle cx={x} cy={y} r={r * 0.6} fill={main} stroke={edge} strokeWidth="0.8" />
      <circle cx={x} cy={y} r={r * 0.32} fill="none" stroke={edge} strokeWidth="0.6" />
    </g>
  );
}

function JokerCard({ x, y, rot }: { x: number; y: number; rot: number }): ReactElement {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x="-17" y="-24" width="34" height="48" rx="3" fill="#f4ecd8" stroke="#0b0b0b" strokeWidth="1" />
      <rect x="-14.5" y="-21.5" width="29" height="43" rx="2" fill="none" stroke="#7b3fa0" strokeWidth="0.8" />
      <path d="M-11 -4 L-13 -17 L-6 -10 L0 -20 L6 -10 L13 -17 L11 -4 Z" fill="#7b3fa0" stroke="#0b0b0b" strokeWidth="0.8" />
      <circle cx="-13" cy="-17" r="1.8" fill="#e3a812" />
      <circle cx="0" cy="-20" r="1.8" fill="#e3a812" />
      <circle cx="13" cy="-17" r="1.8" fill="#e3a812" />
      <circle cx="0" cy="3" r="10" fill="#f7d9b0" stroke="#0b0b0b" strokeWidth="0.8" />
      <circle cx="-4" cy="0" r="1.4" fill="#0b0b0b" />
      <circle cx="4" cy="0" r="1.4" fill="#0b0b0b" />
      <path d="M-6 5 Q0 12 6 5" fill="#ffffff" stroke="#0b0b0b" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M-3 7.5 L-3 9.5 M0 8 L0 10 M3 7.5 L3 9.5" stroke="#0b0b0b" strokeWidth="0.5" />
      <text x="-13" y="-6" fontFamily={MONO} fontSize="4" fontWeight="bold" fill="#c8202a">
        J
      </text>
      <text x="0" y="20" textAnchor="middle" fontFamily={MONO} fontSize="4" fontWeight="bold" fill="#7b3fa0">
        MULT
      </text>
    </g>
  );
}

/** CH 02: STOP GAMBLING ADDICTION PSA. */
export function GamblingPsaChannel({ fit = "slice" }: ChannelProps): ReactElement {
  return (
    <svg {...svgProps(fit)}>
      <rect width="160" height="90" fill="#10281c" />
      <rect x="0" y="0" width="160" height="16" fill="#c8202a" />
      <rect x="0" y="16" width="160" height="2" fill="#f4ecd8" />
      <text x="80" y="11.5" textAnchor="middle" fontFamily={MONO} fontSize="8.2" fontWeight="bold" fill="#ffffff" letterSpacing="0.3">
        STOP GAMBLING ADDICTION
      </text>
      <JokerCard x={112} y={53} rot={9} />
      <JokerCard x={92} y={56} rot={-8} />
      <Chip x={22} y={68} r={13} main="#c8202a" edge="#ffffff" />
      <Chip x={46} y={74} r={11} main="#1f4fb4" edge="#ffffff" />
      <Chip x={30} y={46} r={11} main="#1b1b1b" edge="#e3a812" />
      <Chip x={52} y={52} r={9} main="#e3a812" edge="#1b1b1b" />
      <rect x="0" y="80" width="160" height="10" fill="#0b0b0b" />
      <text x="80" y="87" textAnchor="middle" fontFamily={MONO} fontSize="5.2" fontWeight="bold" fill="#e3a812" letterSpacing="0.4">
        CH 02 · CHIPS · MULT · ALL IN
      </text>
    </svg>
  );
}

export interface TvChannel {
  id: number;
  label: string;
  Component: (props: ChannelProps) => ReactElement;
}

export const TV_CHANNELS: TvChannel[] = [
  { id: 1, label: "CH 01", Component: MegadropChannel },
  { id: 2, label: "CH 02", Component: GamblingPsaChannel },
  { id: 3, label: "CH 03", Component: OverrideHintChannel },
];

const OVERLAY =
  "repeating-linear-gradient(to bottom, rgba(0,0,0,0.18) 0, rgba(0,0,0,0.18) 1px, transparent 1px, transparent 3px), radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.3) 100%)";

export function TvScreen({
  channel,
  flash = false,
  fit = "slice",
}: {
  channel: number;
  flash?: boolean;
  fit?: TvFit;
}): ReactElement {
  const ch = TV_CHANNELS[((channel % TV_CHANNELS.length) + TV_CHANNELS.length) % TV_CHANNELS.length];
  return (
    <div className="relative h-full w-full overflow-hidden bg-black" style={{ boxShadow: "none", filter: "none" }}>
      <ch.Component fit={fit} />
      <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: OVERLAY }} />
      {flash && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundColor: "#9aa0a6",
            backgroundImage:
              "repeating-linear-gradient(to bottom, #2b2f33 0, #2b2f33 2px, #c9cdd1 2px, #c9cdd1 4px), repeating-linear-gradient(to right, rgba(0,0,0,0.35) 0, rgba(0,0,0,0.35) 3px, transparent 3px, transparent 7px)",
          }}
        />
      )}
    </div>
  );
}
