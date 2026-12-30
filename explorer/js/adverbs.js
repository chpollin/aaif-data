// Profile of one adverb: with which verbs it occurs, since when, and in which meaning.
import { CORPUS_ORDER, EPOCHS, CORPUS_NAMES, LANGUAGES, db, fold, isDoubtful, meaningOf, neverRecorded, onTexts, source, valueLabel, yearLabel, UNDATED } from './data.js';
import { DOUBTFUL, RING, announce, dot, examplesLabel, fmt, h, hideTip, href, inDoubt, phrase, rove, segmented, tip } from './ui.js';

const ROWS = 14;
const DIMENSIONS = { verb: 'Verb', target: 'What it modifies', semantic: 'Type of meaning', form: 'Written form' };
let entries;

/** One entry per language and lemma, because equal spellings in two languages are different words. */
function allEntries() {
  if (entries) return entries;
  const map = new Map();
  for (let i = 0; i < db.n; i++) {
    const lemma = db.lemmas[db.lemmaOf[i]];
    if (!lemma) continue;
    const language = LANGUAGES[db.corpus[db.corpusOf[i]]];
    const key = `${language}|${lemma}`;
    if (!map.has(key)) map.set(key, { language, lemma, folded: fold(lemma), hits: [] });
    map.get(key).hits.push(i);
  }
  entries = [...map.values()].sort((a, b) => b.hits.length - a.hits.length);
  return entries;
}

const languages = ['French', 'Spanish', 'Italian', 'Portuguese', 'Romanian', 'Latin'];
// These three languages are represented by one variety each.
const VARIETIES = { Italian: 'Southern Italian', Portuguese: 'Brazilian Portuguese', Romanian: 'Old Romanian' };
const languageName = (language) => VARIETIES[language] ?? language;
const corporaOf = (language) => CORPUS_ORDER.filter((k) => LANGUAGES[k] === language);

export function show(root, query, go) {
  hideTip();
  const list = allEntries();
  // A link that names only the adverb leads to the language in which it is most frequent.
  const asked = query.lemma && fold(query.lemma);
  const language = languages.find((l) => l.toLowerCase() === query.language?.toLowerCase()) ?? list.find((e) => e.folded === asked)?.language ?? 'French';
  const inLanguage = list.filter((e) => e.language === language);
  const found = inLanguage.find((e) => e.lemma === query.lemma) ?? inLanguage.find((e) => e.folded === asked);
  const entry = found ?? inLanguage[0];

  // The language list and the grouping are built anew and keep the focus of their predecessors.
  const at = document.activeElement;
  const held = !root.contains(at) ? null : at.matches('.lemma-side select') ? '.lemma-side select'
    : at.closest('.segmented') ? `.segmented [data-value="${at.dataset.value}"]` : null;

  let side = root.querySelector('.lemma-side');
  if (!side || side.dataset.language !== language) {
    const items = inLanguage.map((e) => h('li', {}, h('a', { href: href('adverbs', { language, lemma: e.lemma }) },
      h('span', { class: 'name' }, e.lemma), h('span', { class: 'count' }, fmt(e.hits.length)))));
    const nothing = h('p', { class: 'notice', hidden: true }, `No ${languageName(language)} adverb contains this.`);
    const search = h('input', { type: 'search', id: 'lemma-search', placeholder: 'Find an adverb', 'aria-label': 'Find an adverb', autocomplete: 'off', spellcheck: 'false', oninput: () => {
      const needle = fold(search.value.trim());
      let visible = 0;
      inLanguage.forEach((e, i) => { items[i].hidden = !e.folded.includes(needle); visible += !items[i].hidden; });
      nothing.hidden = visible > 0;
    } });
    side = h('aside', { class: 'side lemma-side', 'data-language': language, 'aria-label': 'Adverbs' },
      h('label', { class: 'order' }, 'Language', h('select', { onchange: (e) => go('adverbs', { language: e.target.value }) },
        languages.map((l) => h('option', { value: l, selected: l === language }, languageName(l))))),
      search, h('ol', { role: 'list', class: 'lemmas' }, items), nothing);
    rove(side.querySelector('.lemmas'), items.map((li) => li.firstChild), null);
    root.replaceChildren(h('div', { class: 'with-side' }, side, h('div', { class: 'work' })));
  }
  const links = [...side.querySelectorAll('.lemmas a')];
  links.forEach((a, i) => {
    const here = inLanguage[i] === entry;
    if (here) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    a.tabIndex = here ? 0 : -1;
  });
  const current = links[inLanguage.indexOf(entry)];
  const box = side.querySelector('.lemmas');
  if (current.offsetTop < box.scrollTop || current.offsetTop > box.scrollTop + box.clientHeight - 40) box.scrollTop = current.offsetTop - 120;
  const elsewhere = found || !asked ? [] : list.filter((e) => e.folded === asked).map((e) => h('a', { href: href('adverbs', { language: e.language, lemma: e.lemma }) }, languageName(e.language)));
  root.querySelector('.work').replaceChildren(
    ...(found || !asked ? [] : [h('p', { class: 'notice', role: 'status' }, `${languageName(language)} has no adverb “${query.lemma}”. `, ...(elsewhere.length ? ['It occurs in ', ...elsewhere.flatMap((a, i) => (i ? [', ', a] : [a])), '.'] : [`The most frequent one, ${entry.lemma}, is shown instead.`]))]),
    ...(elsewhere.length ? [] : profile(entry, query, go)));
  if (held) root.querySelector(held)?.focus({ preventScroll: true });
  const grouping = root.querySelector('.segmented [aria-pressed="true"]')?.textContent;
  announce(root.querySelector('.work > .notice')?.textContent ?? `${languageName(language)} ${entry.lemma}, ${examplesLabel(entry.hits.length)}, grouped by ${grouping}`);
}

