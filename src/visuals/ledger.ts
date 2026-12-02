/**
 * The homepage ledger. Above the seam, what was observed; below it, what lies
 * ahead. Each row is a day. Rows roll up through the seam as time runs: a
 * day ahead shows a range for every figure, and as it arrives the range closes
 * on the figure that happened. Once observed, each figure carries a tick if it
 * landed inside the range set for it beforehand, a ring if it did not. The
 * ranges are 90% ranges and they hold about nine times in ten.
 *
 * Rewind, Now and Run drive the roll; the strips can be dragged to scrub.
 * Under reduced motion the ledger steps a day at a time instead of rolling.
 */
import { prefersReducedMotion } from '../lib/prefers';

type Group = { n: string; base: number; amp: number; dp: number; hide: boolean };
const G: Group[] = [
  { n: 'Reserves', base: 412, amp: 18, dp: 1, hide: false },
  { n: 'Redemptions', base: 3.4, amp: 1.1, dp: 1, hide: true },
  { n: 'Grid load', base: 60, amp: 6, dp: 1, hide: false },
  { n: 'Capacity', base: 83, amp: 8, dp: 0, hide: true },
  { n: 'Freight', base: 2040, amp: 180, dp: 0, hide: true },
];
const REG = ['AM', 'EU', 'AS'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
let A = 0.32; // drum curvature
const TICK = '<svg class="lg__mk" viewBox="0 0 9 9" aria-hidden="true"><path d="M1 4.6l2.2 2.2L8 1.8"/></svg>';
const RING = '<svg class="lg__mk" viewBox="0 0 9 9" aria-hidden="true"><circle cx="4.5" cy="4.5" r="3.3"/></svg>';

const hash = (n: number): number => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
const actual = (gi: number, s: number, d: number): number => {
  const g = G[gi]!;
  return g.base + g.amp * (0.6 * Math.sin(d * 0.55 + gi * 1.7 + s * 0.9) + 0.4 * (hash(d * 31 + gi * 7 + s * 3) - 0.5) * 2);
};
/** The figure, the centre of its 90% range, and the range's half-width. */
const cell = (j: number, gi: number, s: number): { x: number; c: number; hw: number; hit: boolean } => {
  const a = G[gi]!.amp, x = actual(gi, s, j);
  const b = (hash(j * 13 + gi * 3 + s * 7) - 0.5) * 0.4 * a, hw = 0.18 * a;
  return { x, c: x + b, hw, hit: Math.abs(b) <= hw };
};
const fmt = (gi: number, v: number): string => {
  const dp = G[gi]!.dp;
  return dp === 0 ? Math.round(v).toLocaleString('en-US') : v.toFixed(dp);
};

type Row = { el: HTMLElement; tag: HTMLElement; vals: HTMLElement[]; key: string };

export function initLedger(root: HTMLElement): void {
  const past = root.querySelector<HTMLElement>('[data-lg-past]');
  const fut = root.querySelector<HTMLElement>('[data-lg-fut]');
  const nowOut = root.querySelector<HTMLElement>('[data-lg-now]');
  if (!past || !fut) return;
  const keys = document.querySelector<HTMLElement>('[data-lg-keys]');
  const pause = document.querySelector<HTMLButtonElement>('[data-lg-pause]');
  keys?.removeAttribute('hidden');
  pause?.removeAttribute('hidden');
  /** the record covers the home: stop rolling while it is open */
  let away = false;
  root.addEventListener('fm:away', ((e: CustomEvent<boolean>) => { away = e.detail; if (!away) { last = 0; } }) as EventListener);

  const reduce = prefersReducedMotion();
  let mode: 'run' | 'rewind' | 'now' | 'hold' = reduce ? 'now' : 'run';
  let paused = false, f = 0, acc = 0, last = 0, raf = 0;
  let drag: { y: number; f0: number } | null = null;
  let RH = 104, HB = 200;

  // today, at local midnight; rolls over if the page stays open past midnight
  let day0 = new Date(); day0.setHours(0, 0, 0, 0);
  const dateOf = (k: number): Date => { const d = new Date(day0); d.setDate(d.getDate() + k); return d; };

  const rows = new Map<string, Row>();
  // a row is a day: its date, then one cell per figure (metric × region)
  const make = (strip: HTMLElement, key: string): Row => {
    const el = document.createElement('div');
    el.className = 'lg__row';
    el.innerHTML = '<p class="lg__date"><span class="lg__tag"></span><span class="lg__d"></span></p>'
      + G.map((g, gi) => REG.map((r, s) => `<p class="lg__c k${gi} r${s}"><span class="lg__cl">${g.n} ${r}</span><span class="lg__t"></span></p>`).join('')).join('');
    strip.appendChild(el);
    const row = { el, tag: el.querySelector<HTMLElement>('.lg__tag')!, vals: Array.from(el.querySelectorAll<HTMLElement>('.lg__t')), key };
    rows.set(key, row);
    return row;
  };
  const fill = (row: Row, j: number, future: boolean, u: number): void => {
    const d = dateOf(j);
    const ds = `${d.getDate()} ${MON[d.getMonth()]}`;
    const dEl = row.el.querySelector<HTMLElement>('.lg__d')!;
    if (dEl.textContent !== ds) dEl.textContent = ds;
    row.vals.forEach((t, i) => {
      const gi = Math.floor(i / 3), s = i % 3, k = cell(j, gi, s);
      if (!future) {
        const html = fmt(gi, k.x) + (k.hit ? TICK : RING);
        if (t.innerHTML !== html) t.innerHTML = html;
        return;
      }
      let lo: number, hi: number;
      if (u >= 1) { const hw = k.hw * (0.75 + 0.25 * Math.min(u, 4)); lo = k.c - hw; hi = k.c + hw; }
      else { const e = 1 - u, q = e * e * (3 - 2 * e); lo = (k.c - k.hw) + (k.x - (k.c - k.hw)) * q; hi = (k.c + k.hw) + (k.x - (k.c + k.hw)) * q; }
      const txt = u < 0.06 ? fmt(gi, k.x) : `${fmt(gi, lo)}–${fmt(gi, hi)}`;
      if (t.textContent !== txt) t.textContent = txt;
    });
  };

  const measure = (): void => {
    HB = past.clientHeight;
    const cs = getComputedStyle(root);
    RH = parseFloat(cs.getPropertyValue('--lg-rh')) || 46;
    A = parseFloat(cs.getPropertyValue('--lg-a')) || 0.32;
  };

  const render = (): void => {
    const R = RH / A, P = Math.floor(f + 1e-6), seen = new Set<string>();
    for (let j = P - 4; j <= P + 1; j++) {
      const e = f - j;
      if (e <= -1 || e > 3.7) continue;
      const key = 'p' + j; seen.add(key);
      const row = rows.get(key) ?? make(past, key);
      const yb = e >= 0 ? R * Math.sin(Math.min(1.5, A * e)) : e * RH;
      const S = e >= 0 ? Math.max(0.05, Math.cos(Math.min(1.5, A * (e + 0.5)))) : 1;
      row.el.style.transform = `translateY(${(HB - yb - RH).toFixed(2)}px) scaleY(${S.toFixed(3)})`;
      row.el.style.transformOrigin = '50% 100%';
      row.el.style.opacity = j >= P ? '1' : Math.max(0.3, 0.86 - 0.17 * (e - 1)).toFixed(3);
      const wd = WD[dateOf(j).getDay()]!;
      row.tag.textContent = (j > P ? 'Arriving · ' : j === P ? 'Now · ' : `T−${P - j} · `) + wd;
      row.el.classList.toggle('is-now', j >= P);
      fill(row, j, false, 0);
    }
    for (let j = P; j <= P + 5; j++) {
      const u = j - f;
      if (u <= 0 || u > 4.7) continue;
      const key = 'f' + j; seen.add(key);
      const row = rows.get(key) ?? make(fut, key);
      row.el.classList.add('is-fut');
      const dd = u - 1;
      const y = dd >= 0 ? R * Math.sin(Math.min(1.5, A * dd)) : dd * RH;
      const S = dd >= 0 ? Math.max(0.05, Math.cos(Math.min(1.5, A * (dd + 0.5)))) : 1;
      row.el.style.transform = `translateY(${y.toFixed(2)}px) scaleY(${S.toFixed(3)})`;
      row.el.style.transformOrigin = '50% 0%';
      row.el.style.opacity = Math.max(0.3, 1 - 0.16 * Math.max(0, u - 1)).toFixed(3);
      row.tag.textContent = `T+${j - P} · ${WD[dateOf(j).getDay()]!}`;
      fill(row, j, true, u);
    }
    for (const [k, r] of rows) if (!seen.has(k)) { r.el.remove(); rows.delete(k); }
    if (nowOut) {
      const d = dateOf(P);
      const word = drag ? 'Scrub' : paused ? 'Paused' : mode === 'run' ? 'Run' : mode === 'rewind' ? 'Rewind' : mode === 'hold' ? 'Held' : 'Now';
      nowOut.textContent = `${word} · ${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
    }
  };

  const syncKeys = (): void => {
    keys?.querySelectorAll<HTMLButtonElement>('[data-lg-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset['lgMode'] === mode && !paused)));
    if (pause) { pause.setAttribute('aria-pressed', String(paused)); pause.textContent = paused ? 'Resume motion' : 'Pause motion'; }
  };

  const loop = (ts: number): void => {
    const dt = last ? Math.min(64, ts - last) : 16;
    last = ts;
    const f0 = f;
    if (away) { raf = requestAnimationFrame(loop); return; }
    if (!drag && !paused) {
      if (reduce) {
        acc += dt;
        if (mode === 'now') f = 0;
        else if (acc > 1600 && (mode === 'run' || mode === 'rewind')) { acc = 0; f = Math.round(f) + (mode === 'run' ? 1 : -1); }
      } else if (mode === 'run') f += dt / 2400;
      else if (mode === 'rewind') f -= dt / 1300;
      else if (mode === 'now') { f += (0 - f) * Math.min(1, dt / 300); if (Math.abs(f) < 0.001) f = 0; }
    }
    if (f !== f0 || drag) render();
    raf = requestAnimationFrame(loop);
  };

  // scrubbing: drag either strip; up moves time forward
  const y0 = (e: PointerEvent): number => e.clientY;
  for (const strip of [past, fut]) {
    strip.addEventListener('pointerdown', (e) => {
      drag = { y: y0(e), f0: f }; mode = 'hold'; strip.setPointerCapture(e.pointerId); root.classList.add('is-drag'); syncKeys(); render();
    });
    strip.addEventListener('pointermove', (e) => { if (!drag) return; f = drag.f0 - (y0(e) - drag.y) / RH; render(); });
    const end = (): void => { if (!drag) return; drag = null; root.classList.remove('is-drag'); render(); };
    strip.addEventListener('pointerup', end);
    strip.addEventListener('pointercancel', end);
  }
  keys?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-lg-mode]');
    if (!b) return;
    mode = b.dataset['lgMode'] as typeof mode; paused = false; acc = 1600; syncKeys(); render();
  });
  pause?.addEventListener('click', () => { paused = !paused; syncKeys(); render(); });

  measure(); render(); syncKeys();
  new ResizeObserver(() => { measure(); render(); }).observe(past);
  // stop work when the tab is hidden; roll the calendar over at midnight
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; return; }
    const t = new Date(); t.setHours(0, 0, 0, 0);
    if (t.getTime() !== day0.getTime()) { day0 = t; rows.forEach((r) => r.el.remove()); rows.clear(); render(); }
    last = 0; raf = requestAnimationFrame(loop);
  });
  raf = requestAnimationFrame(loop);
}
