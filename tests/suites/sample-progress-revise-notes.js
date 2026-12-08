async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const fresh = async (vp, ui) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); const P = await ctx.newPage();
    P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, ui || { theme: 'notebook' });
    await P.reload(); await P.waitForTimeout(600);
    P.__landed = await P.evaluate(() => location.hash);
    await P.evaluate(() => go('study')); await P.waitForTimeout(400);
    return { ctx, P };
  };
  const vis = (P, sel) => P.evaluate(s => [...document.querySelectorAll(s)].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }), sel);

  // 1. sample section from the empty screen, three layouts
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['tablet', { width: 1000, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, P } = await fresh(vp);
    const btn = P.locator('[data-act="showsample"]:visible');
    check(`${name}: empty screen offers the sample`, (await btn.count()) >= 1);
    if (name === 'desktop') await P.screenshot({ path: SHOT + 'empty-desktop.png' });
    await P.evaluate(() => { const nid = addSample(); go('sec-' + nid); }); await P.waitForTimeout(600);
    const r = await P.evaluate(() => { const s = sections()[0]; const it = itemsOf(s); return { n: sections().length, name: s.name, topics: s.topics.length, q: it.length, notes: it.filter(i => i.n).length, tags: it.every(i => i.tags.includes('guide')), ids: new Set(it.map(i => i.id)).size === it.length, dirty: !!S.dirty['sec.' + s.id], saved: !!JSON.parse(localStorage.getItem('prep-tracker-v1')).secs[s.id], hash: location.hash, sid: s.id, open: !!ui.openT[s.topics[0].id] }; });
    check(`${name}: sample section created`, r.n === 1 && r.name === 'How to use Prep Tracker' && r.topics === 4 && r.q === 12, JSON.stringify(r));
    check(`${name}: 2 sample notes, guide tag, unique ids`, r.notes === 2 && r.tags && r.ids);
    check(`${name}: saved locally and marked for GitHub sync`, r.saved && r.dirty);
    check(`${name}: opens the new section, first topic open`, r.hash === '#sec-' + r.sid && r.open);
    check(`${name}: sample questions shown`, (await P.locator('text=Tick a question when you know it').count()) >= 1);
    check(`${name}: no horizontal overflow`, (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await P.screenshot({ path: SHOT + `sample-${name}.png` });
    await ctx.close();
  }

  // 2. progress switch
  {
    const { ctx, P } = await fresh({ width: 1440, height: 900 });
    await P.evaluate(() => { const nid = addSample(); go('sec-' + nid); }); await P.waitForTimeout(500);
    await P.evaluate(() => { const s = sections()[0]; touchMeta(m => { m.done[s.topics[0].items[0].id] = 1; }); render(); }); await P.waitForTimeout(200);
    const dv = { ov: await vis(P, '.top>.overall'), ring: await vis(P, '.pring'), bar: await vis(P, '.sv-prog, .progress-segments') };
    check('progress visible by default', dv.ov && dv.ring && dv.bar, JSON.stringify(dv));
    await P.click('#dispBtn'); await P.waitForTimeout(300);
    const sw = P.locator('#dlg input[data-r="prog"]');
    check('Display dialog has "Show progress bars" switch, on', (await sw.count()) === 1 && (await sw.isChecked()));
    await P.locator('#dlg input[data-r="prog"] + .track').click(); await P.waitForTimeout(300);
    check('switch off → body.no-prog', await P.evaluate(() => document.body.classList.contains('no-prog')) && !(await sw.isChecked()));
    await P.click('#dlg [data-r="done"]'); await P.waitForTimeout(300);
    const hidden = { overall: await vis(P, '.top>.overall'), ring: await vis(P, '.pring'), bar: await vis(P, '.sv-prog, .progress-segments, .tbar, .sec .mini') };
    check('header bar, rings and section bars hidden', !hidden.overall && !hidden.ring && !hidden.bar, JSON.stringify(hidden));
    check('no stray separator dot on section card', !(await vis(P, '.sv-sec-meta .sv-dot')));
    check('no % shown in study panel', !(await P.evaluate(() => [...document.querySelectorAll('#main *')].some(e => e.offsetParent && e.children.length === 0 && /^\s*\d+(\.\d)?%\s*$/.test(e.textContent)))));
    await P.screenshot({ path: SHOT + 'noprog-desktop.png' });
    // ticks still work
    const before = await P.evaluate(() => Object.keys(S.meta.done).length);
    await P.evaluate(() => { const s = sections()[0]; touchMeta(m => { m.done[s.topics[0].items[1].id] = 1; }); });
    check('ticks still save with progress hidden', (await P.evaluate(() => Object.keys(S.meta.done).length)) === before + 1);
    await P.reload(); await P.waitForTimeout(600);
    check('setting survives reload', await P.evaluate(() => document.body.classList.contains('no-prog') && JSON.parse(localStorage.getItem('prep-tracker-ui-v1')).hideProg === true));
    // revise keeps its bar
    await P.goto(BASE + '#revise'); await P.waitForTimeout(400);
    check('Revise offers "Questions with my notes"', (await P.locator('#rv_pick option[value="notes"]').count()) === 1);
    check('Revise stats count notes', /2\s*with notes/.test(await P.textContent('.rv-stats')));
    await P.selectOption('#rv_pick', 'notes'); await P.waitForTimeout(300);
    check('notes pick → 2 questions', /Start with 2 (questions|notes)/.test(await P.textContent('[data-act="rvstart"]')));
    await P.click('[data-act="rvstart"]'); await P.waitForTimeout(300);
    check('Revise round bar visible with progress off', await vis(P, '#main .bar'));
    await P.click('[data-act="rvshow"]'); await P.waitForTimeout(300);
    check('card shows my notes', (await P.locator('#main .mynotes').count()) === 1);
    check('no "No answer written yet" when notes exist', (await P.locator('#main .empty').count()) === 0);
    await P.screenshot({ path: SHOT + 'revise-notes-desktop.png' });
    // turn back on
    await P.goto(BASE + '#study'); await P.waitForTimeout(300);
    await P.click('#dispBtn'); await P.waitForTimeout(200); await P.locator('#dlg input[data-r="prog"] + .track').click(); await P.waitForTimeout(200); await P.click('#dlg [data-r="done"]');
    check('switch on again → progress back', await vis(P, '.top>.overall') && !(await P.evaluate(() => document.body.classList.contains('no-prog'))));
    // reset restores default
    await P.evaluate(() => { ui.hideProg = true; saveUi(); applyDisplay(); });
    await P.click('#dispBtn'); await P.waitForTimeout(200); await P.click('#dlg [data-r="reset"]'); await P.waitForTimeout(200);
    check('Reset turns progress back on', !(await P.evaluate(() => document.body.classList.contains('no-prog'))) && (await P.locator('#dlg input[data-r="prog"]').isChecked()));
    await ctx.close();
  }
  // 3. phone with progress off
  {
    const { ctx, P } = await fresh({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true });
    await P.evaluate(() => { const nid = addSample(); go('sec-' + nid); }); await P.waitForTimeout(500);
    const r = { ring: await vis(P, '.pring'), seg: await vis(P, '.progress-segments, .tbar, .sv-prog'), ov: await P.evaluate(() => document.documentElement.scrollWidth - innerWidth) };
    check('phone: progress hidden, no overflow', !r.ring && !r.seg && r.ov <= 0, JSON.stringify(r));
    await P.screenshot({ path: SHOT + 'noprog-phone.png' });
    await ctx.close();
  }
  // 3b. fresh browser lands on Storage, which also offers the sample
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(() => localStorage.clear()); await P.reload(); await P.waitForTimeout(600);
    check('fresh browser lands on Storage', (await P.evaluate(() => location.hash)) === '#data');
    check('Storage offers sample when empty', (await P.locator('[data-act="showsample"]:visible').count()) === 1);
    await P.click('[data-act="showsample"]'); await P.waitForTimeout(500);
    check('sample from Storage opens the (unsaved) sample', (await P.evaluate(() => location.hash)) === '#sec-__sample' && (await P.evaluate(() => sections().length)) === 1);
    await P.goto(BASE + '#data'); await P.waitForTimeout(300);
    check('Storage sample card gone once a section exists', (await P.locator('[data-act="showsample"]').count()) === 0);
    await ctx.close();
  }
  // 4. sample not offered once data exists
  {
    const { ctx, P } = await fresh({ width: 1440, height: 900 });
    await P.evaluate(() => { const nid = addSample(); go('sec-' + nid); }); await P.waitForTimeout(400);
    check('sample button gone once a section exists', (await P.locator('[data-act="showsample"]').count()) === 0);
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
