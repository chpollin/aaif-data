// The annotation categories, explained on one fully glossed example and on real examples per value.
import { LANGUAGES, SHORT_NAMES, db, everything, onTexts, valueLabel, plainText } from './data.js';
import { fmt, glossed, h, hideTip, href, phrase } from './ui.js';

const SECTIONS = [
  ['target', 'What the adverb modifies', 'The part of the sentence the adverb relates to. An adverb that modifies verb and subject describes both the action and the one who acts.'],
  ['semantic', 'Type of meaning', 'The kind of information the adverb adds. The French historical dictionary does not record it and paraphrases each combination of verb and adverb instead.'],
  ['structure', 'Form', 'How the adverb is built from the adjective, either unchanged or with a suffix. Nouns in the same use are recorded only occasionally.'],
  ['inflection', 'Ending', 'Whether the adverb agrees like an adjective. For French the annotation separates endings that are heard from those only written.'],
];
const FLAGS = [
  ['pp', 'p', 'In a prepositional phrase'], ['modified', 'm', 'Itself modified'], ['coordinated', 'c', 'Coordinated'], ['reduplicated', 'r', 'Doubled'],
];
// The example that data.md and the TEI documentation use, from Calila e Dimna.
const LEAD = { corpus: 'spapsh3', lemma: 'quedo' };

// Condensed from the annotation model (Gerhalter 2021), sections 2.1 to 2.3.
const MEANINGS = {
  'target.v': 'How the action happens',
  'target.s': 'The action and the one who acts',
  'target.o': 'The action and its object, sometimes agreeing with the object',
  'target.S': 'The whole statement, including discourse markers',
  'target.A': 'Another adverb',
  'target.a': 'An adjective or participle',
  'target.n': 'A noun, numeral or phrase without the verb',
  'target.O': 'None of the above',
  'semantic.m': 'The way something happens',
  'semantic.q': 'An amount or a degree',
  'semantic.t': 'A circumstance of time',
  'semantic.l': 'A place or a direction',
  'semantic.d': 'The attitude of the speaker or the organisation of the talk',
  'semantic.s': 'Focus on one part, as with only, just or especially',
  'semantic.u': 'None of the above',
  'structure.a': 'An adjective used as an adverb without a suffix',
  'structure.n': 'A noun in adverbial use',
  'structure.O': 'None of the above',
  'inflection.u': 'The basic form, identical with the masculine singular',
  'inflection.a': 'French only, the ending is heard',
  'inflection.i': 'French only, the ending is only written',
  'pp.p': 'Part of a fixed phrase that begins with a preposition',
  'modified.m': 'Another adverb intensifies or limits it',
  'coordinated.c': 'Joined with a second adverb of the same function',
  'reduplicated.r': 'The same adverb said twice',
};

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
    root.replaceChildren(h('p', { class: 'notice', role: 'status' }, 'Loading the examples.'));
    const stop = onTexts(() => {
      if (!db.textsReady) return;
      stop();
      if (location.hash.startsWith('#model')) show(root, query, go);
    });
    return;
  }
  const counts = everything().counts;
  const recent = [];
  const valueRow = (key, value, label) => {
    const i = exampleFor(key, value, recent);
    const corpus = db.corpus[db.corpusOf[i]];
    recent.push(LANGUAGES[corpus]);
    if (recent.length > 2) recent.shift();
    return h('tr', {},
      h('th', { scope: 'row' }, h('a', { href: href('examples', { [key]: [value] }) }, label), MEANINGS[`${key}.${value}`] && h('small', {}, MEANINGS[`${key}.${value}`])),
      h('td', {}, phrase(i)), h('td', { class: 'lang' }, SHORT_NAMES[corpus]), h('td', { class: 'num' }, fmt(counts[key][value])));
  };
  const table = (rows) => h('table', { class: 'values' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Value'), h('th', { scope: 'col' }, 'For example'), h('th', { scope: 'col' }, 'Corpus'), h('th', { scope: 'col', class: 'num' }, 'Examples'))),
    h('tbody', {}, rows));

  root.replaceChildren(h('div', { class: 'wide narrow' },
    h('h1', {}, 'How an example is annotated'),
    h('p', { class: 'lead' }, 'Under each annotated word stand its dictionary form and its categories. ∅ marks an unexpressed subject.'),
    h('div', { class: 'detail lead-example' }, glossed(leadExample())),
    SECTIONS.map(([key, title, text]) => h('section', {},
      h('h2', {}, title), h('p', { class: 'reading' }, text),
      table(Object.keys(db.category[key].values).filter((v) => counts[key][v]).map((v) => valueRow(key, v, valueLabel(key, v)))))),
    h('section', {}, h('h2', {}, 'Construction'),
      h('p', { class: 'reading' }, 'Four properties are either present or absent. The full definitions are in the ', h('a', { href: 'https://doi.org/10.5281/zenodo.4447209' }, 'annotation model by Gerhalter (2021)'), '.'),
      table(FLAGS.map(([key, value, label]) => valueRow(key, value, label))))));
}
