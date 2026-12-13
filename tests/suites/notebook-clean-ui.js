async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const shown = (P, sel) => P.evaluate(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map(e => e.dataset.act || e.dataset.tab || e.dataset.f || e.className), sel);
  const longNote = '**What?**\n\n- Spring Boot is built on top of the Spring framework and simplifies Java application development with auto configuration, starter dependencies and an embedded server.\n\n| Feature | Purpose | Practical example |\n|---|---|---|\n| Auto-configuration | Configures beans from the classpath | Add Spring Data JPA and MySQL; Boot configures DataSource and EntityManagerFactory |\n| Starters | Curated dependencies | spring-boot-starter-web gives MVC, Jackson and Tomcat |';
  const setup = async (vp, hideProg) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); const P = await ctx.newPage();
    P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, { theme: 'notebook', hideProg, focusTab: 'revision' });
    await P.reload(); await P.waitForTimeout(500);
    await P.evaluate(n => { const nid = addSample(); touchSec(nid, s => { const it = s.topics[0].items[0]; it.n = n; it.deep = 'Deep dive text'; it.resources = '- [Docs](https://example.invalid)'; }); ui.focusItem = S.secs[nid].topics[0].items[0].id; saveUi(); go('sec-' + nid); }, longNote);
    await P.waitForTimeout(600);
    return { ctx, P };
  };
  const HIDE = '#main [data-act="revsec"], #main .fm-tab[data-tab="resources"], #main .fm-tab[data-tab="revision"], #main [data-act="showans"], #main [data-act="expand"]';

  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['tablet', { width: 1000, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
    // tracking ON: controls present
    { const { ctx, P } = await setup(vp, false);
      const on = await shown(P, HIDE);
      check(`${name}: tracking on → Review visible`, on.includes('revsec'), on.join(','));
      await ctx.close(); }
    // notebook mode
    const { ctx, P } = await setup(vp, true);
    const left = await shown(P, HIDE);
    check(`${name}: Review, stars, Starred, Resources/Revision tabs, expand buttons hidden`, left.length === 0, left.join(','));
    if (name === 'desktop') {
      check('desktop: Learn, Recall and Notes tabs remain', (await P.evaluate(() => [...document.querySelectorAll('.fm-tab')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.dataset.tab).join(','))) === 'learn,recall,notes');
      check('desktop: Focus button kept for note-taking', (await shown(P, '#main [data-act="focus"]')).length >= 1);
      check('desktop: saved Revision tab opens Learn, with the deep dive in it', (await P.getAttribute('.fm-tab[data-tab="learn"]', 'aria-selected')) === 'true' && (await P.textContent('.fm-learn')).includes('Deep dive text'));
      check('desktop: mastery bar is there in notebook mode', (await shown(P, '.fm-mastery .fm-ms')).length === 5);
      await P.click('.fm-tab[data-tab="notes"]'); await P.waitForTimeout(200);
      check('desktop: Notes tab keeps the editor', (await P.locator('.fm-panel .fm-editor, .fm-panel .fm-view, .fm-panel textarea').count()) > 0);
      const w = await P.evaluate(() => { const v = document.querySelector('#svDetail .fm-view'); const p = v && v.closest('.fm-editor, .fm-panel'); return v && p ? { v: Math.round(v.getBoundingClientRect().width), md: Math.round((v.querySelector('table') || v).getBoundingClientRect().width), p: Math.round(p.getBoundingClientRect().width) } : null; });
      check('desktop: notes fill the panel width (no empty right side)', w && w.p - w.v <= 4 && w.p - w.md <= 70, JSON.stringify(w));
      const revBefore = await P.evaluate(() => Object.keys(S.meta.rev).length);
      await P.click('.fm-view'); await P.keyboard.press('Escape'); await P.locator('body').click({ position: { x: 5, y: 400 } });
      await P.keyboard.press('r'); await P.waitForTimeout(200);
      check('desktop: R shortcut stars (favourites are on in notebook mode)', (await P.evaluate(() => Object.keys(S.meta.rev).length)) === revBefore + 1);
      await P.screenshot({ path: SHOT + 'clean-desktop.png' });
    }
    check(`${name}: All filter, Add question still there`, (await shown(P, '#main [data-act="filter"][data-f="all"], #main [data-act="addq"]')).length >= 1);
    check(`${name}: no horizontal overflow`, (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    if (name === 'phone') await P.screenshot({ path: SHOT + 'clean-phone.png' });
    // Revise shows its own controls
    await P.evaluate(() => { const s = sections()[0]; touchMeta(m => { m.rev[s.topics[0].items[0].id] = 1; }); go('revise'); }); await P.waitForTimeout(400);
    check(`${name}: Revise offers Starred pick`, (await P.locator('#rv_pick option[value="flag"]').count()) === 1);
    check(`${name}: Revise shows starred count`, /1\s*starred/.test(await P.textContent('.rv-stats')));
    await P.selectOption('#rv_pick', 'flag'); await P.waitForTimeout(200);
    await P.click('[data-act="rvstart"]'); await P.waitForTimeout(300); await P.click('[data-act="rvshow"]'); await P.waitForTimeout(300);
    const rvb = await shown(P, '#main [data-act="rvagain"], #main [data-act="rvgot"], #main [data-act="rvedit"]');
    check(`${name}: Revise card shows Revise again, Got it, Edit`, rvb.length === 3, rvb.join(','));
    check(`${name}: Revise card shows notes, Deep dive, Resources`, (await P.locator('#main .mynotes').count()) === 1 && (await P.locator('#main details.rv-more').count()) === 2);
    check(`${name}: Revise notes not width-capped`, await P.evaluate(() => { const m = document.querySelector('#main .mynotes .md, #main .mynotes'); return getComputedStyle(document.querySelector('#main .md') || m).maxWidth === 'none'; }));
    if (name === 'desktop') await P.screenshot({ path: SHOT + 'clean-revise.png' });
    await ctx.close();
  }
  // Focus view: Add question button, no progress in notebook mode
  for (const hp of [false, true]) {
    const { ctx, P } = await setup({ width: 1440, height: 900 }, hp);
    await P.evaluate(() => { ui.focus = true; saveUi(); render(); }); await P.waitForTimeout(400);
    const add = P.locator('.fm-nav .fm-addq');
    check(`focus (${hp ? 'notebook' : 'tracking'}): Add question shown`, (await add.count()) === 1 && await add.isVisible());
    if (hp) {
      check('focus notebook: no %, done count, tick dots or Mark as Done', (await shown(P, '.fm-progress, .fm-nav-title>span:last-child, .fm-dot, .fm-mark')).length === 0);
      check('focus notebook: Previous / Next still there', (await shown(P, '[data-act="focus-prev"], [data-act="focus-next"]')).length === 2);
    }
    const before = await P.evaluate(() => sections()[0].topics[0].items.length);
    await add.click(); await P.waitForTimeout(300);
    await P.fill('#dlg textarea', 'New focus question A\nNew focus question B'); await P.click('#dlg .btn.pri'); await P.waitForTimeout(400);
    const r = await P.evaluate(() => { const t = sections()[0].topics[0]; return { n: t.items.length, last: t.items[t.items.length - 1].q }; });
    check(`focus (${hp ? 'notebook' : 'tracking'}): adds questions to the current topic`, r.n === before + 2 && r.last === 'New focus question B', JSON.stringify(r));
    if (hp) await P.screenshot({ path: SHOT + 'clean-focus.png' });
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
