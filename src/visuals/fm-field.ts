/**
 * The homepage field: a coupled spatial grid of institutional state variables
 * above and below the hero statement.
 *
 * At rest, each cell holds an open 90% range (what is uncertain ahead). As a
 * shockwave or the visitor's pointer sweeps through the grid, effects travel
 * across coupled neighbours: hairline links flash along the frontier and each
 * range pinches onto its calibrated figure (ticked when reality lands inside
 * the 90% band, ringed when a miss becomes a test), while the residual spread
 * lifts off and clears.
 *
 * Triple-clicking the top-left lockup converges the entire field into the
 * Foresight Machines mark. Pauses while the record or monograph is open.
 */
import { prefersReducedMotion } from '../lib/prefers';

type Metric = readonly [code: string, lo: string, hi: string, val: string, spread: string, hit: boolean];

const METRICS: readonly Metric[] = [
  ['W1 · RES', '404', '421', '412.4', '±8.5', true],
  ['W1 · LIQ', '91', '98', '94.6', '±3.5', true],
  ['W1 · RED', '2.6', '4.3', '3.4', '±0.8', true],
  ['W1 · COL', '104', '113', '108.2', '±4.5', true],
  ['W1 · STL', '0.9', '1.6', '1.2', '±0.3', true],
  ['W2 · GRD', '57', '66', '61.8', '±4.5', true],
  ['W2 · CMP', '84', '93', '88.4', '±4.5', true],
  ['W2 · CAP', '78', '89', '90.2', '±5.5', false],
  ['W2 · INT', '12', '18', '14.6', '±3.0', true],
  ['W2 · RSV', '16', '23', '19.2', '±3.5', true],
  ['W3 · FRT', '1920', '2160', '2,040', '±120', true],
  ['W3 · STR', '42', '53', '47.0', '±5.5', true],
  ['W3 · CRG', '298', '340', '318', '±21', true],
  ['W3 · LOC', '5.8', '7.9', '8.2', '±1.0', false],
  ['W3 · MRG', '10.8', '14.2', '12.4', '±1.7', true],
];

const MARK_OUTER = new Path2D(
  'M8.85 12.92A30 30 0 0 1 55.15 12.92Q48.52 16.58 43.38 21.93A15.2 15.2 0 0 0 20.62 21.93Q15.48 16.58 8.85 12.92Z' +
  'M60.1 21.49A30 30 0 0 1 36.95 61.59Q37.09 54.02 35.03 46.89A15.2 15.2 0 0 0 46.41 27.18Q53.61 25.4 60.1 21.49Z' +
  'M27.05 61.59A30 30 0 0 1 3.9 21.49Q10.39 25.4 17.59 27.18A15.2 15.2 0 0 0 28.97 46.89Q26.91 54.02 27.05 61.59Z',
);

type Cell = {
  x: number;
  y: number;
  col: number;
  band: number;
  row: number;
  k: Metric;
  s: number; // 0 = open range, 1 = calibrated figure
  f: number; // 1->0 settle flash, <0 reopen fade
  age: number;
  srcX: number;
  srcY: number;
  _eg?: number;
};

type Wave = { x: number; y: number; r: number; max: number };
type EggPart = { c: Cell; lead: boolean; tx: number; ty: number; d: number; k: Metric };

