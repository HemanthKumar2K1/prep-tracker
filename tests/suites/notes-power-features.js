async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const viaMenu = async (P, opener, label) => { await P.click(opener); await P.waitForTimeout(250); await P.locator('.popmenu, #dlg[open]').getByText(label).first().click(); await P.waitForTimeout(250); };
  // ⋯ menus live in the list now: desktop opens the note in the right panel, phone has ⋯ on each row
  const listMenu = async (P, id) => { const rt = await P.evaluate(() => ui.readT); await P.evaluate(() => { ui.readT = null; sections().forEach(s => s.topics.forEach(t => { ui.openT[t.id] = 1; })); saveUi(); render(); }); await P.waitForTimeout(250);
    if (await P.locator('#it-' + id + ' .qrow-menu').count()) await P.click('#it-' + id + ' .qrow-menu'); else { if (!(await P.evaluate(i => ui.focusItem === i && !ui.svNone && !!document.querySelector('#svDetail [data-act="qmenu"]'), id))) { await P.click('#it-' + id + ' .sv-q, #it-' + id + ' .qb'); await P.waitForTimeout(300); } await P.click('#svDetail [data-act="qmenu"]'); }
    await P.waitForTimeout(250); return rt; };
  const backToRead = async (P, rt) => { await P.evaluate(t => { if (dlg.open) dlg.close(); document.querySelectorAll('.popmenu').forEach(m => m.remove()); ui.readT = t; ui.svNone = true; saveUi(); render(); }, rt); await P.waitForTimeout(250); };
  const browser = page.context().browser();
  const setup = async (vp, extra) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); const P = await ctx.newPage();
    P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, Object.assign({ theme: 'notebook', hideProg: true }, extra || {}));
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => {
      const it = (id, q, n) => Object.assign({ id, q, a: '', tags: [] }, n ? { n } : {});
      S = { meta: normMeta({ u: 1, order: ['sp', 'jv'], known: ['sp', 'jv'], done: {}, rev: {} }), secs: {
        sp: { id: 'sp', name: 'Spring', desc: '', u: 1, topics: [
          { id: 'tb', name: 'Boot', items: [it('q1', 'What is Spring Boot?', 'Boot builds on Spring. See [[HashMap resize]] and [[Ghost note]].'), it('q2', 'Starters?', 'Bundles of starter deps'), it('q3', 'Actuator?', 'Health and metrics')] },
          { id: 'td', name: 'DI', items: [it('q4', 'Constructor injection', 'Prefer constructor')] },
          { id: 'tx', name: 'Data', items: [it('q5', 'JPA', 'Repositories')] }] },
        jv: { id: 'jv', name: 'Java', desc: '', u: 1, topics: [{ id: 'tj', name: 'Collections', items: [it('q6', 'HashMap resize', 'Doubles at 0.75 load')] }] } }, dirty: {} };
      persistLocal(); ui.readT = 'tb'; ui.svNone = true; saveUi(); go('sec-sp');
    });
    await P.waitForTimeout(500);
    return { ctx, P };
  };
  const vis = (P, s) => P.evaluate(x => [...document.querySelectorAll(x)].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).opacity !== '0'; }), s);
  const order = (P, tid) => P.evaluate(t => S.secs.sp.topics.find(x => x.id === t).items.map(i => i.id).join(','), tid);

  // ===== desktop =====
  { const { ctx, P } = await setup({ width: 1440, height: 900 });
    check('no ↑/↓ arrow buttons on notes or topics', (await P.locator('.rd [data-act="iup"], .rd [data-act="idown"], .sv-subtool[data-act="stmove"]').count()) === 0);
    check('read mode: no drag grips', (await P.locator('.rd-note .rd-grip').count()) === 0);
    // reorder by dragging in the list view
    await P.evaluate(() => { ui.readT = null; ui.openT.tb = 1; saveUi(); render(); }); await P.waitForTimeout(300);
    await P.locator('#it-q3 .sv-q').dragTo(P.locator('#it-q1'), { targetPosition: { x: 40, y: 10 } }); await P.waitForTimeout(400);
    check('list: drag a question moves it', (await order(P, 'tb')).startsWith('q3'), await order(P, 'tb'));
    await P.evaluate(() => { touchSec('sp', x => { x.topics.find(t => t.id === 'tb').items.sort((a, b) => a.id.localeCompare(b.id)); }); ui.readT = 'tb'; ui.svNone = true; saveUi(); render(); }); await P.waitForTimeout(300);
    check('read mode: text never starts a drag', await P.evaluate(() => !document.querySelector('#rd-q1').hasAttribute('draggable')));
    // drag sidebar topic Data above Boot
    await P.locator('.sv-subt[data-tid="tx"]').dragTo(P.locator('.sv-subrow[data-tid="tb"]'), { targetPosition: { x: 20, y: 3 } }); await P.waitForTimeout(400);
    check('drag a sidebar topic', (await P.evaluate(() => S.secs.sp.topics.map(t => t.id).join(','))) === 'tx,tb,td', await P.evaluate(() => S.secs.sp.topics.map(t => t.id).join(',')));
    // delete inside preview + panel
    check('delete lives only in the ⋯ menu (no delete icons)', (await P.locator('.rd [data-act="idel"], .rd-del, #svDetail .fm-del').count()) === 0);
    await P.click('#rd-q2 .rd-static'); await P.waitForTimeout(400);
    check('right panel has no delete icon', (await P.locator('#svDetail [data-act="idel"]').count()) === 0);
    { const rt = await listMenu(P, 'q2'); await P.locator('.popmenu, #dlg[open]').getByText('Delete note').first().click(); await P.waitForTimeout(250); await P.click('#dlg .btn.ghost'); await P.waitForTimeout(200);
      check('menu delete asks first; cancel keeps', (await order(P, 'tb')) === 'q1,q2,q3'); await backToRead(P, rt); }
    // full screen
    await P.click('#rd-q3 [data-act="rdfull"]'); await P.waitForTimeout(400);
    const fs = await P.evaluate(() => { const b = document.querySelector('.fm-editor-box.ed-full'); if (!b) return null; const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), focus: document.activeElement && document.activeElement.classList.contains('fm-text'), note: findItem(ui.focusItem).i.q }; });
    check('full-screen button opens the note editor covering the screen', fs && fs.w === 1440 && fs.h === 900 && fs.focus && fs.note === 'Actuator?', JSON.stringify(fs));
    await P.keyboard.type(' + traces'); await P.waitForTimeout(300);
    check('typing in full screen saves', (await P.evaluate(() => findItem('q3').i.n)) === 'Health and metrics + traces');
    await P.screenshot({ path: SHOT + 'r3-fullscreen.png' });
    await P.keyboard.press('Escape'); await P.waitForTimeout(250);
    check('Esc leaves full screen', (await P.locator('.ed-full').count()) === 0 && !(await P.evaluate(() => document.body.classList.contains('ed-full-on'))));
    await P.click('#svDetail [data-act="fm-full"]'); await P.waitForTimeout(250);
    check('toolbar full-screen button toggles the same overlay', (await P.locator('#svDetail .fm-editor-box.ed-full').count()) === 1);
    await P.click('#svDetail [data-act="fm-full"]'); await P.waitForTimeout(250);
    check('…and toggles back', (await P.locator('.ed-full').count()) === 0);
    // keyboard
    await P.keyboard.press('Escape'); await P.locator('.rd-crumb').click(); await P.keyboard.press('Escape'); await P.waitForTimeout(300);
    await P.focus('#rd-q1'); await P.keyboard.press('ArrowDown'); await P.waitForTimeout(100);
    check('↓ moves to the next note', (await P.evaluate(() => document.activeElement.id)) === 'rd-q2');
    await P.keyboard.press('j'); await P.keyboard.press('k'); await P.keyboard.press('k'); await P.waitForTimeout(100);
    check('J/K move too', (await P.evaluate(() => document.activeElement.id)) === 'rd-q1');
    await P.keyboard.press('ArrowDown'); await P.keyboard.press('Enter'); await P.waitForTimeout(400);
    check('Enter opens the note in the panel ready to type', (await P.evaluate(() => ui.focusItem)) === 'q2' && (await P.evaluate(() => document.activeElement.id)) === 'focus-n');
    await P.keyboard.press('Escape'); await P.waitForTimeout(150); await P.keyboard.press('Escape'); await P.waitForTimeout(300);
    check('Esc, Esc closes the panel and returns to the note', (await P.evaluate(() => document.querySelector('.sv').classList.contains('sv-noside'))) && (await P.evaluate(() => document.activeElement.id)) === 'rd-q2');
    await P.keyboard.press('Alt+ArrowUp'); await P.waitForTimeout(300);
    check('Alt+↑ does nothing in read mode (read-only)', (await order(P, 'tb')) === 'q1,q2,q3');
    // search highlight
    await P.fill('#q', 'starter'); await P.waitForTimeout(500);
    check('search keeps the Read page open', (await P.locator('.rd').count()) === 1);
    check('matches highlighted in titles and notes', (await P.locator('.rd mark.rd-hit').count()) === 2 && /2 matches/.test(await P.textContent('.rd-find')), String(await P.locator('.rd mark.rd-hit').count()));
    check('notes without a match are dimmed', (await P.getAttribute('#rd-q3', 'class')).includes('rd-nohit') && !(await P.getAttribute('#rd-q2', 'class')).includes('rd-nohit'));
    await P.screenshot({ path: SHOT + 'r3-search.png' });
    await P.click('[data-act="rdsearchall"]'); await P.waitForTimeout(400);
    check('"Search all chapters" switches to the full results', (await P.locator('.rd').count()) === 0 && /HashMap|Starters/.test(await P.textContent('#content')));
    await P.fill('#q', ''); await P.waitForTimeout(400);
    // links
    await P.evaluate(() => { ui.readT = 'tb'; ui.svNone = true; saveUi(); render(); }); await P.waitForTimeout(300);
    check('[[links]] render as links; missing ones marked', (await P.locator('#rd-q1 a.wl').count()) === 2 && (await P.locator('#rd-q1 a.wl-missing').count()) === 1);
    await P.click('#rd-q1 a.wl:not(.wl-missing)'); await P.waitForTimeout(500);
    check('clicking a link opens that note (other chapter)', (await P.evaluate(() => location.hash)) === '#sec-jv' && (await P.evaluate(() => ui.focusItem)) === 'q6' && (await P.locator('.rd[data-rtid="tj"]').count()) === 1);
    await P.evaluate(() => { ui.readT = 'tb'; ui.svNone = true; saveUi(); go('sec-sp'); }); await P.waitForTimeout(400);
    await P.click('#rd-q1 a.wl-missing'); await P.waitForTimeout(250);
    check('missing link says so, stays put', (await P.evaluate(() => location.hash)) === '#sec-sp' && /No note called/.test(await P.textContent('body')));
    // [[ suggestions
    await P.click('#rd-q3 .rd-static'); await P.waitForTimeout(400);
    await P.keyboard.type(' see [[hash');
    await P.waitForTimeout(200);
    check('typing [[ shows matching notes', (await P.locator('.wl-pop .wl-opt').count()) === 1 && /HashMap resize/.test(await P.textContent('.wl-pop')));
    await P.screenshot({ path: SHOT + 'r3-links.png' });
    await P.keyboard.press('Enter'); await P.waitForTimeout(300);
    check('Enter inserts the full link and closes the list', /see \[\[HashMap resize\]\]$/.test(await P.evaluate(() => findItem('q3').i.n)) && (await P.locator('.wl-pop').count()) === 0, await P.evaluate(() => findItem('q3').i.n));
    // images
    await P.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 600; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#36c'; g.fillRect(0, 0, 600, 300); g.fillStyle = '#fff'; g.font = '40px sans-serif'; g.fillText('diagram', 200, 160);
      const blob = await new Promise(r => c.toBlob(r, 'image/png')); const dt = new DataTransfer(); dt.items.add(new File([blob], 'shot.png', { type: 'image/png' }));
      const ta = document.querySelector('#focus-n'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
      ta.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await P.waitForTimeout(900);
    const img = await P.evaluate(() => { const n = findItem('q3').i.n, m = n.match(/!\[image\]\(img:([^)]+)\)/); return { tag: !!m, stored: m ? !!S.secs.sp.imgs?.[m[1]] : false, kb: m ? Math.round(S.secs.sp.imgs[m[1]].length / 1024) : 0, saved: m ? !!JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.sp.imgs?.[m[1]] : false }; });
    check('pasting an image stores it with the chapter and inserts a short tag', img.tag && img.stored && img.saved && img.kb < 400, JSON.stringify(img));
    await P.locator('.rd-crumb').click(); await P.waitForTimeout(400);
    check('image renders in the note preview', (await P.locator('#rd-q3 img.md-img').count()) === 1 && await P.evaluate(() => document.querySelector('#rd-q3 img.md-img').naturalWidth === 600));
    check('image also renders in the panel preview', (await P.locator('#svDetail img.md-img').count()) === 1);
    check('external image URLs still not loaded', !(await P.evaluate(() => md('![x](https://example.invalid/a.png)').includes('<img'))));
    await P.screenshot({ path: SHOT + 'r3-image.png' });
    // spaced revision
    await P.evaluate(() => go('revise')); await P.waitForTimeout(400);
    check('Revise defaults to "Due for review" in notebook mode', (await P.inputValue('#rv_pick')) === 'due');
    check('all 6 noted questions due (never reviewed)', /Start with 6 notes/.test(await P.textContent('[data-act="rvstart"]')));
    await P.evaluate(() => { const f = findItem('q5'); touchSec('sp', x => { x.topics.find(t => t.id === 'tx').items[0].sr = { step: 0, due: Date.now() - 3 * 864e5 }; }); render(); });
    await P.waitForTimeout(200);
    await P.click('[data-act="rvstart"]'); await P.waitForTimeout(300);
    check('most overdue comes first', (await P.evaluate(() => rv.queue[0])) === 'q5');
    await P.click('[data-act="rvshow"]'); await P.click('[data-act="rvgot"]'); await P.waitForTimeout(300);
    const sr1 = await P.evaluate(() => { const i = findItem('q5').i; return { step: i.sr.step, days: Math.round((i.sr.due - Date.now()) / 864e5) }; });
    check('Got it on step 0 → next review in 3 days', sr1.step === 1 && sr1.days === 3, JSON.stringify(sr1));
    check('toast says when', /Next review in 3 days/.test(await P.textContent('body')));
    const second = await P.evaluate(() => rv.queue[rv.pos]);
    await P.click('[data-act="rvshow"]'); await P.click('[data-act="rvgot"]'); await P.waitForTimeout(300);
    check('new note Got it → 1 day', await P.evaluate(id => { const i = findItem(id).i; return i.sr.step === 0 && Math.round((i.sr.due - Date.now()) / 864e5) === 1; }, second));
    const third = await P.evaluate(() => rv.queue[rv.pos]);
    await P.click('[data-act="rvshow"]'); await P.click('[data-act="rvagain"]'); await P.waitForTimeout(300);
    check('Revise again → due now, starred', await P.evaluate(id => { const i = findItem(id).i; return i.sr.due <= Date.now() && !!S.meta.rev[id]; }, third));
    check('schedule saved locally', await P.evaluate(() => !!JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.sp.topics.find(t => t.id === 'tx').items[0].sr));
    await P.click('[data-act="rvend"]'); await P.waitForTimeout(300);
    check('due count drops after reviewing', /4\s*notes/.test(await P.textContent('[data-act="rvstart"]')) && /1\s*due/.test(await P.textContent('.rv-stats')), (await P.textContent('[data-act="rvstart"]')) + ' | ' + (await P.textContent('.rv-stats')));
    check('no overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await ctx.close(); }

  // ===== phone: in-place editing, delete inside preview, full screen, keyboard Enter =====
  { const { ctx, P } = await setup({ width: 390, height: 844 });
    check('phone: read mode has no delete or ⋯ menu', (await P.locator('.rd-del, .rd [data-act="idel"], .rd [data-act="qmenu"]').count()) === 0);
    check('phone: no arrow buttons', (await P.locator('.rd [data-act="iup"], .rd [data-act="idown"]').count()) === 0);
    await P.click('#rd-q2 [data-act="rdfull"]'); await P.waitForTimeout(300);
    const fs = await P.evaluate(() => { const b = document.querySelector('.fm-editor-box.ed-full'); return b && { w: Math.round(b.getBoundingClientRect().width), focus: document.activeElement.classList.contains('fm-text'), inRead: !!b.closest('.rd') }; });
    check('phone: full screen opens the note editor in place', fs && fs.w === 390 && fs.focus && fs.inRead, JSON.stringify(fs));
    await P.screenshot({ path: SHOT + 'r3-phone-full.png' });
    await P.keyboard.press('Escape'); await P.waitForTimeout(200);
    check('phone: Esc exits full screen', (await P.locator('.ed-full').count()) === 0);
    await listMenu(P, 'q3'); await P.locator('.popmenu, #dlg[open]').getByText('Delete note').first().click(); await P.waitForTimeout(250); await P.click('#dlg .btn.danger, #dlg [data-r="ok"]'); await P.waitForTimeout(300);
    check('phone: delete from the list ⋯ removes the note', (await order(P, 'tb')) === 'q1,q2' && (await P.locator('#it-q3').count()) === 0);
    check('phone: no overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await ctx.close(); }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
