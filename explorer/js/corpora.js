// The nine corpora: what each covers, how to cite it, where its files are.
import { CORPUS_NAMES, CORPUS_ORDER, EPOCHS, db, everything } from './data.js';
import { copyButton, dot, fmt, h, hideTip, href } from './ui.js';

const FILES = 'https://github.com/chpollin/aaif-data/raw/main/data';

export function show(root, query, go) {
  hideTip();
  const total = everything().counts.cells;
  const max = Math.max(...total.flatMap((r) => [...r]));
  const rows = CORPUS_ORDER.flatMap((key) => {
    const corpus = db.corpus.indexOf(key);
    const meta = db.meta[corpus];
    const open = query.open === key;
    const sum = total[corpus].reduce((a, b) => a + b, 0);
    const row = [
      h('button', { type: 'button', class: 'row-label', 'aria-expanded': String(open), 'data-key': key, onclick: () => go('corpora', { open: open ? '' : key }) }, CORPUS_NAMES[key]),
      ...EPOCHS.map((_, c) => h('span', { class: 'cell' }, total[corpus][c] ? dot(total[corpus][c], max, 30) : null)),
      h('span', { class: 'num' }, fmt(sum)),
    ];
    if (open) {
      const file = (folder, suffix, text) => h('a', { class: 'button', href: `${FILES}/${folder}/o-aaif.${key}${suffix}` }, text);
      row.push(h('div', { class: 'detail' },
        h('div', {},
          h('p', { class: 'reading' }, h('strong', {}, meta.title), ` (${meta.abbreviation}). ${meta.note}`),
          h('p', { class: 'source' }, `Cite as: ${meta.citation}`)),
        h('div', { class: 'actions' },
          h('a', { class: 'button primary', href: href('examples', { corpus: [key] }) }, 'Read the examples'),
          copyButton('Copy the citation', () => meta.citation),
          file('tei', '.TEI_SOURCE.xml', 'Download examples, TEI'),
          file('tei', '.bibl.TEI_SOURCE.xml', 'Download bibliography, TEI'),
          file('rdf', '.RDF.rdf', 'Download examples, RDF'))));
    }
    return row;
  });
  const focus = document.activeElement?.dataset?.key;
  root.replaceChildren(h('div', { class: 'wide' },
    h('h1', {}, 'Nine corpora and the periods they cover'),
    h('p', { class: 'lead' }, 'The larger a dot, the more examples were collected. Every corpus had its own research question and uses the shared categories as far as they serve it. Select a name for the description, citation and files.'),
    h('div', { class: 'timeline corpora', style: { '--cols': EPOCHS.length } },
      h('span', { class: 'corner' }, 'Period or century'), EPOCHS.map((e) => h('span', { class: 'col' }, e.label)), h('span', { class: 'col num' }, 'Examples'), rows)));
  if (focus) root.querySelector(`[data-key="${focus}"]`)?.focus();
}
