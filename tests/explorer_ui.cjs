// Drives the search interface in a real browser and compares every promise it makes with what follows.
// Usage: node tests/explorer_ui.cjs <chromium|firefox|webkit> <address of explorer/>
// Needs playwright and axe-core through NODE_PATH.
const fs = require('fs');
const playwright = require('playwright');

const [, , engine = 'chromium', base = 'http://127.0.0.1:8000/'] = process.argv;
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK    ' : 'FEHLER'} ${engine} ${name}${ok ? '' : ` | ${detail}`}`);
};
const digits = (text) => Number(text.replace(/\D/g, ''));

(async () => {
  const browser = await playwright[engine].launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', acceptDownloads: true });
  const page = await context.newPage();
  // WebKit needs several seconds for the first page when memory is short. No test measures speed.
  page.setDefaultTimeout(20000);
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => !r.url().startsWith(new URL(base).origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && problems.push(`external ${r.url()}`));

  const settle = () => page.waitForTimeout(120);
  const open = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await settle(); };
  const total = async () => { await page.waitForFunction(() => /\d/.test(document.querySelector('.result-head h1').textContent)); return digits(await page.textContent('.result-head h1')); };
  const loaded = async () => { await page.waitForSelector('.line'); await page.waitForFunction(() => !document.querySelector('.line .pending'), null, { timeout: 15000 }); };

  const start = Date.now();
  await page.goto(base);
  await loaded();
  console.log(`       ${engine} usable with all texts after ${Date.now() - start} ms`);
  const all = await total();

  // Every filter value: the number beside it is the number of examples it leads to.
  const wrong = await page.evaluate(async () => {
    const { run, db, CATEGORY_KEYS, EPOCHS } = await import('./js/data.js');
    const bad = [];
    const base = [{}, { adverb: 'haut' }, { corpus: ['ptapmdeg'] }, { epoch: ['c19'], target: ['v'] }, { prep: 'a', semantic: ['t'] }, { region: ['_america'], verb: 'hablar' }, { source: 'zola' }, { text: 'voix', whole: '1' }, { text: 'coeur' }, { adverb: 'haut', form: 'haute' }, { example: 'spapsh3-3' }];
    for (const query of base) {
      const { hits, counts } = run(query);
      if (new Set(hits).size !== hits.length) bad.push('duplicate');
      for (const key of ['region', 'kind', ...CATEGORY_KEYS]) {
        for (const [value, n] of Object.entries(counts[key])) {
          const got = run({ ...query, example: '', [key]: [value] }).hits.length;
          if (got !== n) bad.push(`${JSON.stringify(query)} ${key}=${value}: ${n} promised, ${got} found`);
        }
      }
      // The pale dots promise what the selection finds in other corpora and periods.
      if (!query.example) for (const [c, row] of counts.reach.entries()) for (const [e, n] of row.entries()) {
        if (n && run({ ...query, corpus: [db.corpus[c]], epoch: [EPOCHS[e].key] }).hits.length !== n) bad.push(`reach ${db.corpus[c]} ${EPOCHS[e].key}`);
      }
      const cells = counts.cells.reduce((sum, row) => sum + row.reduce((a, b) => a + b, 0), 0);
      if (cells !== hits.length) bad.push(`cells ${cells} of ${hits.length}`);
      for (const [key, table] of [['adverb', 'lemmas'], ['verb', 'verbs'], ['prep', 'preps']]) {
        const top = [...counts[key]].map((n, id) => [n, db[table][id]]).filter(([n, w]) => n && w).sort((a, b) => b[0] - a[0]).slice(0, 12);
        for (const [n, word] of top) if (run({ ...query, example: '', ...(key === 'adverb' && { form: '' }), [key]: word }).hits.length !== n) bad.push(`${key} ${word}`);
      }
    }
    return bad;
  });
  check('every filter count equals its result', !wrong.length, wrong.slice(0, 3).join(' | '));

  // The numbers as they stand on the screen, for a first value and for one added to it.
  await open('#examples?adverb=haut');
  const row = (name) => page.locator('.facet', { has: page.locator(`.name:text-is("${name}")`) });
  const promised = digits(await row('Verb').first().locator('.count').textContent());
  await row('Verb').first().click();
  await settle();
  check('a filter leads to the number shown beside it', (await total()) === promised, promised);
  const added = digits(await row('Verb and subject').first().locator('.count').textContent());
  await row('Verb and subject').first().click();
  await settle();
  check('a second value of a group adds the number shown beside it', (await total()) === promised + added, `${promised} ${added}`);
  await open('#examples');

  const slow = await page.evaluate(async () => {
    const { run, order, ORDERS } = await import('./js/data.js');
    const times = {};
    const time = (name, fn) => { const t = performance.now(); fn(); times[name] = Math.round(performance.now() - t); };
    time('filter', () => run({ adverb: 'haut', epoch: ['c19'] }));
    time('text', () => run({ text: 'maison' }));
    time('text again', () => run({ text: 'maisons' }));
    const { hits } = run({});
    for (const by of Object.keys(ORDERS)) time(`order ${by}`, () => order(hits, by));
    return times;
  });
  console.log(`       ${engine} ms ${JSON.stringify(slow)}`);
  check('filtering takes under 100 ms', slow.filter < 100, slow.filter);

  // Keyboard only.
  await page.focus('#slot-adverb');
  await page.keyboard.type('hautes');
  await page.keyboard.press('Enter');
  await settle();
  check('typing the form hautes selects this form of haut', /adverb=haut&form=hautes/.test(page.url()), page.url());
  await page.focus('#slot-verb');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await settle();
  const verb = await page.inputValue('#slot-verb');
  check('first verb of the list is taken', new URL(page.url()).hash.includes(`verb=${encodeURIComponent(verb)}`) && verb, verb);
  await open('#examples?adverb=haut');
  await page.focus('.line');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  check('Enter opens the second line', await page.locator('li:nth-child(2) .detail .gloss').isVisible());
  await page.keyboard.press('Escape');
  check('Escape closes it', !(await page.locator('.detail').count()));
  await open('#examples');
  await page.focus('.grid button[tabindex="0"]');
  await page.keyboard.press('ArrowDown');
  const label = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  check('arrow keys move in the figure', /^Latin, Early Latin/.test(label), label);
  check('the figure is one tab stop', (await page.locator('.grid button[tabindex="0"]').count()) === 1);
  await open('#examples?adverb=haut&target=v');
  await page.click('text=Clear all');
  await settle();
  check('clearing brings back everything', (await total()) === all);

  // Going back returns to the open example and its place.
  await open('#examples?adverb=claro');
  await page.click('.more');
  const line = page.locator('li:nth-child(75) .line');
  await line.click();
  // Playwright may scroll before it clicks, so the place is read at the click itself.
  await page.evaluate(() => addEventListener('click', () => { window.placeAtClick = scrollY; }, { capture: true, once: true }));
  await page.click('.detail >> text=/^Profile of/');
  await settle();
  check('the profile opens at its top', (await page.evaluate(() => scrollY)) === 0 && await page.isVisible('h1.lemma'));
  const before = await page.evaluate(() => window.placeAtClick);
  await page.goBack();
  await settle();
  const after = await page.evaluate(() => scrollY);
  check('back returns to the open example', Math.abs(after - before) < 4 && await page.locator('li:nth-child(75) .detail').isVisible(), `${before} ${after}`);

  // A filter set far down the list starts the new list at its first line.
  await open('#examples');
  await page.evaluate(() => scrollTo(0, 1500));
  await settle();
  await page.locator('.facet', { hasText: 'Quantity' }).click();
  await settle();
  const top = await page.evaluate(() => [document.querySelector('.line').getBoundingClientRect().top, document.querySelector('.result-head').getBoundingClientRect().bottom]);
  check('a new selection starts at its first line', top[0] >= top[1] - 2 && top[0] < 500, top.join(' '));

  // One example has its own address, and the export links to it.
  await open('#examples?text=Fabla%20quedo');
  check('text search across annotated words', (await total()) === 1);
  const save = async (kind) => {
    await page.click('.menu summary');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click(`.menu >> text=${kind}`)]);
    return [file.suggestedFilename(), fs.readFileSync(await file.path(), 'utf8').split('\r\n')];
  };
  const [name, csv] = await save('CSV, comma separated');
  const link = csv[1].match(/^"[^"]+","([^"]+)"/)[1];
  check('the file is named after the selection', name === 'aaif-fabla-quedo.csv', name);
  const cells = (row, separator) => row.split(`"${separator}"`).length;
  check('every row of the export has all columns', cells(csv[1], ',') === csv[0].split(',').length, `${cells(csv[1], ',')} ${csv[0].split(',').length}`);
  const column = Object.fromEntries(csv[0].replace('\ufeff', '').split(',').map((k, i) => [k, csv[1].slice(1, -1).split('","')[i]]));
  check('the export names what it holds in words', column.adverb === 'quedo' && column.verb === 'Fabla' && column.corpus === 'Sp_AP_SH3' && /transitive|reflexive/.test(column.verb_type) && column.target.length > 1, JSON.stringify(column));
  const [, excel] = await save('Table for Excel');
  check('the table for Excel uses semicolons', cells(excel[1], ';') === excel[0].split(';').length);
  await page.goto('about:blank');
  await page.goto(link);
  await loaded();
  check('the link of an example opens it', (await total()) === 1 && (await page.textContent('.gloss')).includes('quedo'), link);
  await open('#examples?text=coeur');
  const heart = await total();
  await open('#examples?text=cœur');
  check('coeur and cœur find the same', heart > 100 && heart === await total(), heart);
  await open('#examples?verb=zzz');
  check('an impossible selection is explained', await page.locator('.work .notice').first().isVisible());

  await open('#examples?verb=parler&adverb=claro');
  const offers = page.locator('.notice .button');
  const offered = digits((await offers.first().textContent()).split(', ').at(-1));
  await offers.first().click();
  await settle();
  check('an empty result offers what remains without a condition', (await total()) === offered, offered);

  // No condition works unseen, and each can be removed by itself.
  await open('#examples?adverb=haut&pp=n&target=v,s&epoch=c18,c19&region=France');
  const labels = await page.locator('.chip').allTextContents();
  check('every active condition is named', ['haut', 'Not in a prepositional phrase', 'Modifies verb', 'Modifies verb and subject', '18th to 19th century', 'France'].every((l) => labels.includes(l)) && labels.length === 6, labels.join(' | '));
  await page.locator('.chip', { hasText: '18th to' }).click();
  await settle();
  check('a condition is removed by itself', !page.url().includes('epoch') && page.url().includes('pp=n'), page.url());
  check('the focus stays at the count', await page.evaluate(() => document.activeElement.tagName === 'H1'));
  await open('#examples?corpus=foo,spacdh&verb=Hablar');
  check('unknown values are reported, capitals corrected', await page.isVisible('.unknown') && (await page.inputValue('#slot-verb')) === 'hablar' && (await total()) > 0);
  await open('#examples');
  check('the report leaves with the next selection', !(await page.locator('.unknown').count()));

  // The text field follows the address and never pulls the reader back.
  await page.fill('#slot-text', 'voix');
  await page.waitForFunction(() => location.hash.includes('text=voix'));
  await page.goBack();
  await settle();
  check('back empties the text field', (await page.inputValue('#slot-text')) === '', await page.inputValue('#slot-text'));
  await page.fill('#slot-text', 'maison');
  await page.click('nav >> text=Corpora');
  await page.waitForTimeout(500);
  check('a waiting search does not pull back', page.url().includes('#corpora'), page.url());
  await open('#examples?text=eau');
  const parts = await total();
  await page.check('#whole');
  await settle();
  check('whole words find fewer', (await total()) < parts && (await total()) > 0);

  // The lists of words.
  await open('#examples');
  await page.focus('#slot-verb');
  await page.keyboard.type('parl');
  await page.keyboard.press('Tab');
  await settle();
  check('Tab takes the word and goes on to the next field', page.url().includes('verb=parler') && (await page.evaluate(() => document.activeElement.className === 'clear' || document.activeElement.id === 'slot-prep')), page.url());
  await page.fill('#slot-adverb', 'qqq');
  await page.focus('#slot-text');
  check('a word that is not in the list is named', (await page.textContent('.slot-adverb .slot-note')).includes('qqq'));

  // Opening an example leaves its line where it was, also with another one open above.
  await open('#examples?adverb=haut');
  await page.locator('.line').nth(1).click();
  await page.locator('.line').nth(3).scrollIntoViewIfNeeded();
  const place = () => page.evaluate(() => document.querySelectorAll('.line')[3].getBoundingClientRect().top);
  const above = await place();
  await page.locator('.line').nth(3).click();
  const box = await page.evaluate(() => { const r = document.querySelector('li.open').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; });
  check('the opened example is in view', box[0] > 90 && (box[1] <= box[2] || box[0] < 150), `${above} ${box.join(' ')}`);
  await page.locator('.more').click();
  check('more lines keep the open one and get the focus', await page.locator('li.open').count() === 1 && await page.evaluate(() => [...document.querySelectorAll('.line')].indexOf(document.activeElement)) === 60);

  // The comparison takes the selection along.
  await open('#examples?adverb=claro&region=Spain,España');
  await page.click('.result-head >> text=Compare corpora');
  await settle();
  const compared = await page.locator('.compare td.num').allTextContents();
  await page.click('text=Read these examples');
  await settle();
  check('the comparison counts the selection', compared.reduce((s, t) => s + digits(t), 0) === (await total()), compared.join(' '));

  // A condition on the compared category rests, the view says so and the examples have it again.
  await open('#examples?adverb=haut&target=s');
  const few = await total();
  await page.click('.result-head >> text=Compare corpora');
  await settle();
  const sum = async () => (await page.locator('.compare td.num').allTextContents()).reduce((s, t) => s + digits(t), 0);
  check('a selection is compared by a category it leaves open', !(await page.isChecked('input[name=category][value=target]')) && (await sum()) === few, await sum());
  await page.check('input[name=category][value=target]');
  await settle();
  check('a resting condition is named', (await sum()) > few && (await page.textContent('.work')).includes('“Modifies verb and subject” does not apply here'));
  await page.check('input[name=category][value=semantic]');
  await settle();
  check('the resting condition returns with another category', (await sum()) === few, await sum());
  await open('#compare?category=pp&pp=p');
  check('no second choice of phrases while phrases are compared', !(await page.locator('input[name=phrase]').count()));

  await open('#adverbs?language=French&lemma=zzz');
  check('an unknown adverb is reported', await page.isVisible('.work .notice'));
  await page.evaluate(() => { location.hash = '#examples?adverb=haut'; });
  await settle();
  await page.focus('.skip');
  await page.keyboard.press('Enter');
  check('the skip link keeps the selection', page.url().includes('adverb=haut'), page.url());
  check('the title names the selection', (await page.title()).startsWith('haut | Examples'), await page.title());

  // Every number of the profiles and of the comparison leads to as many examples.
  for (const hash of ['language=French&lemma=haut', 'language=Spanish&lemma=claro&by=form', 'language=Portuguese&lemma=muito&by=target', 'language=Latin&lemma=primus&by=semantic', 'language=Romanian', 'language=Italian']) {
    await open(`#adverbs?${hash}`);
    const bad = await page.evaluate(async () => {
      const { run } = await import('./js/data.js');
      const { readHash } = await import('./js/ui.js');
      const out = [];
      const count = (a) => run(readHash(a.getAttribute('href')).query).hits.length;
      for (const a of document.querySelectorAll('.timeline a.cell')) { const n = Number(a.getAttribute('aria-label').match(/: ([\d,]+) example/)[1].replace(/,/g, '')); if (count(a) !== n) out.push(a.getAttribute('aria-label')); }
      for (const a of document.querySelectorAll('.timeline a.row-label')) { let n = a.nextElementSibling; while (!n.classList.contains('num')) n = n.nextElementSibling; if (count(a) !== Number(n.textContent.replace(/,/g, ''))) out.push(a.textContent); }
      const all = document.querySelector('.result-head .button');
      if (count(all) !== Number(all.textContent.replace(/\D/g, ''))) out.push('all');
      return out;
    });
    check(`profile counts, ${hash}`, !bad.length, bad.slice(0, 3).join(' | '));
  }
  for (const category of ['target', 'semantic', 'structure', 'inflection', 'pp', 'modified', 'coordinated', 'reduplicated']) {
    for (const scope of ['all', 'outside', 'inside']) {
      await open(`#compare?category=${category}&scope=${scope}`);
      const bad = await page.evaluate(async () => {
        const { run } = await import('./js/data.js');
        const { readHash } = await import('./js/ui.js');
        const out = [];
        for (const a of document.querySelectorAll('a.heat')) {
          const n = Number(a.getAttribute('aria-label').match(/: ([\d,]+) of/)[1].replace(/,/g, ''));
          if (run(readHash(a.getAttribute('href')).query).hits.length !== n) out.push(a.getAttribute('aria-label'));
        }
        return out;
      });
      if (bad.length || scope === 'inside') check(`comparison counts, ${category} up to ${scope}`, !bad.length, bad[0]);
    }
  }
  await open('#target/outside');
  check('links of the earlier profile page still work', await page.isChecked('input[name=phrase][value=n]'));
  await open('#corpora?open=spacdh');
  check('a corpus shows its description and files', await page.isVisible('text=Bibliography in TEI') && (await page.textContent('h1')) === 'Spanish CDH');

  // A silence of the database says why it is silent.
  const step = async (name, fn) => { try { const [ok, detail] = [].concat(await fn()); check(name, ok, detail); } catch (error) { check(name, false, error.message.split('\n')[0]); } };
  const work = () => page.textContent('.work');
  const cellsIn = (corpus) => page.locator('.compare tr', { hasText: corpus }).locator('td').allTextContents();
  page.setDefaultTimeout(4000);
  await step('Examples says that a corpus never recorded doubling', async () => {
    await open('#examples?reduplicated=r&corpus=fradhaa');
    const text = await page.textContent('.work .notice:not([hidden])');
    return [text.includes('“Doubled” was never recorded in French dictionary.') && !/No example|Nothing in/.test(text), text];
  });
  await step('the figure tells never recorded from not found', async () => {
    await open('#examples?reduplicated=r');
    const text = await page.textContent('.matrix figcaption');
    return [/“Doubled” was never recorded in [^.]*French dictionary/.test(text), text];
  });
  await step('Compare says that a corpus never recorded doubling', async () => {
    await open('#compare?reduplicated=r');
    return [/“Doubled” was never recorded in [^.]*French dictionary/.test(await work()), await page.locator('.note').allTextContents()];
  });
  await step('Adverbs says that a corpus never recorded the meaning', async () => {
    await open('#adverbs?language=French&lemma=haut&by=semantic');
    return [(await work()).includes('“Type of meaning” was never recorded in French dictionary'), ''];
  });
  await step('a value that the corpus uses is not called unrecorded', async () => {
    await open('#compare?adverb=claro&category=target');
    const row = await cellsIn('Spanish CORDIAM');
    return [row.length > 3 && !row.includes('not recorded'), row.join()];
  });
  await step('an accent written as its own character is found', async () => {
    await open('#examples?text=dépasser');
    const [n, marks] = [await total(), await page.locator('.line mark').allTextContents()];
    return [n === 5 && marks.every((m) => m.normalize('NFC').startsWith('dépasser')), `${n} ${marks.slice(0, 3)}`];
  });
  await step('an unclear code is named as such', async () => {
    await open('#examples?modified=_odd');
    return [/unclear code/i.test(await page.textContent('.chip')), await page.textContent('.chip')];
  });

  // Several words in one field are read as the fields they belong to.
  for (const [slot, typed, wanted] of [['adverb', 'de veras', /prep=de&adverb=vero|adverb=vero&.*prep=de/], ['adverb', 'de novo', /prep=de/], ['verb', 'filer doux', /verb=filer/]]) {
    await step(`“${typed}” in the field ${slot} fills the fields that fit`, async () => {
      await open('#examples');
      await page.fill(`#slot-${slot}`, typed);
      const offer = await page.textContent(`#list-${slot} li`);
      await page.keyboard.press('Enter');
      await settle();
      return [wanted.test(page.url()) && (await total()) === digits(offer), `${offer} ${page.url()}`];
    });
  }
  await step('several readings are offered and none is taken unasked', async () => {
    await open('#examples');
    await page.fill('#slot-verb', 'sobre');
    await page.focus('#slot-text');
    await settle();
    const taken = page.url().includes('sobre');
    await page.locator('.slot-verb .slot-note button').first().click();
    await settle();
    return [!taken && page.url().includes('prep=sobre'), page.url()];
  });

  // Years in doubt and other things to know before counting.
  await step('a doubtful year is marked and explained', async () => {
    await open('#examples?corpus=fradhaa&epoch=c11&order=year');
    const years = await page.locator('.line .when').allTextContents();
    return [years.length > 0 && years.every((y) => y.endsWith('?')) && (await page.textContent('.remarks')).includes('question mark'), years.slice(0, 3).join()];
  });
  await step('a period of doubtful years looks different and says so', async () => {
    const cell = page.locator('.grid button.cell', { has: page.locator('.doubt') }).first();
    return [/with a doubtful year$/.test(await cell.getAttribute('aria-label')), ''];
  });
  await step('a second verb in the example is named', async () => {
    await open('#examples?verb=vender&adverb=barato');
    return [(await page.textContent('.remarks')).includes('In 5 of 15 examples there is another verb'), await page.textContent('.remarks')];
  });
  await step('spoken, written and report are three filters', async () => {
    await open('#examples?corpus=ptapmdeg');
    const names = await page.locator('.facets', { hasText: 'Kind of text' }).locator('.facet:not([hidden])').allTextContents();
    return [names.join() === 'Spoken4,801,Written1,214,Report of an interviewer252', names.join()];
  });
  await step('two filters carry their caution', async () => {
    await open('#examples');
    const small = await page.locator('.facet small').allTextContents();
    return [small.length === 2 && small.join().includes('masculine singular'), small.join()];
  });
  await step('the region of a line is not cut', async () => {
    await open('#examples?corpus=spapcordiam,spacdh');
    const cut = await page.evaluate(() => [...document.querySelectorAll('.line .lang')].filter((e) => e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis').length);
    return [cut === 0, cut];
  });

  // Whatever a text field shows is applied, however fast the next field is filled.
  await step('two text fields filled quickly are both applied', async () => {
    await open('#examples');
    await page.evaluate(async () => {
      const type = (id, text) => { const f = document.getElementById(id); f.focus(); f.value = text; f.dispatchEvent(new Event('input', { bubbles: true })); };
      type('slot-text', 'amour');
      await new Promise((r) => { setTimeout(r, 60); });
      type('slot-source', 'Ronsard');
    });
    await page.waitForTimeout(700);
    return [/text=amour/.test(page.url()) && /source=Ronsard/.test(page.url()) && (await page.inputValue('#slot-source')) === 'Ronsard', page.url()];
  });
  await step('a single key does nothing outside a field', async () => {
    await open('#examples');
    await page.focus('.line');
    await page.keyboard.press('/');
    return [await page.evaluate(() => document.activeElement.classList.contains('line')), ''];
  });

  // The focus stays with what was used, and every change is announced.
  const heard = () => page.textContent('#announcer');
  await step('the language list keeps the focus and the change is announced', async () => {
    await open('#adverbs?language=French');
    await page.focus('.lemma-side select');
    await page.selectOption('.lemma-side select', 'Latin');
    await settle();
    return [await page.evaluate(() => document.activeElement.tagName === 'SELECT') && (await heard()).startsWith('Latin'), await heard()];
  });
  await step('the grouping keeps the focus and the change is announced', async () => {
    await page.focus('.segmented [data-value=form]');
    await page.keyboard.press('Enter');
    await settle();
    return [await page.evaluate(() => document.activeElement.dataset.value === 'form') && (await heard()).endsWith('Written form'), await heard()];
  });
  await step('a condition removed in Compare moves the focus to the title', async () => {
    await open('#compare?adverb=claro&region=España');
    await page.locator('.chip', { hasText: 'Spain' }).focus();
    await page.keyboard.press('Enter');
    await settle();
    return [await page.evaluate(() => document.activeElement.tagName === 'H1') && /examples in \d+ corpora/.test(await heard()), await heard()];
  });

  // The export can be filtered like the view, and no cell starts a formula.
  await step('the export has year, period and kind of text', async () => {
    await open('#examples?verb=vender&adverb=barato&order=year');
    const [, rows] = await save('CSV, comma separated');
    const heads = rows[0].split(',');
    const first = rows[1].slice(1, -1).split('","');
    const value = (key) => first[heads.indexOf(key)];
    return [value('year') === '1529' && value('period') === '16th century' && heads.includes('kind_of_text') && heads.includes('year_in_doubt'), rows[0]];
  });
  await step('no cell of the table for Excel starts a formula', async () => {
    // One verb of the dictionary is written "@armé".
    await open('#examples?corpus=fradhaa&verb=armer');
    const [, rows] = await save('Table for Excel');
    const bad = rows.slice(1).flatMap((r) => r.slice(1, -1).split('";"')).filter((c) => /^[-=+@]/.test(c));
    return [!bad.length && rows.some((r) => r.includes('" @armé"')), bad.slice(0, 3).join(' | ')];
  });
  await step('on a phone and after zooming order, export and comparison stay in view', async () => {
    await open('#examples?adverb=claro');
    const hidden = [];
    for (const [width, height] of [[640, 360], [360, 740]]) {
      await page.setViewportSize({ width, height });
      hidden.push(...await page.evaluate(() => ['#order', '.menu summary', '.tools a.button'].filter((s) => !document.querySelector(s).checkVisibility())));
    }
    return [!hidden.length, hidden.join()];
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  page.setDefaultTimeout(20000);

  // Every view at five widths: nothing wider than the screen, no broken rule of accessibility.
  await page.evaluate(fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'));
  for (const hash of ['#examples?adverb=claro', '#adverbs', '#compare', '#corpora?open=ltpaaif', '#model']) {
    for (const width of [1280, 1024, 768, 640, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await open(hash);
      if (hash.startsWith('#examples')) { await page.locator('.line').first().click(); await page.waitForTimeout(250); }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(`${hash} fits ${width} px`, wide <= 0, wide);
      if (hash.startsWith('#examples')) {
        // Every dot has to stand below the name of its period, whatever the number of periods.
        const shifted = await page.evaluate(() => {
          const middle = (e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
          const heads = [...document.querySelectorAll('.grid .col')];
          if (new Set(heads.map((e) => Math.round(e.getBoundingClientRect().bottom))).size > 1) return 'names in two rows';
          return [...document.querySelectorAll('.grid .cell')].filter((c, i) => c.checkVisibility() && Math.abs(middle(c) - middle(heads[i % heads.length])) > 2).length;
        });
        check(`every dot stands below its period at ${width} px`, shifted === 0, shifted);
      }
      if (width === 1280 || width === 360) {
        const rules = await page.evaluate(() => axe.run(document, { resultTypes: ['violations'], rules: { 'target-size': { enabled: true } } }).then((r) => r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`)));
        check(`${hash} accessibility at ${width} px`, !rules.length, rules.join(' | '));
      }
      if (hash === '#adverbs') check(`the language can be chosen at ${width} px`, await page.isVisible('.lemma-side select'));
      if (hash.startsWith('#examples')) await page.keyboard.press('Escape');
    }
  }

  // Phone: every filter of the desktop can be reached.
  await open('#examples');
  await page.click('.filter-toggle');
  const reachable = await page.evaluate(() => ['#slot-prep', '#slot-text', '#slot-source', '.matrix', '#order', '.facet', '.menu'].filter((s) => !document.querySelector(s).checkVisibility()));
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('the filters fit the phone', over <= 0, over);
  check('phone reaches every filter', !reachable.length, reachable.join(' '));
  await page.locator('.facet', { hasText: 'Quantity' }).click();
  await settle();
  const n = await total();
  await page.click('.filter-toggle');
  check('phone filter leads to the lines', n < all && await page.locator('.line').first().isVisible(), n);

  // The start view is readable before the texts have arrived, and the export waits for them.
  const slowPage = await context.newPage();
  let release;
  const held = new Promise((r) => { release = r; });
  await slowPage.route(/text-(?!start)/, async (route) => { await held; await route.continue(); });
  await slowPage.goto(base);
  await slowPage.waitForSelector('.line');
  check('the first lines stand before all texts are loaded', (await slowPage.locator('.line').count()) === 60 && !(await slowPage.locator('.line .pending').count()));
  check('the export waits for the texts', !(await slowPage.isVisible('.menu')));
  // A link can open the comparison before the texts are there. It waits for them and then counts.
  slowPage.setDefaultTimeout(5000);
  await slowPage.evaluate(() => { location.hash = '#compare?text=voix'; });
  await step('Compare says that it still searches', async () => { const text = await slowPage.textContent('.work'); return [text.includes('Searching the texts') && !/No example|Nothing found/.test(text), text]; });
  release();
  await step('Compare counts the words when the texts are there', async () => {
    await slowPage.waitForSelector('.compare');
    const count = (corpus) => slowPage.locator('.compare tr', { hasText: corpus }).locator('td').last().textContent();
    const rows = [await count('French dictionary'), await count('French web')];
    return [rows.join() === '368,105', rows.join()];
  });
  await slowPage.evaluate(() => { location.hash = '#examples'; });
  await slowPage.waitForSelector('.menu:not([hidden])');
  await slowPage.close();

  // A server drops single requests. One failure passes unseen, a lasting one is named and can be repeated.
  const lossy = await context.newPage();
  let refusals = 1;
  await lossy.route('**/text-fraweb.json.gz', (route) => (refusals-- > 0 ? route.abort() : route.continue()));
  await lossy.goto(base);
  await lossy.waitForSelector('.menu:not([hidden])', { timeout: 15000 });
  check('a single lost request is repeated without a message', !(await lossy.locator('.trouble').count()));
  refusals = Infinity;
  await lossy.reload();
  await lossy.waitForSelector('.trouble', { timeout: 15000 });
  check('missing texts are named', (await lossy.textContent('.trouble')).includes('French web'), await lossy.textContent('.trouble'));
  check('no line waits for a text that will not come', !(await lossy.locator('.line', { hasText: 'loading' }).count()));
  check('the counts are complete without the texts', digits(await lossy.textContent('.result-head h1')) === all);
  await lossy.evaluate(() => { location.hash = '#model'; });
  await lossy.waitForSelector('.trouble');
  await lossy.evaluate(() => { location.hash = '#adverbs?language=French&by=target'; });
  await lossy.waitForSelector('.timeline');
  await lossy.evaluate(() => { location.hash = '#examples'; });
  await lossy.waitForSelector('.trouble');
  // A corpus that could not be searched is not called empty.
  lossy.setDefaultTimeout(5000);
  for (const view of ['examples', 'compare']) {
    await step(`${view} names the corpus that was not searched`, async () => {
      await lossy.evaluate((v) => { location.hash = `#${v}?text=voix`; }, view);
      await lossy.waitForTimeout(400);
      const text = await lossy.textContent('.work');
      return [/Not searched, because the texts could not be loaded: French web/.test(text) && !/Nothing found in[^.]*French web|filters are complete/.test(text), text.slice(0, 200)];
    });
  }
  await step('the focus stays at "Try again" when it fails once more', async () => {
    await lossy.focus('.trouble button');
    await lossy.keyboard.press('Enter');
    await lossy.waitForTimeout(2500);
    return [await lossy.evaluate(() => document.activeElement.textContent === 'Try again'), await lossy.evaluate(() => document.activeElement.outerHTML.slice(0, 80))];
  });
  lossy.setDefaultTimeout(20000);
  await lossy.evaluate(() => { location.hash = '#examples'; });
  await lossy.waitForSelector('.trouble');
  refusals = 0;
  await lossy.click('.trouble button');
  await lossy.waitForSelector('.menu:not([hidden])', { timeout: 15000 });
  check('trying again brings the texts and removes the message', !(await lossy.locator('.trouble, .line .pending').count()));
  await lossy.close();

  // Without JavaScript the page says where the texts and the data are, and nothing seems to load.
  const plain = await browser.newContext({ javaScriptEnabled: false });
  const bare = await plain.newPage();
  await bare.goto(base);
  check('without JavaScript the page leads to the texts', await bare.isVisible('.without-script a') && !(await bare.isVisible('main > .notice')));
  await plain.close();

  // A finger that moves over the suggestions scrolls them and selects nothing.
  if (engine === 'chromium') {
    const touch = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
    const phone = await touch.newPage();
    await phone.goto(base);
    await phone.waitForSelector('.line');
    await phone.tap('#slot-verb');
    const spot = await phone.locator('#list-verb li').nth(4).boundingBox();
    const cdp = await touch.newCDPSession(phone);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: spot.x + 20, y: spot.y }] });
    for (let k = 1; k < 8; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: spot.x + 20, y: spot.y - 12 * k }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await phone.waitForTimeout(200);
    check('a swipe over the list selects nothing', !phone.url().includes('verb='), phone.url());
    // The browser takes the first tap after a swipe as the end of the movement, so the tap gets a fresh page.
    await phone.reload();
    await phone.waitForSelector('.line');
    await phone.tap('#slot-verb');
    await phone.locator('#list-verb li').nth(6).tap();
    await phone.waitForTimeout(200);
    check('a tap selects', phone.url().includes('verb='), phone.url());
    await touch.close();
  }

  check('no error and no request to another server', !problems.length, [...new Set(problems)].slice(0, 3).join(' | '));
  await browser.close();
  console.log(`${failed ? 'FEHLER' : 'OK'} ${engine}, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(`FEHLER ${engine} stopped: ${error.message}`); process.exit(1); });
