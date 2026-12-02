/**
 * The index: a full-screen sheet listing the six parts of the site. Each item
 * shows a short preview; the preview links to the full page. Escape closes it
 * and focus returns to the button that opened it.
 */
export function initIndex(): void {
  const ix = document.querySelector<HTMLElement>('[data-ix]');
  if (!ix) return;
  const openers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ix-open]'));
  const close = ix.querySelector<HTMLButtonElement>('[data-ix-close]');
  const items = Array.from(ix.querySelectorAll<HTMLButtonElement>('[data-ix-item]'));
  const panels = Array.from(ix.querySelectorAll<HTMLElement>('[data-ix-panel]'));
  let back: HTMLElement | null = null;

  const show = (n: string): void => {
    items.forEach((b) => b.setAttribute('aria-current', String(b.dataset['ixItem'] === n)));
    panels.forEach((p) => { p.hidden = p.dataset['ixPanel'] !== n; });
  };
  const open = (from: HTMLElement, n?: string): void => {
    back = from;
    if (n) show(n);
    ix.hidden = false;
    document.documentElement.classList.add('ix-open');
    openers.forEach((o) => o.setAttribute('aria-expanded', 'true'));
    requestAnimationFrame(() => ix.classList.add('is-open'));
    close?.focus();
  };
  const shut = (): void => {
    ix.classList.remove('is-open');
    ix.hidden = true;
    document.documentElement.classList.remove('ix-open');
    openers.forEach((o) => o.setAttribute('aria-expanded', 'false'));
    back?.focus();
  };

  // open on this page's own entry
  const here = document.body.dataset['ix'];
  if (here) show(here);
  openers.forEach((o) => o.addEventListener('click', () => open(o, o.dataset['ixOpen'] || undefined)));
  close?.addEventListener('click', shut);
  items.forEach((b) => {
    b.addEventListener('click', () => show(b.dataset['ixItem']!));
    b.addEventListener('mouseenter', () => { if (matchMedia('(hover: hover)').matches) show(b.dataset['ixItem']!); });
  });
  ix.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); shut(); return; }
    if (e.key !== 'Tab') return;
    const f = Array.from(ix.querySelectorAll<HTMLElement>('button, a[href]')).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0]!, lastEl = f[f.length - 1]!;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
  });
}
