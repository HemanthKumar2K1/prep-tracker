async page => { try { return await (async () => {
  const BASE = 'http://localhost:8765/';
  const res = globalThis.__r = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const SP = '/tmp/prep-tracker-shots/';
  const mk = (id, q) => ({ id, q, a: 'Answer for ' + id, n: 'note ' + id, tags: [] });
  const secs = { s0: { id: 's0', name: 'Spring Boot', u: 1, topics: [{ id: 't0', name: 'Core', items: ['q1', 'q2', 'q3', 'q4', 'q5'].map(i => mk(i, 'Question ' + i)) }, { id: 't1', name: 'Web', items: [mk('q6', 'Question q6')] }] },
                 s1: { id: 's1', name: 'Java core', u: 1, topics: [{ id: 't2', name: 'Collections', items: [mk('q7', 'Question q7')] }] } };
  const seed = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(BASE + '#sec-s0'); await page.waitForTimeout(150);
    await page.evaluate(d => {
      localStorage.clear();
      localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['s0', 's1'], known: ['s0', 's1'], done: { q5: 1 }, rev: { q2: 1 } }, secs: d, dirty: {} }));
      localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode', openT: { t0: 1 } }));
    }, secs);
    await page.goto(BASE + '#sec-s0'); await page.reload(); await page.waitForTimeout(450);
  };
  const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')));
  const core = async () => (await st()).secs.s0.topics[0].items.map(i => i.id).join();
  const info = () => page.locator('#bulkbar .bulk-info b').innerText();
  const startSelect = async () => {
    await page.locator('.topic[data-tid="t0"] [data-act="tmenu"]').click(); await page.waitForTimeout(450);
    await page.locator('.popmenu [data-r="select"], #dlg [data-r="select"]').first().click(); await page.waitForTimeout(250);
  };
  const pick = async (...ids) => { for (const id of ids) { await page.locator(`#it-${id} .bulk-ck`).click(); await page.waitForTimeout(60); } };

  for (const [w, h, label] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
    await seed(w, h);
    const P = s => `[${label}] ` + s;
    await page.locator('.topic[data-tid="t0"] [data-act="tmenu"]').click(); await page.waitForTimeout(450);
    const menuTxt = await page.locator('.popmenu .popmenu-item, #dlg .sheet button').allInnerTexts();
    check(P('topic ⋯ has "Select questions…"'), menuTxt.some(t => t.startsWith('Select questions')), menuTxt.join('|'));
    await page.locator('.popmenu [data-r="select"], #dlg [data-r="select"]').first().click(); await page.waitForTimeout(250);
    check(P('select mode: a checkbox per question in this topic only'), (await page.locator('[data-tid="t0"] .bulk-ck').count()) === 5 && (await page.locator('.bulk-ck').count()) === 5);
    check(P('bar shows 0 selected, actions disabled'), (await info()) === '0' && await page.locator('#bulkbar [data-act="bdel"]').isDisabled() && await page.locator('#bulkbar [data-act="bdone"]').isDisabled());
    check(P('first checkbox focused'), await page.evaluate(() => document.activeElement.classList.contains('bulk-ck')));
    check(P('no done-toggle or star in select mode (no accidental changes)'), (await page.locator('[data-tid="t0"] [data-act="sv-done"], [data-tid="t0"] [data-act="done"], [data-tid="t0"] [data-act="flag"]').count()) === 0);
    await page.locator('#it-q1 .qb').click(); await page.waitForTimeout(80);
    check(P('tapping the question text selects it'), (await page.locator('#it-q1 .bulk-ck').getAttribute('aria-checked')) === 'true' && (await info()) === '1');
    await page.locator('#it-q1 .qb').click(); await page.waitForTimeout(80);
    check(P('tapping again unselects'), (await info()) === '0');
    check(P('nothing opened/edited while selecting'), await page.evaluate(() => editing === null) && (await page.locator('#e_a').count()) === 0);
    await page.locator('#bulkbar [data-act="ball"]').click(); await page.waitForTimeout(80);
    check(P('Select all → 5, button turns into Clear all'), (await info()) === '5' && (await page.locator('#bulkbar [data-act="ball"]').innerText()) === 'Clear all');
    await page.locator('#bulkbar [data-act="ball"]').click(); await page.waitForTimeout(80);
    check(P('Clear all → 0'), (await info()) === '0');
    // bar layout
    const bb = await page.locator('#bulkbar').boundingBox();
    check(P('bar fully on screen'), bb.x >= 0 && bb.x + bb.width <= w + 0.5 && bb.y + bb.height <= h, JSON.stringify(bb));
    if (label === 'phone') {
      const nav = await page.locator('.views').boundingBox();
      check(P('bar sits above bottom nav'), bb.y + bb.height <= nav.y + 1, `${bb.y + bb.height} vs ${nav.y}`);
      const btnH = await page.locator('#bulkbar .bulk-btn').evaluateAll(b => Math.min(...b.map(x => x.getBoundingClientRect().height)));
      check(P('bar buttons ≥40px tall'), btnH >= 40, String(btnH));
      check(P('no sideways page scroll'), await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    // mark done / not done
    await pick('q1', 'q2');
    await page.locator('#bulkbar [data-act="bdone"]').click(); await page.waitForTimeout(200);
    let d = await st();
    check(P('Mark done → q1,q2 done, others untouched'), !!d.meta.done.q1 && !!d.meta.done.q2 && !d.meta.done.q3 && !!d.meta.done.q5);
    check(P('star on q2 kept'), !!d.meta.rev.q2);
    check(P('toast + selection cleared, still selecting'), (await page.locator('#toast').innerText()) === '2 questions marked done' && (await info()) === '0' && (await page.locator('#bulkbar').count()) === 1);
    { const tt = (await page.locator('.top').textContent()).replace(/\s+/g, ' '); check(P('progress updated (header counts; phone: section line)'), tt.includes('3 of 7') && (label !== 'phone' || (await page.locator('.sechead .cnt').innerText()).includes('of')), tt.slice(0, 80)); }
    await pick('q2', 'q5');
    await page.locator('#bulkbar [data-act="bundone"]').click(); await page.waitForTimeout(200);
    d = await st();
    check(P('Not done → q2,q5 cleared, q1 still done'), !d.meta.done.q2 && !d.meta.done.q5 && !!d.meta.done.q1);
    // export
    await pick('q3', 'q1');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.locator('#bulkbar [data-act="bexp"]').click()]);
    let mdTxt = '';
    if (dl) { const rs = await dl.createReadStream(); const chunks = []; for await (const c of rs) chunks.push(c); mdTxt = Buffer.concat(chunks).toString('utf8'); }
    check(P('Export downloads a .md file'), !!dl && dl.suggestedFilename().endsWith('.md'), dl ? dl.suggestedFilename() : 'no download');
    check(P('export has only the selected questions, list order, with answers'), mdTxt.includes('Question q1') && mdTxt.includes('Question q3') && !mdTxt.includes('Question q2') && mdTxt.indexOf('Question q1') < mdTxt.indexOf('Question q3') && mdTxt.includes('Answer for q3'));
    check(P('export keeps selection (can act again)'), (await info()) === '2');
    // move
    await page.locator('#bulkbar [data-act="bmove"]').click(); await page.waitForTimeout(400);
    check(P('Move opens topic picker titled with count'), (await page.locator('#dlg h3').innerText()) === 'Move 2 questions');
    await page.selectOption('#f_pick', 's1|t2'); await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(300);
    d = await st();
    check(P('moved q1,q3 to Java core › Collections in order'), d.secs.s1.topics[0].items.map(i => i.id).join() === 'q7,q1,q3' && (await core()) === 'q2,q4,q5');
    check(P('done state travels (q1 still done)'), !!d.meta.done.q1);
    check(P('select mode ends after move'), (await page.locator('#bulkbar').count()) === 0 && (await page.locator('.bulk-ck').count()) === 0);
    // delete: cancel, then confirm
    await startSelect(); await pick('q2', 'q4');
    await page.locator('#bulkbar [data-act="bdel"]').click(); await page.waitForTimeout(300);
    check(P('Delete asks to confirm with count'), (await page.locator('#dlg h3').innerText()) === 'Delete 2 questions?' && (await page.locator('#dlg [data-r="ok"]').innerText()) === 'Delete 2');
    await page.locator('#dlg [data-r="no"]').click(); await page.waitForTimeout(200);
    check(P('cancel delete → nothing removed, still selected'), (await core()) === 'q2,q4,q5' && (await info()) === '2');
    await page.locator('#bulkbar [data-act="bdel"]').click(); await page.waitForTimeout(300);
    await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(300);
    d = await st();
    check(P('confirm delete → only q5 left, star/tick of deleted cleaned'), (await core()) === 'q5' && !d.meta.rev.q2);
    check(P('other topics/sections untouched'), d.secs.s0.topics[1].items.map(i => i.id).join() === 'q6' && d.secs.s1.topics[0].items.length === 3);
    check(P('toast "2 questions deleted", mode ended'), (await page.locator('#toast').innerText()) === '2 questions deleted' && (await page.locator('#bulkbar').count()) === 0);
    const ids = Object.values(d.secs).flatMap(s => s.topics.flatMap(t => t.items.map(i => i.id)));
    check(P('no duplicate ids'), ids.length === new Set(ids).size);
    // Esc / ✕ / leaving
    await startSelect(); await pick('q5');
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    check(P('Esc leaves select mode, nothing changed'), (await page.locator('#bulkbar').count()) === 0 && (await core()) === 'q5');
    await startSelect();
    await page.locator('#bulkbar [data-act="bend"]').click(); await page.waitForTimeout(150);
    check(P('✕ leaves select mode'), (await page.locator('#bulkbar').count()) === 0);
    await startSelect();
    await page.evaluate(() => go('revise')); await page.waitForTimeout(250);
    check(P('switching view drops the selection bar'), (await page.locator('#bulkbar').count()) === 0);
    await page.evaluate(() => go('sec-s0')); await page.waitForTimeout(250);
    await page.screenshot({ path: SP + 'bulk-' + label + '-after.png' });
  }
  // screenshot of select mode for review
  await seed(1440, 900); await startSelect(); await pick('q1', 'q3');
  await page.screenshot({ path: SP + 'bulk-desktop.png' });
  await seed(390, 844); await startSelect(); await pick('q1', 'q3');
  await page.screenshot({ path: SP + 'bulk-phone.png' });
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `${res.length - f.length}/${res.length}\n` + res.join('\n');
})(); } catch (e) { return 'ERROR ' + e.message.split('\n')[0] + '\n' + (globalThis.__r || []).join('\n'); } }
