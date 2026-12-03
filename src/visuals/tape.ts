/**
 * How it works: the tape transport. A charcoal console with two reels behind
 * smoked glass (the past on the left, the futures on the right), a counter,
 * a phosphor scope and four keys: Model, Simulate, Intervene, Calibrate.
 *
 * Inside the Record (`[data-tc-inline]`), the console sits cleanly in document
 * flow without hijacking scroll: keys wind the reels to each step, gentle
 * auto-advance cycles through the four steps while visible (pausing on hover
 * or manual selection), and scrolling adds subtle inertia to the hubs.
 * On `/classic/`, the original scroll-pinned track remains intact.
 */
import { prefersReducedMotion } from '../lib/prefers';

let AMBER = '255,179,63';
const NS = 'http://www.w3.org/2000/svg';

function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Path = number[];
const fan = ((): Path[] => {
  const r = seeded(17);
  const out: Path[] = [];
  for (let i = 0; i < 64; i++) {
    const drift = (r() - 0.48) * 0.9;
    const vol = 0.35 + r() * 0.5;
    let y = 0, v = 0;
    const p: Path = [0];
    for (let t = 1; t <= 60; t++) {
      v = v * 0.86 + (r() - 0.5) * vol * 0.22 + drift * 0.012;
      y += v;
      p.push(y);
    }
    out.push(p);
  }
  return out;
})();
const MAXV = Math.max(...fan.flat().map(Math.abs));
const COV = -0.42 * MAXV;
const held: Path = ((): Path => {
  const p: Path = [0];
  for (let t = 1; t <= 60; t++) p.push((Math.sin(t / 9) * 0.06 + Math.min(0.22, t * 0.005)) * MAXV);
  return p;
})();

