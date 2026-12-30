// Asks the interface the questions of the evaluation that have a computable answer (knowledge/testing.md).
// The answers were counted from the TEI, so a change of the data or of the filters shows here.
// Usage: node tests/explorer_questions.cjs <address of explorer/>, needs playwright through NODE_PATH.
const { chromium } = require('playwright');

const base = process.argv[2] ?? 'http://127.0.0.1:8000/';
// [question, address, examples, year of the oldest]
const QUESTIONS = [
  ['1 vender barato', 'verb=vender&adverb=barato', 15, '1529'],
  ['2 parler clair, dictionary', 'verb=parler&adverb=clair&corpus=fradhaa', 35],
  ['2 parler clair, web', 'verb=parler&adverb=clair&corpus=fraweb', 4],
  ['2 parlare chiaro', 'verb=parlare&adverb=chiaro&corpus=itaaaif', 9],
  ['2 hablar claro, CDH', 'verb=hablar&adverb=claro&corpus=spacdh', 91],
  ['2 hablar claro, CORDIAM', 'verb=hablar&adverb=claro&corpus=spapcordiam', 5],
  ['2 hablar claro, Sintaxis', 'verb=hablar&adverb=claro&corpus=spapsh3', 7],
  ['3 costar caro', 'verb=costar&adverb=caro', 103],
  ['3 costar caro, uninflected', 'verb=costar&adverb=caro&inflection=u', 82],
  ['4 vivre libre, dictionary, verb and subject', 'verb=vivre&adverb=libre&corpus=fradhaa&target=s', 6],
  ['4 vivre libre, dictionary, verb', 'verb=vivre&adverb=libre&corpus=fradhaa&target=v', 40],
  ['4 vivre libre, web, verb and subject', 'verb=vivre&adverb=libre&corpus=fraweb&target=s', 4],
  ['4 vivir libre, verb and subject', 'verb=vivir&adverb=libre&corpus=spacdh&target=s', 9],
  ['4 vivir libre, verb', 'verb=vivir&adverb=libre&corpus=spacdh&target=v', 4],
  ['5 de veras', 'prep=de&adverb=vero&corpus=spapcordiam', 46, '1550'],
  ['5 de veras, before 1601', 'prep=de&adverb=vero&corpus=spapcordiam&epoch=c16', 24],
  ['5 de veras, itself modified', 'prep=de&adverb=vero&corpus=spapcordiam&modified=m', 23],
  ['6 filer doux', 'verb=filer&adverb=doux', 19, '1577'],
  ['8 fort, 17th century', 'adverb=fort&corpus=fradhaa&epoch=c17', 103],
  ['8 fort, 18th century', 'adverb=fort&corpus=fradhaa&epoch=c18', 72],
  ['8 fort, 19th century', 'adverb=fort&corpus=fradhaa&epoch=c19', 155],
  ['8 fort, 20th century', 'adverb=fort&corpus=fradhaa&epoch=c20', 178],
  ['9 de novo, spoken', 'prep=de&adverb=novo&corpus=ptapmdeg&kind=spoken', 112],
  ['9 de novo, written', 'prep=de&adverb=novo&corpus=ptapmdeg&kind=written', 19],
  ['9 de novo, reports', 'prep=de&adverb=novo&corpus=ptapmdeg&kind=report', 1],
  ['9 novamente, spoken', 'adverb=novo&form=novamente&corpus=ptapmdeg&kind=spoken', 30],
  ['9 novamente, written', 'adverb=novo&form=novamente&corpus=ptapmdeg&kind=written', 13],
  ['9 novamente, reports', 'adverb=novo&form=novamente&corpus=ptapmdeg&kind=report', 6],
  ['10 doubled, web', 'reduplicated=r&corpus=fraweb', 58],
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  let failed = 0;
  const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? 'OK    ' : 'FEHLER'} question ${name}${ok ? '' : ` | ${detail}`}`); };
  await page.goto(base);
  await page.waitForSelector('.line');
  const open = async (query) => { await page.evaluate((q) => { location.hash = `#examples?order=year&${q}`; }, query); await page.waitForTimeout(80); };
  for (const [name, query, wanted, oldest] of QUESTIONS) {
    await open(query);
    const n = Number((await page.textContent('.result-head h1')).replace(/\D/g, ''));
    const ignored = await page.locator('.unknown').count();
    check(name, n === wanted && !ignored, `${n} instead of ${wanted}`);
    if (oldest) { const year = await page.locator('.line .when').first().textContent(); check(`${name}, oldest`, year === oldest, `${year} instead of ${oldest}`); }
  }
  await open('reduplicated=r&corpus=fradhaa');
  const text = await page.textContent('.work .notice:not([hidden])');
  check('10 doubled, dictionary, never recorded', text.includes('never recorded in French dictionary'), text);
  await browser.close();
  console.log(`${failed ? 'FEHLER' : 'OK'} ${QUESTIONS.length} addresses, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(`FEHLER stopped: ${error.message}`); process.exit(1); });
