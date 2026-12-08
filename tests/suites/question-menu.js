async page => {
  const BASE = 'http://localhost:8765/';
  const res = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const seed = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(BASE + '#sec-s0'); await page.waitForTimeout(150);
    await page.evaluate(() => {
      const mk = (id, q) => ({ id, q, a: '## Answer ' + id, tags: ['cv'] });
      localStorage.clear();
      localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['s0'], known: ['s0'], done: { q2: 1 }, rev: { q2: 1 } }, secs: { s0: { id: 's0', name: 'Spring Boot', u: 1, topics: [{ id: 't0', name: 'Core', items: ['q1', 'q2', 'q3'].map(i => mk(i, 'Question ' + i)) }] } }, dirty: {} }));
      localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode', openT: { t0: 1 }, focusItem: 'q2' }));
    });
    await page.goto(BASE + '#sec-s0'); await page.reload(); await page.waitForTimeout(400);
  };
  const order = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.s0.topics[0].items.map(i => i.id).join());
  const dots = '.sv-detail .fm-icon-btn[data-act="qmenu"]';
  const items = () => page.locator('.popmenu .popmenu-item').allInnerTexts();

  // ---- desktop, three-panel view (the reported screen) ----
  await seed(1440, 900);
  if (!(await page.evaluate(() => !ui.svNone && ui.focusItem === 'q2' && !!document.querySelector('.sv-detail h1')))) { await page.locator('#it-q2 .sv-q').click(); await page.waitForTimeout(200); }
  check('detail panel shows q2', (await page.locator('.sv-detail h1').innerText()) === 'Question q2');
  const dotsBtn = page.locator(dots);
  check('⋯ labelled as menu button', (await dotsBtn.getAttribute('aria-haspopup')) === 'menu' && (await dotsBtn.getAttribute('aria-label')).startsWith('More actions'));
  await dotsBtn.click(); await page.waitForTimeout(250);
  check('click ⋯ → popup menu (not a modal)', (await page.locator('.popmenu').count()) === 1 && !(await page.evaluate(() => document.getElementById('dlg').open)));
  check('click ⋯ → panel NOT editable', (await page.locator('.sv-detail #e_q, .sv-detail #e_a, .sv-detail .ed').count()) === 0 && (await page.evaluate(() => editing)) === null);
  check('menu items', (await items()).join('|') === 'Edit question and answer|Edit tags|Move up|Move down|Copy question|Delete question', (await items()).join('|'));
  const box = await page.locator('.popmenu').boundingBox(), bb = await dotsBtn.boundingBox();
  check('menu anchored under ⋯ and on screen', box.y >= bb.y + bb.height && box.x + box.width <= 1440 && Math.abs(box.x + box.width - (bb.x + bb.width)) < 4);
  check('first item focused', await page.evaluate(() => document.activeElement.dataset.r === 'edit'));
  await page.keyboard.press('ArrowDown');
  check('arrow keys move focus', await page.evaluate(() => document.activeElement.dataset.r === 'tags'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  check('Esc closes, focus back on ⋯, still not editing', (await page.locator('.popmenu').count()) === 0 && await page.evaluate(() => document.activeElement.dataset.act === 'qmenu' && editing === null));
  await dotsBtn.click(); await page.waitForTimeout(200);
  await page.mouse.click(700, 120); await page.waitForTimeout(100);
  check('outside click closes, nothing changes', (await page.locator('.popmenu').count()) === 0 && (await order()) === 'q1,q2,q3');
  await dotsBtn.click(); await page.waitForTimeout(200); await dotsBtn.click(); await page.waitForTimeout(350);
  check('second click on ⋯ toggles menu closed', (await page.locator('.popmenu').count()) === 0);

  // Edit
  await dotsBtn.click(); await page.waitForTimeout(200);
  await page.locator('.popmenu [data-r="edit"]').click(); await page.waitForTimeout(200);
  check('Edit → editor in panel, answer focused', await page.locator('.sv-detail #e_q').isVisible() && await page.evaluate(() => document.activeElement.id === 'e_a'));
  await page.locator(dots).click(); await page.waitForTimeout(200);
  check('while editing, menu hides Edit entries', !(await items()).some(t => t.startsWith('Edit')), (await items()).join('|'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  await page.locator('.sv-detail [data-act="cancel"]').first().click(); await page.waitForTimeout(150);
  check('cancel leaves edit mode', (await page.locator('.sv-detail #e_q').count()) === 0);
  // Edit tags
  await page.locator(dots).click(); await page.waitForTimeout(200);
  await page.locator('.popmenu [data-r="tags"]').click(); await page.waitForTimeout(200);
  check('Edit tags → tags field focused', await page.evaluate(() => document.activeElement.id === 'e_t'));
  await page.locator('.sv-detail [data-act="cancel"]').first().click(); await page.waitForTimeout(150);
  // Move
  await page.locator(dots).click(); await page.waitForTimeout(200);
  await page.locator('.popmenu [data-r="down"]').click(); await page.waitForTimeout(200);
  check('Move down → q1,q3,q2', (await order()) === 'q1,q3,q2');
  await page.locator(dots).click(); await page.waitForTimeout(200);
  check('last question: no Move down', !(await items()).includes('Move down'));
  await page.locator('.popmenu [data-r="up"]').click(); await page.waitForTimeout(200);
  check('Move up → back to q1,q2,q3, row order matches', (await order()) === 'q1,q2,q3' && (await page.locator('.sv-row .sv-qt').allInnerTexts()).join() === 'Question q1,Question q2,Question q3');
  check('done/star stay with the question after moves', await page.evaluate(() => isDone('q2') && isRev('q2') && !isDone('q3')));
  // Copy
  await page.locator(dots).click(); await page.waitForTimeout(200);
  await page.locator('.popmenu [data-r="copy"]').click(); await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  check('Copy question → clipboard + toast', clip === 'Question q2' && (await page.locator('#toast').innerText()) === 'Question copied', String(clip));
  // Delete: cancel then confirm
  await page.locator(dots).click(); await page.waitForTimeout(200);
  await page.locator('.popmenu [data-r="del"]').click(); await page.waitForTimeout(200);
  check('Delete asks to confirm', await page.evaluate(() => document.getElementById('dlg').open));
  await page.locator('#dlg [data-r="no"]').click(); await page.waitForTimeout(150);
  check('cancel delete keeps question', (await order()) === 'q1,q2,q3');
  await page.locator(dots).click(); await page.waitForTimeout(200);
  await page.locator('.popmenu [data-r="del"]').click(); await page.waitForTimeout(200);
  await page.locator('#dlg [data-r="ok"]').click(); await page.waitForTimeout(250);
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')));
  check('confirm delete removes q2 and its tick/star', st.secs.s0.topics[0].items.map(i => i.id).join() === 'q1,q3' && !st.meta.done.q2 && !st.meta.rev.q2);
  check('panel no longer shows deleted question', !(await page.locator('.sv-detail h1').innerText().catch(() => '')).includes('q2'));

  // ---- Focus Mode uses the same menu ----
  await seed(1440, 900);
  await page.locator('[data-act="focus"]:visible').first().click(); await page.waitForTimeout(400);
  check('entered Focus Mode', await page.evaluate(() => document.body.classList.contains('focus')));
  const fdots = page.locator('.fm-icon-btn[data-act="qmenu"]').first();
  if (await fdots.count()) {
    await fdots.click(); await page.waitForTimeout(250);
    check('Focus Mode ⋯ → popup menu, not editable', (await page.locator('.popmenu').count()) === 1 && (await page.locator('#e_a').count()) === 0);
    await page.keyboard.press('Escape');
  } else check('Focus Mode ⋯ present', false);

  // ---- phone: same ⋯ opens a bottom sheet with the same choices ----
  await seed(390, 844);
  await page.locator('[data-act="focus"]:visible').first().click(); await page.waitForTimeout(400);
  check('phone: entered Focus Mode', await page.evaluate(() => document.body.classList.contains('focus')));
  const pdots = page.locator('.fm-icon-btn[data-act="qmenu"]:visible').first();
  if (await pdots.count()) {
    await pdots.click(); await page.waitForTimeout(250);
    await page.waitForTimeout(400);
    const sheetTxt = await page.locator('#dlg .sheet button').allInnerTexts();
    check('phone Focus sheet is read-only: 3 actions, no Move/Delete', sheetTxt.length === 3 && !sheetTxt.some(t => /^(Move|Delete)/.test(t)), sheetTxt.join('|'));
    void ('INFO e_a=' + await page.locator('#e_a').count() + ' dlgOpen=' + await page.evaluate(() => dlg.open) + ' btns=' + await page.locator('#dlg button').allInnerTexts().then(a => a.join('|')));
    await page.screenshot({ path: '/tmp/prep-tracker-shots/qm-phone.png' });
    check('phone ⋯ → action sheet, not the editor', sheetTxt.some(t => t.startsWith('Edit question and answer')) && (await page.locator('#e_a').count()) === 0, sheetTxt.join('|'));
    await page.keyboard.press('Escape');
  } else check('phone Focus Mode ⋯ visible', false);
  check('no h-overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `${res.length - f.length}/${res.length}\n` + res.join('\n');
}
