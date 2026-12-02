/**
 * Fig. 2, the replay. When the figure comes into view the as-of line sweeps
 * from the oldest week to the most recent; behind it each call is scored and
 * the readout counts the calls and the share that landed inside their 90%
 * range. One pass, then still. When the record is in, the autonomy switch
 * steps from Shadow to Co-pilot. Under reduced motion the finished state shows.
 */
import { prefersReducedMotion } from '../lib/prefers';

export function initReplay(fig: HTMLElement): void {
  const svg = fig.querySelector<SVGSVGElement>('svg');
  const line = fig.querySelector<SVGGElement>('.vr__line');
  if (!svg || !line) return;
  const dots = Array.from(fig.querySelectorAll<SVGCircleElement>('.vr__d'));
  const col = (d: SVGCircleElement): number => Number(d.style.getPropertyValue('--c'));
  const cols = Math.max(...dots.map(col)) + 1;
  const x0 = Number(dots[0]?.getAttribute('cx') ?? 0);
  const g = cols > 1 ? (Number(dots[dots.length - 1]?.getAttribute('cx')) - x0) / (cols - 1) : 0;
  const held = fig.querySelector<HTMLElement>('[data-rp-held]');
  const count = fig.querySelector<HTMLElement>('[data-rp-n]');
  const sw = fig.closest('.vz')?.querySelector<HTMLElement>('[data-autonomy]') ?? document.querySelector<HTMLElement>('[data-autonomy]');
  const scrollRoot = fig.closest<HTMLElement>('[data-rec-scroll]');
  const END = 0.78; // the line stops short of the newest weeks: those are still open

  const set = (u: number): void => {
    const c = u * cols;
    line.setAttribute('transform', `translate(${(x0 - g / 2 + c * g).toFixed(1)} 0)`);
    let n = 0, hit = 0;
    dots.forEach((d) => {
      const on = col(d) < c - 0.5;
      d.classList.toggle('is-scored', on);
      if (on) { n++; if (!d.classList.contains('is-miss')) hit++; }
    });
    if (count) count.textContent = String(n).padStart(3, '0');
    if (held) held.textContent = n ? `${Math.round((hit / n) * 100)}%` : '—';
  };
  const earn = (): void => {
    if (!sw) return;
    sw.querySelectorAll('.vz__dial span').forEach((el, i) => el.classList.toggle('is-on', i === 1));
    sw.setAttribute('aria-label', 'Earned autonomy: on this record the selector has moved from Shadow to Co-pilot. Bounded execution is earned next.');
  };

  if (prefersReducedMotion()) { set(END); earn(); return; }
  set(0);
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const t0 = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - t0) / 3600);
      set(END * (1 - Math.pow(1 - t, 2.2)));
      if (t < 1) requestAnimationFrame(step);
      else window.setTimeout(earn, 500);
    };
    requestAnimationFrame(step);
  }, { root: scrollRoot, threshold: 0.35 });
  io.observe(fig);
}
