async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const viaMenu = async (P, opener, label) => { await P.click(opener); await P.waitForTimeout(250); await P.locator('.popmenu, #dlg[open]').getByText(label).first().click(); await P.waitForTimeout(250); };
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); const P = await ctx.newPage();
  P.on('pageerror', e => errors.push(String(e)));
  await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'notebook', hideProg: true })); });
  await P.reload(); await P.waitForTimeout(500);
  await P.evaluate(() => {
    const it = id => ({ id, q: 'Q ' + id, a: '', tags: [] });
    const secs = { sp: { id: 'sp', name: 'Spring', desc: '', u: 1, topics: [
      { id: 'ta', name: 'Alpha', items: [it('a1'), it('a2')] }, { id: 'tb', name: 'Beta', items: [it('b1')] }, { id: 'tc', name: 'Gamma', items: [it('c1')] }] },
      jv: { id: 'jv', name: 'Java', desc: '', u: 1, topics: [{ id: 'tj', name: 'Collections', items: [it('j1')] }] } };
    S = { meta: normMeta({ u: 1, order: ['sp', 'jv'], known: ['sp', 'jv'], done: { b1: 1 }, rev: { b1: 1 } }), secs, dirty: {} };
    persistLocal(); go('sec-sp');
  });
  await P.waitForTimeout(500);
  const names = () => P.evaluate(() => S.secs.sp.topics.map(t => t.name).join(','));
  const side = () => P.locator('.sv-subt').allInnerTexts().then(a => a.join(','));
  check('sidebar lists topics with tools', (await side()) === 'Alpha,Beta,Gamma' && (await P.locator('.sv-subrow .sv-subtool[data-act="stmenu"]').count()) === 3);
  check('tools hidden until hover', await P.evaluate(() => getComputedStyle(document.querySelector('.sv-subtools')).opacity === '0'));
  await P.hover('.sv-subrow[data-tid="tb"]'); await P.waitForTimeout(250);
  check('tools show on hover', await P.evaluate(() => getComputedStyle(document.querySelector('.sv-subrow[data-tid="tb"] .sv-subtools')).opacity === '1'));
  check('no arrow buttons on sidebar topics', (await P.locator('.sv-subtool[data-act="stmove"]').count()) === 0);
  // rename via button
  await P.hover('.sv-subrow[data-tid="tb"]'); await viaMenu(P, '.sv-subtool[data-act="stmenu"][data-tid="tb"]', 'Rename');
  await P.locator('.inl').fill('Beta renamed'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
  check('rename via ✎ saves', (await names()) === 'Alpha,Beta renamed,Gamma' && (await side()).includes('Beta renamed'));
  // rename via double-click
  await P.dblclick('.sv-subt[data-tid="tc"]'); await P.waitForTimeout(300);
  check('double-click opens rename', (await P.locator('.inl').count()) === 1);
  await P.locator('.inl').fill('Gamma 2'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
  check('double-click rename saves', (await names()) === 'Alpha,Beta renamed,Gamma 2');
  await P.hover('.sv-subrow[data-tid="ta"]'); await viaMenu(P, '.sv-subtool[data-act="stmenu"][data-tid="ta"]', 'Rename'); await P.locator('.inl').fill('xx'); await P.keyboard.press('Escape'); await P.waitForTimeout(250);
  check('Esc cancels rename', (await names()).startsWith('Alpha,'));
  // reorder
  await P.locator('.sv-subt[data-tid="tc"]').dragTo(P.locator('.sv-subrow[data-tid="tb"]'), { targetPosition: { x: 20, y: 3 } }); await P.waitForTimeout(300);
  check('move up reorders data and sidebar', (await names()) === 'Alpha,Gamma 2,Beta renamed' && (await side()) === 'Alpha,Gamma 2,Beta renamed');
  await P.evaluate(() => { ui.readT = null; saveUi(); render(); }); await P.waitForTimeout(200);
  check('sidebar topics follow the order', (await P.evaluate(() => [...document.querySelectorAll('.sv-sub[data-sid="sp"] .sv-subt')].map(h => h.textContent).join(','))) === 'Alpha,Gamma 2,Beta renamed');
  await P.locator('.sv-subt[data-tid="tc"]').dragTo(P.locator('.sv-subrow[data-tid="tb"]'), { targetPosition: { x: 20, y: 26 } }); await P.waitForTimeout(300);
  check('move down restores order', (await names()) === 'Alpha,Beta renamed,Gamma 2');
  check('section marked for sync', await P.evaluate(() => !!S.dirty['sec.sp']));
  // delete: read page open on it, cancel then confirm
  await P.evaluate(() => { ui.readT = null; saveUi(); render(); }); await P.waitForTimeout(200);
  await P.click('.sv-subt[data-tid="tb"]'); await P.waitForTimeout(400);
  check('clicking a sidebar topic jumps to it in the list', (await P.locator('.rd').count()) === 0 && (await P.getAttribute('.sv-subt[data-tid="tb"]', 'aria-current')) === 'true');
  await P.evaluate(() => { ui.readT = 'tb'; saveUi(); render(); }); await P.waitForTimeout(250);
  await P.hover('.sv-subrow[data-tid="tb"]'); await viaMenu(P, '.sv-subtool[data-act="stmenu"][data-tid="tb"]', 'Delete topic');
  check('delete asks first and names the count', /1 note/.test(await P.textContent('#dlg')));
  await P.click('#dlg .btn.ghost'); await P.waitForTimeout(200);
  check('cancel keeps topic', (await names()).includes('Beta renamed'));
  await P.hover('.sv-subrow[data-tid="tb"]'); await viaMenu(P, '.sv-subtool[data-act="stmenu"][data-tid="tb"]', 'Delete topic'); await P.click('#dlg .btn.danger, #dlg [data-r="ok"]'); await P.waitForTimeout(300);
  check('confirm deletes topic, its notes, ticks and stars', (await names()) === 'Alpha,Gamma 2' && await P.evaluate(() => !findItem('b1') && !S.meta.done.b1 && !S.meta.rev.b1 && JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.sp.topics.length === 2));
  check('deleted topic\'s page is replaced by another topic', (await P.evaluate(() => ui.readT)) !== 'tb' && (await P.locator('.rd[data-rtid="tb"]').count()) === 0);
  check('other chapter untouched', await P.evaluate(() => S.secs.jv.topics.length === 1 && !!findItem('j1')));
  // add topic from sidebar
  await P.click('.sv-subadd'); await P.waitForTimeout(250);
  const inl = P.locator('.inl, #dlg input');
  await inl.first().fill('Delta'); await P.keyboard.press('Enter'); await P.waitForTimeout(400);
  check('+ Add topic adds to this chapter', (await names()) === 'Alpha,Gamma 2,Delta' && (await side()).endsWith('Delta'), await names());
  // tracking mode: no sub-list
  await P.evaluate(() => { ui.hideProg = false; saveUi(); applyDisplay(); render(); }); await P.waitForTimeout(300);
  check('tracking mode: sidebar topics list hidden', (await P.locator('.sv-sub').count()) === 0);
  check('no horizontal overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  await ctx.close();
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
