/**
 * Page composition. The prose lives in index.html; this fills in the parts that
 * are driven by data, and points every action at the right destination.
 */

import { qs, qsa, el } from './lib/dom';
import { initInstrument } from './visuals/instrument';
import { initDeck } from './visuals/deck';
import { initJournalReturn, initBack } from './lib/journal-return';
import { initWorkspace } from './visuals/console';
import { initDomains } from './visuals/domains';
import { initSteps } from './visuals/steps';
import { initRun } from './visuals/run';
import { initHow } from './visuals/how';
import { initFilm } from './visuals/film';
import { initDossier } from './visuals/dossier';
import { initLenses } from './visuals/lens';
import { initFolders } from './visuals/folder';
import { initWorlds } from './visuals/worlds';
import { initReplay } from './visuals/replay';
import { initDrum } from './visuals/drum';
import { initTape } from './visuals/tape';
import { initFields } from './visuals/field';
import { initManifesto } from './lib/manifesto';
import { ACTIONS } from './data/actions';
import { EMAIL, FORM_ENDPOINT } from './data/site';

function wireEmail(root: ParentNode): void {
  for (const node of qsa<HTMLAnchorElement>('[data-email]', root)) {
    node.href = `mailto:${EMAIL}`;
    const slot = node.querySelector<HTMLElement>('[data-email-text]');
    if (slot) slot.textContent = EMAIL;
    else if (!node.textContent?.trim()) node.textContent = EMAIL;
  }
  for (const node of qsa<HTMLAnchorElement>('[data-mail]', root)) {
    const subject = node.dataset['mail'] ?? '';
    node.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;
  }
}

/** The actions: an index of five, each read as one phrase — Allocate capital. */
function mountActions(root: ParentNode): void {
  const host = qs<HTMLElement>('[data-actions]', root);
  if (!host) return;
  host.append(
    ...ACTIONS.map((a) =>
      el('li', { class: 'act' }, [
        el('span', { class: 'act__no' }, [a.ordinal]),
        el('span', { class: 'act__head' }, [`${a.verb} `, el('em', {}, [a.object])]),
        el('span', { class: 'act__line' }, [a.line]),
      ]),
    ),
  );
}

/**
 * The decision form posts straight to the endpoint and confirms on the page.
 * It never opens a mail app on its own: many bank and treasury setups block
 * mail-app links, so messages would be lost silently. If the post fails, the
 * page says so and shows the message ready to copy, with a mail-app link the
 * visitor can choose to use. A question carried from the home page (?q=)
 * starts the decision field.
 */
