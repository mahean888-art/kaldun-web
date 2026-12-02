/**
 * The index ruler: a column of hairline ticks beside a list of sections.
 * Where the reader is, the ticks swell out and brighten, like a scale under a
 * moving needle; everywhere else they rest short and faint. The ruler follows
 * a fractional position (2.4 = 40% of the way from the third item to the
 * fourth), so it glides with the scroll instead of jumping between items.
 */

const STEP = 5; // px between ticks
const PAD = 12; // ticks beyond the first and last item
const SIGMA = 22; // px: how wide the swell is

export type Ruler = { set: (p: number) => void };

export function tickRuler(nav: HTMLElement, links: HTMLElement[]): Ruler {
  const el = document.createElement('span');
  el.className = 'tk';
  el.setAttribute('aria-hidden', 'true');
  nav.classList.add('has-tk');
  nav.appendChild(el);

  let ticks: { el: HTMLElement; y: number }[] = [];
  let centers: number[] = [];
  let laidFor = '';
  let pos = 0;

  const layout = (): boolean => {
    const nr = nav.getBoundingClientRect();
    if (!nr.height || !links.length) return false;
    centers = links.map((a) => {
      const r = a.getBoundingClientRect();
      return r.top - nr.top + r.height / 2;
    });
    const top = centers[0]! - PAD;
    const bottom = centers[centers.length - 1]! + PAD;
    el.style.top = `${top}px`;
    el.style.height = `${bottom - top}px`;
    const n = Math.floor((bottom - top) / STEP) + 1;
    if (ticks.length !== n) {
      el.textContent = '';
      ticks = [];
      for (let i = 0; i < n; i++) {
        const t = document.createElement('i');
        t.style.top = `${i * STEP}px`;
        el.appendChild(t);
        ticks.push({ el: t, y: top + i * STEP });
      }
    } else {
      ticks.forEach((t, i) => (t.y = top + i * STEP));
    }
    laidFor = `${nr.height}|${centers.join(',')}`;
    return true;
  };

  const draw = (): void => {
    const nr = nav.getBoundingClientRect();
    const key = centers.length ? `${nr.height}|${links.map((a) => a.getBoundingClientRect().top - nr.top + a.getBoundingClientRect().height / 2).join(',')}` : '';
    if (!ticks.length || key !== laidFor) if (!layout()) return;
    const i = Math.max(0, Math.min(centers.length - 1, Math.floor(pos)));
    const j = Math.min(centers.length - 1, i + 1);
    const y = centers[i]! + (centers[j]! - centers[i]!) * (pos - i);
    for (const t of ticks) {
      const d = (t.y - y) / SIGMA;
      const k = Math.exp(-d * d);
      t.el.style.transform = `scaleX(${(0.36 + 0.64 * k).toFixed(3)})`;
      t.el.style.opacity = (0.32 + 0.68 * k).toFixed(3);
    }
  };

  window.addEventListener('resize', () => {
    laidFor = '';
    draw();
  });

  return {
    set(p: number) {
      pos = Math.max(0, Math.min(links.length - 1, p));
      draw();
    },
  };
}

/** Fractional position of `y` among section tops (all in the same space). */
export function fracIndex(tops: number[], y: number, atEnd: boolean): number {
  if (!tops.length) return 0;
  if (atEnd) return tops.length - 1;
  let i = 0;
  for (let k = 0; k < tops.length; k++) if (y >= tops[k]!) i = k;
  if (i >= tops.length - 1) return tops.length - 1;
  const span = tops[i + 1]! - tops[i]!;
  return i + (span > 0 ? Math.max(0, Math.min(1, (y - tops[i]!) / span)) : 0);
}
