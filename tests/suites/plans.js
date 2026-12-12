async page => {
  // Plans (the To-do page, renamed): kinds (To do / Consider / Idea / Someday), ? * ~ prefixes, filter chips, kind sections,
  // Change kind + Make it a task, Alt+N "Add to Plans" from anywhere, old tasks kept as To do, sync keeps kinds, notes untouched.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const seed = () => { const it = (id, q) => ({ id, q, a: 'Answer', tags: [] });
    S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A'), it('b', 'B')] }] };
    S.meta.order = ['sb']; S.meta.known = ['sb']; S.meta.done = { a: 1 };
    // a task saved by the old To-do page (no kind field)
    S.meta.tasks = { kold: { t: 'Old task', due: '', done: 0, at: 1, u: 1 } }; S.dirty = {}; persistLocal(); };
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400); await P.evaluate(seed); await P.evaluate(() => render()); return { ctx, P };
  };
  const groups = P => P.$$eval('.td-grp', g => g.map(x => x.getAttribute('aria-label') || x.querySelector('h3').textContent.trim().replace(/\d+$/, '')));
  const rowsIn = (P, k) => P.$$eval(`.td-g-${k} .td-tt`, t => t.map(x => x.textContent));
  const notes = P => P.evaluate(() => JSON.stringify(S.secs.sb.topics) + JSON.stringify(S.meta.done));
  const dlgH = P => P.evaluate(() => { const d = $('#dlg'); return d.open ? ($('h3', d) || {}).textContent : ''; });

  { const { ctx, P } = await mk({ width: 1400, height: 900 }, { theme: 'notebook', hideProg: true });
    const notesBefore = await notes(P);
    check('header tab is named Plans', (await P.textContent('.views [data-v="todo"] span')).trim() === 'Plans');
    await P.click('.views [data-v="todo"]'); await P.waitForTimeout(300);
    check('page title is Plans', (await P.textContent('.td-head h2')).trim() === 'Plans');
    check('old task without a kind shows under To do (No date)', (await rowsIn(P, 'none')).join() === 'Old task');
    check('kind chips: To do, Consider, Idea, Someday; To do picked', (await P.$$eval('[data-act=td-kind]', b => b.map(x => x.textContent.trim() + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join())) === 'To do*,Consider,Idea,Someday');
    check('due chips shown for To do', await P.locator('[data-act=td-due]').count() === 3);
    check('To do: Add sits on the due row', await P.locator('.td-add .td-opts').count() === 2 && await P.locator('.td-kinds [data-act=td-add]').count() === 0 && await P.locator('[data-act=td-add]').count() === 1);
    // pick Consider: due chips go away, placeholder changes, choice remembered
    await P.click('[data-act=td-kind][data-k=think]'); await P.waitForTimeout(150);
    check('Consider picked: no due chips, focus in field', await P.locator('[data-act=td-due]').count() === 0 && await P.evaluate(() => document.activeElement.id === 'td_in'));
    check('placeholder follows the kind', (await P.getAttribute('#td_in', 'placeholder')) === 'Something to think about');
    check('thoughts: Add sits on the kind-chip row (no extra row)', await P.locator('.td-add .td-opts').count() === 1 && await P.locator('.td-kinds [data-act=td-add]').count() === 1);
    check('thoughts: Add is on the same line as the chips', await P.evaluate(() => { const a = $('.td-kinds .td-go').getBoundingClientRect(), c = $('.td-kinds .td-kc').getBoundingClientRect(); return Math.abs((a.top + a.bottom) / 2 - (c.top + c.bottom) / 2) < 6; }));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-add-thought.png', clip: { x: 320, y: 160, width: 760, height: 140 } });
    await P.fill('#td_in', 'Switch teams?'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    await P.fill('#td_in', 'Ask for a raise'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('Enter adds to "Thinking about" and keeps Consider picked', (await rowsIn(P, 'think')).join() === 'Switch teams?,Ask for a raise' && await P.getAttribute('[data-act=td-kind][data-k=think]', 'aria-pressed') === 'true');
    check('stored with k:"think" and no due date', await P.evaluate(() => tasks().filter(t => t.k === 'think').every(t => t.due === '') && tasks().filter(t => t.k === 'think').length === 2));
    // prefixes override the picked kind
    await P.fill('#td_in', '* Build a CLI flashcards tool'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('"* " adds an Idea (prefix removed) and toasts where it went', (await rowsIn(P, 'idea')).join() === 'Build a CLI flashcards tool' && /Added to Ideas/.test(await P.textContent('#toast')));
    await P.fill('#td_in', '~ Learn Rust'); await P.keyboard.press('Enter');
    await P.click('[data-act=td-kind][data-k=todo]'); await P.click('[data-act=td-due][data-d=today]');
    await P.fill('#td_in', '? Move to Bangalore'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('"~ " → Someday, "? " → Consider even when To do is picked', (await rowsIn(P, 'some')).join() === 'Learn Rust' && (await rowsIn(P, 'think')).includes('Move to Bangalore'));
    check('a prefixed thought never gets the picked due date', await P.evaluate(() => tasks().find(t => t.t === 'Move to Bangalore').due === ''));
    await P.fill('#td_in', 'Book mock interview'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('To do with Today still lands in Today', (await rowsIn(P, 'today')).join() === 'Book mock interview');
    await P.fill('#td_in', '?'); await P.keyboard.press('Enter'); await P.fill('#td_in', '* '); await P.keyboard.press('Enter'); await P.waitForTimeout(100);
    check('"?" alone is kept as text; "* " alone is refused', await P.evaluate(() => tasks().some(t => t.t === '?') && !tasks().some(t => t.t === '*' || t.t === '')));
    await P.evaluate(() => { dropTasks(tasks().filter(t => t.t === '?').map(t => t.id)); render(); });
    // sections order and counts
    check('sections: Today, No date, Thinking about, Ideas, Someday', (await groups(P)).join() === 'Today,No date,Thinking about,Ideas,Someday', (await groups(P)).join());
    check('summary counts every open entry', (await P.textContent('.td-head p')).trim() === '7 open', await P.textContent('.td-head p'));
    check('badge still counts only due To do tasks', await P.textContent('.views [data-v=todo] .td-badge') === '1');
    // filters
    const fl = await P.$$eval('[data-act=td-f]', b => b.map(x => x.textContent.trim()).join('|'));
    check('filter chips with open counts', fl === 'All7|To do2|Thinking about3|Ideas1|Someday1', fl);
    await P.click('[data-act=td-f][data-f=think]'); await P.waitForTimeout(150);
    check('Consider filter shows only "Thinking about"', (await groups(P)).join() === 'Thinking about' && await P.getAttribute('[data-act=td-f][data-f=think]', 'aria-pressed') === 'true');
    check('filtering also picks that kind for new entries', await P.getAttribute('[data-act=td-kind][data-k=think]', 'aria-pressed') === 'true');
    await P.click('[data-act=td-f][data-f=idea]'); await P.click('[data-act=td-kind][data-k=some]'); await P.fill('#td_in', 'Write a blog'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('adding a kind the filter hides switches the filter to it', await P.getAttribute('[data-act=td-f][data-f=some]', 'aria-pressed') === 'true' && (await rowsIn(P, 'some')).join() === 'Learn Rust,Write a blog');
    await P.click('[data-act=td-f][data-f=all]'); await P.waitForTimeout(100);
    // tick a thought → Done, with a kind pill
    await P.locator('.td-row', { hasText: 'Ask for a raise' }).locator('.td-ck').click(); await P.waitForTimeout(150);
    await P.click('[data-act=td-fold]'); await P.waitForTimeout(100);
    check('ticked thought moves to Done with a Consider pill', (await P.locator('.td-g-done .td-row', { hasText: 'Ask for a raise' }).locator('.td-kp').textContent()) === 'Consider');
    // Change kind (second menu)
    const more = n => P.locator('.td-row', { hasText: n }).locator('.td-more');
    await more('Switch teams?').click(); await P.waitForTimeout(150);
    const m1 = await P.$$eval('.popmenu-item', b => b.map(x => x.dataset.r + ':' + (x.querySelector('svg').innerHTML.length > 20)).join());
    check('thought menu: Edit, Make it a task, Change kind, Delete (with icons)', m1 === 'td-edit:true,td-mktask:true,td-kind:true,td-del:true', m1);
    await P.click('.popmenu-item[data-r=td-kind]'); await P.waitForTimeout(200);
    const m2 = await P.$$eval('.popmenu-item', b => b.map(x => x.textContent.trim()).join('|'));
    check('Change kind lists the other kinds', m2 === 'To do|Move to Ideas|Move to Someday', m2);
    const icons = await P.$$eval('.popmenu-item svg', s => new Set(s.map(x => x.innerHTML)).size);
    check('each kind has its own icon', icons === 3, String(icons));
    await P.click('.popmenu-item[data-r="kind:idea"]'); await P.waitForTimeout(150);
    check('moved to Ideas', (await rowsIn(P, 'idea')).includes('Switch teams?') && /Moved to Ideas/.test(await P.textContent('#toast')));
    // To do → Someday clears the due date
    await more('Book mock interview').click(); await P.click('.popmenu-item[data-r=td-kind]'); await P.waitForTimeout(150); await P.click('.popmenu-item[data-r="kind:some"]'); await P.waitForTimeout(150);
    check('To do moved to Someday drops its due date (badge clears)', await P.evaluate(() => { const t = tasks().find(x => x.t === 'Book mock interview'); return t.k === 'some' && t.due === ''; }) && await P.locator('.views [data-v=todo] .td-badge[hidden]').count() === 1);
    // Make it a task
    await more('Learn Rust').click(); await P.click('.popmenu-item[data-r=td-mktask]'); await P.waitForTimeout(200);
    check('Make it a task asks for a due date', (await dlgH(P)) === 'Make it a task' && await P.getAttribute('#f_due', 'type') === 'date');
    await P.evaluate(() => { $('#f_due').value = dayOff(1); }); await P.click('#dlg .btn[data-r=ok]'); await P.waitForTimeout(200);
    check('it becomes a To do due tomorrow', (await rowsIn(P, 'up')).join() === 'Learn Rust' && await P.evaluate(() => !('k' in tasks().find(x => x.t === 'Learn Rust'))));
    await more('Write a blog').click(); await P.click('.popmenu-item[data-r=td-mktask]'); await P.waitForTimeout(200); await P.keyboard.press('Escape'); await P.waitForTimeout(150);
    check('cancelling Make it a task changes nothing', (await rowsIn(P, 'some')).includes('Write a blog'));
    // edit a thought: no date field
    await P.locator('.td-row', { hasText: 'Write a blog' }).locator('.td-t').click(); await P.waitForTimeout(200);
    check('editing a thought has no date field', (await dlgH(P)) === 'Edit someday' && await P.locator('#f_due').count() === 0);
    await P.fill('#f_t', 'Write a tech blog'); await P.click('#dlg .btn[data-r=ok]'); await P.waitForTimeout(150);
    check('edit renames, kind kept', (await rowsIn(P, 'some')).includes('Write a tech blog'));
    // clear done respects filter
    await P.locator('.td-row', { hasText: 'Old task' }).locator('.td-ck').click(); await P.waitForTimeout(100);
    await P.click('[data-act=td-f][data-f=think]'); await P.waitForTimeout(100);
    await P.click('[data-act=td-cleardone]'); await P.waitForTimeout(150);
    check('Clear done under a filter counts only that kind', /Clear 1 done item\?/.test(await dlgH(P)), await dlgH(P));
    await P.click('#dlg .btn[data-r=ok]'); await P.waitForTimeout(150);
    check('…and keeps done entries of other kinds', await P.evaluate(() => !tasks().some(t => t.t === 'Ask for a raise') && tasks().some(t => t.t === 'Old task' && t.done)));
    await P.click('[data-act=td-f][data-f=all]');
    // empty filter state
    await P.evaluate(() => { ui.tdF = 'idea'; dropTasks(tasks().filter(t => t.k === 'idea').map(t => t.id)); render(); });
    check('empty filter shows a hint', /Nothing here yet/.test(await P.textContent('.td-empty')));
    await P.evaluate(() => { ui.tdF = 'all'; saveUi(); render(); });
    check('notes and progress untouched', (await notes(P)) === notesBefore);
    await P.reload(); await P.waitForTimeout(400);
    check('kinds survive a reload and are in data.json', await P.evaluate(() => Object.values(fileBody().meta.tasks).some(t => t.k === 'some') && tasks().length >= 4));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-desktop.png' });
    for (const th of ['neetcode', 'notebook-dark']) { await P.evaluate(t => { ui.theme = t; saveUi(); render(); }, th); await P.waitForTimeout(100);
      check(th + ': kind pill and chips readable', await P.evaluate(() => { const c = $('.td-kc[aria-pressed=true]'), s = getComputedStyle(c); return s.color !== s.backgroundColor; }));
      await P.screenshot({ path: `/tmp/prep-tracker-shots/plans-${th}.png` }); }
    await ctx.close(); }

  // Alt+N: Add to Plans from anywhere, without leaving
  { const { ctx, P } = await mk({ width: 1400, height: 900 }, { theme: 'notebook', hideProg: true, focusItem: 'a' });
    await P.evaluate(() => go('sec-sb')); await P.waitForTimeout(300);
    const notesBefore = await notes(P);
    await P.keyboard.press('Alt+n'); await P.waitForTimeout(250);
    check('Alt+N opens "Add to Plans" with the field focused', (await dlgH(P)) === 'Add to Plans' && await P.evaluate(() => document.activeElement.id === 'f_pt'));
    check('kind chips and due chips in the box', await P.locator('#dlg [data-r^="k:"]').count() === 4 && await P.locator('#dlg .pc-due').isVisible());
    await P.click('#dlg [data-r="k:idea"]'); await P.waitForTimeout(100);
    check('picking Idea hides the due row and refocuses the field', !(await P.locator('#dlg .pc-due').isVisible()) && await P.evaluate(() => document.activeElement.id === 'f_pt'));
    await P.keyboard.type('Pomodoro timer in the app'); await P.keyboard.press('Enter'); await P.waitForTimeout(250);
    check('Enter saves an Idea and stays on the chapter', await P.evaluate(() => tasks().some(t => t.t === 'Pomodoro timer in the app' && t.k === 'idea') && route().id === 'sb' && !$('#dlg').open));
    check('toast says where it went', /Saved to Plans · Ideas/.test(await P.textContent('#toast')), await P.textContent('#toast'));
    await P.keyboard.press('Alt+n'); await P.waitForTimeout(200); await P.click('#dlg [data-r="k:todo"]'); await P.click('#dlg [data-r="d:today"]');
    await P.keyboard.type('Revise Kafka'); await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(250);
    check('To do + Today from the box updates the badge', await P.evaluate(() => tasks().some(t => t.t === 'Revise Kafka' && t.due === dayOff(0))) && await P.textContent('.views [data-v=todo] .td-badge') === '1');
    await P.keyboard.press('Alt+n'); await P.waitForTimeout(200); await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(150);
    check('empty box is refused and stays open', (await dlgH(P)) === 'Add to Plans');
    await P.keyboard.press('Escape'); await P.waitForTimeout(150);
    check('Esc closes without saving', await P.evaluate(() => !$('#dlg').open && tasks().length === 3));
    await P.keyboard.press('Alt+n'); await P.waitForTimeout(200); await P.keyboard.type('~ Visit Japan'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check('prefix works in the box too', await P.evaluate(() => tasks().some(t => t.t === 'Visit Japan' && t.k === 'some')));
    check('no Inbox chapter was created', await P.evaluate(() => !sections().some(s => s.inbox)));
    check('notes untouched by Alt+N', (await notes(P)) === notesBefore);
    // Inbox capture still reachable from the menu
    await P.click('[data-act="sv-toolmenu"]'); await P.waitForTimeout(200);
    await P.getByRole('menuitem', { name: /Quick capture to Inbox/ }).click(); await P.waitForTimeout(250);
    check('menu still opens Quick capture to Inbox', (await dlgH(P)) === 'Quick capture');
    await P.keyboard.press('Escape');
    await ctx.close(); }

  // phone
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { addTask('Phone idea', '', 'idea'); addTask('Phone think', '', 'think'); render(); });
    check('phone: bottom tab named Plans', (await P.textContent('.mob-tab[data-t=todo] span')).trim() === 'Plans');
    await P.tap('.mob-tab[data-t=todo]'); await P.waitForTimeout(300);
    check('phone: title Plans', (await P.locator('.mob-title').textContent()) === 'Plans');
    const w = await P.evaluate(() => document.documentElement.scrollWidth);
    check('phone: no sideways scroll', w <= 390, String(w));
    check('phone: tip hidden, filter scrolls in one line', !(await P.locator('.td-tip').isVisible()) && await P.evaluate(() => { const f = $('.td-filter'); return getComputedStyle(f).flexWrap === 'nowrap'; }));
    await P.tap('[data-act=td-kind][data-k=idea]'); await P.fill('#td_in', 'Typed idea'); await P.tap('[data-act=td-add]'); await P.waitForTimeout(150);
    check('phone: add an Idea', (await rowsIn(P, 'idea')).join() === 'Phone idea,Typed idea');
    check('phone: Add button spans the card (no indent)', await P.evaluate(() => { const b = $('.td-go').getBoundingClientRect(), c = $('.td-in').getBoundingClientRect(); return Math.abs(b.left - c.left) < 2 && Math.abs(b.right - c.right) < 2; }));
    await P.locator('.td-row', { hasText: 'Phone think' }).locator('.td-more').tap(); await P.waitForTimeout(200);
    check('phone: thought sheet has 4 actions', await P.locator('#dlg[open] .sheet-action').count() === 4);
    await P.tap('#dlg .sheet-action[data-r=td-kind]'); await P.waitForTimeout(250);
    check('phone: Change kind opens a second sheet', await P.locator('#dlg[open] .sheet-action').count() === 3);
    await P.tap('#dlg .sheet-action[data-r="kind:todo"]'); await P.waitForTimeout(200);
    check('phone: moved to To do', (await rowsIn(P, 'none')).includes('Phone think'));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-phone.png' });
    await ctx.close(); }

  // merge keeps kinds (newest edit wins, as for any task change)
  { const { ctx, P } = await mk({ width: 1200, height: 800 }, { theme: 'notebook' });
    const r = await P.evaluate(() => {
      const A = normMeta({ tasks: { k1: { t: 'x', due: '', done: 0, at: 1, u: 5 } } }), B = normMeta({ tasks: { k1: { t: 'x', due: '', done: 0, at: 1, u: 9, k: 'idea' } } });
      const m = mergeMeta(A, B), m2 = mergeMeta(B, normMeta({ tasks: { k1: { t: 'x', due: '2030-01-01', done: 0, at: 1, u: 12 } } }));
      return { a: m.tasks.k1.k, b: m2.tasks.k1.k || 'todo', bad: tdKind({ k: 'weird' }) };
    });
    check('merge: newer kind change wins', r.a === 'idea');
    check('merge: newer move back to To do wins', r.b === 'todo');
    check('unknown kind value is treated as To do', r.bad === 'todo');
    await ctx.close(); }

  // mind map view
  { const { ctx, P } = await mk({ width: 1400, height: 950 }, { theme: 'notebook', hideProg: true });
    await P.evaluate(() => { addTask('Revise Kafka', dayOff(0)); addTask('Switch teams?', '', 'think'); addTask('Move to Bangalore', '', 'think'); addTask('Pomodoro timer', '', 'idea'); addTask('Visit Japan', '', 'some');
      touchTask(addTask('Finished idea', '', 'idea'), t => { t.done = Date.now(); }); go('todo'); });
    await P.waitForTimeout(300);
    const notesBefore = await notes(P);
    check('map: List / Mind map switch, List by default', (await P.$$eval('[data-act=td-view]', b => b.map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join())) === 'List*,Mind map' && await P.locator('.mm').count() === 0);
    await P.click('[data-act=td-view][data-v=map]'); await P.waitForTimeout(250);
    check('map: shows the mind map, hides list and filter', await P.locator('.mm').isVisible() && await P.locator('.td-filter').count() === 0 && await P.locator('.td-list').count() === 0);
    const br = await P.$$eval('.mm-br', b => b.map(x => x.dataset.k + ':' + x.querySelectorAll('.mm-leaf').length + ':' + x.querySelector('.mm-fold b').textContent).join());
    check('map: four branches with open entries only (done left out)', br === 'todo:2:2,idea:1:1,think:2:2,some:1:1', br);
    check('map: center shows open and done counts', (await P.innerText('.mm-c')).replace(/\s+/g, ' ').trim() === 'Plans 6 open · 1 done', await P.innerText('.mm-c'));
    check('map: a curved line to each branch', await P.locator('.mm-lines path').count() === 4);
    const side = await P.evaluate(() => { const c = $('.mm-c').getBoundingClientRect(); return [...document.querySelectorAll('.mm-br')].map(b => b.dataset.k + (b.getBoundingClientRect().right <= c.left ? 'L' : b.getBoundingClientRect().left >= c.right ? 'R' : '?')).join(); });
    check('map: To do and Ideas left, Consider and Someday right', side === 'todoL,ideaL,thinkR,someR', side);
    // fold
    await P.click('.mm-fold[data-k=think]'); await P.waitForTimeout(150);
    check('map: fold hides a branch\'s entries, keeps its count', await P.locator('.mm-br[data-k=think] .mm-leaf').count() === 0 && await P.getAttribute('.mm-fold[data-k=think]', 'aria-expanded') === 'false' && (await P.textContent('.mm-fold[data-k=think] b')) === '2');
    await P.reload(); await P.waitForTimeout(400);
    check('map: view and folds remembered after reload', await P.locator('.mm').isVisible() && await P.locator('.mm-br[data-k=think] .mm-leaf').count() === 0);
    await P.click('.mm-fold[data-k=think]'); await P.waitForTimeout(150);
    // + on a branch
    await P.click('.mm-add[data-k=idea]'); await P.waitForTimeout(200);
    check('map: + asks for an entry of that kind (no date for ideas)', (await dlgH(P)) === 'Add to Ideas' && await P.locator('#f_due').count() === 0);
    await P.keyboard.type('Dark mode for flashcards'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check('map: added as an Idea', (await P.$$eval('.mm-br[data-k=idea] .mm-lt', t => t.map(x => x.textContent).join())) === 'Pomodoro timer,Dark mode for flashcards');
    await P.click('.mm-add[data-k=todo]'); await P.waitForTimeout(200);
    check('map: + on To do also offers a due date', await P.getAttribute('#f_due', 'type') === 'date'); await P.keyboard.press('Escape'); await P.waitForTimeout(150);
    // tap a leaf → actions, mark done
    await P.locator('.mm-leaf', { hasText: 'Visit Japan' }).click(); await P.waitForTimeout(200);
    const mi = await P.$$eval('.popmenu-item', b => b.map(x => x.dataset.r).join());
    check('map: tapping an entry opens its actions, Mark as done first', mi === 'td-done,td-edit,td-mktask,td-kind,td-del', mi);
    await P.click('.popmenu-item[data-r=td-done]'); await P.waitForTimeout(200);
    check('map: Mark as done removes the leaf and ticks it', await P.locator('.mm-leaf', { hasText: 'Visit Japan' }).count() === 0 && await P.evaluate(() => !!tasks().find(t => t.t === 'Visit Japan').done) && await P.locator('.mm-br[data-k=some] .mm-none').count() === 1);
    // mouse drag: Ideas → Consider
    const dragTo = async (text, k, release = true) => {
      const a = await P.locator('.mm-leaf', { hasText: text }).boundingBox(), b = await P.locator(`.mm-br[data-k=${k}] .mm-hd`).boundingBox();
      await P.mouse.move(a.x + 20, a.y + a.height / 2); await P.mouse.down();
      await P.mouse.move(a.x + 40, a.y + a.height / 2, { steps: 3 }); await P.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
      if (release) await P.mouse.up(); await P.waitForTimeout(250); };
    { const a = await P.locator('.mm-leaf', { hasText: 'Pomodoro timer' }).boundingBox(), b = await P.locator('.mm-br[data-k=think] .mm-hd').boundingBox();
      await P.mouse.move(a.x + 20, a.y + a.height / 2); await P.mouse.down(); await P.mouse.move(a.x + 40, a.y + a.height / 2, { steps: 3 }); await P.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await P.waitForTimeout(100);
      check('map: while dragging, a ghost follows and the target branch lights up', await P.locator('.mm-ghost').count() === 1 && await P.locator('.mm-br.drop-on[data-k=think]').count() === 1 && await P.locator('.mm-leaf.dragging').count() === 1);
      await P.mouse.up(); await P.waitForTimeout(250); }
    check('map: drop changes the kind', await P.evaluate(() => tasks().find(t => t.t === 'Pomodoro timer').k === 'think') && (await P.$$eval('.mm-br[data-k=think] .mm-lt', t => t.map(x => x.textContent))).includes('Pomodoro timer') && /Moved to Thinking about/.test(await P.textContent('#toast')));
    check('map: no menu opens after a drag, ghost is gone', await P.locator('.popmenu').count() === 0 && await P.locator('.mm-ghost').count() === 0);
    await dragTo('Revise Kafka', 'some');
    check('map: To do dragged to Someday loses its due date', await P.evaluate(() => { const t = tasks().find(x => x.t === 'Revise Kafka'); return t.k === 'some' && t.due === ''; }));
    await dragTo('Visit Japan', 'idea').catch(() => {});
    const before = await P.evaluate(() => JSON.stringify(S.meta.tasks));
    await dragTo('Switch teams?', 'think');
    check('map: dropping on its own branch changes nothing', (await P.evaluate(() => JSON.stringify(S.meta.tasks))) === before);
    await dragTo('Switch teams?', 'idea', false); await P.keyboard.press('Escape'); await P.mouse.up(); await P.waitForTimeout(200);
    check('map: Esc cancels a drag', (await P.evaluate(() => tasks().find(t => t.t === 'Switch teams?').k)) === 'think' && await P.locator('.mm-ghost').count() === 0);
    const k2 = await P.evaluate(() => tasks().find(t => t.t === 'Move to Bangalore').k);
    await P.locator('.mm-leaf', { hasText: 'Move to Bangalore' }).focus(); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check('map: keyboard Enter on an entry opens its actions too', await P.locator('.popmenu').count() === 1 && k2 === 'think'); await P.keyboard.press('Escape');
    check('map: notes untouched', (await notes(P)) === notesBefore);
    check('map: sync body has the moved kinds', await P.evaluate(() => Object.values(fileBody().meta.tasks).filter(t => t.k === 'think').length === 3));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-map-desktop.png' });
    for (const th of ['neetcode', 'notebook-dark']) { await P.evaluate(t => { ui.theme = t; saveUi(); render(); }, th); await P.waitForTimeout(150);
      check(th + ': map leaf text readable and lines drawn', await P.evaluate(() => { const l = $('.mm-leaf'), s = getComputedStyle(l); return s.color !== s.backgroundColor && document.querySelectorAll('.mm-lines path').length === 4; }));
      await P.screenshot({ path: `/tmp/prep-tracker-shots/plans-map-${th}.png` }); }
    await P.setViewportSize({ width: 1000, height: 900 }); await P.waitForTimeout(250);
    check('map: lines redrawn after a resize', await P.evaluate(() => { const p = $('.mm-lines path'), c = $('.mm-c').getBoundingClientRect(), m = $('.mm').getBoundingClientRect(); const x = +p.getAttribute('d').split(' ')[0].slice(1); return Math.abs(x - (c.left - m.left)) < 2; }));
    await ctx.close(); }

  // mind map on a phone: one column, long-press drag
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true, tdView: 'map' }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { addTask('Phone idea', '', 'idea'); addTask('Phone think', '', 'think'); go('todo'); }); await P.waitForTimeout(400);
    const w = await P.evaluate(() => document.documentElement.scrollWidth);
    check('phone map: one column, no sideways scroll, no curved lines', w <= 390 && !(await P.locator('.mm-lines').isVisible()) && await P.evaluate(() => { const r = [...document.querySelectorAll('.mm-br')].map(b => b.getBoundingClientRect().left); return Math.max(...r) - Math.min(...r) < 2; }), String(w));
    check('phone map: branch order To do, Consider, Ideas, Someday', (await P.evaluate(() => [...document.querySelectorAll('.mm-br')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(b => b.dataset.k).join())) === 'todo,think,idea,some');
    check('phone map: entries are at least 44px tall', await P.evaluate(() => $('.mm-leaf').getBoundingClientRect().height >= 44));
    check('phone map: hint mentions press and hold', /press and hold/.test(await P.textContent('.mm-hint')));
    const touch = (type, el, x, y) => P.evaluate(([type, sel, x, y]) => { const t = sel ? [...document.querySelectorAll('.mm-leaf')].find(l => l.textContent.includes(sel)) : document.elementFromPoint(x, y);
      (t || document).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: 0 })); }, [type, el, x, y]);
    const at = async (sel) => { const b = await P.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    // quick swipe without holding = scroll, not a drag
    let [x, y] = await at('.mm-leaf >> text=Phone idea'); let [tx, ty] = await at('.mm-br[data-k=some] .mm-hd');
    await touch('pointerdown', 'Phone idea', x, y); await touch('pointermove', null, x, y + 40); await touch('pointermove', null, tx, ty); await touch('pointerup', null, tx, ty); await P.waitForTimeout(200);
    check('phone map: a quick swipe does not drag', (await P.evaluate(() => tasks().find(t => t.t === 'Phone idea').k)) === 'idea');
    await P.evaluate(() => window.scrollTo(0, 0)); await P.waitForTimeout(100);
    [x, y] = await at('.mm-leaf >> text=Phone idea'); const bot = await P.evaluate(() => $('#mobTabs').getBoundingClientRect().top);
    const someTop = await P.evaluate(() => $('.mm-br[data-k=some] .mm-hd').getBoundingClientRect().top);
    await touch('pointerdown', 'Phone idea', x, y); await P.waitForTimeout(450);
    check('phone map: press and hold picks the entry up', await P.locator('.mm-ghost').count() === 1);
    // hold the finger just above the tab bar: the page scrolls until Someday comes under it
    await touch('pointermove', null, x, y + 30); await touch('pointermove', null, x, bot - 20);
    let sc = 0; for (let n = 0; n < 40; n++) { await P.waitForTimeout(50); const hd = await P.evaluate(() => $('.mm-br[data-k=some] .mm-hd').getBoundingClientRect()); if (hd.top < bot - 30) break; }
    sc = await P.evaluate(() => scrollY);
    check('phone map: dragging near the tab bar scrolls the page', sc > 0, 'scrollY ' + sc + ', Someday top was ' + Math.round(someTop) + ', tab bar ' + Math.round(bot));
    [tx, ty] = await at('.mm-br[data-k=some] .mm-hd');
    await touch('pointermove', null, tx, ty); await touch('pointerup', null, tx, ty); await P.waitForTimeout(250);
    check('phone map: hold + drag to Someday changes the kind', (await P.evaluate(() => tasks().find(t => t.t === 'Phone idea').k)) === 'some');
    await P.locator('.mm-leaf', { hasText: 'Phone think' }).tap(); await P.waitForTimeout(250);
    check('phone map: tap opens the actions sheet', await P.locator('#dlg[open] .sheet-action').count() === 5);
    await P.tap('#dlg .btn[data-r=""]'); await P.waitForTimeout(150);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-map-phone.png', fullPage: true });
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
