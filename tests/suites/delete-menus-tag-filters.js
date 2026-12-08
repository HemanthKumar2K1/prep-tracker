async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  // ⋯ menus live in the list now: desktop opens the note in the right panel, phone has ⋯ on each row
  const listMenu = async (P, id) => { const rt = await P.evaluate(() => ui.readT); await P.evaluate(() => { ui.readT = null; sections().forEach(s => s.topics.forEach(t => { ui.openT[t.id] = 1; })); saveUi(); render(); }); await P.waitForTimeout(250);
    if (await P.locator('#it-' + id + ' .qrow-menu').count()) await P.click('#it-' + id + ' .qrow-menu'); else { if (!(await P.evaluate(i => ui.focusItem === i && !ui.svNone && !!document.querySelector('#svDetail [data-act="qmenu"]'), id))) { await P.click('#it-' + id + ' .sv-q, #it-' + id + ' .qb'); await P.waitForTimeout(300); } await P.click('#svDetail [data-act="qmenu"]'); }
    await P.waitForTimeout(250); return rt; };
  const backToRead = async (P, rt) => { await P.evaluate(t => { if (dlg.open) dlg.close(); document.querySelectorAll('.popmenu').forEach(m => m.remove()); ui.readT = t; ui.svNone = true; saveUi(); render(); }, rt); await P.waitForTimeout(250); };
  const browser = page.context().browser();
  const setup = async (vp, extra) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); const P = await ctx.newPage();
    P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, Object.assign({ theme: 'notebook', hideProg: true, openT: { tb: 1 } }, extra || {}));
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => {
      const it = (id, q, tags) => ({ id, q, a: '', n: 'note ' + id, tags });
      S = { meta: normMeta({ u: 1, order: ['sp'], known: ['sp'], done: {}, rev: {} }), secs: { sp: { id: 'sp', name: 'Spring', u: 1, topics: [
        { id: 'tb', name: 'Boot', items: [it('q1', 'Alpha', ['cv']), it('q2', 'Beta', ['must']), it('q3', 'Gamma', ['cv', 'must']), it('q4', 'Delta', [])] },
        { id: 'td', name: 'DI', items: [it('q5', 'Inject', [])] }] } }, dirty: {} };
      persistLocal(); ui.readT = 'tb'; ui.svNone = true; saveUi(); go('sec-sp');
    });
    await P.waitForTimeout(500);
    return { ctx, P };
  };
  const vis = (P, s) => P.evaluate(x => [...document.querySelectorAll(x)].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }), s);
  const menuItems = P => P.evaluate(() => [...document.querySelectorAll(document.querySelector('.popmenu') ? '.popmenu [role="menuitem"]' : '#dlg[open] [data-r]')].filter(b => !/^(no|cancel)$/.test(b.dataset.r || '')).map(b => b.textContent.trim()));
  const ids = P => P.evaluate(() => S.secs.sp.topics[0].items.map(i => i.id).join(','));

  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, P } = await setup(vp);
    // ---- delete only in menus ----
    check(`${name}: no delete icon on notes`, (await P.locator('.rd [data-act="idel"], .rd-del').count()) === 0);
    check(`${name}: read mode has no ⋯ menu`, (await P.locator('.rd [data-act="qmenu"]').count()) === 0);
    const rt0 = await listMenu(P, 'q2');
    const m = await menuItems(P);
    check(`${name}: note ⋯ menu has Delete note and Move`, ['Delete note', 'Move up', 'Move down'].every(x => m.some(y => y.startsWith(x))), m.join('|'));
    await P.locator('.popmenu, #dlg[open]').getByText('Delete note').click(); await P.waitForTimeout(250);
    check(`${name}: delete asks for confirmation`, await P.evaluate(() => dlg.open) && /Delete this/.test(await P.textContent('#dlg')));
    await P.click('#dlg .btn.ghost'); await P.waitForTimeout(250);
    check(`${name}: cancel keeps the note`, (await ids(P)) === 'q1,q2,q3,q4');
    await listMenu(P, 'q4'); await P.locator('.popmenu, #dlg[open]').getByText('Delete note').click(); await P.waitForTimeout(250);
    await P.click('#dlg .btn.danger, #dlg [data-r="ok"]'); await P.waitForTimeout(300);
    check(`${name}: confirm deletes`, (await ids(P)) === 'q1,q2,q3' && (await P.locator('#it-q4').count()) === 0);
    await listMenu(P, 'q2'); await P.locator('.popmenu, #dlg[open]').getByText('Move up').click(); await P.waitForTimeout(300);
    check(`${name}: Move up from the menu reorders`, (await ids(P)) === 'q2,q1,q3');
    await backToRead(P, 'tb');
    // ---- tag filter on Read page ----
    check(`${name}: tag bar always shown in read mode`, (await P.locator('.rd-tags').count()) === 1);
    check(`${name}: Read page shows tag filter`, (await P.locator('.rd-tags [data-act="tag"]').allInnerTexts()).join('|') === 'All (3)|CV (2)|must (2)', (await P.locator('.rd-tags [data-act="tag"]').allInnerTexts()).join('|'));
    await P.locator('.rd-tags [data-act="tag"][data-t="cv"]').click(); await P.waitForTimeout(300);
    const shown = await P.evaluate(() => [...document.querySelectorAll('.rd-note')].map(n => n.dataset.id).join(','));
    check(`${name}: tag filter narrows the Read page`, shown === 'q1,q3', shown);
    check(`${name}: shows how many are filtered`, /Showing 2 of 3 notes tagged “CV”/.test(await P.textContent('.rd-filtered')));
    check(`${name}: notes keep their original numbers`, /^2\. Alpha/.test(await P.locator('#rd-q1 h3').innerText()) && /^3\. Gamma/.test(await P.locator('#rd-q3 h3').innerText()));
    check(`${name}: tag pills on each note`, (await P.locator('#rd-q3 .rd-qtags .tag').count()) === 2);
    if (name === 'desktop') await P.screenshot({ path: SHOT + 'r4-filter.png' });
    await P.locator('.rd-tags [data-act="tag"][data-t="must"]').click(); await P.waitForTimeout(300);
    check(`${name}: switching tag works`, (await P.evaluate(() => [...document.querySelectorAll('.rd-note')].map(n => n.dataset.id).join(','))) === 'q2,q3');
    await P.locator('.rd-filtered [data-act="tag"]').click(); await P.waitForTimeout(300);
    check(`${name}: Show all clears the filter`, (await P.locator('.rd-note').count()) === 3 && (await P.evaluate(() => ui.tag)) === '');
    // ---- sliders / phone Filter ----
    if (name === 'desktop') {
      await P.evaluate(() => { ui.readT = null; sections().forEach(s => s.topics.forEach(t => { ui.openT[t.id] = 1; })); saveUi(); render(); }); await P.waitForTimeout(250);
      await P.click('[data-act="sv-filters"]'); await P.waitForTimeout(250);
      await P.locator('.sv-more [data-act="tag"][data-t="must"]').click(); await P.waitForTimeout(300);
      check('desktop: sliders → tag filters the list', (await P.evaluate(() => [...document.querySelectorAll('#content .sv-row')].map(r => r.dataset.id).join(','))) === 'q2,q3');
      await P.evaluate(() => { ui.tag = ''; saveUi(); render(); }); await P.waitForTimeout(200);
      // sidebar topic menu
      await P.hover('.sv-subrow[data-tid="td"]'); await P.click('.sv-subtool[data-act="stmenu"][data-tid="td"]'); await P.waitForTimeout(250);
      const tm = await menuItems(P);
      check('desktop: sidebar topic ⋯ menu: Rename, Add note, Delete topic', tm.join('|') === 'Rename|Add note|Delete topic', tm.join('|'));
      check('desktop: no delete/rename icons on sidebar rows', (await P.locator('.sv-subtool[data-act="stdel"]').count()) === 0 && !(await vis(P, '.sv-subtool[data-act="stren"]')));
      await P.locator('.popmenu, #dlg[open]').getByText('Rename').click(); await P.waitForTimeout(250);
      await P.locator('.inl').fill('Injection'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
      check('desktop: Rename from menu', (await P.evaluate(() => S.secs.sp.topics[1].name)) === 'Injection');
      await P.hover('.sv-subrow[data-tid="td"]'); await P.click('.sv-subtool[data-act="stmenu"][data-tid="td"]'); await P.waitForTimeout(250);
      await P.locator('.popmenu, #dlg[open]').getByText('Delete topic').click(); await P.waitForTimeout(250);
      check('desktop: topic delete asks first', await P.evaluate(() => dlg.open)); await P.click('#dlg .btn.ghost'); await P.waitForTimeout(250);
      check('desktop: cancel keeps topic', (await P.evaluate(() => S.secs.sp.topics.length)) === 2);
      await P.hover('.sv-subrow[data-tid="td"]'); await P.click('.sv-subtool[data-act="stmenu"][data-tid="td"]'); await P.waitForTimeout(250);
      await P.locator('.popmenu, #dlg[open]').getByText('Delete topic').click(); await P.waitForTimeout(250); await P.click('#dlg .btn.danger, #dlg [data-r="ok"]'); await P.waitForTimeout(300);
      check('desktop: confirm deletes topic', (await P.evaluate(() => S.secs.sp.topics.length)) === 1);
      await P.click('#it-q2 .sv-q'); await P.waitForTimeout(300);
      check('desktop: no delete icon in the right panel header', (await P.locator('#svDetail [data-act="idel"]').count()) === 0);
    } else {
      check('phone: tag bar always shown on the topic page', (await P.locator('.rd-tags [data-act="tag"]').count()) === 3);
      await P.evaluate(() => { ui.hideProg = false; ui.readT = null; saveUi(); applyDisplay(); render(); }); await P.waitForTimeout(300);
      await P.click('[data-act="ftoggle"]'); await P.waitForTimeout(250);
      await P.locator('.filters [data-act="tag"][data-t="must"]').click(); await P.waitForTimeout(300);
      check('phone (tracking list): Filter → tag filters the list', (await P.evaluate(() => [...document.querySelectorAll('#content .item')].map(r => r.dataset.id).join(','))) === 'q2,q3');
      await P.evaluate(() => { ui.hideProg = true; ui.tag = ''; saveUi(); applyDisplay(); render(); }); await P.waitForTimeout(300);
      await P.evaluate(() => { ui.readT = null; saveUi(); render(); }); await P.waitForTimeout(200);
    }
    // ---- Focus and Revise: no delete / reorder ----
    await P.evaluate(() => { ui.tag = ''; ui.focus = true; ui.focusItem = 'q1'; saveUi(); render(); }); await P.waitForTimeout(400);
    await P.click('.fm [data-act="qmenu"]'); await P.waitForTimeout(250);
    const fm = await menuItems(P);
    await P.evaluate(() => { if (dlg.open) dlg.close(); document.querySelectorAll('.popmenu').forEach(m => m.remove()); });
    check(`${name}: Focus ⋯ menu has no Delete or Move`, fm.length > 0 && !fm.some(x => /^(Delete|Move)/.test(x)), fm.join('|'));
    const before = await ids(P);
    await P.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'idel'; b.dataset.id = 'q1'; document.querySelector('#main').appendChild(b); b.click(); }); await P.waitForTimeout(250);
    check(`${name}: delete action ignored in Focus`, !(await P.evaluate(() => dlg.open)) && (await ids(P)) === before);
    await P.evaluate(() => { ui.focus = false; saveUi(); go('revise'); }); await P.waitForTimeout(300);
    await P.click('[data-act="rvstart"]'); await P.waitForTimeout(250); await P.click('[data-act="rvshow"]'); await P.waitForTimeout(250);
    check(`${name}: Revise card has no delete or reorder`, (await P.locator('#main [data-act="idel"], #main [data-act="qmenu"], #main [data-act="iup"], #main .rd-grip').count()) === 0);
    check(`${name}: no overflow`, (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
