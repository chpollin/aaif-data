// The annotation categories, explained on one fully glossed example and on real examples per value.
import { CORPUS_NAMES, LANGUAGES, MEANINGS, db, everything, onTexts, valueLabel, plainText } from './data.js';
import { fmt, glossed, h, hideTip, href, phrase, reference, textTrouble } from './ui.js';

const SECTIONS = [
  ['target', 'What the adverb modifies', 'The part of the sentence the adverb relates to. An adverb that modifies verb and subject describes both the action and the one who acts.'],
  ['semantic', 'Type of meaning', 'The kind of information the adverb adds. The French historical dictionary does not record it and paraphrases most combinations of verb and adverb instead.'],
  ['structure', 'Form', 'How the adverb is built from the adjective, either unchanged or with a suffix. Nouns in the same use are recorded only occasionally.'],
  ['inflection', 'Ending', 'Whether the adverb agrees like an adjective. For French the annotation separates endings that are heard from those only written.'],
];
const FLAGS = [
  ['pp', 'p', 'In a prepositional phrase'], ['modified', 'm', 'Itself modified'], ['coordinated', 'c', 'Coordinated'], ['reduplicated', 'r', 'Doubled'],
];
// The example that data.md and the TEI documentation use, from Calila e Dimna.
const LEAD = { corpus: 'spapsh3', lemma: 'quedo' };

// Chosen by hand where the example nearest in length explains the value poorly.
const CHOSEN = {
  'target.s': 'olhando espantado', 'target.o': 'Fatte bbueni li cunti', 'target.a': 'este mult milostiv',
  'semantic.m': 'récitait tout bas des prières', 'semantic.q': 'petit magasin peut payer double',
  'semantic.t': 'eu estou aqui de novo', 'semantic.l': 'se fue derecho al casino',
  'semantic.d': 'Bueno, al principio estuvo callado', 'semantic.s': 'chillo penza iusto a chesto',
  'inflection.p': 'su sarvati bboni', 'pp.p': 'se espera en breve en esta Corte',
  'modified.m': 'falassem mais baixo', 'coordinated.c': 'vivent calmes et sereins', 'reduplicated.r': 'rrivare rittu rittu',
};

function leadExample() {
  const corpus = db.corpus.indexOf(LEAD.corpus);
  const lemma = db.ids.lemmas.get(LEAD.lemma);
  for (let i = 0; i < db.n; i++) if (db.corpusOf[i] === corpus && db.lemmaOf[i] === lemma) return i;
  return 0;
}

const syntagm = (i) => db.texts[db.unitOf[i]][1].map((s) => (typeof s === 'string' ? s : s[1])).join('');

/** The example nearest to a readable length, from a language not shown just before. */
function exampleFor(key, value, recent) {
  const chosen = CHOSEN[`${key}.${value}`];
  let best = null;
  let score = Infinity;
  for (let i = 0; i < db.n; i++) {
    if (db.valueOf[key][db.codeOf[i]] !== value) continue;
    const text = syntagm(i);
    if (chosen && text.includes(chosen)) return i;
    const language = LANGUAGES[db.corpus[db.corpusOf[i]]];
    const s = Math.abs(text.length - 38) + (recent.includes(language) ? 40 : 0) + (/[/{}[\]…]|\.\.\./.test(plainText(db.unitOf[i]).slice(0, 400)) ? 25 : 0);
    if (s < score) { score = s; best = i; }
  }
  return best;
}

export function show(root, query, go) {
  hideTip();
  if (!db.textsReady) {
    root.replaceChildren(textTrouble() ?? h('p', { class: 'notice', role: 'status' }, 'Loading the examples.'));
    const stop = onTexts(() => {
      if (!db.textsSettled) return;
      stop();
      if (location.hash.startsWith('#model')) show(root, query, go);
    });
    return;
  }
  const counts = everything().counts;
  const from = reference(db.unitOf[leadExample()]);
  const recent = [];
  const valueRow = (key, value, label) => {
    const i = exampleFor(key, value, recent);
    const corpus = db.corpus[db.corpusOf[i]];
    recent.push(LANGUAGES[corpus]);
    if (recent.length > 2) recent.shift();
    return h('tr', {},
      h('th', { scope: 'row' }, h('a', { href: href('examples', { [key]: [value] }) }, label), MEANINGS[`${key}.${value}`] && h('small', {}, MEANINGS[`${key}.${value}`])),
      h('td', { class: 'num' }, fmt(counts[key][value])), h('td', {}, phrase(i)), h('td', { class: 'lang' }, CORPUS_NAMES[corpus]));
  };
  const table = (rows) => h('table', { class: 'values' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Value'), h('th', { scope: 'col', class: 'num' }, 'Examples'), h('th', { scope: 'col' }, 'One of them'), h('th', { scope: 'col' }, 'From'))),
    h('tbody', {}, rows));

  // Links would replace the address of the view, so the section list scrolls by itself.
  const jump = (id, title) => h('li', {}, h('button', { type: 'button', onclick: () => {
    const heading = document.getElementById(id);
    heading.scrollIntoView();
    heading.focus({ preventScroll: true });
  } }, title));
  const heading = (id, title) => h('h2', { id, tabindex: '-1' }, title);

  root.replaceChildren(h('div', { class: 'with-side' },
    h('nav', { class: 'side sections', 'aria-label': 'Categories' }, h('ol', { role: 'list' }, SECTIONS.map(([key, title]) => jump(`about-${key}`, title)), jump('about-pp', 'Construction'))),
    h('div', { class: 'work' },
    h('div', { class: 'result-head' }, h('h1', {}, 'How an example is annotated')),
    h('p', { class: 'lead' }, 'Under each annotated word stand its dictionary form and its categories. Red marks the adverb, blue the verb, purple the preposition with article and possessive, and brown the subject. ∅ stands for a subject that is not expressed.'),
    h('div', { class: 'detail lead-example' }, glossed(leadExample()), h('p', { class: 'source' }, [from.name, from.date, from.place].filter(Boolean).join(', '))),
    SECTIONS.map(([key, title, text]) => h('section', {},
      heading(`about-${key}`, title), h('p', { class: 'reading' }, text),
      table(Object.keys(db.category[key].values).filter((v) => counts[key][v]).map((v) => valueRow(key, v, valueLabel(key, v)))))),
    h('section', {}, heading('about-pp', 'Construction'),
      h('p', { class: 'reading' }, 'Four properties are either present or absent. The full definitions are in the ', h('a', { href: 'https://doi.org/10.5281/zenodo.4447209' }, 'annotation model by Gerhalter (2021)'), '. The short explanations on this page and the choice of examples have not yet been checked by a linguist.'),
      table(FLAGS.map(([key, value, label]) => valueRow(key, value, label)))))));
}
