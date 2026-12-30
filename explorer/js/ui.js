// Small shared building blocks: elements, links, active filters, the dots, one example with its gloss.
import {
  CATEGORY_KEYS, CORPUS_NAMES, EPOCHS, KINDS, LIST_KEYS, WORD_KEYS, db, exampleId, gloss, loadTexts, needles, plainText, regionName, searchable, source, unrecorded, valueLabel,
} from './data.js';

const number = new Intl.NumberFormat('en');
export const fmt = (n) => number.format(n);
export const examplesLabel = (n) => `${fmt(n)} ${n === 1 ? 'example' : 'examples'}`;

/** Creates an element. Text always goes in as text, never as markup. */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'style') for (const [k, v] of Object.entries(value)) node.style.setProperty(k, v);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== undefined && c !== null && c !== false && c !== ''));
  return node;
}

/** A share in whole percent. What is almost nothing or almost everything stays recognisable. */
export function percent(count, total) {
  if (!total || !count) return '0%';
  const value = (100 * count) / total;
  if (value < 0.5) return '<1%';
  return value > 99.5 && count < total ? '>99%' : `${Math.round(value)}%`;
}

/** Address of a view with its state, so every selection can be linked. */
export function href(view, query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value) ? value.length : value) params.set(key, Array.isArray(value) ? value.join(',') : value);
  }
  const text = params.toString();
  return `#${view}${text ? `?${text}` : ''}`;
}

export function readHash(hash = location.hash) {
  const [view, search = ''] = hash.slice(1).split('?');
  const params = new URLSearchParams(search);
  const query = {};
  for (const [key, value] of params) query[key] = LIST_KEYS.includes(key) ? value.split(',').filter(Boolean) : value;
  return { view: view || 'examples', query };
}

export const filtersOf = (query) => [...LIST_KEYS, ...WORD_KEYS].filter((k) => query[k]?.length);

// What a value of a category says outside its group, where the heading is missing.
const TARGETS = { v: 'Modifies verb', s: 'Modifies verb and subject', o: 'Modifies verb and object', S: 'Modifies sentence', A: 'Modifies adverb', a: 'Modifies adjective', n: 'Modifies noun or syntagm', O: 'Modifies something else' };
const YES_NO = {
  pp: ['p', 'In a prepositional phrase', 'Not in a prepositional phrase'], modified: ['m', 'Itself modified', 'Not itself modified'],
  coordinated: ['c', 'Coordinated', 'Not coordinated'], reduplicated: ['r', 'Doubled', 'Not doubled'],
};
const NAMES = { target: 'target', semantic: 'meaning', structure: 'form', inflection: 'ending', pp: 'phrase', modified: 'modification', coordinated: 'coordination', reduplicated: 'doubling' };

function conditionLabel(key, value) {
  if (value === '_none') return `${NAMES[key][0].toUpperCase()}${NAMES[key].slice(1)} not recorded`;
  if (value === '_odd') return `Unclear code for ${NAMES[key]}`;
  if (key === 'target') return TARGETS[value] ?? valueLabel(key, value);
  if (key in YES_NO) return value === YES_NO[key][0] ? YES_NO[key][1] : YES_NO[key][2];
  return valueLabel(key, value);
}

