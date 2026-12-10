async page => {
  // Citation-style link badge: counts the [[links]] a note makes (list row, note header, phone row); menu lists them
  // (missing ones marked) plus "Linked from"; picking one opens it. Links inside code don't count.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, n, a) => ({ id, q, a: a || '', tags: [], n });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [
        it('a', 'Bean scopes', 'See [[Dependency injection]] and [[Bean lifecycle|lifecycle]].\n[[dependency  injection]] again, [[Missing note]].\n`[[Not a link]]`\n```\n[[Also not]]\n```', 'Answer mentions [[Security filter chain]]'),
        it('b', 'Dependency injection', 'Core idea. Back to [[Bean scopes]]'),
        it('c', 'Bean lifecycle', 'No links here'),
        it('d', 'Self', 'Links to [[Self]] only')] }] };
      S.secs.sc = { id: 'sc', name: 'Security', u: 1, topics: [{ id: 't3', name: 'Filters', items: [it('e', 'Security filter chain', 'Mentions [[Bean scopes]] too')] }] };
      S.meta.order = ['sb', 'sc']; S.meta.known = ['sb', 'sc']; S.dirty = {}; persistLocal(); ui.focusItem = 'c'; saveUi(); go('sec-sb'); });
    await P.waitForTimeout(500); return { ctx, P };
  };
  { const { ctx, P } = await mk({ width: 1400, height: 950 }, { theme: 'notebook', hideProg: true });
    const badge = id => P.locator(`#it-${id} .lk-badge`);
    check('row badge counts distinct links across notes + answer (4)', await badge('a').textContent() === '4', await badge('a').textContent());
    check('links inside `code` and ``` blocks are not counted', await P.evaluate(() => !noteLinks(findItem('a').i).some(t => /^(Not a link|Also not)$/.test(t))));
    check('same link written twice counts once (case/space-insensitive)', await P.evaluate(() => noteLinks(findItem('a').i).filter(t => /dependency/i.test(t)).length === 1));
    check('note with one link shows 1', await badge('b').textContent() === '1');
    check('note without links has no badge', await badge('c').count() === 0);
    check('a link to itself is not counted', await badge('d').count() === 0);
    check('badge has a clear label', (await badge('a').getAttribute('aria-label')).startsWith('Links to 4 notes'));
    const bb = await badge('a').boundingBox(), sb = await P.locator('#it-a .sv-star').boundingBox();
    check('badge sits just before the star on the same line', bb && sb && bb.x + bb.width <= sb.x + 1 && Math.abs((bb.y + bb.height / 2) - (sb.y + sb.height / 2)) < 4, JSON.stringify([bb, sb]));
    // menu
    await badge('a').click(); await P.waitForTimeout(250);
    const items = await P.$$eval('.popmenu-item', b => b.map(x => x.textContent.trim()));
    check('menu lists the links, marks the missing one, adds "Linked from"', items.join('|') === 'Dependency injection|Bean lifecycle|Missing note (not created yet)|Security filter chain|Linked from: Dependency injection|Linked from: Security filter chain', items.join('|'));
    check('every menu row has an icon', await P.$$eval('.popmenu-item svg', s => s.every(x => x.innerHTML.length > 20)));
    check('badge shows pressed while the menu is open', await badge('a').getAttribute('aria-expanded') === 'true');
    await P.click('.popmenu-item:has-text("Security filter chain")'); await P.waitForTimeout(400);
    check('picking a link opens that note (other chapter)', await P.evaluate(() => route().id === 'sc' && ui.focusItem === 'e'));
    // header badge
    await P.evaluate(() => { ui.focusItem = 'a'; saveUi(); go('sec-sb'); }); await P.waitForTimeout(400);
    check('note header shows the badge next to the title', await P.locator('.fm-title-row .lk-badge').textContent() === '4');
    await P.click('.fm-title-row .lk-badge'); await P.waitForTimeout(200); await P.click('.popmenu-item:has-text("Missing note")'); await P.waitForTimeout(200);
    check('missing link: friendly message, stays put', (await P.textContent('#toast')).includes('No note called') && await P.evaluate(() => ui.focusItem === 'a'));
    // live update
    await P.evaluate(() => { touchSec('sb', s => { s.topics[0].items[2].n = 'Now links [[Bean scopes]]'; }); render(); }); await P.waitForTimeout(200);
    check('adding a [[link]] makes the badge appear', await badge('c').textContent() === '1');
    // keyboard
    await badge('b').focus(); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check('keyboard: Enter opens the links menu', await P.locator('.popmenu').count() === 1); await P.keyboard.press('Escape');
    for (const th of ['neetcode', 'notebook-dark']) { await P.evaluate(t => { ui.theme = t; saveUi(); applyDisplay(); render(); }, th); await P.waitForTimeout(150);
      check(th + ': badge visible', await badge('a').isVisible() && await P.evaluate(() => getComputedStyle(document.querySelector('#it-a .lk-badge')).color !== getComputedStyle(document.querySelector('#it-a .lk-badge')).backgroundColor)); }
    await P.evaluate(() => { ui.theme = 'notebook'; saveUi(); applyDisplay(); render(); }); await P.waitForTimeout(150);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/note-links-desktop.png' });
    await ctx.close(); }

  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { ui.mScr = 'chap'; ui.mt = 'notes'; ui.openT = { t1: 1 }; saveUi(); render(); }); await P.waitForTimeout(400);
    const b = P.locator('#it-a .lk-badge');
    check('phone: row badge shows 4', await b.textContent() === '4');
    const box = await b.boundingBox();
    check('phone: badge on screen', box && box.x + box.width <= 390, JSON.stringify(box));
    await b.tap(); await P.waitForTimeout(250);
    check('phone: links open as a sheet', await P.locator('#dlg[open] .sheet-action').count() === 6);
    await P.tap('#dlg .sheet-action:has-text("Bean lifecycle")'); await P.waitForTimeout(400);
    check('phone: picking a link opens the note', await P.evaluate(() => ui.focusItem === 'c'));
    check('phone: Read view note headings show the badge', await P.locator('#rd-a .lk-badge').textContent().catch(() => '') === '4' && await P.locator('#rd-b .lk-badge').count() === 1);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/note-links-phone.png' });
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
