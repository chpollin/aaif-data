// Start view: describe a construction, see where it was collected, read the lines.
import {
  AMERICA, CATEGORY_KEYS, CAUTIONS, COLLECTED, CORPUS_NAMES, CORPUS_ORDER, EPOCHS, KINDS, LANGUAGES, MEANINGS, ORDERS, db, everything, exampleId, fold,
  featuresOf, interpret, isDoubtful, meaningOf, onTexts, order, plainText, regionName, run, source, valueLabel, verbsOf, yearLabel,
} from './data.js';
import {
  DOUBTFUL, RING, announce, chips, citation, conditions, copyButton, dot, download, exampleLink, examplesLabel, filtersOf, fmt, glossed, h, hideTip, href, inDoubt, marked, nothingIn, reference, silence, updateTrouble,
} from './ui.js';

const PAGE = 60;
const LINE_CHARS = 150;
// About one line on a phone, a longer text is cut there and fades out.
const PHONE_CHARS = 44;
const REGIONS_SHOWN = 6;
const LISTED = 80;
// Yes/no properties share one group. Only for prepositional phrases is the absence a question of its own.
const FLAGS = [['pp', 'p', 'Prepositional phrase'], ['pp', 'n', 'No prepositional phrase'], ['pp', '_none', 'Phrase not recorded'], ['modified', 'm', 'Itself modified'], ['coordinated', 'c', 'Coordinated'], ['reduplicated', 'r', 'Doubled']];
const FACETS = [
  { key: 'target', label: 'The adverb modifies' },
  { key: 'semantic', label: 'Type of meaning' },
  { key: 'flags', label: 'Construction' },
  { key: 'kind', label: 'Kind of text' },
  { key: 'region', label: 'Region' },
  { key: 'structure', label: 'Form' },
  { key: 'inflection', label: 'Ending' },
];
const SLOTS = [
  { key: 'verb', label: 'Verb', table: 'verbs', hint: 'e.g. parler' },
  { key: 'prep', label: 'Preposition', table: 'preps', hint: 'e.g. de' },
  { key: 'adverb', label: 'Adverb', table: 'lemmas', hint: 'e.g. claro' },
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
  // Words still waiting in a text field are taken along, so a field never shows what is not applied.
  const change = (patch, how) => go('examples', { ...v.query, ...text.take(), ...author.take(), example: '', ...patch }, how);
  const apply = (query) => { go('examples', query); count.focus({ preventScroll: true }); };
  const toggle = (key, value) => {
    const list = v.query[key] ?? [];
    change({ [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] });
  };

  const facets = FACETS.map(({ key, label }) => facetGroup(label, entriesOf(key), toggle, key === 'region' ? REGIONS_SHOWN : Infinity));
  const slots = SLOTS.map((slot) => combobox(slot, v, change));
  const text = textField({ key: 'text', label: 'Words in the text', hint: 'e.g. voix', help: 'Only the context shown with each example' }, v, change);
  const author = textField({ key: 'source', label: 'Author or title', hint: 'e.g. Ronsard' }, v, change);
  const whole = h('input', { type: 'checkbox', id: 'whole', onchange: () => change({ whole: whole.checked ? '1' : '' }) });
  text.node.append(h('label', { class: 'whole', for: 'whole' }, whole, 'Whole words'));
  const matrix = matrixFigure(toggle, change);

  const count = h('h1', { tabindex: '-1' });
  const active = h('div', { class: 'chips', role: 'group', 'aria-label': 'Active filters' });
  const clear = h('button', { type: 'button', class: 'button', onclick: () => apply({ order: v.query.order }) }, 'Clear all');
  const sort = h('select', { id: 'order', onchange: () => change({ order: sort.value }) },
    Object.entries(ORDERS).map(([key, label]) => h('option', { value: key }, label)));
  const compare = h('a', { class: 'button' }, 'Compare corpora');
  const save = exportMenu(v);
  const lines = h('ol', { class: 'lines', role: 'list', onkeydown: moveBetweenLines });
  const more = h('button', { type: 'button', class: 'button more', onclick: () => {
    const from = v.shown;
    v.shown += PAGE;
    addLines(from);
    const next = lines.children[from]?.querySelector('.line');
    lines.querySelector('.line[tabindex="0"]')?.setAttribute('tabindex', '-1');
    next?.setAttribute('tabindex', '0');
    next?.focus();
  } });
  const lead = h('p', { class: 'lead' }, 'Adjectives also serve as adverbs, as in ', h('i', {}, 'parler haut'), ' or ', h('i', {}, 'hablar claro'),
    '. Nine annotated corpora show how, from Early Latin to the French of web forums. Each annotated adverb counts as one example, among them adverbs with a suffix such as ', h('i', {}, 'claramente'), '.');
  const empty = h('div', { class: 'notice' });
  const trouble = h('div');
  const remarks = h('div', { class: 'remarks' });
  const after = h('p', { class: 'notice' });
  const filterToggle = h('button', { type: 'button', class: 'button filter-toggle', 'aria-expanded': 'false', onclick: () => {
    v.shell.classList.toggle('filters-open');
    labelToggle();
    scrollTo(0, 0);
  } });
  const labelToggle = () => {
    const open = v.shell.classList.contains('filters-open');
    const n = conditions(v.query).length;
    filterToggle.setAttribute('aria-expanded', String(open));
    filterToggle.textContent = open ? 'Show the examples' : n ? `Filters (${n})` : 'Filters';
  };
  const pattern = h('div', { class: 'pattern', role: 'search' }, slots.map((s) => s.node), text.node, author.node);
  const head = h('div', { class: 'result-head' }, count, active,
    h('div', { class: 'tools' }, clear, filterToggle, h('label', { class: 'order', for: 'order' }, 'Order', sort), compare, save.node));

  v.shell = h('div', { class: 'with-side' },
    h('button', { type: 'button', class: 'skip', onclick: () => lines.querySelector('.line[tabindex="0"]')?.focus() }, 'Skip to the examples'),
    h('aside', { class: 'side', 'aria-label': 'Filters' }, facets.map((f) => f.node)),
    h('div', { class: 'work' }, head, lead, pattern, matrix.node, trouble, empty, remarks, lines, after, more));
  root.replaceChildren(v.shell);

  function addLines(from) {
    lines.append(...v.ordered.slice(from, v.shown).map((i) => lineItem(i, v)));
    const rest = v.ordered.length - Math.min(v.shown, v.ordered.length);
    more.hidden = rest <= 0;
    more.textContent = `Show ${fmt(Math.min(PAGE, rest))} more`;
  }

  /** Texts arrive corpus by corpus. Lines that waited for theirs are completed where they stand. */
  function fillLines() {
    [...lines.children].forEach((item) => {
      if (!item.querySelector('.pending') || !(db.texts[db.unitOf[item.example]] || db.textsSettled)) return;
      const focused = item.contains(document.activeElement);
      const { tabIndex } = item.querySelector('.line');
      const full = lineItem(item.example, v);
      full.querySelector('.line').tabIndex = tabIndex;
      item.replaceWith(full);
      if (focused) full.querySelector('.line').focus({ preventScroll: true });
    });
  }

  /** Without a hit every condition is offered for removal, with the examples that remain then. */
  function explainEmpty(query) {
    const all = conditions(query);
    if (query.example) return [h('p', {}, 'The link names an example that this database does not have.')];
    const missing = SLOTS.find(({ key, table }) => query[key] && !db.ids[table].has(query[key]));
    const collected = (query.corpus ?? []).map((k) => `${CORPUS_NAMES[k]}: ${COLLECTED[k]}.`);
    const { silent, reasons } = silence(query.corpus?.length ? query.corpus : CORPUS_ORDER, query);
    const readings = missing ? interpret(query[missing.key], { ...query, [missing.key]: '', form: '' }) : [];
    const choices = all.map((c) => [c, run(c.rest).hits.length]).filter(([, n]) => n);
    return [
      silent.length > 0 && h('p', {}, missing ? `${missing.label} “${query[missing.key]}” does not occur in the database.`
        : all.length === 1 ? `Nothing in the database matches ${all[0].label}.` : `No example combines ${all.map((c) => c.label).join(' and ')}.`),
      reasons.length > 0 && h('p', {}, reasons.join(' ')),
      readings.length > 0 && h('ul', {}, readings.map(({ patch, n }) => h('li', {}, h('button', { type: 'button', class: 'button', onclick: () => apply({ ...query, [missing.key]: '', form: '', ...patch }) }, `Search ${describe(patch)}, ${examplesLabel(n)}`)))),
      all.length > 1 && choices.length > 0 && h('ul', {}, choices.map(([c, n]) => h('li', {}, h('button', { type: 'button', class: 'button', onclick: () => apply(c.rest) }, `Without ${c.label}, ${examplesLabel(n)}`)))),
      silent.length > 0 && collected.length > 0 && h('p', { class: 'note' }, `An empty result can come from the way a corpus was collected. ${collected.join(' ')}`),
    ].filter(Boolean);
  }

  v.update = (query, kept) => {
    hideTip();
    const changed = v.result && !kept && JSON.stringify(query) !== JSON.stringify(v.query);
    v.query = query;
    const waiting = query.text && !db.textsSettled;
    v.result = run(query);
    v.ordered = waiting ? [] : order(v.result.hits, query.order in ORDERS ? query.order : 'mixed');
    v.shown = kept?.shown ?? PAGE;
    v.open = null;
    const filtered = filtersOf(query).length > 0;
    const { counts } = v.result;
    facets.forEach((f) => f.update(query, counts, v.result.hits.length));
    slots.forEach((s) => s.update(query));
    text.update(query);
    author.update(query);
    whole.checked = Boolean(query.whole);
    whole.disabled = !query.text;
    matrix.update(query, counts);
    v.shell.classList.toggle('single', Boolean(query.example));
    matrix.node.hidden = !v.result.counts.reach.some((row) => row.some(Boolean));
    v.shell.classList.toggle('one-corpus', query.corpus?.length === 1);
    sort.value = query.order in ORDERS ? query.order : 'mixed';
    active.replaceChildren(...chips(query, apply));
    active.hidden = clear.hidden = !filtered;
    lead.hidden = filtered;
    compare.hidden = !filtered || !v.ordered.length || Boolean(query.example);
    compare.setAttribute('href', href('compare', { ...query, corpus: [], order: '', example: '' }));
    count.replaceChildren(...(waiting ? ['Searching the texts'] : [examplesLabel(v.result.hits.length), !filtered && h('span', {}, ' of adverbs based on adjectives')].filter(Boolean)));
    announce(count.textContent);
    labelToggle();
    sort.closest('label').hidden = v.ordered.length < 2;
    save.update();
    lines.replaceChildren();
    addLines(0);
    empty.hidden = waiting || v.ordered.length > 0;
    empty.replaceChildren(...(empty.hidden ? [] : explainEmpty(query)));
    updateTrouble(trouble, query, count);
    remarks.replaceChildren(...(waiting || query.example ? [] : remarksOn(v.ordered, query)));
    after.hidden = !query.example || !v.ordered.length;
    if (!after.hidden) after.replaceChildren(...moreLike(v.ordered[0]));
    const open = query.example ? v.ordered[0] : kept?.open;
    const at = open === undefined ? -1 : v.ordered.indexOf(open);
    const start = lines.children[at >= 0 && at < v.shown ? at : 0]?.querySelector('.line');
    start?.setAttribute('tabindex', '0');
    if (at >= 0 && at < v.shown && db.texts[db.unitOf[open]]) toggleDetail(lines.children[at], v, { still: true });
    // A new selection starts at its first line, also when the filter was set far down the list.
    if (changed && scrollY > pattern.offsetTop) scrollTo(0, 0);
  };
  onTexts(() => {
    if (!v.shell.isConnected) return;
    save.update();
    updateTrouble(trouble, v.query, count);
    const settledSearch = v.query.text && db.textsSettled;
    if (settledSearch || (v.query.example && !v.open)) v.update(v.query, place()); else fillLines();
    if (['before', 'after'].includes(v.query.order) && db.textsSettled) v.update(v.query, place());
  });
  return v;
}

