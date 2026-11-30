/**
 * The hero: the ledger drum, its as-of clock and its transport.
 * The words are HTML on a plate laid over the drum's front face. The drum
 * (three.js) loads after first paint; until then the plate and a quiet paper
 * ground stand in. Rewind rolls the books back and freezes the clock at that
 * date; Now returns to the live books; Run plays forward to now.
 */
import { prefersReducedMotion } from '../lib/prefers';
import type { Drum } from './drum-gl';

const ET = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const D8 = new Intl.DateTimeFormat('en-US', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

export function initDrum(root: HTMLElement): void {
  const stage = root.querySelector<HTMLElement>('.dr__stage');
  const cv = root.querySelector<HTMLCanvasElement>('.dr__cv');
  const plateEl = root.querySelector<HTMLElement>('.dr__plate');
  const clock = root.querySelector<HTMLElement>('[data-drum-clock]');
  if (!stage || !cv) return;
  const reduced = prefersReducedMotion();
  const exporting = new URLSearchParams(location.search).has('drumexport');
  let drum: Drum | null = null;
  let back = 0, target = 0, raf = 0, live = true;

  const fmtLive = (): string => {
    const p = Object.fromEntries(ET.formatToParts(new Date()).map((x) => [x.type, x.value]));
    return `As of ${p['weekday']} ${p['day']} ${p['month']} ${p['year']} · ${p['hour']}:${p['minute']}:${p['second']} ET`;
  };
  const paintClock = (): void => {
    if (!clock) return;
    if (live && Math.round(back) === 0) { clock.textContent = fmtLive(); root.classList.remove('is-back'); return; }
    const d = drum ? drum.asOf() : new Date(Date.now() - Math.round(back) * 86400000);
    clock.textContent = `As of ${D8.format(d).replace(/,/g, '')} · close · T − ${Math.round(back)} days`;
    root.classList.add('is-back');
  };
  setInterval(paintClock, 1000);
  paintClock();

  const frame = (): void => {
    raf = 0;
    const d = target - back;
    back = Math.abs(d) < 0.01 ? target : back + d * (reduced ? 1 : 0.14);
    if (drum) { drum.setBack(back); drum.render(); }
    paintClock();
    if (back !== target) raf = requestAnimationFrame(frame);
  };
  const go = (t: number): void => { target = Math.max(0, Math.min(3650, t)); live = target === 0; if (!raf) raf = requestAnimationFrame(frame); };

  const size = (): void => {
    if (!drum) return;
    const r = stage.getBoundingClientRect();
    drum.resize(r.width, r.height, plateEl ? plateEl.offsetHeight + 28 : 0);
    drum.render();
  };

  // transport
  root.querySelector('[data-tx="rew"]')?.addEventListener('click', () => go(target + 30));
  root.querySelector('[data-tx="now"]')?.addEventListener('click', () => go(0));
  root.querySelector('[data-tx="run"]')?.addEventListener('click', () => go(Math.max(0, target - 30)));
  // drag the paper: down rewinds, up runs forward
  let dragY: number | null = null;
  stage.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('a,button')) return;
    dragY = e.clientY; stage.setPointerCapture(e.pointerId); root.classList.add('is-drag');
  });
  stage.addEventListener('pointermove', (e) => {
    if (dragY === null || !drum) return;
    go(target + (e.clientY - dragY) / 18); dragY = e.clientY;
  });
  const end = (): void => { dragY = null; root.classList.remove('is-drag'); };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  const load = async (): Promise<void> => {
    try {
      const { createDrum } = await import('./drum-gl');
      await document.fonts?.ready;
      drum = createDrum(cv, { exporting });
      if (exporting) (window as unknown as { __drum: Drum }).__drum = drum;
      size();
      new ResizeObserver(size).observe(stage);
      root.classList.add('is-live');
      // the books catch up to now
      if (!reduced && !exporting) { back = 6; drum.setBack(back); drum.render(); go(0); }
    } catch { /* no WebGL: the plate and the paper ground stay */ }
  };
  void load();
}
