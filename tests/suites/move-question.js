async page => { try { return await (async () => {
  const BASE = 'http://localhost:8765/';
  const res = globalThis.__r = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/api\.github/.test(m.text())) errors.push(m.text()); });
  const remote = { sha: null, text: null, n: 0 };
  await page.route('https://api.github.com/**', async route => {
    const req = route.request();
    if (req.method() === 'GET') return remote.text ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sha: remote.sha, encoding: 'base64', content: Buffer.from(remote.text).toString('base64') }) }) : route.fulfill({ status: 404, body: '{}' });
    const body = JSON.parse(req.postData());
    if ((body.sha || null) !== remote.sha) return route.fulfill({ status: 409, body: '{}' });
    remote.text = Buffer.from(body.content, 'base64').toString('utf8'); remote.sha = 'sha' + (++remote.n);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: remote.sha }, commit: { html_url: 'x' } }) });
  });
  const mk = (id, q) => ({ id, q, a: 'Answer ' + id, n: 'note ' + id, tags: ['cv'] });
  const data = (secs) => ({ meta: { u: 1, order: Object.keys(secs), known: Object.keys(secs), done: { q2: 1 }, rev: { q2: 1 } }, secs, dirty: {} });
  const twoSecs = { s0: { id: 's0', name: 'Spring Boot', u: 1, topics: [{ id: 't0', name: 'Core', items: ['q1', 'q2', 'q3'].map(i => mk(i, 'Question ' + i)) }, { id: 't1', name: 'Web', items: [mk('q4', 'Question q4')] }] },
                    s1: { id: 's1', name: 'Java core', u: 1, topics: [{ id: 't2', name: 'Collections', items: [mk('q5', 'Question q5')] }] } };
  const seed = async (w, h, secs, gh) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(BASE + '#sec-s0'); await page.waitForTimeout(150);
    await page.evaluate(([d, gh]) => {
      localStorage.clear(); localStorage.setItem('prep-tracker-v1', JSON.stringify(d));
      localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode', openT: { t0: 1, t1: 1 } }));
      if (gh) localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'o', repo: 'r', branch: 'main', path: 'data.json', token: 'test' }));
    }, [data(secs), gh]);
    await page.goto(BASE + '#sec-s0'); await page.reload(); await page.waitForTimeout(500);
  };
  const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')));
  const where = (d, id) => Object.values(d.secs).flatMap(s => s.topics.filter(t => t.items.some(i => i.id === id)).map(t => s.id + '/' + t.id));
  const openQMenu = async qid => { await page.evaluate(q => { const f = findItem(q); if (f && !ui.openT[f.t.id]) { ui.openT[f.t.id] = 1; saveUi(); render(); } }, qid); await page.waitForTimeout(100); if (!(await page.evaluate(q => !ui.svNone && document.querySelector('.sv-detail h1') && ui.focusItem === q, qid))) { await page.locator(`#it-${qid} .sv-q`).click(); await page.waitForTimeout(150); } await page.locator('.sv-detail .fm-icon-btn[data-act="qmenu"]').click(); await page.waitForTimeout(250); };

  // ===== question → another topic (desktop, three-panel) =====
  await seed(1440, 900, twoSecs, false);
  await openQMenu('q2');
  check('question menu has "Move to another topic…"', (await page.locator('.popmenu [data-r="moveto"]').innerText()) === 'Move to another topic…');
  await page.locator('.popmenu [data-r="moveto"]').click(); await page.waitForTimeout(250);
  check('move dialog opens with a topic picker', await page.evaluate(() => dlg.open) && (await page.locator('#dlg label[for="f_pick"]').innerText()) === 'Move to topic');
  const groups = await page.locator('#f_pick optgroup').evaluateAll(g => g.map(x => x.label + ':' + [...x.children].map(o => o.value).join(',')));
  check('topics grouped by section, current topic left out', JSON.stringify(groups) === JSON.stringify(['Spring Boot:s0|t1', 'Java core:s1|t2']), JSON.stringify(groups));
  check('picker focused for keyboard', await page.evaluate(() => document.activeElement.id === 'f_pick'));
  await page.locator('#dlg [data-r="no"]').click(); await page.waitForTimeout(150);
  check('Cancel → nothing moves', where(await st(), 'q2').join() === 's0/t0');
  await openQMenu('q2'); await page.locator('.popmenu [data-r="moveto"]').click(); await page.waitForTimeout(200);
  await page.selectOption('#f_pick', 's1|t2'); await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(300);
  let d = await st();
  check('q2 now only in Java core › Collections (appended)', where(d, 'q2').join() === 's1/t2' && d.secs.s1.topics[0].items.map(i => i.id).join() === 'q5,q2');
  check('source topic keeps the rest in order', d.secs.s0.topics[0].items.map(i => i.id).join() === 'q1,q3');
  const q2 = d.secs.s1.topics[0].items[1];
  check('answer, notes, tags travel with it', q2.a === 'Answer q2' && q2.n === 'note q2' && q2.tags.join() === 'cv');
  check('tick + star kept (same id)', !!d.meta.done.q2 && !!d.meta.rev.q2);
  check('both sections marked for sync', !!d.dirty['sec.s0'] && !!d.dirty['sec.s1']);
  check('toast names destination', (await page.locator('#toast').innerText()) === 'Moved to Java core › Collections');
  check('row gone from this section view', (await page.locator('#it-q2').count()) === 0);
  await page.locator('.sv-sec[data-id="s1"]').click(); await page.waitForTimeout(300);
  await page.evaluate(() => { ui.openT.t2 = 1; saveUi(); render(); }); await page.waitForTimeout(150);
  check('question shows under Java core › Collections, still done', (await page.locator('#it-q2').count()) === 1 && await page.evaluate(() => isDone('q2')));
  // move within the same section to another topic
  await page.goto(BASE + '#sec-s0'); await page.waitForTimeout(300);
  await openQMenu('q1'); await page.locator('.popmenu [data-r="moveto"]').click(); await page.waitForTimeout(200);
  await page.selectOption('#f_pick', 's0|t1'); await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(300);
  d = await st();
  check('same-section move: q1 → Web', d.secs.s0.topics[1].items.map(i => i.id).join() === 'q4,q1' && d.secs.s0.topics[0].items.map(i => i.id).join() === 'q3');
  const ids = Object.values(d.secs).flatMap(s => s.topics.flatMap(t => t.items.map(i => i.id)));
  check('no duplicates, no lost questions', ids.length === 5 && new Set(ids).size === 5, ids.join());
  // moving while editing
  await openQMenu('q3'); 
  await page.locator('.popmenu [data-r="edit"]').click(); await page.waitForTimeout(150);
  await page.locator('.sv-detail [data-act="qmenu"]').click(); await page.waitForTimeout(200);
  await page.locator('.popmenu [data-r="moveto"]').click(); await page.waitForTimeout(200);
  await page.selectOption('#f_pick', 's0|t1'); await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(300);
  check('moving the question being edited ends edit mode cleanly', await page.evaluate(() => editing === null) && (await page.locator('#e_q').count()) === 0);

  // ===== topic → another section =====
  await seed(1440, 900, twoSecs, false);
  await page.locator('.sv-topic[data-tid="t0"] .sv-tmenu').click(); await page.waitForTimeout(250);
  const tItems = await page.locator('.popmenu .popmenu-item, #dlg .sheet button').allInnerTexts();
  check('topic menu has "Move to another section…"', tItems.some(t => t.startsWith('Move to another section')), tItems.join('|'));
  await page.locator('.popmenu [data-r="moveto"], #dlg [data-r="moveto"]').first().click(); await page.waitForTimeout(250);
  const sopts = await page.locator('#f_pick option').evaluateAll(o => o.map(x => x.value));
  check('section picker lists other sections only', sopts.join() === 's1', sopts.join());
  check('dialog says how many questions move', (await page.locator('#dlg p').innerText()).includes('3 questions'));
  await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(300);
  d = await st();
  check('topic Core moved to end of Java core with its 3 questions', d.secs.s1.topics.map(t => t.id).join() === 't2,t0' && d.secs.s1.topics[1].items.map(i => i.id).join() === 'q1,q2,q3');
  check('Spring Boot keeps only Web', d.secs.s0.topics.map(t => t.id).join() === 't1');
  check('ticks/stars kept after topic move', !!d.meta.done.q2 && !!d.meta.rev.q2);
  check('toast "Moved to Java core"', (await page.locator('#toast').innerText()) === 'Moved to Java core');
  // topic id clash gets a fresh id
  await seed(1440, 900, { s0: { id: 's0', name: 'A', u: 1, topics: [{ id: 'tx', name: 'Dup', items: [mk('a1', 'A1')] }, { id: 'ty', name: 'Other', items: [] }] }, s1: { id: 's1', name: 'B', u: 1, topics: [{ id: 'tx', name: 'Clash', items: [mk('b1', 'B1')] }] } }, false);
  await page.evaluate(() => { moveTopic('s0', 'tx'); }); await page.waitForTimeout(200);
  await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(300);
  d = await st();
  check('clashing topic id → new unique id', d.secs.s1.topics.length === 2 && d.secs.s1.topics[1].id !== 'tx' && d.secs.s1.topics[1].items[0].id === 'a1');
  // single section → no "move to section"
  await seed(1440, 900, { s0: twoSecs.s0 }, false);
  await page.locator('.sv-topic[data-tid="t0"] .sv-tmenu').click(); await page.waitForTimeout(250);
  check('only one section → topic menu hides Move to section', (await page.locator('.popmenu [data-r="moveto"]').count()) === 0);
  await page.keyboard.press('Escape');

  // ===== sync: the move reaches GitHub once, nothing duplicated =====
  remote.text = JSON.stringify({ format: 'prep-tracker-github', v: 1, defaults: { secs: [], mig: {} }, meta: data(twoSecs).meta, secs: twoSecs }); remote.sha = 'sha0';
  await seed(1440, 900, twoSecs, true);
  await page.evaluate(async () => { await pull(); });
  await openQMenu('q2'); await page.locator('.popmenu [data-r="moveto"]').click(); await page.waitForTimeout(200);
  await page.selectOption('#f_pick', 's1|t2'); await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(300);
  await page.evaluate(async () => { await flush(); await new Promise(r => setTimeout(r, 400)); });
  const r = JSON.parse(remote.text);
  check('GitHub copy: q2 in exactly one place (Java core)', where(r, 'q2').join() === 's1/t2', where(r, 'q2').join());
  check('GitHub copy: done/star for q2 kept', !!r.meta.done.q2 && !!r.meta.rev.q2);
  check('sync state = synced', (await page.evaluate(() => R.state)) === 'synced');

  // ===== phone =====
  await seed(390, 844, twoSecs, false);
  await page.locator('[data-act="focus"]:visible').first().click(); await page.waitForTimeout(400);
  await page.locator('.fm-icon-btn[data-act="qmenu"]:visible').first().click(); await page.waitForTimeout(450);
  const sheet = await page.locator('#dlg .sheet button').allInnerTexts();
  check('phone Focus sheet is read-only (no Move / Delete — those live in Study)', sheet.length > 0 && !sheet.some(t => /^(Move|Delete)/.test(t)), sheet.join('|'));
  await page.evaluate(() => { if (dlg.open) dlg.close(); });
  check('no h-overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `${res.length - f.length}/${res.length}\n` + res.join('\n');
})(); } catch (e) { return 'ERROR ' + e.message.split('\n')[0] + '\n' + (globalThis.__r||[]).join('\n'); } }
