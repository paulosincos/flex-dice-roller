/** A long press of a finger, which Obsidian does not give for what a plugin draws. */

/** How long the finger stays, in milliseconds. */
const HOLD = 500;
/** How far it can move, in pixels: more than this is a scroll. */
const SLACK = 10;

/** Runs `held` when a finger stays on `el`. The tap that ends the press is not a click, and opens no menu of the system. */
export function onLongPress(el: HTMLElement, held: () => void): void {
  let timer: number | null = null;
  let start = { x: 0, y: 0 };
  /** The press was used: what the system sends after it is not for the roll. */
  let used = false;
  let touching = false;
  const stop = () => {
    if (timer !== null) el.win.clearTimeout(timer);
    timer = null;
  };
  el.addEventListener('pointerdown', (e) => {
    used = false;
    touching = e.pointerType !== 'mouse';
    if (!touching || !e.isPrimary) return;
    start = { x: e.clientX, y: e.clientY };
    stop();
    timer = el.win.setTimeout(() => {
      timer = null;
      used = true;
      held();
    }, HOLD);
  });
  el.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLACK) stop();
  });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.addEventListener(end, stop);
  // What opened is under the finger now: without this, the finger that goes up is a click on it.
  el.addEventListener('touchend', (e) => used && e.preventDefault(), { passive: false });
  el.addEventListener(
    'click',
    (e) => {
      if (!used) return;
      used = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true },
  );
  el.addEventListener(
    'contextmenu',
    (e) => {
      if (!touching) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { capture: true },
  );
}
