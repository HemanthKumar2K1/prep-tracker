async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const setup = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); const P = await ctx.newPage();
    P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'notebook', hideProg: true, openT: { tb: 1, td: 1 } })); });
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => {
      const it = (id, q, tags) => ({ id, q, a: '', n: 'note ' + q, tags });
      S = { meta: normMeta({ u: 1, order: ['sp'], known: ['sp'], done: {}, rev: {} }), secs: { sp: { id: 'sp', name: 'Spring', u: 1, topics: [
        { id: 'tb', name: 'Boot', items: [it('q1', 'Alpha', ['cv']), it('q2', 'Beta', ['must']), it('q3', 'Gamma', ['cv'])] },
        { id: 'td', name: 'DI', items: [it('q4', 'Inject', [])] }] },
        jv: { id: 'jv', name: 'Java', u: 1, topics: [{ id: 'tj', name: 'Collections', items: [it('q5', 'HashMap', [])] }] } }, dirty: {} };
      S.meta.order.push('jv'); S.meta.known.push('jv');
      persistLocal(); go('sec-sp');
    });
    await P.waitForTimeout(500);
    return { ctx, P };
  };
  const vis = (P, s) => P.evaluate(x => [...document.querySelectorAll(x)].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }), s);
  const menuItems = P => P.evaluate(() => [...document.querySelectorAll(document.querySelector('.popmenu') ? '.popmenu [role="menuitem"]' : '#dlg[open] [data-r]')].map(b => b.textContent.trim()));
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, P } = await setup(vp);
    check(`${name}: notebook opens on the list view`, (await P.locator('.rd').count()) === 0 && (await P.locator('#content .topic').count()) === 2);
    // list click → editor
    if (name === 'desktop') {
      await P.click('#it-q2 .sv-q'); await P.waitForTimeout(400);
      check('desktop: clicking a question opens its editor in the right panel', /Beta/.test(await P.textContent('#svDetail')) && await vis(P, '#svDetail .fm-editor-box'));
      await P.click('#svDetail [data-act="qmenu"]'); await P.waitForTimeout(250);
      const m = await menuItems(P);
      check('desktop: list/panel ⋯ menu keeps Delete and Move', m.some(x => x.startsWith('Delete note')) && m.some(x => x.startsWith('Move')), m.join('|'));
      await P.keyboard.press('Escape'); await P.waitForTimeout(150);
      // sidebar jump
      await P.click('.sv-subt[data-tid="td"]'); await P.waitForTimeout(600);
      check('desktop: sidebar topic jumps to it in the list (no read mode)', (await P.locator('.rd').count()) === 0 && (await P.evaluate(() => { const t = document.querySelector('#content .topic[data-tid="td"]'); const r = t.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight - 40 && t.classList.contains('open') && document.activeElement && document.activeElement.closest('.topic[data-tid="td"]'); })));
      check('desktop: sidebar marks that topic', (await P.getAttribute('.sv-subt[data-tid="td"]', 'aria-current')) === 'true');
      await P.screenshot({ path: SHOT + 'r6-list.png' });
    } else {
      check('phone: rows have a ⋯ menu', (await P.locator('#it-q2 .qrow-menu').count()) === 1);
      await P.click('#it-q2 .qrow-menu'); await P.waitForTimeout(300);
      const m = await menuItems(P);
      check('phone: row ⋯ menu has Delete and Move', m.some(x => x.startsWith('Delete note')) && m.some(x => x.startsWith('Move')), m.join('|'));
      await P.evaluate(() => { if (dlg.open) dlg.close(); }); await P.waitForTimeout(200);
      await P.click('#it-q2 .qb'); await P.waitForTimeout(500);
      check('phone: tapping a question opens its note editor', await P.evaluate(() => document.body.classList.contains('focus') && ui.focusItem === 'q2') && await vis(P, '.fm-editor-box'));
      await P.screenshot({ path: SHOT + 'r6-phone-editor.png' });
      await P.evaluate(() => { ui.focus = false; saveUi(); render(); }); await P.waitForTimeout(300);
    }

    if (name === 'desktop') {
      // chapters fold individually
      check('desktop: current chapter open, others folded', (await P.getAttribute('.sv-chev[data-sid="sp"]', 'aria-expanded')) === 'true' && (await P.getAttribute('.sv-chev[data-sid="jv"]', 'aria-expanded')) === 'false' && (await P.locator('.sv-sub[data-sid="jv"]').count()) === 0);
      await P.click('.sv-chev[data-sid="jv"]'); await P.waitForTimeout(300);
      check('desktop: expanding another chapter keeps the first open', (await P.locator('.sv-sub[data-sid="jv"] .sv-subt').count()) === 1 && (await P.locator('.sv-sub[data-sid="sp"]').count()) === 1);
      await P.click('.sv-chev[data-sid="sp"]'); await P.waitForTimeout(300);
      check('desktop: collapsing one leaves the other', (await P.locator('.sv-sub[data-sid="sp"]').count()) === 0 && (await P.locator('.sv-sub[data-sid="jv"]').count()) === 1);
      check('desktop: fold state remembered', await P.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-ui-v1')).chOpen.jv === true));
      await P.click('.sv-subt[data-tid="tj"]'); await P.waitForTimeout(500);
      check('desktop: topic in another chapter opens that chapter at the topic', (await P.evaluate(() => location.hash)) === '#sec-jv' && (await P.locator('#content .topic[data-tid="tj"]').count()) === 1);
      await P.evaluate(() => go('sec-sp')); await P.waitForTimeout(300);
      await P.click('.sv-chev[data-sid="sp"]'); await P.waitForTimeout(300);
      check('desktop: chapter cards fill the sidebar', await P.evaluate(() => { const w = document.querySelector('.sv-secwrap'); return Math.abs(w.clientWidth - w.querySelector('.sec').getBoundingClientRect().width) <= 3; })); // clientWidth: the card's 3px colour edge is a border
      check('desktop: list rows compact (≤ 50px)', await P.evaluate(() => document.querySelector('.sv-row').getBoundingClientRect().height <= 50));
      check('desktop: filter chips are All + Starred only (no To do / Done)', (await P.evaluate(() => [...document.querySelectorAll('.sv-chips [data-act="filter"]')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.dataset.f).join(','))) === 'all,flag');
      // Read mode button next to Focus
      check('desktop: Read mode button next to Focus', await P.evaluate(() => { const f = document.querySelector('.sv-acts [data-act="focus"]'); return !!f && f.nextElementSibling && f.nextElementSibling.dataset.act === 'rdmode'; }));
      await P.click('#it-q4 .sv-q'); await P.waitForTimeout(300);
      await P.click('.sv-acts [data-act="rdmode"]'); await P.waitForTimeout(400);
      check('desktop: Read mode opens the current topic', (await P.locator('.rd[data-rtid="td"]').count()) === 1 && (await P.getAttribute('.sv-acts [data-act="rdmode"]', 'aria-pressed')) === 'true');
      check('desktop: no topic tabs in read mode', (await P.locator('.rd-tabs').count()) === 0);
      check('desktop: filter button hidden in read mode (tags shown inside)', !(await vis(P, '[data-act="sv-filters"]')));
      await P.click('.sv-subt[data-tid="tb"]'); await P.waitForTimeout(400);
      check('desktop: sidebar topic switches the topic while reading', (await P.locator('.rd[data-rtid="tb"]').count()) === 1);
      await P.click('.sv-acts [data-act="rdmode"]'); await P.waitForTimeout(300);
      check('desktop: Read mode button toggles back to the list', (await P.locator('.rd').count()) === 0);
      await P.hover('.sv-subrow[data-tid="tb"]'); await P.click('.sv-subtool[data-act="stmenu"][data-tid="tb"]'); await P.waitForTimeout(250);
      const tm = await menuItems(P);
      check('desktop: topic ⋯ menu has no Read item', !tm.some(x => /Read/.test(x)) && tm.some(x => /Rename/.test(x)), tm.join('|'));
      await P.keyboard.press('Escape'); await P.waitForTimeout(150);
      await P.screenshot({ path: SHOT + 'r7-desktop.png' });
    } else {
      check('phone: Read mode button next to Focus', (await P.locator('.acts [data-act="rdmode"]').count()) === 1);
    }
    // read mode
    await P.click(`#content .topic[data-tid="tb"] [data-act="readtopic"]`); await P.waitForTimeout(400);
    check(`${name}: Read button opens read mode`, (await P.locator('.rd[data-rtid="tb"]').count()) === 1);
    check(`${name}: read mode has no drag grips, no ⋯ menu, no delete`, (await P.locator('.rd .rd-grip, .rd [data-act="qmenu"], .rd [data-act="idel"], .rd .rd-del').count()) === 0);
    const before = await P.evaluate(() => S.secs.sp.topics[0].items.map(i => i.id).join(','));
    await P.focus('#rd-q2'); await P.keyboard.press('Alt+ArrowUp'); await P.waitForTimeout(300);
    await P.evaluate(() => { const n = document.querySelector('#rd-q2 .rd-nh'); const dt = new DataTransfer(); n.closest('.rd-note').dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt })); });
    check(`${name}: no reorder in read mode (keyboard or drag)`, (await P.evaluate(() => S.secs.sp.topics[0].items.map(i => i.id).join(','))) === before && !(await P.evaluate(() => document.querySelector('#rd-q2').hasAttribute('draggable'))));
    check(`${name}: tag filter always visible`, (await P.locator('.rd-tags [data-act="tag"]').allInnerTexts()).join('|') === 'All (3)|CV (2)|must (1)', (await P.locator('.rd-tags [data-act="tag"]').allInnerTexts()).join('|'));
    await P.locator('.rd-tags [data-act="tag"][data-t="cv"]').click(); await P.waitForTimeout(300);
    check(`${name}: tag filter narrows read mode`, (await P.evaluate(() => [...document.querySelectorAll('.rd-note')].map(n => n.dataset.id).join(','))) === 'q1,q3');
    await P.locator('.rd-tags .t-cv').click(); await P.waitForTimeout(300);
    if (name === 'desktop') await P.screenshot({ path: SHOT + 'r6-read.png' });
    check(`${name}: Close read mode button`, await vis(P, '.rd [data-act="rdclose"]') && /Close read mode/.test(await P.textContent('.rd [data-act="rdclose"]')));
    await P.click('.rd [data-act="rdclose"]'); await P.waitForTimeout(300);
    check(`${name}: closing returns to the list (still scoped to a topic picked in the sidebar)`, (await P.locator('.rd').count()) === 0 && ((await P.locator('#content .topic').count()) === 2 || ((await P.locator('#content .topic').count()) === 1 && (await P.locator('.sv-scope [data-act="stall"]').count()) === 1)));
    if (name === 'desktop') {
      await P.click(`#content .topic[data-tid="tb"] [data-act="readtopic"]`); await P.waitForTimeout(300);
      await P.locator('.rd-crumb').click(); await P.keyboard.press('Escape'); await P.waitForTimeout(300);
      check('desktop: Esc closes read mode', (await P.locator('.rd').count()) === 0);
    }
    check(`${name}: no overflow`, (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
