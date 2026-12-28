// Routes the address to a view. The whole state lives in the address, so every selection can be linked.
import { CATEGORY_KEYS, load } from './data.js';
import { h, href, readHash } from './ui.js';
import * as examples from './examples.js';
import * as adverbs from './adverbs.js';
import * as compare from './compare.js';
import * as corpora from './corpora.js';
import * as model from './model.js';

const VIEWS = { examples, adverbs, compare, corpora, model };
const TITLES = { examples: 'Examples', adverbs: 'Adverbs', compare: 'Compare corpora', corpora: 'Corpora', model: 'Annotation' };
const main = document.getElementById('main');
let current;

function go(view, query) {
  const next = href(view, query);
  if (next !== location.hash) location.hash = next;
}

function render() {
  let { view, query } = readHash();
  // Links to the earlier profile page had the form #category/scope.
  const [category, scope] = view.split('/');
  if (CATEGORY_KEYS.includes(category)) { view = 'compare'; query = { category, scope }; }
  if (view === 'main') return;
  if (!(view in VIEWS)) view = 'examples';
  VIEWS[view].show(main, query, go);
  document.title = `${TITLES[view]} | Adjective-Adverb Interfaces in Romance`;
  document.body.dataset.view = view;
  for (const link of document.querySelectorAll('.site-head nav a')) {
    if (link.hash === `#${view}`) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
  if (current && current !== view) scrollTo(0, 0);
  current = view;
}

document.addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.target.closest('input, select, textarea')) return;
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