/** Every active condition with its words, its colour and the query that remains without it. */
export function conditions(query) {
  const out = [];
  const word = (key, label, cls, also = {}) => query[key] && out.push({ label, cls, rest: { ...query, [key]: '', ...also } });
  word('verb', query.verb, 'w-verb');
  word('prep', query.prep, 'w-prep');
  if (query.form) out.push({ label: `written ${query.form}`, cls: 'w-adverb', rest: { ...query, form: '' } });
  word('adverb', query.adverb, 'w-adverb', { form: '' });
  word('text', `“${query.text}”`, '', { whole: '' });
  word('source', `Source “${query.source}”`, '');
  word('example', 'One linked example', '');
  for (const key of ['corpus', 'region', 'kind', ...CATEGORY_KEYS]) {
    for (const value of query[key] ?? []) {
      const label = key === 'corpus' ? CORPUS_NAMES[value] : key === 'region' ? regionName(value) : conditionLabel(key, value);
      out.push({ label, cls: '', rest: { ...query, [key]: query[key].filter((v) => v !== value) } });
    }
  }
  // Neighbouring centuries read as one span.
  const chosen = EPOCHS.map((e) => query.epoch?.includes(e.key));
  for (let from = 0; from < EPOCHS.length; from++) {
    if (!chosen[from]) continue;
    let to = from;
    while (chosen[to + 1] && EPOCHS[to + 1].key !== 'none') to++;
    const keys = EPOCHS.slice(from, to + 1).map((e) => e.key);
    out.push({ label: to > from ? `${EPOCHS[from].label} to ${EPOCHS[to].name}` : EPOCHS[from].name, cls: '', rest: { ...query, epoch: query.epoch.filter((k) => !keys.includes(k)) } });
    from = to;
  }
  return out;
}

/** The active conditions as buttons, each removes its own. */
export function chips(query, go, label = (c) => c.label) {
  return conditions(query).map((c) => h('button', { type: 'button', class: `chip ${c.cls}`, 'aria-label': `Remove ${c.label}`, onclick: () => go(c.rest) }, label(c)));
}

const list = new Intl.ListFormat('en');
// A long list would say less than its length.
const corporaNamed = (keys, many) => (keys.length > 3 ? many : list.format(keys.map((k) => CORPUS_NAMES[k])));

/**
 * Divides corpora without a hit: `silent` were searched and have nothing. `reasons` names the others, whose
 * silence says nothing, because the annotators never recorded a condition or the texts did not arrive.
 */
export function silence(keys, query) {
  const silent = [];
  const unread = [];
  const never = new Map();
  for (const key of keys) {
    const missing = unrecorded(query, db.corpus.indexOf(key));
    if (missing.length) {
      const words = list.format(missing.map((k) => (k === 'prep' ? '“In a prepositional phrase”' : query[k].map((v) => `“${conditionLabel(k, v)}”`).join(' or '))));
      never.set(words, [...(never.get(words) ?? []), key]);
    } else if (query.text && db.textsMissing.includes(key)) unread.push(key);
    else silent.push(key);
  }
  const reasons = [...never].map(([words, k]) => `${words} was never recorded in ${corporaNamed(k, `${k.length} corpora`)}.`);
  if (unread.length) reasons.push(`Not searched, because the texts could not be loaded: ${list.format(unread.map((k) => CORPUS_NAMES[k]))}.`);
  return { silent, reasons };
}

/** Says in which corpora a selection has nothing, and where that means nothing. */
export function nothingIn(keys, query) {
  const { silent, reasons } = silence(keys, query);
  if (silent.length) reasons.unshift(`Nothing found in ${corporaNamed(silent, `${reasons.length ? '' : 'the other '}${silent.length} ${reasons.length ? 'other ' : ''}corpora`)}.`);
  return reasons.join(' ');
}

/** Says which texts did not arrive and what does not work without them. Empty when all are here. */
export function textTrouble(query = {}) {
  if (!db.textsSettled || db.textsReady) return null;
  const again = h('button', { type: 'button', class: 'button', onclick: () => {
    again.textContent = 'Loading';
    loadTexts(db.textsMissing);
  } }, 'Try again');
  return h('div', { class: 'notice trouble', role: 'alert' },
    h('p', {}, `The texts of ${list.format(db.textsMissing.map((k) => CORPUS_NAMES[k]))} could not be loaded. ${query.text
      ? 'They were not searched, so the numbers here leave them out.'
      : 'Counts and filters are complete, but these examples cannot be read, searched for words or saved.'}`), again);
}

/** Puts that message into its box. The focus on "Try again" is not lost with the old message. */
export function updateTrouble(box, query, heading) {
  // While the files are asked for again the message stays and says "Loading".
  if (!db.textsSettled && box.firstChild) return;
  const held = box.contains(document.activeElement);
  box.replaceChildren(...[textTrouble(query)].filter(Boolean));
  if (held) (box.querySelector('button') ?? heading).focus({ preventScroll: true });
}

