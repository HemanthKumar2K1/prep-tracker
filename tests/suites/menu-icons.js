async page => {
  // Every menu item has its own icon (no dash/plus fallback) on desktop popups and phone sheets;
  // subtopic picker marks the current one with a check; "No subtopic" works from a phone sheet; Notebook wording.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const FALLBACK = ['<path d="M5 12h14"></path>', '<path d="M5 12h14"></path><path d="M12 5v14"></path>'];
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, sub) => Object.assign({ id, q, a: '', tags: [] }, sub ? { sub } : {});
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', subs: [{ id: 's1', name: 'Basics' }, { id: 's2', name: 'Deep' }], items: [it('a', 'A', 's1'), it('b', 'B')] }, { id: 't2', name: 'Beans', items: [it('c', 'C')] }] };
      S.secs.sc = { id: 'sc', name: 'Security', u: 1, topics: [{ id: 't3', name: 'Auth', items: [it('d', 'D')] }] };
      S.meta.order = ['sb', 'sc']; S.meta.known = ['sb', 'sc']; S.dirty = {}; persistLocal(); go('sec-sb'); });
    await P.waitForTimeout(400); return { ctx, P };
  };
  const read = P => P.$$eval('.popmenu-item, #dlg[open] .sheet-action', (els, fb) => els.map(e => ({ r: e.dataset.r, t: e.textContent.replace('›', '').trim(), fb: fb.includes(e.querySelector('svg').innerHTML) })), FALLBACK);
  const audit = async (P, name, open) => {
    await open(); await P.waitForTimeout(250);
    const it = await read(P), bad = it.filter(x => x.fb);
    check(`${name}: ${it.length} items, each with its own icon`, it.length > 0 && !bad.length, bad.map(x => x.t).join(', ') || it.map(x => x.t).join(', '));
    await P.keyboard.press('Escape'); await P.waitForTimeout(150); return it;
  };
  const call = (P, fn) => P.evaluate(fn);

  { const { ctx, P } = await mk({ width: 1400, height: 900 }, { theme: 'notebook', hideProg: true, showSample: true });
    await audit(P, 'desktop toolbar ⋯', () => P.click('.sv-tool-more'));
    await audit(P, 'desktop sort', () => call(P, () => { const b = document.createElement('button'); b.dataset.act = 'sv-sort'; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); }));
    await audit(P, 'desktop chapter', () => call(P, () => { sectionMenu('sb', $('.sv-tool-more')); }));
    await audit(P, 'desktop sample chapter', () => call(P, () => { sectionMenu(SAMPLE_ID, $('.sv-tool-more')); }));
    const tm = await audit(P, 'desktop topic', () => call(P, () => { topicMenu('sb', 't1', $('.sv-tool-more')); }));
    check('Notebook mode says "Move to another chapter…"', tm.some(x => x.t === 'Move to another chapter…'), tm.map(x => x.t).join('|'));
    await audit(P, 'desktop subtopic', () => P.click('[data-act=submenu]'));
    await audit(P, 'desktop note', () => call(P, () => { questionMenu('a', $('.sv-tool-more')); }));
    // Move to subtopic: check icon on the current one, plus "No subtopic"
    await call(P, () => { questionMenu('a', $('.sv-tool-more')); }); await P.waitForTimeout(200);
    await P.click('.popmenu-item[data-r=tosub]'); await P.waitForTimeout(250);
    const sub = await read(P);
    check('subtopic picker: every row has an icon', sub.length === 3 && !sub.some(x => x.fb), sub.map(x => x.t).join('|'));
    check('subtopic picker: current one marked "(current)" with a check, no ✓ text', sub[0].t === 'Basics (current)' && !sub.some(x => x.t.includes('✓')) && await P.evaluate(() => document.querySelector('.popmenu-item[data-r=s1] svg').innerHTML === MENU_ICON.check.replace('/>', '></path>')));
    await P.click('.popmenu-item[data-r=_nosub]'); await P.waitForTimeout(200);
    check('desktop: No subtopic moves the note out', await P.evaluate(() => !findItem('a').i.sub));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/menu-icons-desktop.png' });
    await ctx.close(); }

  { const { ctx, P } = await mk({ width: 1400, height: 900 }, { theme: 'neetcode', hideProg: false });
    const tm = await audit(P, 'tracking mode topic', () => call(P, () => { topicMenu('sb', 't1', document.querySelector('[data-act=tmenu]') || document.body); }));
    check('tracking mode keeps "Move to another section…"', tm.some(x => x.t === 'Move to another section…'));
    await ctx.close(); }

  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true, showSample: true }, { hasTouch: true, isMobile: true });
    await audit(P, 'phone Create sheet', () => P.tap('.mob-fab'));
    await audit(P, 'phone chapter sheet', () => call(P, () => { sectionMenu('sb', null); }));
    await audit(P, 'phone topic sheet', () => call(P, () => { topicMenu('sb', 't1', null); }));
    await audit(P, 'phone note sheet', () => call(P, () => { questionMenu('a', null); }));
    await call(P, () => { questionMenu('a', null); }); await P.waitForTimeout(200);
    await P.tap('#dlg .sheet-action[data-r=tosub]'); await P.waitForTimeout(250);
    const sub = await read(P);
    check('phone subtopic sheet: every row has an icon', sub.length === 3 && !sub.some(x => x.fb), sub.map(x => x.t).join('|'));
    await P.tap('#dlg .sheet-action[data-r=_nosub]'); await P.waitForTimeout(250);
    check('phone: No subtopic now works from the sheet', await P.evaluate(() => !findItem('a').i.sub));
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
