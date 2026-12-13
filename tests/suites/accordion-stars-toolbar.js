async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const setup = async vp => {
    const ctx = await browser.newContext({ viewport: vp }); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'notebook', hideProg: true })); });
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, n) => Object.assign({ id, q, a: '', tags: [] }, n ? { n } : {});
      S = { meta: normMeta({ u: 1, order: ['sb', 'ja', 'cc'], known: ['sb', 'ja', 'cc'], done: {}, rev: { c0: 1 } }), secs: {
        sb: { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'What is Spring?', 'x'), it('b', 'What is Boot?')] }, { id: 't2', name: 'Core', items: [it('c0', 'Config', 'n'), it('c1', 'Scanning')] }] },
        ja: { id: 'ja', name: 'Java', u: 1, topics: [{ id: 't3', name: 'Collections', items: [it('d', 'HashMap'), it('e', 'TreeMap'), it('f', 'Set')] }] },
        cc: { id: 'cc', name: 'Algorithms', u: 1, topics: [{ id: 't4', name: 'Sorting', items: [it('g', 'Quick')] }] } }, dirty: {} };
      persistLocal(); go('sec-sb'); });
    await P.waitForTimeout(400);
    return { ctx, P };
  };
  const opened = P => P.evaluate(() => [...document.querySelectorAll('#content .topic')].filter(t => t.classList.contains('open')).map(t => t.dataset.tid).join(','));
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, P } = await setup(vp);
    check(`${name}: only the first topic open by default`, (await opened(P)) === 't1', await opened(P));
    await P.click('#content .topic[data-tid="t2"] [data-act="topic"]'); await P.waitForTimeout(300);
    check(`${name}: opening another topic folds the previous`, (await opened(P)) === 't2', await opened(P));
    await P.click('#content .topic[data-tid="t2"] [data-act="topic"]'); await P.waitForTimeout(300);
    check(`${name}: clicking the open topic folds it`, (await opened(P)) === '');
    await P.click('#content .topic[data-tid="t1"] [data-act="topic"]'); await P.waitForTimeout(300);
    const rowSel = name === 'desktop' ? '.sv-row' : '.item';
    check(`${name}: rows have a note icon (filled when notes exist)`, (await P.locator(`#it-a .q-ic.has`).count()) === 1 && (await P.locator(`#it-b .q-ic:not(.has)`).count()) === 1);
    check(`${name}: rows have a favourite star`, (await P.locator(`#it-a [data-act="flag"]`).count()) === 1 && await P.locator(`#it-a [data-act="flag"]`).isVisible());
    await P.click('#it-b [data-act="flag"]'); await P.waitForTimeout(300);
    check(`${name}: star marks a favourite`, await P.evaluate(() => isRev('b')));
    await P.click('#it-b [data-act="flag"]'); await P.waitForTimeout(300);
    check(`${name}: star again unmarks`, !(await P.evaluate(() => isRev('b'))));
    if (name === 'desktop') {
      check('desktop: Starred filter is back', (await P.locator('[data-act="filter"][data-f="flag"]').count()) === 1);
      await P.click('[data-act="filter"][data-f="flag"]'); await P.waitForTimeout(300);
      check('desktop: Starred filter shows only favourites', (await P.evaluate(() => [...document.querySelectorAll('#content .sv-row')].map(r => r.dataset.id).join(','))) === 'c0');
      await P.click('[data-act="filter"][data-f="all"]'); await P.waitForTimeout(300);
      // live note icon
      await P.click('#it-b .sv-q'); await P.waitForTimeout(400);
      await P.evaluate(() => { const t = document.querySelector('#focus-n'); t.focus(); });
      await P.keyboard.type('now has notes'); await P.waitForTimeout(400);
      check('desktop: note icon fills as you type', (await P.locator('#it-b .q-ic.has').count()) === 1);
      // sidebar jump opens that topic
      await P.click('.sv-subt[data-tid="t2"]'); await P.waitForTimeout(400);
      check('desktop: sidebar topic opens just that topic', (await opened(P)) === 't2');
      // Obsidian-style toolbar
      check('desktop: toolbar replaces Create', (await P.locator('.sv-create').count()) === 0 && (await P.locator('.sv-tools .sv-tool').count()) === 3 && (await P.locator('.sv-tools .sv-tool-lbl').allInnerTexts()).join() === 'Note,Chapter' && (await P.locator('.sv-tools .sv-rail-btn').count()) === 1);
      await P.click('.sv-tool-more'); await P.waitForTimeout(250);
      check('desktop: ⋯ menu has topic, outline, sort, fold — and looks pressed', /New topic.*Paste an outline.*Sort chapters.*Fold or unfold/s.test(await P.textContent('.popmenu')) && (await P.getAttribute('.sv-tool-more', 'aria-expanded')) === 'true');
      await P.keyboard.press('Escape'); await P.waitForTimeout(200);
      await P.click('.sv-tool[data-act="addsec"]'); await P.waitForTimeout(250);
      check('desktop: New chapter button opens the chapter dialog', /New chapter/.test(await P.textContent('#dlg'))); await P.click('#dlg .btn.ghost'); await P.waitForTimeout(200);
      await P.click('.sv-tool[data-act="sv-newnote"]'); await P.waitForTimeout(250);
      check('desktop: New note button opens a blank page in the current topic (no dialog)', await P.evaluate(() => !dlg.open && !editing && document.activeElement.id === 'focus-n' && findItem(ui.focusItem).i.q === 'Untitled')); await P.evaluate(() => document.activeElement.blur()); await P.waitForTimeout(200);
      await P.click('.sv-tool-more'); await P.waitForTimeout(250); await P.locator('.popmenu').getByText('New topic').click(); await P.waitForTimeout(250);
      await P.locator('.inl, #dlg input').first().fill('New T'); await P.keyboard.press('Enter'); await P.waitForTimeout(400);
      check('desktop: New topic button adds a topic to this chapter', await P.evaluate(() => S.secs.sb.topics.some(t => t.name === 'New T')));
      await P.click('.sv-tool-more'); await P.waitForTimeout(250); await P.locator('.popmenu').getByText('Sort chapters…').click(); await P.waitForTimeout(250); await P.locator('.popmenu').getByText('Name (A to Z)').click(); await P.waitForTimeout(300);
      check('desktop: sort A→Z reorders chapters', (await P.evaluate(() => S.meta.order.join(','))) === 'cc,ja,sb');
      await P.click('.sv-tool-more'); await P.waitForTimeout(250); await P.locator('.popmenu').getByText('Sort chapters…').click(); await P.waitForTimeout(250); await P.locator('.popmenu').getByText('Most notes first').click(); await P.waitForTimeout(300);
      check('desktop: sort by most notes', (await P.evaluate(() => S.meta.order[0])) === 'sb');
      await P.click('.sv-tool-more'); await P.waitForTimeout(250); await P.locator('.popmenu').getByText('Fold or unfold all chapters').click(); await P.waitForTimeout(300);
      const folded = await P.evaluate(() => [...document.querySelectorAll('.sv-chev')].every(c => c.getAttribute('aria-expanded') === 'false'));
      await P.click('.sv-tool-more'); await P.waitForTimeout(250); await P.locator('.popmenu').getByText('Fold or unfold all chapters').click(); await P.waitForTimeout(300);
      const unfolded = await P.evaluate(() => [...document.querySelectorAll('.sv-chev')].every(c => c.getAttribute('aria-expanded') === 'true'));
      check('desktop: fold-all collapses then expands every chapter', folded && unfolded);
    }
    check(`${name}: no overflow`, (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await ctx.close();
  }
  { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const P = await ctx.newPage();
    await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ hideProg: false })); }); await P.reload(); await P.waitForTimeout(300);
    await P.evaluate(() => { addSample(); go('sec-' + sections()[0].id); }); await P.waitForTimeout(300);
    check('tracking mode keeps the Create button and open topics as before', (await P.locator('.sv-create').count()) === 1 && (await P.locator('.sv-tools').count()) === 0);
    await ctx.close(); }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
