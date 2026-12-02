/** The site: a dark home with the ledger, and the paper record behind it. */

import '../styles/index.css';
import '../styles/r19.css';
import { ready } from '../lib/dom';
import { initLedger } from '../visuals/ledger';
import { initRecord } from '../components/record';
import { mountHome } from '../mounts';

ready(() => {
  document.documentElement.classList.add('js');
  const lg = document.querySelector<HTMLElement>('[data-ledger]');
  if (lg) initLedger(lg);
  const mount = (root: ParentNode): void => { try { mountHome(root); } catch (e) { console.error('[fm] mount failed', e); } };
  if (document.querySelector('[data-rec]')) initRecord(() => mount(document));
  else mount(document); // documents (the manifesto) mount at once
});