/** Tells a screen reader what changed, without moving the focus. */
export function announce(text) {
  let box = document.getElementById('announcer');
  if (!box) { box = h('div', { id: 'announcer', class: 'unseen', role: 'status' }); document.body.append(box); }
  box.textContent = text;
}

/** Shows the accessible name of a mark as a tooltip, on pointer and keyboard focus alike. */
export function tip(node) {
  const box = tipBox();
  const show = () => {
    box.textContent = node.getAttribute('aria-label');
    box.hidden = false;
    const r = node.getBoundingClientRect();
    const left = Math.min(Math.max(8, r.left + r.width / 2 - box.offsetWidth / 2), innerWidth - box.offsetWidth - 8);
    const above = r.top - box.offsetHeight - 6;
    box.style.left = `${left}px`;
    box.style.top = `${above > 60 ? above : r.bottom + 6}px`;
  };
  node.addEventListener('mouseenter', show);
  node.addEventListener('focus', show);
  node.addEventListener('mouseleave', hideTip);
  node.addEventListener('blur', hideTip);
  return node;
}

function tipBox() {
  let box = document.getElementById('tip');
  if (!box) {
    box = h('div', { id: 'tip', role: 'tooltip', hidden: true });
    document.body.append(box);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
  }
  return box;
}

export const hideTip = () => { tipBox().hidden = true; };

/**
 * One dot. Larger counts get larger dots, but by less than their area, because the counts reach from one
 * to several thousand and a true area would draw half of them at the smallest visible size.
 */
export function dot(count, max, size, cls = '') {
  // A ring needs a few pixels more to be seen as one.
  const diameter = Math.max(cls.includes('doubt') ? 7 : 3, (count / max) ** 0.4 * size);
  return h('span', { class: `dot ${cls}`, 'aria-hidden': 'true' }, h('i', { style: { '--d': `${diameter.toFixed(1)}px` } }));
}

/** How many years of a dot are in doubt, for its name, and the sentences that explain its look. */
export const inDoubt = (n) => (n ? `, ${fmt(n)} with a doubtful year` : '');
export const RING = 'A ring instead of a full dot means that at least half of the years there are doubtful.';
export const DOUBTFUL = 'uncertain, contradicted by the bibliography or that of a modern edition';

/** Splits text at the searched words, so a full-text match is visible where it occurs. */
export function marked(text, query) {
  if (!query.text) return [text];
  const map = [];
  const folded = searchable(text, map);
  const search = needles(query.text, query.whole).find((n) => folded.includes(n));
  if (!search) return [text];
  const out = [];
  let from = 0;
  for (let at = folded.indexOf(search); at >= 0; at = folded.indexOf(search, at + search.length - 1)) {
    const start = map[at + (search.startsWith(' ') ? 1 : 0)];
    let end = map[at + search.length - (search.endsWith(' ') ? 2 : 1)] + 1;
    // An accent written as a character of its own belongs to the letter before it.
    while (/\p{M}/u.test(text[end] ?? '')) end++;
    out.push(text.slice(from, start), h('mark', {}, text.slice(start, end)));
    from = end;
    if (search.length < 2) at++;
  }
  out.push(text.slice(from));
  return out.filter((t) => t !== '');
}

const CLASS_NAMES = { a: 'w-adverb', v: 'w-verb', s: 'w-subject', p: 'w-prep', t: 'w-prep', o: 'w-prep' };

/** The syntagm as running text with coloured words, used where a full gloss would be too much. */
export function phrase(i) {
  const text = db.texts[db.unitOf[i]];
  if (!text) return h('span', { class: 'pending' }, db.textsSettled ? 'text not loaded' : '…');
  return h('span', { class: 'phrase' }, text[1].map((s, at) => (typeof s === 'string' ? s
    : s[1] && h('span', { class: at === db.position[i] ? 'w-adverb' : s[0] === 'v' ? 'w-verb' : s[0] === 'p' ? 'w-prep' : null }, s[1]))));
}