const hash = (n: number): number => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const easeOut = (v: number): number => 1 - Math.pow(1 - v, 3);
const easeInOut = (v: number): number => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function initFmField(cv: HTMLCanvasElement): void {
  const cx = cv.getContext('2d');
  if (!cx) return;
  const reduce = prefersReducedMotion();
  let running = !reduce;
  let raf = 0;

  let W = 0, H = 0, dpr = 1, cw = 100, ch = 40, M = 24, small = false;
  let FM = '', FS = '', FN = '';
  let cells: Cell[] = [];
  let waves: Wave[] = [];
  let lastWave = 0;
  let burst = 0;
  const T0 = performance.now();
  const mouse = { x: -999, y: -999, on: false };
  let egg: { t0: number; ps: EggPart[]; g: number } | null = null;

  const pauseBtn = document.querySelector<HTMLButtonElement>('[data-lg-pause]');

  const setFonts = (): void => {
    const s = small ? 11.5 : 12.5;
    FM = `500 ${s}px "IBM Plex Mono", "Geist Mono", ui-monospace, monospace`;
    FS = `400 ${s - 2.5}px "IBM Plex Mono", "Geist Mono", ui-monospace, monospace`;
    FN = `500 8.5px "IBM Plex Mono", "Geist Mono", ui-monospace, monospace`;
  };

  const build = (): void => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    small = W < 640;
    setFonts();
    M = small ? 16 : 24;

    const target = small ? 82 : 112;
    const cols = Math.max(4, Math.floor((W - 2 * M) / target));
    cw = (W - 2 * M) / cols;
    ch = small ? 36 : 42;

    const heroIn = document.querySelector<HTMLElement>('[data-hero-in]');
    const topEl = document.querySelector<HTMLElement>('.fm-top');
    const pillEl = document.getElementById('pill');
    if (heroIn) heroIn.style.transform = '';

    const hb = heroIn ? heroIn.getBoundingClientRect() : { top: H * 0.36, bottom: H * 0.62, height: H * 0.26 };
    const tb = topEl ? topEl.getBoundingClientRect().bottom : 66;
    const g1 = small ? 12 : 18;
    const g2 = small ? 16 : 22;

    let topY: number, botY: number, n: number;
    if (W <= 760 && heroIn && pillEl) {
      const pb = parseFloat(getComputedStyle(pillEl).bottom) || 22;
      const pt = H - pb - pillEl.offsetHeight;
      const pad = small ? 12 : 18;
      const free = Math.max(0, pt - tb - 2 * pad - hb.height - g1 - g2);
      n = free >= 2 * 5 * (small ? 30 : 34) ? 5 : 4;
      ch = Math.max(small ? 24 : 28, Math.min(small ? 38 : 44, free / (2 * n)));
      const blockH = hb.height + g1 + g2 + 2 * n * ch;
      const want = tb + (pt - tb - blockH) / 2;
      const cur = hb.top - g1 - n * ch;
      heroIn.style.transform = `translateY(${(want - cur).toFixed(1)}px)`;
      const hb2 = heroIn.getBoundingClientRect();
      topY = hb2.top - g1;
      botY = hb2.bottom + g2;
    } else {
      const lo = 78;
      const hi = H - 98;
      topY = hb.top - g1;
      botY = hb.bottom + g2;
      const avail = Math.max(0, Math.min(topY - lo, hi - botY));
      n = avail >= 5 * 34 ? 5 : avail >= 4 * 28 ? 4 : Math.max(2, Math.floor(avail / 28));
      ch = n > 0 ? Math.max(26, Math.min(46, avail / n)) : 34;
    }

    cx.font = FM;
    const sampleW = small ? cx.measureText('1920–2160').width : 0;
    const step = small && cols > 1 ? (W - 2 * M - sampleW) / (cols - 1) : cw;

    cells = [];
    let idx = 0;
    for (let r = 0; r < n; r++) {
      const ya = topY - ch * (r + 0.5);
      const yb = botY + ch * (r + 0.5);
      for (let c = 0; c < cols; c++) {
        const x = M + c * step;
        const m1 = METRICS[Math.floor(hash(idx++ * 17 + 3) * METRICS.length)]!;
        const m2 = METRICS[Math.floor(hash(idx++ * 23 + 11) * METRICS.length)]!;
        cells.push({ x, y: ya, col: c, band: 0, row: r, k: m1, s: 0, f: 0, age: 0, srcX: x, srcY: ya });
        cells.push({ x, y: yb, col: c, band: 1, row: r, k: m2, s: 0, f: 0, age: 0, srcX: x, srcY: yb });
      }
    }

    // Two resting calibrated pockets so still/initial frame shows both open ranges and scored actuals
    for (const c of cells) {
      const d1 = Math.hypot(c.x - W * 0.2, c.y - H * 0.25);
      const d2 = Math.hypot(c.x - W * 0.8, c.y - H * 0.75);
      if (d1 < cw * 1.85 || d2 < cw * 1.65) {
        c.s = 1;
        c.age = hash(c.x + c.y) * 4;
      }
    }
  };

  const drawMark = (x: number, y: number, size: number, rot: number): void => {
    cx.save();
    cx.translate(x, y);
    cx.rotate(rot);
    const s = size / 64;
    cx.scale(s, s);
    cx.translate(-32, -32);
    cx.fillStyle = '#FFFFFF';
    cx.fill(MARK_OUTER);
    cx.beginPath();
    cx.arc(32, 32, 9.2, 0, Math.PI * 2);
    cx.fill();
    cx.restore();
  };

  const resolveCell = (c: Cell, ox: number, oy: number): void => {
    if (c.s) return;
    c.s = 1;
    c.f = 1;
    c.age = 0;
    c.srcX = ox;
    c.srcY = oy;
  };

  const drawStatusGlyph = (x: number, y: number, hit: boolean, alpha: number): void => {
    cx.save();
    cx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    cx.lineWidth = 1.15;
    cx.beginPath();
    if (hit) {
      cx.moveTo(x, y - 3.2);
      cx.lineTo(x + 2.3, y - 0.8);
      cx.lineTo(x + 6.4, y - 5.4);
    } else {
      cx.arc(x + 3.2, y - 3.2, 2.8, 0, Math.PI * 2);
    }
    cx.stroke();
    cx.restore();
  };

  const eggTargets = (): { pts: { x: number; y: number }[]; g: number } => {
    const S = Math.min(W * 0.48, H * 0.6);
    const off = document.createElement('canvas');
    off.width = off.height = Math.ceil(S);
    const o = off.getContext('2d')!;
    o.scale(S / 64, S / 64);
    o.fillStyle = '#fff';
    o.fill(MARK_OUTER);
    o.beginPath();
    o.arc(32, 32, 9.2, 0, Math.PI * 2);
    o.fill();
    const d = o.getImageData(0, 0, off.width, off.height).data;
    const g = Math.max(8, S / 30);
    const pts: { x: number; y: number }[] = [];
    for (let y = g / 2; y < S; y += g) {
      for (let x = g / 2; x < S; x += g) {
        const i = ((y | 0) * off.width + (x | 0)) * 4;
        if (d[i + 3]! > 128) pts.push({ x: W / 2 - S / 2 + x, y: H / 2 - S / 2 + y });
      }
    }
    return { pts, g };
  };

  const startEgg = (): void => {
    if (egg || !running || reduce || !cells.length) return;
    const T = eggTargets();
    const shuffled = cells.slice().sort(() => Math.random() - 0.5);
    const ps: EggPart[] = [];
    T.pts.forEach((p, i) => {
      const c = shuffled[i % shuffled.length]!;
      const lead = !c._eg;
      c._eg = 1;
      ps.push({ c, lead, tx: p.x, ty: p.y, d: Math.random() * 0.28, k: c.k });
    });
    egg = { t0: performance.now(), ps, g: T.g };
  };

  const drawEgg = (now: number): void => {
    if (!egg) return;
    const t = (now - egg.t0) / 1000;
    const E = 2.65, R = 1.65, END = E + R + 0.3;
    const fb = small ? 11.5 : 12.5;
    const fl = Math.max(7.5, egg.g * 0.72);
    const lift = clamp01(t / 0.55);
    const back = easeInOut(clamp01((t - E - 0.45) / 1.15));

    cx.textBaseline = 'alphabetic';
    cx.textAlign = 'left';

    for (const c of cells) {
      if (c._eg) continue;
      const a = t < E ? Math.max(0, 1 - clamp01((t - 0.3) / 0.65)) : back;
      if (a <= 0.005) continue;
      const base = c.y + 4;
      cx.font = FM;
      cx.fillStyle = `rgba(255,255,255,${(0.58 * a).toFixed(3)})`;
      cx.fillText(c.k[3], c.x, base);
      if (t >= E) {
        cx.font = FN;
        cx.fillStyle = `rgba(255,255,255,${(0.32 * a).toFixed(3)})`;
        cx.fillText(c.k[0], c.x, base - 13);
      }
    }

    for (const p of egg.ps) {
      const c = p.c;
      const v = t < E ? easeInOut(clamp01((t - 0.3 - p.d) / 0.95)) : 1 - easeInOut(clamp01((t - E - p.d * 0.85) / (R - 0.45)));
      const sz = lerp(fb, fl, v);
      cx.font = `500 ${sz.toFixed(1)}px "IBM Plex Mono", monospace`;
      const val = p.k[3];
      const w = cx.measureText(val).width;
      const x = lerp(c.x, p.tx - w / 2, v);
      const y = lerp(c.y + 4, p.ty + sz * 0.35, v);
      const a = p.lead ? 0.62 + 0.38 * v : v * 0.92;
      if (a <= 0.005) continue;
      cx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      cx.fillText(val, x, y);
      if (p.lead && t < 1.1 && v < 0.06) {
        cx.fillStyle = `rgba(255,255,255,${(0.38 * (1 - lift)).toFixed(3)})`;
        cx.font = FS;
        cx.fillText(p.k[4], x + w + 6, y - lift * 14);
      }
    }

    if (t > END) {
      for (const p of egg.ps) {
        p.c.s = 1;
        p.c.f = 0;
        p.c.age = Math.random() * 3;
        p.c._eg = 0;
      }
      for (const c of cells) {
        if (!c.s) {
          c.s = 1;
          c.f = 0;
          c.age = Math.random() * 3;
        }
      }
      egg = null;
    }
  };

  const frame = (now: number): void => {
    raf = 0;
    const covered = document.body.classList.contains('panel-open') || document.body.classList.contains('rel-open');
    if (!egg && covered) {
      if (running && !document.hidden) raf = requestAnimationFrame(frame);
      return;
    }

    const t = (now - T0) / 1000;
    cx.fillStyle = '#141413';
    cx.fillRect(0, 0, W, H);

    if (egg) {
      drawEgg(now);
      if (running && !document.hidden) raf = requestAnimationFrame(frame);
      return;
    }

    if (running && t - lastWave > 2.0 && cells.length) {
      lastWave = t;
      const origin = cells[(Math.random() * cells.length) | 0]!;
      waves.push({ x: origin.x + cw * 0.3, y: origin.y, r: 0, max: cw * 1.45 + Math.random() * cw * 1.1 });
    }
    if (running) {
      waves = waves.filter((w) => {
        w.r += 1.55;
        return w.r < w.max;
      });
    }

    const R = small ? 56 : 82;
    cx.textBaseline = 'alphabetic';
    cx.textAlign = 'left';

    // Subtle coupled propagation links between newly resolving neighbours
    if (running) {
      cx.lineWidth = 0.75;
      for (let i = 0; i < cells.length; i++) {
        const c = cells[i]!;
        if (c.f <= 0.45) continue;
        cx.strokeStyle = `rgba(255,255,255,${((c.f - 0.45) * 0.22).toFixed(3)})`;
        cx.beginPath();
        cx.moveTo(c.srcX, c.srcY);
        cx.lineTo(c.x + 18, c.y);
        cx.stroke();
      }
    }

    for (const c of cells) {
      const px = c.x + cw * 0.28;
      if (running) {
        if (mouse.on) {
          const dx = px - mouse.x, dy = c.y - mouse.y;
          if (dx * dx + dy * dy < R * R) resolveCell(c, mouse.x, mouse.y);
        }
        for (const w of waves) {
          const dx = px - w.x, dy = c.y - w.y;
          if (dx * dx + dy * dy < w.r * w.r) resolveCell(c, w.x, w.y);
        }
        if (c.s) {
          c.age += 1 / 60;
          if (c.age > 8.5 && Math.random() < 0.0016) {
            c.s = 0;
            c.f = -1;
          }
        }
        if (c.f > 0) c.f = Math.max(0, c.f - 0.022);
        if (c.f < 0) c.f = Math.min(0, c.f + 0.03);
      }

      const base = c.y + 4;
      if (c.s) {
        // Domain & horizon tag above calibrated actual
        cx.font = FN;
        cx.fillStyle = `rgba(255,255,255,${(0.32 + 0.22 * c.f).toFixed(3)})`;
        cx.fillText(c.k[0], c.x, base - 13.5);

        // Calibrated figure
        cx.font = FM;
        const mainA = 0.66 + 0.34 * c.f;
        cx.fillStyle = `rgba(255,255,255,${mainA.toFixed(3)})`;
        cx.fillText(c.k[3], c.x, base);
        const wVal = cx.measureText(c.k[3]).width;

        // Tick (90% in range) or ring (miss logged as test)
        drawStatusGlyph(c.x + wVal + 5, base, c.k[5], 0.44 + 0.36 * c.f);

        // Residual uncertainty lifting away as range pinches
        if (c.f > 0.02) {
          const p = easeOut(1 - c.f);
          cx.font = FS;
          cx.fillStyle = `rgba(255,255,255,${(0.42 * c.f).toFixed(3)})`;
          cx.fillText(c.k[4], c.x + wVal + 15, base - p * 15);
        }
      } else {
        const fadeIn = c.f < 0 ? 1 + c.f : 1;
        cx.font = FM;
        cx.fillStyle = `rgba(255,255,255,${(0.19 * fadeIn).toFixed(3)})`;
        let x = c.x;
        cx.fillText(c.k[1], x, base);
        x += cx.measureText(c.k[1]).width + 1;
        cx.fillStyle = `rgba(255,255,255,${(0.12 * fadeIn).toFixed(3)})`;
        cx.fillText('–', x, base);
        x += cx.measureText('–').width + 1;
        cx.fillStyle = `rgba(255,255,255,${(0.19 * fadeIn).toFixed(3)})`;
        cx.fillText(c.k[2], x, base);
      }
    }

    if (mouse.on) {
      drawMark(mouse.x, mouse.y, (small ? 16 : 19) * (1 + burst * 0.65), t * 0.55);
    }
    if (burst > 0 && running) burst = Math.max(0, burst - 0.05);

    if (running && !document.hidden) raf = requestAnimationFrame(frame);
  };

  const kick = (): void => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  // Pointer coupling & click shockwave
  cv.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.on = true;
    if (!running) kick();
  });
  cv.addEventListener('pointerdown', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.on = true;
    burst = 1;
    const R2 = (small ? 56 : 82) * 2;
    for (const c of cells) {
      const dx = c.x + cw * 0.28 - e.clientX;
      const dy = c.y - e.clientY;
      if (dx * dx + dy * dy < R2 * R2) resolveCell(c, e.clientX, e.clientY);
    }
    waves.push({ x: e.clientX, y: e.clientY, r: 0, max: cw * 2.8 });
    kick();
  });
  cv.addEventListener('pointerleave', () => {
    mouse.on = false;
    if (!running) kick();
  });
  cv.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') mouse.on = false;
  });

  // Triple-click top-left lockup for Foresight Convergence
  const lock = document.querySelector<HTMLElement>('[data-home-lock]');
  if (lock) {
    let clicks = 0, lastClick = 0;
    lock.addEventListener('click', (e) => {
      e.preventDefault();
      const now = performance.now();
      clicks = now - lastClick < 650 ? clicks + 1 : 1;
      lastClick = now;
      if (clicks >= 3) {
        clicks = 0;
        if (!document.body.classList.contains('panel-open')) startEgg();
      }
    });
  }

  // Motion toggle
  const syncPause = (): void => {
    if (!pauseBtn) return;
    pauseBtn.textContent = running ? 'Pause motion' : 'Play motion';
    pauseBtn.setAttribute('aria-pressed', String(!running));
    document.body.classList.toggle('motion-paused', !running);
  };
  if (pauseBtn) {
    syncPause();
    pauseBtn.addEventListener('click', () => {
      running = !running;
      syncPause();
      if (running) kick();
    });
  }

  const rebuild = (): void => {
    build();
    kick();
  };
  window.addEventListener('resize', rebuild);
  window.addEventListener('load', rebuild);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && running) kick();
  });
  build();
  kick();
  if (document.fonts) void document.fonts.ready.then(rebuild);
}
