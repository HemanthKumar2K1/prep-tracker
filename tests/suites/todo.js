async page => {
  // To-do list: add with due chips, groups (Overdue/Today/Upcoming/No date/Done), tick, edit, ⋯ menu, clear done,
  // badge, phone tab, two-device GitHub sync (per-task merge + deletions), and notes/chapters left untouched.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const seed = () => { const it = (id, q) => ({ id, q, a: '', tags: [] });
    S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A'), it('b', 'B')] }] };
    S.meta.order = ['sb']; S.meta.known = ['sb']; S.meta.done = { a: 1 }; S.dirty = {}; persistLocal(); };
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400); await P.evaluate(seed); return { ctx, P };
  };
  const groups = P => P.$$eval('.td-grp', g => g.map(x => x.getAttribute('aria-label') || x.querySelector('h3').textContent.trim()));
  const rowsIn = (P, k) => P.$$eval(`.td-g-${k} .td-tt`, t => t.map(x => x.textContent));

  { const { ctx, P } = await mk({ width: 1400, height: 900 }, { theme: 'notebook', hideProg: true });
    // header tab
    const tab = P.locator('.views [data-v="todo"]');
    check('header tabs: Study, Revise, Plans, Habits (Storage behind the sync icon)', await P.$$eval('.views button', b => b.map(x => x.dataset.v).join(',')) === 'study,revise,todo,habits');
    await tab.click(); await P.waitForTimeout(300);
    check('#todo route opens the To-do view', await P.evaluate(() => location.hash === '#todo' && $('#main').dataset.v === 'todo'));
    check('To-do tab marked current', await tab.getAttribute('aria-current') === 'page');
    check('empty state shown', await P.locator('.td-empty').isVisible());
    // add
    await P.fill('#td_in', 'No date task'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('Enter adds a task and keeps focus in the field', (await rowsIn(P, 'none')).join() === 'No date task' && await P.evaluate(() => document.activeElement.id === 'td_in'));
    check('field is cleared after adding', await P.inputValue('#td_in') === '');
    await P.click('[data-act=td-due][data-d=today]');
    check('due chip shows pressed', await P.getAttribute('[data-act=td-due][data-d=today]', 'aria-pressed') === 'true');
    await P.fill('#td_in', 'Today task'); await P.click('[data-act=td-add]'); await P.waitForTimeout(150);
    check('Add button adds with Today due', (await rowsIn(P, 'today')).join() === 'Today task');
    check('due chip resets to No date after adding', await P.getAttribute('[data-act=td-due][data-d=""]', 'aria-pressed') === 'true');
    await P.click('[data-act=td-due][data-d=tomorrow]'); await P.fill('#td_in', 'Tomorrow task'); await P.keyboard.press('Enter');
    await P.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 20); $('#td_date').value = ymd(d); $('#td_date').dispatchEvent(new Event('change', { bubbles: true })); });
    check('picked date shows on the chip', await P.locator('.td-pick.on').count() === 1);
    await P.fill('#td_in', 'Later task'); await P.keyboard.press('Enter');
    await P.evaluate(() => { addTask('Late task', dayOff(-3)); render(); });
    await P.click('[data-act=td-add]'); await P.waitForTimeout(150);
    check('empty Add does nothing harmful', (await P.evaluate(() => tasks().length)) === 5);
    check('whitespace-only task refused', await P.evaluate(() => addTask('   ') === null && tasks().length === 5));
    check('groups in order: Overdue, Today, Upcoming, No date', (await groups(P)).join() === 'Overdue,Today,Upcoming,No date', (await groups(P)).join());
    check('Upcoming sorted by date', (await rowsIn(P, 'up')).join() === 'Tomorrow task,Later task', (await rowsIn(P, 'up')).join());
    check('overdue label reads "Overdue · …" in red', await P.locator('.td-g-over .td-due.over').textContent().then(t => t.startsWith('Overdue')));
    check('summary counts open and overdue', (await P.textContent('.td-head p')).replace(/\s+/g, ' ') === '5 open · 1 overdue', await P.textContent('.td-head p'));
    check('badge counts overdue + today', await P.textContent('.views [data-v=todo] .td-badge') === '2' && !(await P.getAttribute('.views [data-v=todo] .td-badge', 'hidden') !== null));
    // tick
    await P.locator('.td-row', { hasText: 'Today task' }).locator('.td-ck').click(); await P.waitForTimeout(150);
    check('tick moves task to Done (folded)', !(await rowsIn(P, 'today')).length && await P.locator('.td-g-done .td-fold').textContent().then(t => t.includes('1')) && !(await P.locator('.td-g-done .td-list').count()));
    check('badge drops to 1', await P.textContent('.views [data-v=todo] .td-badge') === '1');
    await P.click('[data-act=td-fold]');
    check('Done expands and shows struck-through row', await P.locator('.td-g-done .td-row.done').count() === 1 && await P.getAttribute('[data-act=td-fold]', 'aria-expanded') === 'true');
    await P.locator('.td-g-done .td-ck').click(); await P.waitForTimeout(150);
    check('un-tick moves it back to Today', (await rowsIn(P, 'today')).join() === 'Today task');
    // edit via title
    await P.locator('.td-row', { hasText: 'No date task' }).locator('.td-t').click(); await P.waitForTimeout(200);
    check('edit dialog has a date field', await P.getAttribute('#f_due', 'type') === 'date');
    await P.fill('#f_t', 'Renamed task'); await P.evaluate(() => { $('#f_due').value = dayOff(0); }); await P.click('#dlg .btn[data-r=ok]'); await P.waitForTimeout(200);
    check('edit renames and sets due', (await rowsIn(P, 'today')).sort().join() === 'Renamed task,Today task');
    // ⋯ menu
    const more = P.locator('.td-row', { hasText: 'Renamed task' }).locator('.td-more');
    await more.click(); await P.waitForTimeout(150);
    const items = await P.$$eval('.popmenu-item', b => b.map(x => x.dataset.r + ':' + (x.querySelector('svg').innerHTML.length > 20)));
    check('menu: Edit, Start timer, Repeat, Due tomorrow, Remove due date, Change kind, Delete (each with its own icon)', items.join() === 'td-edit:true,tm-start:true,td-rep:true,tomorrow:true,nodate:true,td-kind:true,td-del:true', items.join());
    check('⋯ shows pressed while open', await more.getAttribute('aria-expanded') === 'true');
    await P.click('.popmenu-item[data-r=tomorrow]'); await P.waitForTimeout(150);
    check('Due tomorrow moves it to Upcoming', (await rowsIn(P, 'up')).includes('Renamed task'));
    await P.locator('.td-row', { hasText: 'Renamed task' }).locator('.td-more').click(); await P.click('.popmenu-item[data-r=td-del]'); await P.waitForTimeout(150);
    check('Delete removes it and leaves a deletion mark for sync', await P.evaluate(() => !tasks().some(t => t.t === 'Renamed task') && Object.keys(S.meta.off).some(k => k.startsWith('k:'))));
    // clear done
    await P.locator('.td-row', { hasText: 'Late task' }).locator('.td-ck').click(); await P.locator('.td-row', { hasText: 'Later task' }).locator('.td-ck').click(); await P.waitForTimeout(150);
    await P.click('[data-act=td-cleardone]'); await P.waitForTimeout(150);
    check('Clear done asks first', await P.locator('#dlg[open]').count() === 1 && (await P.textContent('#dlg h3')).includes('Clear 2 done'));
    await P.click('#dlg .btn[data-r=ok]'); await P.waitForTimeout(150);
    check('Clear done removes only done tasks', (await P.evaluate(() => tasks().map(t => t.t).sort().join())) === 'Today task,Tomorrow task');
    // safety + persistence
    check('notes and progress untouched', await P.evaluate(() => S.secs.sb.topics[0].items.length === 2 && isDone('a') && sections().length === 1));
    await P.reload(); await P.waitForTimeout(400);
    check('tasks survive a reload and #todo reopens', await P.evaluate(() => tasks().length === 2 && $('#main').dataset.v === 'todo'));
    check('tasks are in the data.json body', await P.evaluate(() => Object.keys(fileBody().meta.tasks).length === 2));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/todo-desktop.png' });
    // themes render
    for (const th of ['neetcode', 'notebook-dark']) { await P.evaluate(t => { ui.theme = t; saveUi(); render(); }, th); await P.waitForTimeout(100);
      check(th + ': task text readable', await P.evaluate(() => { const c = getComputedStyle($('.td-tt')).color, b = getComputedStyle($('.td-list')).backgroundColor; return c !== b; })); }
    await ctx.close(); }

  // phone: app-style view
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { addTask('Phone today', dayOff(0)); render(); });
    check('phone: 5 bottom tabs incl. Plans and Habits', await P.$$eval('.mob-tab', t => t.map(x => x.dataset.t).join()) === 'notes,todo,habits,revise,more');
    check('phone: To-do tab badge shows 1', await P.textContent('.mob-tab[data-t=todo] .td-badge') === '1');
    await P.tap('.mob-tab[data-t=todo]'); await P.waitForTimeout(300);
    check('phone: Plans screen with one title', await P.evaluate(() => location.hash === '#todo') && await P.locator('.mob-title').textContent() === 'Plans' && !(await P.locator('.td-head h2').isVisible()));
    check('phone: tab marked current', await P.getAttribute('.mob-tab[data-t=todo]', 'aria-current') === 'page');
    const w = await P.evaluate(() => document.documentElement.scrollWidth);
    check('phone: no sideways scroll', w <= 390, String(w));
    const h = await P.evaluate(() => $('.td-ck').getBoundingClientRect().height);
    check('phone: tick target ≥ 40px', h >= 40, String(h));
    await P.fill('#td_in', 'Typed on phone'); await P.tap('[data-act=td-add]'); await P.waitForTimeout(150);
    check('phone: Add works', (await rowsIn(P, 'none')).join() === 'Typed on phone');
    await P.locator('.td-row', { hasText: 'Phone today' }).locator('.td-more').tap(); await P.waitForTimeout(200);
    check('phone: ⋯ opens a sheet with icons', await P.locator('#dlg[open] .sheet-action').count() === 7);
    await P.tap('#dlg .btn[data-r=""]'); await P.waitForTimeout(150);
    await P.tap('.mob-tab[data-t=notes]'); await P.waitForTimeout(200);
    check('phone: Notes tab goes back to chapters', await P.evaluate(() => route().v === 'study'));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/todo-phone.png' });
    await ctx.close(); }

  // merge rules (no network)
  { const { ctx, P } = await mk({ width: 1200, height: 800 }, { theme: 'notebook' });
    const r = await P.evaluate(() => {
      const A = normMeta({ u: 10, tasks: { k1: { t: 'old', due: '', done: 0, at: 1, u: 5 }, k2: { t: 'only A', due: '', done: 0, at: 1, u: 5 } }, off: {} });
      const B = normMeta({ u: 20, tasks: { k1: { t: 'new', due: '', done: 9, at: 1, u: 9 }, k3: { t: 'only B', at: 2, u: 6 } }, off: { 'k:k2': 7 } });
      const m = mergeMeta(A, B), m2 = mergeMeta(normMeta({ tasks: { k4: { t: 'edited after delete', u: 50 } } }), normMeta({ off: { 'k:k4': 40 } }));
      return { k1: m.tasks.k1.t, k2: !!m.tasks.k2, k2off: m.off['k:k2'], k3: !!m.tasks.k3, k4: !!m2.tasks.k4, bad: Object.keys(normMeta({ tasks: [1, 2] }).tasks).length };
    });
    check('merge: newer edit of a task wins', r.k1 === 'new');
    check('merge: deletion beats an older edit and is kept', !r.k2 && r.k2off === 7);
    check('merge: tasks from each side kept', r.k3);
    check('merge: an edit newer than a deletion keeps the task', r.k4);
    check('merge: a broken tasks value is ignored', r.bad === 0);
    await ctx.close(); }

  // two devices over fake GitHub
  { const remote = { sha: null, text: null, n: 0 }; const b64 = s => Buffer.from(s, 'utf8').toString('base64');
    const handler = async route => { const req = route.request();
      if (req.method() === 'GET') return remote.text ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sha: remote.sha, encoding: 'base64', content: b64(remote.text) }) }) : route.fulfill({ status: 404, contentType: 'application/json', body: '{"message":"Not Found"}' });
      if (req.method() === 'PUT') { const body = JSON.parse(req.postData()); if ((body.sha || null) !== remote.sha) return route.fulfill({ status: 409, contentType: 'application/json', body: '{"message":"sha mismatch"}' });
        remote.text = Buffer.from(body.content, 'base64').toString('utf8'); remote.sha = 'sha' + (++remote.n);
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: remote.sha }, commit: { html_url: 'https://example.invalid/c/' + remote.n } }) }); }
      return route.fulfill({ status: 405, body: '' }); };
    remote.text = JSON.stringify({ format: 'prep-tracker-github', v: 1, defaults: { secs: [], mig: {} }, meta: { u: 1000, order: ['s0'], known: ['s0'], done: { q0: 1 }, rev: {}, notes: 'keep me', notesU: 1 }, secs: { s0: { id: 's0', name: 'Section 0', u: 1000, topics: [{ id: 't0', name: 'T0', items: [{ id: 'q0', q: 'Q0', a: '', tags: [] }] }] } } }); remote.sha = 'sha0';
    const cA = await browser.newContext(), cB = await browser.newContext(), A = await cA.newPage(), B = await cB.newPage();
    for (const p of [A, B]) { await p.route('https://api.github.com/**', handler); p.on('pageerror', e => errors.push(String(e)));
      await p.goto(BASE); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'test', repo: 'data', branch: 'main', path: 'data.json', token: 'test-token' })); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode' })); });
      await p.goto(BASE + '#todo'); await p.reload(); await p.waitForTimeout(800); }
    const save = p => p.evaluate(async () => { await flush(); await new Promise(r => setTimeout(r, 300)); });
    const pullP = p => p.evaluate(async () => { await pull(); await new Promise(r => setTimeout(r, 200)); });
    const rem = () => JSON.parse(remote.text).meta;
    await A.evaluate(() => { window._k = addTask('From A', dayOff(0)); }); await save(A);
    await B.evaluate(() => { addTask('From B', ''); }); await save(B); await B.waitForTimeout(400);
    check('sync: tasks added on two devices both reach GitHub', Object.values(rem().tasks || {}).map(t => t.t).sort().join() === 'From A,From B');
    await pullP(A);
    check('sync: A sees B\'s task after refresh', await A.evaluate(() => tasks().some(t => t.t === 'From B')));
    const kA = await A.evaluate(() => window._k);
    await A.evaluate(k => touchTask(k, t => { t.done = Date.now(); }), kA); await save(A);
    await B.evaluate(k => dropTasks(tasks().filter(t => t.t === 'From B').map(t => t.id)), kA); await save(B); await B.waitForTimeout(400);
    const rt = rem().tasks || {};
    check('sync: tick on A and delete on B both kept', Object.keys(rt).length === 1 && !!rt[kA].done, JSON.stringify(rt));
    await pullP(A);
    check('sync: delete reaches A (not brought back)', await A.evaluate(() => tasks().length === 1));
    check('sync: notes, progress and chapters kept', rem().notes === 'keep me' && !!rem().done.q0 && !!JSON.parse(remote.text).secs.s0);
    await cA.close(); await cB.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