/** What a reader has to know about these lines before counting them. */
function remarksOn(hits, query) {
  const doubtful = hits.filter((i) => isDoubtful(db.unitOf[i])).length;
  const several = query.verb && (query.adverb || query.form) ? hits.filter((i) => new Set(db.units[db.unitOf[i]][2]).size > 1).length : 0;
  return [
    several > 0 && h('p', { class: 'note' }, `Verb and adverb stand in the same example. In ${fmt(several)} of ${examplesLabel(hits.length)} there is another verb, to which the adverb may belong instead.`),
    doubtful > 0 && h('p', { class: 'note' }, `A question mark after the year, here in ${examplesLabel(doubtful)}, means that the year is doubtful: ${DOUBTFUL}.`),
  ].filter(Boolean);
}

/** Conditions of several fields in words, as the lists and messages offer them. */
const describe = ({ verb, prep, adverb, form, text }) => [verb && `verb ${verb}`, prep && `preposition ${prep}`,
  adverb && `adverb ${adverb}${form ? `, written ${form}` : ''}`, text && `“${text}” in the contexts`].filter(Boolean).join(' with ');

// The two largest regions of the Spanish corpora first, so that their contrast stands together.
const wide = (region) => (region === AMERICA ? 2 : region === 'España' ? 1 : 0);

