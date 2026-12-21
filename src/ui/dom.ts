type Child = Node | string | null | undefined;
/** Tiny element helper: el('button.main', { onclick }, 'Kur'). */
export function el<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, props: Record<string, unknown> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const [tag, ...cls] = spec.split('.');
  const e = document.createElement(tag as K);
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on') || k in e && !k.includes('-')) (e as unknown as Record<string, unknown>)[k] = v;
    else e.setAttribute(k, String(v));
  }
  e.append(...kids.filter((c): c is Node | string => c != null));
  return e;
}
/** Runs `down` while the button is held by pointer or keyboard. */
export function hold(b: HTMLButtonElement, down: () => void, up: () => void) {
  let on = false;
  const start = () => { if (!on && !b.disabled) { on = true; down(); } }, end = () => { if (on) { on = false; up(); } };
  b.addEventListener('pointerdown', (e) => { if (e.button === 0) { b.setPointerCapture(e.pointerId); start(); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(t, end);
  b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } });
  b.addEventListener('keyup', end);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
