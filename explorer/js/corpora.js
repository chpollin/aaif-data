// The nine corpora: what each covers, how it was collected, how to cite it, where its files are.
import { COLLECTED, CORPUS_NAMES, CORPUS_ORDER, EPOCHS, db, everything } from './data.js';
import { copyButton, dot, examplesLabel, fmt, h, hideTip, href, rove } from './ui.js';

// Inside the pages of GAMS the files are those of the object itself, elsewhere those of the archive.
const ON_GAMS = new URL('../..', import.meta.url).pathname === '/aaif/';
const ARCHIVE = 'https://github.com/chpollin/aaif-data/raw/main/data';
const PARAGRAPH = 380;

/** The descriptions are one long paragraph in the TEI. They break at the end of a sentence here. */
function paragraphs(text) {
  const out = [''];
  // A full stop after two letters ends a sentence, one after a single letter an abbreviation.
  for (const sentence of text.split(/(?<=[\p{Ll}\d)”"'’]{2}\.)\s*(?=\p{Lu})/u)) {
    if (out.at(-1).length > PARAGRAPH) out.push('');
    out[out.length - 1] += `${out.at(-1) ? ' ' : ''}${sentence}`;
  }
  return out;
}

export function show(root, query) {
  hideTip();
  const total = everything().counts.cells;
  const sum = (key) => total[db.corpus.indexOf(key)].reduce((a, b) => a + b, 0);
  const key = CORPUS_ORDER.includes(query.open) ? query.open : CORPUS_ORDER[0];
  const inList = document.activeElement?.closest?.('.lemmas');
  const links = CORPUS_ORDER.map((k) => h('a', { href: href('corpora', { open: k }), 'aria-current': k === key && 'true' },
    h('span', { class: 'name' }, CORPUS_NAMES[k]), h('span', { class: 'count' }, fmt(sum(k)))));
  const list = h('ol', { role: 'list', class: 'lemmas' }, links.map((a) => h('li', {}, a)));
  rove(list, links, links[CORPUS_ORDER.indexOf(key)]);

  const corpus = db.corpus.indexOf(key);
  const meta = db.meta[corpus];
  const max = Math.max(...total[corpus]);
  const file = (address, text) => h('li', {}, h('a', { href: address }, text));
  const files = ON_GAMS
    ? [file(`/o:aaif.${key}`, 'Sources and complete text'), file(`/o:aaif.${key}/TEI_SOURCE`, 'Examples in TEI'), file(`/o:aaif.${key}.bibl/TEI_SOURCE`, 'Bibliography in TEI'), file(`/o:aaif.${key}/RDF`, 'Examples in RDF')]
    : [file(`${ARCHIVE}/tei/o-aaif.${key}.TEI_SOURCE.xml`, 'Examples in TEI'), file(`${ARCHIVE}/tei/o-aaif.${key}.bibl.TEI_SOURCE.xml`, 'Bibliography in TEI'), file(`${ARCHIVE}/rdf/o-aaif.${key}.RDF.rdf`, 'Examples in RDF')];
  root.replaceChildren(h('div', { class: 'with-side' },
    h('aside', { class: 'side', 'aria-label': 'Corpora' }, list),
    h('div', { class: 'work corpus' },
      h('div', { class: 'result-head' }, h('h1', {}, CORPUS_NAMES[key]),
        h('a', { class: 'button primary', href: href('examples', { corpus: [key] }) }, `Read ${examplesLabel(sum(key))}`)),
      h('p', { class: 'lead' }, `${COLLECTED[key]}.`),
      h('ol', { role: 'list', class: 'periods', 'aria-label': 'Examples by period' }, EPOCHS.map((e, c) => total[corpus][c] > 0 && h('li', {},
        h('a', { href: href('examples', { corpus: [key], epoch: [e.key] }), 'aria-label': `${e.name}, ${examplesLabel(total[corpus][c])}` },
          h('span', { class: 'when' }, e.label), dot(total[corpus][c], max, 30), h('span', { class: 'count' }, fmt(total[corpus][c])))))),
      h('div', { class: 'columns' },
        h('div', { class: 'reading' }, h('h2', {}, meta.title), paragraphs(meta.note).map((p) => h('p', {}, p))),
        h('div', { class: 'aside' },
          h('h2', {}, 'Cite'), h('p', {}, meta.citation), copyButton('Copy the citation', () => meta.citation),
          h('h2', {}, ON_GAMS ? 'Text and files' : 'Files'), h('ul', { role: 'list' }, files))))));
  if (inList) root.querySelector('.lemmas [aria-current]').focus();
}