export function initTape(root: HTMLElement): void {
  const inline = root.hasAttribute('data-tc-inline');
  const track = root.querySelector<HTMLElement>('[data-tc-track]');
  const keys = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tc-key]'));
  const caps = Array.from(root.querySelectorAll<HTMLElement>('[data-tc-cap]'));
  const scope = root.querySelector<HTMLCanvasElement>('.tc__scope canvas');
  const phos = getComputedStyle(root).getPropertyValue('--phos').trim();
  if (phos) AMBER = phos;
  const reels = root.querySelector<SVGSVGElement>('.tc__reels');
  const counter = root.querySelector<HTMLElement>('[data-tc-count]');
  const scopeLab = root.querySelector<HTMLElement>('[data-tc-lab]');
  const scrollRoot = root.closest<HTMLElement>('[data-rec-scroll]');
  if (!scope || !reels) return;
  const reduced = prefersReducedMotion();
  const pinQ = matchMedia('(min-width: 1024px) and (min-height: 680px)');

  let step = 1, stepAt = performance.now(), p = 0, targetP = 0, visible = false, raf = 0, spin = 0;
  let manual = false, hovered = false;
  const AUTO_MS = 5400;
  const LABS = ['', 'Model · world state, as of', 'Simulate · futures of the plan', 'Intervene · agents by role', 'Calibrate · recorded, then scored'];

  const setStep = (n: number): void => {
    if (n === step && keys[n - 1]?.classList.contains('is-down')) return;
    step = n;
    stepAt = performance.now();
    if (inline) targetP = (n - 1) / 3;
    keys.forEach((k, i) => {
      const on = i + 1 === n;
      k.classList.toggle('is-down', on);
      k.setAttribute('aria-pressed', String(on));
    });
    caps.forEach((c) => c.classList.toggle('is-on', c.dataset['tcCap'] === String(n)));
    if (scopeLab) scopeLab.textContent = LABS[n]!;
  };

  // ---- reels: tape winds from the past to the futures
  const reel = (cx: number, cy: number, cls: string): SVGGElement => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', cls);
    g.setAttribute('transform', `translate(${cx} ${cy})`);
    g.innerHTML = `<circle class="tc__pack" r="60"/><g class="tc__hub"><circle r="44" class="tc__flange"/>${[0, 120, 240].map((a) => `<path d="M0 0L${(30 * Math.cos(((a - 22) * Math.PI) / 180)).toFixed(1)} ${(30 * Math.sin(((a - 22) * Math.PI) / 180)).toFixed(1)}A30 30 0 0 1 ${(30 * Math.cos(((a + 22) * Math.PI) / 180)).toFixed(1)} ${(30 * Math.sin(((a + 22) * Math.PI) / 180)).toFixed(1)}Z" class="tc__win"/>`).join('')}<circle r="9" class="tc__spindle"/>${[0, 60, 120, 180, 240, 300].map((a) => `<rect x="-1.5" y="-12" width="3" height="5" transform="rotate(${a})" class="tc__tooth"/>`).join('')}</g>`;
    reels.appendChild(g);
    return g;
  };
  const tape = document.createElementNS(NS, 'path');
  tape.setAttribute('class', 'tc__tape');
  reels.appendChild(tape);
  const L = reel(118, 150, 'tc__reel'), Rr = reel(362, 150, 'tc__reel');
  const head = document.createElementNS(NS, 'g');
  head.innerHTML = '<circle cx="176" cy="292" r="8" class="tc__guide"/><circle cx="304" cy="292" r="8" class="tc__guide"/><rect x="220" y="286" width="40" height="22" rx="2" class="tc__head"/>';
  reels.appendChild(head);

  const drawReels = (): void => {
    const rl = 46 + 58 * (1 - p), rr = 46 + 58 * p;
    L.querySelector('.tc__pack')!.setAttribute('r', rl.toFixed(1));
    Rr.querySelector('.tc__pack')!.setAttribute('r', rr.toFixed(1));
    const travel = p * 5200 + spin;
    L.querySelector('.tc__hub')!.setAttribute('transform', `rotate(${((travel / rl) * 57.3 * 0.35).toFixed(1)})`);
    Rr.querySelector('.tc__hub')!.setAttribute('transform', `rotate(${((travel / rr) * 57.3 * 0.35).toFixed(1)})`);
    tape.setAttribute('d', `M${118 - rl * 0.2} ${150 + rl * 0.98}L168 299L232 299L248 299L312 299L${362 + rr * 0.2} ${150 + rr * 0.98}`);
    if (counter) counter.textContent = String(Math.round(p * 999)).padStart(3, '0');
  };

  // ---- the scope
  const g = scope.getContext('2d')!;
  let SW = 0, SH = 0, dpr = 1;
  const fit = (): void => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const r = scope.getBoundingClientRect();
    SW = r.width;
    SH = r.height;
    scope.width = Math.round(SW * dpr);
    scope.height = Math.round(SH * dpr);
  };
  const glow = (a: number, w = 1.2, blur = 6): void => {
    g.strokeStyle = `rgba(${AMBER},${a})`;
    g.fillStyle = `rgba(${AMBER},${a})`;
    g.lineWidth = w;
    g.shadowColor = `rgba(${AMBER},${Math.min(1, a + 0.2)})`;
    g.shadowBlur = blur;
  };
  const text = (s: string, x: number, y: number, a = 0.9, align: CanvasTextAlign = 'left', size = 12): void => {
    g.font = `500 ${size}px "IBM Plex Mono", monospace`;
    g.textAlign = align;
    glow(a, 1, 4);
    g.fillText(s.toUpperCase(), x, y);
  };
  const ease = (t: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  const drawFan = (t: number, mode: 'sim' | 'int'): void => {
    const x0 = 46, x1 = SW - 24, y0 = 34, y1 = SH - 40, mid = (y0 + y1) / 2, sc = ((y1 - y0) / 2 - 6) / MAXV;
    const cov = mid - COV * sc;
    g.save();
    g.beginPath();
    g.rect(x0, y0 - 6, x1 - x0 + 2, y1 - y0 + 6);
    g.clip();
    const X = (i: number): number => x0 + ((x1 - x0) * i) / 60;
    const Y = (v: number): number => mid - v * sc;
    glow(0.25, 1, 0);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0, y1);
    g.lineTo(x1, y1);
    g.stroke();
    g.setLineDash([5, 5]);
    glow(0.6, 1, 4);
    g.beginPath();
    g.moveTo(x0, cov);
    g.lineTo(x1, cov);
    g.stroke();
    g.setLineDash([]);
    text('Covenant', x1, cov - 6, 0.7, 'right');
    text('Now', x0, y1 + 18, 0.6, 'left');
    text('Futures →', x1, y1 + 18, 0.6, 'right');
    const k = mode === 'sim' ? ease(t / 2.6) : 1;
    const n = Math.floor(60 * k);
    for (const pth of fan) {
      let broke = -1;
      for (let i = 1; i <= n; i++) if (pth[i]! < COV) { broke = i; break; }
      glow(mode === 'int' ? 0.12 : broke > 0 ? 0.55 : 0.22, mode === 'int' ? 0.8 : 1, mode === 'int' ? 0 : 3);
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const x = X(i), y = Y(pth[i]!);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
      if (mode === 'sim' && broke > 0) {
        glow(0.95, 1, 8);
        g.beginPath();
        g.arc(X(broke), Y(pth[broke]!), 2.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    if (mode === 'sim') text(n >= 60 ? 'Where it breaks: marked' : 'Running futures…', x0 + 10, y0 + 4, 0.85);
    if (mode === 'int') {
      const m = Math.floor(60 * ease((t - 0.6) / 2.2));
      glow(1, 2.4, 12);
      g.beginPath();
      for (let i = 0; i <= m; i++) {
        const x = X(i), y = Y(held[i]!);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
      if (m >= 60) text('The change that holds', X(60), Y(held[60]!) - 14, 1, 'right');
      // everyone who reacts, across the three worlds and the rules over them
      const roles = ['Counterparties', 'Grid operators', 'Carriers', 'Regulators'];
      roles.forEach((r, i) => {
        const on = Math.floor(t * 2.2) % roles.length === i;
        glow(on ? 1 : 0.35, 1, on ? 10 : 0);
        g.beginPath();
        g.arc(x0 + 14, y0 + 2 + i * 18, 3, 0, Math.PI * 2);
        g.fill();
        text(r, x0 + 24, y0 + 6 + i * 18, on ? 1 : 0.5);
      });
    }
  };

  const drawModel = (t: number): void => {
    // what the three worlds actually run on: money, power, trade (grid, vessels, satellites), and the rules
    const srcs = ['Ledgers', 'Contracts', 'Market data', 'Grid telemetry', 'Vessel tracks', 'Satellite feeds', 'Rules & filings'];
    const narrow = SW < 440;
    const bw = narrow ? Math.min(124, SW * 0.42) : Math.min(170, SW * 0.3);
    const bx = narrow ? SW - bw / 2 - 12 : SW * 0.66;
    const by = SH / 2, bh = 62;
    g.font = '500 12px "IBM Plex Mono", monospace';
    const labelW = Math.max(...srcs.map((s) => g.measureText(s.toUpperCase()).width));
    srcs.forEach((s, i) => {
      const y = 30 + (i * (SH - 60)) / (srcs.length - 1);
      const lit = ease(t * 1.4 - i * 0.22);
      text(s, 20, y + 4, 0.35 + 0.6 * lit);
      const sx = 20 + labelW + 14, ex = bx - bw / 2;
      glow(0.18 + 0.4 * lit, 1, 0);
      g.beginPath();
      g.moveTo(sx, y);
      const k = Math.min(80, (ex - sx) * 0.45); // curves scale to the room they have
      g.bezierCurveTo(sx + k, y, ex - k, by, ex, by);
      g.stroke();
      const u = (t * 0.45 + i * 0.17) % 1;
      const x = sx + (ex - sx) * u, yy = y + (by - y) * (u * u * (3 - 2 * u));
      glow(0.95, 1, 10);
      g.beginPath();
      g.arc(x, yy, 2.2, 0, Math.PI * 2);
      g.fill();
    });
    glow(0.9, 1.4, 10);
    g.strokeRect(bx - bw / 2, by - bh / 2, bw, bh);
    text('World state', bx, by - 6, 1, 'center', 13);
    text(narrow ? 'Locked' : 'Look-ahead locked', bx, by + 14, 0.6, 'center');
    text('One clock', bx, by + bh / 2 + 22, 0.55, 'center');
  };

  const rec = root.querySelector<HTMLElement>('[data-tc-rec]');
  const drawCal = (t: number): void => {
    if (rec) {
      const sec = Math.floor(97 + t);
      rec.textContent = `00:${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }
    const x0 = 40, x1 = SW - 30, y = SH * 0.58;
    glow(0.3, 1, 0);
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
    const tr = x0 + (x1 - x0) * 0.12, ts = x0 + (x1 - x0) * 0.78;
    const ph = t % 7;
    glow(1, 1, 8);
    g.beginPath();
    g.moveTo(tr, y - 10);
    g.lineTo(tr, y + 10);
    g.stroke();
    text('Recorded', tr, y + 30, 0.9, 'center');
    text('before the outcome', tr, y + 46, 0.5, 'center');
    const a = ease(ph / 0.8);
    glow(0.5 * a, 1, 0);
    g.fillStyle = `rgba(${AMBER},${0.16 * a})`;
    g.fillRect(ts - 60, y - 70, 120, 50);
    g.strokeRect(ts - 60, y - 70, 120, 50);
    text('Expected', ts, y - 80, 0.8 * a, 'center');
    glow(0.35 * a, 1, 0);
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(tr, y - 45);
    g.lineTo(ts - 60, y - 45);
    g.stroke();
    g.setLineDash([]);
    const land = ease((ph - 1.6) / 1.2);
    if (land > 0) {
      const yy = y - 130 + (y - 45 - (y - 130)) * land;
      glow(1, 1, 14);
      g.beginPath();
      g.arc(ts + 18, yy, 5, 0, Math.PI * 2);
      g.fill();
      text('Actual', ts + 30, yy - 8, land, 'left');
    }
    if (ph > 3.2) {
      glow(1, 1, 8);
      g.beginPath();
      g.moveTo(ts, y - 10);
      g.lineTo(ts, y + 10);
      g.stroke();
      text('Settled · scored', ts, y + 30, 0.95, 'center');
    }
    if (ph > 4.3) text('Agent updated', ts, y + 46, 0.7, 'center');
  };

  const draw = (now: number): void => {
    raf = 0;
    if (!SW) fit();
    const paused = document.body.classList.contains('motion-paused');

    if (inline && !reduced && !paused && !manual && !hovered && visible && now - stepAt >= AUTO_MS) {
      setStep((step % 4) + 1);
    }

    if (inline) {
      p = reduced ? targetP : p + (targetP - p) * 0.1;
      if (Math.abs(targetP - p) < 0.001) p = targetP;
    }

    const t = reduced || paused ? 9 : (now - stepAt) / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, SW, SH);
    g.shadowBlur = 0;
    root.classList.toggle('is-rec', step === 4);
    if (step === 1) drawModel(t);
    else if (step === 2) drawFan(t, 'sim');
    else if (step === 3) drawFan(t, 'int');
    else drawCal(t);

    if ((inline || !pinQ.matches) && !reduced && !paused) spin += 1.9;
    drawReels();
    if (visible && !reduced && !paused) raf = requestAnimationFrame(draw);
  };
  const kick = (): void => {
    if (!raf) raf = requestAnimationFrame(draw);
  };

  if (inline) {
    root.style.setProperty('--open', '1');
    root.addEventListener('pointerenter', () => { hovered = true; });
    root.addEventListener('pointerleave', () => { hovered = false; stepAt = performance.now(); kick(); });
    let lastSc = scrollRoot?.scrollTop ?? 0;
    scrollRoot?.addEventListener('scroll', () => {
      const cur = scrollRoot.scrollTop;
      if (visible && !reduced) {
        spin += (cur - lastSc) * 0.35;
        drawReels();
      }
      lastSc = cur;
    }, { passive: true });
  } else {
    const OPEN = 0.1;
    const onScroll = (): void => {
      if (!track || !pinQ.matches) return;
      const r = track.getBoundingClientRect();
      const run = Math.max(1, track.offsetHeight - innerHeight);
      p = Math.min(1, Math.max(0, -r.top / run));
      root.style.setProperty('--open', Math.min(1, p / OPEN).toFixed(3));
      const n = p < OPEN ? 1 : Math.min(4, 1 + Math.floor(((p - OPEN) / (1 - OPEN)) * 4));
      if (n !== step) setStep(n);
      kick();
    };
    addEventListener('scroll', onScroll, { passive: true });
    if (!pinQ.matches) root.style.setProperty('--open', '1');
    onScroll();
  }

  keys.forEach((k, i) =>
    k.addEventListener('click', () => {
      if (!inline && track && pinQ.matches) {
        const run = track.offsetHeight - innerHeight;
        const target = 0.1 + (0.9 * (i + 0.5)) / 4;
        scrollTo({ top: track.getBoundingClientRect().top + scrollY + run * target, behavior: reduced ? 'auto' : 'smooth' });
      } else {
        manual = true;
        setStep(i + 1);
        kick();
      }
    }),
  );

  addEventListener('resize', () => {
    fit();
    kick();
  });
  new IntersectionObserver(
    (es) => {
      visible = es.some((e) => e.isIntersecting);
      if (visible) {
        stepAt = performance.now();
        kick();
      }
    },
    { root: scrollRoot, threshold: 0.08 },
  ).observe(root);

  setStep(1);
  keys[0]?.classList.add('is-down');
  fit();
  kick();
}
