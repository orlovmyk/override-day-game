import { tr } from "../game/i18n";

/** Green tint plus "SOLVED" stamp over a solved puzzle modal (as in ShiftView); the dialog box must be `relative`. */
export function SolvedStamp() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <div className="absolute inset-0 bg-[rgba(47,125,91,0.28)]" />
      <div className="absolute inset-0 border-2 border-[#52b788]" />
      <span className="stamp-slam absolute left-1/2 top-1/2 whitespace-nowrap border-4 border-[#52b788] bg-[#14171a]/80 px-4 py-2 font-mono text-2xl font-black tracking-widest text-[#52b788]">
        {tr("РЕШЕНО", "SOLVED")}
      </span>
    </div>
  );
}

/** Applied to the interactive body of a solved modal: inert for pointer, focus and AT, dimmed buttons. */
export const SOLVED_BODY = "contents [&_button]:!opacity-50";
