/**
 * The record: one paper document holding every section of the site, opened
 * over the dark home. It grows out of whatever opened it (the pill, a header
 * link), then the home steps back and the record scrolls to its section.
 *
 * The record lives in the page's own flow while open, so every figure inside
 * it (the pinned transport, the replay, the plates) works on window scroll as
 * it always has. Each section has its own URL (/mission/, /worlds/ ...);
 * those URLs load the home with the record already open there.
 */
import { prefersReducedMotion } from '../lib/prefers';

/** history can be unavailable (a sandboxed preview): never let it stop the page */
const hist = (kind: 'push' | 'replace', state: unknown, url: string): void => {
  try { if (kind === 'push') history.pushState(state, '', url); else history.replaceState(state, '', url); } catch { /* ignore */ }
};

const PATHS: Record<string, string> = { mission: '/mission/', 'how-it-works': '/how-it-works/', worlds: '/worlds/', work: '/discuss/', blog: '/blog/', join: '/join/' };
const BY_PATH: Record<string, string> = Object.fromEntries(Object.entries(PATHS).map(([k, v]) => [v, k]));
const TITLES: Record<string, string> = { mission: 'Mission', 'how-it-works': 'How it works', worlds: 'Worlds', work: 'Discuss a decision', blog: 'Blog', join: 'Join' };
const TABS: Record<string, { h: string; p: string; label: string; topic: string }> = {
  decision: { h: 'What decision are you facing?', p: 'Tell us what you’re weighing, what’s at stake, and what would change your mind.', label: 'The decision you want to discuss', topic: 'Decision' },
  partner: { h: 'Become a design partner.', p: 'Design partners shape a Foresight Machine around their own institution, from its first question to a machine its people rely on.', label: 'Your institution, and the decisions that matter most', topic: 'Design partner' },
};

