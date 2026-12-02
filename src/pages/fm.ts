/** The site: a coupled foresight field on dark carbon, and the paper record over it. */

import '../styles/index.css';
import '../styles/r19.css';
import { ready, qsa } from '../lib/dom';
import { initFmField } from '../visuals/fm-field';
import { initLedger } from '../visuals/ledger';
import { initRecord } from '../components/record';
import { mountHome } from '../mounts';
import { EMAIL } from '../data/site';

function wireGlobalEmails(): void {
  for (const node of qsa<HTMLAnchorElement>('[data-email]', document)) {
    node.href = `mailto:${EMAIL}`;
    const slot = node.querySelector<HTMLElement>('[data-email-text]');
    if (slot) slot.textContent = EMAIL;
    else if (!node.textContent?.trim()) node.textContent = EMAIL;
  }
  for (const node of qsa<HTMLAnchorElement>('[data-mail]', document)) {
    const subject = node.dataset['mail'] ?? '';
    node.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;
  }
}

ready(() => {
  document.documentElement.classList.add('js');
  wireGlobalEmails();

  const field = document.querySelector<HTMLCanvasElement>('[data-fm-field]');
  if (field) initFmField(field);

  const lg = document.querySelector<HTMLElement>('[data-ledger]');
  if (lg) initLedger(lg);

  const mount = (root: ParentNode): void => {
    try {
      mountHome(root);
    } catch (e) {
      console.error('[fm] mount failed', e);
    }
  };

  const rec = document.querySelector<HTMLElement>('[data-rec]');
  if (rec) {
    initRecord(() => mount(rec));
  } else {
    mount(document);
  }
});
