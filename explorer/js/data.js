// Loads the files written by 05_explorer.py and answers every filter and count in the browser.

/** Reader-facing names. The abbreviations of the database stay in the corpora view and the export. */
export const CORPUS_NAMES = {
  ltpaaif: 'Latin',
  fradhaa: 'French historical dictionary',
  fraweb: 'French web',
  itaaaif: 'Southern Italian',
  spapsh3: 'Spanish Sintaxis histórica',
  spacdh: 'Spanish CDH',
  spapcordiam: 'American Spanish CORDIAM',
  ptapmdeg: 'Brazilian Portuguese',
  roadpaaif: 'Old Romanian',
};
/** Names short enough for the margin of an example line. */
export const SHORT_NAMES = { ...CORPUS_NAMES, fradhaa: 'French dictionary', spapsh3: 'Spanish Sintaxis', spapcordiam: 'Spanish CORDIAM' };
export const CORPUS_ORDER = Object.keys(CORPUS_NAMES);
export const LANGUAGES = {
  ltpaaif: 'Latin', fradhaa: 'French', fraweb: 'French', itaaaif: 'Italian', spapsh3: 'Spanish',
  spacdh: 'Spanish', spapcordiam: 'Spanish', ptapmdeg: 'Portuguese', roadpaaif: 'Romanian',
};

// Latin sources carry a period instead of a year (-3 to -1), all others a year.
const PERIODS = ['Early', 'Classical', 'Imperial'];
const FIRST_CENTURY = 10;
const LAST_CENTURY = 21;
export const EPOCHS = [
  ...PERIODS.map((label, i) => ({ key: `p${i}`, label, name: `${label} Latin` })),
  ...Array.from({ length: LAST_CENTURY - FIRST_CENTURY + 1 }, (_, i) => {
    const c = FIRST_CENTURY + i;
    return { key: `c${c}`, label: `${c}th`.replace('21th', '21st'), name: `${c}th century`.replace('21th', '21st') };
  }),
  { key: 'none', label: 'no date', name: 'undated' },
];
export const UNDATED = EPOCHS.length - 1;

function epochOf(year) {
  if (year === null) return UNDATED;
  if (year < 0) return year + PERIODS.length;
  const century = Math.floor((year - 1) / 100) + 1;
  return century < FIRST_CENTURY || century > LAST_CENTURY ? UNDATED : PERIODS.length + century - FIRST_CENTURY;
}

/** Folds case, diacritics and apostrophes and keeps the length, so a match position fits the original text. */
export function fold(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    out += c === '’' ? "'" : c < '\u0080' ? c.toLowerCase() : c.normalize('NFD')[0].toLowerCase()[0];
  }
  return out;
}

/** A search for "coeur" also finds the spelling with the ligature. */
export function spellings(text) {
  const plain = fold(text);
  return [...new Set([plain, plain.replaceAll('oe', 'œ').replaceAll('ae', 'æ'), plain.replaceAll('œ', 'oe').replaceAll('æ', 'ae')])];
}

export const db = { ready: false, textsReady: false };
const listeners = new Set();
export const onTexts = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

async function json(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.json();
}

