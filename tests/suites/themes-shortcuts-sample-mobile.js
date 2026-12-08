async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const mk = async (vp, ui0, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, ui0);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, n) => Object.assign({ id, q, a: '', tags: [] }, n ? { n } : {}); S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'What is Spring?', 'x'), it('b', 'What is Boot?')] }, { id: 't2', name: 'Core', items: [it('c', 'Config')] }] }; S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); go('sec-sb'); });
    await P.waitForTimeout(400); return { ctx, P };
  };
  // 1. themes
  { const { ctx, P } = await mk({ width: 1440, height: 900 }, { theme: 'light', hideProg: true });
    check('old Light theme moves to Notebook', (await P.evaluate(() => document.documentElement.dataset.theme)) === 'notebook');
    await P.click('#dispBtn, [data-act="display"]'); await P.waitForTimeout(250);
    check('only NeetCode, Notebook, Notebook dark offered', (await P.locator('#dlg .theme-choice').allInnerTexts()).map(x => x.trim()).join('|') === 'NeetCode|Notebook|Notebook dark');
    // 4. sample switch
    check('Display has a Show sample chapter switch (off)', (await P.locator('#dlg input[data-r="sample"]').count()) === 1 && !(await P.locator('#dlg input[data-r="sample"]').isChecked()));
    await P.locator('#dlg input[data-r="sample"] + .track').click(); await P.waitForTimeout(400);
    check('switch on shows the sample chapter', await P.evaluate(() => sections().some(s => s.id === '__sample')));
    await P.click('#dlg [data-r="done"]'); await P.waitForTimeout(300);
    await P.evaluate(() => go('sec-__sample')); await P.waitForTimeout(400);
    check('sample chapter has topics, notes, tags, links, table, code', await P.evaluate(() => { const s = sec('__sample'); const all = s.topics.flatMap(t => t.items); return s.topics.length >= 3 && all.some(i => /\[\[/.test(i.n || '')) && all.some(i => /\|---/.test(i.n || '')) && all.some(i => /```/.test(i.n || '')) && all.some(i => (i.tags || []).length) && !!s.topics[0].n; }));
    await P.evaluate(() => { touchSec('__sample', x => { x.topics[0].items[0].n = 'edited'; }); touchMeta(m => { m.done.smp_n1 = 1; m.rev.smp_o1 = 1; }); }); await P.waitForTimeout(200);
    const saved = await P.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')));
    check('sample is never saved (no section, ticks, stars or order)', !saved.secs.__sample && !Object.keys(saved.meta.done).some(k => k.startsWith('smp_')) && !Object.keys(saved.meta.rev).some(k => k.startsWith('smp_')) && !(saved.meta.order || []).includes('__sample'));
    check('sample never goes to GitHub', await P.evaluate(() => { const b = fileBody(); return !b.secs.__sample && !(b.meta.order || []).includes('__sample') && !Object.keys(b.meta.done).some(k => k.startsWith('smp_')); }));
    check('no dirty flag for the sample', await P.evaluate(() => !S.dirty['sec.__sample']));
    await P.click('#main [data-act="smenu"]'); await P.waitForTimeout(250);
    check('sample ⋯ menu: Keep a copy / Hide', /Keep a copy/.test(await P.textContent('.popmenu')) && /Hide sample/.test(await P.textContent('.popmenu')));
    await P.locator('.popmenu').getByText('Keep a copy in my chapters').click(); await P.waitForTimeout(400);
    check('Keep a copy makes a real chapter', await P.evaluate(() => sections().some(s => s.name === 'How to use (copy)' && S.secs[s.id])));
    await P.evaluate(() => { ui.showSample = false; saveUi(); render(); }); await P.waitForTimeout(200);
    check('switch off removes the sample', await P.evaluate(() => !sections().some(s => s.id === '__sample')));
    // 5. shortcuts
    await P.evaluate(() => go('sec-sb')); await P.waitForTimeout(300);
    await P.keyboard.press('?'); await P.waitForTimeout(300);
    check('? opens Keyboard shortcuts', /Keyboard shortcuts/.test(await P.textContent('#dlg')) && (await P.locator('#dlg .ks-key').count()) >= 15);
    await P.click('#dlg [data-r="k:readMode"]'); await P.waitForTimeout(150);
    check('clicking a shortcut waits for keys', /Press keys/.test(await P.textContent('#dlg [data-r="k:readMode"]')));
    await P.keyboard.press('Shift+R'); await P.waitForTimeout(200);
    check('new key saved', (await P.evaluate(() => keyMap().readMode)) === 'shift+r' && /⇧R|Shift\+R/.test(await P.textContent('#dlg [data-r="k:readMode"]')));
    await P.click('#dlg [data-r="k:focusMode"]'); await P.keyboard.press('Shift+R'); await P.waitForTimeout(200);
    check('reusing a key clears it from the other action', (await P.evaluate(() => keyMap().focusMode)) === 'shift+r' && (await P.evaluate(() => keyMap().readMode)) === '');
    await P.click('#dlg [data-r="reset"]'); await P.waitForTimeout(200);
    check('Reset restores defaults', (await P.evaluate(() => keyMap().readMode)) === 'm' && (await P.evaluate(() => keyMap().focusMode)) === 'f');
    await P.click('#dlg [data-r="done"]'); await P.waitForTimeout(200);
    await P.keyboard.press('m'); await P.waitForTimeout(300);
    check('M opens Read mode', (await P.locator('.rd').count()) === 1);
    await P.keyboard.press('m'); await P.waitForTimeout(300);
    check('M again closes it', (await P.locator('.rd').count()) === 0);
    await P.keyboard.press('/'); await P.waitForTimeout(150);
    check('/ focuses search', await P.evaluate(() => document.activeElement.id === 'q'));
    await P.locator('#q').press('Escape'); await P.evaluate(() => document.activeElement.blur());
    await P.keyboard.press('Alt+2'); await P.waitForTimeout(300);
    check('Alt+2 goes to Revise', (await P.evaluate(() => location.hash)) === '#revise');
    await P.keyboard.press('Alt+1'); await P.waitForTimeout(300);
    check('Alt+1 back to Study', /#sec-/.test(await P.evaluate(() => location.hash)));
    await P.evaluate(() => { ui.keys = { star: 'x' }; saveUi(); ui.focusItem = 'b'; ui.svNone = false; render(); }); await P.waitForTimeout(300);
    await P.evaluate(() => document.activeElement && document.activeElement.blur()); await P.keyboard.press('x'); await P.waitForTimeout(250);
    check('custom key works (X stars the open note)', await P.evaluate(() => isRev('b')));
    await P.click('#dispBtn, [data-act="display"]'); await P.waitForTimeout(250);
    check('Display links to Keyboard shortcuts', (await P.locator('#dlg [data-r="keys"]').count()) === 1);
    await P.click('#dlg [data-r="keys"]'); await P.waitForTimeout(300);
    check('…which opens the shortcuts dialog', /Keyboard shortcuts/.test(await P.textContent('#dlg h3')));
    await ctx.close(); }
  // 2. phone drill-down
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mHome: true }, { isMobile: true, hasTouch: true });
    check('phone: opens on the Chapters screen', (await P.locator('.m-home-screen').count()) === 1 && /Chapters/.test(await P.textContent('.m-title')));
    check('phone: chapters are full-width folders with toolbar', (await P.locator('.m-home-screen .sv-tools .sv-tool').count()) === 6 && await P.evaluate(() => { const w = document.querySelector('.m-home-screen .sv-secwrap'); return w.getBoundingClientRect().width > 330; }));
    check('phone: search spans the row', await P.evaluate(() => document.querySelector('#q').getBoundingClientRect().width > 300));
    await P.tap('.m-home-screen .sec[data-id="sb"]'); await P.waitForTimeout(400);
    check('phone: tapping a chapter opens its list with a Back button', (await P.locator('.m-home-screen').count()) === 0 && (await P.locator('.m-back').count()) === 1 && (await P.locator('#content .topic').count()) === 2);
    check('phone: old chapter strip hidden', !(await P.evaluate(() => { const s = document.querySelector('#strip'); return s && s.getBoundingClientRect().height > 0; })));
    await P.tap('#it-a .qb'); await P.waitForTimeout(500);
    check('phone: tapping a note opens the full-screen editor', await P.evaluate(() => document.body.classList.contains('focus') && !!document.querySelector('.fm-editor-box')));
    await P.tap('.fm-exit'); await P.waitForTimeout(400);
    check('phone: closing the editor returns to the list', (await P.locator('.m-back').count()) === 1);
    await P.tap('.m-back'); await P.waitForTimeout(400);
    check('phone: Back returns to Chapters', (await P.locator('.m-home-screen').count()) === 1);
    await P.tap('.m-home-screen .sv-subt[data-tid="t1"]'); await P.waitForTimeout(500);
    check('phone: tapping a topic opens the chapter at it', (await P.locator('.m-home-screen').count()) === 0 && (await P.locator('#content .topic[data-tid="t1"].open').count()) === 1);
    const small = await P.evaluate(() => [...document.querySelectorAll('#main button:not([hidden]), #main [role="button"]')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 32 || r.width < 32); }).map(b => (b.dataset.act || b.className) + ':' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)));
    check('phone: tap targets ≥ 32px', small.length === 0, small.slice(0, 6).join(', '));
    check('phone: no overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await ctx.close(); }
  // tablet split
  { const { ctx, P } = await mk({ width: 820, height: 1180 }, { theme: 'notebook', hideProg: true }, { hasTouch: true });
    await P.evaluate(() => { ui.focusItem = 'a'; ui.svNone = false; saveUi(); render(); }); await P.waitForTimeout(400);
    const r = await P.evaluate(() => { const d = document.querySelector('#svDetail').getBoundingClientRect(), m = document.querySelector('.sv-mid').getBoundingClientRect(), tabs = document.querySelector('.views'); const tb = tabs.getBoundingClientRect(); const fb = (document.querySelector('#svDetail .fm-foot, #svDetail [data-act="focus-next"]') || document.querySelector('#svDetail')).getBoundingClientRect(); return { sv3: document.body.classList.contains('sv3'), rail: document.querySelector('.sv').classList.contains('sv-rail'), dR: Math.round(d.right), mW: Math.round(m.width), dW: Math.round(d.width), footBottom: Math.round(fb.bottom), tabTop: Math.round(tb.top) }; });
    check('tablet: list + editor side by side with a slim rail', r.sv3 && r.rail && r.mW > 250 && r.dW > 250 && r.dR <= 820, JSON.stringify(r));
    check('tablet: editor footer not hidden behind the tab bar', r.footBottom <= r.tabTop, JSON.stringify(r));
    await P.click('[data-act="sv-rail"]'); await P.waitForTimeout(300);
    check('tablet: rail button opens the full sidebar', !(await P.evaluate(() => document.querySelector('.sv').classList.contains('sv-rail'))) && (await P.locator('.sv-secwrap.nb').count()) >= 1);
    check('tablet: no overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await ctx.close(); }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