function entriesOf(key) {
  if (key === 'flags') return FLAGS;
  const seen = everything().counts[key];
  if (key === 'kind') return Object.keys(KINDS).filter((value) => seen[value]).map((value) => [key, value, KINDS[value]]);
  if (key === 'region') return Object.keys(seen).sort((a, b) => wide(b) - wide(a) || seen[b] - seen[a]).map((value) => [key, value, regionName(value)]);
  return [...Object.keys(db.category[key].values), '_none'].filter((value) => seen[value]).map((value) => [key, value, valueLabel(key, value)]);
}

/** From a single linked example back into the collection. */
function moreLike(i) {
  const lemma = db.lemmas[db.lemmaOf[i]];
  const corpus = db.corpus[db.corpusOf[i]];
  const same = CORPUS_ORDER.filter((k) => LANGUAGES[k] === LANGUAGES[corpus]);
  const [verb] = verbsOf(db.unitOf[i]);
  const links = [];
  if (lemma && verb) links.push(h('a', { class: 'button', href: href('examples', { verb, adverb: lemma }) }, `More with ${verb} and ${lemma}`));
  if (lemma) links.push(h('a', { class: 'button', href: href('examples', { adverb: lemma, corpus: same }) }, `More with ${lemma}`));
  return links;
}

function debounce(fn, ms) {
  let timer;
  const later = () => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  later.cancel = () => clearTimeout(timer);
  return later;
}

