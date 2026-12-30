// Loads the files written by 05_explorer.py and answers every filter and count in the browser.

/**
 * Reader-facing names, one per corpus and short enough for the margin of an example line.
 * The full titles and abbreviations of the database stand in the corpora view and the export.
 */
export const CORPUS_NAMES = {
  ltpaaif: 'Latin',
  fradhaa: 'French dictionary',
  fraweb: 'French web',
  itaaaif: 'Southern Italian',
  spapsh3: 'Spanish Sintaxis',
  spacdh: 'Spanish CDH',
  spapcordiam: 'Spanish CORDIAM',
  ptapmdeg: 'Brazilian Portuguese',
  roadpaaif: 'Old Romanian',
};
export const CORPUS_ORDER = Object.keys(CORPUS_NAMES);
/** How each corpus was collected, condensed from its description. Without it a gap looks like a finding. */
export const COLLECTED = {
  ltpaaif: 'Prepositional phrases only, from classical texts read one by one',
  fradhaa: 'Found in Frantext and other text collections by searching for known pairs of verb and adverb',
  fraweb: 'Found on the web by searching for the pairs of the French dictionary',
  itaaaif: 'Individual reading of texts from Naples, Salento, Sicily and Calabria',
  spapsh3: '18 texts from five centuries, each read up to 64,000 words',
  spacdh: 'Found by searching for frequent adjectives after a verb, other patterns were not searched',
  spapcordiam: 'Found by searching for the adverbs of the two other Spanish corpora',
  ptapmdeg: 'Interviews and written texts of the 1990s from five cities, read in full',
  roadpaaif: 'Ten texts, up to 30 pages of each read',
};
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

const foldedLetter = (c) => (c === '’' ? "'" : c < '\u0080' ? c.toLowerCase() : c.normalize('NFD')[0].toLowerCase()[0]);
// Some web texts write an accent as a character of its own behind the letter.
const isAccent = (c) => c > '\u02ff' && /\p{M}/u.test(c);

/** Folds case, diacritics and apostrophes. */
export const fold = (text) => [...text.normalize('NFC')].filter((c) => !isAccent(c)).map(foldedLetter).join('');

/**
 * Text as the search compares it: folded, punctuation and spacing reduced to single spaces, one space
 * after an apostrophe, so that "l'eau" holds the word "eau". With `map` it returns the place of
 * every character in the original as well.
 */
export function searchable(text, map) {
  let out = ' ';
  map?.push(0);
  for (let i = 0; i < text.length; i++) {
    if (isAccent(text[i])) continue;
    const c = foldedLetter(text[i]);
    const letter = /[\p{L}\p{N}]/u.test(c) || c === "'";
    if (letter) { out += c; map?.push(i); }
    if ((!letter || c === "'") && out.at(-1) !== ' ') { out += ' '; map?.push(i); }
  }
  if (out.at(-1) !== ' ') { out += ' '; map?.push(text.length); }
  return out;
}

/** What to look for: "coeur" also in the spelling with the ligature, whole words between spaces. */
export function needles(text, whole) {
  const plain = searchable(text.normalize('NFC')).trim();
  if (!plain) return [];
  const forms = new Set([plain, plain.replaceAll('oe', 'œ').replaceAll('ae', 'æ'), plain.replaceAll('œ', 'oe').replaceAll('æ', 'ae')]);
  return [...forms].map((n) => (whole ? ` ${n} ` : n));
}

export const db = { ready: false, textsReady: false, textsMissing: [] };
// The bibliographies name regions in the language of the source.
const REGION_NAMES = {
  España: 'Spain', México: 'Mexico', Perú: 'Peru', Panamá: 'Panama', 'República Dominicana': 'Dominican Republic',
  USA: 'United States', Napoli: 'Naples, Italy', Salento: 'Salento, Italy', Sicilia: 'Sicily, Italy', Calabria: 'Calabria, Italy',
  Natal: 'Natal, Brazil', 'Rio de Janeiro': 'Rio de Janeiro, Brazil', 'Juiz de Fora': 'Juiz de Fora, Brazil', Nitéroi: 'Niterói, Brazil', 'Rio Grande': 'Rio Grande, Brazil',
};
/** All Spanish examples from outside Spain. They come from three corpora and over twenty countries. */
export const AMERICA = '_america';
export const regionName = (region) => (region === AMERICA ? 'Spanish America, all' : REGION_NAMES[region] ?? region);

