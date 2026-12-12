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
    // hide chapter list
    const w0 = await P.evaluate(() => $('.sv-mid').getBoundingClientRect().width);
    await P.click('[data-act=sv-hide]'); await P.waitForTimeout(350);
    check(`${theme}: Hide chapters removes the chapter list completely`, await P.evaluate(() => getComputedStyle($('.sv-side')).display === 'none') && (await P.evaluate(() => $('.sv-mid').getBoundingClientRect().left)) < 5);
    check(`${theme}: the list column gets the room`, (await P.evaluate(() => $('.sv-mid').getBoundingClientRect().width)) > w0);
    check(`${theme}: button now says Show chapters`, /Show chapters/.test(await P.textContent('[data-act=sv-hide]')) && (await P.getAttribute('[data-act=sv-hide]', 'aria-pressed')) === 'true');
    await P.reload(); await P.waitForTimeout(500);
    check(`${theme}: stays hidden after a reload`, await P.evaluate(() => getComputedStyle($('.sv-side')).display === 'none'));
    await P.click('#content'); await P.keyboard.press('\\'); await P.waitForTimeout(300);
    check(`${theme}: \\ key shows it again`, await P.evaluate(() => getComputedStyle($('.sv-side')).display !== 'none' && !ui.svHide));
    await P.keyboard.press('\\'); await P.waitForTimeout(200);
    check(`${theme}: \\ key hides it`, await P.evaluate(() => !!ui.svHide)); await P.click('[data-act=sv-hide]'); await P.waitForTimeout(200);
    check(`${theme}: no garden strip when nothing repeats`, await P.locator('.gds').count() === 0);
    await ctx.close();
  }

  // streak in the top corner + growth path + idle auto-stop
  { const { ctx, P } = await mk({ width: 1440, height: 900 }, { theme: 'notebook' });
    await P.evaluate(() => go('sec-sb')); await P.waitForTimeout(300);
    const chip = () => P.locator('.stk:visible').first();
    const num = async () => (await chip().locator('>b').textContent()).trim();
    check('streak chip in the top corner, 0 with an empty pot, not lit', await chip().isVisible() && await num() === '0' && await P.locator('.stk.lit:visible').count() === 0 && await chip().locator('.stk-now .gd-pl').evaluate(g => !g.innerHTML.trim()));
    check('chip sits with the right-hand header icons', await P.evaluate(() => { const c = [...document.querySelectorAll('.stk')].find(e => e.offsetWidth).getBoundingClientRect(), g = $('#ghRefresh').getBoundingClientRect(); return c.left > innerWidth / 2 && Math.abs(c.top + c.height / 2 - (g.top + g.height / 2)) < 6; }));
    check('chip shows this week as 7 plant pots (no dots)', await chip().locator('.stk-w .stk-ic').count() === 7 && await chip().locator('.stk-w .stk-ic.td').count() === 1 && await chip().locator('.stk-w i').count() === 0);
    // history: done yesterday and the 2 days before; a gap; older run of 5
    await P.evaluate(() => { const a = addTask('Read 20 pages', dayOff(0)); touchTask(a, x => { repSet(x, 'd'); x.m = {}; x.h = {}; [1, 2, 3].forEach(i => x.h[dayOff(-i)] = 1); [5, 6, 7, 8, 9].forEach(i => x.m[dayOff(-i)] = 600); x.m[dayOff(-10)] = 30; }); render(); });
    check('streak counts from yesterday while today is not done yet (3), not lit', await num() === '3' && await P.locator('.stk.lit:visible').count() === 0);
    check('day 3 of the streak shows a Seedling', /Seedling/.test(await chip().getAttribute('title')));
    check('streak info: best run 5, under a minute does not count', await P.evaluate(() => { const s = streakInfo(); return s.n === 3 && s.best === 5 && !actOn(s.a[dayOff(-10)]); }));
    check('this week: a plant on each active day', await P.evaluate(() => { const s = streakInfo(); return [...document.querySelectorAll('.stk')].find(e => e.offsetWidth).querySelectorAll('.stk-w .stk-ic.on').length === s.week.filter(w => w.on).length; }));
    check('plant per streak day: seed, sprout, seedling, bush, young tree, tree, fruit tree, then seed again', await P.evaluate(() => [1, 2, 3, 4, 5, 6, 7, 8, 14, 15].map(n => stkPlant(n)[0]).join() === 'Seed,Sprout,Seedling,Bush,Young tree,Tree,Fruit tree,Seed,Fruit tree,Seed' && stkPlant(0) === null));
    // a plain Plans task done today counts
    await P.evaluate(() => { const id = addTask('Plain', dayOff(0)); touchTask(id, x => { x.done = Date.now(); }); render(); });
    check('finishing any Plans task today lights it and extends to 4', await num() === '4' && await P.locator('.stk.lit:visible').count() === 1);
    await P.evaluate(() => { const t = tasks().find(x => x.t === 'Plain'); dropTasks([t.id]); render(); });
    // timer: a minute on the clock counts, live
    await P.evaluate(() => { tmStart(tasks().find(x => x.t === 'Read 20 pages').id); ui.tmr.at = Date.now() - 90000; ui.tmr.la = Date.now(); saveUi(); });
    await P.waitForTimeout(800);
    check('a running timer past 1 minute counts for today (live)', await num() === '4');
    check('no trees before 7 days in a row', await chip().locator('.stk-trees').count() === 0);
    // details dialog
    await chip().click(); await P.waitForTimeout(250);
    check('tap opens the week details', /4 days in a row/.test(await P.textContent('#dlg .stk-big')) && /Best: 5 days/.test(await P.textContent('#dlg .stk-big')));
    check('details: Mon–Sun, each with its plant and stage name', await P.locator('#dlg .stk-week li').count() === 7 && (await P.$$eval('#dlg .stk-week li>span:first-child', x => x.map(y => y.textContent).join())) === 'Mon,Tue,Wed,Thu,Fri,Sat,Sun' && await P.locator('#dlg .stk-week li .stk-ic').count() === 7 && /Bush/.test(await P.textContent('#dlg .stk-week li.td')));
    check('details: next tree countdown', /Next tree in 3 days/.test(await P.textContent('#dlg .stk-big')));
    check('details: 4-week calendar, 7 columns, plants on active days', await P.locator('#dlg .stk-grid i').count() === 28 && await P.locator('#dlg .stk-grid span').count() === 7 && await P.locator('#dlg .stk-grid i.on .gd-svg').count() === await P.locator('#dlg .stk-grid i.on').count());
    await P.click('#dlg [data-r=garden]'); await P.waitForTimeout(300);
    check('details: Open garden goes to Plans → Garden', await P.evaluate(() => route().v === 'todo' && ui.tdView === 'garden'));
    check('garden cards show the growth path (6 stages, current ringed)', await P.locator('.gd-card .gd-path li').count() === 6 && await P.locator('.gd-card .gd-path li.cur').count() === 1 && /stage \d of 6/.test(await P.getAttribute('.gd-card .gd-path', 'aria-label')));
    // idle: no activity for 5+ minutes → stops and logs only up to the last activity
    await P.evaluate(() => { const r = ui.tmr; r.at = Date.now() - 20 * 60000; r.acc = 0; r.la = Date.now() - 8 * 60000; saveUi(); });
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
    check('no Today\'s garden strip on the Study page', await P.evaluate(() => { go('sec-sb'); return !document.querySelector('.gds'); }));
    await ctx.close(); }

  for (const w of [1100, 820]) {
    const { ctx, P } = await mk({ width: w, height: 800 }, { theme: 'notebook' });
    await P.waitForTimeout(200);
    const r = await P.evaluate(() => { const v = [...document.querySelectorAll('.stk')].filter(e => e.offsetWidth); if (v.length !== 1) return 'count ' + v.length; const c = v[0].getBoundingClientRect();
      const hits = [...document.querySelectorAll('.top button, .top h1 span:not(.stk-slot), .top .overall')].filter(e => !v[0].contains(e) && e.offsetWidth).filter(e => { const b = e.getBoundingClientRect(); return b.left < c.right - 1 && b.right > c.left + 1 && b.top < c.bottom - 1 && b.bottom > c.top + 1; });
      return hits.length ? 'overlaps ' + hits.map(h => h.id || h.className).join() : 'ok'; });
    check(`${w}px: one streak chip, not overlapping other header items`, r === 'ok', r);
    await ctx.close();
  }

  // trees: every 7 days in a row grows one
  { const { ctx, P } = await mk({ width: 1440, height: 900 }, { theme: 'notebook' });
    await P.evaluate(() => { const a = addTask('Read', dayOff(0)); touchTask(a, x => { repSet(x, 'd'); x.h = {}; for (let i = 0; i < 16; i++) x.h[dayOff(-i)] = 1; }); render(); });
    const chip = P.locator('.stk:visible').first();
    check('16 days in a row → 2 trees in the chip, day 16 is a Sprout', (await chip.locator('.stk-trees b').textContent()) === '2' && /Sprout/.test(await chip.getAttribute('title')) && /2 trees grown/.test(await chip.getAttribute('title')));
    await chip.click(); await P.waitForTimeout(250);
    check('details: Trees grown 2, with 2 trees drawn', /Trees grown: 2/.test(await P.textContent('#dlg')) && await P.locator('#dlg .stk-forest .gd-svg').count() === 2);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/streak-trees.png' });
    await ctx.close(); }

  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { const a = addTask('Read 20 pages', dayOff(0)); touchTask(a, x => { repSet(x, 'd'); x.h = { [dayOff(-1)]: 1 }; }); ui.mHome = true; go('sec-sb'); });
    await P.waitForTimeout(400);
    check('phone home: streak chip in the top bar (compact)', await P.locator('.mob-bar .stk:visible').count() === 1 && (await P.locator('.mob-bar .stk:visible >b').textContent()) === '1');
    check('phone home: no sideways overflow', await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await P.locator('.mob-bar .stk:visible').tap(); await P.waitForTimeout(300);
    check('phone: tap opens the week details', await P.locator('#dlg[open] .stk-week').count() === 1);
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(200);
    await P.evaluate(() => go('data')); await P.waitForTimeout(300);
    check('phone: not shown on inner pages with a Back button', await P.locator('.mob-bar .stk:visible').count() === 0 || await P.locator('.mob-back').count() === 0);
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
