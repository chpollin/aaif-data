// Drives the search interface in a real browser and compares every promise it makes with what follows.
// Usage: node tests/explorer_ui.cjs <chromium|firefox|webkit> <address of explorer/>
// Needs playwright, and axe-core for the accessibility rules, through NODE_PATH.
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
  page.setDefaultTimeout(5000);
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => !r.url().startsWith(new URL(base).origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && problems.push(`external ${r.url()}`));

  const settle = () => page.waitForTimeout(120);
  const open = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await settle(); };
  const total = async () => digits(await page.textContent('.result-head h2'));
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
    const base = [{}, { adverb: 'haut' }, { corpus: ['ptapmdeg'] }, { epoch: ['c19'], target: ['v'] }, { prep: 'a', semantic: ['t'] }, { text: 'coeur' }, { adverb: 'haut', form: 'haute' }, { example: 'spapsh3-3' }];
    for (const query of base) {
      const { hits, counts } = run(query);
      if (new Set(hits).size !== hits.length) bad.push('duplicate');
      for (const key of CATEGORY_KEYS) {
        for (const [value, n] of Object.entries(counts[key])) {
          const got = run({ ...query, example: '', [key]: [value] }).hits.length;
          if (got !== n) bad.push(`${JSON.stringify(query)} ${key}=${value}: ${n} promised, ${got} found`);
        }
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
  await page.keyboard.press('/');
  await page.keyboard.type('haute');
  await page.keyboard.press('Enter');
  await settle();
  check('typing the form haute selects haut', /adverb=haut(&|$)/.test(page.url()), page.url());
  await page.focus('#slot-verb');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await settle();
  const verb = await page.inputValue('#slot-verb');
  check('first verb of the list is taken', verb === 'parler', verb);
  await page.focus('.line');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  check('Enter opens the second line', await page.locator('li:nth-child(2) .detail .gloss').isVisible());
  await page.keyboard.press('Escape');
  check('Escape closes it', !(await page.locator('.detail').count()));
  await page.focus('.grid button[tabindex="0"]');
  await page.keyboard.press('ArrowDown');
  const label = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  check('arrow keys move in the figure', /^Latin, Early Latin/.test(label), label);
  check('the figure is one tab stop', (await page.locator('.grid button[tabindex="0"]').count()) === 1);
  await page.click('text=Clear all filters');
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
  check('a new selection starts at its first line', top[0] >= top[1] - 2 && top[0] < 400, top.join(' '));

  // One example has its own address, and the export links to it.
  await open('#examples?text=Fabla%20quedo');
  check('text search across annotated words', (await total()) === 1);
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('text=Export as CSV')]);
  const csv = fs.readFileSync(await file.path(), 'utf8').split('\r\n');
  const link = csv[1].match(/^"([^"]+)"/)[1];
  await page.goto('about:blank');
  await page.goto(link);
  await loaded();
  check('the link of an example opens it', (await total()) === 1 && (await page.textContent('.gloss')).includes('quedo'), link);
  await open('#examples?text=coeur');
  const heart = await total();
  await open('#examples?text=cœur');
  check('coeur and cœur find the same', heart > 100 && heart === await total(), heart);
  await open('#examples?verb=zzz');
  check('an impossible selection is explained', await page.locator('.work .notice').isVisible());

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
      const all = document.querySelector('.title-row .button');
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
        for (const a of document.querySelectorAll('a.share')) {
          const n = Number(a.getAttribute('aria-label').match(/: ([\d,]+) of/)[1].replace(/,/g, ''));
          if (run(readHash(a.getAttribute('href')).query).hits.length !== n) out.push(a.getAttribute('aria-label'));
        }
        return out;
      });
      if (bad.length || scope === 'inside') check(`comparison counts, ${category} up to ${scope}`, !bad.length, bad[0]);
    }
  }
  await open('#target/outside');
  check('links of the earlier profile page still work', await page.isChecked('input[value=outside]'));
  await open('#corpora?open=spacdh');
  check('a corpus shows its description and files', await page.isVisible('text=Download bibliography, TEI'));

  // Every view at three widths: nothing wider than the screen, no broken rule of accessibility.
  let axe = null;
  try { axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { console.log('       axe-core is missing, accessibility rules not checked'); }
  if (axe) await page.evaluate(axe);
  for (const hash of ['#examples?adverb=claro', '#adverbs', '#compare', '#corpora?open=ltpaaif', '#model']) {
    for (const width of [1280, 640, 360]) {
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
          return [...document.querySelectorAll('.grid .cell')].filter((c, i) => Math.abs(middle(c) - middle(heads[i % heads.length])) > 2).length;
        });
        check(`every dot stands below its period at ${width} px`, shifted === 0, shifted);
      }
      if (axe && width !== 640) {
        const rules = await page.evaluate(() => axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`)));
        check(`${hash} accessibility at ${width} px`, !rules.length, rules.join(' | '));
      }
      if (hash.startsWith('#examples')) await page.keyboard.press('Escape');
    }
  }

  // Phone: every filter of the desktop can be reached.
  await open('#examples');
  await page.click('.filter-toggle');
  const reachable = await page.evaluate(() => ['#slot-prep', '#slot-text', '.matrix', '#order', '.facet'].filter((s) => !document.querySelector(s).checkVisibility()));
  check('phone reaches every filter', !reachable.length, reachable.join(' '));
  await page.locator('.facet', { hasText: 'Quantity' }).click();
  await settle();
  const n = await total();
  await page.click('.filter-toggle');
  check('phone filter leads to the lines', n < all && await page.locator('.line').first().isVisible(), n);

  check('no error and no request to another server', !problems.length, [...new Set(problems)].slice(0, 3).join(' | '));
  await browser.close();
  console.log(`${failed ? 'FEHLER' : 'OK'} ${engine}, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(`FEHLER ${engine} stopped: ${error.message}`); process.exit(1); });
