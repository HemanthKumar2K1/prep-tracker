async page => {
  const BASE = 'http://localhost:8765/';
  const res = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  const seed = async () => {
    await page.goto(BASE);
    await page.evaluate(() => {
      const sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Core', items: [{ id: 'q1', q: 'IoC', a: '', tags: [] }] }] };
      localStorage.clear();
      localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['sb'], known: ['sb'], done: { q1: 1 }, rev: {} }, secs: { sb }, dirty: {} }));
      localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode' }));
    });
    await page.goto(BASE + '#sec-sb'); await page.reload(); await page.waitForTimeout(600);
  };
  const T = () => page.locator('#appTitle');
  for (const [label, w, h] of [['desktop', 1440, 900], ['tablet', 1000, 800], ['phone', 393, 852]]) {
    await page.setViewportSize({ width: w, height: h }); await seed();
    const P = s => `[${label}] ` + s;
    check(P('default name shown'), (await T().innerText()) === 'Preparation Tracker' && (await page.title()) === 'Preparation Tracker');
    check(P('name is focusable + hinted'), (await T().getAttribute('tabindex')) === '0' && !!(await T().getAttribute('title')));
    await T().click(); await page.waitForTimeout(150);
    const f = page.locator('.top input.inl');
    check(P('click → inline field in header, text selected'), (await f.count()) === 1 && (await f.evaluate(e => e.selectionStart === 0 && e.selectionEnd === e.value.length && document.activeElement === e)));
    const fb = await f.boundingBox();
    check(P('field fits the screen'), fb.x >= 0 && fb.x + fb.width <= w && fb.width >= 120, JSON.stringify(fb));
    check(P('field font ≥16px (no iOS zoom)'), (await f.evaluate(e => parseFloat(getComputedStyle(e).fontSize))) >= 16);
    await page.keyboard.type('My Interview Prep'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    check(P('Enter saves: header + tab title'), (await T().innerText()) === 'My Interview Prep' && (await page.title()) === 'My Interview Prep');
    check(P('saved in synced data (meta.title, dirty)'), await page.evaluate(() => S.meta.title === 'My Interview Prep' && S.meta.titleU > 0 && !!S.dirty.meta));
    check(P('focus back on name'), await page.evaluate(() => document.activeElement && document.activeElement.id === 'appTitle'));
    check(P('progress data untouched'), await page.evaluate(() => isDone('q1') && sections().length === 1));
    await page.reload(); await page.waitForTimeout(500);
    check(P('survives reload'), (await T().innerText()) === 'My Interview Prep');
    await T().focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    await page.keyboard.type('Throwaway'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    check(P('keyboard Enter edits; Esc cancels'), (await T().innerText()) === 'My Interview Prep');
    await T().click(); await page.waitForTimeout(100); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    check(P('empty → back to default name'), (await T().innerText()) === 'Preparation Tracker' && (await page.evaluate(() => S.meta.title)) === '');
    await T().click(); await page.waitForTimeout(100); await page.keyboard.type('A very long preparation tracker name for my interviews'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    check(P('long name: no sideways scroll'), await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const hdr = await page.evaluate(() => document.querySelector('.top>.brand').getBoundingClientRect().height);
    check(P('long name keeps header height'), label !== 'phone' || hdr <= 48, hdr);
  }
  // shortcuts: typing 'r' in field must not toggle star / '[' rail
  await page.setViewportSize({ width: 1440, height: 900 }); await seed();
  await T().click(); await page.keyboard.type('r[j'); 
  check('desktop: shortcut keys typed into the field, nothing toggled', await page.evaluate(() => document.activeElement.value.endsWith('r[j') && !ui.svRail));
  await page.keyboard.press('Escape');
  // sync merge: newer title wins
  check('merge: newer title wins, notes untouched', await page.evaluate(() => {
    const a = normMeta({ title: 'Old', titleU: 1, notes: 'n', notesU: 5 }), b = normMeta({ title: 'New', titleU: 2 });
    const m = typeof mergeMeta === 'function' ? mergeMeta(a, b) : null;
    return m ? m.title === 'New' && m.notes === 'n' : 'nofn';
  }));
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `${res.length - f.length}/${res.length}\n` + res.join('\n');
}
