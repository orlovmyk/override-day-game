/** Wall board: one tile per modifier, lit once unlocked. */
export function UnlockBoardSvg({ cells, all }: { cells: boolean[]; all: boolean }) {
  const rows = Math.max(1, Math.ceil(cells.length / 5));
  const panelH = rows * 52 + 28;
  const h = panelH + 28;
  const lit = all ? "#34D399" : "#D4A024";
  return (
    <svg viewBox={`0 0 320 ${h}`} className="block h-auto w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ub-frame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#454B52" />
          <stop offset="50%" stopColor="#353A40" />
          <stop offset="100%" stopColor="#262A30" />
        </linearGradient>
        <linearGradient id="ub-recess" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1D2126" />
          <stop offset="100%" stopColor="#252A30" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="318" height={h - 2} rx="8" fill="url(#ub-frame)" stroke="#15181C" strokeWidth="2" />
      <line x1="10" y1="3.2" x2="310" y2="3.2" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.28" />
      <line x1="10" y1={h - 3} x2="310" y2={h - 3} stroke="#15181C" strokeWidth="1.6" strokeOpacity="0.8" />
      {[
        [10, 10],
        [310, 10],
        [10, h - 10],
        [310, h - 10],
      ].map(([sx, sy]) => (
        <g key={`${sx}-${sy}`}>
          <circle cx={sx} cy={sy} r="4" fill="#868E96" stroke="#15181C" strokeWidth="1.2" />
          <line x1={sx - 2.4} y1={sy + 0.6} x2={sx + 2.4} y2={sy - 0.6} stroke="#555B62" strokeWidth="1.1" />
        </g>
      ))}
      <rect x="16" y="14" width="288" height={panelH} rx="3" fill="url(#ub-recess)" stroke="#15181C" strokeWidth="1.4" />
      <line x1="18" y1="15.4" x2="302" y2="15.4" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.08" />
      {cells.map((on, i) => {
        const x = 34 + (i % 5) * 52;
        const y = 32 + Math.floor(i / 5) * 52;
        return (
          <g key={i}>
            <rect x={x} y={y} width="44" height="44" rx="2" fill={on ? lit : "#3B4046"} stroke={on ? "#15181C" : "#2B3036"} strokeWidth="1.4" />
            {on ? (
              <line x1={x + 3} y1={y + 2.2} x2={x + 41} y2={y + 2.2} stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.3" />
            ) : (
              <rect x={x + 2} y={y + 2} width="40" height="40" fill="none" stroke="#15181C" strokeWidth="1.2" strokeOpacity="0.5" />
            )}
          </g>
        );
      })}
    </svg>
  );
}
