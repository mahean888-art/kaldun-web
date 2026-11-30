/**
 * Fig. 2, the replay. When the figure comes into view the as-of line sweeps
 * from the oldest week to the most recent; behind it each call is scored.
 * One pass, then still. Under reduced motion the finished figure shows.
 */
import { prefersReducedMotion } from '../lib/prefers';

export function initReplay(fig: HTMLElement): void {
  const svg = fig.querySelector<SVGSVGElement>('svg');
  const line = fig.querySelector<SVGGElement>('.vr__line');
  if (!svg || !line) return;
  const dots = Array.from(fig.querySelectorAll<SVGCircleElement>('.vr__d'));
  const cols = Math.max(...dots.map((d) => Number(d.style.getPropertyValue('--c')))) + 1;
  const vb = svg.viewBox.baseVal;
  const x0 = Number(dots[0]?.getAttribute('cx') ?? 0);
  const g = cols > 1 ? (Number(dots[dots.length - 1]?.getAttribute('cx')) - x0) / (cols - 1) : 0;
  const END = 0.78; // the line stops short of the newest weeks: those are still open
  const set = (u: number): void => {
    const c = u * cols;
    line.setAttribute('transform', `translate(${(x0 - g / 2 + c * g).toFixed(1)} 0)`);
    dots.forEach((d) => d.classList.toggle('is-scored', Number(d.style.getPropertyValue('--c')) < c - 0.5));
  };
  if (prefersReducedMotion()) { set(END); return; }
  set(0);
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const t0 = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - t0) / 3600);
      set(END * (1 - Math.pow(1 - t, 2.2)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.4 });
  io.observe(fig);
  void vb;
}
