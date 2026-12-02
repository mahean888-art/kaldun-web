/** Every page in the dark site: the index, the ledger where present, and the
 *  existing figures (transport, world plates, replay) where a page carries them. */

import '../styles/index.css';
import '../styles/r18.css';
import { ready } from '../lib/dom';
import { initIndex } from '../components/dkindex';
import { initLedger } from '../visuals/ledger';
import { mountHome } from '../mounts';

ready(() => {
  document.documentElement.classList.add('js');
  initIndex();
  const lg = document.querySelector<HTMLElement>('[data-ledger]');
  if (lg) initLedger(lg);
  try { mountHome(document); } catch (e) { console.error('[fm] mount failed', e); }
});
