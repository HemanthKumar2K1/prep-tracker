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
    check('map: List / Board / Mind map / Garden switch, List by default', (await P.$$eval('[data-act=td-view]', b => b.map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join())) === 'List*,Board,Mind map,Garden' && await P.locator('.mm').count() === 0);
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
      check('map: while dragging, a ghost follows and the target branch lights up', await P.locator('.dd-ghost').count() === 1 && await P.locator('.mm-br.drop-on[data-k=think]').count() === 1 && await P.locator('.dd-item.dragging').count() === 1);
      await P.mouse.up(); await P.waitForTimeout(250); }
    check('map: drop changes the kind', await P.evaluate(() => tasks().find(t => t.t === 'Pomodoro timer').k === 'think') && (await P.$$eval('.mm-br[data-k=think] .mm-lt', t => t.map(x => x.textContent))).includes('Pomodoro timer') && /Moved to Thinking about/.test(await P.textContent('#toast')));
    check('map: no menu opens after a drag, ghost is gone', await P.locator('.popmenu').count() === 0 && await P.locator('.dd-ghost').count() === 0);
    await dragTo('Revise Kafka', 'some');
    check('map: To do dragged to Someday loses its due date', await P.evaluate(() => { const t = tasks().find(x => x.t === 'Revise Kafka'); return t.k === 'some' && t.due === ''; }));
    await dragTo('Visit Japan', 'idea').catch(() => {});
    const before = await P.evaluate(() => JSON.stringify(S.meta.tasks));
    await dragTo('Switch teams?', 'think');
    check('map: dropping on its own branch changes nothing', (await P.evaluate(() => JSON.stringify(S.meta.tasks))) === before);
    await dragTo('Switch teams?', 'idea', false); await P.keyboard.press('Escape'); await P.mouse.up(); await P.waitForTimeout(200);
    check('map: Esc cancels a drag', (await P.evaluate(() => tasks().find(t => t.t === 'Switch teams?').k)) === 'think' && await P.locator('.dd-ghost').count() === 0);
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
    check('phone map: press and hold picks the entry up', await P.locator('.dd-ghost').count() === 1);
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

  // board view
  { const { ctx, P } = await mk({ width: 1400, height: 950 }, { theme: 'notebook', hideProg: true });
    await P.evaluate(() => { addTask('Revise Kafka', dayOff(0)); addTask('Late one', dayOff(-2)); addTask('Switch teams?', '', 'think'); addTask('Pomodoro timer', '', 'idea');
      touchTask(addTask('Finished', '', 'some'), t => { t.done = Date.now(); }); go('todo'); });
    await P.waitForTimeout(300);
    const notesBefore = await notes(P);
    await P.click('[data-act=td-view][data-v=board]'); await P.waitForTimeout(250);
    check('board: Board view shown, switch pressed, list and filter hidden', await P.locator('.bd').isVisible() && await P.getAttribute('[data-act=td-view][data-v=board]', 'aria-pressed') === 'true' && await P.locator('.td-filter').count() === 0 && await P.locator('.td-list').count() === 0);
    const cols = await P.$$eval('.bd-col', c => c.map(x => x.dataset.k + ':' + x.querySelector('.bd-name').textContent + ':' + x.querySelector('.bd-hd b').textContent + ':' + x.querySelectorAll('.bd-card').length).join());
    check('board: four columns in order with counts (done left out)', cols === 'todo:To do:3:3,think:Thinking about:1:1,idea:Ideas:1:1,some:Someday:0:0', cols);
    check('board: four columns side by side on desktop', await P.evaluate(() => new Set([...document.querySelectorAll('.bd-col')].map(c => Math.round(c.getBoundingClientRect().top))).size === 1));
    { const o = await P.$$eval('.bd-col[data-k=todo] .bd-tt', t => t.map(x => x.textContent).join()); check('board: To do sorted by due date, no-date last', o === 'Late one,Revise Kafka,Old task', o); }
    check('board: overdue label on the card', /Overdue/.test(await P.textContent('.bd-card[data-k=todo] .td-due.over')));
    check('board: empty column invites a drop', /Drop a card here/.test(await P.textContent('.bd-col[data-k=some] .bd-empty')));
    await P.reload(); await P.waitForTimeout(400);
    check('board: view remembered after reload', await P.locator('.bd').isVisible());
    // tick
    await P.locator('.bd-card', { hasText: 'Late one' }).locator('.td-ck').click(); await P.waitForTimeout(200);
    check('board: tick marks done and removes the card', await P.locator('.bd-card', { hasText: 'Late one' }).count() === 0 && await P.evaluate(() => !!tasks().find(t => t.t === 'Late one').done) && (await P.textContent('.bd-col[data-k=todo] .bd-hd b')) === '2');
    // tap → menu (no Mark as done: the card has its own tick)
    await P.locator('.bd-card', { hasText: 'Pomodoro timer' }).locator('.bd-t').click(); await P.waitForTimeout(200);
    const mi = await P.$$eval('.popmenu-item', b => b.map(x => x.dataset.r).join());
    check('board: tapping a card opens its actions', mi === 'td-edit,td-mktask,td-kind,td-del', mi); await P.keyboard.press('Escape'); await P.waitForTimeout(100);
    // + on a column
    await P.click('.bd-col[data-k=some] .mm-add'); await P.waitForTimeout(200);
    check('board: + asks for an entry of that kind', (await dlgH(P)) === 'Add to Someday');
    await P.keyboard.type('Visit Japan'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check('board: added to Someday', (await P.$$eval('.bd-col[data-k=some] .bd-tt', t => t.map(x => x.textContent).join())) === 'Visit Japan');
    // mouse drag between columns
    const drag = async (text, k, release = true) => {
      const a = await P.locator('.bd-card', { hasText: text }).locator('.bd-t').boundingBox(), b = await P.locator(`.bd-col[data-k=${k}]`).boundingBox();
      await P.mouse.move(a.x + 30, a.y + a.height / 2); await P.mouse.down(); await P.mouse.move(a.x + 50, a.y + a.height / 2, { steps: 3 });
      await P.mouse.move(b.x + b.width / 2, b.y + b.height - 20, { steps: 8 }); if (release) { await P.mouse.up(); await P.waitForTimeout(250); } };
    await drag('Pomodoro timer', 'some', false); await P.waitForTimeout(100);
    check('board: while dragging, ghost shows and target column lights up', await P.locator('.dd-ghost').count() === 1 && await P.locator('.bd-col.drop-on[data-k=some]').count() === 1);
    await P.mouse.up(); await P.waitForTimeout(250);
    check('board: drop moves the card to that column and kind', await P.evaluate(() => tasks().find(t => t.t === 'Pomodoro timer').k === 'some') && (await P.$$eval('.bd-col[data-k=some] .bd-tt', t => t.map(x => x.textContent))).includes('Pomodoro timer') && /Moved to Someday/.test(await P.textContent('#toast')));
    check('board: no menu after a drag', await P.locator('.popmenu').count() === 0 && await P.locator('.dd-ghost').count() === 0);
    await drag('Revise Kafka', 'idea');
    check('board: To do dropped in Ideas loses its due date', await P.evaluate(() => { const t = tasks().find(x => x.t === 'Revise Kafka'); return t.k === 'idea' && t.due === ''; }));
    await drag('Revise Kafka', 'todo');
    check('board: dropped back into To do (no date)', await P.evaluate(() => { const t = tasks().find(x => x.t === 'Revise Kafka'); return !('k' in t) && t.due === ''; }));
    const before = await P.evaluate(() => JSON.stringify(S.meta.tasks));
    await drag('Switch teams?', 'think');
    check('board: dropping in its own column changes nothing', (await P.evaluate(() => JSON.stringify(S.meta.tasks))) === before);
    await drag('Switch teams?', 'idea', false); await P.keyboard.press('Escape'); await P.mouse.up(); await P.waitForTimeout(200);
    check('board: Esc cancels a drag', (await P.evaluate(() => tasks().find(t => t.t === 'Switch teams?').k)) === 'think');
    await P.evaluate(() => { const b = [...document.querySelectorAll('.bd-t')].find(x => x.textContent.includes('Switch teams?')); b.focus(); }); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check('board: keyboard Enter opens a card\'s actions', await P.locator('.popmenu').count() === 1); await P.keyboard.press('Escape');
    check('board: notes untouched', (await notes(P)) === notesBefore);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-board-desktop.png' });
    for (const th of ['neetcode', 'notebook-dark']) { await P.evaluate(t => { ui.theme = t; saveUi(); render(); }, th); await P.waitForTimeout(150);
      check(th + ': board card text readable', await P.evaluate(() => { const c = getComputedStyle($('.bd-t')).color, b = getComputedStyle($('.bd-card')).backgroundColor; return c !== b; }));
      await P.screenshot({ path: `/tmp/prep-tracker-shots/plans-board-${th}.png` }); }
    await P.setViewportSize({ width: 900, height: 900 }); await P.waitForTimeout(200);
    check('board: narrower window wraps columns, no sideways scroll', await P.evaluate(() => document.documentElement.scrollWidth <= 900 && new Set([...document.querySelectorAll('.bd-col')].map(c => Math.round(c.getBoundingClientRect().top))).size === 2));
    await ctx.close(); }

  // board on a phone: swipe between columns, long-press drag with sideways auto-scroll
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true, tdView: 'board' }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { addTask('Phone task', dayOff(0)); addTask('Phone idea', '', 'idea'); go('todo'); }); await P.waitForTimeout(400);
    const w = await P.evaluate(() => document.documentElement.scrollWidth);
    check('phone board: page never scrolls sideways; columns scroll inside the board', w <= 390 && await P.evaluate(() => { const b = $('.bd'); return b.scrollWidth > b.clientWidth && getComputedStyle(b).scrollSnapType.startsWith('x'); }), String(w));
    check('phone board: a column is most of the screen wide', await P.evaluate(() => { const c = $('.bd-col').getBoundingClientRect().width; return c > 280 && c < 360; }));
    check('phone board: cards are at least 44px tall', await P.evaluate(() => $('.bd-t').getBoundingClientRect().height >= 44));
    const touch = (type, el, x, y) => P.evaluate(([type, sel, x, y]) => { const t = sel ? [...document.querySelectorAll('.bd-t')].find(l => l.textContent.includes(sel)) : document.elementFromPoint(x, y);
      (t || document).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: 0 })); }, [type, el, x, y]);
    const box = await P.locator('.bd-t', { hasText: 'Phone task' }).boundingBox(), bd = await P.locator('.bd').boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await touch('pointerdown', 'Phone task', x, y); await P.waitForTimeout(450);
    check('phone board: press and hold picks the card up', await P.locator('.dd-ghost').count() === 1);
    await touch('pointermove', null, x + 30, y); await touch('pointermove', null, bd.x + bd.width - 10, y);
    for (let n = 0; n < 60; n++) { await P.waitForTimeout(50); if (await P.evaluate(() => { const c = $('.bd-col[data-k=some]').getBoundingClientRect(); return c.left < innerWidth - 60; })) break; }
    const sl = await P.evaluate(() => $('.bd').scrollLeft);
    check('phone board: holding at the right edge scrolls the columns', sl > 200, String(sl));
    const tgt = await P.locator('.bd-col[data-k=some]').boundingBox();
    const tx = Math.min(tgt.x + 60, 370), ty = tgt.y + 120;
    await touch('pointermove', null, tx, ty); await touch('pointerup', null, tx, ty); await P.waitForTimeout(250);
    check('phone board: hold + drag across columns changes the kind', (await P.evaluate(() => tasks().find(t => t.t === 'Phone task').k)) === 'some');
    await P.evaluate(() => { $('.bd').scrollLeft = 0; }); await P.waitForTimeout(150);
    await P.locator('.bd-t', { hasText: 'Old task' }).tap(); await P.waitForTimeout(250);
    { const n = await P.locator('#dlg[open] .sheet-action').count(); check('phone board: tap opens the actions sheet (Edit, Start timer, Repeat, Due today, Due tomorrow, Change kind, Delete)', n === 7, String(n)); }
    await P.tap('#dlg .btn[data-r=""]'); await P.waitForTimeout(150);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-board-phone.png' });
    await ctx.close(); }

  // custom kinds: add, rename, recolor, reorder, delete (entries moved), menus, sync merge
  { const { ctx, P } = await mk({ width: 1400, height: 950 }, { theme: 'notebook', hideProg: true });
    await P.evaluate(() => { addTask('Idea one', '', 'idea'); touchTask(addTask('Idea done', '', 'idea'), t => { t.done = Date.now(); }); addTask('Think one', '', 'think'); go('todo'); });
    await P.waitForTimeout(300);
    const notesBefore = await notes(P);
    await P.click('[data-act=td-kinds]'); await P.waitForTimeout(200);
    const rows = () => P.$$eval('#dlg .kd-row', r => r.map(x => (x.querySelector('.kd-name') || x.querySelector('.kd-fn')).value || x.querySelector('.kd-fn').textContent));
    check('kinds: dialog lists To do (fixed) and the three built-ins', (await rows()).join() === 'To do,Consider,Idea,Someday' && /Fixed/.test(await P.textContent('#dlg .kd-fixed')));
    check('kinds: built-ins show their prefix', (await P.$$eval('#dlg .kd-p', k => k.map(x => x.textContent).join(''))) === '?*~');
    // add
    await P.fill('#f_knew', 'consider'); await P.click('#dlg [data-r=add]'); await P.waitForTimeout(150);
    check('kinds: a duplicate name is refused', (await rows()).length === 4 && /already used/.test(await P.textContent('#toast')));
    await P.fill('#f_knew', 'To do'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('kinds: "To do" is refused', (await rows()).length === 4);
    await P.fill('#f_knew', 'Reading list'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check('kinds: Enter adds a kind and keeps the dialog open for more', (await rows()).join() === 'To do,Consider,Idea,Someday,Reading list' && await P.evaluate(() => document.activeElement.id === 'f_knew'));
    const rk = await P.evaluate(() => { const e = Object.entries(S.meta.kinds).find(([, x]) => x.n === 'Reading list'); return { id: e[0], c: e[1].c }; });
    check('kinds: stored in synced data with a free color', /^q[a-z0-9]+$/.test(rk.id) && rk.c === 'rose', JSON.stringify(rk));
    // rename in place
    await P.locator('#dlg .kd-name[data-id=think]').fill('Decide'); await P.keyboard.press('Enter'); await P.waitForTimeout(200);
    check('kinds: renaming in the dialog saves', await P.evaluate(() => kindById('think').n === 'Decide'));
    // color
    await P.click('#dlg [data-r="pal:idea"]'); await P.waitForTimeout(100);
    check('kinds: color palette opens with 9 colors', await P.locator('#dlg .kd-pal .kd-dot').count() === 9);
    await P.click('#dlg [data-r="c:idea:green"]'); await P.waitForTimeout(150);
    check('kinds: picking a color saves and closes the palette', await P.evaluate(() => kindById('idea').c === 'green') && await P.locator('#dlg .kd-pal').count() === 0);
    // reorder
    await P.click(`#dlg [data-r="up:${rk.id}"]`); await P.waitForTimeout(150);
    check('kinds: move earlier', (await rows()).join() === 'To do,Decide,Idea,Reading list,Someday');
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(200);
    // effects on the page
    const chips = await P.$$eval('[data-act=td-kind]', b => b.map(x => x.textContent.trim()).join());
    check('kinds: chips follow names and order', chips === 'To do,Decide,Idea,Reading list,Someday', chips);
    check('kinds: new color applied', await P.evaluate(() => getComputedStyle($('[data-act=td-kind][data-k=idea]')).getPropertyValue('--kc').trim() === '#16a34a'));
    await P.click(`[data-act=td-kind][data-k=${rk.id}]`); await P.fill('#td_in', 'Designing Data-Intensive Apps'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('kinds: add an entry to the new kind; its section shows', await P.evaluate(k => tasks().some(t => t.k === k), rk.id) && (await groups(P)).includes('Reading list'));
    await P.fill('#td_in', '? Change job'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('kinds: the ? prefix still goes to the renamed kind', await P.evaluate(() => tasks().find(t => t.t === 'Change job').k === 'think') && (await groups(P)).includes('Decide'));
    const fl = await P.$$eval('[data-act=td-f]', b => b.map(x => x.childNodes[0].textContent).join());
    check('kinds: filter chips include the new kind', fl === 'All,To do,Decide,Ideas,Reading list,Someday', fl);
    // ⋯ on a list section
    await P.locator(`.td-g-${rk.id} [data-act=kind-menu]`).click(); await P.waitForTimeout(150);
    const km = await P.$$eval('.popmenu-item', b => b.map(x => x.dataset.r).join());
    check('kinds: ⋯ on a section: Rename, Change color, Move earlier/later, Manage, Delete', km === 'rename,color,kup,kdown,manage,kdel', km);
    await P.click('.popmenu-item[data-r=rename]'); await P.waitForTimeout(200); await P.fill('#f_n', 'Books'); await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(200);
    check('kinds: rename from the ⋯ menu', (await groups(P)).includes('Books'));
    // board + map show it
    await P.click('[data-act=td-view][data-v=board]'); await P.waitForTimeout(200);
    check('kinds: board has a column per kind, in order', (await P.$$eval('.bd-col', c => c.map(x => x.dataset.k).join())) === `todo,think,idea,${rk.id},some`);
    await P.locator(`.bd-col[data-k=${rk.id}] [data-act=kind-menu]`).click(); await P.click('.popmenu-item[data-r=color]'); await P.waitForTimeout(200);
    await P.click('#dlg [data-r="c:blue"]'); await P.waitForTimeout(150);
    check('kinds: color from the board column ⋯', await P.evaluate(k => kindById(k).c === 'blue', rk.id));
    check('kinds: To do column has no kind ⋯ (it is fixed)', await P.locator('.bd-col[data-k=todo] [data-act=kind-menu]').count() === 0);
    await P.click('[data-act=td-view][data-v=map]'); await P.waitForTimeout(250);
    check('kinds: map has a branch per kind and a line to each', await P.locator('.mm-br').count() === 5 && await P.locator('.mm-lines path').count() === 5);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-kinds-map.png' });
    // delete with entries → pick where they go
    await P.click('[data-act=td-view][data-v=list]');
    await P.click('[data-act=td-kinds]'); await P.waitForTimeout(200);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-kinds-dialog.png' });
    await P.click('#dlg [data-r="del:idea"]'); await P.waitForTimeout(200);
    check('kinds: deleting a kind with entries asks where they go', /Delete “Idea”\?/.test(await dlgH(P)) && /2 entries/.test(await P.textContent('#dlg')) && (await P.$$eval('#f_pick option', o => o.map(x => x.textContent).join())) === 'To do,Decide,Books,Someday');
    await P.selectOption('#f_pick', rk.id); await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(250);
    check('kinds: entries (open and done) moved; kind gone; dialog back', await P.evaluate(k => tasks().filter(t => t.k === k).map(t => t.t).sort().join() === 'Designing Data-Intensive Apps,Idea done,Idea one' && !kindById('idea') && S.meta.kinds.idea.del === 1, rk.id) && (await rows()).join() === 'To do,Decide,Books,Someday');
    await P.click('#dlg [data-r="del:some"]'); await P.waitForTimeout(200);
    check('kinds: an empty kind just asks to confirm', /no entries/.test(await P.textContent('#dlg')));
    await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(250);
    check('kinds: Someday deleted', (await rows()).join() === 'To do,Decide,Books');
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(150);
    await P.fill('#td_in', '~ Not a kind anymore'); await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    check('kinds: a deleted kind\'s prefix is kept as plain text', await P.evaluate(() => tasks().some(t => t.t === '~ Not a kind anymore')));
    check('kinds: tip shows only prefixes that still exist', (await P.$$eval('.td-tip kbd', k => k.map(x => x.textContent).join(''))) === '?');
    // limits
    await P.evaluate(() => { for (let i = 0; i < 8; i++) addKind('Extra ' + i); render(); });
    check('kinds: at most 8 kinds besides To do', await P.evaluate(() => kindList().length === 9));
    await P.click('[data-act=td-kinds]'); await P.waitForTimeout(200);
    check('kinds: add box replaced by a note when full', await P.locator('#f_knew').count() === 0 && /most kinds/.test(await P.textContent('#dlg')));
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(150);
    // Alt+N box lists kinds
    await P.keyboard.press('Alt+n'); await P.waitForTimeout(200);
    check('kinds: Alt+N box lists the current kinds', (await P.$$eval('#dlg [data-r^="k:"]', b => b.map(x => x.textContent).slice(0, 3).join())) === 'To do,Decide,Books');
    await P.keyboard.press('Escape');
    // unknown kind on an entry (deleted on another device) shows as To do
    await P.evaluate(() => { S.meta.tasks.kx = { t: 'From a deleted kind', due: '', done: 0, at: 9, u: 9, k: 'qgone1' }; render(); });
    check('kinds: an entry whose kind no longer exists shows under To do', (await rowsIn(P, 'none')).includes('From a deleted kind'));
    check('kinds: notes untouched', (await notes(P)) === notesBefore);
    await P.reload(); await P.waitForTimeout(400);
    check('kinds: survive a reload and are in data.json', await P.evaluate(() => kindById('think').n === 'Decide' && Object.values(fileBody().meta.kinds).some(x => x.n === 'Books')));
    const m = await P.evaluate(() => {
      const A = normMeta({ kinds: { idea: { n: 'Old', u: 5 }, qa1: { n: 'Mine', c: 'rose', o: 4, u: 3 } } }), B = normMeta({ kinds: { idea: { del: 1, u: 9 }, qb2: { n: 'Theirs', o: 5, u: 4 } } });
      const r = mergeMeta(A, B), r2 = mergeMeta(normMeta({ kinds: { think: { n: 'Newer', u: 20 } } }), normMeta({ kinds: { think: { del: 1, u: 10 } } }));
      return { idea: r.kinds.idea, both: !!r.kinds.qa1 && !!r.kinds.qb2, think: r2.kinds.think.n, bad: Object.keys(normMeta({ kinds: [1] }).kinds).length };
    });
    check('kinds merge: a newer delete wins', m.idea && m.idea.del === 1);
    check('kinds merge: kinds added on each device are kept', m.both);
    check('kinds merge: a newer rename beats an older delete', m.think === 'Newer');
    check('kinds merge: a broken kinds value is ignored', m.bad === 0);
    await ctx.close(); }

  // kinds dialog on a phone
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => go('todo')); await P.waitForTimeout(300);
    await P.tap('[data-act=td-kinds]'); await P.waitForTimeout(250);
    check('phone kinds: dialog fits, buttons ≥ 38px', await P.evaluate(() => document.documentElement.scrollWidth <= 390 && $('#dlg .kd-b').getBoundingClientRect().height >= 38));
    check('phone kinds: nothing in the dialog is cut off on the right', await P.evaluate(() => { const d = $('#dlg .dl'); return d.scrollWidth <= d.clientWidth + 1; }));
    check('phone kinds: names are not cut off', await P.evaluate(() => [...document.querySelectorAll('#dlg .kd-name')].every(i => i.scrollWidth <= i.clientWidth + 1)));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-kinds-phone.png' });
    await ctx.close(); }

  // undo: toast button and ⌘Z / Ctrl+Z, several steps, safe with later changes
  { const { ctx, P } = await mk({ width: 1400, height: 950 }, { theme: 'notebook', hideProg: true });
    await P.evaluate(() => { addTask('Keep me', dayOff(0)); addTask('An idea', '', 'idea'); go('todo'); }); await P.waitForTimeout(300);
    const notesBefore = await notes(P);
    const snap = () => P.evaluate(() => JSON.stringify(Object.entries(S.meta.tasks).sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => { const c = Object.assign({}, v); delete c.u; return [k, c]; })) + '}{' + JSON.stringify(Object.entries(S.meta.kinds || {}).sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => [k, v.del ? 'del' : (v.n || '') + (v.c || '')])));
    const undoBtn = async () => { await P.click('#toast .toast-undo'); await P.waitForTimeout(200); };
    const s0 = await snap();
    // delete → Undo button
    await P.locator('.td-row', { hasText: 'Keep me' }).locator('.td-more').click(); await P.click('.popmenu-item[data-r=td-del]'); await P.waitForTimeout(200);
    check('undo: toast after delete has an Undo button', await P.locator('#toast.on .toast-undo').isVisible() && /Task deleted/.test(await P.textContent('#toast')));
    await undoBtn();
    check('undo: Undo brings the deleted task back (same id, due date kept)', (await rowsIn(P, 'today')).join() === 'Keep me' && await P.evaluate(() => { const t = tasks().find(x => x.t === 'Keep me'); return !!t && t.due === dayOff(0) && !S.meta.off['k:' + t.id]; }));
    check('undo: toast confirms', /Undone: Delete/.test(await P.textContent('#toast')));
    check('undo: state equals before the delete', (await snap()) === s0);
    // tick → ⌘Z
    await P.locator('.td-row', { hasText: 'Keep me' }).locator('.td-ck').click(); await P.waitForTimeout(150);
    await P.click('.td-head h2'); await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(200);
    check('undo: ⌘Z / Ctrl+Z undoes a tick', await P.evaluate(() => !tasks().find(t => t.t === 'Keep me').done));
    // several steps back
    await P.fill('#td_in', 'Step one'); await P.keyboard.press('Enter'); await P.waitForTimeout(100);
    await P.locator('.td-row', { hasText: 'An idea' }).locator('.td-more').click(); await P.click('.popmenu-item[data-r=td-kind]'); await P.waitForTimeout(150); await P.click('.popmenu-item[data-r="kind:think"]'); await P.waitForTimeout(150);
    await P.locator('.td-row', { hasText: 'Keep me' }).locator('.td-more').click(); await P.click('.popmenu-item[data-r=tomorrow]'); await P.waitForTimeout(150);
    await P.click('.td-head h2');
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    check('undo step 1: due date back to today', await P.evaluate(() => tasks().find(t => t.t === 'Keep me').due === dayOff(0)));
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    check('undo step 2: kind back to Idea', await P.evaluate(() => tasks().find(t => t.t === 'An idea').k === 'idea'));
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    check('undo step 3: added entry removed (with a deletion mark for sync)', await P.evaluate(() => !tasks().some(t => t.t === 'Step one') && Object.keys(S.meta.off).some(k => k.startsWith('k:'))));
    check('undo: back to the starting state', (await snap()) === s0);
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    check('undo: says so when there is nothing left', /Nothing to undo/.test(await P.textContent('#toast')));
    // ⌘Z while typing is the field's own undo
    await P.fill('#td_in', 'typing'); await P.focus('#td_in'); await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(100);
    check('undo: ⌘Z in the add field does not undo Plans', (await snap()) === s0);
    await P.fill('#td_in', '');
    // clear done
    await P.evaluate(() => { tasks().forEach(t => touchTask(t.id, x => { x.done = Date.now(); })); ui.tdShowDone = true; render(); });
    const s1 = await snap();
    await P.click('[data-act=td-cleardone]'); await P.click('#dlg .btn[data-r=ok]'); await P.waitForTimeout(200);
    check('undo: Clear done removed them', await P.evaluate(() => tasks().length === 0));
    await undoBtn();
    check('undo: Undo brings all cleared entries back', (await snap()) === s1);
    await P.evaluate(() => { tasks().forEach(t => touchTask(t.id, x => { x.done = 0; })); render(); });
    // edit dialog
    await P.locator('.td-row', { hasText: 'Keep me' }).locator('.td-t').click(); await P.waitForTimeout(200); await P.fill('#f_t', 'Renamed'); await P.click('#dlg .btn[data-r=ok]'); await P.waitForTimeout(200);
    await undoBtn();
    check('undo: an edit is undone', await P.evaluate(() => tasks().some(t => t.t === 'Keep me') && !tasks().some(t => t.t === 'Renamed')));
    // kinds: delete kind with entries, rename, add
    const s2 = await snap();
    await P.click('[data-act=td-kinds]'); await P.waitForTimeout(200);
    await P.click('#dlg [data-r="del:idea"]'); await P.waitForTimeout(200); await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(250);
    await P.click('#dlg [data-r=no]'); await P.waitForTimeout(150);
    check('undo: kind deleted, its entry moved to To do', await P.evaluate(() => !kindById('idea') && !tasks().find(t => t.t === 'An idea').k));
    await P.click('.td-head h2'); await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(200);
    check('undo: deleting a kind is undone with its entries', await P.evaluate(() => kindById('idea') && kindById('idea').n === 'Idea' && tasks().find(t => t.t === 'An idea').k === 'idea'));
    await P.evaluate(() => { planAct('Rename', () => renameKind('think', 'Decide')); planAct('Add kind', () => addKind('Books')); render(); });
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    check('undo: added kind removed', await P.evaluate(() => !kindList().some(k => k.n === 'Books')));
    await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(150);
    check('undo: built-in rename goes back to its default name', await P.evaluate(() => kindById('think').n === 'Consider' && kindById('think').sec === 'Thinking about'));
    check('undo: entries back to start after the kind changes', (await snap()).split('}{')[0] === s2.split('}{')[0]);
    // a change made since (e.g. by sync) is kept
    await P.locator('.td-row', { hasText: 'An idea' }).locator('.td-more').click(); await P.click('.popmenu-item[data-r=td-kind]'); await P.waitForTimeout(150); await P.click('.popmenu-item[data-r="kind:some"]'); await P.waitForTimeout(150);
    await P.evaluate(() => { const id = tasks().find(t => t.t === 'An idea').id; S.meta.tasks[id].t = 'An idea (edited elsewhere)'; S.meta.tasks[id].u = Date.now(); render(); });
    await P.click('.td-head h2'); await P.keyboard.press('ControlOrMeta+z'); await P.waitForTimeout(200);
    check('undo: an entry changed since is kept, and the toast says so', await P.evaluate(() => tasks().find(t => t.t === 'An idea (edited elsewhere)').k === 'some') && /changed since, kept/.test(await P.textContent('#toast')));
    // drag on the board can be undone
    await P.click('[data-act=td-view][data-v=board]'); await P.waitForTimeout(200);
    { const a = await P.locator('.bd-card', { hasText: 'Keep me' }).locator('.bd-t').boundingBox(), b = await P.locator('.bd-col[data-k=think]').boundingBox();
      await P.mouse.move(a.x + 30, a.y + a.height / 2); await P.mouse.down(); await P.mouse.move(a.x + 50, a.y + a.height / 2, { steps: 3 }); await P.mouse.move(b.x + b.width / 2, b.y + b.height - 20, { steps: 8 }); await P.mouse.up(); await P.waitForTimeout(250); }
    check('undo: drag shows Undo too', await P.locator('#toast.on .toast-undo').isVisible() && await P.evaluate(() => tasks().find(t => t.t === 'Keep me').k === 'think'));
    await undoBtn();
    check('undo: dragged card back in To do with its due date', await P.evaluate(() => { const t = tasks().find(x => x.t === 'Keep me'); return !t.k && t.due === dayOff(0); }));
    // undo syncs as a new edit
    const m = await P.evaluate(() => { const id = tasks().find(x => x.t === 'Keep me').id, mine = S.meta.tasks[id];
      const other = normMeta({ tasks: { [id]: Object.assign({}, mine, { k: 'think', due: '', u: mine.u - 1000 }) } });
      return mergeMeta(normMeta(S.meta), other).tasks[id].k || 'todo'; });
    check('undo: the restored version wins a merge with the older copy', m === 'todo');
    check('undo: notes untouched', (await notes(P)) === notesBefore);
    check('undo: Undo toast stays ~6s, plain toasts ~2.6s', await P.evaluate(() => /6000/.test(toast.toString()) && /2600/.test(toast.toString())));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/plans-undo.png' });
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