function profile(entry, query, go) {
  const { hits, lemma, language } = entry;
  const withVerb = hits.filter((i) => db.units[db.unitOf[i]][2].length).length;
  const dimension = query.by in DIMENSIONS ? query.by : withVerb >= hits.length / 2 ? 'verb' : 'target';
  const base = { corpus: corporaOf(language), adverb: lemma };

  const groups = new Map();
  for (const i of hits) {
    const unit = db.units[db.unitOf[i]];
    // An example with two verbs counts for both, as it does in the search.
    const values = dimension === 'verb' ? (unit[2].length ? new Set(unit[2].map((v) => db.verbs[v])) : [''])
      : [dimension === 'form' ? db.forms[db.formOf[i]] : db.valueOf[dimension][db.codeOf[i]]];
    for (const value of values) {
      if (!groups.has(value)) groups.set(value, { value, hits: [], cells: new Int32Array(EPOCHS.length), doubt: new Int32Array(EPOCHS.length), meanings: new Map() });
      const g = groups.get(value);
      g.hits.push(i);
      g.cells[db.epochOf[i]]++;
      if (isDoubtful(db.unitOf[i])) g.doubt[db.epochOf[i]]++;
      const meaning = meaningOf(i);
      if (meaning?.lang === 'fr') g.meanings.set(meaning.text, (g.meanings.get(meaning.text) || 0) + 1);
    }
  }
  const rows = [...groups.values()].sort((a, b) => b.hits.length - a.hits.length);
  const used = EPOCHS.map((_, c) => rows.some((r) => r.cells[c]));
  const from = used.indexOf(true);
  const to = used.lastIndexOf(true, UNDATED - 1);
  const columns = EPOCHS.map((_, c) => c).filter((c) => (c >= from && c <= to) || (c === UNDATED && used[c]));
  const max = Math.max(...rows.flatMap((r) => [...r.cells]));
  const label = (value) => (dimension === 'verb' ? value || 'without a verb' : dimension === 'form' ? value : valueLabel(dimension, value));
  const target = (value, epoch) => {
    const q = { ...base, epoch: epoch ? [epoch] : [] };
    if (dimension === 'verb') q.verb = value; else if (dimension === 'form') q.form = value; else q[dimension] = [value];
    return href('examples', q);
  };
  const linkable = (value) => !(dimension === 'verb' && !value) && value !== '_odd';

  const colour = { verb: 'w-verb', form: 'w-adverb' }[dimension] ?? '';
  // The Latin periods have longer names than the centuries.
  const widths = columns.map((c) => (c < 3 ? '4.25rem' : 'minmax(1.75rem, 2.375rem)')).join(' ');
  const grid = h('div', { class: 'timeline', style: { '--columns': widths } });
  const body = (limit) => {
    grid.replaceChildren(h('span', { class: 'corner' }, 'Examples per century'), ...columns.map((c) => h('span', { class: 'col' }, EPOCHS[c].label)), h('span', { class: 'col num' }, 'Total'),
      h('span', { class: 'col gloss-col' }, dimension === 'verb' && rows.some((r) => r.meanings.size) ? 'Meaning with this verb, from the French dictionary' : 'For example'));
    for (const r of rows.slice(0, limit)) {
      const name = label(r.value);
      const [meaning, uses] = (dimension === 'verb' && [...r.meanings].sort((a, b) => b[1] - a[1])[0]) || [];
      grid.append(linkable(r.value) ? h('a', { class: `row-label ${colour}`, href: target(r.value) }, name) : h('span', { class: 'row-label' }, name));
      for (const c of columns) {
        const n = r.cells[c];
        if (!n) { grid.append(h('span', { class: 'cell' })); continue; }
        const text = `${name}, ${EPOCHS[c].name}: ${examplesLabel(n)}${inDoubt(r.doubt[c])}`;
        const ring = isRing(r, c) ? 'doubt' : '';
        grid.append(linkable(r.value) ? tip(h('a', { class: 'cell', href: target(r.value, EPOCHS[c].key), 'aria-label': text }, dot(n, max, 28, ring)))
          : h('span', { class: 'cell' }, dot(n, max, 28, ring)));
      }
      grid.append(h('span', { class: 'num' }, fmt(r.hits.length)),
        meaning ? h('span', { class: 'gloss-cell full', lang: 'fr' }, `${meaning} `,
          // One combination can have several meanings, so the row says how far the one shown reaches.
          uses < r.hits.length && h('small', { lang: 'en' }, r.meanings.size > 1 ? `${uses} of ${r.hits.length} examples, ${r.meanings.size - 1} other meaning${r.meanings.size > 2 ? 's' : ''}` : `${uses} of ${r.hits.length} examples`)) : h('span', { class: 'gloss-cell' }, phrase(pickExample(r.hits))));
    }
    if (rows.length > limit) grid.append(h('button', { type: 'button', class: 'button more', onclick: () => { body(Infinity); grid.querySelectorAll('.row-label')[limit]?.focus(); } }, `Show all ${fmt(rows.length)} rows`));
  };
  body(ROWS);
  if (!db.textsReady) {
    const stop = onTexts(() => { if (!grid.isConnected || db.textsReady) stop(); if (grid.isConnected && db.textsSettled) body(ROWS); });
  }

  const dated = hits.filter((i) => source(db.unitOf[i]).year > 0).sort((a, b) => source(db.unitOf[a]).year - source(db.unitOf[b]).year);
  const span = dated.length ? `, ${yearLabel(db.unitOf[dated[0]])} to ${yearLabel(db.unitOf[dated.at(-1)])}` : '';
  const rings = rows.some((r) => columns.some((c) => isRing(r, c)));
  const doubtful = hits.some((i) => isDoubtful(db.unitOf[i]));
  const silent = dimension in db.category ? [...new Set(hits.map((i) => db.corpusOf[i]))].filter((c) => neverRecorded(c, dimension)) : [];
  return [
    h('div', { class: 'result-head' },
      h('h1', { class: 'lemma' }, lemma, h('span', {}, ` ${languageName(language)} adverb${span}`)),
      h('a', { class: 'button primary', href: href('examples', base) }, `Read ${examplesLabel(hits.length)}`)),
    h('div', { class: 'choice' }, h('span', {}, 'Group by'), segmented('Group by', DIMENSIONS, dimension, (by) => go('adverbs', { ...query, language, lemma, by }))),
    grid,
    h('p', { class: 'note' }, 'Larger dots mean more examples. They show what was collected, not how common a usage was.',
      rings && ` ${RING}`, doubtful && ` ${rings ? 'That means' : 'A doubtful year is'} ${DOUBTFUL}.`),
    silent.length > 0 && h('p', { class: 'note always' }, `“${DIMENSIONS[dimension]}” was never recorded in ${silent.map((c) => CORPUS_NAMES[db.corpus[c]]).join(', ')}. These examples stand in the row “Not recorded”.`),
  ].filter(Boolean);
}

/** At least half of the years of a dot are in doubt. */
const isRing = (row, c) => row.doubt[c] > 0 && row.doubt[c] * 2 >= row.cells[c];

/** A short syntagm reads best in one line. */
function pickExample(hits) {
  const length = (i) => { const t = db.texts[db.unitOf[i]]; return t ? t[1].reduce((n, s) => n + (typeof s === 'string' ? s : s[1]).length, 0) : 999; };
  let best = hits[0];
  let score = Infinity;
  for (const i of hits.slice(0, 200)) {
    const s = Math.abs(length(i) - 32);
    if (s < score) { score = s; best = i; }
  }
  return best;
}