/** Free text that filters while it is typed. The field follows the address unless it wrote it itself. */
function textField({ key, label, hint, help }, v, change) {
  let sent = '';
  let waits = false;
  /** Hands over what was typed and not yet applied. */
  const take = () => {
    if (!waits) return {};
    send.cancel();
    sent = input.value.trim();
    return { [key]: sent, ...(!sent && key === 'text' && { whole: '' }) };
  };
  const later = debounce(() => { if (node.isConnected) change({}, { replace: Boolean(v.query[key]) }); }, 250);
  const send = () => { waits = true; later(); };
  send.cancel = () => { waits = false; later.cancel(); };
  const input = h('input', { id: `slot-${key}`, type: 'search', autocomplete: 'off', spellcheck: 'false', placeholder: hint, oninput: send, 'aria-describedby': help && `help-${key}` });
  // Leaving the view must not be undone by a search that was still waiting.
  addEventListener('hashchange', send.cancel);
  const node = h('div', { class: `slot slot-${key}` }, h('label', { for: input.id }, label), input, help && h('p', { class: 'slot-help', id: `help-${key}` }, help));
  return {
    node,
    take,
    update(query) {
      const value = query[key] ?? '';
      if (value !== sent || document.activeElement !== input) input.value = value;
      sent = value;
      node.classList.toggle('set', Boolean(value));
    },
  };
}

function facetGroup(label, entries, toggle, shown) {
  let all = false;
  let last;
  const rows = entries.map(([key, value, text]) => {
    const input = h('input', { type: 'checkbox', 'aria-description': MEANINGS[`${key}.${value}`], onchange: () => toggle(key, value) });
    const count = h('span', { class: 'count' });
    const node = h('label', { class: 'facet', title: MEANINGS[`${key}.${value}`] }, input, h('span', { class: 'name' }, text, CAUTIONS[`${key}.${value}`] && h('small', {}, CAUTIONS[`${key}.${value}`])), count);
    return { key, value, input, count, node };
  });
  const more = h('button', { type: 'button', class: 'link', onclick: () => { all = !all; node.update(...last); } });
  const node = h('fieldset', { class: 'facets' }, h('legend', {}, label), rows.map((r) => r.node), more);
  node.update = (...state) => {
    last = state;
    const [query, counts, total] = state;
    let visible = 0;
    let folded = 0;
    for (const r of rows) {
      const n = counts[r.key][r.value] ?? 0;
      r.input.checked = query[r.key]?.includes(r.value) ?? false;
      r.count.textContent = fmt(n);
      // Values that do not occur under the other filters step aside, and so do those that all examples share.
      const idle = !n || (n === total && !query[r.key]?.length);
      const fold = !idle && !r.input.checked && !all && visible >= shown;
      folded += fold;
      r.node.hidden = (idle && !r.input.checked) || fold;
      visible += !r.node.hidden;
    }
    more.hidden = !folded && !all;
    more.textContent = all ? 'Show fewer' : `Show ${folded} more`;
    node.hidden = !visible;
  };
  return { node, update: node.update };
}

