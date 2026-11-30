/**
 * The obsidian mirror. A disc seen at a low angle: a ring of honed ivory stone
 * with 144 engraved marks and one gold index at the near edge (now), around a
 * warm near-black glass. On load a drop lands at now and one ripple spreads,
 * the futures draw outward to the horizon, then the gold path that bends once
 * and holds. Then it is still; on desktop the reflected band follows the
 * pointer by at most 6px. Procedural Canvas 2D, no assets.
 */
import { prefersReducedMotion } from '../lib/prefers';

const GOLD = '#E8920E';
const ASPECT = 0.425; // height / width of the canvas
const RY = 0.42; // vertical squash of the disc (viewing angle)
const R_IN = 0.83; // glass radius as a share of the ring's outer radius
const NOW: [number, number] = [0, 0.62];

type P = [number, number];

function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Futures, in disc coordinates (unit outer radius, +Y toward the viewer). */
function futures(): P[][] {
  const r = rng(29);
  const out: P[][] = [];
  for (let i = 0; i < 80; i++) {
    const th = Math.PI * (1.1 + 0.8 * (i / 79)) + (r() - 0.5) * 0.05;
    const E: P = [0.8 * Math.cos(th), 0.8 * Math.sin(th)];
    const c1: P = [NOW[0] + (r() - 0.5) * 0.12, NOW[1] - 0.32 - r() * 0.12];
    const c2: P = [E[0] * (0.45 + r() * 0.3) + (r() - 0.5) * 0.12, E[1] * (0.35 + r() * 0.3) + 0.12];
    const pts: P[] = [];
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, u = 1 - t;
      pts.push([
        u * u * u * NOW[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * E[0],
        u * u * u * NOW[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * E[1],
      ]);
    }
    out.push(pts);
  }
  return out;
}

/** The gold path: rides the fan, bends once, then holds straight to the horizon. */
function goldPath(): P[] {
  const K: P = [-0.2, 0.08], E: P = [0.08, -0.79];
  const pts: P[] = [];
  for (let k = 0; k <= 24; k++) { const t = k / 24; pts.push([NOW[0] + (K[0] - NOW[0]) * t * (2 - t), NOW[1] + (K[1] - NOW[1]) * t]); }
  for (let k = 1; k <= 30; k++) { const t = k / 30; pts.push([K[0] + (E[0] - K[0]) * t, K[1] + (E[1] - K[1]) * t]); }
  return pts;
}

export function drawMirror(cv: HTMLCanvasElement, w: number, state: { p: number; band: number; bare?: boolean }): void {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const h = Math.round(w * ASPECT);
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);

  const R = w * 0.47, cx = w / 2, cy = R * RY + w * 0.006, depth = w * 0.011;
  const pr = (X: number, Y: number): P => [cx + R * X * (1 + 0.05 * Y), cy + R * RY * Y];
  const ell = (rad: number, dy = 0): void => {
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2; const [x, y] = pr(rad * Math.cos(a), rad * Math.sin(a));
      if (i) g.lineTo(x, y + dy); else g.moveTo(x, y + dy);
    }
    g.closePath();
  };
  const line = (pts: P[], upto = 1): void => {
    const n = Math.max(1, Math.floor((pts.length - 1) * upto));
    g.beginPath();
    for (let i = 0; i <= n; i++) { const [x, y] = pr(pts[i]![0], pts[i]![1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  };
  const ease = (t: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  // shadow on the paper
  const sh = g.createRadialGradient(cx, cy + depth + R * RY * 0.25, R * 0.2, cx, cy + depth + R * RY * 0.25, R * 1.05);
  sh.addColorStop(0, 'rgba(60,40,20,0.16)'); sh.addColorStop(1, 'rgba(60,40,20,0)');
  g.save(); g.translate(0, 0); g.scale(1, 1); g.fillStyle = sh; g.beginPath(); ell(1.04, depth * 1.6); g.fill(); g.restore();

  // the stone's side
  g.beginPath(); ell(1, depth);
  const side = g.createLinearGradient(0, cy, 0, cy + R * RY + depth);
  side.addColorStop(0, '#cdc3b2'); side.addColorStop(1, '#b3a790');
  g.fillStyle = side; g.fill();

  // the stone's face
  g.beginPath(); ell(1); ell(R_IN);
  const face = g.createLinearGradient(cx - R, cy - R * RY, cx + R, cy + R * RY);
  face.addColorStop(0, '#f6f1e7'); face.addColorStop(0.55, '#ebe3d5'); face.addColorStop(1, '#d9cfbe');
  g.fillStyle = face; g.fill('evenodd');
  // grain
  g.save(); g.beginPath(); ell(1); ell(R_IN); g.clip('evenodd');
  const r = rng(7);
  for (let i = 0; i < 2600; i++) {
    const a = r() * Math.PI * 2, rad = R_IN + r() * (1 - R_IN); const [x, y] = pr(rad * Math.cos(a), rad * Math.sin(a));
    g.fillStyle = r() < 0.5 ? 'rgba(90,70,50,0.07)' : 'rgba(255,255,255,0.22)';
    g.fillRect(x, y, 0.7, 0.7);
  }
  // 144 engraved marks
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * Math.PI * 2, major = i % 12 === 0;
    const [x1, y1] = pr((major ? 0.905 : 0.935) * Math.cos(a), (major ? 0.905 : 0.935) * Math.sin(a));
    const [x2, y2] = pr(0.975 * Math.cos(a), 0.975 * Math.sin(a));
    g.lineWidth = major ? 0.9 : 0.55;
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.moveTo(x1, y1 + 0.6); g.lineTo(x2, y2 + 0.6); g.stroke();
    g.strokeStyle = major ? 'rgba(70,56,42,0.6)' : 'rgba(70,56,42,0.38)'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }
  g.restore();
  // outer edge, chamfer, seam
  g.lineWidth = 0.8; g.strokeStyle = 'rgba(20,18,16,0.22)'; g.beginPath(); ell(1); g.stroke();
  g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); ell(R_IN + 0.012); g.stroke();
  // the gold index at now
  {
    const [x1, y1] = pr(0, 0.875), [x2, y2] = pr(0, 0.985);
    g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }

  // the glass
  g.save(); g.beginPath(); ell(R_IN); g.clip();
  const [gx, gy] = pr(0, -0.25);
  const glass = g.createRadialGradient(gx, gy, R * 0.05, gx, gy, R * 0.95);
  glass.addColorStop(0, '#231a12'); glass.addColorStop(0.6, '#140f0b'); glass.addColorStop(1, '#080605');
  g.fillStyle = glass; g.fillRect(0, 0, w, h);

  if (!state.bare) {
    const p = state.p; // 0..1 across the whole gesture, 2.4s
    const drop = ease(p / 0.2), fan = (p - 0.12) / 0.58, gold = (p - 0.7) / 0.3;
    // ripple from the drop
    const rip = Math.min(1, p / 0.42);
    if (rip > 0 && rip < 1) {
      g.strokeStyle = `rgba(255,238,210,${(0.45 * (1 - rip)).toFixed(3)})`; g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2; const [x, y] = pr(NOW[0] + 0.28 * rip * Math.cos(a), NOW[1] + 0.28 * rip * Math.sin(a)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    // faint standing ripples
    for (const k of [0.05, 0.09, 0.14]) {
      g.strokeStyle = `rgba(255,238,210,${(0.09 * drop).toFixed(3)})`; g.lineWidth = 0.6; g.beginPath();
      for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2; const [x, y] = pr(NOW[0] + k * Math.cos(a), NOW[1] + k * Math.sin(a)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    // the futures
    if (fan > 0) {
      g.lineWidth = 0.55;
      futures().forEach((f, i) => {
        const t = ease(fan - (i % 9) * 0.012);
        if (t <= 0) return;
        g.strokeStyle = `rgba(240,228,208,${(0.16 + 0.1 * ((i * 7) % 5) / 4).toFixed(3)})`;
        line(f, t); g.stroke();
      });
      // fade the futures into the horizon
      const [, hy] = pr(0, -0.82), [, my] = pr(0, -0.2);
      const fade = g.createLinearGradient(0, hy, 0, my);
      fade.addColorStop(0, 'rgba(12,9,7,0.85)'); fade.addColorStop(1, 'rgba(12,9,7,0)');
      g.fillStyle = fade; g.fillRect(0, hy - 2, w, my - hy + 2);
    }
    // the gold path
    if (gold > 0) {
      g.save(); g.shadowColor = 'rgba(232,146,14,0.6)'; g.shadowBlur = 6;
      g.strokeStyle = GOLD; g.lineWidth = 1.6; g.lineCap = 'round'; g.lineJoin = 'round';
      line(goldPath(), ease(gold)); g.stroke(); g.restore();
    }
    // the point of light at now
    if (drop > 0) {
      const [nx, ny] = pr(NOW[0], NOW[1]);
      const lg = g.createRadialGradient(nx, ny, 0, nx, ny, 14 * drop);
      lg.addColorStop(0, 'rgba(255,246,228,0.95)'); lg.addColorStop(0.25, 'rgba(255,214,150,0.5)'); lg.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = lg; g.beginPath(); g.ellipse(nx, ny, 14 * drop, 14 * drop * 0.55, 0, 0, Math.PI * 2); g.fill();
    }
  }
  // the reflected band across the far edge
  {
    const [bx, by] = pr(0, -0.58);
    g.save(); g.translate(bx + state.band, by); g.rotate(-0.06); g.scale(1, 0.16);
    const b = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.75);
    b.addColorStop(0, 'rgba(255,248,236,0.16)'); b.addColorStop(0.5, 'rgba(255,248,236,0.06)'); b.addColorStop(1, 'rgba(255,248,236,0)');
    g.fillStyle = b; g.beginPath(); g.arc(0, 0, R * 0.75, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // edge darkening inside the seam
  const ed = g.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * R_IN);
  ed.addColorStop(0, 'rgba(0,0,0,0)'); ed.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = ed; g.fillRect(0, 0, w, h);
  g.restore();
  // the dark seam where stone meets glass
  g.lineWidth = 1.2; g.strokeStyle = 'rgba(16,12,9,0.95)'; g.beginPath(); ell(R_IN); g.stroke();
}

export function initMirror(root: HTMLElement): void {
  const cv = root.querySelector<HTMLCanvasElement>('canvas');
  if (!cv) return;
  const reduced = prefersReducedMotion();
  const state = { p: reduced ? 1 : 0, band: 0 };
  const width = (): number => Math.round(cv.getBoundingClientRect().width);
  const paint = (): void => { const w = width(); if (w > 0) drawMirror(cv, w, state); };

  if (new URLSearchParams(location.search).has('mirrorexport')) {
    (window as unknown as { __mirror: (w: number, bare: boolean) => string }).__mirror = (w, bare) => {
      const c = document.createElement('canvas'); drawMirror(c, w, { p: 1, band: 0, bare }); return c.toDataURL('image/png');
    };
  }

  paint();
  root.classList.add('is-live');
  if (!reduced) {
    const t0 = performance.now() + 250;
    const step = (now: number): void => {
      state.p = Math.min(1, Math.max(0, (now - t0) / 2400));
      paint();
      if (state.p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let raf = 0;
      root.closest('.fh')?.addEventListener('pointermove', (e) => {
        const ev = e as PointerEvent;
        const r = cv.getBoundingClientRect();
        state.band = Math.max(-6, Math.min(6, ((ev.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 6));
        if (!raf && state.p >= 1) raf = requestAnimationFrame(() => { raf = 0; paint(); });
      });
    }
  }
  let rt = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(paint); });
}