// Relative to this module, so the interface also works inside a page at another address.
const DATA = new URL('../data/', import.meta.url);
const ATTEMPTS = 3;
const listeners = new Set();
export const onTexts = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/**
 * Reads a packed file. GAMS sends files as they are, so the data are packed by 05_explorer.py. A server
 * that announces the packing lets the browser unpack it, therefore the first bytes decide.
 */
async function read(name) {
  // The browser asks whether a file has changed instead of using an old copy unseen.
  const response = await fetch(new URL(`${name}.gz`, DATA), { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${name} answered ${response.status}`);
  const bytes = await response.arrayBuffer();
  const [first, second] = new Uint8Array(bytes, 0, 2);
  if (first !== 0x1f || second !== 0x8b) return JSON.parse(new TextDecoder().decode(bytes));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}

/** A file that does not arrive is asked for again, because a busy server drops single requests. */
async function json(name) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await read(name);
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
      await new Promise((done) => { setTimeout(done, attempt * 400); });
    }
  }
}

let meta;
/** Names of the corpora and categories. The text page of a corpus on GAMS needs nothing else. */
export async function loadCategories() {
  meta ??= json('corpora.json');
  // A failed attempt is forgotten, so that the next word a reader selects tries again.
  meta.catch(() => { meta = undefined; });
  const { corpora, categories } = await meta;
  Object.assign(db, { meta: corpora, categories, category: Object.fromEntries(categories.map((c) => [c.key, c])) });
}

export async function load() {
  const [index, first] = await Promise.all([json('index.json'), json('text-start.json'), loadCategories()]);
  const n = index.adverbs.length;
  Object.assign(db, index, {
    n,
    unitOf: new Int32Array(n), position: new Int16Array(n), lemmaOf: new Int32Array(n),
    formOf: new Int32Array(n), codeOf: new Int32Array(n), pairOf: new Int32Array(n), corpusOf: new Uint8Array(n), epochOf: new Uint8Array(n),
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
  // A written form belongs to its lemma, the same spelling can occur under several.
  const pairs = new Map();
  db.pairs = [];
  for (let i = 0; i < n; i++) {
    const key = `${db.lemmaOf[i]}|${db.formOf[i]}`;
    if (!pairs.has(key)) { pairs.set(key, db.pairs.length); db.pairs.push([db.lemmaOf[i], db.formOf[i]]); }
    db.pairOf[i] = pairs.get(key);
  }
  // The notes of 05_explorer.py on dates that are uncertain, contradicted or those of a modern edition.
  db.doubtful = index.sources.map(([, , date]) => /\((uncertain|edition dated \d+|probably the year of a modern edition)\)$/.test(date));
  // What a corpus uses at all decides whether an empty result says something about it.
  db.used = index.corpus.map(() => Object.fromEntries(['kind', ...CATEGORY_KEYS].map((key) => [key, new Set()])));
  for (let i = 0; i < n; i++) {
    const used = db.used[db.corpusOf[i]];
    for (const key of CATEGORY_KEYS) used[key].add(db.valueOf[key][db.codeOf[i]]);
    used.kind.add(kindOf(i));
  }
  db.american = index.units.map(([corpus, source]) => LANGUAGES[index.corpus[corpus]] === 'Spanish' && !['España', ''].includes(index.sources[source][4]));
  db.ids = Object.fromEntries(['lemmas', 'verbs', 'preps'].map((t) => [t, new Map(db[t].map((v, i) => [v, i]))]));
  // The first lines of the start view can be read before the texts of all corpora have arrived.
  for (const [unit, text] of first) db.texts[unit] = text;
  db.ready = true;
  loadTexts();
}

/** Loads the example texts of all corpora, or again those that did not arrive. */
export async function loadTexts(keys = db.corpus) {
  db.textsMissing = [];
  db.textsSettled = false;
  await Promise.all(keys.map(async (key) => {
    try {
      const texts = await json(`text-${key}.json`);
      const from = db.offsets[db.corpus.indexOf(key)];
      texts.forEach((t, i) => { db.texts[from + i] = t; db.folded[from + i] = undefined; });
    } catch {
      db.textsMissing.push(key);
    }
    listeners.forEach((fn) => fn());
  }));
  db.textsReady = !db.textsMissing.length;
  db.textsSettled = true;
  listeners.forEach((fn) => fn());
  prepareSearch();
}

/** Prepares the texts for the search in idle moments, so the first search answers at once. */
function prepareSearch(from = 0) {
  const idle = globalThis.requestIdleCallback ?? ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 30));
  idle((deadline) => {
    let unit = from;
    while (unit < db.texts.length && deadline.timeRemaining() > 2) foldedText(unit++);
    if (unit < db.texts.length) prepareSearch(unit);
  });
}

export function plainText(unit) {
  const text = db.texts[unit];
  if (!text) return '';
  return text[0] + text[1].map((s) => (typeof s === 'string' ? s : s[1])).join('') + text[2];
}

function foldedText(unit) {
  return (db.folded[unit] ??= db.texts[unit] ? searchable(plainText(unit)) : undefined) ?? '';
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
export const LIST_KEYS = ['corpus', 'epoch', 'region', 'kind', ...CATEGORY_KEYS];
export const WORD_KEYS = ['adverb', 'verb', 'prep', 'text', 'source', 'form', 'example'];
const regionOf = (i) => db.sources[db.units[db.unitOf[i]][1]][4];
/** The kind of text, which only the Brazilian and the Latin bibliography note. */
export const KINDS = { spoken: 'Spoken', written: 'Written', report: 'Report of an interviewer', Prose: 'Prose', Poetry: 'Poetry', Drama: 'Drama' };
const kindOf = (i) => db.sources[db.units[db.unitOf[i]][1]][5] || '_none';
export const isDoubtful = (unit) => db.doubtful[db.units[unit][1]];

/** Whether no example of a corpus has a value of this category. */
export const neverRecorded = (corpus, key) => db.used[corpus][key].size === 1 && db.used[corpus][key].has('_none');

/**
 * Whether the annotators of a corpus recorded a value: true, false, or undefined when neither the examples
 * nor the header of the corpus say so. The whole corpus decides, never a selection.
 */
export function isRecorded(corpus, key, value) {
  if (db.used[corpus][key].has(value) || value === '_none' || value === '_odd') return true;
  if (neverRecorded(corpus, key)) return false;
  const declared = db.meta[corpus].declared?.[key];
  return Array.isArray(declared) ? declared.includes(value) : undefined;
}

/** The conditions of a query that a corpus never recorded, so that its silence says nothing. */
export function unrecorded(query, corpus) {
  const never = ['kind', ...CATEGORY_KEYS].filter((key) => query[key]?.length && query[key].every((v) => isRecorded(corpus, key, v) === false));
  if (query.prep && !never.includes('pp') && isRecorded(corpus, 'pp', 'p') === false) never.push('prep');
  return never;
}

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
    counts.reach = counts.cells;
    return { hits: i >= 0 ? [i] : [], counts };
  }
  const tests = [];
  const add = (group, test) => tests.push([group, test]);
  // Corpus and period stand last, so an example that fails only these two is still seen to the end.
  const isPlace = (group) => group === 'corpus' || group === 'epoch';
  const has = (key) => query[key]?.length;
  if (has('corpus')) { const s = new Set(query.corpus.map((k) => db.corpus.indexOf(k))); add('corpus', (i) => s.has(db.corpusOf[i])); }
  if (has('epoch')) { const s = new Set(query.epoch.map((k) => EPOCHS.findIndex((e) => e.key === k))); add('epoch', (i) => s.has(db.epochOf[i])); }
  if (has('region')) {
    const s = new Set(query.region);
    add('region', (i) => s.has(regionOf(i)) || (s.has(AMERICA) && db.american[db.unitOf[i]]));
  }
  if (has('kind')) { const s = new Set(query.kind); add('kind', (i) => s.has(kindOf(i))); }
  if (query.source) {
    const search = needles(query.source);
    const pass = db.sources.map(([author, title]) => { const text = searchable(`${author} ${title}`); return search.some((n) => text.includes(n)); });
    add('source', (i) => pass[db.units[db.unitOf[i]][1]]);
  }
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
  if (query.text) {
    const search = needles(query.text, query.whole);
    // A corpus whose file did not arrive counts as not searched, although its first lines are here.
    const unread = new Set(db.textsMissing.map((k) => db.corpus.indexOf(k)));
    add('text', (i) => { if (unread.has(db.corpusOf[i])) return false; const text = foldedText(db.unitOf[i]); return search.some((n) => text.includes(n)); });
  }
  tests.sort(([a], [b]) => isPlace(a) - isPlace(b));

  const hits = [];
  const counts = {
    region: {}, kind: {}, pair: new Int32Array(db.pairs.length), adverb: new Int32Array(db.lemmas.length), verb: new Int32Array(db.verbs.length), prep: new Int32Array(db.preps.length),
    cells: db.corpus.map(() => new Int32Array(EPOCHS.length)),
    // What the filters other than corpus and period find in every corpus and period.
    reach: db.corpus.map(() => new Int32Array(EPOCHS.length)),
    // Those of them whose year is in doubt.
    doubt: db.corpus.map(() => new Int32Array(EPOCHS.length)),
  };
  const codeCounts = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, new Int32Array(db.codes.length)]));
  for (let i = 0; i < db.n; i++) {
    let failed = null;
    let fails = 0;
    let reached = true;
    for (const [group, test] of tests) {
      if (test(i)) continue;
      reached &&= isPlace(group);
      failed = group;
      if (++fails > 1 && !reached) break;
    }
    if (reached) {
      counts.reach[db.corpusOf[i]][db.epochOf[i]]++;
      if (isDoubtful(db.unitOf[i])) counts.doubt[db.corpusOf[i]][db.epochOf[i]]++;
    }
    if (fails > 1) continue;
    const unit = db.units[db.unitOf[i]];
    if (!fails) {
      hits.push(i);
      counts.cells[db.corpusOf[i]][db.epochOf[i]]++;
      for (const key of CATEGORY_KEYS) codeCounts[key][db.codeOf[i]]++;
    } else if (codeCounts[failed]) codeCounts[failed][db.codeOf[i]]++;
    if (!fails || failed === 'adverb') { counts.adverb[db.lemmaOf[i]]++; counts.pair[db.pairOf[i]]++; }
    if (!fails || failed === 'region') {
      const region = regionOf(i);
      if (region) counts.region[region] = (counts.region[region] ?? 0) + 1;
      if (db.american[db.unitOf[i]]) counts.region[AMERICA] = (counts.region[AMERICA] ?? 0) + 1;
    }
    if ((!fails || failed === 'kind') && kindOf(i) !== '_none') counts.kind[kindOf(i)] = (counts.kind[kindOf(i)] ?? 0) + 1;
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

/** Words of a table that a reader may mean, in any spelling of case and accents. */
const spelled = (table, word) => db[table].filter((w) => w && fold(w) === word);

/** Adverbs that are or have a written form like this word, each with that form where it differs. */
function adverbsLike(word) {
  const found = new Map(spelled('lemmas', word).map((lemma) => [lemma, '']));
  for (const [lemma, form] of db.pairs) {
    const name = db.lemmas[lemma];
    if (name && !found.has(name) && fold(db.forms[form]) === word) found.set(name, db.forms[form]);
  }
  return [...found];
}

/**
 * Reads what was typed into one field as words of several fields: "de veras" is a preposition with an
 * adverb, "filer doux" a verb with an adverb, and "doux" alone may stand in the wrong field.
 * Returns the conditions that find something, with the number of their examples.
 */
export function interpret(text, query = {}) {
  const words = fold(text).trim().split(/\s+/).filter(Boolean);
  const rest = { ...query, example: '' };
  const readings = [];
  const add = (patch) => {
    const n = run({ ...rest, ...patch }).hits.length;
    if (n) readings.push({ patch, n });
  };
  const adverb = (word, other, formFirst) => {
    for (const [lemma, form] of adverbsLike(word)) {
      const both = [{ ...other, adverb: lemma, form: '' }, ...(form ? [{ ...other, adverb: lemma, form }] : [])];
      (formFirst ? both.reverse() : both).forEach(add);
    }
  };
  if (words.length === 1) {
    spelled('verbs', words[0]).forEach((verb) => add({ verb }));
    spelled('preps', words[0]).forEach((prep) => add({ prep }));
    adverb(words[0], {}, true);
  }
  for (let at = 1; at < words.length; at++) {
    const [left, right] = [words.slice(0, at).join(' '), words.slice(at).join(' ')];
    // Old spellings such as "de beras" belong to the same phrase, so the lemma comes first here.
    for (const prep of spelled('preps', left)) adverb(right, { prep }, false);
    for (const verb of spelled('verbs', left)) adverb(right, { verb }, true);
  }
  return readings;
}

export const everything = () => (db.everything ??= run({}));

/**
 * Brings an address into the form the interface writes: known values only, words in the spelling of
 * the database. Returns the query and what was left out, so that no filter works unseen.
 */
export function checked(query) {
  const clean = { ...query };
  const unknown = [];
  const known = { corpus: db.corpus, epoch: EPOCHS.map((e) => e.key), region: Object.keys(everything().counts.region), kind: Object.keys(KINDS) };
  for (const key of CATEGORY_KEYS) known[key] = Object.keys(everything().counts[key]);
  for (const key of LIST_KEYS) {
    if (!query[key]) continue;
    clean[key] = query[key].filter((v) => known[key].includes(v));
    unknown.push(...query[key].filter((v) => !known[key].includes(v)));
  }
  for (const [key, table] of [['adverb', 'lemmas'], ['verb', 'verbs'], ['prep', 'preps']]) {
    if (!query[key] || db.ids[table].has(query[key])) continue;
    const word = db[table].find((w) => fold(w) === fold(query[key]));
    if (word) clean[key] = word;
  }
  return { query: clean, unknown };
}

export function valueLabel(category, value) {
  if (category === 'region') return regionName(value);
  if (category === 'kind') return KINDS[value] ?? 'Not recorded';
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

/** The year as a reader needs it, or the Latin period. A question mark follows a year in doubt. */
export function yearLabel(unit) {
  const { year } = source(unit);
  return year === null ? 'n.d.' : year < 0 ? PERIODS[year + PERIODS.length] : `${year}${isDoubtful(unit) ? '?' : ''}`;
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
  mixed: 'Corpora in turn',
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

const VERB_TYPES = { t: 'transitive', i: 'intransitive', r: 'reflexive' };
const agreementOf = (code) => join(GENDER[code[0]], NUMBER[code[1]]);

/** The code of a verb or a subject in words, for the export. */
export const featuresOf = ([type, , , code]) => (type === 'v' ? VERB_TYPES[code[0]] ?? 'type not explained' : agreementOf(code) || 'not specified');

/** Spells the code of an annotated word out as lines of a gloss. */
export function gloss([type, , , code, flags]) {
  const hidden = flags.includes('h');
  const agreement = agreementOf(code);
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
    const kind = VERB_TYPES[code[0]];
    return [join(kind, 'verb'), hidden && 'left out in the text'].filter(Boolean);
  }
  if (type === 's') return [hidden ? 'unexpressed subject' : 'subject', agreement].filter(Boolean);
  if (type === 'p') return ['preposition'];
  if (type === 't') return ['article', agreement].filter(Boolean);
  return ['possessive', agreement].filter(Boolean);
}

// Condensed from the annotation model (Gerhalter 2021), sections 2.1 to 2.3.
export const MEANINGS = {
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
/** What a reader has to know before relying on a number, shown beside the filter itself. */
export const CAUTIONS = {
  'inflection.u': 'Also masculine singular',
  'target.s': 'Use varies by corpus',
};