/** The whole context, the syntagm set as an interlinear gloss. */
export function glossed(i, query = {}) {
  const [left, segments, rest] = db.texts[db.unitOf[i]];
  // Punctuation after the syntagm stays with it, so the next line does not begin with a comma.
  const closing = rest.match(/^\s*[,.;:!?)»”]+/)?.[0] ?? '';
  const right = rest.slice(closing.length);
  // Punctuation belongs to the word before it and stands inside its box.
  const mark = (s) => (typeof s === 'string' ? s : '').match(/^\s*([,.;:!?)»”]+)/)?.[1] ?? '';
  const line = segments.map((s, at) => {
    if (typeof s === 'string') {
      const text = s.trim().slice(at ? mark(s).length : 0).trim();
      return text ? h('span', { class: 'plain' }, marked(text, query)) : ' ';
    }
    const after = at + 1 < segments.length ? mark(segments[at + 1]) : closing.trim();
    // A null subject is written with the empty-set sign, as is usual in linguistic glosses.
    return h('span', { class: `word ${CLASS_NAMES[s[0]]}` },
      h('span', {}, h('b', {}, s[1] || '∅'), after && h('span', { class: 'mark' }, after)),
      s[2] && h('i', {}, s[2]),
      gloss(s).map((text) => h('small', {}, text)));
  });
  return h('div', { class: 'context' },
    left.trim() && h('p', {}, marked(left, query)),
    h('div', { class: 'gloss' }, line, typeof segments.at(-1) === 'string' && closing && h('span', { class: 'plain tight' }, closing.trim())),
    /[\p{L}\p{N}]/u.test(right) && h('p', {}, marked(right, query)));
}

export function reference(unit) {
  const s = source(unit);
  const cited = db.texts[unit]?.[3];
  const host = s.url && URL.canParse(s.url) ? new URL(s.url).hostname.replace(/^www\./, '') : '';
  const name = [s.author, s.title || host].filter(Boolean).join(': ');
  const place = cited && (/^[\d\s,.\-–]+$/.test(cited) && s.year > 0 ? `p. ${cited}` : cited);
  return { name: name || 'Source not identified', date: s.date || 'n.d.', place, region: regionName(s.place), kind: KINDS[s.type]?.toLowerCase(), url: s.url };
}

export const exampleLink = (i) => new URL(href('examples', { example: exampleId(i) }), location.href).href;

export function citation(i) {
  const unit = db.unitOf[i];
  const r = reference(unit);
  const text = plainText(unit).replace(/\s+/g, ' ').trim();
  return `“${text}” (${[r.name, r.date, r.place, r.region].filter(Boolean).join(', ')}). In: ${db.meta[db.corpusOf[i]].citation} Example: ${exampleLink(i)}, accessed ${new Date().toISOString().slice(0, 10)}.`;
}

/** A button that copies text. Without clipboard access it is left out. */
export function copyButton(label, text) {
  if (!navigator.clipboard) return null;
  return h('button', {
    type: 'button', class: 'button',
    onclick: async (event) => {
      const button = event.currentTarget;
      try {
        await navigator.clipboard.writeText(text());
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Copying was blocked by the browser';
      }
      announce(button.textContent);
      setTimeout(() => { button.textContent = label; }, 1600);
    },
  }, label);
}

export function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Single choice as a row of joined buttons. */
export function segmented(label, options, value, onchange) {
  return h('div', { class: 'segmented', role: 'group', 'aria-label': label },
    Object.entries(options).map(([key, text]) => h('button', {
      type: 'button', 'data-value': key, 'aria-pressed': String(key === value), onclick: () => onchange(key),
    }, text)));
}

/** A list of links as one tab stop, the arrow keys move inside it. */
export function rove(list, links, current) {
  links.forEach((a) => a.setAttribute('tabindex', a === current ? '0' : '-1'));
  list.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    let at = links.indexOf(event.target);
    do at += step; while (links[at] && !links[at].checkVisibility());
    links[at]?.focus();
  });
}