/** Text field with a ranked list: opening it shows what occurs here under the other filters. */
function combobox({ key, label, table, hint }, v, change) {
  const input = h('input', {
    id: `slot-${key}`, type: 'text', role: 'combobox', autocomplete: 'off', spellcheck: 'false', placeholder: hint,
    'aria-expanded': 'false', 'aria-controls': `list-${key}`, 'aria-autocomplete': 'list',
  });
  // Browsers make a scrolling list a tab stop of its own, which would swallow the way to the next field.
  const list = h('ul', { id: `list-${key}`, role: 'listbox', 'aria-label': label, tabindex: '-1', hidden: true });
  const choose = (word, form = '') => change({ [key]: word, ...(key === 'adverb' && { form }) });
  const clear = h('button', { type: 'button', class: 'clear', 'aria-label': `Clear ${label.toLowerCase()}`, onclick: () => { choose(''); input.focus(); } }, '×');
  const note = h('p', { class: 'slot-note', role: 'status', hidden: true });
  const node = h('div', { class: `slot slot-${key}` }, h('label', { for: input.id }, label), input, clear, list, note);
  let options = [];
  let active = -1;
  let value = '';

  /** Words that match, the word itself first, then those that begin with it, then those that contain it. */
  function find(needle) {
    const n = v.result.counts;
    const found = [];
    const score = (word) => { const w = fold(word); return w === needle ? 3 : w.startsWith(needle) ? 2 : w.includes(needle) ? 1 : 0; };
    db[table].forEach((word, id) => { if (n[key][id] && word && score(word)) found.push({ word, n: n[key][id], score: needle ? score(word) : 0 }); });
    // A written form is offered with its own count and selects this form only.
    if (key === 'adverb' && needle) {
      db.pairs.forEach(([lemma, form], id) => {
        const written = db.forms[form];
        const s = score(written);
        if (n.pair[id] && s > 1 && db.lemmas[lemma] && fold(db.lemmas[lemma]) !== fold(written)) found.push({ word: db.lemmas[lemma], form: written, n: n.pair[id], score: s - 0.5 });
      });
    }
    return found.sort((a, b) => b.score - a.score || b.n - a.n);
  }

  function open(all) {
    const needle = all ? '' : fold(input.value.trim());
    const found = find(needle);
    options = found.length ? found.slice(0, LISTED) : needle ? elsewhere(input.value.trim()) : [];
    active = needle && options.length && (!options[0].patch || onlyOne(options)) ? 0 : -1;
    note.hidden = true;
    list.replaceChildren(...options.map((o, i) => h('li', {
      id: `${list.id}-${i}`, role: 'option', 'aria-selected': String(i === active),
      // The click selects, so that a finger can scroll the list. The field keeps the focus meanwhile.
      onmousedown: (e) => e.preventDefault(), onclick: () => pick(i),
    }, h('span', {}, o.patch ? describe(o.patch) : o.form ?? o.word, !o.patch && o.form && h('em', {}, ` form of ${o.word}`)), h('span', { class: 'count' }, o.n === undefined ? '' : fmt(o.n)))));
    if (!found.length) list.append(h('li', { class: 'nothing' }, options.length ? `Not in the database as one ${label.toLowerCase()}. The entries above fill the fields that fit.` : missing(needle)));
    if (found.length > LISTED) list.append(h('li', { class: 'nothing' }, `${LISTED} of ${fmt(found.length)} shown, type to find others`));
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    mark();
  }
  const without = () => ({ ...v.query, [key]: '', ...(key === 'adverb' && { form: '' }) });
  /** What was typed here may belong into other fields: "de veras", "filer doux", or a form of a verb. */
  function elsewhere(typed) {
    if (db[table].some((word) => word && fold(word).includes(fold(typed)))) return [];
    const readings = interpret(typed, without());
    if (readings.length || !db.textsSettled) return readings;
    const n = run({ ...without(), text: typed, whole: '', example: '' }).hits.length;
    return n ? [{ patch: { text: typed, whole: '' }, n, open: true }] : [];
  }
  /** Readings that differ only in the written form mean the same words. A search in the contexts is never taken unasked. */
  const onlyOne = (found) => !found[0].open && new Set(found.map(({ patch: { form, ...words } }) => JSON.stringify(words))).size === 1;
  function missing(needle) {
    if (db[table].some((word) => word && fold(word).includes(needle))) return 'Only in examples that the other filters leave out';
    return key === 'verb' ? 'Not in the database. Verbs are listed in the infinitive, other forms are found under “Words in the text”.' : 'Not in the database';
  }
  function close() {
    list.hidden = true;
    active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function mark() {
    [...list.children].forEach((li, i) => li.getAttribute('role') && li.setAttribute('aria-selected', String(i === active)));
    if (active < 0) { input.removeAttribute('aria-activedescendant'); return; }
    input.setAttribute('aria-activedescendant', `${list.id}-${active}`);
    list.children[active].scrollIntoView({ block: 'nearest' });
  }
  function pick(i) {
    const { word, form, patch } = options[i];
    close();
    if (patch) { change({ [key]: '', ...(key === 'adverb' && { form: '' }), ...patch }); return; }
    input.value = word;
    choose(word, form);
  }
  /** Leaving the field takes what stands in it. A word that is not in the list is named, not dropped unseen. */
  function leave() {
    const typed = input.value.trim();
    const shown = !list.hidden;
    const exact = shown && typed !== value ? options.findIndex((o) => (o.patch ? onlyOne(options) : fold(o.form ?? o.word) === fold(typed))) : -1;
    if (typed === value || !shown) { close(); input.value = value; return; }
    if (!typed) { close(); choose(''); return; }
    if (exact >= 0) { pick(exact); return; }
    close();
    input.value = value;
    note.replaceChildren(`“${typed}” was not taken, choose a word from the list.`, ...(options[0]?.patch ? options : interpret(typed, without())).map((o) => h('button', { type: 'button', class: 'link', onclick: () => {
      change({ [key]: '', ...(key === 'adverb' && { form: '' }), ...o.patch });
    } }, `Search ${describe(o.patch)}`)));
    note.hidden = false;
  }
  input.addEventListener('focus', () => { input.select(); open(true); });
  input.addEventListener('click', () => { if (list.hidden) open(true); });
  input.addEventListener('input', () => open(false));
  input.addEventListener('blur', leave);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) { open(true); return; }
      active = Math.min(options.length - 1, Math.max(0, active + (e.key === 'ArrowDown' ? 1 : -1)));
      mark();
    } else if (e.key === 'Enter') {
      if (!input.value.trim() && active < 0) { close(); choose(''); }
      else if (active >= 0) pick(active);
    } else if (e.key === 'Tab' && active >= 0) pick(active);
    else if (e.key === 'Escape') { close(); input.value = value; }
  });
  return {
    node,
    update(query) {
      value = query[key] ?? '';
      if (key === 'adverb' && query.form) value += ` as ${query.form}`;
      input.value = value;
      note.hidden = true;
      node.classList.toggle('set', Boolean(value));
      clear.hidden = !value;
    },
  };
}

