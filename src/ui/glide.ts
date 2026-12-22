/**
 * Where a scroll that ended between the film (0) and the movements (`top`) should go on to; null leaves it alone.
 * `from` is where the page last rested. The smallest move is enough, and the page never springs back.
 */
export function goal(from: number, y: number, top: number): number | null {
  if (y < 2 || y > top - 2) return null;
  if (from > top + 2) return y > top / 2 ? top : 0; // coming up from the long page
  return y > from ? top : 0;
}

/** Carries a scroll on to the next screen once the visitor's own movement has ended. */
export function glide(active: () => boolean, top: () => number) {
  let from = scrollY, touching = false, timer = 0;
  const end = () => {
    if (touching || !active()) { from = scrollY; return; }
    const to = goal(from, scrollY, top()); from = scrollY;
    // Counts as arrived at once, so that turning back halfway leads back.
    if (to !== null) { from = to; scrollTo({ top: to, behavior: 'smooth' }); }
  };
  if ('onscrollend' in (window as object)) addEventListener('scrollend', end);
  else {
    const wait = () => { clearTimeout(timer); timer = setTimeout(end, 180); };
    addEventListener('scroll', wait, { passive: true });
    for (const [name, on] of [['touchstart', true], ['touchend', false], ['touchcancel', false]] as const) addEventListener(name, () => { touching = on; if (!on) wait(); }, { passive: true });
  }
}
