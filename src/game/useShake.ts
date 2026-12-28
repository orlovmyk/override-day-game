import { useCallback, useEffect, useRef, useState } from "react";

/** Returns a class for the screen root and a trigger; re-triggering restarts the CSS animation. */
export function useShake(): [string, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const shake = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    setOn(false);
    raf.current = requestAnimationFrame(() => {
      setOn(true);
      timer.current = window.setTimeout(() => setOn(false), 320);
    });
  }, []);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (raf.current !== null) cancelAnimationFrame(raf.current);
  }, []);
  return [on ? "screen-shake" : "", shake];
}