/**
 * Corpora by period. Dark dots are the selection. Pale dots are what the same words and categories
 * find in the other corpora and periods, a small mark says that something was collected there at all.
 */
function matrixFigure(toggle, change) {
  const total = everything().counts.cells;
  let lastPeriod = 0;
  const period = (c, event) => {
    // With Shift the selection reaches from the period chosen before to this one.
    if (event.shiftKey) change({ epoch: EPOCHS.slice(Math.min(lastPeriod, c), Math.max(lastPeriod, c) + 1).map((e) => e.key) });
    else toggle('epoch', EPOCHS[c].key);
    lastPeriod = c;
  };
  const columns = EPOCHS.map((e, c) => h('button', { type: 'button', class: `col${c === 2 || c === EPOCHS.length - 2 ? ' last' : ''}`, 'aria-label': e.name, onclick: (event) => period(c, event) }, e.label));
  const cells = [];
  const caption = h('figcaption');
  let explanation = '';
  const say = (event) => { const cell = event.target.closest('button.cell'); caption.textContent = cell ? cell.getAttribute('aria-label') : explanation; };
  const rows = CORPUS_ORDER.map((key) => {
    const corpus = db.corpus.indexOf(key);
    const label = h('button', { type: 'button', class: 'row-label', title: COLLECTED[key], onclick: () => toggle('corpus', key) }, CORPUS_NAMES[key]);
    const row = EPOCHS.map((e, c) => {
      const n = total[corpus][c];
      if (!n) return h('span', { class: 'cell' });
      const cell = h('button', { type: 'button', class: 'cell', onclick: () => {
        const on = cell.getAttribute('aria-pressed') === 'true';
        change(on ? { corpus: [], epoch: [] } : { corpus: [key], epoch: [e.key] });
      } });
      cells.push({ cell, corpus, c, key, epoch: e });
      return cell;
    });
    return { key, corpus, label, row };
  });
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
    do { y += step[0]; x += step[1]; } while (board[y] && x < board[y].length && x >= 0 && !(board[y][x] && !board[y][x].hidden));
    if (!board[y]?.[x]) return;
    event.target.setAttribute('tabindex', '-1');
    board[y][x].setAttribute('tabindex', '0');
    board[y][x].focus();
  };
  const node = h('figure', { class: 'matrix', onmouseover: say, onmouseout: say, onfocusin: say, onfocusout: () => { caption.textContent = explanation; } },
    h('div', { class: 'grid', style: { '--after-latin': EPOCHS.length - 3 }, role: 'group', 'aria-label': 'Examples by corpus and period, arrow keys move', onkeydown: move },
      h('span', { class: 'corner' }, 'Period or century'), columns, rows.flatMap((r) => [r.label, ...r.row])),
    caption);
  return {
    node,
    update(query, counts) {
      const words = filtersOf(query).some((k) => k !== 'corpus' && k !== 'epoch');
      const max = Math.max(1, ...counts.reach.flatMap((row) => [...row]));
      const none = [];
      const cellsOf = (test) => cells.some(({ corpus, c, cell }) => !cell.hidden && test(counts.reach[corpus][c], counts.cells[corpus][c]));
      for (const r of rows) {
        const empty = !counts.reach[r.corpus].some(Boolean) && !query.corpus?.includes(r.key);
        if (empty) none.push(r.key);
        for (const part of [r.label, ...r.row]) part.hidden = empty;
        r.label.setAttribute('aria-pressed', String(query.corpus?.includes(r.key) ?? false));
      }
      // The one tab stop of the figure must not stand in a row that is hidden now.
      const stops = board.flat().filter((b) => b?.tabIndex === 0);
      if (stops[0]?.hidden) { stops[0].tabIndex = -1; columns[0].tabIndex = 0; }
      const pale = cellsOf((reach, inside) => reach && !inside);
      const isRing = (corpus, c) => counts.doubt[corpus][c] > 0 && counts.doubt[corpus][c] * 2 >= counts.reach[corpus][c];
      const rings = cells.some(({ corpus, c }) => isRing(corpus, c));
      const bare = cellsOf((reach) => !reach);
      explanation = `${words ? 'Larger dots mean more examples of your selection.' : 'Larger dots mean more examples.'} They show what was collected, not how common a usage was.${rings ? ` ${RING}` : ''}${pale ? ' Pale dots lie outside the corpora and periods you chose.' : ''}${bare ? ' Tiny pale dots mark where only other examples were collected.' : ''} ${nothingIn(none, query)}`;
      if (query.text && !db.textsSettled) explanation = 'Searching the texts.';
      caption.textContent = explanation;
      columns.forEach((b, c) => b.setAttribute('aria-pressed', String(query.epoch?.includes(EPOCHS[c].key) ?? false)));
      for (const { cell, corpus, c, key, epoch } of cells) {
        const reach = counts.reach[corpus][c];
        const inside = counts.cells[corpus][c] > 0;
        const collected = total[corpus][c];
        const where = `${CORPUS_NAMES[key]}, ${epoch.name}`;
        cell.setAttribute('aria-label', words ? `${where}: ${fmt(reach)} of ${fmt(collected)} examples${inDoubt(counts.doubt[corpus][c])}` : `${where}: ${fmt(collected)} examples${inDoubt(counts.doubt[corpus][c])}`);
        cell.setAttribute('aria-pressed', String(Boolean(query.corpus?.includes(key) && query.epoch?.includes(epoch.key))));
        cell.replaceChildren(reach ? dot(reach, max, 20, `${inside ? '' : 'pale'}${isRing(corpus, c) ? ' doubt' : ''}`) : dot(0, 1, 0, 'bare'));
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
  // Around a word that is annotated but not written, two spaces would meet.
  const tidy = (list) => list.map(([text, cls], j) => [/\s$/.test(list.slice(0, j).findLast(([t]) => t)?.[0] ?? '') ? text.trimStart() : text, cls]);
  return [tidy(cutStart), segments[at][1], tidy(cutEnd)];
}

function lineItem(i, v) {
  const unit = db.unitOf[i];
  const key = db.corpus[db.corpusOf[i]];
  const region = regionName(source(unit).place);
  // Only for Spanish does the name of the corpus leave open where an example comes from.
  const where = v.query.corpus?.length === 1 ? region : [CORPUS_NAMES[key], LANGUAGES[key] === 'Spanish' && region].filter(Boolean).join(', ');
  const line = h('button', { type: 'button', class: 'line', tabindex: '-1', 'aria-expanded': 'false' },
    h('span', { class: 'when', title: isDoubtful(unit) ? source(unit).date : null }, yearLabel(unit)), h('span', { class: 'lang', title: where }, where));
  if (db.texts[unit]) {
    const [before, word, after] = pieces(i);
    const paint = (list) => list.map(([text, cls]) => (cls ? h('span', { class: cls }, text) : marked(text, v.query))).flat();
    line.append(
      h('span', { class: `before${before.reduce((n, [text]) => n + text.length, 0) > PHONE_CHARS ? ' long' : ''}` }, h('span', {}, paint(before))),
      h('span', { class: 'after' }, h('b', { class: 'w-adverb' }, word || db.lemmas[db.lemmaOf[i]]), ...paint(after)));
  } else line.append(h('span', { class: 'before pending' }, h('span', {}, db.textsSettled ? 'text not loaded ' : 'loading ')), h('span', { class: 'after' }, db.lemmas[db.lemmaOf[i]]));
  const item = h('li', {}, line);
  item.example = i;
  // Marking text with the mouse is reading, only a plain click opens the example.
  line.addEventListener('click', () => { if (!String(getSelection())) toggleDetail(item, v); });
  return item;
}

function toggleDetail(item, v, { still = false } = {}) {
  const line = item.querySelector('.line');
  const top = line.getBoundingClientRect().top;
  const openItem = v.open;
  if (openItem) {
    openItem.querySelector('.detail')?.remove();
    openItem.querySelector('.line').setAttribute('aria-expanded', 'false');
    openItem.classList.remove('open');
  }
  const i = item.example;
  v.open = openItem === item || !db.texts[db.unitOf[i]] ? null : item;
  if (v.open) {
    item.append(detail(item, i, v));
    item.classList.add('open');
    line.setAttribute('aria-expanded', 'true');
  }
  if (still) return;
  // The line stays where it was clicked, and the end of the example comes into view if there is room.
  scrollBy({ top: line.getBoundingClientRect().top - top, behavior: 'instant' });
  const box = item.getBoundingClientRect();
  const head = v.shell.querySelector('.result-head').getBoundingClientRect().bottom;
  const below = box.bottom + 12 - innerHeight;
  if (v.open && below > 0) scrollBy({ top: Math.min(below, box.top - head - 4), behavior: 'instant' });
}

function detail(item, i, v) {
  const unit = db.unitOf[i];
  const r = reference(unit);
  const lemma = db.lemmas[db.lemmaOf[i]];
  const key = db.corpus[db.corpusOf[i]];
  const meaning = meaningOf(i);
  return h('div', { class: 'detail' },
    glossed(i, v.query),
    h('div', { class: 'about' },
      meaning && h('p', { class: 'meaning' }, `${meaning.label}: `, h('span', { lang: meaning.lang }, meaning.text)),
      h('p', { class: 'source' },
        r.url ? h('a', { href: r.url, rel: 'noreferrer' }, r.name) : h('strong', {}, r.name), `, ${[r.date, r.place, r.region, r.kind].filter(Boolean).join(', ')}. Corpus: `, h('a', { href: href('corpora', { open: key }) }, CORPUS_NAMES[key])),
      h('div', { class: 'actions' },
        copyButton('Copy with reference', () => citation(i)),
        copyButton('Copy link', () => exampleLink(i)),
        lemma && h('a', { class: 'button', href: href('adverbs', { language: LANGUAGES[key], lemma }) }, `Profile of ${lemma}`),
        h('button', { type: 'button', class: 'button', onclick: () => { toggleDetail(item, v); item.querySelector('.line').focus(); } }, 'Close'))));
}

function moveBetweenLines(event) {
  if (event.key === 'Escape') {
    const line = event.target.closest('li.open')?.querySelector('.line');
    if (line) { line.focus(); line.click(); }
    return;
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  const item = event.target.closest('li');
  const next = event.key === 'ArrowDown' ? item?.nextElementSibling : item?.previousElementSibling;
  if (!next || !event.target.classList.contains('line')) return;
  event.preventDefault();
  event.target.setAttribute('tabindex', '-1');
  next.querySelector('.line').setAttribute('tabindex', '0');
  next.querySelector('.line').focus();
}

/** Two kinds of CSV: the standard one, and one that a German or French Excel opens as a table. */
function exportMenu(v) {
  const run = (excel) => async () => {
    menu.open = false;
    label.textContent = 'Preparing';
    // One frame for the message, because a large export keeps the page busy for a moment.
    await new Promise((done) => { setTimeout(done, 40); });
    exportCsv(v, excel);
    label.textContent = 'Saved';
    announce('The file was saved');
    setTimeout(() => { label.textContent = 'Export'; }, 1600);
  };
  const label = h('summary', { class: 'button' }, 'Export');
  const menu = h('details', { class: 'menu' }, label, h('div', {},
    h('button', { type: 'button', onclick: run(true) }, 'Table for Excel'), h('button', { type: 'button', onclick: run(false) }, 'CSV, comma separated')));
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; label.focus(); } });
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });
  return {
    node: menu,
    update() {
      // Without all texts the file would have empty contexts, so it is offered only when they are here.
      menu.hidden = !v.ordered?.length || !db.textsReady;
    },
  };
}

