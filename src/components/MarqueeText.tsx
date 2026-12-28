import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

const GAP_PX = 40;
const SPEED_PX_PER_S = 36;

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

export function MarqueeText({ text, className }: { text: string; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const measure = () => {
      if (containerRef.current) setContainerWidth(containerRef.current.clientWidth);
      if (measureRef.current) setTextWidth(measureRef.current.getBoundingClientRect().width);
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) measure();
    });
    return () => {
      cancelled = true;
      ro?.disconnect();
    };
  }, [text]);

  const overflows = textWidth > containerWidth + 1;
  const shift = textWidth + GAP_PX;
  const trackStyle = {
    "--marquee-shift": `-${shift}px`,
    "--marquee-duration": `${shift / SPEED_PX_PER_S}s`,
  } as CSSProperties;

  let content;
  if (!overflows) {
    content = <span className="block w-full text-center">{text}</span>;
  } else if (reduced) {
    content = <span className="block w-full truncate text-left">{text}</span>;
  } else {
    content = (
      <div className="marquee-track inline-flex shrink-0 whitespace-nowrap will-change-transform" style={trackStyle}>
        <span style={{ paddingRight: `${GAP_PX}px` }}>{text}</span>
        <span aria-hidden="true">{text}</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative flex h-full w-full min-w-0 max-w-full items-center overflow-hidden whitespace-nowrap ${className ?? ""}`}
      style={{ clipPath: "inset(0)", contain: "layout paint" }}
    >
      <span ref={measureRef} aria-hidden="true" className="invisible absolute left-0 top-0 whitespace-nowrap">
        {text}
      </span>
      {content}
    </div>
  );
}
