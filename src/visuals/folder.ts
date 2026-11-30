/**
 * Folder cards: one component for every object on the site (the three
 * distinctions, the worlds, the record). A double hairline outline with a
 * single raised tab, drawn to the card's real size so the tab never stretches.
 */
const R = 16, SHOULDER = 40, STEP = 34, INSET = 8;

function path(w: number, h: number, i: number): string {
  const r = R - i * 0.5, x0 = Math.min(w * 0.4, 172);
  const L = 0.6 + i, T = 0.6 + i, Rt = w - 0.6 - i, B = h - 0.6 - i, S = SHOULDER + i;
  return `M${L} ${S + r}A${r} ${r} 0 0 1 ${L + r} ${S}H${x0 - i * 0.41}L${x0 + STEP - i * 0.41} ${T}H${Rt - r}A${r} ${r} 0 0 1 ${Rt} ${T + r}V${B - r}A${r} ${r} 0 0 1 ${Rt - r} ${B}H${L + r}A${r} ${r} 0 0 1 ${L} ${B - r}Z`;
}

function draw(card: HTMLElement): void {
  const svg = card.querySelector<SVGSVGElement>(':scope > .fo__frame');
  if (!svg) return;
  const w = card.clientWidth, h = card.clientHeight;
  if (!w || !h) return;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.querySelector('.fo__o')?.setAttribute('d', path(w, h, 0));
  svg.querySelector('.fo__i')?.setAttribute('d', path(w, h, INSET));
}

export function initFolders(root: ParentNode): void {
  const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-folder]'));
  if (!cards.length) return;
  const ro = new ResizeObserver((es) => es.forEach((e) => draw(e.target as HTMLElement)));
  cards.forEach((c) => { draw(c); ro.observe(c); });
}
