async page => {
  // Blank note: "New note" opens one empty page with the cursor in the body. No dialog, no 9-field form.
  // The title starts as "Untitled" and follows what is typed until it is renamed by hand.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const mk = async (uiState = { theme: 'notebook', hideProg: true }, vp = { width: 1440, height: 900 }) => {
    const ctx = await browser.newContext({ viewport: vp });
    const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, uiState);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, n) => ({ id, q, a: 'Answer', tags: ['core'], n });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'What is Spring Boot?', 'Auto-config'), it('b', 'Starters', '')] }, { id: 't2', name: 'Web', items: [it('c', 'DispatcherServlet', '')] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); ui.focusItem = 'a'; saveUi(); go('sec-sb'); });
    await P.waitForTimeout(500); return { ctx, P };
  };
  // What is on screen right after "New note"
  const state = P => P.evaluate(() => {
    const items = S.secs.sb.topics.flatMap(t => t.items), cur = findItem(ui.focusItem), ae = document.activeElement;
    const shown = sel => [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    return { dlg: document.querySelector('#dlg').open, form: shown('.ed').length, editing: !!editing, boxes: shown('#main textarea').length, active: ae && ae.id, count: items.length,
      q: cur && cur.i.q, at: cur && cur.i.at, n: cur && (cur.i.n || ''), tid: cur && cur.t.id, id: cur && cur.i.id,
      h1: (shown('h1[data-act="iq"]')[0] || {}).textContent, row: cur && (document.querySelector('#it-' + cur.i.id + ' .sv-qt, #it-' + cur.i.id + ' .qt') || {}).textContent,
      ph: ae && ae.placeholder, focus: !!ui.focus, v: document.querySelector('#main').dataset.v, filter: ui.filter, tag: ui.tag };
  });

  // ---------- notebook, desktop: N goes straight to a blank page ----------
  {
    const { ctx, P } = await mk();
    await P.keyboard.press('n'); await P.waitForTimeout(300);
    let s = await state(P);
    check('N opens no dialog and no form', !s.dlg && s.form === 0 && !s.editing, JSON.stringify(s));
    check('one text box on the page, with the cursor in it', s.boxes === 1 && s.active === 'focus-n', JSON.stringify(s));
    check('the note is created as "Untitled" in the current topic', s.count === 4 && s.q === 'Untitled' && s.at === 1 && s.tid === 't1', JSON.stringify(s));
    check('title and list row both say Untitled', s.h1 === 'Untitled' && s.row === 'Untitled', JSON.stringify(s));
    check('placeholder explains the title rule', /title follows your first line/.test(s.ph || ''), s.ph);

    await P.keyboard.type('HashMap resizes at 0.75'); await P.keyboard.press('Enter'); await P.keyboard.type('It trades memory for fewer collisions.'); await P.waitForTimeout(250);
    s = await state(P);
    check('typing saves straight into the note (no Save button)', /^HashMap resizes at 0\.75\nIt trades memory/.test(s.n) && s.active === 'focus-n', JSON.stringify(s));
    check('the title follows the first line', s.q === 'HashMap resizes at 0.75', s.q);
    const rule = await P.evaluate(() => [autoTitle('\n\n## **Key** idea\nmore'), autoTitle('- [Spring docs](https://spring.io) and [[IoC]]'), autoTitle('```js\nlet a = 1\n```\n> `HashMap` basics'), autoTitle('---\n![](img:abc)\n| a | b |\n'), autoTitle('word '.repeat(40)), autoTitle('')]);
    check('title rule: skips blank lines and drops heading, bold and list marks', rule[0] === 'Key idea' && rule[1] === 'Spring docs and IoC', JSON.stringify(rule.slice(0, 2)));
    check('title rule: skips code fences, tables, rules and images; quotes lose their mark', rule[2] === 'let a = 1' && rule[3] === '', JSON.stringify(rule.slice(2, 4)));
    check('title rule: long first line is cut at a word, 80 characters at most', rule[4].length <= 81 && /word…$/.test(rule[4]) && rule[5] === '', rule[4]);
    check('title on the page and in the list update without losing the cursor', s.h1 === s.q && s.row === s.q && s.active === 'focus-n', JSON.stringify(s));

    // rename by hand: the title stops following the text
    await P.click('h1[data-act="iq"]'); await P.waitForTimeout(200);
    await P.locator('.inl.inl-q').fill('Load factor'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
    await P.evaluate(() => { const t = fmEditMode('n'); t.focus(); t.setSelectionRange(0, 0); }); await P.waitForTimeout(150);
    await P.keyboard.type('Changed first line. '); await P.waitForTimeout(250);
    s = await state(P);
    check('a hand-written title is kept when the text changes', s.q === 'Load factor' && !s.at && /^Changed first line\. HashMap/.test(s.n), JSON.stringify(s));

    // emptying an automatic note brings "Untitled" back
    await P.evaluate(() => { document.activeElement.blur(); }); await P.keyboard.press('n'); await P.waitForTimeout(300);
    await P.keyboard.type('x'); await P.keyboard.press('Backspace'); await P.waitForTimeout(200);
    s = await state(P);
    check('an emptied automatic note is "Untitled" again', s.q === 'Untitled' && s.n === '' && s.count === 5, JSON.stringify(s));
    await ctx.close();
  }

  // ---------- a blank page is reused; filters are cleared ----------
  {
    const { ctx, P } = await mk();
    await P.keyboard.press('n'); await P.waitForTimeout(300);
    const first = (await state(P)).id;
    await P.evaluate(() => { document.activeElement.blur(); }); await P.keyboard.press('n'); await P.waitForTimeout(300);
    let s = await state(P);
    check('pressing N again reuses the empty page instead of stacking notes', s.count === 4 && s.id === first && s.active === 'focus-n', JSON.stringify(s));
    await P.evaluate(() => { document.activeElement.blur(); ui.filter = 'flag'; ui.tag = 'core'; ui.focusItem = 'c'; saveUi(); render(); }); await P.waitForTimeout(250);
    await P.click('.sv-tool[data-act="sv-newnote"]'); await P.waitForTimeout(300);
    s = await state(P);
    check('Note button: new page lands in the open note\'s topic and clears filters that would hide it', s.tid === 't2' && s.filter === 'all' && !s.tag && s.count === 5 && s.active === 'focus-n', JSON.stringify(s));
    check('the new page is visible in the list', await P.evaluate(id => { const r = document.querySelector('#it-' + id); return !!r && r.getBoundingClientRect().height > 0; }, s.id));
    await ctx.close();
  }

  // ---------- tracking mode, desktop: Create goes to the blank page too ----------
  {
    const { ctx, P } = await mk({ theme: 'neetcode' });
    await P.click('.sv-create-main'); await P.waitForTimeout(300);
    const s = await state(P);
    check('tracking mode: Create opens a blank page, no dialog or form', !s.dlg && s.form === 0 && s.boxes === 1 && s.active === 'focus-n' && s.q === 'Untitled', JSON.stringify(s));
    await ctx.close();
  }

  // ---------- narrow window: the blank page opens in Focus mode ----------
  {
    const { ctx, P } = await mk({ theme: 'neetcode' }, { width: 1000, height: 700 });
    await P.keyboard.press('n'); await P.waitForTimeout(350);
    const s = await state(P);
    check('narrow window: blank page opens in Focus mode with the cursor ready', s.focus && s.v === 'focus' && !s.dlg && s.form === 0 && s.active === 'focus-n' && s.q === 'Untitled', JSON.stringify(s));
    await ctx.close();
  }

  // ---------- phone app view: the + button on a chapter ----------
  {
    const { ctx, P } = await mk({ theme: 'notebook', hideProg: true, mobApp: true, mScr: 'chap' }, { width: 390, height: 800 });
    await P.click('.mob-fab'); await P.waitForTimeout(350);
    const s = await state(P);
    check('phone: + opens the blank note screen, no dialog or form', s.v === 'mob-note' && !s.dlg && s.form === 0 && s.active === 'focus-n' && s.q === 'Untitled', JSON.stringify(s));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return `${passed}/${results.length}\n` + results.join('\n');
}
