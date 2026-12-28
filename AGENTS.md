# AGENTS.md — ms-override-day rules

Standalone, API-free Act 1 (`OFFICE`) roguelike SPA. UI copy is Russian, dry corporate tone. No backend, auth or WebSockets; progress lives in `localStorage` (`exitform_roguelike_v2`).

## UI rule: never change view height during interaction (strict)
Every puzzle and modal keeps a constant view height (and width) across all interactive states: idle, clicking, mistakes and notices, step or round transitions, cover or panel removal, faults, and solved.
- Reserve fixed-height slots for status, error and notice lines (render `notice || "\u00A0"`), buttons and panels; never mount or unmount blocks that shift layout.
- Use overlays (`absolute inset-0` inside a fixed-height parent) for stamps, covers, fault panels and solved banners.
- Keep inactive buttons mounted (disabled, dimmed or `invisible`) instead of removing them.
- Use `whitespace-nowrap`, `tabular-nums` and fixed widths on dynamic values (timers, counters, fuse, credits) so text never wraps.
- Variable-length content goes in fixed-height blocks with `overflow-y-auto`.
- Must hold on a 390px mobile viewport, with no horizontal overflow.

## Other standing UI rules
- Flat 2D only: no CSS 3D transforms (rotateX/rotateY/perspective), no backdrop-filter, no CSS zoom.
- Removable/falling parts (detached plates, peeled seals, unscrewed covers, `trash-bin.svg`) have `box-shadow: none` and `filter: none`.

## Number rule
Puzzle prompts and boards use only single digits 1–9 with no duplicates. Exceptions: the `MM:SS` clock and shop prices/balances.

## Scope
Act 1 only. Act 2/3/4, other rooms and any backend are out of scope. Never touch `../ms-exitform-spa` (read-only asset source).
