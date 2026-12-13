async page => {
  // Study page extras: subtopic arrow works with filters, inline rename of topics and notes (pencil + F2), hide the chapter list
  // completely, weekly streak chip in the top corner (+ details), garden growth path, timer auto-stops after 5 minutes away.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const seed = () => { const it = (id, q, sub) => Object.assign({ id, q, a: 'Answer', tags: [] }, sub ? { sub } : {});
    S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Core', subs: [{ id: 'u1', name: 'Beans' }], items: [it('a', 'What is DI?'), it('b', 'Bean scopes', 'u1'), it('c', 'Bean lifecycle', 'u1')] }, { id: 't2', name: 'Web', items: [it('d', 'What is MVC?')] }] };
    S.meta.order = ['sb']; S.meta.known = ['sb']; S.meta.done = { a: 1 }; S.meta.tasks = {}; S.dirty = {}; persistLocal(); };
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400); await P.evaluate(seed); await P.evaluate(() => render()); return { ctx, P };
  };
  const subRows = P => P.locator('#content .sub-g [id^=it-]').count();

  for (const theme of ['notebook', 'neetcode']) {
    const { ctx, P } = await mk({ width: 1440, height: 900 }, { theme, openT: { t1: 1, t2: 1 } });
    await P.evaluate(() => go('sec-sb')); await P.waitForTimeout(400);
    if (theme === 'notebook') await P.evaluate(() => { ui.nbOpen = { sb: 't1' }; render(); });
    await P.waitForTimeout(200);
    // subtopic arrow
    check(`${theme}: subtopic starts open`, await subRows(P) === 2);
    await P.click('#content .sub-tog'); await P.waitForTimeout(200);
    check(`${theme}: arrow collapses the subtopic`, await subRows(P) === 0 && (await P.getAttribute('#content .sub-tog', 'aria-expanded')) === 'false');
    await P.click('#content .sub-tog'); await P.waitForTimeout(200);
    await P.click('#content [data-act=filter][data-f=todo]'); await P.waitForTimeout(250);
    check(`${theme}: with the To Do filter on, subtopic shows its notes`, await subRows(P) === 2);
    await P.click('#content .sub-tog'); await P.waitForTimeout(200);
    check(`${theme}: with the To Do filter on, the arrow still collapses (bug fix)`, await subRows(P) === 0);
    await P.click('#content .sub-tog'); await P.waitForTimeout(200);
    check(`${theme}: …and expands again`, await subRows(P) === 2);
    await P.click('#content .sub-tog'); await P.waitForTimeout(150);
    await P.evaluate(() => { ui.focusItem = 'c'; ui.svNone = false; saveUi(); render(); }); await P.waitForTimeout(200);
    check(`${theme}: opening a note inside a collapsed subtopic reopens it`, await P.locator('#content #it-c').count() === 1);
    await P.click('#content [data-act=filter][data-f=all]'); await P.waitForTimeout(200);
    // inline rename: topic
    await P.hover('#content .sv-topic[data-tid=t1] .sv-th'); await P.click('#content .sv-topic[data-tid=t1] [data-act=itopic]'); await P.waitForTimeout(150);
    check(`${theme}: topic pencil turns the title into a field with the name`, (await P.inputValue('#content .inl-topic')) === 'Core');
    await P.fill('#content .inl-topic', 'Core concepts'); await P.keyboard.press('Enter'); await P.waitForTimeout(250);
    check(`${theme}: Enter saves the topic name`, await P.evaluate(() => S.secs.sb.topics[0].name) === 'Core concepts' && (await P.textContent('#content .sv-topic[data-tid=t1] h3')) === 'Core concepts');
    check(`${theme}: topic stays open after renaming`, await P.locator('#content .sv-topic[data-tid=t1].open').count() === 1);
    await P.focus('#content .sv-topic[data-tid=t2] .sv-tt'); await P.keyboard.press('F2'); await P.waitForTimeout(150);
    await P.fill('#content .inl-topic', 'Nope'); await P.keyboard.press('Escape'); await P.waitForTimeout(200);
    check(`${theme}: F2 on a topic opens rename; Esc cancels`, await P.evaluate(() => S.secs.sb.topics[1].name) === 'Web');
    // inline rename: note
    await P.hover('#content #it-a'); await P.click('#content #it-a [data-act=iqrow]'); await P.waitForTimeout(150);
    check(`${theme}: note pencil turns the row title into a field`, (await P.inputValue('#content .inl-row')) === 'What is DI?');
    await P.fill('#content .inl-row', 'What is dependency injection?'); await P.keyboard.press('Enter'); await P.waitForTimeout(250);
    check(`${theme}: Enter saves the note title (notes and answer untouched)`, await P.evaluate(() => { const i = S.secs.sb.topics[0].items[0]; return i.q === 'What is dependency injection?' && i.a === 'Answer'; }));
    await P.focus('#content #it-d .sv-q'); await P.keyboard.press('F2'); await P.waitForTimeout(150);
    await P.fill('#content .inl-row', 'MVC in Spring'); await P.locator('#content .inl-row').blur(); await P.waitForTimeout(250);
    check(`${theme}: F2 on a note row renames it; leaving the field saves`, await P.evaluate(() => S.secs.sb.topics[1].items[0].q) === 'MVC in Spring');
    await P.focus('#content #it-d .sv-q'); await P.keyboard.press('F2'); await P.waitForTimeout(150); await P.fill('#content .inl-row', '   '); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check(`${theme}: an empty title is not saved`, await P.evaluate(() => S.secs.sb.topics[1].items[0].q) === 'MVC in Spring');
    // one control for the chapter list: the sidebar collapse icon ( [ ) — no separate Hide chapters button
    const room = () => P.evaluate(() => $('.sv-mid').getBoundingClientRect().width + ($('.sv-detail') && getComputedStyle($('.sv-detail')).display !== 'none' ? $('.sv-detail').getBoundingClientRect().width : 0));
    check(`${theme}: single toggle — no Hide chapters button, one collapse icon in the sidebar`, await P.locator('[data-act=sv-hide]').count() === 0 && await P.locator('.sv-side [data-act=sv-rail]').count() === 1 && await P.locator('[data-act=sv-rail]').count() === 1, JSON.stringify(await P.evaluate(() => ({ hide: document.querySelectorAll('[data-act=sv-hide]').length, rail: [...document.querySelectorAll('[data-act=sv-rail]')].map(b => b.parentElement.className), w: innerWidth }))));
    const r0 = await room();
    await P.click('[data-act=sv-rail]'); await P.waitForTimeout(350);
    check(`${theme}: collapse icon shrinks the list to the slim rail`, await P.evaluate(() => $('.sv').classList.contains('sv-rail') && $('.sv-side').getBoundingClientRect().width < 80));
    check(`${theme}: the freed room goes to the list and editor`, (await room()) > r0);
    check(`${theme}: the rail has the expand icon (one control, state-aware)`, await P.locator('[data-act=sv-rail]').count() === 1 && (await P.getAttribute('[data-act=sv-rail]', 'aria-expanded')) === 'false' && /Expand/.test(await P.getAttribute('[data-act=sv-rail]', 'aria-label')));
    await P.reload(); await P.waitForTimeout(500);
    check(`${theme}: stays collapsed after a reload`, await P.evaluate(() => $('.sv').classList.contains('sv-rail')));
    await P.click('#content'); await P.keyboard.press('['); await P.waitForTimeout(300);
    check(`${theme}: [ key expands it again`, await P.evaluate(() => !$('.sv').classList.contains('sv-rail') && getComputedStyle($('.sv-side')).display !== 'none'));
    await P.evaluate(() => { ui.svHide = true; saveUi(); render(); }); await P.waitForTimeout(200);
    check(`${theme}: an old saved "hidden" layout can't strand the list`, await P.evaluate(() => getComputedStyle($('.sv-side')).display !== 'none' && !$('.sv').classList.contains('sv-hide')));
    check(`${theme}: no garden strip when nothing repeats`, await P.locator('.gds').count() === 0);
    await ctx.close();
  }

  // growth streak in the header: weekdays grow the plant (seed → tree), a missed weekday is a dot, Sat / Sun optional (flowers / fruit)
  const atTime = async (vp, u, when, opts) => { const r = await mk(vp, u, opts); await r.P.clock.setFixedTime(new Date(when)); await r.P.evaluate(() => render()); return r; };
  const WED = '2026-12-09T10:00:00', SAT = '2026-12-12T10:00:00';
  { const { ctx, P } = await atTime({ width: 1440, height: 900 }, { theme: 'notebook' }, WED);
    await P.evaluate(() => go('sec-sb')); await P.waitForTimeout(300);
    const chip = () => P.locator('.stk:visible').first();
    const num = async () => (await chip().locator('.stk-n').textContent()).trim();
    const li = i => chip().locator('.wkr li').nth(i);
    const rowMatches = () => P.evaluate(() => { const s = streakInfo(), li = [...[...document.querySelectorAll('.stk')].find(e => e.offsetWidth).querySelectorAll('.wkr li')];
      return li.length === 7 && s.week.every((w, i) => li[i].classList.contains(w.wk ? (w.on ? 'on' : 'rest') : w.on ? 'on' : w.miss ? 'miss' : 'open') && (w.miss ? !!li[i].querySelector('.wkr-dot') : !li[i].querySelector('.wkr-dot'))); });
    check('no habits yet: no streak in the header', await P.locator('.stk:visible').count() === 0 && await P.evaluate(() => document.body.classList.contains('no-habits')));
    await P.evaluate(() => { const a = addTask('Read 20 pages', dayOff(0)); touchTask(a, x => repSet(x, 'd')); render(); }); await P.waitForTimeout(150);
    check('chip in the header: 0 trees (dimmed), not lit', await chip().isVisible() && await num() === '0' && await P.locator('.stk-tr.zero:visible').count() === 1 && await P.locator('.stk.lit:visible').count() === 0);
    check('chip sits with the right-hand header icons', await P.evaluate(() => { const c = [...document.querySelectorAll('.stk')].find(e => e.offsetWidth).getBoundingClientRect(), g = $('#ghRefresh').getBoundingClientRect(); return c.left > innerWidth / 2 && Math.abs(c.top + c.height / 2 - (g.top + g.height / 2)) < 6; }));
    check('Wednesday, nothing done: Mon + Tue are dots, today the goal, Sat / Sun optional (no dot)', await rowMatches() && await chip().locator('.wkr li.miss').count() === 2 && await chip().locator('.wkr li.td.open').count() === 1 && await chip().locator('.wkr li.rest').count() === 2 && await chip().locator('.wkr .wkr-dot').count() === 2);
    // history (dates around Wed 9 Dec 2026): habit ticked Tue 1 – Fri 4, Sat 5 + Sun 6, Tue 8; Mon 7 only timer time (1h), Mon 30 Nov a finished task
    await P.evaluate(() => { const t = tasks().find(x => x.t === 'Read 20 pages'); touchTask(t.id, x => { x.h = { '2026-12-01': 1, '2026-12-02': 1, '2026-12-03': 1, '2026-12-04': 1, '2026-12-05': 1, '2026-12-06': 1, '2026-12-08': 1 }; x.m = { '2026-12-07': 3600 }; });
      const p = addTask('Done long ago', '2026-11-30'); touchTask(p, x => { x.done = new Date('2026-11-30T10:00:00').getTime(); }); render(); });
    check('5 ticked weekdays → 1 tree; weekend ticks, timer time and finished tasks do not count', await P.evaluate(() => { const s = streakInfo(); return s.n === 5 && s.trees === 1 && !s.ord['2026-12-05'] && !s.ord['2026-12-06'] && !s.ord['2026-12-07'] && !s.ord['2026-11-30']; }) && await num() === '1');
    check('a missed weekday does not reset: Fri 4 = Plant (4th), Tue 8 = Tree (5th)', await P.evaluate(() => { const s = streakInfo(); return s.ord['2026-12-04'] === 4 && s.ord['2026-12-08'] === 5 && !s.ord['2026-12-07']; }) && /Tree/.test(await li(1).getAttribute('title')) && await li(1).evaluate(e => e.classList.contains('tree')));
    check('stages per active weekday: seed, sprout, seedling, plant, tree, then seed again', await P.evaluate(() => [1, 2, 3, 4, 5, 6, 10, 11].map(n => stkPlant(n)[0]).join() === 'Seed,Sprout,Seedling,Plant,Tree,Seed,Tree,Seed' && stkPlant(0) === null));
    check('chip week row matches the history (Mon 7 a dot)', await rowMatches() && await li(0).evaluate(e => e.classList.contains('miss')));
    check('today not done yet: the next stage is the goal (Seed of tree 2)', /today: Seed/.test(await li(2).getAttribute('title')) && await P.locator('.stk.lit:visible').count() === 0);
    // only habit ticks count: a finished Plans task or timer time today does not
    await P.evaluate(() => { const id = addTask('Plain', dayOff(0)); touchTask(id, x => { x.done = Date.now(); }); render(); });
    check('finishing a Plans task today does not grow the plant', await P.locator('.stk.lit:visible').count() === 0 && !(await li(2).evaluate(e => e.classList.contains('on'))));
    await P.evaluate(() => { const t = tasks().find(x => x.t === 'Plain'); dropTasks([t.id]); render(); });
    await P.evaluate(() => { tmStart(tasks().find(x => x.t === 'Read 20 pages').id); ui.tmr.at = Date.now() - 90000; ui.tmr.la = Date.now(); saveUi(); render(); });
    check('a running timer does not count either', await P.locator('.stk.lit:visible').count() === 0 && await P.evaluate(() => streakInfo().n === 5));
    await P.evaluate(() => { ui.tmr = null; saveUi(); render(); });
    await P.evaluate(() => { const t = tasks().find(x => x.t === 'Read 20 pages'); touchTask(t.id, x => { x.h[dayOff(0)] = 1; }); render(); });
    check('ticking a habit today: lit, today grows a Seed', await P.locator('.stk.lit:visible').count() === 1 && await li(2).evaluate(e => e.classList.contains('on')) && /Seed/.test(await li(2).getAttribute('title')) && await P.evaluate(() => streakInfo().n === 6));
    // details dialog
    await chip().click(); await P.waitForTimeout(250);
    check('details: trees grown + where the plant is', /1 tree grown/.test(await P.textContent('#dlg .stk-big')) && /Seed \(1 of 5\)/.test(await P.textContent('#dlg .stk-big')) && /4 more weekdays to the next tree/.test(await P.textContent('#dlg .stk-big')));
    check('details: Mon–Sun row, Sat / Sun marked optional', await P.locator('#dlg .wkr-big li').count() === 7 && (await P.$$eval('#dlg .wkr-big .wkr-d', x => x.map(y => y.textContent).join())) === 'Mon,Tue,Wed,Thu,Fri,Sat,Sun' && (await P.$$eval('#dlg .wkr-big li.wk small', x => x.map(y => y.textContent).join())) === 'optional,optional');
    check('details: progress bar to the next tree (1 of 5)', (await P.getAttribute('#dlg .stk-bar', 'aria-valuenow')) === '1' && (await P.getAttribute('#dlg .stk-bar', 'aria-valuemax')) === '5');
    check('details: last weekend shows flowers (Sat) and fruit (Sun) on the plant', await P.locator('#dlg .stk-grid i[title^="2026-12-05"] .gd-deco circle[fill="#f28fb3"]').count() > 0 && await P.locator('#dlg .stk-grid i[title^="2026-12-06"] .gd-deco circle[fill="#e0533d"]').count() > 0);
    check('details: 4-week calendar — dots on missed weekdays only, nothing on skipped weekends', await P.locator('#dlg .stk-grid i').count() === 28 && await P.locator('#dlg .stk-grid i.miss .wkr-dot').count() === await P.locator('#dlg .stk-grid i.miss').count() && await P.locator('#dlg .stk-grid i.rest .wkr-dot').count() === 0 && await P.locator('#dlg .stk-grid i.rest').count() > 0 && /2026-12-07 · no activity/.test(await P.locator('#dlg .stk-grid i.miss').last().getAttribute('title')));
    check('details: no Open garden button', await P.locator('#dlg [data-r=garden]').count() === 0);
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(200);
    check('desktop: the week lives in the header (no extra card on the Study page)', await P.evaluate(() => { go('sec-sb'); return !document.querySelector('.gds') && !document.querySelector('.wkg'); }));
    await ctx.close(); }

  // weekend: optional — skipping is no miss, doing something adds flowers (Sat) without growing a stage
  { const { ctx, P } = await atTime({ width: 1440, height: 900 }, { theme: 'notebook' }, SAT);
    await P.evaluate(() => { const a = addTask('Read', dayOff(0)); touchTask(a, x => { repSet(x, 'd'); x.h = { '2026-12-07': 1, '2026-12-08': 1, '2026-12-09': 1, '2026-12-10': 1, '2026-12-11': 1 }; }); render(); });
    const chip = P.locator('.stk:visible').first(), sat = chip.locator('.wkr li').nth(5);
    check('Saturday, not done: optional (no dot, not "today not done"), Fri grew a tree', await sat.evaluate(e => e.classList.contains('rest') && !e.querySelector('.wkr-dot')) && /weekend: optional, adds flowers/.test(await chip.getAttribute('title')) && !/today not done/.test(await chip.getAttribute('title')) && (await chip.locator('.stk-n').textContent()) === '1');
    await P.evaluate(() => { const t = tasks().find(x => x.t === 'Read'); touchTask(t.id, x => { x.h[dayOff(0)] = 1; }); render(); });
    check('Saturday done: flowers on the tree, lit, no new stage or tree', await sat.evaluate(e => e.classList.contains('on') && e.querySelectorAll('.gd-deco circle[fill="#f28fb3"]').length > 0) && await P.locator('.stk.lit:visible').count() === 1 && await P.evaluate(() => streakInfo().n === 5 && streakInfo().trees === 1));
    await ctx.close(); }

  // idle: no activity for 5+ minutes → stops and logs only up to the last activity
  { const { ctx, P } = await mk({ width: 1440, height: 900 }, { theme: 'notebook' });
    await P.evaluate(() => { const a = addTask('Read 20 pages', dayOff(0)); touchTask(a, x => repSet(x, 'd')); tmStart(a); const r = ui.tmr; r.at = Date.now() - 20 * 60000; r.acc = 0; r.la = Date.now() - 8 * 60000; saveUi(); });
    await P.waitForTimeout(900);
    const t = await P.evaluate(() => tasks().find(x => x.t === 'Read 20 pages'));
    check('idle 5 min: timer stops by itself', await P.evaluate(() => !ui.tmr) && await P.locator('#tmr').count() === 0);
    check('idle 5 min: logs only up to the last activity (12 of 20 min)', t.m[await P.evaluate(() => dayOff(0))] === 12 * 60, String(t.m[await P.evaluate(() => dayOff(0))]));
    check('idle 5 min: toast says why', /Stopped after 5 min away · logged 12m/.test(await P.textContent('#toast span')));
    await P.evaluate(() => tmStart(tasks().find(x => x.t === 'Read 20 pages').id)); await P.evaluate(() => { ui.tmr.at = Date.now() - 20 * 60000; ui.tmr.la = Date.now() - 4 * 60000; saveUi(); });
    await P.keyboard.press('Shift'); await P.waitForTimeout(700);
    check('activity within 5 min keeps the timer running', await P.evaluate(() => !!ui.tmr && Date.now() - ui.tmr.la < 5000));
    await P.click('#tmr [data-act=tm-pause]'); await P.evaluate(() => { ui.tmr.la = Date.now() - 30 * 60000; saveUi(); }); await P.waitForTimeout(700);
    check('a paused timer is not stopped for being idle', await P.evaluate(() => !!ui.tmr && !ui.tmr.at));
    await P.click('#tmr [data-act=tm-pause]'); await P.evaluate(() => { ui.tmr.at = Date.now() - 60 * 60000; ui.tmr.acc = 0; ui.tmr.la = Date.now() - 50 * 60000; saveUi(); });
    await P.reload(); await P.waitForTimeout(900);
    check('reopened after being away: stops and logs up to the last activity (10m)', await P.evaluate(() => !ui.tmr) && /logged 10m/.test(await P.textContent('#toast span')));
    await ctx.close(); }

  for (const w of [820, 1000, 1100, 1200, 1280, 1400, 1500]) {
    const { ctx, P } = await mk({ width: w, height: 800 }, { theme: 'notebook' });
    await P.evaluate(() => { const a = addTask('Read', dayOff(0)); touchTask(a, x => { repSet(x, 'd'); x.h = {}; for (let i = 1; i < 12; i++) x.h[dayOff(-i)] = 1; }); render(); });
    await P.waitForTimeout(200);
    const r = await P.evaluate(() => { const v = [...document.querySelectorAll('.stk')].filter(e => e.offsetWidth); if (v.length !== 1) return 'chips ' + v.length;
      const els = [...document.querySelectorAll('.top button, .top .overall, #appTitle')].filter(e => e.offsetWidth), hits = [];
      els.forEach((a, i) => els.slice(i + 1).forEach(b => { if (a.contains(b) || b.contains(a)) return; const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); if (x.left < y.right - 1 && x.right > y.left + 1 && x.top < y.bottom - 1 && x.bottom > y.top + 1) hits.push((a.id || a.className) + ' × ' + (b.id || b.className)); }));
      const nav = [...document.querySelectorAll('.top nav.views')].find(x => x.offsetWidth);
      return hits.length ? 'overlaps ' + hits.join(', ') : nav && nav.scrollWidth > nav.clientWidth + 1 ? 'tabs cut off' : document.documentElement.scrollWidth > innerWidth ? 'page overflow' : 'ok'; });
    check(`${w}px header: one streak chip with the week, nothing overlapping or cut off`, r === 'ok' && await P.locator('.stk:visible .wkr-chip li').count() === 7, r);
    await ctx.close();
  }

  // trees: every 5 active weekdays grows one; 4 trees = 1 tree field
  { const { ctx, P } = await atTime({ width: 1440, height: 900 }, { theme: 'notebook' }, WED);
    const setDays = n => P.evaluate(n => { const id = (tasks().find(x => x.t === 'Read') || {}).id || addTask('Read', dayOff(0)); touchTask(id, x => { repSet(x, 'd'); x.h = {}; for (let i = 0, c = 0; c < n; i++) { const d = dayOff(-i); if (!isWkend(d)) { x.h[d] = 1; c++; } } }); render(); }, n);
    const chip = P.locator('.stk:visible').first();
    await setDays(11);
    check('11 active weekdays → chip shows 2 trees; today is a Seed', (await chip.locator('.stk-n').textContent()) === '2' && /2 trees grown · Seed/.test(await chip.getAttribute('title')));
    await chip.click(); await P.waitForTimeout(250);
    check('details: 2 trees grown, 2 of 4 towards a field', /2 trees grown/.test(await P.textContent('#dlg')) && /^2\/4$/.test((await P.textContent('#dlg .stk-stats .stk-stat:nth-child(1) b')).trim()));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/streak-trees.png' });
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(200);
    await setDays(20); await chip.click(); await P.waitForTimeout(250);
    check('20 active weekdays → 4 trees = 1 tree field', await P.evaluate(() => { const s = streakInfo(); return s.trees === 4 && s.fields === 1 && s.loose === 0; }) && (await P.textContent('#dlg .stk-stats .stk-stat:nth-child(2) b')).trim() === '1' && await P.locator('#dlg .stk-stats .stk-stat:nth-child(2) .fld-svg').count() === 1);
    await ctx.close(); }

  { const { ctx, P } = await atTime({ width: 390, height: 844 }, { theme: 'notebook', mobApp: true }, WED, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { const a = addTask('Read 20 pages', dayOff(0)); touchTask(a, x => { repSet(x, 'd'); x.h = { [dayOff(-1)]: 1 }; }); ui.mHome = true; go('sec-sb'); });
    await P.waitForTimeout(400);
    check('phone home: top bar shows the tree count only', await P.locator('.mob-bar .stk:visible').count() === 1 && (await P.locator('.mob-bar .stk:visible .stk-n').textContent()) === '0' && await P.locator('.mob-bar .wkr-chip li:visible').count() === 0);
    check('phone home: This week card above General Notes, names shown', await P.locator('.mob-body .wkg:visible').count() === 1 && await P.locator('.mob-body .wkr small:visible').count() === 7 && await P.evaluate(() => document.querySelector('.mob-body .wkg').compareDocumentPosition(document.querySelector('.mob-gn')) & 4));
    check('phone home: no sideways overflow', await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await P.locator('.mob-body .wkg-h').tap(); await P.waitForTimeout(300);
    check('phone: tapping the card opens the details', await P.locator('#dlg[open] .wkr-big').count() === 1);
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(200);
    await P.locator('.mob-bar .stk:visible').tap(); await P.waitForTimeout(300);
    check('phone: tapping the tree count opens the details', await P.locator('#dlg[open] .wkr-big').count() === 1);
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(200);
    await P.evaluate(() => go('data')); await P.waitForTimeout(300);
    check('phone: not shown on inner pages with a Back button', await P.locator('.mob-bar .stk:visible').count() === 0 || await P.locator('.mob-back').count() === 0);
    await ctx.close(); }

  { const { ctx, P } = await mk({ width: 393, height: 852 }, { theme: 'neetcode' });
    await P.waitForTimeout(300);
    check('classic phone header: app name still visible next to the timer and tree count', await P.evaluate(() => { const t = $('#appTitle').getBoundingClientRect(); return t.width >= 60 && document.documentElement.scrollWidth <= innerWidth; }));
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