export function initRecord(onFirstOpen: (rec: HTMLElement) => void): void {
  const rec = document.querySelector<HTMLElement>('[data-rec]');
  const home = document.querySelector<HTMLElement>('[data-home]');
  const fx = document.querySelector<HTMLElement>('[data-rec-fx]');
  const ledger = document.querySelector<HTMLElement>('[data-ledger]');
  if (!rec || !home) return;
  const reduce = prefersReducedMotion();
  const bar = rec.querySelector<HTMLElement>('.rec-bar')!;
  const rail = rec.querySelector<HTMLElement>('[data-rail]');
  const links = Array.from(rec.querySelectorAll<HTMLAnchorElement>('.rec-ix a[data-go]'));
  const secs = Array.from(rec.querySelectorAll<HTMLElement>('[data-rs]'));
  let open = false, mounted = false, busy = false, current = '', back: HTMLElement | null = null;

  const barH = (): number => bar.getBoundingClientRect().height + (matchMedia('(max-width: 900px)').matches ? (rec.querySelector<HTMLElement>('.rec-ix')?.offsetHeight ?? 0) : 0);
  const top = (id: string): number => {
    const el = rec.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    return el ? el.getBoundingClientRect().top + window.scrollY - barH() + 1 : 0;
  };
  const away = (v: boolean): void => { ledger?.dispatchEvent(new CustomEvent('fm:away', { detail: v })); };

  const setTab = (t: string): void => {
    const d = TABS[t]; if (!d) return;
    rec.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset['tab'] === t)));
    const set = (sel: string, txt: string): void => { const el = rec.querySelector<HTMLElement>(sel); if (el) el.textContent = txt; };
    set('[data-tab-h]', d.h); set('[data-tab-p]', d.p); set('[data-tab-label]', d.label);
    const inp = rec.querySelector<HTMLInputElement>('[data-tab-topic]'); if (inp) inp.value = d.topic;
  };

  const sync = (): void => {
    if (!open) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (rail) rail.style.transform = `scaleY(${max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0})`;
    const y = scrollY + barH() + innerHeight * 0.25;
    let on = secs[0]?.id ?? '';
    for (const s of secs) if (s.getBoundingClientRect().top + scrollY <= y) on = s.id;
    if (on !== current) {
      current = on;
      links.forEach((a) => { const hit = a.dataset['go'] === on; a.classList.toggle('on', hit); if (hit) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (PATHS[on] && location.pathname !== PATHS[on]) hist('replace', { rec: on }, PATHS[on]!);
      document.title = `${TITLES[on]} · Foresight Machines`;
    }
  };

  const reveal = (at: string, smooth = false): void => {
    window.scrollTo({ top: top(at), behavior: smooth && !reduce ? 'smooth' : 'auto' });
    current = ''; sync();
  };

  const show = (at: string): void => {
    rec.hidden = false;
    document.body.classList.add('is-rec');
    open = true; away(true);
    if (!mounted) { mounted = true; onFirstOpen(rec); }
    requestAnimationFrame(() => { reveal(at); rec.classList.add('is-in'); });
    (rec.querySelector<HTMLElement>('.rec-x'))?.focus({ preventScroll: true });
  };

  const openAt = (at: string, from?: HTMLElement | null, push = true): void => {
    if (busy) return;
    if (open) { reveal(at, true); if (push && PATHS[at]) hist('replace', { rec: at }, PATHS[at]!); return; }
    back = from ?? null;
    if (push && PATHS[at]) hist('push', { rec: at }, PATHS[at]!);
    if (reduce || !fx || !from) { show(at); return; }
    busy = true;
    const r = from.getBoundingClientRect();
    const start = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 8px)`;
    fx.style.display = 'block';
    home.classList.add('is-leaving');
    const grow = fx.animate([{ clipPath: start }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 720, easing: 'cubic-bezier(0.7, 0, 0.2, 1)', fill: 'forwards' });
    grow.onfinish = () => {
      show(at);
      const fade = fx.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
      fade.onfinish = () => { fx.style.display = 'none'; grow.cancel(); fade.cancel(); busy = false; };
    };
  };

  const close = (push = true): void => {
    if (!open || busy) return;
    busy = true;
    const done = (): void => {
      rec.hidden = true; rec.classList.remove('is-in');
      document.body.classList.remove('is-rec');
      open = false; away(false); current = '';
      window.scrollTo(0, 0);
      document.title = 'Foresight Machines';
      requestAnimationFrame(() => { home.classList.remove('is-leaving'); busy = false; back?.focus({ preventScroll: true }); });
    };
    if (push && location.pathname !== '/') hist('push', {}, '/');
    if (reduce) { done(); return; }
    rec.classList.remove('is-in');
    window.setTimeout(done, 260);
  };

  // every trigger: header links, the pill, the index rail, buttons inside the record
  document.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-go], [data-close], [data-tab], [data-copy]');
    if (!t || e.defaultPrevented || (e as MouseEvent).metaKey || (e as MouseEvent).ctrlKey) return;
    if (t.matches('[data-close]')) { e.preventDefault(); close(); return; }
    if (t.matches('[data-tab]') && t.closest('[data-rec]') && !t.dataset['go']) { setTab(t.dataset['tab']!); return; }
    if (t.matches('[data-copy]')) {
      const v = t.dataset['copy']!; void navigator.clipboard?.writeText(v).then(() => { const o = t.textContent; t.textContent = 'Copied'; setTimeout(() => { t.textContent = o; }, 1600); });
      return;
    }
    const at = t.dataset['go'];
    if (!at) return;
    e.preventDefault();
    if (t.dataset['tab']) setTab(t.dataset['tab']);
    openAt(at, t);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) close(); });
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  window.addEventListener('popstate', () => {
    const at = BY_PATH[location.pathname];
    if (at) openAt(at, null, false); else close(false);
  });

  // the bar's texture: a faint ledger of figures, like the home's field
  const tex = rec.querySelector<HTMLElement>('[data-rec-tex]');
  if (tex) {
    let h = '';
    for (let r = 0; r < 3; r++) { h += '<p>'; for (let c = 0; c < 40; c++) { const v = Math.abs(Math.sin(r * 91.7 + c * 12.9) * 9999); h += `<span>${(v % 1000).toFixed(1)}</span>`; } h += '</p>'; }
    tex.innerHTML = h;
  }

  // a section URL arrives with the record already open
  const start = document.body.dataset['open'];
  if (start) { hist('replace', { rec: start }, PATHS[start] ?? location.pathname); show(start); }
}
