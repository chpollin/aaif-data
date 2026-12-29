// Routes the address to a view. The whole state lives in the address, so every selection can be linked.
import { CATEGORY_KEYS, checked, load } from './data.js';
import { conditions, h, href, readHash } from './ui.js';
import * as examples from './examples.js';
import * as adverbs from './adverbs.js';
import * as compare from './compare.js';
import * as corpora from './corpora.js';
import * as model from './model.js';

const VIEWS = { examples, adverbs, compare, corpora, model };
const TITLES = { examples: 'Examples', adverbs: 'Adverbs', compare: 'Compare', corpora: 'Corpora', model: 'Annotation' };
const PLACES_KEPT = 50;
const main = document.getElementById('main');
// On GAMS "Corpora" and "Annotation" lead to pages of their own. They name in data-view the view that belongs to them.
const navigation = [...document.querySelectorAll('.site-head nav a')].filter((a) => (a.dataset.view ?? a.hash.slice(1)) in VIEWS);
let current;

// Every history entry keeps its place, so going back or reloading returns to the line one came from.
const store = {
  read() { try { return JSON.parse(sessionStorage.getItem('aaif-places')) ?? []; } catch { return []; } },
  write(places) { try { sessionStorage.setItem('aaif-places', JSON.stringify([...places].slice(-PLACES_KEPT))); } catch { /* Without storage only a reload forgets the place. */ } },
};
const places = new Map(store.read());
let entry = null;
history.scrollRestoration = 'manual';
const keepPlace = () => { if (entry) { places.delete(entry); places.set(entry, { y: scrollY, ...VIEWS[current]?.place?.() }); } };

function go(view, query, { replace = false } = {}) {
  const next = href(view, query);
  if (next === location.hash) return;
  keepPlace();
  if (replace) location.replace(next); else location.hash = next;
}

function route() {
  let { view, query } = readHash();
  // Links to the earlier profile page had the form #category/scope, later ones the parameter scope.
  const [category, scope] = view.split('/');
  if (CATEGORY_KEYS.includes(category)) { view = 'compare'; query = { category, scope }; }
  if (query.scope) {
    if (query.scope !== 'all') query.pp = [query.scope === 'inside' ? 'p' : 'n'];
    delete query.scope;
  }
  if (view === 'adverbs' && query.adverb) { query.lemma ??= query.adverb; delete query.adverb; }
  return view in VIEWS ? { view, query } : { view: 'examples', query: {} };
}

function render() {
  const { view, query: asked } = route();
  const { query, unknown } = checked(asked);
  const kept = places.get(history.state?.entry);
  entry = history.state?.entry ?? crypto.randomUUID?.() ?? String(Math.random());
  history.replaceState({ entry }, '');
  main.querySelector('.unknown')?.remove();
  VIEWS[view].show(main, query, go, kept);
  if (unknown.length) main.prepend(h('p', { class: 'notice unknown', role: 'status' }, `The link names something this database does not have (${unknown.join(', ')}). It was left out.`));
  const words = conditions(query).map((c) => c.label).slice(0, 4).join(', ') || query.lemma;
  document.title = `${words ? `${words} | ` : ''}${TITLES[view]} | Adjective-Adverb Interfaces in Romance`;
  document.body.dataset.view = view;
  for (const link of navigation) {
    if ((link.dataset.view ?? link.hash.slice(1).split('?')[0]) !== view) { link.removeAttribute('aria-current'); continue; }
    link.setAttribute('aria-current', 'page');
    if (!link.dataset.view) link.hash = location.hash || view;
  }
  if (kept) scrollTo(0, kept.y);
  else if (current && current !== view) scrollTo(0, 0);
  current = view;
}

// A link leaves the page without go(), so its click is the last moment to keep the place.
document.addEventListener('click', (event) => {
  if (event.target.closest('a')?.hash) keepPlace();
  if (!event.target.closest('.skip')) return;
  // The skip link must not replace the address, which holds the selection.
  event.preventDefault();
  main.focus();
}, true);
addEventListener('scroll', () => { if (entry && places.has(entry)) places.get(entry).y = scrollY; }, { passive: true });
addEventListener('pagehide', () => { keepPlace(); store.write(places); });

document.addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.target.closest('input:not([type=checkbox], [type=radio]), select, textarea')) return;
  const field = document.getElementById('slot-adverb') ?? document.getElementById('lemma-search');
  if (field) { event.preventDefault(); field.focus(); }
});

try {
  await load();
  addEventListener('hashchange', render);
  render();
} catch (error) {
  main.replaceChildren(h('p', { class: 'notice', role: 'alert' }, `The data could not be loaded (${error.message}). Reload the page to try again.`));
}
