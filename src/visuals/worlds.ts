/**
 * Worlds: one tab per world. Each panel holds the world's lens and three
 * decisions an institution in it would bring, with the share of simulated
 * futures in which each option holds. Bars draw in when a panel is shown.
 */
export function initWorlds(root: HTMLElement): void {
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-wx]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-wx-p]'));
  if (!tabs.length) return;
  const show = (n: number, focus = false): void => {
    tabs.forEach((t, k) => {
      const on = k === n;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.forEach((p, k) => {
      const on = k === n;
      p.hidden = !on;
      p.classList.remove('is-in');
      if (on) requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('is-in')));
    });
  };
  tabs.forEach((t, k) => {
    t.addEventListener('click', () => show(k));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      show((k + d + tabs.length) % tabs.length, true);
    });
  });
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); show(0); }
  }, { threshold: 0.25 });
  io.observe(root);
}
