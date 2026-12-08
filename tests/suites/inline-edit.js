async page => { try { return await (async () => {
  const BASE = 'http://localhost:8765/';
  const res = globalThis.__r = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const SP = '/tmp/prep-tracker-shots/';
  const mk = (id, q, tags = []) => ({ id, q, a: 'Answer ' + id, tags });
  const secs = { s0: { id: 's0', name: 'Spring Boot', desc: 'Core Spring', u: 1, topics: [{ id: 't0', name: 'Core', items: [mk('q1', 'Question q1', ['cv']), mk('q2', 'Question q2')] }, { id: 't1', name: 'Web', items: [mk('q3', 'Question q3')] }] },
                 s1: { id: 's1', name: 'Java core', u: 1, topics: [{ id: 't2', name: 'Collections', items: [mk('q4', 'Question q4')] }] } };
  const seed = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(BASE + '#sec-s0'); await page.waitForTimeout(150);
    await page.evaluate(d => { localStorage.clear(); localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['s0', 's1'], known: ['s0', 's1'], done: { q1: 1 }, rev: {} }, secs: d, dirty: {} })); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode', openT: { t0: 1 } })); }, secs);
    await page.goto(BASE + '#sec-s0'); await page.reload(); await page.waitForTimeout(450);
  };
  const st = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')));
  const item = (d, id) => Object.values(d.secs).flatMap(s => s.topics.flatMap(t => t.items)).find(i => i.id === id);
  const dlgOpen = () => page.evaluate(() => dlg.open);
  const inl = () => page.locator('.inl');
  const openQ = async id => { if (!(await page.evaluate(q => !ui.svNone && ui.focusItem === q && !!document.querySelector('[data-act="iq"]'), id))) { await page.locator(`#it-${id} .sv-q`).click(); await page.waitForTimeout(200); } };

  // ===== desktop three-panel =====
  await seed(1440, 900);
  // question title
  await openQ('q2');
  const h1 = page.locator('.sv-detail [data-act="iq"]');
  check('question title is click-to-edit (keeps heading)', (await h1.evaluate(e => e.tagName)) === 'H1' && (await h1.getAttribute('title')).includes('edit'));
  await h1.click(); await page.waitForTimeout(100);
  check('click title → inline field in place, no dialog', (await inl().count()) === 1 && !(await dlgOpen()) && (await inl().inputValue()) === 'Question q2');
  check('field focused + text selected', await page.evaluate(() => document.activeElement.classList.contains('inl') && document.activeElement.selectionEnd - document.activeElement.selectionStart === 11));
  const fs = await inl().evaluate(e => parseFloat(getComputedStyle(e).fontSize)), h1fs = 0;
  check('field uses the heading font size (≥16px)', fs >= 16, String(fs));
  await page.keyboard.type('What is IoC?'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  let d = await st();
  check('Enter saves title', item(d, 'q2').q === 'What is IoC?' && (await inl().count()) === 0);
  check('row + panel show new title', (await page.locator('#it-q2 .sv-qt').innerText()) === 'What is IoC?' && (await h1.innerText()) === 'What is IoC?');
  check('saved for sync (dirty)', !!d.dirty['sec.s0']);
  check('focus back on title', await page.evaluate(() => document.activeElement.dataset.act === 'iq'));
  await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  check('Enter on focused title starts editing (keyboard)', (await inl().count()) === 1);
  await page.keyboard.type('Changed my mind'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  d = await st();
  check('Esc cancels, nothing saved, panel still open', item(d, 'q2').q === 'What is IoC?' && (await inl().count()) === 0 && (await h1.count()) === 1);
  await h1.click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  check('empty title refused (keeps old)', item(await st(), 'q2').q === 'What is IoC?');
  await h1.click(); await page.keyboard.press('End'); await page.keyboard.type(' (blur)'); await page.locator('.sv-mid-head').click({ position: { x: 5, y: 5 } }); await page.waitForTimeout(200);
  check('clicking away saves', item(await st(), 'q2').q === 'What is IoC? (blur)');
  // tags
  await page.locator('.sv-detail [data-act="addtag"]').click(); await page.waitForTimeout(100);
  check('+ Add tag → inline field', (await page.locator('.inl.inl-tag').count()) === 1 && !(await dlgOpen()));
  await page.keyboard.type('must, Spring'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('Enter adds both tags (normalised)', JSON.stringify(item(await st(), 'q2').tags) === '["must","spring"]');
  check('field reopens for the next tag', (await page.locator('.inl.inl-tag').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  check('Esc closes tag field', (await page.locator('.inl').count()) === 0);
  await page.locator('.sv-detail [data-act="rmtag"][data-t="must"]').click(); await page.waitForTimeout(200);
  check('× removes a tag', JSON.stringify(item(await st(), 'q2').tags) === '["spring"]');
  check('removing tag did not open editor', await page.evaluate(() => editing === null));
  // section name + description
  const sname = page.locator('.sv-mid-head [data-act="isname"]');
  await sname.click(); await page.waitForTimeout(100);
  check('section title → inline field', (await inl().count()) === 1 && (await inl().inputValue()) === 'Spring Boot');
  await page.keyboard.type('Spring Framework'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  d = await st();
  check('section renamed, sidebar updated', d.secs.s0.name === 'Spring Framework' && (await page.locator('.sv-sec[data-id="s0"]').innerText()).includes('Spring Framework'));
  await page.locator('.sv-mid-head [data-act="isdesc"]').click(); await page.waitForTimeout(100);
  await page.keyboard.type('IoC, AOP, Boot'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('description edited inline', (await st()).secs.s0.desc === 'IoC, AOP, Boot');
  await page.locator('.sv-mid-head [data-act="isdesc"]').click(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('description can be cleared → "+ Add description" shown', (await st()).secs.s0.desc === '' && (await page.locator('.sv-mid-head button[data-act="isdesc"]').innerText()) === '+ Add description');
  // section menu Rename → inline
  await page.locator('.sv-mid-head [data-act="smenu"]').click(); await page.waitForTimeout(250);
  await page.locator('.popmenu [data-r="rename"]').click(); await page.waitForTimeout(150);
  check('section ⋯ Rename → inline field (no dialog)', (await inl().count()) === 1 && !(await dlgOpen()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  // topic rename inline
  await page.locator('.sv-topic[data-tid="t0"] .sv-tmenu').click(); await page.waitForTimeout(250);
  await page.locator('.popmenu [data-r="rename"]').click(); await page.waitForTimeout(150);
  check('topic ⋯ Rename → inline field (no dialog)', (await page.locator('.inl.inl-topic').count()) === 1 && !(await dlgOpen()) && (await inl().inputValue()) === 'Core');
  await inl().click(); await page.waitForTimeout(80);
  check('clicking inside the field does not collapse the topic', (await page.locator('.inl.inl-topic').count()) === 1);
  await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('Core concepts'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('topic renamed, still open', (await st()).secs.s0.topics[0].name === 'Core concepts' && (await page.locator('.sv-topic[data-tid="t0"].open').count()) === 1);
  check('focus returns to topic ⋯', await page.evaluate(() => document.activeElement.dataset.act === 'tmenu'));
  // add question inline
  await page.locator('.sv-topic[data-tid="t0"] [data-act="addq"]').click(); await page.waitForTimeout(150);
  check('+ Add question → inline field at end of topic', (await page.locator('.sv-topic[data-tid="t0"] .inl.inl-newq').count()) === 1 && !(await dlgOpen()));
  await page.keyboard.type('What is a bean?'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  check('Enter adds it and opens a fresh field', (await st()).secs.s0.topics[0].items.map(i => i.q).pop() === 'What is a bean?' && (await page.locator('.sv-topic[data-tid="t0"] .inl.inl-newq').count()) === 1 && (await inl().inputValue()) === '');
  await page.keyboard.type('What is a proxy?'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  await page.evaluate(() => { const f = document.querySelector('.inl'); const dt = new DataTransfer(); dt.setData('text/plain', '- Bean scopes\n- Bean lifecycle\n\n'); f.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  await page.waitForTimeout(300);
  let qs = (await st()).secs.s0.topics[0].items.map(i => i.q);
  check('pasting lines adds one question each (bullets stripped)', qs.slice(-4).join('|') === 'What is a bean?|What is a proxy?|Bean scopes|Bean lifecycle', qs.join('|'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  check('Esc on empty field adds nothing', (await st()).secs.s0.topics[0].items.length === 6 && (await inl().count()) === 0);
  const allIds = Object.values((await st()).secs).flatMap(s => s.topics.flatMap(t => t.items.map(i => i.id)));
  check('new questions have unique ids', allIds.length === new Set(allIds).size);
  // topic menu "Add questions" still offers the bulk dialog
  await page.locator('.sv-topic[data-tid="t0"] .sv-tmenu').click(); await page.waitForTimeout(250);
  await page.locator('.popmenu [data-r="addq"]').click(); await page.waitForTimeout(250);
  check('topic ⋯ "Add questions" keeps the multi-line dialog (with tags)', await dlgOpen());
  await page.locator('#dlg [data-r="no"]').click(); await page.waitForTimeout(150);
  // add topic inline
  await page.evaluate(() => document.querySelector('[data-act="addtopic"]') ? document.querySelector('[data-act="addtopic"]').click() : null); await page.waitForTimeout(200);
  if (!(await page.locator('.inl.inl-newtopic').count())) { await page.locator('.sv-create-more summary').click().catch(() => {}); await page.waitForTimeout(150); await page.locator('[data-act="addtopic"]:visible').first().click(); await page.waitForTimeout(200); }
  check('Add topic → inline field at end of list (no dialog)', (await page.locator('.inl.inl-newtopic').count()) === 1 && !(await dlgOpen()));
  await page.keyboard.type('Transactions'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  d = await st();
  check('topic added and open', d.secs.s0.topics.map(t => t.name).pop() === 'Transactions' && (await page.locator('.sv-topic.open h3', { hasText: 'Transactions' }).count()) === 1);
  // a re-render while typing keeps the typed text (saved)
  await openQ('q3').catch(() => {});
  await page.evaluate(() => { ui.openT.t1 = 1; saveUi(); render(); }); await page.waitForTimeout(150);
  await page.locator('#it-q3 .sv-q').click(); await page.waitForTimeout(200);
  await page.locator('.sv-detail [data-act="iq"]').click(); await page.keyboard.press('End'); await page.keyboard.type(' typed');
  await page.evaluate(() => render()); await page.waitForTimeout(150);
  check('background re-render saves the open field instead of losing it', item(await st(), 'q3').q === 'Question q3 typed');
  // Focus Mode title inline
  await page.locator('[data-act="focus"]:visible').first().click(); await page.waitForTimeout(400);
  await page.locator('.fm [data-act="iq"]').first().click(); await page.waitForTimeout(120);
  check('Focus Mode: title edits inline', (await inl().count()) === 1);
  await page.keyboard.press('r'); await page.waitForTimeout(80);
  check('typing in the field does not trigger shortcuts (R = star)', !(await page.evaluate(() => isRev(ui.focusItem))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(120);
  check('Esc in field cancels without leaving Focus Mode', await page.evaluate(() => document.body.classList.contains('focus')) && (await inl().count()) === 0);
  await page.screenshot({ path: SP + 'inline-focus.png' });

  // ===== phone (classic view) =====
  await seed(390, 844);
  const pname = page.locator('.sechead [data-act="isname"]');
  await pname.click(); await page.waitForTimeout(150);
  check('phone: tap section title → inline field', (await inl().count()) === 1);
  check('phone: field ≥16px (no zoom) and fits width', (await inl().evaluate(e => parseFloat(getComputedStyle(e).fontSize))) >= 16 && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('Spring'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('phone: renamed', (await st()).secs.s0.name === 'Spring');
  await page.locator('.topic[data-tid="t0"] [data-act="addq"]').click(); await page.waitForTimeout(150);
  check('phone: + Add question inline', (await page.locator('.inl.inl-newq').count()) === 1);
  await page.keyboard.type('Phone question'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  check('phone: added', (await st()).secs.s0.topics[0].items.map(i => i.q).pop() === 'Phone question');
  await page.screenshot({ path: SP + 'inline-phone.png' });
  await page.keyboard.press('Escape');
  await page.locator('.topic[data-tid="t0"] [data-act="tmenu"]').click(); await page.waitForTimeout(450);
  await page.locator('#dlg [data-r="rename"]').click(); await page.waitForTimeout(400);
  check('phone: topic Rename → inline (sheet closes)', (await page.locator('.inl.inl-topic').count()) === 1 && !(await dlgOpen()));
  await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('Basics'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  check('phone: topic renamed', (await st()).secs.s0.topics[0].name === 'Basics');
  await page.locator('[data-act="focus"]:visible').first().click(); await page.waitForTimeout(400);
  await page.locator('.fm [data-act="addtag"]').first().click(); await page.waitForTimeout(150);
  check('phone Focus: + Add tag inline', (await page.locator('.inl.inl-tag').count()) === 1 && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.keyboard.press('Escape');
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `${res.length - f.length}/${res.length}\n` + res.join('\n');
})(); } catch (e) { return 'ERROR ' + e.message.split('\n')[0] + '\n' + (globalThis.__r || []).join('\n'); } }
