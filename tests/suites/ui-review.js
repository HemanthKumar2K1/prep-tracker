async page => {
  // UI review round: header utilities on the right, soft borders, one active style, sidebar toolbar (2 labelled + ⋯ + collapse),
  // topic note counts, pressed ⋯, readable list width, editor fills the panel, plain Auto-saved, Settings dialog layout.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(500);
    await P.evaluate(() => { const it = (id, q, n) => Object.assign({ id, q, a: '', tags: [] }, n ? { n } : {});
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A', 'Use `@Bean` here\n\nmore text'), it('b', 'B'), it('c', 'C'), it('d', 'D')] }, { id: 't2', name: 'Beans', items: [it('e', 'E'), it('f', 'F'), it('g', 'G'), it('h', 'H')] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.meta.rev = { a: 1 }; S.dirty = {}; persistLocal(); go('sec-sb'); });
    await P.waitForTimeout(400); return { ctx, P };
  };
  const box = (P, s) => P.evaluate(x => { const r = document.querySelector(x)?.getBoundingClientRect(); return r && { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; }, s);
  const cs = (P, s, k) => P.evaluate(([x, y]) => { const e = document.querySelector(x); return e ? getComputedStyle(e)[y] : null; }, [s, k]);
  const lum = c => { const m = String(c).match(/[\d.]+/g); if (!m) return 1; const [r, g, b] = m.map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
  { const { ctx, P } = await mk({ width: 1440, height: 900 }, { theme: 'notebook', hideProg: true, w: 'full' });
    // header
    const v = await box(P, '.top .views'), g = await box(P, '#sync'), d = await box(P, '#dispBtn');
    check('header: utilities sit at the far right, after the tabs', g.l > v.r + 200 && d.r > 1440 - 40, JSON.stringify({ v: v.r, g: g.l, d: d.r }));
    const bc = await P.evaluate(() => ['#sync', '#ghRefresh', '#dispBtn'].map(x => getComputedStyle(document.querySelector(x)).borderColor));
    check('header: utility icons share one subtle border', new Set(bc).size === 1 && lum(bc[0]) > 0.7, bc.join(' | '));
    // sidebar toolbar
    check('sidebar: Note + Chapter labelled, ⋯, collapse on one row', (await P.locator('.sv-tools .sv-tool-lbl').allInnerTexts()).join() === 'Note,Chapter' && (await P.locator('.sv-tools .sv-rail-btn').count()) === 1 && Math.abs((await box(P, '.sv-tools .sv-rail-btn')).t - (await box(P, '.sv-tool-lbl')).t) < 8);
    check('sidebar: no lone collapse row above the toolbar', (await P.locator('#strip > .sv-rail-btn').count()) === 0);
    // current chapter + general notes soft
    const ring = await P.evaluate(() => { const c = getComputedStyle(document.querySelector('.sv-secwrap.nb:has(>.sec[aria-current="true"])')); return [c.boxShadow, c.borderLeftWidth].join(' | '); });
    check('sidebar: current chapter marked by its colour edge + tint, not a dark outline', !/3\.5px|4px/.test(ring) && ring.endsWith('3px'), ring);
    check('sidebar: General Notes border is warm gray', lum(await cs(P, '.sv-general', 'borderColor')) > 0.7);
    // topic counts
    const counts = await P.locator('#content .sv-tc').allInnerTexts();
    check('topic rows show note counts that add up to All', counts.join() === '4,4' && (await P.getAttribute('.sv-chip[data-f="all"]', 'aria-label')) === 'All (8)', counts.join());
    check('per-topic Read is an icon; header keeps "Read mode"', (await P.locator('.sv-tread').first().innerText()).trim() === '' && (await P.locator('.sv-tread').first().getAttribute('aria-label')) === 'Read Overview' && /Read mode/.test(await P.textContent('.sv-mid-head')));
    check('Notebook: no duplicate "+ Add topic" at the bottom of the middle pane', (await P.locator('#content .sv-addtopic').count()) === 0 && (await P.locator('.sv-subadd').count()) >= 1);
    // ⋯ pressed
    await P.hover('#content .sv-th'); await P.click('#content .sv-tmenu >> nth=0'); await P.waitForTimeout(250);
    const mbg = await cs(P, '#content .sv-tmenu[aria-expanded="true"]', 'backgroundColor');
    check('topic ⋯ looks pressed while its menu is open', !!mbg && mbg !== 'rgba(0, 0, 0, 0)', mbg);
    await P.keyboard.press('Escape'); await P.waitForTimeout(200);
    check('…and back to normal after it closes', (await P.locator('#content .sv-tmenu[aria-expanded="true"]').count()) === 0);
    // active styles: All pill and Study tab share the soft style
    const pill = await P.evaluate(() => { const a = getComputedStyle(document.querySelector('.top .views [aria-current="page"]')), b = getComputedStyle(document.querySelector('#content [data-act="filter"][aria-pressed="true"], .sv-mid [data-act="filter"][aria-pressed="true"]')); return [a.backgroundColor, b.backgroundColor, a.color, b.color]; });
    check('one active style: tab and pill share fill and text colour', pill[0] === pill[1] && pill[2] === pill[3], pill.join(' | '));
    // single pane width cap
    await P.evaluate(() => { ui.svSel = null; ui.svNone = true; saveUi(); render(); }); await P.waitForTimeout(300);
    const cw = (await box(P, '#content')).w;
    check('list view width capped (≤ 920px) on a wide screen', (await P.locator('.sv.sv-noside').count()) === 1 && cw <= 921 && cw > 600, String(cw));
    // right panel
    await P.click('#it-a .sv-q'); await P.waitForTimeout(400);
    const ed = await box(P, '#svDetail .fm-editor-box'), ft = await box(P, '#svDetail .fm-foot');
    check('panel: editor stretches down to the footer', ft.t - ed.b < 40, JSON.stringify({ ed: ed.b, ft: ft.t }));
    check('panel: Auto-saved is plain text (no border)', (await cs(P, '#svDetail .fm-save-ok', 'borderTopWidth')) === '0px' && (await P.locator('.fm-save-pill').count()) === 0);
    check('panel: breadcrumb uses the same chevron as the middle pane', (await P.locator('.fm-panel-crumb .fm-chev svg').count()) === 1 && (await P.locator('.sv-crumb svg').count()) >= 1 && !/›/.test(await P.textContent('.fm-panel-crumb')));
    const code = await P.evaluate(() => { const c = document.querySelector('#svDetail .md :not(pre)>code'); if (!c) return null; const s = getComputedStyle(c), p = getComputedStyle(c.closest('p,li,.md')); return { lh: parseFloat(p.lineHeight) / parseFloat(p.fontSize), col: s.color }; });
    check('inline code: line-height ≥ 1.6 and darker text', code && code.lh >= 1.6 && lum(code.col) < 0.45, JSON.stringify(code));
    // settings
    await P.click('#dispBtn'); await P.waitForTimeout(300);
    const dt = await P.textContent('#dlg');
    check('Settings: titled Settings with Appearance and Workspace groups', /Settings/.test(dt) && !/Display & mobile/.test(dt) && /Appearance[\s\S]*Workspace/i.test(dt));
    const x = await box(P, '#dlg .dlg-x'), dl = await box(P, '#dlg .dl');
    check('Settings: ✕ close at top right', x && x.r > dl.r - 40 && x.t < dl.t + 50);
    const rs = await box(P, '#dlg [data-r="reset"]'), dn = await box(P, '#dlg [data-r="done"]');
    check('Settings: Reset bottom-left, away from Done', rs.l < dl.l + 40 && dn.r > dl.r - 40 && dn.l - rs.r > 150, JSON.stringify({ rs, dn }));
    const chip = await P.evaluate(() => getComputedStyle(document.querySelector('#dlg .chip[aria-pressed="true"]')).backgroundColor);
    check('Settings: selected chip uses the soft active style', lum(chip) > 0.7, chip);
    await P.click('#dlg .dlg-x'); await P.waitForTimeout(250);
    check('Settings: ✕ closes the dialog', !(await P.evaluate(() => dlg.open)));
    // mouse focus leaves no ring
    await P.click('#dispBtn'); await P.waitForTimeout(250); await P.click('#dlg [data-r="done"]'); await P.waitForTimeout(250);
    check('no harsh dark outline on Aa after closing Settings', lum(await cs(P, '#dispBtn', 'outlineColor')) > 0.25 || (await cs(P, '#dispBtn', 'outlineStyle')) === 'none');
    check('no overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/ui-review-desktop.png' });
    await ctx.close(); }
  // tracking mode keeps the old Create and counts as done / total
  { const { ctx, P } = await mk({ width: 1440, height: 900 }, { theme: 'neetcode' });
    check('tracking mode: no note-count badge (shows done / total)', !(await P.locator('#content .sv-tc').first().isVisible()) && (await P.locator('#content .sv-tn').first().isVisible()));
    check('tracking mode: + Add topic stays in the middle pane', (await P.locator('#content .sv-addtopic').count()) === 1);
    await ctx.close(); }
  // phone + dark
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook-dark', hideProg: true, mHome: true }, { isMobile: true, hasTouch: true });
    check('phone: toolbar shows Note, Chapter, ⋯ (no collapse)', (await P.locator('.m-home-screen .sv-tool-lbl').count()) === 2 && (await P.locator('.m-home-screen .sv-tool-more').count()) === 1 && !(await P.locator('.m-home-screen .sv-rail-btn').isVisible().catch(() => false)));
    await P.click('.m-home-screen .sv-tool-more'); await P.waitForTimeout(300);
    check('phone: ⋯ opens the actions sheet', /New topic/.test(await P.textContent('#dlg')));
    await P.keyboard.press('Escape'); await P.waitForTimeout(200);
    check('phone: no overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/ui-review-phone.png' });
    await ctx.close(); }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