function exportCsv(v, excel) {
  const separator = excel ? ';' : ',';
  const cell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  // Excel reads "30.4" as a date and a leading dash as a formula, a leading space keeps both as text.
  const text = (value) => cell(excel && /^[-=+@\d]/.test(value ?? '') ? ` ${value}` : value);
  const head = ['id', 'link', 'corpus', 'language', 'date', 'year', 'year_in_doubt', 'period', 'region', 'kind_of_text', 'author', 'title', 'place_in_source', 'left', 'adverb', 'right', 'adverb_lemma',
    'verb', 'verb_lemmas', 'verb_type', 'subject', 'subject_features', 'preposition', 'article', ...CATEGORY_KEYS, 'meaning', 'corpus_citation'];
  const rows = v.ordered.map((i) => {
    const unit = db.unitOf[i];
    const s = source(unit);
    const meta = db.meta[db.corpusOf[i]];
    const [left, segments, right, cited] = db.texts[unit];
    const at = db.position[i];
    const words = (list) => list.map((x) => (typeof x === 'string' ? x : x[1])).join('');
    const of = (type) => segments.filter((x) => x[0] === type && typeof x !== 'string');
    return [exampleId(i), exampleLink(i), meta.abbreviation, meta.language].map(cell).concat(text(s.date), cell(s.year > 0 ? s.year : ''), cell(isDoubtful(unit) ? 'yes' : ''), cell(EPOCHS[db.epochOf[i]].name), cell(regionName(s.place)), cell(KINDS[s.type]), text(s.author), text(s.title || s.url), text(cited),
      text(left + words(segments.slice(0, at))), text(segments[at][1]), text(words(segments.slice(at + 1)) + right), text(db.lemmas[db.lemmaOf[i]]),
      text(of('v').map((x) => x[1]).join(' ')), text(verbsOf(unit).join(', ')), cell(of('v').map(featuresOf).join(' + ')),
      text(of('s').map((x) => x[1] || '∅').join(' ')), cell(of('s').map(featuresOf).join(' + ')), text(db.preps[db.units[unit][3]]), text(of('t').map((x) => x[1]).join(' ')),
      ...CATEGORY_KEYS.map((key) => cell(valueLabel(key, db.valueOf[key][db.codeOf[i]]))), text(db.meanings[db.units[unit][4]]), cell(meta.citation)).join(separator);
  });
  const name = fold(conditions(v.query).map((c) => c.label).join('-')).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60);
  // The byte order mark makes spreadsheet programs read the file as UTF-8.
  download(`aaif-${name || 'all'}.csv`, 'text/csv;charset=utf-8', `\ufeff${[head.join(separator), ...rows].join('\r\n')}`);
}
