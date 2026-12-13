async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const remote = { sha: 'sha0', text: null, puts: 0, failPut: 0 };
  const ctx = await page.context().browser().newContext(); const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/favicon|401/.test(m.text() + (m.location().url || ''))) errors.push(m.text()); });
  await p.route('https://api.github.com/**', async route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sha: remote.sha, encoding: 'base64', content: Buffer.from(remote.text).toString('base64') }) });
    remote.puts++;
    if (remote.failPut) return route.fulfill({ status: remote.failPut, contentType: 'application/json', body: '{"message":"Bad credentials"}' });
    const body = JSON.parse(req.postData()); remote.text = Buffer.from(body.content, 'base64').toString('utf8'); remote.sha = 'sha' + remote.puts;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: remote.sha }, commit: { html_url: 'https://example.invalid/c' } }) });
  });
  const mk = (id, q) => ({ id, q, a: 'ans ' + id, tags: [] });
  const data = { meta: { u: 1, order: ['sb', 'jc'], known: ['sb', 'jc'], done: { q1: 1 }, rev: {} }, secs: {
    sb: { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Core', items: [mk('q1', 'IoC'), mk('q2', 'Autowired'), mk('q3', 'Scopes')] }] },
    jc: { id: 'jc', name: 'Java Core', u: 1, topics: [{ id: 't9', name: 'Collections', items: [mk('q9', 'HashMap')] }] } } };
  remote.text = JSON.stringify(Object.assign({ format: 'prep-tracker-github', v: 1, defaults: { secs: [], mig: {} } }, data));
  await p.setViewportSize({ width: 1440, height: 900 });

  // ---- sync indicator: not connected ----
  await p.goto(BASE);
  await p.evaluate(d => { localStorage.clear(); localStorage.setItem('prep-tracker-v1', JSON.stringify(Object.assign({ dirty: {} }, d))); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode' })); }, data);
  await p.goto(BASE + '#sec-sb'); await p.reload(); await p.waitForTimeout(400);
  check('not connected: tooltip says click to connect', (await p.locator('#sync').getAttribute('title')).includes('Click to connect'));
  await p.locator('#sync').click(); await p.waitForTimeout(300);
  check('not connected: click opens Storage to connect', (await p.evaluate(() => location.hash)) === '#data');

  // ---- connected + synced ----
  await p.evaluate(() => localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'test', repo: 'data', branch: 'main', path: 'data.json', token: 'test-token' })));
  await p.goto(BASE + '#sec-sb'); await p.reload(); await p.waitForTimeout(800);
  check('synced state after load', (await p.evaluate(() => R.state)) === 'synced');
  await p.evaluate(() => touchMeta(m => { m.done.q2 = 1; })); await p.evaluate(async () => { await flush(); }); await p.waitForTimeout(300);
  check('synced tooltip includes last save time', /Saved to GitHub · last save \d/.test(await p.locator('#sync').getAttribute('title')), await p.locator('#sync').getAttribute('title'));
  await p.locator('#sync').click(); await p.waitForTimeout(300);
  check('synced: click opens Storage', (await p.evaluate(() => location.hash)) === '#data');
  check('synced: click shows status message', (await p.locator('.toast, #toast').first().innerText().catch(() => '')).includes('Saved to GitHub'));
  check('Storage opens from the sync icon (no Storage tab)', await p.locator('.views [data-v="data"]').count() === 0 && await (async () => { await p.locator('#sync').click(); await p.waitForTimeout(200); const h = await p.evaluate(() => location.hash); await p.locator('.views [data-v="study"]').click(); await p.waitForTimeout(200); return h === '#data'; })());

  // ---- error → click retries ----
  remote.failPut = 401;
  await p.evaluate(() => touchMeta(m => { m.done.q3 = 1; })); await p.evaluate(async () => { await flush(); }); await p.waitForTimeout(300);
  check('error state after failed save', (await p.evaluate(() => R.state)) === 'error' && (await p.locator('#sync').getAttribute('title')).includes('Click to retry'));
  remote.failPut = 0; const before = remote.puts;
  await p.locator('#sync').click(); await p.waitForTimeout(800);
  check('error: click retries and saves', remote.puts > before && (await p.evaluate(() => R.state)) === 'synced' && !!JSON.parse(remote.text).meta.done.q3);
  check('error: click did not navigate', (await p.evaluate(() => location.hash)) === '#sec-sb');

  // ---- unselect ----
  await p.evaluate(() => { ui.focusItem = 'q2'; ui.svNone = false; ui.svSel = null; saveUi(); render(); });
  check('a question is open', (await p.locator('.sv-detail h1').innerText()) === 'Autowired');
  await p.locator('#it-q2 .sv-q').click();
  check('click open question again → closes it', await p.locator('.sv-detail h1').count() === 0 && await p.locator('.sv-row[aria-current="true"]').count() === 0);
  check('no empty panel: right column hidden', !(await p.locator('.sv-detail').isVisible()) && await p.locator('.sv.sv-noside').count() === 1);
  { const mid = await p.locator('.sv-mid').boundingBox(), list = await p.locator('#content').boundingBox();
    check('list gets the width (middle ≥ 1100px), content capped and centred', mid.width >= 1100 && list.width <= 1041 && Math.abs((list.x - mid.x) - (mid.x + mid.width - list.x - list.width)) < 30, JSON.stringify({ mid: Math.round(mid.width), list: Math.round(list.width) })); }
  await p.reload(); await p.waitForTimeout(500);
  check('closed state survives reload (no auto-pick)', !(await p.locator('.sv-detail').isVisible()));
  await p.locator('#it-q3 .sv-q').click();
  check('click another question opens it and brings the panel back', (await p.locator('.sv-detail h1').innerText()) === 'Scopes' && await p.locator('.sv-detail').isVisible() && await p.locator('.sv.sv-noside').count() === 0);
  await p.locator('body').click({ position: { x: 900, y: 5 } }); await p.keyboard.press('Escape');
  check('Esc closes the open question', !(await p.locator('.sv-detail').isVisible()));
  await p.locator('.sv-general').click();
  check('General Notes opens', (await p.locator('.sv-detail h1').innerText()) === 'General Notes' && await p.locator('.sv-general').getAttribute('aria-current') === 'true');
  await p.locator('.sv-general').click();
  check('click General Notes again → closes it', !(await p.locator('.sv-detail').isVisible()) && await p.locator('.sv-general').getAttribute('aria-current') === 'false');
  await p.locator('.sv-general').click(); await p.locator('body').click({ position: { x: 900, y: 5 } }); await p.keyboard.press('Escape');
  check('Esc closes General Notes too', !(await p.locator('.sv-detail').isVisible()));
  await p.locator('#it-q1 .sv-q').click();
  await p.locator('.sv-detail [data-act="focus-next"]').click();
  check('Next still works after reopening', (await p.locator('.sv-detail h1').innerText()) === 'Autowired');
  await p.locator('#it-q2 .sv-q').click();
  await p.locator('.sv-sec[data-id="jc"]').click(); await p.waitForTimeout(200);
  check('switching section opens its first question again', (await p.locator('.sv-detail h1').innerText()) === 'HashMap');
  await p.locator('.sv-sec[data-id="sb"]').click(); await p.waitForTimeout(200);
  await p.locator('#it-q3 .sv-q').click(); await p.locator('#it-q3 .sv-q').click();
  await p.locator('.sv-acts [data-act="focus"]').click(); await p.waitForTimeout(200);
  check('Focus still opens a question when none is selected', await p.locator('.fm .fm-title-row h1').count() === 1);
  await p.locator('.top-exit').click(); await p.waitForTimeout(200);
  check('Esc inside the search box does not close the question', await (async () => { await p.locator('#it-q1 .sv-q').click(); await p.locator('#q').click(); await p.keyboard.press('Escape'); return (await p.locator('.sv-detail h1').count()) === 1; })());
  // ---- ⋯ popup menus ----
  await p.locator('.sv-topic[data-tid="t1"] .sv-tmenu').click();
  const pm = p.locator('.popmenu'); await p.waitForTimeout(250);
  check('desktop: topic ⋯ opens a popup menu, not a dialog', await pm.isVisible() && !(await p.evaluate(() => document.getElementById('dlg').open)));
  const bb = await p.locator('.sv-topic[data-tid="t1"] .sv-tmenu').boundingBox(), mb = await pm.boundingBox();
  check('popup sits right under its ⋯ button, right-aligned', Math.abs(mb.y - (bb.y + bb.height + 6)) < 2 && Math.abs((mb.x + mb.width) - (bb.x + bb.width)) < 2, JSON.stringify({ bb, mb }));
  check('popup lists topic actions, Delete last and separated', (await p.locator('.popmenu-item').allInnerTexts()).join('|').replace('|Select questions…', '').replace('|Move to another section…', '').replace('|Add subtopic', '') === 'Rename topic|Add questions|Delete topic' && (await p.locator('.popmenu-item').allInnerTexts()).includes('Select questions…') && (await p.locator('.popmenu-item').last().innerText()) === 'Delete topic' && await p.locator('.popmenu-sep').count() === 1);
  check('first item focused, ⋯ marked expanded', await p.evaluate(() => document.activeElement.classList.contains('popmenu-item')) && await p.locator('.sv-topic[data-tid="t1"] .sv-tmenu').getAttribute('aria-expanded') === 'true');
  await p.keyboard.press('Escape');
  check('Esc closes and returns focus to ⋯', !(await pm.count()) && await p.evaluate(() => document.activeElement.classList.contains('sv-tmenu')));
  const human = () => p.waitForTimeout(350);
  await human(); await p.locator('.sv-topic[data-tid="t1"] .sv-tmenu').click(); await human();
  await p.locator('.sv-topic[data-tid="t1"] .sv-tmenu').click(); await human();
  check('clicking ⋯ again closes it (no reopen)', await pm.count() === 0);
  await p.locator('.sv-topic[data-tid="t1"] .sv-tmenu').click(); await human();
  check('⋯ reopens normally afterwards', await pm.count() === 1);
  await p.mouse.click(1000, 120); await human();
  check('click outside closes', await pm.count() === 0);
  await p.locator('.sv-topic[data-tid="t1"] .sv-tmenu').click(); await human();
  if (0) results.push('DIAG before keys: menus=' + await pm.count() + ' active=' + await p.evaluate(() => (document.activeElement.dataset.r || document.activeElement.className)) + ' dlg=' + await p.evaluate(() => document.getElementById('dlg').open) + ' hash=' + await p.evaluate(() => location.hash + ' sel=' + ui.focusItem + ' none=' + ui.svNone));
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowUp');
  if (0) results.push('DIAG after arrows: active=' + await p.evaluate(() => (document.activeElement.dataset.r || document.activeElement.className)));
  await p.keyboard.press('Enter');
  await p.waitForTimeout(200);
  if (0) results.push('DIAG after enter: dlg=' + await p.evaluate(() => document.getElementById('dlg').open) + ' h3=' + await p.locator('#dlg h3').innerText().catch(() => '-') + ' menus=' + await pm.count());
  check('keyboard: Enter on "Rename topic" starts inline rename', !(await p.evaluate(() => document.getElementById('dlg').open)) && (await p.locator('.inl.inl-topic').count()) === 1 && await p.evaluate(() => document.activeElement.classList.contains('inl')));
  await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type('Core Concepts'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  check('rename via popup saved', (await p.locator('.sv-topic[data-tid="t1"] h3').innerText()) === 'Core Concepts');
  await p.locator('.sv-acts [data-act="smenu"]').click();
  check('section ⋯ opens popup with section actions', await pm.isVisible() && (await p.locator('.popmenu-item').allInnerTexts()).includes('Rename section') && (await p.locator('.popmenu-item.danger').allInnerTexts()).includes('Delete section'));
  await p.locator('.popmenu-item[data-r="down"]').click(); await p.waitForTimeout(200);
  check('popup action runs (Move down reorders sections)', (await p.evaluate(() => S.meta.order.join(','))) === 'jc,sb');
  await p.waitForTimeout(350); await p.locator('.sv-acts [data-act="smenu"]').click(); await p.waitForTimeout(100);
  await p.evaluate(() => { const m = document.querySelector('.sv-mid'); m.style.paddingBottom = '2000px'; m.scrollTop = 200; }); await p.waitForTimeout(150);
  check('scrolling closes the popup', await pm.count() === 0);
  await p.setViewportSize({ width: 1000, height: 800 }); await p.waitForTimeout(300);
  await p.locator('.topic[data-tid="t1"] [data-act="tmenu"]').click();
  check('classic view (1000px) also uses the popup', await pm.isVisible());
  await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 375, height: 812 }); await p.waitForTimeout(300);
  await p.locator('.topic[data-tid="t1"] [data-act="tmenu"]').click(); await p.waitForTimeout(200);
  check('phone keeps the bottom sheet', await p.evaluate(() => document.getElementById('dlg').open) && await pm.count() === 0);
  await p.keyboard.press('Escape');
  // ---- small progress stays readable ----
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(300);
  await p.evaluate(() => { const nid = 'big'; const items = Array.from({ length: 50 }, (_, k) => ({ id: 'b' + k, q: 'B ' + k, a: '', tags: [] })); S.secs[nid] = { id: nid, name: 'Big', u: Date.now(), topics: [{ id: 'tb', name: 'TB', items }] }; touchMeta(m => { m.order.push(nid); m.done.b0 = 1; }); render(); });
  const arc = await p.evaluate(() => { const f = document.querySelector('.sv-sec[data-id=big] .pring-fill'); return Math.round((1 - parseFloat(f.getAttribute('stroke-dashoffset')) / parseFloat(f.getAttribute('stroke-dasharray'))) * 100); });
  check('2% section shows a visible arc (≥8%) while the text says 2%', arc >= 8 && (await p.locator('.sv-sec[data-id=big] .sv-sec-meta').innerText()).includes('2%'), 'arc=' + arc);
  check('started % in accent colour, 0% muted', await p.evaluate(() => { const a = getComputedStyle(document.querySelector('.sv-sec[data-id=big] .sv-sec-meta b')).color, acc = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); const z = document.querySelector('.sv-sec[data-id=jc] .sv-sec-meta b'); return !!acc && a !== getComputedStyle(z).color; }));
  check('0% section draws no arc', await p.evaluate(() => { const f = document.querySelector('.sv-sec[data-id=jc] .pring-fill'); return Math.abs(parseFloat(f.getAttribute('stroke-dashoffset')) - parseFloat(f.getAttribute('stroke-dasharray'))) < 0.01; }));
  check('no JS errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
  const fails = results.filter(r => r.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
