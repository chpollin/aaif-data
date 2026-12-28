// Start view: describe a construction, see where it was collected, read the lines.
import {
  CATEGORY_KEYS, CORPUS_NAMES, CORPUS_ORDER, EPOCHS, LANGUAGES, ORDERS, SHORT_NAMES, db, everything, fold, onTexts, order, run,
  source, valueLabel, verbsOf, yearLabel, plainText, exampleId,
} from './data.js';
import {
  citation, copyButton, dot, download, examplesLabel, filtersOf, fmt, glossed, h, hideTip, href, marked, reference, tip,
} from './ui.js';

const PAGE = 60;
const LINE_CHARS = 150;
const FACETS = [
  { key: 'target', label: 'The adverb modifies' },
  { key: 'semantic', label: 'Type of meaning' },
  { key: 'structure', label: 'Form' },
  { key: 'inflection', label: 'Ending' },
];
// Yes/no categories share one group and list only their marked value.
const FLAGS = [['pp', 'p', 'In a prepositional phrase'], ['modified', 'm', 'Itself modified'], ['coordinated', 'c', 'Coordinated'], ['reduplicated', 'r', 'Doubled']];
const SLOTS = [
  { key: 'verb', label: 'Verb', table: 'verbs', hint: 'any, e.g. parler' },
  { key: 'prep', label: 'Preposition', table: 'preps', hint: 'any, e.g. de' },
  { key: 'adverb', label: 'Adverb', table: 'lemmas', hint: 'any, e.g. claro' },
];

let view;

export function show(root, query, go, kept) {
  if (view?.root !== root || !root.contains(view.shell)) view = build(root, go);
  view.update(query, kept);
}

/** What has to be restored when the reader comes back to this list. */
export const place = () => (view ? { shown: view.shown, open: view.open?.example } : {});