export async function load() {
  const [index, meta] = await Promise.all([json('data/index.json'), json('data/corpora.json')]);
  const n = index.adverbs.length;
  Object.assign(db, index, {
    n,
    meta: meta.corpora,
    categories: meta.categories,
    category: Object.fromEntries(meta.categories.map((c) => [c.key, c])),
    unitOf: new Int32Array(n), position: new Int16Array(n), lemmaOf: new Int32Array(n),
    formOf: new Int32Array(n), codeOf: new Int32Array(n), corpusOf: new Uint8Array(n), epochOf: new Uint8Array(n),
    texts: new Array(index.units.length), folded: new Array(index.units.length), offsets: [],
  });
  index.adverbs.forEach(([unit, position, lemma, form, code], i) => {
    const [corpus, source] = index.units[unit];
    db.unitOf[i] = unit; db.position[i] = position; db.lemmaOf[i] = lemma; db.formOf[i] = form;
    db.codeOf[i] = code; db.corpusOf[i] = corpus; db.epochOf[i] = epochOf(index.sources[source][3]);
  });
  index.units.forEach(([corpus], unit) => { db.offsets[corpus] ??= unit; });
  // Value per category and code: "_none" where the corpus annotates nothing, "_odd" for codes without meaning.
  db.valueOf = {};
  for (const { key, position, values } of db.categories) {
    db.valueOf[key] = index.codes.map((code) => {
      const char = position === null ? code[7] : code[position - 1];
      return char === '_' ? '_none' : char in values ? char : '_odd';
    });
  }
  db.lemmaForms = new Map();
  for (let i = 0; i < n; i++) {
    const lemma = db.lemmaOf[i];
    if (!db.lemmaForms.has(lemma)) db.lemmaForms.set(lemma, new Set());
    db.lemmaForms.get(lemma).add(db.formOf[i]);
  }
  db.ids = Object.fromEntries(['lemmas', 'verbs', 'preps'].map((t) => [t, new Map(db[t].map((v, i) => [v, i]))]));
  db.ready = true;
  loadTexts();
}

async function loadTexts() {
  await Promise.all(db.corpus.map(async (key, corpus) => {
    try {
      const texts = await json(`data/text-${key}.json`);
      texts.forEach((t, i) => { db.texts[db.offsets[corpus] + i] = t; });
    } catch (error) {
      db.textError = `The example texts of ${CORPUS_NAMES[key]} could not be loaded (${error.message}).`;
    }
    listeners.forEach((fn) => fn());
  }));
  db.textsReady = true;
  listeners.forEach((fn) => fn());
}

export function plainText(unit) {
  const text = db.texts[unit];
  if (!text) return '';
  return text[0] + text[1].map((s) => (typeof s === 'string' ? s : s[1])).join('') + text[2];
}

function foldedText(unit) {
  return (db.folded[unit] ??= db.texts[unit] ? fold(plainText(unit)) : undefined) ?? '';
}

/**
 * Address of one example: its corpus and the number of its adverb there in the order of the TEI.
 * It stays valid as long as the archived TEI of that corpus does not change.
 */
export const exampleId = (i) => `${db.corpus[db.corpusOf[i]]}-${i - db.corpusOf.indexOf(db.corpusOf[i]) + 1}`;

function byExampleId(id) {
  const [key, number] = id.split('-');
  const corpus = db.corpus.indexOf(key);
  const i = db.corpusOf.indexOf(corpus) + Number(number) - 1;
  return corpus >= 0 && db.corpusOf[i] === corpus ? i : -1;
}

export const CATEGORY_KEYS = ['target', 'semantic', 'structure', 'inflection', 'pp', 'modified', 'coordinated', 'reduplicated'];
export const LIST_KEYS = ['corpus', 'epoch', ...CATEGORY_KEYS];
export const WORD_KEYS = ['adverb', 'verb', 'prep', 'text', 'form', 'example'];

/**
 * Filters all adverbs in one pass. A record that fails exactly one group still counts for that group,
 * so every filter shows what choosing another of its values would give. A written form belongs to its
 * adverb and a linked example to no filter, because choosing something else removes them.
 * @param {object} query lists per LIST_KEYS and strings per WORD_KEYS
 */
