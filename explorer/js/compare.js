// Comparison: how the adverbs of a selection distribute over the values of one category, by corpus.
import { CATEGORY_KEYS, COLLECTED, CORPUS_NAMES, CORPUS_ORDER, db, isRecorded, neverRecorded, onTexts, run, valueLabel } from './data.js';
import { announce, chips, conditions, examplesLabel, fmt, h, hideTip, href, nothingIn, percent, silence, tip, updateTrouble } from './ui.js';

const LABELS = {
  target: 'What it modifies', semantic: 'Type of meaning', structure: 'Form', inflection: 'Ending',
  pp: 'In a prepositional phrase', modified: 'Itself modified', coordinated: 'Coordinated', reduplicated: 'Doubled',
};
const PHRASES = { '': 'All adverbs', n: 'No prepositional phrases', p: 'Prepositional phrases' };
// Eleven radio buttons would fill the first screen of a phone.
const narrow = matchMedia('(max-width: 59.99rem)');

// A search for words waits for the texts, which arrive after the first view.
let redraw = () => {};
onTexts(() => redraw());

export function show(root, query, go) {
  hideTip();
  // A selection is first compared by a category that it leaves open.
  const category = CATEGORY_KEYS.includes(query.category) ? query.category : CATEGORY_KEYS.find((key) => !query[key]?.length) ?? 'target';
  // A filter on the compared category itself would leave one column, so it rests while it is compared, and the view says so.
  const selection = { ...query, category: '', order: '', example: '', [category]: [] };
  const resting = conditions({ [category]: query[category] }).map((c) => c.label);
  const active = conditions(selection);
  const waiting = Boolean(selection.text) && !db.textsSettled;
  const focus = root.contains(document.activeElement) ? document.activeElement : null;
  const again = focus?.closest('.choices') && [focus.name, focus.value];
  // The condition just removed and "Try again" are gone afterwards, so the focus goes on to what is new.
  const moved = Boolean(focus?.closest('.chips, .trouble, h1'));

  const counts = db.corpus.map(() => ({ total: 0 }));
  for (const i of waiting ? [] : run(selection).hits) {
    const c = counts[db.corpusOf[i]];
    const value = db.valueOf[category][db.codeOf[i]];
    c.total++;
    c[value] = (c[value] || 0) + 1;
  }
  // A corpus that never recorded the category says so in its row, a column is needed only for partial gaps.
  const values = [...Object.keys(db.category[category].values), '_none'].filter((v) => counts.some((c, corpus) => c[v] && !neverRecorded(corpus, category)));
  const shown = CORPUS_ORDER.filter((key) => counts[db.corpus.indexOf(key)].total);
  const missing = CORPUS_ORDER.filter((key) => !shown.includes(key));
  const unclear = counts.reduce((sum, c) => sum + (c._odd ?? 0), 0);

  const radio = (name, legend, options, current, change) => (narrow.matches ? h('label', { class: 'choices' }, legend,
    h('select', { name, onchange: (e) => change(e.target.value) }, Object.entries(options).map(([value, text]) => h('option', { value, selected: value === current }, text))))
    : h('fieldset', { class: 'choices' }, h('legend', {}, legend),
    Object.entries(options).map(([value, text]) => h('label', {}, h('input', { type: 'radio', name, value, checked: value === current, onchange: () => change(value) }), h('span', {}, text)))));

  let anyUndeclared = false;
  let anyGap = false;
  let anyOpen = false;
  const row = (key) => {
    const corpus = db.corpus.indexOf(key);
    const c = counts[corpus];
    const declared = db.meta[corpus].declared?.[category];
    const named = (v) => !Array.isArray(declared) || v === '_none' || declared.includes(v);
    const never = neverRecorded(corpus, category);
    const cells = [];
    // Neighbouring gaps become one cell, so a corpus that never recorded a category says so once.
    let gap = null;
    for (const v of values) {
      const n = c[v] ?? 0;
      if (!n || never) {
        // The whole corpus decides, because a selection can lack a value that the corpus uses.
        const recorded = !never && isRecorded(corpus, category, v);
        const text = recorded === undefined ? 'none found' : recorded ? '0%' : 'not recorded';
        const open = text === 'not recorded';
        anyGap ||= open;
        anyOpen ||= text === 'none found';
        if (gap?.textContent === text && text !== '0%') gap.colSpan += 1; else { gap = h('td', { class: open ? 'zero gap' : 'zero' }, text); cells.push(gap); }
        continue;
      }
      gap = null;
      // The header lists the values a corpus uses. The TEI has single others, which may be slips.
      const undeclared = !named(v);
      anyUndeclared ||= undeclared;
      const name = `${CORPUS_NAMES[key]}, ${valueLabel(category, v)}: ${fmt(n)} of ${examplesLabel(c.total)}${undeclared ? ', not named in the corpus description' : ''}`;
      cells.push(h('td', {}, tip(h('a', {
        class: `heat${undeclared ? ' undeclared' : ''}`, style: { '--share': (n / c.total).toFixed(3) },
        href: href('examples', { ...selection, corpus: [key], [category]: [v] }), 'aria-label': name,
      }, percent(n, c.total)))));
    }
    return h('tr', {},
      h('th', { scope: 'row' }, h('a', { href: href('corpora', { open: key }), title: COLLECTED[key] }, CORPUS_NAMES[key])),
      cells, h('td', { class: 'num' }, fmt(c.total)));
  };
  const table = h('table', { class: 'compare', style: { '--values': values.length } },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Corpus'), values.map((v) => h('th', { scope: 'col' }, valueLabel(category, v))), h('th', { scope: 'col', class: 'num' }, 'Examples'))),
    h('tbody', {}, shown.map(row)));

  const notes = [
    shown.length > 0 && nothingIn(missing, selection),
    anyGap && '“Not recorded” means that the annotators of this corpus did not use the value. Its other shares can therefore be larger than in a corpus that has all values.',
    anyOpen && '“None found” stands where the description of the corpus does not say which values were used.',
    anyUndeclared && 'A dotted underline marks a value that is annotated although the description of the corpus does not list it. It may be a mistake in the annotation.',
    unclear > 0 && `${examplesLabel(unclear)} ${unclear === 1 ? 'has' : 'have'} an annotation that cannot be read and ${unclear === 1 ? 'counts' : 'count'} only in the total.`,
  ].filter(Boolean);

  const total = counts.reduce((sum, c) => sum + c.total, 0);
  const title = h('h1', { tabindex: '-1' }, category === 'target' ? 'What the adverb modifies' : LABELS[category]);
  const trouble = h('div', { class: 'trouble-box' });
  root.replaceChildren(h('div', { class: 'with-side' },
    h('aside', { class: 'side', 'aria-label': 'Comparison settings' },
      radio('category', 'Compare by', LABELS, category, (value) => go('compare', { ...query, category: value })),
      category !== 'pp' && radio('phrase', 'Adverbs counted', PHRASES, query.pp?.length === 1 ? query.pp[0] : '', (value) => go('compare', { ...query, category, pp: value ? [value] : [] }))),
    h('div', { class: 'work' },
      h('div', { class: 'result-head' }, title,
        active.length > 0 && h('div', { class: 'chips', role: 'group', 'aria-label': 'Active filters' }, chips(selection, (rest) => go('compare', { ...rest, category, [category]: query[category] }))),
        h('a', { class: 'button', href: href('examples', selection) }, active.length ? 'Read these examples' : 'Compare only some examples')),
      h('p', { class: 'lead' }, 'Each row gives the shares within one corpus. The corpora were collected in different ways, some with word lists from another corpus, so part of a difference comes from the collection.'),
      resting.length > 0 && h('p', { class: 'lead' }, `This table compares all values of the category, so your condition “${resting.join('”, “')}” does not apply here.`),
      trouble,
      waiting ? h('p', { class: 'notice' }, 'Searching the texts') : shown.length ? h('div', { class: 'scroll' }, table) : h('p', { class: 'notice' }, nothingFound(selection)),
      notes.length > 0 && h('p', { class: 'note' }, notes.join(' ')))));
  if (again) root.querySelector(`.choices :is(select[name="${again[0]}"], input[name="${again[0]}"][value="${again[1]}"])`)?.focus();
  // Only a search for words needs the texts here, all other numbers are complete without them.
  if (selection.text) updateTrouble(trouble, selection, title);
  if (moved) (trouble.querySelector('button') && focus.closest('.trouble') ? trouble.querySelector('button') : title).focus({ preventScroll: true });
  announce(waiting ? 'Searching the texts' : `${title.textContent}, ${examplesLabel(total)} in ${shown.length} ${shown.length === 1 ? 'corpus' : 'corpora'}`);
  redraw = () => { if (selection.text && title.isConnected && db.textsSettled) show(root, query, go); };
}

/** An empty table says whether the corpora were searched at all and could have had an example. */
function nothingFound(selection) {
  const { silent, reasons } = silence(selection.corpus?.length ? selection.corpus : CORPUS_ORDER, selection);
  return [silent.length > 0 && 'No example matches this selection.', ...reasons].filter(Boolean).join(' ');
}