function build(root, go) {
  const v = { root, query: {}, shown: PAGE, open: null };
  // Any change of the selection also leaves the view of a single linked example.
  const change = (patch, how) => go('examples', { ...v.query, example: '', ...patch }, how);
  const toggle = (key, value) => {
    const list = v.query[key] ?? [];
    change({ [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] });
  };

  const facets = FACETS.map(({ key, label }) => facetGroup(key, label,
    [...Object.keys(db.category[key].values), '_none', '_odd'].filter((value) => everything().counts[key][value]).map((value) => [key, value, valueLabel(key, value)]), toggle));
  facets.push(facetGroup('flags', 'Construction', FLAGS, toggle));

  const slots = SLOTS.map((slot) => combobox(slot, () => v.result.counts[slot.key], (value) => change({ [slot.key]: value, ...(slot.key === 'adverb' && { form: '' }) })));
  const textInput = h('input', {
    id: 'slot-text', type: 'search', autocomplete: 'off', spellcheck: 'false', placeholder: 'any, e.g. voix',
    oninput: debounce(() => change({ text: textInput.value.trim() }, { replace: Boolean(v.query.text) }), 250),
  });
  const matrix = matrixFigure(toggle, change);
  const count = h('h2', { 'aria-live': 'polite' });
  const selection = h('button', { type: 'button', class: 'selection', onclick: () => scrollTo({ top: 0, behavior: 'smooth' }) });
  const clear = h('button', { type: 'button', class: 'button', onclick: () => go('examples', {}) }, 'Clear all filters');
  const sort = h('select', { id: 'order', onchange: () => change({ order: sort.value }) },
    Object.entries(ORDERS).map(([key, label]) => h('option', { value: key }, label)));
  const save = h('button', { type: 'button', class: 'button', onclick: () => exportCsv(v.ordered) }, 'Export as CSV');
  const lines = h('ol', { class: 'lines', role: 'list', onkeydown: moveBetweenLines });
  const more = h('button', { type: 'button', class: 'button more', onclick: () => { v.shown += PAGE; renderLines(); } });
  const empty = h('p', { class: 'notice' });
  const filterToggle = h('button', { type: 'button', class: 'button filter-toggle', 'aria-expanded': 'false', onclick: () => {
    v.shell.classList.toggle('filters-open');
    labelToggle();
    scrollTo(0, 0);
  } });
  const labelToggle = () => {
    const open = v.shell.classList.contains('filters-open');
    const active = filtersOf(v.query).length;
    filterToggle.setAttribute('aria-expanded', String(open));
    filterToggle.textContent = open ? 'Show the examples' : active ? `Filters (${active})` : 'Filters';
  };

  const hint = h('span', { class: 'hint' }, 'Select a line for its context, annotation and source.');
  const resultHead = h('div', { class: 'result-head' }, count, hint, selection, clear, filterToggle,
    h('label', { class: 'order', for: 'order' }, 'Order', sort), save);
  // Once the fields have scrolled away, the head of the list says in words what is selected.
  new IntersectionObserver(([e]) => resultHead.classList.toggle('stuck', !e.isIntersecting && e.boundingClientRect.top < 0)).observe(matrix.node);

  v.shell = h('div', { class: 'with-side' },
    h('aside', { class: 'side', 'aria-label': 'Filters' }, facets.map((f) => f.node)),
    h('div', { class: 'work' },
      h('h1', {}, 'Adjectives used as adverbs in Romance languages and Latin'),
      h('div', { class: 'pattern', role: 'search' },
        slots.map((s) => s.node),
        h('div', { class: 'slot slot-text' }, h('label', { for: 'slot-text' }, 'Words in the text'), textInput)),
      matrix.node,
      resultHead,
      empty, lines, more));
  root.replaceChildren(v.shell);

  function renderLines() {
    const rows = v.ordered.slice(0, v.shown);
    lines.replaceChildren(...rows.map((i) => lineItem(i, v)));
    lines.querySelector('.line')?.setAttribute('tabindex', '0');
    const rest = v.ordered.length - rows.length;
    more.hidden = rest <= 0;
    more.textContent = `Show ${fmt(Math.min(PAGE, rest))} more`;
  }

  v.update = (query, kept) => {
    hideTip();
    const changed = v.result && !kept && JSON.stringify(query) !== JSON.stringify(v.query);
    v.query = query;
    v.result = run(query);
    v.ordered = order(v.result.hits, query.order in ORDERS ? query.order : 'mixed');
    v.shown = kept?.shown ?? PAGE;
    v.open = null;
    facets.forEach((f) => f.update(query, v.result.counts));
    slots.forEach((s) => s.update(query));
    if (document.activeElement !== textInput) textInput.value = query.text ?? '';
    matrix.update(query, v.result.counts.cells);
    sort.value = query.order in ORDERS ? query.order : 'mixed';
    clear.hidden = !filtersOf(query).length;
    labelToggle();
    const words = inWords(query);
    selection.textContent = words;
    selection.hidden = !words;
    selection.setAttribute('aria-label', `Selected: ${words}. Go to the fields.`);
    count.textContent = examplesLabel(v.result.hits.length);
    save.hidden = !v.result.hits.length;
    hint.hidden = !v.result.hits.length;
    const waiting = query.text && !db.textsReady;
    empty.hidden = !db.textError && !waiting && v.result.hits.length > 0;
    empty.textContent = db.textError ?? (waiting ? 'The example texts are still loading.'
      : 'No example has all of these properties together. Remove one of them to see the closest examples.');
    renderLines();
    const open = query.example ? v.ordered[0] : kept?.open;
    const at = open === undefined ? -1 : v.ordered.indexOf(open);
    if (at >= 0 && at < v.shown && db.textsReady) lines.children[at].querySelector('.line').click();
    // A new selection starts at its first line, also when the filter was set far down the list.
    if (changed && resultHead.classList.contains('stuck')) scrollTo(0, matrix.node.getBoundingClientRect().bottom + scrollY - 48);
  };
  onTexts(() => { if (v.shell.isConnected && (db.textsReady || !v.query.text)) v.update(v.query, place()); });
  return v;
}

function inWords(query) {
  const words = SLOTS.map(({ key }) => query[key]);
  if (query.form) words.push(`written ${query.form}`);
  if (query.text) words.push(`“${query.text}”`);
  if (query.example) words.push('a single linked example');
  words.push(...(query.corpus ?? []).map((k) => CORPUS_NAMES[k]), ...(query.epoch ?? []).map((k) => EPOCHS.find((e) => e.key === k)?.name));
  for (const { key } of FACETS) words.push(...(query[key] ?? []).map((value) => valueLabel(key, value)));
  for (const [key, value, label] of FLAGS) if (query[key]?.includes(value)) words.push(label);
  return words.filter(Boolean).join(', ');
}

function debounce(fn, ms) {
  let timer;
  return () => { clearTimeout(timer); timer = setTimeout(fn, ms); };
}

