async page => {
  const BASE = (globalThis.BASE_URL || 'http://localhost:8765/');
  const res = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const vw = page.viewportSize();
  await page.goto(BASE);
  await page.evaluate(() => {
    const items = Array.from({ length: 64 }, (_, k) => ({ id: 'q' + k, q: 'Question ' + k, a: 'A' + k, tags: [] }));
    localStorage.clear();
    localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['s0'], known: ['s0'], done: { q0: 1, q1: 1, q2: 1, q3: 1 }, rev: { q5: 1, q6: 1 } }, secs: { s0: { id: 's0', name: 'S0', u: 1, topics: [{ id: 't0', name: 'T0', items }] } }, dirty: {} }));
    localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode', rv: { scope: 'all', pick: 'todo', shuffle: false } }));
  });
  await page.goto(BASE + '#revise'); await page.reload(); await page.waitForTimeout(400);
  const startTxt = () => page.locator('[data-act="rvstart"]').innerText();
  check('old saved settings → size defaults to All', (await page.locator('[data-act="rvsize"][aria-pressed="true"]').innerText()) === 'All');
  check('All → start with 60', (await startTxt()) === 'Start with 60 questions', await startTxt());
  check('four size chips 10/20/50/All', (await page.locator('[data-act="rvsize"]').allInnerTexts()).join() === '10,20,50,All');
  await page.locator('[data-act="rvsize"][data-n="20"]').click(); await page.waitForTimeout(150);
  check('pick 20 → start with 20', (await startTxt()) === 'Start with 20 questions');
  check('"of 60 matching" hint', (await page.locator('.rv-of').innerText()) === 'of 60 matching');
  check('20 pressed, focus kept', await page.evaluate(() => document.activeElement.dataset.n === '20' && document.activeElement.getAttribute('aria-pressed') === 'true'));
  check('size saved', await page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-ui-v1')).rv.size === 20));
  await page.selectOption('#rv_pick', 'flag'); await page.waitForTimeout(150);
  check('changing "Which" keeps size', await page.evaluate(() => ui.rv.size === 20));
  check('fewer than size → start with all 2, no hint', (await startTxt()) === 'Start with 2 questions' && (await page.locator('.rv-of').count()) === 0);
  await page.selectOption('#rv_pick', 'todo'); await page.locator('#rv_shuffle').check(); await page.waitForTimeout(150);
  await page.reload(); await page.waitForTimeout(300);
  check('size survives reload', (await startTxt()) === 'Start with 20 questions');
  await page.locator('[data-act="rvstart"]').click(); await page.waitForTimeout(200);
  check('round queue = 20, top says "of 20"', (await page.evaluate(() => rv.queue.length)) === 20 && (await page.locator('.rvtop').innerText()).includes('of 20'));
  check('shuffled queue only has not-done questions', await page.evaluate(() => rv.queue.every(id => !isDone(id)) && new Set(rv.queue).size === 20));
  for (let k = 0; k < 20; k++) { await page.keyboard.press('Space'); await page.keyboard.press('2'); await page.waitForTimeout(30); }
  await page.waitForTimeout(200);
  check('finished after 20 with 20 got', (await page.locator('.stat b').first().innerText()) === '20');
  check('next round counts 40 left', (await startTxt()) === 'Start with 20 questions' && (await page.locator('.rv-of').innerText()) === 'of 40 matching');
  await page.locator('[data-act="rvsize"][data-n="50"]').click(); await page.waitForTimeout(150);
  check('50 > 40 matching → 40', (await startTxt()) === 'Start with 40 questions');
  // unshuffled 10 takes the first 10 in order
  await page.locator('[data-act="rvsize"][data-n="10"]').click(); await page.locator('#rv_shuffle').uncheck(); await page.waitForTimeout(150);
  await page.locator('[data-act="rvstart"]').click(); await page.waitForTimeout(150);
  const q = await page.evaluate(() => rv.queue);
  const exp = await page.evaluate(() => rvPool(rvOpts()).slice(0, 10));
  check('unshuffled 10 = first 10 in order', JSON.stringify(q) === JSON.stringify(exp));
  await page.locator('[data-act="rvend"]').click(); await page.waitForTimeout(150);
  // bad stored value
  await page.evaluate(() => { const u = JSON.parse(localStorage.getItem('prep-tracker-ui-v1')); u.rv.size = 7; localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); });
  await page.reload(); await page.waitForTimeout(300);
  check('invalid stored size → All', (await page.locator('[data-act="rvsize"][aria-pressed="true"]').innerText()) === 'All');
  check('no h-overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const chipH = await page.locator('[data-act="rvsize"]').first().evaluate(e => e.getBoundingClientRect().height);
  check('chip tap height ≥ 40', chipH >= 40, String(chipH));
  await page.screenshot({ path: '/tmp/prep-tracker-shots/round-' + vw.width + '.png', fullPage: true });
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `[${vw.width}] ${res.length - f.length}/${res.length}\n` + res.join('\n');
}