export function run(query) {
  if (query.example) {
    const i = byExampleId(query.example);
    const { counts } = run({ ...query, example: '' });
    counts.cells = db.corpus.map(() => new Int32Array(EPOCHS.length));
    if (i >= 0) counts.cells[db.corpusOf[i]][db.epochOf[i]] = 1;
    return { hits: i >= 0 ? [i] : [], counts };
  }
  const tests = [];
  const add = (group, test) => tests.push([group, test]);
  const has = (key) => query[key]?.length;
  if (has('corpus')) { const s = new Set(query.corpus.map((k) => db.corpus.indexOf(k))); add('corpus', (i) => s.has(db.corpusOf[i])); }
  if (has('epoch')) { const s = new Set(query.epoch.map((k) => EPOCHS.findIndex((e) => e.key === k))); add('epoch', (i) => s.has(db.epochOf[i])); }
  for (const key of CATEGORY_KEYS) {
    if (!has(key)) continue;
    const s = new Set(query[key]);
    const pass = db.valueOf[key].map((v) => s.has(v));
    add(key, (i) => pass[db.codeOf[i]]);
  }
  if (query.adverb || query.form) {
    const id = query.adverb && (db.ids.lemmas.get(query.adverb) ?? -1);
    const form = query.form && db.forms.indexOf(query.form);
    add('adverb', (i) => (!query.adverb || db.lemmaOf[i] === id) && (!query.form || db.formOf[i] === form));
  }
  if (query.verb) { const id = db.ids.verbs.get(query.verb) ?? -1; add('verb', (i) => db.units[db.unitOf[i]][2].includes(id)); }
  if (query.prep) { const id = db.ids.preps.get(query.prep) ?? -1; add('prep', (i) => db.units[db.unitOf[i]][3] === id); }
  if (query.text) { const needles = spellings(query.text); add('text', (i) => { const text = foldedText(db.unitOf[i]); return needles.some((n) => text.includes(n)); }); }

  const hits = [];
  const counts = {
    adverb: new Int32Array(db.lemmas.length), verb: new Int32Array(db.verbs.length), prep: new Int32Array(db.preps.length),
    cells: db.corpus.map(() => new Int32Array(EPOCHS.length)),
  };
  const codeCounts = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, new Int32Array(db.codes.length)]));
  for (let i = 0; i < db.n; i++) {
    let failed = null;
    let fails = 0;
    for (const [group, test] of tests) {
      if (!test(i)) { failed = group; if (++fails > 1) break; }
    }
    if (fails > 1) continue;
    const unit = db.units[db.unitOf[i]];
    if (!fails) {
      hits.push(i);
      counts.cells[db.corpusOf[i]][db.epochOf[i]]++;
      for (const key of CATEGORY_KEYS) codeCounts[key][db.codeOf[i]]++;
    } else if (codeCounts[failed]) codeCounts[failed][db.codeOf[i]]++;
    if (!fails || failed === 'adverb') counts.adverb[db.lemmaOf[i]]++;
    if (!fails || failed === 'verb') for (const v of new Set(unit[2])) counts.verb[v]++;
    if (!fails || failed === 'prep') counts.prep[unit[3]]++;
  }
  for (const key of CATEGORY_KEYS) {
    const sums = {};
    codeCounts[key].forEach((c, code) => { if (c) sums[db.valueOf[key][code]] = (sums[db.valueOf[key][code]] || 0) + c; });
    counts[key] = sums;
  }
  return { hits, counts };
}

export const everything = () => (db.everything ??= run({}));

export function valueLabel(category, value) {
  if (value === '_none') return 'Not recorded';
  if (value === '_odd') return 'Unclear code';
  return db.category[category].values[value];
}

/** The meaning noted with an example. The dictionary gives it in French, the four Italian notes give the text in Standard Italian. */
export function meaningOf(i) {
  const text = db.meanings[db.units[db.unitOf[i]][4]];
  if (!text) return null;
  return db.corpus[db.corpusOf[i]] === 'fradhaa' ? { text, label: 'Meaning in the historical dictionary', lang: 'fr' } : { text, label: 'Note on the meaning', lang: 'it' };
}

export function source(unit) {
  const [author, title, date, year, place, type, url] = db.sources[db.units[unit][1]];
  return { author, title, date, year, place, type, url };
}

/** The year as a reader needs it, or the Latin period. */
export function yearLabel(unit) {
  const { year } = source(unit);
  return year === null ? 'n.d.' : year < 0 ? PERIODS[year + PERIODS.length] : String(year);
}