function facetGroup(id, label, entries, toggle) {
  const rows = entries.map(([key, value, text]) => {
    const input = h('input', { type: 'checkbox', onchange: () => toggle(key, value) });
    const count = h('span', { class: 'count' });
    const node = h('label', { class: 'facet' }, input, h('span', { class: 'name' }, text), count);
    return { key, value, input, count, node };
  });
  const node = h('fieldset', { class: 'facets' }, h('legend', {}, label), rows.map((r) => r.node));
  return {
    node,
    update(query, counts) {
      const max = Math.max(1, ...rows.map((r) => counts[r.key][r.value] ?? 0));
      for (const r of rows) {
        const n = counts[r.key][r.value] ?? 0;
        r.input.checked = query[r.key]?.includes(r.value) ?? false;
        r.count.textContent = fmt(n);
        // Values that do not occur under the other filters step aside.
        r.node.hidden = !n && !r.input.checked;
        r.node.style.setProperty('--share', `${(100 * n) / max}%`);
      }
      node.hidden = rows.every((r) => r.node.hidden);
    },
  };
}

/** Text field with a ranked list: opening it shows what occurs here under the other filters. */
function combobox({ key, label, table, hint }, counts, choose) {
  const input = h('input', {
    id: `slot-${key}`, type: 'text', role: 'combobox', autocomplete: 'off', spellcheck: 'false', placeholder: hint,
    'aria-expanded': 'false', 'aria-controls': `list-${key}`, 'aria-autocomplete': 'list',
  });
  const list = h('ul', { id: `list-${key}`, role: 'listbox', 'aria-label': label, hidden: true });
  const clear = h('button', { type: 'button', class: 'clear', 'aria-label': `Clear ${label.toLowerCase()}`, onclick: () => { choose(''); input.focus(); } }, '×');
  const node = h('div', { class: `slot slot-${key}` }, h('label', { for: input.id }, label), input, clear, list);
  let options = [];
  let active = -1;
  let value = '';

  function open(all) {
    const needle = all ? '' : fold(input.value.trim());
    const n = counts();
    const found = [];
    db[table].forEach((word, id) => {
      if (!n[id] || !word) return;
      const folded = fold(word);
      let via = '';
      let score = folded.startsWith(needle) ? 2 : folded.includes(needle) ? 1 : 0;
      if (score < 2 && needle && key === 'adverb') {
        // A written form in full counts like the lemma, so "haute" finds haut before a rare lemma.
        const forms = [...db.lemmaForms.get(id)].map((f) => db.forms[f]);
        const exact = forms.find((f) => fold(f) === needle);
        via = exact ?? forms.find((f) => fold(f).startsWith(needle)) ?? '';
        if (via) score = exact ? 2 : 1;
      }
      if (score) found.push({ word, n: n[id], via, score: needle ? score : 0 });
    });
    found.sort((a, b) => b.score - a.score || b.n - a.n);
    options = found.slice(0, 80);
    active = needle && options.length ? 0 : -1;
    list.replaceChildren(...options.map((o, i) => h('li', {
      id: `${list.id}-${i}`, role: 'option', 'aria-selected': String(i === active),
      onpointerdown: (e) => { e.preventDefault(); pick(i); },
    }, h('span', {}, o.word, o.via && h('em', {}, ` as ${o.via}`)), h('span', { class: 'count' }, fmt(o.n)))));
    if (!options.length) list.append(h('li', { class: 'nothing' }, key === 'verb' ? 'No such verb in this selection. Verbs are listed in the infinitive, other forms are found under “Words in the text”.' : 'Not in this selection'));
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    mark();
  }
  function close() {
    list.hidden = true;
    active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function mark() {
    [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    if (active < 0) { input.removeAttribute('aria-activedescendant'); return; }
    input.setAttribute('aria-activedescendant', `${list.id}-${active}`);
    list.children[active].scrollIntoView({ block: 'nearest' });
  }
  function pick(i) {
    close();
    choose(options[i].word);
  }
  input.addEventListener('focus', () => { input.select(); open(true); });
  input.addEventListener('click', () => { if (list.hidden) open(true); });
  input.addEventListener('input', () => open(false));
  input.addEventListener('blur', () => { close(); input.value = value; });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) { open(true); return; }
      active = Math.min(options.length - 1, Math.max(0, active + (e.key === 'ArrowDown' ? 1 : -1)));
      mark();
    } else if (e.key === 'Enter') {
      if (!input.value.trim() && active < 0) { close(); choose(''); }
      else if (active >= 0) pick(active);
    } else if (e.key === 'Escape') { close(); input.value = value; }
  });
  return {
    node,
    update(query) {
      value = query[key] ?? '';
      if (key === 'adverb' && query.form) value += ` as ${query.form}`;
      if (document.activeElement !== input || list.hidden) input.value = value;
      node.classList.toggle('set', Boolean(value));
      clear.hidden = !value;
    },
  };
}

