// Comparison: how the adverbs of every corpus distribute over the values of one category.
import { CATEGORY_KEYS, CORPUS_NAMES, CORPUS_ORDER, db, valueLabel } from './data.js';
import { fmt, h, hideTip, href, percent, tip } from './ui.js';

const LABELS = {
  target: 'What it modifies', semantic: 'Type of meaning', structure: 'Form', inflection: 'Ending',
  pp: 'In a prepositional phrase', modified: 'Itself modified', coordinated: 'Coordinated', reduplicated: 'Doubled',
};
const SCOPES = { all: 'All adverbs', outside: 'Outside a prepositional phrase', inside: 'Inside a prepositional phrase' };
const SCOPE_VALUE = { outside: ['n'], inside: ['p'] };

export function show(root, query, go) {
  hideTip();
  const category = CATEGORY_KEYS.includes(query.category) ? query.category : 'target';
  const scope = query.scope in SCOPES ? query.scope : 'all';
  const focus = document.activeElement?.closest?.('.choices') ? document.activeElement.value : null;

  const counts = db.corpus.map(() => ({ total: 0 }));
  for (let i = 0; i < db.n; i++) {
    const code = db.codeOf[i];
    if (scope !== 'all' && db.valueOf.pp[code] !== SCOPE_VALUE[scope][0]) continue;
    const c = counts[db.corpusOf[i]];
    const value = db.valueOf[category][code];
    c.total++;
    c[value] = (c[value] || 0) + 1;
  }
  const all = [...Object.keys(db.category[category].values), '_none', '_odd'];
  const values = all.filter((v) => counts.some((c) => c[v]));

  const radio = (name, options, current) => h('fieldset', { class: 'choices' }, h('legend', {}, name === 'category' ? 'Compare by' : 'Adverbs counted'),
    Object.entries(options).map(([value, text]) => h('label', {}, h('input', {
      type: 'radio', name, value, checked: value === current, onchange: () => go('compare', { category, scope, [name]: value }),
    }), h('span', {}, text))));

  let anyUndeclared = false;
  const table = h('table', { class: 'compare' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Corpus'), values.map((v) => h('th', { scope: 'col' }, valueLabel(category, v))), h('th', { scope: 'col', class: 'num' }, 'Total'))),
    h('tbody', {}, CORPUS_ORDER.map((key) => {
      const corpus = db.corpus.indexOf(key);
      const c = counts[corpus];
      const declared = db.meta[corpus].declared?.[category];
      return h('tr', {}, h('th', { scope: 'row' }, CORPUS_NAMES[key]), values.map((v) => {
        const n = c[v] || 0;
        if (!n) {
          // A value the corpus never set out to record is a gap in the collection and no finding.
          const skipped = Array.isArray(declared) && !v.startsWith('_') && !declared.includes(v) && c.total;
          return h('td', { class: 'zero' }, !c.total ? '' : skipped || c._none === c.total ? 'not coded' : declared || v.startsWith('_') ? '0' : 'none found');
        }
        const share = percent(n, c.total);
        const q = { corpus: [key], [category]: [v] };
        if (scope !== 'all' && category !== 'pp') q.pp = SCOPE_VALUE[scope];
        const inner = [h('span', { class: 'bar', style: { '--share': `${(100 * n) / c.total}%` } }), h('span', {}, share)];
        // The header lists the values a corpus uses. The TEI has single others, which may be slips.
        const undeclared = Array.isArray(declared) && !v.startsWith('_') && !declared.includes(v);
        anyUndeclared ||= undeclared;
        const name = `${CORPUS_NAMES[key]}, ${valueLabel(category, v)}: ${fmt(n)} of ${fmt(c.total)} adverbs${undeclared ? ', not named in the corpus description' : ''}`;
        return h('td', { class: undeclared && 'undeclared' }, v === '_odd' ? h('span', { class: 'share' }, inner) : tip(h('a', { class: 'share', href: href('examples', q), 'aria-label': name }, inner)));
      }), h('td', { class: 'num' }, fmt(c.total)));
    })));

  root.replaceChildren(h('div', { class: 'with-side' },
    h('aside', { class: 'side', 'aria-label': 'Comparison settings' }, radio('category', LABELS, category), radio('scope', SCOPES, scope)),
    h('div', { class: 'work' },
      h('h1', {}, `${category === 'target' ? 'What the adverb modifies' : LABELS[category]}, by corpus`),
      h('p', { class: 'lead' }, 'Each row shows the shares within one corpus. Every corpus was collected in its own way, some with lists of adverbs taken from another corpus, and covers different centuries. Differences between rows therefore partly reflect the collection. “Not coded” marks a value the corpus did not set out to record. “None found” may also be a gap.'),
      h('div', { class: 'scroll' }, table),
      anyUndeclared && h('p', { class: 'note' }, 'Striped bars are values that the description of the corpus does not name.'))));
  if (focus) root.querySelector(`.choices input[value="${focus}"]`)?.focus();
}
