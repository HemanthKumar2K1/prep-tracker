async page => {
  // Plans: focus timer (start / pause / stop, logs time per day, caps, survives reload, one at a time) and the habit garden
  // (plants per repeating task, growth from time + ticks, watered / thirsty, Done today, undo, phone layout).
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
  const back = (P, min) => P.evaluate(m => { ui.tmr.at -= m * 60000; ui.tmr.la = Date.now(); saveUi(); }, min); // pretend the timer has run longer (with activity just now)

  { const { ctx, P } = await mk({ width: 1400, height: 950 }, { theme: 'notebook', hideProg: true });
    const notesBefore = await notes(P);
    await P.evaluate(() => { const a = addTask('Read 20 pages', dayOff(0)); touchTask(a, x => repSet(x, 'd')); addTask('One-off task', dayOff(0)); go('todo'); });
    await P.waitForTimeout(300);
    const rowR = P.locator('.td-row', { hasText: 'Read 20 pages' }), rowO = P.locator('.td-row', { hasText: 'One-off task' });
    check('list: ▶ on repeating rows only', await rowR.locator('[data-act=tm-start]').count() === 1 && await rowO.locator('[data-act=tm-start]').count() === 0);
    check('no "invested" line before any time is logged', !(await P.textContent('.td-head p')).includes('invested'));
    await rowR.locator('[data-act=tm-start]').click(); await P.bringToFront(); await P.waitForTimeout(2600); // background test pages get their timers slowed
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
    check('resume: running again', await P.evaluate(() => !!ui.tmr.at));
    // stop under a minute: not logged
    await P.click('#tmr [data-act=tm-stop]'); await P.waitForTimeout(200);
    check('stop under a minute: nothing logged, bar gone', !(await task(P, 'Read 20 pages')).m && await P.locator('#tmr').count() === 0 && /Under a minute, not logged/.test(await P.textContent('#toast')));
    // a real session
    await P.evaluate(() => go('todo')); await P.waitForTimeout(200);
    await P.locator('.td-row', { hasText: 'Read 20 pages' }).locator('[data-act=tm-start]').click(); await P.waitForTimeout(150); await back(P, 25);
    await P.locator('#tmr [data-act=tm-stop]').click(); await P.waitForTimeout(200);
    let t = await task(P, 'Read 20 pages'); const td = await P.evaluate(() => dayOff(0));
    check('stop: 25 minutes logged on the task for today', t.m && t.m[td] >= 1500 && t.m[td] < 1510);
    check('stop: toast says logged and today total, with Undo', /Logged 25m · today 25m/.test(await P.textContent('#toast span')) && await P.locator('#toast .toast-undo').isVisible());
    check('header: Today 25m invested', /Today: 25m invested/.test(await P.textContent('.td-head p')));
    check('logging time does not tick the task', !t.done && !(t.h || {})[td]);
    await P.click('#toast .toast-undo'); await P.waitForTimeout(200);
    check('undo removes the logged time', !((await task(P, 'Read 20 pages')).m || {})[td]);
    // one timer at a time: starting another logs the first
    await P.evaluate(() => { tmStart(tasks().find(x => x.t === 'Read 20 pages').id); ui.tmr.at -= 10 * 60000; ui.tmr.la = Date.now(); saveUi(); });
    await P.locator('.td-row', { hasText: 'One-off task' }).locator('.td-more').click(); await P.waitForTimeout(120);
    check('menu has Start timer for any open To do', await P.locator('.popmenu-item[data-r=tm-start]').count() === 1);
    await P.click('.popmenu-item[data-r=tm-start]'); await P.waitForTimeout(200);
    check('starting a second timer logs the first and switches', (((await task(P, 'Read 20 pages')).m || {})[td] || 0) >= 600 && (await P.textContent('#tmr .tm-name')) === 'One-off task');
    await P.locator('.td-row', { hasText: 'One-off task' }).locator('.td-more').click(); await P.waitForTimeout(120);
    check('menu shows Stop timer for the running task', await P.locator('.popmenu-item[data-r=tm-stop]').count() === 1); await P.keyboard.press('Escape');
    // cap
    await back(P, 300); await P.click('#tmr [data-act=tm-stop]'); await P.waitForTimeout(200);
    check('a timer left running is capped at 4h', ((await task(P, 'One-off task')).m || {})[td] === 4 * 3600 && /capped at 4h/.test(await P.textContent('#toast span')));
    // deleted task stops the timer
    await P.evaluate(() => { const id = addTask('Temp', dayOff(0)); tmStart(id); dropTasks([id]); render(); });
    check('deleting the task clears its timer', await P.locator('#tmr').count() === 0 && await P.evaluate(() => !ui.tmr));
    // garden
    await P.click('[data-act=td-view][data-v=garden]'); await P.waitForTimeout(250);
    check('Garden switch next to List / Board / Mind map', (await P.$$eval('[data-act=td-view]', b => b.map(x => x.textContent).join())) === 'List,Board,Mind map,Garden');
    check('garden: one plant per repeating task only', (await P.$$eval('.gd-name', x => x.map(y => y.textContent).join())) === 'Read 20 pages');
    check('garden: header shows invested today (all tasks)', /4h 10m/.test(await P.textContent('.gd-tot b')));
    let st = await P.getAttribute('.gd-card', 'data-stage');
    check('garden: 10 minutes → Seed, watered today', st === '0' && await P.locator('.gd-card.wet').count() === 1 && /Watered today/.test(await P.textContent('.gd-status')));
    check('garden: progress shows time to the next stage', /5m to Sprout/.test(await P.textContent('.gd-next')));
    const stages = await P.evaluate(() => { const t = { h: {}, m: {} }; return [0, 15, 60, 180, 600, 1500, 5000].map(min => { t.m = { '2026-01-01': min * 60 }; return gdStage(t); }).join(); });
    check('stages: Seed 0, Sprout 15m, Seedling 1h, Bush 3h, Tree 10h, Fruit tree 25h', stages === '0,1,2,3,4,5,5');
    check('each ticked day adds 10 minutes of growth', await P.evaluate(() => gdMins({ m: {}, h: { a: 1, b: 1, c: 0 } }) === 20));
    // Done in the garden ticks it
    await P.click('.gd-card [data-act=td-ck]'); await P.waitForTimeout(250);
    t = await task(P, 'Read 20 pages');
    check('garden Done ticks it (moves to next date, +10m growth)', t.h[td] === 1 && t.due > td && await P.getAttribute('.gd-card', 'data-stage') === '1');
    check('after ticking: "Done today" instead of the Done button', await P.locator('.gd-card .gd-doneday').count() === 1 && await P.locator('.gd-card [data-act=td-ck]').count() === 0);
    // thirsty: nothing for 3+ days; never loses growth
    await P.evaluate(() => { const id = tasks().find(x => x.t === 'Read 20 pages').id, x = S.meta.tasks[id]; x.m = { [dayOff(-5)]: 7200 }; x.h = { [dayOff(-6)]: 1 }; x.u = Date.now(); render(); });
    check('thirsty after 3 days: droops but keeps its stage', await P.locator('.gd-card.dry').count() === 1 && await P.getAttribute('.gd-card', 'data-stage') === '2' && /Thirsty/.test(await P.textContent('.gd-status')));
    await P.click('.gd-card [data-act=tm-start]'); await P.waitForTimeout(250);
    check('starting a session perks it up (growing now)', await P.locator('.gd-card.dry').count() === 0 && await P.locator('.gd-card.on').count() === 1 && /Growing now/.test(await P.textContent('.gd-status')));
    check('garden card shows live Stop', await P.locator('.gd-card [data-act=tm-stop] [data-tm-live]').count() === 1);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-garden.png' });
    await P.evaluate(() => { ui.tmr = null; saveUi(); render(); });
    // empty garden
    await P.evaluate(() => { tasks().forEach(t => { if (t.r) touchTask(t.id, x => repSet(x, '')); }); render(); });
    check('empty garden explains how to plant', /Nothing planted yet/.test(await P.textContent('.gd')));
    // sync: logged time travels with the task
    const ok = await P.evaluate(() => { const id = tasks().find(x => x.t === 'One-off task').id, mine = S.meta.tasks[id];
      const older = normMeta({ tasks: { [id]: { t: mine.t, due: mine.due, done: 0, at: mine.at, u: mine.u - 5000 } } });
      return JSON.stringify(mergeMeta(older, normMeta(S.meta)).tasks[id].m) === JSON.stringify(mine.m); });
    check('sync: logged time survives a merge with an older copy', ok);
    check('notes untouched', (await notes(P)) === notesBefore);
    await ctx.close(); }

  // phone
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true, tdView: 'garden' }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { ['Read', 'LeetCode', 'Design'].forEach((n, i) => { const a = addTask(n, dayOff(0)); touchTask(a, x => { repSet(x, 'd'); x.m = { [dayOff(0)]: i * 4000 }; }); }); go('todo'); });
    await P.waitForTimeout(300);
    check('phone: view switch fits (no page overflow)', await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check('phone: plants in one column', await P.evaluate(() => { const c = [...document.querySelectorAll('.gd-card')].map(x => Math.round(x.getBoundingClientRect().left)); return new Set(c).size === 1; }));
    await P.locator('.gd-card', { hasText: 'Read' }).locator('[data-act=tm-start]').tap(); await P.waitForTimeout(400);
    const pos = await P.evaluate(() => { const b = $('#tmr').getBoundingClientRect(), tb = $('.mob-tabs') ? $('.mob-tabs').getBoundingClientRect() : { top: innerHeight }, t = $('#toast').getBoundingClientRect(); return { above: b.bottom <= tb.top + 1, toast: t.bottom <= b.top + 1, w: b.width }; });
    check('phone: timer bar sits above the tab bar, full width', pos.above && pos.w > 340, JSON.stringify(pos));
    check('phone: toast shows above the timer bar', pos.toast, JSON.stringify(pos));
    check('phone: last plant can scroll clear of the timer bar', await P.evaluate(() => { scrollTo(0, 1e6); const c = [...document.querySelectorAll('.gd-card')].pop().getBoundingClientRect(); return c.bottom <= $('#tmr').getBoundingClientRect().top + 1; }));
    await P.waitForTimeout(300); await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-garden-phone.png' });
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
