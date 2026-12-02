/**
 * The Record & Monograph sheets — General Flash opening/closing mechanics
 * paired with Foresight Machines section URLs, synchronized rail progress,
 * live header anchor, and in-place Monograph morphing.
 */
import { prefersReducedMotion } from '../lib/prefers';
import { initDrum } from '../visuals/drum';
import { tickRuler, fracIndex } from './ticks';

const EO = 'cubic-bezier(0.75, 0, 0.15, 1)';
const HOME_TITLE = 'Foresight Machines · Foresight infrastructure for the financial and physical world';
/** focus for screen readers without drawing a ring on a pointer-opened sheet */
const QUIET = { preventScroll: true, focusVisible: false } as FocusOptions;
const MANIFESTO_URL = '/journal/the-future-should-be-engineered-with-foresight/';

const hist = (kind: 'push' | 'replace', state: unknown, url: string): void => {
  try {
    if (kind === 'push') history.pushState(state, '', url);
    else history.replaceState(state, '', url);
  } catch { /* sandboxed preview */ }
};

const PATHS: Record<string, string> = {
  mission: '/mission/',
  'how-it-works': '/how-it-works/',
  worlds: '/worlds/',
  work: '/discuss/',
  blog: '/blog/',
};
const BY_PATH: Record<string, string> = Object.fromEntries(Object.entries(PATHS).map(([k, v]) => [v, k]));
BY_PATH['/journal/'] = 'blog';

const TITLES: Record<string, string> = {
  mission: 'Mission',
  'how-it-works': 'How it works',
  worlds: 'Worlds',
  work: 'Work with us',
  blog: 'Blog',
};

const TABS: Record<string, { h: string; p: string; label: string; topic: string; hash: string }> = {
  decision: {
    h: 'What decision are you facing?',
    p: 'Tell us what you’re weighing, what’s at stake, and what would change your mind.',
    label: 'The decision you want to discuss',
    topic: 'Decision',
    hash: '',
  },
  partner: {
    h: 'Become a design partner.',
    p: 'Design partners shape a Foresight Machine around their own institution, from its first question to a machine its people rely on.',
    label: 'Your institution, and the decisions that matter most',
    topic: 'Design partner',
    hash: '#partner',
  },
};

type ScrollableEl = HTMLElement & { _fmr?: number };

/** Smooth cubic ease-out scroller, interruptible by wheel or touchstart. */
export function fmScroll(sc: ScrollableEl | null, to: number, onDone?: () => void): void {
  if (!sc) { onDone?.(); return; }
  if (sc._fmr) cancelAnimationFrame(sc._fmr);
  const max = Math.max(0, sc.scrollHeight - sc.clientHeight);
  const target = Math.max(0, Math.min(max, Math.round(to)));
  const from = sc.scrollTop;
  const d = target - from;
  if (prefersReducedMotion() || Math.abs(d) < 2) {
    sc.scrollTop = target;
    onDone?.();
    return;
  }
  const dur = Math.min(920, Math.max(420, Math.abs(d) * 0.32));
  const t0 = performance.now();
  const ease = (t: number): number => 1 - Math.pow(1 - t, 3);
  const finish = (): void => {
    if (sc._fmr) { cancelAnimationFrame(sc._fmr); sc._fmr = 0; }
    sc.removeEventListener('wheel', stop);
    sc.removeEventListener('touchstart', stop);
    onDone?.();
  };
  const stop = (): void => finish();
  sc.addEventListener('wheel', stop, { passive: true, once: true });
  sc.addEventListener('touchstart', stop, { passive: true, once: true });
  const step = (now: number): void => {
    const k = Math.min(1, (now - t0) / dur);
    sc.scrollTop = from + d * ease(k);
    if (k < 1) sc._fmr = requestAnimationFrame(step);
    else finish();
  };
  sc._fmr = requestAnimationFrame(step);
}

function clipRect(el: HTMLElement | null): string {
  if (!el) return 'inset(50% 40% 24px 40% round 8px)';
  const b = el.getBoundingClientRect();
  const W = window.innerWidth, H = window.innerHeight;
  if (!b.width || !b.height || b.bottom < 0 || b.top > H) {
    return 'inset(calc(100% - 82px) 35% 22px 35% round 8px)';
  }
  const r = parseFloat(getComputedStyle(el).borderRadius) || 8;
  return `inset(${Math.max(0, b.top).toFixed(1)}px ${Math.max(0, W - b.right).toFixed(1)}px ${Math.max(0, H - b.bottom).toFixed(1)}px ${Math.max(0, b.left).toFixed(1)}px round ${r}px)`;
}

