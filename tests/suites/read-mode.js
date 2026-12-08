async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const NB_DEL = 'Delete note';
  const viaMenu = async (P, opener, label) => { await P.click(opener); await P.waitForTimeout(250); const loc = P.locator('.popmenu, #dlg[open]').getByText(label).first(); if (!(await loc.count())) { const t = await P.evaluate(() => ({ pop: [...document.querySelectorAll('.popmenu button')].map(b => b.textContent.trim()), dlg: dlg.open, foc: ui.focus, v: route().v })); throw new Error('menu ' + JSON.stringify(t)); } await loc.click(); await P.waitForTimeout(250); };
  const listMenu = async (P, id) => { const rt = await P.evaluate(() => ui.readT); await P.evaluate(() => { ui.readT = null; sections().forEach(s => s.topics.forEach(t => { ui.openT[t.id] = 1; })); saveUi(); render(); }); await P.waitForTimeout(250);
    if (await P.locator('#it-' + id + ' .qrow-menu').count()) await P.click('#it-' + id + ' .qrow-menu'); else { if (!(await P.evaluate(i => ui.focusItem === i && !ui.svNone && !!document.querySelector('#svDetail [data-act="qmenu"]'), id))) { await P.click('#it-' + id + ' .sv-q, #it-' + id + ' .qb'); await P.waitForTimeout(300); } await P.click('#svDetail [data-act="qmenu"]'); }
    await P.waitForTimeout(250); return rt; };
  const backToRead = async (P, rt) => { await P.evaluate(t => { if (dlg.open) dlg.close(); document.querySelectorAll('.popmenu').forEach(m => m.remove()); ui.focus = false; ui.readT = t; ui.svNone = true; saveUi(); render(); }, rt); await P.waitForTimeout(250); };
  const browser = page.context().browser();
  const vis = (P, sel) => P.evaluate(s => [...document.querySelectorAll(s)].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }), sel);
  const setup = async (vp, hideProg) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 }); const P = await ctx.newPage();
    P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, { theme: 'notebook', hideProg, openT: { tb: 1, td: 1, tj: 1 } });
    await P.reload(); await P.waitForTimeout(500);
    await P.evaluate(() => {
      const it = (id, q, n, a) => Object.assign({ id, q, a: a || '', tags: [] }, n ? { n } : {});
      const secs = {
        sp: { id: 'sp', name: 'Spring', desc: '', u: 1, topics: [
          { id: 'tb', name: 'Spring Boot basics', items: [it('q1', 'What is Spring Boot?', '- Built on Spring\n- Auto-config, starters, embedded server'), it('q2', 'How does auto-configuration work?', 'Classpath scan → `@Conditional` beans'), it('q3', 'What are starters?', '', 'spring-boot-starter-web → MVC, Jackson, Tomcat'), it('q4', 'Actuator?')] },
          { id: 'td', name: 'Dependency injection', items: [it('q5', 'Constructor vs field injection', 'Prefer constructor')] }] },
        jv: { id: 'jv', name: 'Java', desc: '', u: 1, topics: [{ id: 'tj', name: 'Collections', items: [it('q6', 'HashMap resize', 'Doubles at 0.75 load')] }] } };
      S = { meta: normMeta({ u: 1, order: ['sp', 'jv'], known: ['sp', 'jv'], done: { q1: 1 }, rev: {} }), secs, dirty: {} };
      persistLocal(); go('sec-sp');
    });
    await P.waitForTimeout(500);
    return { ctx, P };
  };
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['tablet', { width: 1000, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, P } = await setup(vp, true);
    // labels
    check(`${name}: notebook says "Add note"`, (await P.locator('#main [data-act="addq"]:visible').first().innerText()).includes('Add note'));
    if (name === 'desktop') {
      check('desktop: sidebar says Chapters', /Chapters \(2\)/.test(await P.textContent('.sv-side-label')));
      check('desktop: current chapter lists its topics', (await P.locator('.sv-sub .sv-subt').allInnerTexts()).join('|') === 'Spring Boot basics|Dependency injection');
    }
    // open Read page
    const readBtn = P.locator('#main [data-act="readtopic"][data-tid="tb"]:visible').first();
    check(`${name}: topic has a Read button`, (await readBtn.count()) === 1);
    await readBtn.click(); await P.waitForTimeout(400);
    const rd = await P.evaluate(() => { const a = document.querySelector('.rd'); return a && { h: a.querySelector('h2').textContent, notes: [...a.querySelectorAll('.rd-note h3')].map(h => h.textContent.trim()), q1: a.querySelector('#rd-q1 .rd-body').innerText, q3: a.querySelector('#rd-q3 .rd-body').innerText, q4: a.querySelector('#rd-q4 .rd-body').innerText }; });
    check(`${name}: Read page shows topic with numbered notes in order`, rd && rd.h === 'Spring Boot basics' && rd.notes.join('|') === '1. What is Spring Boot?|2. How does auto-configuration work?|3. What are starters?|4. Actuator?', JSON.stringify(rd && rd.notes));
    check(`${name}: notes rendered as Markdown`, rd && /Built on Spring/.test(rd.q1) && (await P.locator('#rd-q1 li').count()) === 2);
    check(`${name}: shows answer when no notes, else "No notes yet"`, rd && /Answer/i.test(rd.q3) && /starter-web/.test(rd.q3) && /No notes yet/.test(rd.q4), JSON.stringify([rd && rd.q3, rd && rd.q4]));
    check(`${name}: no overflow on Read page`, (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    if (name === 'desktop') check('desktop: sidebar marks the topic being read', (await P.getAttribute('.sv-subt[data-tid="tb"]', 'aria-current')) === 'true');
    // topic overview
    check(`${name}: toolbars hidden until a note is being edited`, !(await vis(P, '.rd .fm-toolbar')));
    await P.click('.rd-ov .fm-view'); await P.waitForTimeout(200);
    check(`${name}: overview opens the Markdown editor with toolbar`, await vis(P, '.rd-ov .fm-toolbar') && await vis(P, '.rd-ov textarea'));
    await P.locator('.rd-ov textarea').pressSequentially('Spring Boot = ');
    await P.click('.rd-ov [data-act="focus-format"][data-format="bold"]'); await P.keyboard.type('Spring');
    await P.evaluate(() => { const t = document.querySelector('.rd-ov textarea'); t.setSelectionRange(t.value.length, t.value.length); }); await P.locator('.rd-ov textarea').pressSequentially(' + auto-config');
    await P.locator('.rd-crumb').click(); await P.waitForTimeout(300);
    check(`${name}: overview renders Markdown after editing`, (await P.locator('.rd-ov .fm-view strong').count()) === 1 && !(await vis(P, '.rd-ov textarea')));
    const ov = await P.evaluate(() => ({ ui: (document.querySelector('.rd-ov') || {}).innerText || '', data: S.secs.sp.topics[0].n, dirty: !!S.dirty['sec.sp'], saved: JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.sp.topics[0].n }));
    check(`${name}: topic overview saved, synced and shown`, /Spring Boot = Spring/.test(ov.ui) && ov.data === ov.saved && ov.data === 'Spring Boot = **Spring** + auto-config' && ov.dirty, JSON.stringify(ov));
    if (name === 'phone') {
    // edit a note inline with the Markdown editor
    await P.click('#rd-q2 .fm-view'); await P.waitForTimeout(200);
    check(`${name}: note opens its own editor (only that one)`, await vis(P, '#rd-q2 .fm-toolbar') && !(await vis(P, '#rd-q1 .fm-toolbar')));
    await P.evaluate(() => { const t = document.querySelector('#rd-q2 textarea'); t.setSelectionRange(t.value.length, t.value.length); }); await P.click('#rd-q2 [data-act="focus-format"][data-format="bullet"]'); await P.waitForTimeout(100);
    await P.locator('.rd-crumb').click(); await P.waitForTimeout(300);
    const q2 = await P.evaluate(() => ({ n: findItem('q2').i.n, saved: JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.sp.topics[0].items[1].n, li: document.querySelectorAll('#rd-q2 .fm-view li').length }));
    check(`${name}: inline edit saves and renders (bullet added)`, /- Item/.test(q2.n) && q2.saved === q2.n && q2.li === 1, JSON.stringify(q2));
    await P.click('#rd-q4 .fm-view'); await P.waitForTimeout(150);
    await P.locator('#rd-q4 textarea').pressSequentially('Health + metrics endpoints'); await P.locator('.rd-crumb').click(); await P.waitForTimeout(300);
    check(`${name}: empty note can be written in place`, (await P.evaluate(() => findItem('q4').i.n)) === 'Health + metrics endpoints' && /Health/.test(await P.locator('#rd-q4 .fm-view').innerText()));
    }
    // add note from read page
    await P.click('.rd [data-act="addq"]'); await P.waitForTimeout(250);
    await P.fill('#dlg textarea', 'What is @SpringBootApplication?'); await P.click('#dlg .btn.pri'); await P.waitForTimeout(400);
    check(`${name}: + Add note adds to this topic and stays on Read page`, (await P.evaluate(() => S.secs.sp.topics[0].items.length)) === 5 && (await P.locator('.rd .rd-note').count()) === 5);
    if (name !== 'tablet') await P.screenshot({ path: SHOT + `read-${name}.png`, fullPage: false });
    // open a note to edit
    // inline rename note + topic
    await P.click('#rd-q3 .rd-qt'); await P.waitForTimeout(150);
    await P.locator('.inl').fill('What are Spring Boot starters?'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
    check(`${name}: note title renamed inline`, (await P.evaluate(() => findItem('q3').i.q)) === 'What are Spring Boot starters?' && /3\. What are Spring Boot starters\?/.test(await P.locator('#rd-q3 h3').innerText()));
    await P.click('.rd-head h2'); await P.waitForTimeout(150);
    await P.locator('.inl').fill('Boot basics'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
    check(`${name}: topic renamed inline`, (await P.evaluate(() => S.secs.sp.topics[0].name)) === 'Boot basics' && (await P.locator('.rd-head h2').innerText()) === 'Boot basics');
    await P.click('.rd-head h2'); await P.waitForTimeout(150); await P.keyboard.press('Escape'); await P.waitForTimeout(200);
    check(`${name}: Esc cancels rename`, (await P.evaluate(() => S.secs.sp.topics[0].name)) === 'Boot basics');
    // reorder
    const ord = () => P.evaluate(() => S.secs.sp.topics[0].items.map(i => i.id).join(','));
    check(`${name}: read mode is read-only (no grips, no ⋯)`, (await P.locator('.rd .rd-grip, .rd [data-act="qmenu"], .rd [data-act="iup"]').count()) === 0);
    await P.focus('#rd-q2'); await P.keyboard.press('Alt+ArrowUp'); await P.waitForTimeout(300);
    check(`${name}: Alt+↑ does not reorder in read mode`, (await ord()).startsWith('q1,q2'));
    check(`${name}: still on Read page after reorder`, (await P.locator('.rd').count()) === 1);
    // delete: cancel keeps, confirm removes
    await P.evaluate(() => touchMeta(m => { m.done.q4 = 1; m.rev.q4 = 1; }));
    { const rt = await listMenu(P, 'q4'); await P.locator('.popmenu, #dlg[open]').getByText(NB_DEL).first().click(); await P.waitForTimeout(250); await P.click('#dlg [data-r="no"], #dlg .btn.ghost'); await P.waitForTimeout(200); await backToRead(P, rt); }
    check(`${name}: delete cancelled keeps the note`, (await P.locator('#rd-q4').count()) === 1);
    { const rt = await listMenu(P, 'q4'); await P.locator('.popmenu, #dlg[open]').getByText(NB_DEL).first().click(); await P.waitForTimeout(250); await P.click('#dlg .btn.danger, #dlg [data-r="ok"]'); await P.waitForTimeout(300); await backToRead(P, rt); }
    check(`${name}: delete removes note, its tick and star`, (await P.locator('#rd-q4').count()) === 0 && await P.evaluate(() => !findItem('q4') && !S.meta.done.q4 && !S.meta.rev.q4 && !JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.sp.topics[0].items.some(i => i.id === 'q4')));
    check(`${name}: other notes untouched`, (await ord()) === 'q1,q2,q3,' + (await P.evaluate(() => S.secs.sp.topics[0].items[3].id)));
    await P.click(name !== 'phone' ? '#rd-q2 .rd-static' : '#rd-q2 [data-act="rdfull"]'); await P.waitForTimeout(400);
    check(`${name}: clicking a note opens it for editing`, name !== 'phone' ? ((await P.locator('.rd').count()) === 1 && (await P.evaluate(() => ui.focusItem)) === 'q2' && /How does auto-configuration work/.test(await P.textContent('#svDetail'))) : ((await P.locator('#rd-q2 .fm-editor-box.ed-full').count()) === 1 && (await P.evaluate(() => ui.focusItem)) === 'q2'));
    await P.keyboard.press('Escape'); await P.waitForTimeout(200);
    // Revise topic
    await P.evaluate(() => { ui.focus = false; ui.readT = 'tb'; saveUi(); render(); }); await P.waitForTimeout(300);
    await P.click('.rd [data-act="rdrev"]'); await P.waitForTimeout(400);
    const rv = await P.evaluate(() => ({ v: document.querySelector('#main').dataset.v, n: rv && rv.queue.length, ids: rv && rv.queue.join(',') }));
    check(`${name}: Revise topic starts a round with this topic's notes only`, rv.v === 'revise' && rv.ids === 'q1,q2', JSON.stringify(rv));
    await ctx.close();
  }
  // tracking mode: labels unchanged, Read still available, Revise topic uses all questions
  {
    const { ctx, P } = await setup({ width: 1440, height: 900 }, false);
    check('tracking: says "Add question" and "Topics"', (await P.locator('#main [data-act="addq"]:visible').first().innerText()).includes('Add question') && /Topics \(2\)/.test(await P.textContent('.sv-side-label')));
    check('tracking: no topic sub-list in sidebar', (await P.locator('.sv-sub').count()) === 0);
    await P.click('#main [data-act="readtopic"][data-tid="tb"]'); await P.waitForTimeout(300);
    await P.click('.rd [data-act="rdrev"]'); await P.waitForTimeout(300);
    check('tracking: Revise topic covers all 4 questions', (await P.evaluate(() => rv && rv.queue.length)) === 4);
    // switching sections ignores stale readT
    await P.evaluate(() => { ui.readT = 'tb'; saveUi(); go('sec-jv'); }); await P.waitForTimeout(300);
    check('another chapter shows its list, not the old Read page', (await P.locator('.rd').count()) === 0 && (await vis(P, '#main [data-act="readtopic"][data-tid="tj"]')));
    // data intact
    check('no data lost', await P.evaluate(() => sections().flatMap(itemsOf).length === 6 && isDone('q1')));
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
