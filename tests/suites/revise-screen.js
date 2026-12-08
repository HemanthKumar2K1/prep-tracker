async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !(m.location().url || '').endsWith('favicon.ico')) errors.push(m.text()); });
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const open = async (hash, ui = {}) => { await page.goto(BASE + hash); await page.waitForTimeout(60); await page.evaluate(u => localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(Object.assign({ theme: 'neetcode', mobileEnhanced: true }, u))), ui); await page.reload(); await page.waitForTimeout(350); };
  const box = s => page.locator(s).first().boundingBox();
  await page.goto(BASE);
  await page.evaluate(() => {
    const mk = (id, q) => ({ id, q, a: 'Answer for ' + q, tags: [] });
    const secs = {}, order = [];
    [['sb', 'Spring Boot', 12], ['jc', 'Java Core', 8]].forEach(([id, name, n]) => { order.push(id); secs[id] = { id, name, u: 1, topics: [{ id: id + 't', name: 'Core', items: Array.from({ length: n }, (_, k) => mk(id + k, name + ' q' + k)) }] }; });
    localStorage.clear();
    localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order, known: order, done: { sb0: 1, sb1: 1 }, rev: { jc2: 1 } }, secs, dirty: {} }));
  });
  // header frame is identical across views
  for (const w of [1440, 1200]) {
    await page.setViewportSize({ width: w, height: 900 });
    const rows = [];
    for (const h of ['#sec-sb', '#revise', '#data']) { await open(h); rows.push(await page.evaluate(() => ['.top', '.top .brand', '.top .views', '.top .overall'].map(s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(','); }).join('|'))); }
    check(`${w}px: header identical on Study, Revise, Storage`, new Set(rows).size === 1);
  }
  // Revise: centred column, not stretched
  await page.setViewportSize({ width: 1440, height: 900 });
  await open('#revise');
  let lay = await box('#main > .layout');
  check('Revise column ≤ 780px and centred', lay.width <= 781 && Math.abs(lay.x - (1440 - lay.x - lay.width)) < 2, JSON.stringify(lay));
  check('Revise selects side by side', await page.evaluate(() => { const a = document.querySelector('#rv_scope').getBoundingClientRect(), b = document.querySelector('#rv_pick').getBoundingClientRect(); return Math.abs(a.top - b.top) < 2 && a.right < b.left && a.width < 400; }));
  check('Revise stats: 18 not done · 1 starred · 2 done · N with notes', /^18 not done 1 starred 2 done \d+ with notes \d+ due$/.test((await page.locator('.rv-stats').innerText()).replace(/\s+/g, ' ').trim()));
  // a round
  await page.locator('[data-act="rvstart"]').click();
  lay = await box('#main > .layout');
  check('flashcard column centred ≤ 780px', lay.width <= 781);
  check('Show answer + Skip side by side, Show answer wider', await page.evaluate(() => { const a = document.querySelector('[data-act=rvshow]').getBoundingClientRect(), b = document.querySelector('[data-act=rvskip]').getBoundingClientRect(); return Math.abs(a.top - b.top) < 2 && a.width > b.width * 1.5; }));
  check('keyboard hints rendered as keys', await page.locator('.kbd kbd').count() === 2);
  check('question title is prominent (≥ 22px)', await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#main[data-v=revise] .card > h2')).fontSize) >= 22));
  await page.keyboard.press('Space');
  check('Space shows the answer', await page.locator('[data-act="rvgot"]').isVisible());
  const q = await page.evaluate(() => rv.queue[rv.pos]);
  await page.keyboard.press('2');
  check('2 = Got it marks the question done', await page.evaluate(id => isDone(id), q));
  await page.locator('[data-act="rvend"]').click(); await page.waitForTimeout(200);
  check('ending the round shows the summary and updated stats', (await page.locator('#main h2').first().innerText()).includes('Round finished') && (await page.locator('.rv-stats').innerText()).includes('3'));
  // Page width setting controls the column
  await open('#data', { w: 'narrow' }); const narrow = (await box('#main > .layout')).width;
  await open('#data', { w: 'wide' }); const wide = (await box('#main > .layout')).width;
  await open('#data', { w: 'full' }); const full = (await box('#main > .layout')).width;
  check('Storage width follows Page width (narrow < wide < full)', narrow <= 641 && Math.abs(wide - 880) < 2 && full > wide, [narrow, wide, full].join('/'));
  await open('#data');
  check('Storage GitHub form in two columns, token full width', await page.evaluate(() => { const o = document.querySelector('#gh_owner').getBoundingClientRect(), r = document.querySelector('#gh_repo').getBoundingClientRect(), t = document.querySelector('#gh_token').getBoundingClientRect(); return Math.abs(o.top - r.top) < 2 && t.width > o.width * 1.8; }));
  check('"Forget token" set apart at the right', await page.evaluate(() => { const f = document.querySelector('[data-act=ghforget]').getBoundingClientRect(), n = document.querySelector('[data-act=ghflush]').getBoundingClientRect(), c = document.querySelector('[data-act=ghforget]').closest('.card').getBoundingClientRect(); return f.left - n.right > 100 && c.right - f.right < 30; }));
  // smaller screens unchanged in spirit, nothing overflows
  for (const [w, h] of [[1024, 800], [768, 900], [375, 812], [360, 740]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const hash of ['#revise', '#data']) { await open(hash); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); check(`${w}px ${hash}: no sideways scroll`, over <= 0, over + 'px'); }
  }
  await page.setViewportSize({ width: 375, height: 812 }); await open('#revise');
  check('phone: selects stack (one per row)', await page.evaluate(() => { const a = document.querySelector('#rv_scope').getBoundingClientRect(), b = document.querySelector('#rv_pick').getBoundingClientRect(); return b.top > a.bottom; }));
  await page.locator('[data-act="rvstart"]').click(); await page.locator('[data-act="rvshow"]').click();
  check('phone: Revise again / Got it visible above the tab bar', await page.evaluate(() => { const g = document.querySelector('[data-act=rvgot]').getBoundingClientRect(); return g.bottom <= innerHeight && g.top > 0; }));
  check('no JS errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const fails = results.filter(r => r.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