export function initRecord(onFirstOpen: (rec: HTMLElement) => void): void {
  const rec = document.querySelector<HTMLElement>('[data-rec]');
  const sc = document.querySelector<ScrollableEl>('[data-rec-scroll]');
  const scrim = document.querySelector<HTMLElement>('[data-scrim]');
  const pill = document.getElementById('pill');
  const rel = document.querySelector<HTMLElement>('[data-rel]');
  const relSc = document.querySelector<ScrollableEl>('[data-rel-sc]');
  if (!rec || !sc) return;

  const reduce = prefersReducedMotion();
  const bar = rec.querySelector<HTMLElement>('[data-rec-bar]')!;
  const meta = rec.querySelector<HTMLElement>('[data-rec-meta]');
  const nav = rec.querySelector<HTMLElement>('[data-rec-ix]')!;
  const links = Array.from(rec.querySelectorAll<HTMLAnchorElement>('.rec-ix a[data-go]'));
  const ruler = tickRuler(nav, links);
  const secs = Array.from(rec.querySelectorAll<HTMLElement>('[data-rs]'));

  let open = false;
  let mounted = false;
  let busy = false;
  let current = '';
  let activeTab = 'decision';
  let jumpingTo = '';
  let lastMobileIdx = -1;
  let returnFocus: HTMLElement | null = null;

  // Monograph overlay state
  let relOpen = false;
  let relBusy = false;
  let relMounted = false;
  let relSrc: HTMLElement | null = null;
  let relPrevUrl = '/';
  let relPrevTitle = HOME_TITLE;

  const isRowNav = (): boolean => getComputedStyle(nav).flexDirection === 'row';

  const barOffset = (): number => {
    const bh = bar.getBoundingClientRect().height || 64;
    return bh + (isRowNav() ? nav.offsetHeight : 0);
  };

  const sectionTop = (id: string): number => {
    if (id === 'mission') return 0;
    const el = rec.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (!el) return 0;
    return Math.max(0, sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - barOffset() + 1);
  };

  const urlFor = (secId: string): string => {
    const base = PATHS[secId] ?? '/';
    return secId === 'work' && activeTab === 'partner' ? `${base}#partner` : base;
  };

  const setActiveUI = (idx: number, updateUrl = true): void => {
    const sec = secs[idx];
    if (!sec) return;
    const id = sec.id;
    if (id !== current) {
      current = id;
      links.forEach((a, i) => {
        const hit = i === idx;
        a.classList.toggle('on', hit);
        if (hit) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      if (meta) {
        const num = String(idx + 1).padStart(2, '0');
        const tot = String(secs.length).padStart(2, '0');
        meta.textContent = `${num} / ${tot}  ·  ${TITLES[id] ?? id}`;
      }
      if (isRowNav() && idx !== lastMobileIdx) {
        lastMobileIdx = idx;
        const a = links[idx];
        if (a) {
          const padL = parseFloat(getComputedStyle(nav).paddingLeft) || 16;
          nav.scrollTo({ left: a.offsetLeft - padL, behavior: reduce ? 'auto' : 'smooth' });
        }
      }
    }
    if (updateUrl && !relOpen && PATHS[id]) {
      const want = urlFor(id);
      if (location.pathname + location.hash !== want) hist('replace', { rec: id, tab: activeTab }, want);
      document.title = `${TITLES[id]} · Foresight Machines`;
    }
  };

  const sync = (): void => {
    if (!open || secs.length === 0) return;
    const spyLine = sc.scrollTop + barOffset() + Math.min(180, sc.clientHeight * 0.24);
    const tops = secs.map((_, i) => (i === 0 ? 0 : sectionTop(secs[i]!.id)));

    let onIdx = 0;
    for (let i = 0; i < tops.length; i++) {
      if (sc.scrollTop + Math.min(140, sc.clientHeight * 0.22) >= tops[i]! - 4) onIdx = i;
    }
    if (sc.clientHeight > 0 && sc.scrollHeight > sc.clientHeight + 4 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 6) {
      onIdx = secs.length - 1;
    }

    // The index ruler glides with the scroll: 0 at Mission, 1 at How it works ...
    {
      const curY = sc.scrollTop + Math.min(120, sc.clientHeight * 0.18);
      const atEnd = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 6;
      ruler.set(fracIndex(tops, curY, atEnd));
    }

    if (jumpingTo) {
      const targetIdx = secs.findIndex((s) => s.id === jumpingTo);
      if (targetIdx >= 0) setActiveUI(targetIdx, false);
      return;
    }
    void spyLine;
    setActiveUI(onIdx, true);
  };

  const setTab = (t: string, updateUrl = false): void => {
    const d = TABS[t];
    if (!d) return;
    activeTab = t;
    rec.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset['tab'] === t));
    });
    const set = (sel: string, txt: string): void => {
      const el = rec.querySelector<HTMLElement>(sel);
      if (el) el.textContent = txt;
    };
    set('[data-tab-h]', d.h);
    set('[data-tab-p]', d.p);
    set('[data-tab-label]', d.label);
    const inp = rec.querySelector<HTMLInputElement>('[data-tab-topic]');
    if (inp) inp.value = d.topic;
    // Reset any completed state if switching inquiry mode
    const form = rec.querySelector<HTMLFormElement>('[data-decision-form]');
    const done = rec.querySelector<HTMLElement>('[data-form-done]');
    if (form && done && !done.hidden) {
      done.hidden = true;
      form.hidden = false;
    }
    if (updateUrl && open && current === 'work') {
      hist('replace', { rec: 'work', tab: activeTab }, urlFor('work'));
    }
  };

  const highlightSection = (id: string): void => {
    if (id === 'mission') return;
    const el = rec.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (!el) return;
    el.classList.remove('is-hl');
    void el.offsetWidth;
    el.classList.add('is-hl');
    window.setTimeout(() => el.classList.remove('is-hl'), 1300);
  };

  const jumpTo = (at: string, pulse = false): void => {
    const idx = secs.findIndex((s) => s.id === at);
    if (idx < 0) return;
    jumpingTo = at;
    current = '';
    setActiveUI(idx, true);
    fmScroll(sc, sectionTop(at), () => {
      jumpingTo = '';
      sync();
    });
    if (pulse) highlightSection(at);
  };

  const ensureMounted = (): void => {
    if (!mounted) {
      mounted = true;
      onFirstOpen(rec);
    }
  };

  const openAt = (at: string, from?: HTMLElement | null, push = true, instant = false): void => {
    if (busy) return;
    if (open) {
      if (push && PATHS[at]) hist('replace', { rec: at, tab: activeTab }, urlFor(at));
      jumpTo(at, true);
      return;
    }

    returnFocus = from ?? pill;
    rec.hidden = false;
    rec.style.clipPath = 'none';
    document.body.classList.add('panel-open');
    scrim?.classList.add('on');
    if (pill) {
      pill.setAttribute('aria-expanded', 'true');
      pill.style.opacity = '0';
    }
    open = true;
    ensureMounted();

    if (push && PATHS[at]) hist('push', { rec: at, tab: activeTab }, urlFor(at));
    document.title = `${TITLES[at] ?? 'Mission'} · Foresight Machines`;

    if (instant || reduce) {
      rec.classList.add('ready');
      sc.scrollTop = sectionTop(at);
      current = '';
      sync();
      requestAnimationFrame(() => {
        sc.scrollTop = sectionTop(at);
        sync();
      });
      rec.querySelector<HTMLElement>('.rec-x')?.focus(QUIET);
      return;
    }

    busy = true;
    // Start at top so the header + Mission lift cleanly out of the pill, then glide to target
    sc.scrollTop = 0;
    current = '';
    sync();
    const startClip = clipRect(pill);
    rec.classList.add('ready');
    const anim = rec.animate(
      [{ clipPath: startClip }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
      { duration: 760, easing: EO },
    );
    anim.onfinish = () => {
      busy = false;
      rec.style.clipPath = 'none';
      rec.querySelector<HTMLElement>('.rec-x')?.focus(QUIET);
      if (at && at !== 'mission') {
        jumpTo(at, true);
      } else {
        sync();
      }
    };
  };

  const closeRecord = (push = true): void => {
    if (!open || busy) return;
    busy = true;
    scrim?.classList.remove('on');
    document.body.classList.remove('panel-open');
    if (push && location.pathname !== '/') hist('push', {}, '/');
    document.title = HOME_TITLE;

    const finish = (): void => {
      busy = false;
      open = false;
      current = '';
      rec.hidden = true;
      rec.classList.remove('ready');
      rec.style.clipPath = '';
      if (pill) {
        pill.style.opacity = '';
        pill.setAttribute('aria-expanded', 'false');
      }
      (returnFocus ?? pill)?.focus({ preventScroll: true });
    };

    if (reduce) {
      finish();
      return;
    }
    const endClip = clipRect(pill);
    const anim = rec.animate(
      [{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: endClip }],
      { duration: 560, easing: EO },
    );
    anim.onfinish = finish;
  };

  // ---- In-place manifesto overlay (#manifesto-modal) ----
  let relRuler: ReturnType<typeof tickRuler> | null = null;
  const syncRelToc = (): void => {
    if (!relOpen || !rel || !relSc) return;
    const tocLinks = Array.from(rel.querySelectorAll<HTMLAnchorElement>('[data-rel-sec]'));
    const y = relSc.scrollTop + 140;
    let active = tocLinks[0]?.dataset['relSec'] ?? 'm-i';
    for (const a of tocLinks) {
      const id = a.dataset['relSec']!;
      const s = rel.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
      if (s && relSc.scrollTop + s.getBoundingClientRect().top - relSc.getBoundingClientRect().top <= y) {
        active = id;
      }
    }
    tocLinks.forEach((a) => a.classList.toggle('is-on', a.dataset['relSec'] === active));
    if (tocLinks.length) {
      relRuler ??= tickRuler(rel.querySelector<HTMLElement>('[data-rel-toc]')!, tocLinks);
      const base = relSc.getBoundingClientRect().top;
      const tops = tocLinks.map((a) => {
        const sec = rel.querySelector<HTMLElement>(`#${CSS.escape(a.dataset['relSec']!)}`);
        return sec ? relSc.scrollTop + sec.getBoundingClientRect().top - base : 0;
      });
      relRuler.set(fracIndex(tops, y, relSc.scrollTop + relSc.clientHeight >= relSc.scrollHeight - 6));
    }
  };

  const openManifesto = (srcEl: HTMLElement | null, push = true): void => {
    if (!rel || !relSc || relOpen || relBusy) return;
    relSrc = srcEl;
    relPrevUrl = location.pathname + location.hash;
    relPrevTitle = document.title;
    rel.hidden = false;
    rel.classList.remove('in');
    document.body.classList.add('rel-open');
    relSc.scrollTop = 0;
    relOpen = true;

    if (!relMounted) {
      relMounted = true;
      const d = rel.querySelector<HTMLElement>('[data-rel-drum]');
      if (d) initDrum(d);
    }

    if (push) hist('push', { rel: true, prevUrl: relPrevUrl }, MANIFESTO_URL);
    document.title = 'The future should be engineered with foresight — Foresight Machines';
    syncRelToc();

    if (reduce || !srcEl) {
      rel.classList.add('in');
      rel.querySelector<HTMLElement>('[data-rel-close]')?.focus(QUIET);
      return;
    }

    relBusy = true;
    const from = clipRect(srcEl);
    srcEl.style.visibility = 'hidden';
    const anim = rel.animate(
      [{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
      { duration: 760, easing: EO },
    );
    window.setTimeout(() => rel.classList.add('in'), 340);
    anim.onfinish = () => {
      relBusy = false;
      rel.style.clipPath = 'none';
      rel.querySelector<HTMLElement>('[data-rel-close]')?.focus(QUIET);
    };
  };

  const closeManifesto = (push = true, afterClose?: () => void): void => {
    if (!rel || !relOpen || relBusy) return;
    relBusy = true;
    document.body.classList.remove('rel-open');
    if (push) {
      const targetUrl = open ? urlFor(current || 'mission') : '/';
      hist('push', open ? { rec: current || 'mission', tab: activeTab } : {}, targetUrl);
    }
    document.title = open ? `${TITLES[current || 'mission']} · Foresight Machines` : relPrevTitle;

    const finish = (): void => {
      relBusy = false;
      relOpen = false;
      rel.hidden = true;
      rel.classList.remove('in');
      rel.style.clipPath = '';
      if (relSrc) {
        relSrc.style.visibility = '';
        if (!afterClose) relSrc.focus({ preventScroll: true });
      }
      afterClose?.();
    };

    if (reduce || !relSrc) {
      finish();
      return;
    }
    relSrc.style.visibility = '';
    const to = clipRect(relSrc);
    relSrc.style.visibility = 'hidden';
    const anim = rel.animate(
      [{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: to }],
      { duration: 560, easing: EO },
    );
    anim.onfinish = finish;
  };

  relSc?.addEventListener('scroll', syncRelToc, { passive: true });

  // ---- Global click delegation ----
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || (e as MouseEvent).metaKey || (e as MouseEvent).ctrlKey || (e as MouseEvent).shiftKey || (e as MouseEvent).altKey) return;
    const target = e.target as HTMLElement;

    // Monograph TOC smooth scroll
    const relSecBtn = target.closest<HTMLAnchorElement>('[data-rel-sec]');
    if (relSecBtn && rel && relSc) {
      e.preventDefault();
      const sec = rel.querySelector<HTMLElement>(`#${CSS.escape(relSecBtn.dataset['relSec']!)}`);
      if (sec) {
        const bh = rel.querySelector<HTMLElement>('.rel-bar')?.getBoundingClientRect().height ?? 64;
        const y = relSc.scrollTop + sec.getBoundingClientRect().top - relSc.getBoundingClientRect().top - bh - 16;
        fmScroll(relSc, y);
      }
      return;
    }

    // Monograph -> Discuss a decision
    if (target.closest('[data-rel-discuss]')) {
      e.preventDefault();
      setTab('decision');
      closeManifesto(false, () => openAt('work', pill, true));
      return;
    }

    // Monograph -> Home lockup
    if (target.closest('[data-rel-home]')) {
      e.preventDefault();
      closeManifesto(false, () => {
        if (open) closeRecord(true);
        else hist('push', {}, '/');
      });
      return;
    }

    // Monograph Close ×
    if (target.closest('[data-rel-close]')) {
      e.preventDefault();
      closeManifesto(true);
      return;
    }

    // Open Monograph in-place
    const manTrigger = target.closest<HTMLElement>('[data-manifesto]');
    if (manTrigger && rel) {
      e.preventDefault();
      openManifesto(manTrigger, true);
      return;
    }

    // Scrim or Record Close
    if (target.closest('[data-close]') || target.matches('[data-scrim]')) {
      e.preventDefault();
      closeRecord(true);
      return;
    }

    // Inquiry segmented tab switcher inside Record
    const tabBtn = target.closest<HTMLElement>('[data-tab]');
    if (tabBtn && tabBtn.closest('[data-rec]') && !tabBtn.dataset['go']) {
      setTab(tabBtn.dataset['tab']!, true);
      return;
    }

    // Copy address button
    const copyBtn = target.closest<HTMLElement>('[data-copy]');
    if (copyBtn) {
      const v = copyBtn.dataset['copy']!;
      const orig = copyBtn.textContent;
      void navigator.clipboard?.writeText(v).then(() => {
        copyBtn.textContent = 'Copied';
        window.setTimeout(() => { copyBtn.textContent = orig; }, 1500);
      });
      return;
    }

    // Section navigation ([data-go])
    const goEl = target.closest<HTMLElement>('[data-go]');
    if (!goEl) return;
    const at = goEl.dataset['go'];
    if (!at) return;
    e.preventDefault();
    if (goEl.dataset['tab']) setTab(goEl.dataset['tab']);
    openAt(at, goEl, true, false);
  });

  // Escape closes topmost sheet first
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (relOpen) {
        e.preventDefault();
        closeManifesto(true);
      } else if (open) {
        e.preventDefault();
        closeRecord(true);
      }
      return;
    }
    // Press 'F' inside open Record to flash calibrated header signature
    if ((e.key === 'f' || e.key === 'F') && open && !relOpen && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable]')) return;
      bar.classList.remove('egg');
      void bar.offsetWidth;
      bar.classList.add('egg');
      window.setTimeout(() => bar.classList.remove('egg'), 2600);
    }
  });

  sc.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', () => {
    lastMobileIdx = -1;
    sync();
  });

  window.addEventListener('popstate', () => {
    if (location.pathname === MANIFESTO_URL) {
      openManifesto(null, false);
      return;
    }
    if (relOpen) closeManifesto(false);
    const at = BY_PATH[location.pathname];
    if (at) {
      if (at === 'work') setTab(location.hash === '#partner' ? 'partner' : 'decision');
      openAt(at, null, false, false);
    } else {
      closeRecord(false);
    }
  });

  // ---- Sticky bar engraved ledger texture & pointer spotlight ----
  const tex = rec.querySelector<HTMLElement>('[data-rec-tex]');
  if (tex) {
    const sample = [
      '404–421  412.4✓', '91–98  94.6✓', '57–66  61.8✓', '84–93  88.4✓',
      '1920–2160  2,040✓', '2.6–4.3  3.4✓', '78–89  90.2○', '104–113  108.2✓',
    ];
    let html = '';
    for (let r = 0; r < 2; r++) {
      html += '<p>';
      for (let c = 0; c < 18; c++) html += `<span>${sample[(r * 5 + c) % sample.length]}</span>`;
      html += '</p>';
    }
    tex.innerHTML = html;
  }

  let barTx: number | null = null, barX = 0, barRaf = 0, barTimer = 0;
  const stepBar = (): void => {
    barRaf = 0;
    if (barTx === null) return;
    barX += (barTx - barX) * (reduce ? 1 : 0.14);
    bar.style.setProperty('--mx', `${barX.toFixed(1)}px`);
    if (Math.abs(barTx - barX) > 0.5) barRaf = requestAnimationFrame(stepBar);
  };
  bar.addEventListener('pointermove', (e) => {
    const r = bar.getBoundingClientRect();
    const nx = e.clientX - r.left;
    if (barTx === null || !bar.classList.contains('hot')) barX = nx;
    barTx = nx;
    if (!barRaf) barRaf = requestAnimationFrame(stepBar);
    bar.classList.add('hot');
    window.clearTimeout(barTimer);
    barTimer = window.setTimeout(() => bar.classList.remove('hot'), 750);
  });
  bar.addEventListener('pointerleave', () => {
    window.clearTimeout(barTimer);
    bar.classList.remove('hot');
  });

  // ---- Tactile Monograph stack scan preview in left rail ----
  const kit = rec.querySelector<HTMLElement>('[data-kit]');
  if (kit) {
    const pages = [
      kit.querySelector<HTMLElement>('.rec-kit__p0'),
      ...Array.from(kit.querySelectorAll<HTMLElement>('.rec-kit__p')),
    ].filter((x): x is HTMLElement => !!x);
    const scan = kit.querySelector<HTMLElement>('.rec-kit__scan');
    const countEl = kit.querySelector<HTMLElement>('[data-kit-n]');
    let cur = 0, z = 2, iv = 0, st = 0;
    if (pages[0]) pages[0].style.zIndex = '1';

    const showPage = (n: number): void => {
      const el = pages[n];
      if (!el) return;
      el.style.zIndex = String(++z);
      const label = `${String(n + 1).padStart(2, '0')} / ${String(pages.length).padStart(2, '0')}`;
      if (reduce) {
        el.style.clipPath = 'inset(0 0 0 0)';
        if (countEl) countEl.textContent = label;
        cur = n;
        return;
      }
      el.animate(
        [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }],
        { duration: 520, easing: 'cubic-bezier(0.65, 0, 0.25, 1)', fill: 'forwards' },
      );
      scan?.animate(
        [{ top: '0%', opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.9 }, { top: '100%', opacity: 0 }],
        { duration: 520, easing: 'cubic-bezier(0.65, 0, 0.25, 1)' },
      );
      window.setTimeout(() => { if (countEl) countEl.textContent = label; }, 250);
      cur = n;
    };
    const startKit = (): void => {
      window.clearTimeout(st);
      window.clearInterval(iv);
      st = window.setTimeout(() => {
        showPage((cur + 1) % pages.length);
        iv = window.setInterval(() => showPage((cur + 1) % pages.length), reduce ? 1400 : 1050);
      }, 140);
    };
    const stopKit = (): void => {
      window.clearTimeout(st);
      window.clearInterval(iv);
      if (cur !== 0) showPage(0);
    };
    kit.addEventListener('pointerenter', startKit);
    kit.addEventListener('pointerleave', stopKit);
    kit.addEventListener('focus', startKit);
    kit.addEventListener('blur', stopKit);
  }

  // ---- Direct arrival on a section URL (/mission/, /worlds/, /discuss/#partner, ...) ----
  const start = document.body.dataset['open'] || BY_PATH[location.pathname];
  if (start) {
    if (start === 'work' && location.hash === '#partner') setTab('partner');
    hist('replace', { rec: start, tab: activeTab }, urlFor(start));
    openAt(start, null, false, true);
    if (document.fonts) {
      void document.fonts.ready.then(() => {
        if (open && !jumpingTo && current === start) {
          sc.scrollTop = sectionTop(start);
          sync();
        }
      });
    }
  }
}
