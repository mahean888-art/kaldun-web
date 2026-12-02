/**
 * Worlds: three engraved spec sheets. Each plate carries one hairline frame
 * with a notch at the top centre for its code, drawn to the plate's real size.
 * The world is engraved in ink; what moves in it (traffic, current, cargo)
 * lights when the plate is pointed at, focused, or, on touch screens, centred.
 */
const NOTCH_W = 96, NOTCH_D = 14, SLOPE = 12, R = 10;

function frame(el: HTMLElement): void {
  const svg = el.querySelector<SVGSVGElement>('.wp__frame');
  const path = svg?.querySelector('path');
  if (!svg || !path) return;
  const w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  const m = 0.6, cx = w / 2, n = NOTCH_W / 2;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  path.setAttribute('d', [
    `M${m + R} ${m}`,
    `H${cx - n - SLOPE}`, `L${cx - n} ${m + NOTCH_D}`, `H${cx + n}`, `L${cx + n + SLOPE} ${m}`,
    `H${w - m - R}`, `Q${w - m} ${m} ${w - m} ${m + R}`,
    `V${h - m - R}`, `Q${w - m} ${h - m} ${w - m - R} ${h - m}`,
    `H${m + R}`, `Q${m} ${h - m} ${m} ${h - m - R}`,
    `V${m + R}`, `Q${m} ${m} ${m + R} ${m}Z`,
  ].join(''));
}

export function initWorlds(root: HTMLElement): void {
  const plates = Array.from(root.querySelectorAll<HTMLElement>('.wp'));
  if (!plates.length) return;
  const scrollRoot = root.closest<HTMLElement>('[data-rec-scroll]');
  const ro = new ResizeObserver((es) => es.forEach((e) => frame(e.target as HTMLElement)));
  plates.forEach((p) => { frame(p); ro.observe(p); });
  initEngravings(root, scrollRoot);
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => (e.target as HTMLElement).classList.toggle('is-lit', e.isIntersecting)),
      { root: scrollRoot, rootMargin: '-32% 0px -32% 0px' },
    );
    plates.forEach((p) => io.observe(p));
  }
}

const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const cache = new Map<string, Promise<HTMLImageElement>>();
const load = (src: string): Promise<HTMLImageElement> => {
  let p = cache.get(src);
  if (!p) { p = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); cache.set(src, p); }
  return p;
};

/** Engrave a render into a canvas at the screen's own pixels: ordered dither, one dot per cell. */
export async function engrave(cv: HTMLCanvasElement, lit: boolean): Promise<void> {
  const src = cv.dataset['src'];
  if (!src) return;
  const im = await load(src);
  const r = cv.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const cell = Math.max(2, Math.round(1.5 * dpr));
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  cv.width = W; cv.height = H;
  const w = Math.floor(W / cell), h = Math.floor(H / cell);
  const a = document.createElement('canvas'); a.width = w; a.height = h;
  const ag = a.getContext('2d', { willReadFrequently: true })!;
  ag.drawImage(im, 0, 0, w, h);
  const d = ag.getImageData(0, 0, w, h).data;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, W, H);
  const css = getComputedStyle(cv);
  g.fillStyle = lit ? (css.getPropertyValue('--lit').trim() || '#E88A00') : (css.getPropertyValue('--ink-dot').trim() || '#221e19');
  const dot = cell - (lit ? 0 : Math.max(0.5, dpr * 0.4));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, R = d[i]!, G = d[i + 1]!, B = d[i + 2]!;
    const L = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
    let v: number;
    if (!lit) v = Math.pow(Math.min(1, Math.max(0, (0.9 - L) / 0.48)), 0.62);
    else v = R > 1.35 * B && R > 70 ? Math.min(1, Math.max(0, (L - 0.2) / 0.5)) : 0;
    const dx = (x / w - 0.5) / 0.5, dy = (y / h - 0.52) / 0.5;
    v *= Math.min(1, Math.max(0, (1.02 - Math.sqrt(dx * dx * 0.8 + dy * dy)) / 0.3));
    if (v > (BAYER[(y % 8) * 8 + (x % 8)]! + 0.5) / 64) g.fillRect(x * cell, y * cell, dot, dot);
  }
}

export function initEngravings(root: HTMLElement, scrollRoot?: HTMLElement | null): void {
  const cvs = Array.from(root.querySelectorAll<HTMLCanvasElement>('canvas[data-src]'));
  let done = false;
  const run = (): void => { done = true; cvs.forEach((c) => void engrave(c, c.classList.contains('wp__lit'))); };
  const io = new IntersectionObserver(
    (es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(); } },
    { root: scrollRoot ?? null, rootMargin: '800px 0px' },
  );
  io.observe(root);
  let t = 0, lastW = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lastW || !done) return;
    lastW = innerWidth;
    clearTimeout(t);
    t = window.setTimeout(run, 200);
  });
}
