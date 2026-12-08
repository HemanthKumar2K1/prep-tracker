async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const P = await ctx.newPage();
  P.on('pageerror', e => errors.push(String(e)));
  await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'notebook', hideProg: true, chOpen: { sA: true, sB: true } })); });
  await P.reload(); await P.waitForTimeout(400);
  await P.evaluate(() => { const it = id => ({ id, q: 'Q ' + id, a: '', n: 'note ' + id, tags: [] });
    S = { meta: normMeta({ u: 1, order: ['sA', 'sB', 'sC'], known: ['sA', 'sB', 'sC'], done: { b1: 1 }, rev: { b1: 1 } }), secs: {
      sA: { id: 'sA', name: 'Chapter A', u: 1, topics: [{ id: 'ta', name: 'Alpha', items: [it('a1')] }, { id: 'tb', name: 'Beta', items: [it('b1'), it('b2')] }] },
      sB: { id: 'sB', name: 'Chapter B', u: 1, topics: [{ id: 'tc', name: 'Gamma', items: [it('c1')] }] },
      sC: { id: 'sC', name: 'Chapter C', u: 1, topics: [] } }, dirty: {} };
    persistLocal(); ui.readT = 'ta'; saveUi(); go('sec-sA'); });
  await P.waitForTimeout(400);
  const ord = () => P.evaluate(() => S.meta.order.join(','));
  const tops = sid => P.evaluate(x => S.secs[x].topics.map(t => t.id).join(','), sid);
  // + Create = new chapter
  check('toolbar has a New chapter button', /chapter/i.test(await P.getAttribute('.sv-tool[data-act="addsec"]', 'aria-label')));
  await P.click('.sv-tool[data-act="addsec"]'); await P.waitForTimeout(300);
  check('New chapter opens the chapter dialog', /New chapter/.test(await P.textContent('#dlg')) && /Chapter name/.test(await P.textContent('#dlg')));
  await P.fill('#dlg input', 'Chapter D'); await P.click('#dlg .btn.pri'); await P.waitForTimeout(500);
  const nid = await P.evaluate(() => sections().find(s => s.name === 'Chapter D')?.id);
  check('new chapter created and opened', !!nid && (await P.evaluate(() => location.hash)) === '#sec-' + nid);
  check('new chapter opens on the list, not read mode', (await P.locator('.rd').count()) === 0 && (await P.evaluate(() => ui.readT)) == null);
  check('new chapter folder is expanded', (await P.getAttribute(`.sv-chev[data-sid="${nid}"]`, 'aria-expanded')) === 'true');
  check('toolbar offers New note + Paste an outline', (await P.locator('.sv-tool[data-act="sv-newnote"]').count()) === 1 && (await P.locator('.sv-tool-more').count()) === 1);
  await P.click('.sv-tool-more'); await P.waitForTimeout(250); check('⋯ menu offers Paste an outline', /Paste an outline/.test(await P.textContent('.popmenu'))); await P.keyboard.press('Escape'); await P.waitForTimeout(200);
  // adding a topic stays in the list
  await P.click(`.sv-sub[data-sid="${nid}"] .sv-subadd`); await P.waitForTimeout(300);
  await P.locator('.inl, #dlg input').first().fill('First topic'); await P.keyboard.press('Enter'); await P.waitForTimeout(400);
  check('adding a topic keeps the list view', (await P.evaluate(i => S.secs[i].topics.length, nid)) === 1 && (await P.locator('.rd').count()) === 0);
  // chapter drag: drop on another chapter's block (its topics area, not just the title)
  await P.evaluate(() => go('sec-sA')); await P.waitForTimeout(300);
  await P.locator('.sec[data-id="sC"]').dragTo(P.locator('.sv-sub[data-sid="sA"] .sv-subrow[data-tid="tb"]')); await P.waitForTimeout(400);
  check('drag a chapter onto another chapter block reorders chapters', (await ord()).startsWith('sC,sA'), await ord());
  await P.locator('.sec[data-id="sC"]').dragTo(P.locator('.sec[data-id="sB"]')); await P.waitForTimeout(400);
  check('drag a chapter onto a chapter title', (await ord()).indexOf('sC') > (await ord()).indexOf('sA'), await ord());
  // topic drag into another chapter
  await P.locator('.sv-subt[data-tid="tb"]').dragTo(P.locator('.sv-sub[data-sid="sB"] .sv-subrow[data-tid="tc"]'), { targetPosition: { x: 20, y: 2 } }); await P.waitForTimeout(500);
  check('drag a topic into another chapter (before a topic)', (await tops('sA')) === 'ta' && (await tops('sB')) === 'tb,tc', (await tops('sA')) + ' | ' + (await tops('sB')));
  check('moved topic keeps its notes, tick and star', await P.evaluate(() => { const f = findItem('b1'); return f && f.s.id === 'sB' && f.i.n === 'note b1' && isDone('b1') && isRev('b1'); }));
  check('both chapters saved for sync', await P.evaluate(() => !!S.dirty['sec.sA'] && !!S.dirty['sec.sB']) && (await P.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.sB.topics.length)) === 2);
  await P.locator('.sv-sub[data-sid="sB"] .sv-subt[data-tid="tb"]').dragTo(P.locator(`.sv-secwrap:has(.sec[data-id="${nid}"])`)); await P.waitForTimeout(500);
  check('drop a topic on a chapter block appends it there', (await tops(nid)).endsWith('tb') && (await tops('sB')) === 'tc', await tops(nid));
  // reorder within chapter still works
  await P.evaluate(n => go('sec-' + n), nid); await P.waitForTimeout(300);
  const t0 = (await tops(nid)).split(',');
  await P.locator(`.sv-subt[data-tid="${t0[1]}"]`).dragTo(P.locator(`.sv-subrow[data-tid="${t0[0]}"]`), { targetPosition: { x: 20, y: 2 } }); await P.waitForTimeout(400);
  check('drag a topic within its chapter reorders', (await tops(nid)) === [t0[1], t0[0]].join(','), await tops(nid));
  check('no duplicate topics anywhere', await P.evaluate(() => { const ids = sections().flatMap(s => s.topics.map(t => t.id)); return ids.length === new Set(ids).size; }));
  await ctx.close();
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