/** Corpora by period. Pale discs are the whole collection, dark ones the current selection. */
function matrixFigure(toggle, change) {
  const total = everything().counts.cells;
  const max = Math.max(...total.flatMap((row) => [...row]));
  const columns = EPOCHS.map((e, c) => h('button', { type: 'button', class: `col${c === 2 || c === EPOCHS.length - 2 ? ' last' : ''}`, 'aria-label': e.name, onclick: () => toggle('epoch', e.key) }, e.label));
  const cells = [];
  const rows = CORPUS_ORDER.map((key) => {
    const corpus = db.corpus.indexOf(key);
    const label = h('button', { type: 'button', class: 'row-label', onclick: () => toggle('corpus', key) }, CORPUS_NAMES[key]);
    const row = EPOCHS.map((e, c) => {
      const n = total[corpus][c];
      if (!n) return h('span', { class: 'cell' });
      const cell = h('button', { type: 'button', class: 'cell', onclick: () => {
        const on = cell.getAttribute('aria-pressed') === 'true';
        change(on ? { corpus: [], epoch: [] } : { corpus: [key], epoch: [e.key] });
      } });
      tip(cell);
      cells.push({ cell, corpus, c, n, key, epoch: e });
      return cell;
    });
    return { key, label, row };
  });
  const caption = h('figcaption');
  // The figure is one tab stop, the arrow keys move between its names and dots.
  const board = [[null, ...columns], ...rows.map((r) => [r.label, ...r.row.map((c) => (c.tagName === 'BUTTON' ? c : null))])];
  for (const button of board.flat()) button?.setAttribute('tabindex', '-1');
  columns[0].setAttribute('tabindex', '0');
  const STEPS = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
  const move = (event) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    let y = board.findIndex((r) => r.includes(event.target));
    let x = board[y].indexOf(event.target);
    do { y += step[0]; x += step[1]; } while (board[y]?.[x] === null);
    if (!board[y]?.[x]) return;
    event.target.setAttribute('tabindex', '-1');
    board[y][x].setAttribute('tabindex', '0');
    board[y][x].focus();
  };
  const node = h('figure', { class: 'matrix' },
    h('div', { class: 'grid', style: { '--after-latin': EPOCHS.length - 3 }, role: 'group', 'aria-label': 'Examples by corpus and period, arrow keys move', onkeydown: move },
      h('span', { class: 'corner' }, 'Period or century'), columns, rows.flatMap((r) => [r.label, ...r.row])),
    caption);
  return {
    node,
    update(query, counts) {
      caption.textContent = `${filtersOf(query).length ? 'Dark dots are your selection, pale dots everything collected.' : 'Larger dots mean more examples. Select a dot, corpus or century to narrow the list.'} The dots show what was collected, not how common a usage was.`;
      const inCorpus = (k) => !query.corpus?.length || query.corpus.includes(k);
      const inEpoch = (k) => !query.epoch?.length || query.epoch.includes(k);
      columns.forEach((b, c) => b.setAttribute('aria-pressed', String(query.epoch?.includes(EPOCHS[c].key) ?? false)));
      rows.forEach((r) => r.label.setAttribute('aria-pressed', String(query.corpus?.includes(r.key) ?? false)));
      for (const { cell, corpus, c, n, key, epoch } of cells) {
        const hit = counts[corpus][c];
        const text = `${CORPUS_NAMES[key]}, ${epoch.name}: ${hit === n ? fmt(n) : `${fmt(hit)} of ${fmt(n)}`} examples`;
        cell.setAttribute('aria-label', text);
        cell.setAttribute('aria-pressed', String(Boolean(query.corpus?.length && query.epoch?.length && inCorpus(key) && inEpoch(epoch.key))));
        cell.replaceChildren(dot(hit, max, 26, n));
      }
    },
  };
}

/** Pieces of a line around the adverb, cut to what fits. */
function pieces(i) {
  const [left, segments, right] = db.texts[db.unitOf[i]];
  const at = db.position[i];
  const part = (s) => (typeof s === 'string' ? [s, ''] : [s[1], s[0] === 'v' ? 'w-verb' : s[0] === 'p' ? 'w-prep' : '']);
  const before = [[left, ''], ...segments.slice(0, at).map(part)];
  const after = [...segments.slice(at + 1).map(part), [right, '']];
  const cutEnd = [];
  for (let room = LINE_CHARS, k = after.length, j = 0; j < k && room > 0; j++) {
    const text = after[j][0].slice(0, room);
    room -= text.length;
    cutEnd.push([text, after[j][1]]);
  }
  const cutStart = [];
  for (let room = LINE_CHARS, j = before.length - 1; j >= 0 && room > 0; j--) {
    const text = before[j][0].slice(-room);
    room -= text.length;
    cutStart.unshift([text, before[j][1]]);
  }
  return [cutStart, segments[at][1], cutEnd];
}