export const verbsOf = (unit) => db.units[unit][2].map((v) => db.verbs[v]);

const RANK = new Map();
/** A fixed shuffled rank per example, so the mixed order is stable between visits. */
function rank(i) {
  let r = RANK.get(i);
  if (r === undefined) {
    r = Math.imul(i ^ (i >>> 15), 2246822507) >>> 0;
    r = Math.imul(r ^ (r >>> 13), 3266489909) >>> 0;
    RANK.set(i, r);
  }
  return r;
}

const neighbour = (i, before) => {
  const text = db.texts[db.unitOf[i]];
  if (!text) return '';
  const word = (s) => (typeof s === 'string' ? s : s[1]);
  const at = db.position[i];
  const words = before
    ? (text[0] + text[1].slice(0, at).map(word).join('')).match(/[\p{L}\p{M}’']+/gu)
    : (text[1].slice(at + 1).map(word).join('') + text[2]).match(/[\p{L}\p{M}’']+/gu);
  return words ? fold(before ? words.at(-1) : words[0]) : '\uffff';
};

export const ORDERS = {
  mixed: 'Mixed',
  year: 'Oldest first',
  adverb: 'Adverb',
  verb: 'Verb',
  before: 'Word before',
  after: 'Word after',
};

export function order(hits, by) {
  if (by === 'mixed') {
    const lanes = CORPUS_ORDER.map(() => []);
    for (const i of hits) lanes[CORPUS_ORDER.indexOf(db.corpus[db.corpusOf[i]])].push(i);
    lanes.forEach((lane) => lane.sort((a, b) => rank(a) - rank(b)));
    const out = [];
    for (let k = 0; out.length < hits.length; k++) for (const lane of lanes) if (k < lane.length) out.push(lane[k]);
    return out;
  }
  const key = {
    year: (i) => { const y = source(db.unitOf[i]).year; return y === null ? 9999 : y; },
    adverb: (i) => fold(db.lemmas[db.lemmaOf[i]]),
    verb: (i) => fold(verbsOf(db.unitOf[i])[0] ?? '\uffff'),
    before: (i) => neighbour(i, true),
    after: (i) => neighbour(i, false),
  }[by];
  return hits.map((i) => [key(i), i]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])).map((p) => p[1]);
}

const GENDER = { m: 'masculine', f: 'feminine', n: 'neuter', u: '' };
const NUMBER = { s: 'singular', p: 'plural', u: '' };
const join = (...parts) => parts.filter(Boolean).join(' ');

/** Spells the code of an annotated word out as lines of a gloss. */
export function gloss([type, , , code, flags]) {
  const hidden = flags.includes('h');
  const agreement = join(GENDER[code[0]], NUMBER[code[1]]);
  if (type === 'a') {
    const v = (key) => {
      const { position, values } = db.category[key];
      return values[code[position - 1]]?.toLowerCase();
    };
    const target = v('target');
    return [
      [v('structure'), v('inflection')].filter(Boolean).join(', '),
      target && (target === 'other' ? 'modifies something else' : `modifies ${target}`),
      v('semantic') && (v('semantic') === 'other' ? 'other meaning' : v('semantic')),
      code[3] === 'm' && 'itself modified',
      code[5] === 'r' && 'doubled',
      flags.includes('c') && 'coordinated',
    ].filter(Boolean);
  }
  if (type === 'v') {
    const kind = { t: 'transitive', i: 'intransitive', r: 'reflexive' }[code[0]];
    return [join(kind, 'verb'), hidden && 'left out in the text'].filter(Boolean);
  }
  if (type === 's') return [hidden ? 'unexpressed subject' : 'subject', agreement].filter(Boolean);
  if (type === 'p') return ['preposition'];
  if (type === 't') return ['article', agreement].filter(Boolean);
  return ['possessive', agreement].filter(Boolean);
}
