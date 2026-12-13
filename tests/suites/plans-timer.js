async page => {
  // Plans: focus timer (start / pause / stop, logs time per day, caps, survives reload, one at a time), the global header timer
  // (study time with no task, today + this week, undo, sync), and the phone layout. The separate Garden view was removed.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const seed = () => { const it = (id, q) => ({ id, q, a: 'Answer', tags: [] });
    S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A'), it('b', 'B')] }] };
    S.meta.order = ['sb']; S.meta.known = ['sb']; S.meta.done = { a: 1 };
    S.meta.tasks = { kold: { t: 'Old task', due: '', done: 0, at: 1, u: 1 } }; S.dirty = {}; persistLocal(); };
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400); await P.evaluate(seed); await P.evaluate(() => render()); return { ctx, P };
  };
  const notes = P => P.evaluate(() => JSON.stringify(S.secs.sb.topics) + JSON.stringify(S.meta.done));
  const task = (P, t) => P.evaluate(t => { const x = tasks().find(y => y.t === t); return x ? JSON.parse(JSON.stringify(x)) : null; }, t);
  const back = async (P, min) => { await P.waitForFunction(() => !!ui.tmr, null, { timeout: 5000 }).catch(() => { throw new Error('no timer running before back(' + min + ')'); }); return P.evaluate(m => { ui.tmr.at -= m * 60000; ui.tmr.la = Date.now(); saveUi(); }, min); }; // pretend the timer has run longer (with activity just now)

  { const { ctx, P } = await mk({ width: 1400, height: 950 }, { theme: 'notebook', hideProg: true });
    const notesBefore = await notes(P);
    await P.evaluate(() => { const a = addTask('Daily habit', dayOff(0)); touchTask(a, x => repSet(x, 'd')); addTask('Read 20 pages', dayOff(0)); addTask('One-off task', dayOff(0)); go('habits'); });
    await P.waitForTimeout(300);
    check('Habits: no ▶ timer on habit rows, no 🔥 badge', await P.locator('.td-row', { hasText: 'Daily habit' }).locator('[data-act=tm-start]').count() === 0 && await P.locator('.td-streak').count() === 0);
    check('Habits: no invested-time line in the header', !(await P.textContent('.td-head')).includes('invested'));
    await P.locator('.td-row', { hasText: 'Daily habit' }).locator('.td-more').click(); await P.waitForTimeout(120);
    check('habit menu has no Start timer', await P.locator('.popmenu-item[data-r=tm-start]').count() === 0); await P.keyboard.press('Escape');
    await P.evaluate(() => go('todo')); await P.waitForTimeout(250);
    const rowR = P.locator('.td-row', { hasText: 'Read 20 pages' }), rowO = P.locator('.td-row', { hasText: 'One-off task' });
    check('Plans rows have no ▶ either (timer is in the menu)', await P.locator('.td-row [data-act=tm-start]').count() === 0);
    check('no "invested" line before any time is logged', !(await P.textContent('.td-head p')).includes('invested'));
    const menuStart = async name => { await P.locator('.td-row', { hasText: name }).locator('.td-more').click(); await P.waitForTimeout(120); await P.click('.popmenu-item[data-r=tm-start]'); };
    await menuStart('Read 20 pages'); await P.bringToFront(); await P.waitForTimeout(2600); // background test pages get their timers slowed
    check('start: floating timer bar with the task name and a ticking clock', await P.locator('#tmr').isVisible() && (await P.textContent('#tmr .tm-name')) === 'Read 20 pages' && /^0:0[1-5]$/.test(await P.textContent('#tmr .tm-clock')), await P.textContent('#tmr'));
    check('start: row button turns into the live clock with Stop', await rowR.locator('[data-act=tm-stop] [data-tm-live]').count() === 1);
    check('start: header shows time invested today, live', /Today: \d+s invested/.test(await P.textContent('.td-head p')));
    // persists across reload and page change
    await P.reload(); await P.waitForTimeout(500);
    check('timer keeps running after a reload', await P.locator('#tmr').isVisible() && await P.evaluate(() => tmElapsed(tmRun()) >= 1));
    await P.evaluate(() => go('revise')); await P.waitForTimeout(300);
    check('timer bar stays on other pages', await P.locator('#tmr').isVisible());
    // pause stops the clock
    await P.click('#tmr [data-act=tm-pause]'); await P.waitForTimeout(150); const e1 = await P.evaluate(() => tmElapsed(tmRun())); await P.waitForTimeout(1300);
    check('pause: clock stops, dot shows paused', (await P.evaluate(() => tmElapsed(tmRun()))) === e1 && await P.locator('#tmr .tm-dot.paused').count() === 1);
    await P.click('#tmr [data-act=tm-pause]'); await P.waitForTimeout(150);
    check('resume: running again', await P.evaluate(() => !!(ui.tmr && ui.tmr.at)));
    // stop under a minute: not logged
    await P.click('#tmr [data-act=tm-stop]'); await P.waitForTimeout(200);
    check('stop under a minute: nothing logged, bar gone', !(await task(P, 'Read 20 pages')).m && await P.locator('#tmr').count() === 0 && /Under a minute, not logged/.test(await P.textContent('#toast')));
    // a real session
    await P.evaluate(() => go('todo')); await P.waitForTimeout(200);
    await menuStart('Read 20 pages'); await P.waitForTimeout(150); await back(P, 25);
    await P.locator('#tmr [data-act=tm-stop]').click(); await P.waitForTimeout(200);
    let t = await task(P, 'Read 20 pages'); const td = await P.evaluate(() => dayOff(0));
    check('stop: 25 minutes logged on the task for today', t.m && t.m[td] >= 1500 && t.m[td] < 1510);
    check('stop: toast says logged and today total, with Undo', /Logged 25m · today 25m/.test(await P.textContent('#toast span')) && await P.locator('#toast .toast-undo').isVisible());
    check('header: Today 25m invested', /Today: 25m invested/.test(await P.textContent('.td-head p')));
    check('logging time does not tick the task', !t.done && !(t.h || {})[td]);
    await P.click('#toast .toast-undo'); await P.waitForTimeout(200);
    check('undo removes the logged time', !((await task(P, 'Read 20 pages')).m || {})[td]);
    // one timer at a time: starting another logs the first
    await P.evaluate(() => { tmStart(tasks().find(x => x.t === 'Read 20 pages').id); ui.tmr.at -= 10 * 60000; ui.tmr.la = Date.now(); saveUi(); go('todo'); }); await P.waitForTimeout(200);
    await P.locator('.td-row', { hasText: 'One-off task' }).locator('.td-more').click(); await P.waitForTimeout(120);
    check('menu has Start timer for any open To do', await P.locator('.popmenu-item[data-r=tm-start]').count() === 1);
    await P.click('.popmenu-item[data-r=tm-start]'); await P.waitForTimeout(200);
    check('starting a second timer logs the first and switches', (((await task(P, 'Read 20 pages')).m || {})[td] || 0) >= 600 && (await P.textContent('#tmr .tm-name')) === 'One-off task');
    await P.locator('.td-row', { hasText: 'One-off task' }).locator('.td-more').click(); await P.waitForTimeout(120);
    check('menu shows Stop timer for the running task', await P.locator('.popmenu-item[data-r=tm-stop]').count() === 1); await P.keyboard.press('Escape');
    // cap
    await back(P, 300); await P.click('#tmr [data-act=tm-stop]'); await P.waitForTimeout(200);
    check('a timer left running is capped at 4h', ((await task(P, 'One-off task')).m || {})[td] === 4 * 3600 && /capped at 4h/.test(await P.textContent('#toast span')));
    // deleted task: the timer carries on as plain study time
    await P.evaluate(() => { const id = addTask('Temp', dayOff(0)); tmStart(id); dropTasks([id]); render(); });
    check('deleting the task keeps the timer going as Study time', await P.evaluate(() => !!ui.tmr && !ui.tmr.kid) && (await P.textContent('#tmr .tm-name')) === 'Study time');
    await P.evaluate(() => { ui.tmr = null; saveUi(); render(); });
    // global timer in the header: no task needed, today + this week
    const tdTot = await P.evaluate(() => tmToday());
    check('header timer shows today\'s total', await P.locator('.tmh:visible').count() === 1 && (await P.textContent('.tmh:visible b')) === await P.evaluate(() => tmFmt(tmToday())));
    await P.click('.tmh:visible'); await P.waitForTimeout(250);
    check('timer panel: Today, This week and Mon–Sun bars', await P.locator('#dlg .tmd-tot b').count() === 2 && await P.locator('#dlg .tmd-week li').count() === 7 && await P.locator('#dlg .tmd-week li.td').count() === 1);
    check('timer panel: optional task picker, Study time by default', (await P.inputValue('#f_tmk')) === '' && await P.locator('#f_tmk option').count() > 1);
    await P.click('#dlg [data-r=start]'); await P.waitForTimeout(250);
    check('start with no task: bar says Study time, header shows the live clock', (await P.textContent('#tmr .tm-name')) === 'Study time' && await P.locator('.tmh.on:visible').count() === 1);
    await back(P, 20); await P.click('#tmr [data-act=tm-stop]'); await P.waitForTimeout(250);
    check('stop logs study time for today (not on any task)', await P.evaluate(t => tmToday() - t === 1200 && Object.values(S.meta.tlog[dayOff(0)]).reduce((a, x) => a + x.s, 0) === 1200, tdTot));
    check('study time counts in this week\'s total', await P.evaluate(() => tmWeek() >= tmToday()));
    await P.click('#toast button'); await P.waitForTimeout(200);
    check('undo removes the logged study time', await P.evaluate(t => tmToday() === t, tdTot));
    check('sync: study time from two devices adds up; newest copy of a device wins', await P.evaluate(() => { const d = '2026-01-05', m = mergeMeta(normMeta({ tlog: { [d]: { a: { s: 60, u: 5 } } } }), normMeta({ tlog: { [d]: { a: { s: 90, u: 9 }, b: { s: 120, u: 6 } } } }));
      S.meta.tlog = m.tlog; return tlogDay(d) === 210; }));
    await P.evaluate(() => { delete S.meta.tlog['2026-01-05']; });
    // no separate Garden view any more
    check('view switch is List / Board / Mind map (no Garden)', (await P.$$eval('[data-act=td-view]', b => b.map(x => x.textContent).join())) === 'List,Board,Mind map');
    await P.evaluate(() => { ui.tdView = 'garden'; render(); });
    check('an old saved Garden view opens the List', await P.locator('.td-row').count() > 0 && await P.locator('.gd-card').count() === 0);
    await P.evaluate(() => { ui.tmr = null; saveUi(); render(); });
    // sync: logged time travels with the task
    const ok = await P.evaluate(() => { const id = tasks().find(x => x.t === 'One-off task').id, mine = S.meta.tasks[id];
      const older = normMeta({ tasks: { [id]: { t: mine.t, due: mine.due, done: 0, at: mine.at, u: mine.u - 5000 } } });
      return JSON.stringify(mergeMeta(older, normMeta(S.meta)).tasks[id].m) === JSON.stringify(mine.m); });
    check('sync: logged time survives a merge with an older copy', ok);
    check('notes untouched', (await notes(P)) === notesBefore);
    await ctx.close(); }

  // phone
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { ['Read', 'LeetCode', 'Design'].forEach((n, i) => { const a = addTask(n, dayOff(0)); touchTask(a, x => { repSet(x, 'd'); x.m = { [dayOff(0)]: i * 4000 }; }); }); go('habits'); });
    await P.waitForTimeout(300);
    check('phone: view switch fits (no page overflow)', await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check('phone: header timer + tree count fit next to the title', await P.locator('.mob-bar .tmh:visible').count() === 1 && await P.locator('.mob-bar .stk:visible').count() === 1);
    await P.evaluate(() => { tmStart(tasks().find(x => x.t === 'Read').id); render(); }); await P.waitForTimeout(400);
    const pos = await P.evaluate(() => { const b = $('#tmr').getBoundingClientRect(), tb = $('.mob-tabs') ? $('.mob-tabs').getBoundingClientRect() : { top: innerHeight }, t = $('#toast').getBoundingClientRect(); return { above: b.bottom <= tb.top + 1, toast: t.bottom <= b.top + 1, w: b.width }; });
    check('phone: timer bar sits above the tab bar, full width', pos.above && pos.w > 340, JSON.stringify(pos));
    check('phone: toast shows above the timer bar', pos.toast, JSON.stringify(pos));
    check('phone: last row can scroll clear of the timer bar', await P.evaluate(() => { scrollTo(0, 1e6); const c = [...document.querySelectorAll('.td-row')].pop().getBoundingClientRect(); return c.bottom <= $('#tmr').getBoundingClientRect().top + 1; }));
    await P.waitForTimeout(300); await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-garden-phone.png' });
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