function lineItem(i, v) {
  const unit = db.unitOf[i];
  const corpus = SHORT_NAMES[db.corpus[db.corpusOf[i]]];
  const line = h('button', { type: 'button', class: 'line', tabindex: '-1', 'aria-expanded': 'false', onclick: () => toggleDetail(item, line, i, v) },
    h('span', { class: 'when' }, yearLabel(unit)), h('span', { class: 'lang' }, corpus));
  if (db.texts[unit]) {
    const [before, word, after] = pieces(i);
    const paint = (list) => list.map(([text, cls]) => (cls ? h('span', { class: cls }, text) : marked(text, v.query.text))).flat();
    line.append(
      h('span', { class: 'before' }, h('span', {}, paint(before))),
      h('span', { class: 'after' }, h('b', { class: 'w-adverb' }, word || db.lemmas[db.lemmaOf[i]]), ...paint(after)));
  } else line.append(h('span', { class: 'before' }), h('span', { class: 'after pending' }, db.lemmas[db.lemmaOf[i]]));
  const item = h('li', {}, line);
  item.example = i;
  return item;
}

function toggleDetail(item, line, i, v) {
  const openItem = v.open;
  if (openItem) {
    openItem.querySelector('.detail')?.remove();
    openItem.querySelector('.line').setAttribute('aria-expanded', 'false');
    openItem.classList.remove('open');
  }
  v.open = openItem === item ? null : item;
  if (!v.open || !db.texts[db.unitOf[i]]) return;
  const unit = db.unitOf[i];
  const r = reference(unit);
  const lemma = db.lemmas[db.lemmaOf[i]];
  const key = db.corpus[db.corpusOf[i]];
  const meaning = db.meanings[db.units[unit][4]];
  item.append(h('div', { class: 'detail' },
    glossed(i, v.query.text),
    meaning && h('p', { class: 'meaning' }, 'Meaning in the historical dictionary: ', h('span', { lang: 'fr' }, meaning)),
    h('p', { class: 'source' },
      r.url ? h('a', { href: r.url, rel: 'noreferrer' }, r.name) : h('strong', {}, r.name), `, ${[r.date, r.place, r.region].filter(Boolean).join(', ')}. ${CORPUS_NAMES[key]}.`),
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'button', onclick: () => { toggleDetail(item, line, i, v); line.focus(); } }, 'Close'),
      copyButton('Copy with reference', () => citation(i)),
      copyButton('Copy link', () => new URL(href('examples', { example: exampleId(i) }), location.href).href),
      lemma && h('a', { class: 'button', href: href('adverbs', { language: LANGUAGES[key], lemma }) }, `Profile of ${lemma}`))));
  item.classList.add('open');
  line.setAttribute('aria-expanded', 'true');
}

function moveBetweenLines(event) {
  if (event.key === 'Escape') { event.target.closest('li.open')?.querySelector('.line').click(); return; }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const item = event.target.closest('li');
  const next = event.key === 'ArrowDown' ? item?.nextElementSibling : item?.previousElementSibling;
  if (!next || !event.target.classList.contains('line')) return;
  event.preventDefault();
  event.target.setAttribute('tabindex', '-1');
  next.querySelector('.line').setAttribute('tabindex', '0');
  next.querySelector('.line').focus();
}

function exportCsv(hits) {
  const cell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const head = ['link', 'corpus', 'language', 'date', 'author', 'title', 'place_in_source', 'region', 'context', 'adverb', 'adverb_lemma', 'verb_lemmas', 'preposition', ...CATEGORY_KEYS, 'meaning', 'corpus_citation'];
  const rows = hits.map((i) => {
    const unit = db.unitOf[i];
    const s = source(unit);
    const meta = db.meta[db.corpusOf[i]];
    return [new URL(href('examples', { example: exampleId(i) }), location.href).href, meta.abbreviation, meta.language, s.date, s.author, s.title || s.url, db.texts[unit]?.[3], s.place, plainText(unit), db.texts[unit]?.[1][db.position[i]][1],
      db.lemmas[db.lemmaOf[i]], verbsOf(unit).join('; '), db.preps[db.units[unit][3]],
      ...CATEGORY_KEYS.map((key) => valueLabel(key, db.valueOf[key][db.codeOf[i]])), db.meanings[db.units[unit][4]], meta.citation].map(cell).join(',');
  });
  // The byte order mark makes spreadsheet programs read the file as UTF-8.
  download('aaif-examples.csv', 'text/csv;charset=utf-8', `\ufeff${[head.join(','), ...rows].join('\r\n')}`);
}
