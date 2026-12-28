const SEGS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
  A: "abcefg",
  b: "cdefg",
  C: "adef",
  d: "bcdeg",
  E: "adefg",
  F: "aefg",
  L: "def",
  I: "ef",
  S: "afgcd",
  " ": "",
};

const RECTS: Record<string, [number, number, number, number]> = {
  a: [1.5, 0, 7, 2],
  b: [8, 1.5, 2, 7],
  c: [8, 9.5, 2, 7],
  d: [1.5, 16, 7, 2],
  e: [0, 9.5, 2, 7],
  f: [0, 1.5, 2, 7],
  g: [1.5, 8, 7, 2],
};

interface Props {
  text: string;
  height: number;
  on?: string;
  off?: string;
  gap?: number;
}

/** Flat 2D 7-segment readout. Unlit segments are drawn in `off`. */
export function SevenSeg({ text, height, on = "#3dff9a", off = "#16362f", gap = 3 }: Props) {
  const w = (height * 10) / 18;
  return (
    <span className="inline-flex items-center whitespace-nowrap" aria-label={text}>
      {text.split("").map((ch, i) => {
        if (ch === ":") {
          return (
            <svg key={i} width={height * 0.22} height={height} style={{ marginLeft: i === 0 ? 0 : gap }} viewBox="0 0 4 18" aria-hidden>
              <rect x="1" y="4.5" width="2.4" height="2.4" fill={on} />
              <rect x="1" y="11.1" width="2.4" height="2.4" fill={on} />
            </svg>
          );
        }
        if (ch === ".") {
          return (
            <svg key={i} width={height * 0.2} height={height} style={{ marginLeft: i === 0 ? 0 : gap }} viewBox="0 0 4 18" aria-hidden>
              <rect x="1" y="15.6" width="2.4" height="2.4" fill={on} />
            </svg>
          );
        }
        const lit = SEGS[ch] ?? "";
        return (
          <svg key={i} width={w} height={height} style={{ marginLeft: i === 0 ? 0 : gap }} viewBox="0 0 10 18" aria-hidden>
            {Object.entries(RECTS).map(([k, [x, y, rw, rh]]) => (
              <rect key={k} x={x} y={y} width={rw} height={rh} fill={lit.includes(k) ? on : off} />
            ))}
          </svg>
        );
      })}
    </span>
  );
}
