/**
 * The ledger drum. A stack of ledger sheets wound on a slab with rounded
 * ends, seen square on: one sheet per day, each with its date and the books
 * as they stood. The day at the as-of line is the last one written; every
 * sheet after it is blank, because nothing leaks from later. Rolling the drum
 * back rewinds the books; rolling forward returns to now.
 *
 * World units are CSS pixels on the front face, so the HTML plate laid over
 * the middle lines up with the paper exactly.
 */
import * as THREE from 'three';

export type Drum = {
  resize: (w: number, h: number, plateH: number) => void;
  /** Days back from now (0 = live). Fractional values roll smoothly. */
  setBack: (days: number) => void;
  render: () => void;
  asOf: () => Date;
  snapshot: () => string;
};

const DAY = 86400000;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FRONT = 0.985;
const LIGHT = new THREE.Vector3(-0.35, 0.75, 0.56).normalize();
// the books of all three worlds, side by side: money, power and compute, trade
const PANELS = ['Reserves', 'Grid load', 'Freight', 'Redemptions', 'Capacity', 'Cargo afloat', 'Collateral', 'Interconnect', 'Letters of credit'];

function rnd(seed: number): () => number {
  let s = Math.abs(Math.floor(seed * 2654435761)) % 2147483647 || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function createDrum(canvas: HTMLCanvasElement, opts: { exporting?: boolean } = {}): Drum {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.exporting });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 20000);
  const mono = document.body.classList.contains('fm') || document.body.classList.contains('fm-doc');
  scene.add(new THREE.HemisphereLight(mono ? 0xffffff : 0xfff6e8, mono ? 0xc4c1ba : 0xb9a98f, 1.25));
  const sun = new THREE.DirectionalLight(mono ? 0xffffff : 0xffe7c4, mono ? 1.55 : 1.7);
  sun.position.set(-0.55, 1, 1.1);
  scene.add(sun);

  const tex = document.createElement('canvas');
  const mkMap = (): THREE.CanvasTexture => {
    const m = new THREE.CanvasTexture(tex);
    m.colorSpace = THREE.SRGBColorSpace;
    m.wrapS = THREE.ClampToEdgeWrapping;
    m.wrapT = THREE.RepeatWrapping;
    m.flipY = false;
    m.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return m;
  };
  let map = mkMap();
  // light is baked per vertex: the front face is lit evenly, the curls fall away into shade
  const paper = new THREE.MeshBasicMaterial({ map, vertexColors: true });
  const edgeMat = new THREE.LineBasicMaterial({ color: mono ? 0xc6c3bc : 0xc9bfae, transparent: true, opacity: 0.34 });

  const plateMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(mono ? '#F4F2EE' : '#f7f3eb').multiplyScalar(FRONT) });
  const ruleMat = new THREE.MeshBasicMaterial({ color: mono ? 0x141413 : 0x2a2620 });
  let plate: THREE.Group | null = null;
  let mesh: THREE.Mesh | null = null;
  let edges: THREE.Group | null = null;
  let W = 400, H = 200, D = 60, R = 40, P = 1;
  let ROWS = 24, rowPx = 120, sAsof = 0, phase = 0, firstBelow = 0;
  let back = 0;
  const midnight = (): number => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  let now0 = midnight();
  let drawnBase = NaN;
  let texW = 2048, texH = 2048, k = 1;

  // ---- one sheet: the books for one day, or a blank sheet if not yet known
  const rowCache = new Map<string, HTMLCanvasElement>();
  const drawRow = (day: number, known: boolean, isAsof: boolean): HTMLCanvasElement => {
    const key = `${day}|${known}|${isAsof}|${texW}|${rowPx}|${mono ? 1 : 0}`;
    const hit = rowCache.get(key);
    if (hit) return hit;
    const c = document.createElement('canvas');
    const rh = Math.round(rowPx * k);
    c.width = texW; c.height = rh;
    const g = c.getContext('2d')!;
    const date = new Date(now0 + day * DAY);
    const wkend = date.getDay() === 0 || date.getDay() === 6;
    g.fillStyle = mono ? (wkend ? '#ECEAE4' : '#F4F2EE') : (wkend ? '#f1ece2' : '#f6f2ea');
    g.fillRect(0, 0, texW, rh);
    // sheet edge and faint ledger rule
    g.fillStyle = mono ? 'rgba(20,20,19,0.16)' : 'rgba(60,48,32,0.18)'; g.fillRect(0, rh - Math.max(1, k), texW, Math.max(1, k));
    g.fillStyle = mono ? 'rgba(20,20,19,0.05)' : 'rgba(60,48,32,0.06)'; g.fillRect(0, 0, texW, Math.max(1, k));
    const pad = 12 * k, gut = 132 * k, by = rh - pad; // everything sits on the sheet's lower edge
    g.textBaseline = 'alphabetic';
    // the date: weekday and month over the day number
    g.font = `500 ${Math.round(12 * k)}px "IBM Plex Mono", monospace`;
    g.fillStyle = isAsof
      ? (mono ? '#141413' : (getComputedStyle(document.body).getPropertyValue('--asof-t').trim() || '#C76E00'))
      : known
        ? (mono ? '#686661' : '#6f6a62')
        : (mono ? 'rgba(20,20,19,0.34)' : 'rgba(111,106,98,0.42)');
    g.fillText(`${isAsof ? 'As of · ' : ''}${WK[date.getDay()]} · ${MON[date.getMonth()]}`.toUpperCase(), pad, by - 32 * k);
    g.fillStyle = known ? (mono ? '#141413' : '#1d1a16') : (mono ? 'rgba(20,20,19,0.2)' : 'rgba(29,26,22,0.24)');
    g.font = `400 ${Math.round(30 * k)}px Geist, Helvetica, Arial, sans-serif`;
    g.fillText(String(date.getDate()), pad, by - 2 * k);
    if (isAsof) { g.fillStyle = mono ? '#141413' : (getComputedStyle(document.body).getPropertyValue('--asof').trim() || '#E88A00'); g.fillRect(0, 0, 4 * k, rh); }
    // the panels: a title, then the figures, bottom-aligned
    const nP = Math.max(1, Math.min(PANELS.length, Math.floor((texW - gut) / (230 * k))));
    const pw = (texW - gut - pad) / nP;
    const r = rnd(day * 31 + 7);
    const lines = Math.max(1, Math.min(3, Math.floor((rh - pad * 2 - 18 * k) / (15 * k))));
    const top = by - (lines - 1) * 15 * k - 18 * k;
    for (let p = 0; p < nP; p++) {
      const x0 = gut + p * pw;
      g.fillStyle = mono ? 'rgba(20,20,19,0.14)' : 'rgba(60,48,32,0.16)'; g.fillRect(x0, pad * 0.6, Math.max(1, k), rh - pad * 1.2);
      g.font = `500 ${Math.round(12 * k)}px "IBM Plex Mono", monospace`;
      g.fillStyle = known ? (mono ? '#76746E' : '#8a857c') : (mono ? 'rgba(20,20,19,0.34)' : 'rgba(138,133,124,0.45)');
      g.fillText(PANELS[(p + (day & 3)) % PANELS.length]!.toUpperCase(), x0 + 12 * k, top);
      if (!known) {
        g.fillStyle = mono ? 'rgba(20,20,19,0.07)' : 'rgba(60,48,32,0.08)';
        for (let l = 0; l < lines; l++) g.fillRect(x0 + 12 * k, top + (12 + l * 15) * k, pw - 28 * k, Math.max(1, k * 0.8));
        continue;
      }
      const cols = Math.max(2, Math.min(4, Math.floor(pw / (66 * k))));
      g.font = `400 ${Math.round(12 * k)}px "IBM Plex Mono", monospace`;
      for (let l = 0; l < lines; l++) for (let cI = 0; cI < cols; cI++) {
        const v = r();
        const lit = r() < 0.045;
        g.fillStyle = lit
          ? (mono ? '#141413' : (getComputedStyle(document.body).getPropertyValue('--asof-t').trim() || '#C76E00'))
          : v < 0.1
            ? (mono ? '#928F88' : '#9a948a')
            : (mono ? '#1E1D1B' : '#2a2620');
        const n = v < 0.5 ? (v * 900 + 10).toFixed(1) : String(Math.round(v * 99));
        g.fillText(n, x0 + 12 * k + cI * ((pw - 24 * k) / cols), top + (16 + l * 15) * k);
      }
    }
    if (rowCache.size > 400) rowCache.clear();
    rowCache.set(key, c);
    return c;
  };

  const wrap = (kk: number): number => (kk >= ROWS / 2 ? kk - ROWS : kk);
  const redraw = (base: number, f: number): void => {
    const g = tex.getContext('2d')!;
    const asofRow = sAsof + Math.floor(f);
    const asofDay = base + asofRow;
    for (let kk = 0; kk < ROWS; kk++) {
      const rel = wrap(kk);
      const d = rel <= asofRow ? base + rel : asofDay + 1 + Math.max(0, kk - firstBelow);
      const known = d <= asofDay;
      g.drawImage(drawRow(d, known, d === asofDay), 0, Math.round(kk * rowPx * k));
    }
    map.needsUpdate = true;
  };

  // ---- the slab: a rounded-end profile in y-z, carried across x
  const build = (): void => {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    if (edges) { scene.remove(edges); edges.traverse((o) => (o as THREE.LineSegments).geometry?.dispose()); }
    const segs: Array<[number, number, number, number, number]> = []; // y, z, ny, nz, s
    const fy = H - R, fz = D - R;
    const arcN = 24;
    let s = 0;
    const push = (y: number, z: number, ny: number, nz: number): void => {
      if (segs.length) { const p = segs[segs.length - 1]!; s += Math.hypot(y - p[0], z - p[1]); }
      segs.push([y, z, ny, nz, s]);
    };
    // front face, top to bottom
    for (let i = 0; i <= 20; i++) push(fy - (2 * fy * i) / 20, D, 0, 1);
    // bottom curl (front to back)
    for (let i = 1; i <= arcN; i++) { const a = (Math.PI * i) / arcN; push(-fy - R * Math.sin(a), fz + R * Math.cos(a) - 0, -Math.sin(a), Math.cos(a)); }
    // back face, bottom to top
    for (let i = 1; i <= 20; i++) push(-fy + (2 * fy * i) / 20, -D + 0, 0, -1);
    // top curl (back to front)
    for (let i = 1; i <= arcN; i++) { const a = (Math.PI * i) / arcN; push(fy + R * Math.sin(a), -fz - R * Math.cos(a) + 0, Math.sin(a), -Math.cos(a)); }
    P = s;
    // the back face sits at z = -D only if fz uses D-R on both ends; keep the slab symmetric
    const nx = 48;
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    for (let j = 0; j < segs.length; j++) {
      const [y, z, ny, nz, sj] = segs[j]!;
      for (let i = 0; i <= nx; i++) {
        const x = -W + (2 * W * i) / nx;
        pos.push(x, y, z); nor.push(0, ny, nz); uv.push(i / nx, sj / P);
        const lit = nz > 0.999 ? FRONT : Math.max(0.42, 0.62 + 0.34 * (ny * LIGHT.y + nz * LIGHT.z) + 0.18 * nz);
        const warm = 1 - (FRONT - lit) * 0.18;
        col.push(lit, lit * warm, lit * warm * warm);
      }
    }
    for (let j = 0; j < segs.length - 1; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + nx + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    mesh = new THREE.Mesh(geo, paper);
    scene.add(mesh);
    // the stacked edges of the sheets on each end, seen where the slab turns
    edges = new THREE.Group();
    for (const side of [-1, 1]) {
      const pts: number[] = [];
      for (let l = 1; l <= 16; l++) {
        const inset = l * Math.min(R, D) / 30;
        const rr = Math.max(2, R - inset), hh = H - inset, dd = D - inset;
        const loop: Array<[number, number]> = [];
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const cy = Math.cos(a) >= 0 ? hh - rr : -(hh - rr);
          const cz = Math.sin(a) >= 0 ? dd - rr : -(dd - rr);
          loop.push([cy + rr * Math.cos(a), cz + rr * Math.sin(a)]);
        }
        for (let i = 0; i < loop.length - 1; i++) pts.push(side * W, loop[i]![0], loop[i]![1], side * W, loop[i + 1]![0], loop[i + 1]![1]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      edges.add(new THREE.LineSegments(g, edgeMat));
    }
    scene.add(edges);
  };

  let cw = 1, ch = 1;
  const resize = (w: number, h: number, plateH: number): void => {
    cw = Math.max(1, w); ch = Math.max(1, h);
    renderer.setSize(cw, ch, false);
    // units are pixels on the front face
    W = cw / 2 - Math.min(64, cw * 0.05);
    H = ch / 2 - 6;
    R = Math.min(H * 0.3, Math.max(30, (H - plateH / 2) * 0.42));
    D = R + Math.min(40, R * 0.4);
    camera.aspect = cw / ch;
    const dist = ch / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, D + dist);
    camera.near = 1; camera.far = D + dist + 4000;
    camera.lookAt(0, 0, D);
    camera.updateProjectionMatrix();
    build();
    if (plate) scene.remove(plate);
    plate = new THREE.Group();
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, plateH), plateMat);
    pm.position.set(0, 0, D + 0.6);
    plate.add(pm);
    for (const sgn of [-1, 1]) {
      const rl = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, 1.4), ruleMat);
      rl.position.set(0, sgn * plateH / 2, D + 0.8);
      plate.add(rl);
    }
    scene.add(plate);
    rowPx = Math.max(78, Math.min(112, (H - R - plateH / 2) * 0.9 || 96));
    ROWS = Math.max(8, Math.round(P / rowPx));
    rowPx = P / ROWS;
    // the plate's top edge falls on a sheet boundary: today's sheet sits just
    // above the words, the unwritten sheets just below them
    const s1 = (H - R) - plateH / 2;
    const up = Math.ceil(s1 / rowPx - 1e-4);
    phase = up - s1 / rowPx;
    sAsof = up - 1;
    // the first sheet that shows under the words: the ones behind them don't count
    firstBelow = Math.floor(up + plateH / rowPx - 0.6) + 1;
    k = Math.min(2, renderer.getPixelRatio());
    texW = Math.min(4096, Math.round(2 * W * k));
    k = texW / (2 * W);
    texH = Math.min(8192, Math.round(P * k));
    k = Math.min(k, texH / P);
    tex.width = texW; tex.height = Math.round(ROWS * rowPx * k);
    map.dispose(); map = mkMap(); paper.map = map; paper.needsUpdate = true;
    rowCache.clear();
    drawnBase = NaN;
    setBack(back);
  };

  const setBack = (days: number): void => {
    back = Math.max(0, days);
    const o = -back;
    const base0 = -Math.floor(sAsof);
    const fl = Math.floor(o + 0.02);
    const base = base0 + fl;
    const f = Math.max(0, o - fl);
    if (base !== drawnBase) { drawnBase = base; redraw(base, 0); }
    map.offset.set(0, (f + phase) / ROWS);
  };

  // a page left open past midnight turns to the new day
  setInterval(() => {
    const m = midnight();
    if (m === now0) return;
    now0 = m; rowCache.clear(); drawnBase = NaN; setBack(back); render();
  }, 30000);
  const asOf = (): Date => new Date(now0 - Math.round(back) * DAY);
  const render = (): void => { renderer.render(scene, camera); };
  const snapshot = (): string => { render(); return canvas.toDataURL('image/png'); };
  return { resize, setBack, render, asOf, snapshot };
}
