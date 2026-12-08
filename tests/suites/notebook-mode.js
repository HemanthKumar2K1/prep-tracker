async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const vis = (P, sel) => P.evaluate(s => [...document.querySelectorAll(s)].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }), sel);
  const setup = async (vp, ui) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); const P = await ctx.newPage();
    P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, ui);
    await P.reload(); await P.waitForTimeout(500);
    await P.evaluate(() => { const nid = addSample(); const s = S.secs[nid]; touchMeta(m => { m.done[s.topics[0].items[0].id] = 1; m.done[s.topics[0].items[1].id] = 1; }); go('sec-' + nid); });
    await P.waitForTimeout(500);
    return { ctx, P };
  };
  const COMPLETION = '.ck, .sv-ck, .fm-mark, .fm-done-ic, [data-act="filter"][data-f="todo"], [data-act="filter"][data-f="done"], .cnt, .sv-tn, .th .n, .sv-prog-row, .sv-sec-meta, .sec .mt, .pring, .tbar, .top>.overall';

  // 1. desktop: switch off from Display
  {
    const { ctx, P } = await setup({ width: 1440, height: 900 }, { theme: 'notebook', filter: 'todo' });
    check('completion UI visible by default', await vis(P, '.sv-ck') && await vis(P, '.fm-mark') && await vis(P, '[data-act="filter"][data-f="done"]'));
    await P.click('#dispBtn'); await P.waitForTimeout(300);
    check('switch is named "Track completion"', /Track completion/.test(await P.textContent('#dlg')));
    await P.locator('#dlg input[data-r="prog"] + .track').click(); await P.waitForTimeout(300);
    await P.click('#dlg [data-r="done"]'); await P.waitForTimeout(400);
    const left = await P.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map(e => e.className || e.dataset.f), COMPLETION);
    check('ticks, Mark as Done, Done/To do, counts, bars all hidden', left.length === 0, left.slice(0, 5).join(','));
    check('"To do" filter reset to All', (await P.evaluate(() => ui.filter)) === 'all');
    check('Starred filter shown for favourites; notebook opens on the list', (await vis(P, '[data-act="filter"][data-f="flag"]')) && (await P.locator('.rd').count()) === 0);
    check('no "done" or % text in Study', !(await P.evaluate(() => [...document.querySelectorAll('#main *')].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && e.children.length === 0 && (/\bdone\b/i.test(e.textContent) && !/Done ·|^Done$/.test(e.textContent.trim()) ? /of \d+ done|\d+ done/.test(e.textContent) : /^\s*\d+(\.\d)?%\s*$/.test(e.textContent)); }))));
    check('notes editor still there', await vis(P, '.fm-panel textarea, .fm-panel [contenteditable]'));
    check('saved ticks kept in data', await P.evaluate(() => Object.keys(S.meta.done).length === 2));
    await P.screenshot({ path: SHOT + 'nbmode-desktop.png' });
    // Revise
    await P.goto(BASE + '#revise'); await P.waitForTimeout(400);
    check('Revise defaults to "Due for review" (spaced)', (await P.inputValue('#rv_pick')) === 'due');
    check('"Not done yet" not offered', (await P.locator('#rv_pick option[value="todo"]').count()) === 0);
    check('Revise stats hide done counts', !(await vis(P, '.rv-stats .rv-c')) && /starred/.test(await P.textContent('.rv-stats')));
    // add a note to a 3rd question so the round has 3, and run Got it / Revise again
    await P.evaluate(() => { const s = sections()[0]; touchSec(s.id, x => { x.topics[0].items[2].n = 'note three'; }); render(); }); await P.waitForTimeout(300);
    await P.evaluate(() => { ui.rv.shuffle = false; saveUi(); render(); }); await P.waitForTimeout(200);
    const doneBefore = await P.evaluate(() => JSON.stringify(S.meta.done));
    await P.click('[data-act="rvstart"]'); await P.waitForTimeout(300);
    check('Revise round bar visible', await vis(P, '#main .bar'));
    await P.click('[data-act="rvshow"]'); await P.click('[data-act="rvgot"]'); await P.waitForTimeout(200);
    await P.click('[data-act="rvshow"]'); await P.click('[data-act="rvagain"]'); await P.waitForTimeout(200);
    const after = await P.evaluate(() => ({ done: JSON.stringify(S.meta.done), rev: Object.keys(S.meta.rev).length }));
    check('Got it / Revise again do not change ticks', after.done === doneBefore, after.done);
    check('Revise again stars the question', after.rev === 1);
    await P.screenshot({ path: SHOT + 'nbmode-revise.png' });
    // turn back on → everything returns, ticks intact
    await P.evaluate(() => go(location.hash.slice(1).startsWith('sec-') ? location.hash.slice(1) : 'study')); await P.waitForTimeout(300);
    await P.click('#dispBtn'); await P.waitForTimeout(250); await P.locator('#dlg input[data-r="prog"] + .track').click(); await P.waitForTimeout(250); await P.click('#dlg [data-r="done"]'); await P.waitForTimeout(400);
    check('switch on → ticks and Done back', await vis(P, '.sv-ck') && await vis(P, '[data-act="filter"][data-f="done"]'));
    check('old ticks still counted', await P.evaluate(() => sections().flatMap(itemsOf).filter(i => isDone(i.id)).length === 2));
    await ctx.close();
  }
  // 2. tablet + phone + focus with mode off
  for (const [name, vp] of [['tablet', { width: 1000, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, P } = await setup(vp, { theme: 'notebook', hideProg: true });
    const left = await P.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).length, COMPLETION);
    check(`${name}: no completion UI`, left === 0, String(left));
    const look = await P.evaluate(() => { const g = e => { const t = e && e.querySelector('.qt, .sv-qt'); if (!t) return null; const c = getComputedStyle(t); return [c.color, c.fontWeight, c.opacity, c.textDecorationLine].join(' '); }; const rows = [...document.querySelectorAll('.item')].filter(r => r.getAttribute('aria-current') !== 'true'); const dr = rows.find(r => isDone(r.dataset.id)), tr = rows.find(r => !isDone(r.dataset.id)); return { d: g(dr), t: g(tr) }; });
    check(`${name}: ticked questions look like the others`, (!!look.d && look.d === look.t) || ((await P.locator('.rd-note').count()) > 0 && (await P.locator('.item.done, .rd-note.done').count()) === 0), JSON.stringify(look));
    check(`${name}: questions still listed`, (await P.locator('text=Star a question to revise it again').count()) >= 1);
    check(`${name}: no horizontal overflow`, (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await P.screenshot({ path: SHOT + `nbmode-${name}.png` });
    await P.evaluate(() => { ui.focus = true; saveUi(); render(); }); await P.waitForTimeout(300);
    check(`${name}: focus mode hides counts too`, !(await vis(P, '.focusbar .fc, .focusbar .tbar, .ck')));
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
