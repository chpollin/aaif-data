// Small shared building blocks: elements, links, the dot timeline, one example with its gloss.
import { CORPUS_NAMES, EPOCHS, db, fold, spellings, gloss, plainText, source, yearLabel, LIST_KEYS, WORD_KEYS } from './data.js';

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
  node.append(...children.flat().filter((c) => c !== undefined && c !== null && c !== false));
  return node;
}

export function percent(count, total) {
  if (!total || !count) return '0%';
  const value = (100 * count) / total;
  return value < 0.5 ? '<1%' : `${Math.round(value)}%`;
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

/** Shows the accessible name of a mark as a tooltip, on pointer and keyboard focus alike. */
export function tip(node) {
  const box = document.getElementById('tip');
  const show = () => {
    box.textContent = node.getAttribute('aria-label');
    box.hidden = false;
    const r = node.getBoundingClientRect();
    const left = Math.min(Math.max(8, r.left + r.width / 2 - box.offsetWidth / 2), innerWidth - box.offsetWidth - 8);
    const above = r.top - box.offsetHeight - 6;
    box.style.left = `${left}px`;
    box.style.top = `${above > 60 ? above : r.bottom + 6}px`;
  };
  const hide = () => { box.hidden = true; };
  node.addEventListener('mouseenter', show);
  node.addEventListener('focus', show);
  node.addEventListener('mouseleave', hide);
  node.addEventListener('blur', hide);
  return node;
}

export const hideTip = () => { document.getElementById('tip').hidden = true; };

/** One dot. Its area is proportional to the count, `ghost` is the total behind a selection. */
export function dot(count, max, size, ghost = 0) {
  const diameter = (n) => (n ? Math.max(4, Math.sqrt(n / max) * size) : 0);
  return h('span', { class: 'dot', 'aria-hidden': 'true' },
    ghost > count ? h('i', { class: 'ghost', style: { '--d': `${diameter(ghost).toFixed(1)}px` } }) : null,
    count ? h('i', { style: { '--d': `${diameter(count).toFixed(1)}px` } }) : null);
}

/** Splits text at the searched words, so a full-text match is visible where it occurs. */
export function marked(text, needle) {
  if (!needle) return [text];
  const folded = fold(text);
  const search = spellings(needle).find((n) => folded.includes(n));
  if (!search) return [text];
  const out = [];
  let from = 0;
  for (let at = folded.indexOf(search); at >= 0; at = folded.indexOf(search, from)) {
    out.push(text.slice(from, at), h('mark', {}, text.slice(at, at + search.length)));
    from = at + search.length;
  }
  out.push(text.slice(from));
  return out.filter((t) => t !== '');
}

const CLASS_NAMES = { a: 'w-adverb', v: 'w-verb', s: 'w-subject', p: 'w-prep', t: 'w-prep', o: 'w-prep' };

/** The syntagm as running text with coloured words, used where a full gloss would be too much. */
export function phrase(i) {
  const text = db.texts[db.unitOf[i]];
  if (!text) return h('span', { class: 'pending' }, '…');
  return h('span', { class: 'phrase' }, text[1].map((s, at) => (typeof s === 'string' ? s
    : s[1] && h('span', { class: at === db.position[i] ? 'w-adverb' : s[0] === 'v' ? 'w-verb' : s[0] === 'p' ? 'w-prep' : null }, s[1]))));
}

/** The whole context, the syntagm set as an interlinear gloss. */
export function glossed(i, needle) {
  const [left, segments, rest] = db.texts[db.unitOf[i]];
  // Punctuation after the syntagm stays with it, so the next line does not begin with a comma.
  const closing = rest.match(/^\s*[,.;:!?)»”]+/)?.[0] ?? '';
  const right = rest.slice(closing.length);
  const line = segments.map((s) => {
    if (typeof s === 'string') return s.trim() ? h('span', { class: /^\s*[,.;:!?)]/.test(s) ? 'plain tight' : 'plain' }, marked(s.trim(), needle)) : ' ';
    const lines = gloss(s);
    // A null subject is written with the empty-set sign, as is usual in linguistic glosses.
    return h('span', { class: `word ${CLASS_NAMES[s[0]]}` },
      h('b', {}, s[1] || '∅'),
      s[2] && h('i', {}, s[2]),
      lines.map((text) => h('small', {}, text)));
  });
  return h('div', { class: 'context' },
    left.trim() && h('p', {}, marked(left, needle)),
    h('div', { class: 'gloss' }, line, closing && h('span', { class: 'plain tight' }, closing.trim())),
    /[\p{L}\p{N}]/u.test(right) && h('p', {}, marked(right, needle)));
}

export function reference(unit) {
  const s = source(unit);
  const cited = db.texts[unit]?.[3];
  const host = s.url && URL.canParse(s.url) ? new URL(s.url).hostname.replace(/^www\./, '') : '';
  const name = [s.author, s.title || host].filter(Boolean).join(': ');
  const place = cited && (/^[\d\s,.\-–]+$/.test(cited) && s.year > 0 ? `p. ${cited}` : cited);
  return { name: name || 'Source not identified', date: s.date || 'n.d.', place, region: s.place, url: s.url };
}

export function citation(i) {
  const unit = db.unitOf[i];
  const r = reference(unit);
  const meta = db.meta[db.corpusOf[i]];
  const text = plainText(unit).replace(/\s+/g, ' ').trim();
  return `“${text}” (${[r.name, r.date, r.place].filter(Boolean).join(', ')}). In: ${meta.citation}`;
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
        return;
      }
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
      type: 'button', 'aria-pressed': String(key === value), onclick: () => onchange(key),
    }, text)));
}

export { CORPUS_NAMES, EPOCHS, yearLabel };