function wireForm(root: ParentNode): void {
  const form = qs<HTMLFormElement>('[data-decision-form]', root);
  const done = qs<HTMLElement>('[data-form-done]', root);
  if (!form || !done) return;
  const button = qs<HTMLButtonElement>('button[type="submit"]', form);
  const label = button?.textContent ?? '';
  const head = qs<HTMLElement>('[data-done-head]', done);
  const lead = qs<HTMLElement>('[data-done-lead]', done);
  const text = qs<HTMLElement>('[data-done-text]', done);
  const actions = qs<HTMLElement>('[data-done-actions]', done);
  const copy = qs<HTMLButtonElement>('[data-done-copy]', done);
  const mail = qs<HTMLAnchorElement>('[data-done-mail]', done);
  const subject = 'Discuss a decision';
  let message = '';

  const carried = new URLSearchParams(window.location.search).get('q');
  const decisionField = form.querySelector<HTMLTextAreaElement>('[name="decision"]');
  if (carried && decisionField && !decisionField.value) decisionField.value = carried.slice(0, 500);

  const reveal = (): void => {
    done.hidden = false;
    done.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const showSent = (reply: string): void => {
    if (head) head.textContent = 'Received';
    if (lead) lead.textContent = `Thank you. We will reply to ${reply}.`;
    if (text) text.hidden = true;
    if (actions) actions.hidden = true;
    form.hidden = true;
    reveal();
  };

  const showMail = (body: string, href: string): void => {
    message = `To: ${EMAIL}\nSubject: ${subject}\n\n${body}`;
    if (head) head.textContent = 'Not sent yet';
    if (lead) {
      lead.textContent = 'The form could not reach us just now. Copy the message below and send it to ';
      const a = document.createElement('a');
      a.href = `mailto:${EMAIL}`;
      a.textContent = EMAIL;
      lead.append(a, '.');
    }
    if (text) {
      text.hidden = false;
      text.textContent = message;
    }
    if (actions) actions.hidden = false;
    if (mail) mail.href = href;
    if (copy) copy.textContent = 'Copy message';
    reveal();
  };

  copy?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(message).then(
      () => {
        copy.textContent = 'Copied';
      },
      () => {
        if (text) window.getSelection()?.selectAllChildren(text);
      },
    );
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const get = (k: string): string => String(data.get(k) ?? '').trim();
    const fields = { name: get('name'), reply: get('reply'), org: get('org'), role: get('role'), decision: get('decision') };
    const body = [
      `Name: ${fields.name}`,
      `Institution: ${fields.org}`,
      `Role: ${fields.role}`,
      `Work email: ${fields.reply}`,
      `The decision:\n${fields.decision}`,
    ].join('\n\n');
    const href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    form.dataset['mailto'] = href;

    const byMail = (): void => {
      showMail(body, href);
    };

    if (!FORM_ENDPOINT) {
      byMail();
      return;
    }
    // A field people never see: only a bot fills it in. Thank it and send nothing.
    if (get('_honey')) {
      showSent(fields.reply);
      return;
    }
    if (button) {
      button.disabled = true;
      button.textContent = 'Sending…';
    }
    fetch(FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        Name: fields.name,
        Institution: fields.org,
        Role: fields.role,
        'Work email': fields.reply,
        'The decision': fields.decision,
        _subject: `Decision: ${fields.decision.replace(/\s+/g, ' ').slice(0, 60)}${fields.decision.length > 60 ? '…' : ''}`,
        _replyto: fields.reply,
        _template: 'table',
        _captcha: 'false',
      }),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const out = (await r.json().catch(() => ({}))) as { success?: string | boolean };
        if (out.success === false || out.success === 'false') throw new Error('not sent');
        showSent(fields.reply);
      })
      .catch(byMail)
      .finally(() => {
        if (button) {
          button.disabled = false;
          button.textContent = label;
        }
      });
  });
}

export function mountHome(root: ParentNode = document): void {
  wireEmail(root);
  mountActions(root);
  wireForm(root);
  const instrument = qs<HTMLElement>('[data-instrument]', root);
  if (instrument) initInstrument(instrument);
  const cons = qs<HTMLElement>('[data-ws]', root);
  if (cons) initWorkspace(cons);
  const dm = qs<HTMLElement>('[data-domains]', root);
  if (dm) initDomains(dm);
  const mt = qs<HTMLElement>('[data-steps]', root);
  if (mt) initSteps(mt);
  const rn = qs<HTMLElement>('[data-run]', root);
  if (rn) initRun(rn);
  const how = qs<HTMLElement>('[data-hz]', root);
  if (how) initHow(how);
  const dossier = qs<HTMLElement>('[data-dossier]', root);
  if (dossier) initDossier(dossier);
  const fm = qs<HTMLElement>('[data-film]', root);
  if (fm) initFilm(fm);
  const wx = qs<HTMLElement>('[data-wps]', root);
  if (wx) initWorlds(wx);
  const drum = qs<HTMLElement>('[data-drum]', root);
  if (drum) initDrum(drum);
  const tc = qs<HTMLElement>('[data-tc]', root);
  if (tc) initTape(tc);
  const rp = qs<HTMLElement>('[data-replay]', root);
  if (rp) initReplay(rp);
  const mxp = qs<HTMLElement>('.mx__plaque .is-lit', root);
  if (mxp) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { mxp.classList.add('is-drawn'); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(mxp);
  }
  initFolders(root);
  initLenses(root);
  initFields(root);
  initManifesto();
  const hero = qs<HTMLElement>('[data-deck]', root);
  if (hero) initDeck(hero);
  initJournalReturn();
  initBack();
}
