async page => {
  // Habits (repeating To dos, own tab): daily / weekdays / weekly / monthly, streaks, missed dates roll forward, skip, stop, undo, sync, phone.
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
  const row = (P, t) => P.locator('.td-row', { hasText: t });
  const rowMenu = async (P, t, r) => { await row(P, t).locator('.td-more').click(); await P.waitForTimeout(120); await P.click(`.popmenu-item[data-r="${r}"]`); await P.waitForTimeout(150); };

  // date rules (pure functions)
  { const { ctx, P } = await mk({ width: 1400, height: 900 }, { theme: 'notebook', hideProg: true });
    const r = await P.evaluate(() => ({
      d: repFrom({ r: 'd' }, '2026-12-31', true),
      wdFri: repFrom({ r: 'wd' }, '2026-12-11', true), wdSat: repFrom({ r: 'wd' }, '2026-12-12'),
      w: repFrom({ r: 'w', ra: 1 }, '2026-12-14', true), wSame: repFrom({ r: 'w', ra: 1 }, '2026-12-14'),
      m31feb: repFrom({ r: 'm', ra: 31 }, '2027-02-01'), m31mar: repFrom({ r: 'm', ra: 31 }, '2027-02-28', true),
      leap: repFrom({ r: 'm', ra: 30 }, '2028-02-01'), m15: repFrom({ r: 'm', ra: 15 }, '2026-12-15', true) }));
    check('daily: next day, across the year end', r.d === '2027-01-01');
    check('weekdays: Friday → Monday; Saturday → Monday', r.wdFri === '2026-12-14' && r.wdSat === '2026-12-14');
    check('weekly: same weekday next week', r.w === '2026-12-21' && r.wSame === '2026-12-14');
    check('monthly on the 31st: last day of short months, back to 31 after', r.m31feb === '2027-02-28' && r.m31mar === '2027-03-31');
    check('monthly: leap February and a plain month', r.leap === '2028-02-29' && r.m15 === '2027-01-15');
    await ctx.close(); }

  // Habits tab: add, tick, streak, undo, roll forward; Plans keeps one-off tasks; Repeat from a Plans menu moves a task to Habits
  { const { ctx, P } = await mk({ width: 1400, height: 950 }, { theme: 'notebook', hideProg: true });
    const notesBefore = await notes(P);
    await P.evaluate(() => go('todo')); await P.waitForTimeout(300);
    check('Plans add bar has no Repeat chip (habits are made in Habits)', await P.locator('[data-act=td-repc]').count() === 0);
    await P.evaluate(() => go('habits')); await P.waitForTimeout(300);
    check('Habits add bar: Daily, Weekdays, Weekly, Monthly; Daily picked', (await P.$$eval('[data-act=hb-rep]', b => b.map(x => x.textContent.trim()).join())) === 'Daily,Weekdays,Weekly,Monthly' && (await P.getAttribute('[data-act=hb-rep][data-r=d]', 'aria-pressed')) === 'true');
    check('no habits yet: empty state and no streak in the header', await P.locator('.hb .td-empty').count() === 1 && await P.locator('.stk:visible').count() === 0);
    await P.fill('#hb_in', 'Solve 2 LeetCode'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    let t = await task(P, 'Solve 2 LeetCode'); const td = await P.evaluate(() => dayOff(0)), tm = await P.evaluate(() => dayOff(1));
    check('added as daily, due today', t && t.r === 'd' && t.due === td && !t.k);
    check('toast says it repeats', /repeats daily/.test(await P.textContent('#toast')));
    check('focus stays in the habit field', await P.evaluate(() => document.activeElement.id === 'hb_in'));
    check('row shows ↻ Daily under Today, with a 7-day strip', await row(P, 'Solve 2 LeetCode').locator('.td-rep').textContent() === 'Daily' && (await P.$$eval('.hb-g-now .td-tt', x => x.map(y => y.textContent))).includes('Solve 2 LeetCode') && await row(P, 'Solve 2 LeetCode').locator('.hb-days i').count() === 7);
    check('streak appears in the header once a habit exists', await P.locator('.stk:visible').count() === 1);
    check('Habits tab badge: 1 to tick today', (await P.textContent('.views [data-v=habits] .hb-badge')).trim() === '1');
    await P.evaluate(() => go('todo')); await P.waitForTimeout(200);
    check('a habit is not listed in Plans', await row(P, 'Solve 2 LeetCode').count() === 0);
    await P.evaluate(() => go('habits')); await P.waitForTimeout(200);
    // tick
    await row(P, 'Solve 2 LeetCode').locator('.td-ck').click(); await P.waitForTimeout(200);
    t = await task(P, 'Solve 2 LeetCode');
    check('tick: stays open, moves to tomorrow, today recorded as done', !t.done && t.due === tm && t.h[td] === 1);
    check('tick: toast says next tomorrow, with Undo', /Done · next tomorrow/.test(await P.textContent('#toast')) && await P.locator('#toast .toast-undo').isVisible());
    check('tick: no 🔥 badge (tip says 1 in a row), now under Coming up, today dot filled', await row(P, 'Solve 2 LeetCode').locator('.td-streak').count() === 0 && /1 in a row/.test(await row(P, 'Solve 2 LeetCode').locator('.td-rep').getAttribute('aria-label')) && (await P.$$eval('.hb-g-later .td-tt', x => x.map(y => y.textContent))).includes('Solve 2 LeetCode') && await row(P, 'Solve 2 LeetCode').locator('.hb-days i.on.td').count() === 1);
    await P.click('#toast .toast-undo'); await P.waitForTimeout(200);
    t = await task(P, 'Solve 2 LeetCode');
    check('undo: back to today, nothing recorded', t.due === td && !(t.h && t.h[td]));
    // missed days roll forward (recorded as missed); streak counts done dates in a row
    await P.evaluate(() => { const id = tasks().find(x => x.t === 'Solve 2 LeetCode').id; const x = S.meta.tasks[id]; x.due = dayOff(-3); x.h = { [dayOff(-6)]: 1, [dayOff(-5)]: 1, [dayOff(-4)]: 1 }; x.u = Date.now(); render(); });
    t = await task(P, 'Solve 2 LeetCode');
    check('missed: rolls to today on its own', t.due === td);
    check('missed: the 3 missed days are recorded as missed', [-3, -2, -1].every(n => t.h[(() => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })()] === 0));
    check('missed: streak reset, tip says done 3 of last 6', !/in a row/.test(await row(P, 'Solve 2 LeetCode').locator('.td-rep').getAttribute('aria-label')) && /done 3 of last 6/.test(await row(P, 'Solve 2 LeetCode').locator('.td-rep').getAttribute('title')));
    const u1 = (await task(P, 'Solve 2 LeetCode')).u; await P.evaluate(() => render()); await P.waitForTimeout(100);
    check('roll forward runs once (no change on the next render)', (await task(P, 'Solve 2 LeetCode')).u === u1);
    await P.evaluate(() => { const id = tasks().find(x => x.t === 'Solve 2 LeetCode').id; const x = S.meta.tasks[id]; x.h = { [dayOff(-3)]: 0, [dayOff(-2)]: 1, [dayOff(-1)]: 1 }; x.u = Date.now(); render(); });
    check('streak: 2 done in a row in the tip', /2 in a row/.test(await row(P, 'Solve 2 LeetCode').locator('.td-rep').getAttribute('aria-label')));
    await row(P, 'Solve 2 LeetCode').locator('.td-ck').click(); await P.waitForTimeout(200);
    check('tick: streak grows to 3, toast says 3 in a row', /3 in a row/.test(await row(P, 'Solve 2 LeetCode').locator('.td-rep').getAttribute('aria-label')) && /3 in a row/.test(await P.textContent('#toast')));
    // a plain overdue task is not touched
    await P.evaluate(() => { addTask('Plain overdue', dayOff(-2)); go('todo'); }); await P.waitForTimeout(200);
    check('a non-repeating overdue task stays overdue in Plans', (await task(P, 'Plain overdue')).due === await P.evaluate(() => dayOff(-2)) && await P.locator('.td-g-over .td-row', { hasText: 'Plain overdue' }).count() === 1);
    // Repeat from a Plans menu: the task moves to Habits (weekly anchors on its due date); Skip and Stop live there
    await P.evaluate(() => { addTask('Mock interview', dayOff(2)); render(); });
    await row(P, 'Mock interview').locator('.td-more').click(); await P.waitForTimeout(120);
    const items = await P.$$eval('.popmenu-item', b => b.map(x => x.dataset.r));
    check('row menu has Repeat…; no Skip before repeating', items.includes('td-rep') && !items.includes('td-skip'));
    await P.click('.popmenu-item[data-r=td-rep]'); await P.waitForTimeout(150); await P.click('.popmenu-item[data-r="rep:w"]'); await P.waitForTimeout(200);
    t = await task(P, 'Mock interview'); const d2 = await P.evaluate(() => dayOff(2)), d9 = await P.evaluate(() => dayOff(9));
    check('weekly: keeps its due date as the weekday', t.r === 'w' && t.due === d2 && t.ra === await P.evaluate(() => new Date(dayOff(2) + 'T12:00:00').getDay()));
    check('weekly: toast names the next date and says it moved to Habits', /Repeats weekly · next [A-Z][a-z]+day · moved to Habits$/.test(await P.textContent('#toast span')));
    check('it left Plans', await row(P, 'Mock interview').count() === 0);
    await P.evaluate(() => go('habits')); await P.waitForTimeout(200);
    await row(P, 'Mock interview').locator('.td-more').click(); await P.waitForTimeout(120);
    const items2 = await P.$$eval('.popmenu-item', b => b.map(x => x.dataset.r + ':' + x.textContent.trim()));
    check('habit menu: "Repeat: Weekly" and Skip; no due-date shortcuts', items2.includes('td-rep:Repeat: Weekly') && items2.some(x => x.startsWith('td-skip')) && !items2.some(x => /^(today|tomorrow|nodate):/.test(x)));
    await P.click('.popmenu-item[data-r=td-skip]'); await P.waitForTimeout(200);
    t = await task(P, 'Mock interview');
    check('skip: moves a week on without recording anything', t.due === d9 && !Object.keys(t.h || {}).length && /Skipped/.test(await P.textContent('#toast')));
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    check('skip can be undone with ⌘Z', (await task(P, 'Mock interview')).due === d2);
    await rowMenu(P, 'Mock interview', 'td-rep'); await P.click('.popmenu-item[data-r="rep:"]'); await P.waitForTimeout(200);
    t = await task(P, 'Mock interview');
    check('stop repeating: plain task again, due date kept, back in Plans', !t.r && t.due === d2 && await row(P, 'Mock interview').count() === 0 && /moved to Plans/.test(await P.textContent('#toast span')));
    await P.evaluate(() => go('todo')); await P.waitForTimeout(200);
    await row(P, 'Mock interview').locator('.td-ck').click(); await P.waitForTimeout(150);
    check('after stopping, ticking marks it done as usual', !!(await task(P, 'Mock interview')).done);
    // monthly from the menu on a task with no date: anchors on today
    await P.evaluate(() => { addTask('Pay rent', ''); render(); });
    await rowMenu(P, 'Pay rent', 'td-rep'); await P.click('.popmenu-item[data-r="rep:m"]'); await P.waitForTimeout(200);
    t = await task(P, 'Pay rent');
    check('monthly with no date: due today, day of month remembered', t.r === 'm' && t.due === td && t.ra === new Date().getDate());
    // edit the due date in Habits: the anchor follows
    await P.evaluate(() => go('habits')); await P.waitForTimeout(200);
    await row(P, 'Pay rent').locator('.td-t').click(); await P.waitForTimeout(200);
    const d5 = await P.evaluate(() => dayOff(5)); await P.fill('#f_due', d5); await P.click('#dlg .btn[data-r=ok]'); await P.waitForTimeout(200);
    t = await task(P, 'Pay rent');
    check('edit due date: repeat follows the new date', t.r === 'm' && t.due === d5 && t.ra === new Date(d5 + 'T12:00:00').getDate());
    // change kind drops repeat (and so leaves Habits)
    await rowMenu(P, 'Pay rent', 'td-kind'); await P.click('.popmenu-item[data-r="kind:idea"]'); await P.waitForTimeout(200);
    t = await task(P, 'Pay rent');
    check('moving to another kind stops repeating', t.k === 'idea' && !t.r && await row(P, 'Pay rent').count() === 0);
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    check('undo brings it back as a monthly habit', (await task(P, 'Pay rent')).r === 'm' && await row(P, 'Pay rent').count() === 1);
    // board + mind map are Plans only
    await P.evaluate(() => go('todo')); await P.waitForTimeout(200);
    await P.click('[data-act=td-view][data-v=board]'); await P.waitForTimeout(200);
    check('board has no habits', await P.locator('.bd-card', { hasText: 'Solve 2 LeetCode' }).count() === 0 && await P.locator('.bd-card', { hasText: 'Plain overdue' }).count() === 1);
    await P.click('[data-act=td-view][data-v=map]'); await P.waitForTimeout(250);
    check('mind map has no habits', await P.locator('.mm-leaf', { hasText: 'Solve 2 LeetCode' }).count() === 0 && await P.locator('.mm-leaf', { hasText: 'Plain overdue' }).count() === 1);
    await P.click('[data-act=td-view][data-v=list]'); await P.waitForTimeout(200);
    await P.evaluate(() => go('habits')); await P.waitForTimeout(200);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/habits-list.png' });
    // sync: the history and rule travel with the task (newest edit wins)
    const m = await P.evaluate(() => { const id = tasks().find(x => x.t === 'Solve 2 LeetCode').id, mine = S.meta.tasks[id];
      const older = normMeta({ tasks: { [id]: { t: mine.t, due: dayOff(0), done: 0, at: mine.at, u: mine.u - 5000 } } });
      const r1 = mergeMeta(normMeta(S.meta), older).tasks[id], r2 = mergeMeta(older, normMeta(S.meta)).tasks[id];
      return r1.r === 'd' && r2.r === 'd' && JSON.stringify(r1.h) === JSON.stringify(mine.h); });
    check('sync: rule and history survive a merge with an older copy, either order', m);
    check('old task untouched', JSON.stringify(await task(P, 'Old task')) === JSON.stringify({ id: 'kold', t: 'Old task', due: '', done: 0, at: 1, u: 1 }));
    check('history is capped', await P.evaluate(() => { const x = { r: 'd', due: dayOff(0), h: {} }; for (let i = 0; i < 200; i++) x.h[addDays('2026-01-01', i)] = 1; repTrim(x.h); return Object.keys(x.h).length === REP_H_MAX && '2026-07-19' in x.h; }));
    check('notes untouched', (await notes(P)) === notesBefore);
    await ctx.close(); }

  // a new day while the page stays open
  { const { ctx, P } = await mk({ width: 1400, height: 900 }, { theme: 'notebook', hideProg: true });
    await P.evaluate(() => { const id = addTask('Daily walk', dayOff(0)); touchTask(id, x => repSet(x, 'd')); go('habits'); });
    await P.evaluate(() => { const id = tasks().find(x => x.t === 'Daily walk').id; S.meta.tasks[id].due = dayOff(-1); lastDay = dayOff(-1); dayCheck(); });
    await P.waitForTimeout(150);
    const t = await task(P, 'Daily walk');
    check('day change: redraws and rolls a missed repeat to today', t.due === await P.evaluate(() => dayOff(0)) && t.h[await P.evaluate(() => dayOff(-1))] === 0);
    await ctx.close(); }

  // phone
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { const id = addTask('Revise Java notes', dayOff(0)); touchTask(id, x => { repSet(x, 'wd'); x.h = { [dayOff(-2)]: 1, [dayOff(-1)]: 1 }; }); go('habits'); });
    await P.waitForTimeout(300);
    check('phone: Habits is a bottom tab and is current', (await P.getAttribute('.mob-tab[data-t=habits]', 'aria-current')) === 'page');
    check('phone: add bar has no sideways overflow', await P.evaluate(() => { const a = $('.td-add'); return a.scrollWidth <= a.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }));
    check('phone: repeat chips are a comfortable tap size', await P.evaluate(() => [...document.querySelectorAll('[data-act=hb-rep]')].every(b => b.getBoundingClientRect().height >= 32)));
    const rr = row(P, 'Revise Java notes');
    check('phone: row shows Weekdays and the streak on one line', await rr.locator('.td-rep').isVisible() && await P.evaluate(() => { const r = $('.td-rep').getBoundingClientRect(); return r.height < 24; }));
    await rr.locator('.td-ck').tap(); await P.waitForTimeout(250);
    check('phone: tap tick moves it to its next weekday', (await task(P, 'Revise Java notes')).due > await P.evaluate(() => dayOff(0)) || await P.evaluate(() => { const d = new Date().getDay(); return d === 0 || d === 6; }));
    check('phone: Undo toast fits on one line', await P.evaluate(() => { const s = $('#toast span').getBoundingClientRect(); return s.height < 30 && $('#toast').getBoundingClientRect().width <= innerWidth - 20; }));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/habits-phone.png' });
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
