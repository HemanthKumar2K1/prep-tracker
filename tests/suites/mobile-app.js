async page => {
  // App-style mobile view: phones and upright tablets get their own screens (home → chapter → note), bottom tabs,
  // FAB, search, More, swipe back, and it can be switched off in Settings. Landscape tablets keep the split view.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const mk = async (vp, u) => {
    const ctx = await browser.newContext({ viewport: vp, isMobile: vp.width < 1000, hasTouch: true }); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(500);
    await P.evaluate(() => { const it = (id, q, n, tags) => Object.assign({ id, q, a: '', tags: tags || [] }, n ? { n } : {});
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Core', subs: [{ id: 'u1', name: 'Beans' }], items: [it('a', 'What is a bean?', 'A managed **object**', ['must']), Object.assign(it('b', '@Component'), { sub: 'u1' })] }, { id: 't2', name: 'Web', items: [it('c', 'What is MVC?')] }] };
      S.secs.ja = { id: 'ja', name: 'Java', u: 1, topics: [{ id: 't3', name: 'Collections', items: [it('d', 'HashMap resize')] }] };
      S.meta.order = ['sb', 'ja']; S.meta.known = ['sb', 'ja']; S.dirty = {}; persistLocal(); ui.mScr = 'home'; ui.mt = 'notes'; saveUi(); go('sec-sb'); });
    await P.waitForTimeout(400); return { ctx, P };
  };
  const ov = P => P.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const tgt = (P, s) => P.evaluate(x => [...document.querySelectorAll(x)].filter(e => e.offsetParent).every(e => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }), s);
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true });
    check('phone: own view, desktop header hidden', await P.evaluate(() => document.body.classList.contains('mob') && getComputedStyle(document.querySelector('.wrap>header.top')).display === 'none'));
    check('phone: bottom tabs Notes, Plans, Habits, Revise, More', (await P.locator('#mobTabs .mob-tab span').allInnerTexts()).map(t => t.trim()).join() === 'Notes,Plans,Habits,Revise,More');
    check('phone: home lists chapters as big cards with counts', (await P.locator('.mob-ch').count()) === 2 && /2 topics · 3 notes/.test(await P.textContent('.mob-ch[data-id="sb"]')));
    check('phone: tabs, cards and FAB are touch-sized', await tgt(P, '.mob-tab, .mob-ch, .mob-fab, .mob-card'));
    await P.click('.mob-ch[data-id="sb"]'); await P.waitForTimeout(350);
    check('chapter screen: back to Chapters + title', /Chapters/.test(await P.textContent('.mob-back')) && (await P.textContent('.mob-title')) === 'Spring Boot');
    check('chapter screen: topics with note counts, subtopic heading, chips', (await P.locator('.mob-topic').count()) === 2 && (await P.locator('.mob-tc').first().innerText()) === '2' && (await P.locator('.mob-chips .chip').count()) >= 3);
    const open = await P.locator('.mob-tt[aria-expanded="true"]').count();
    if (!open) { await P.click('.mob-topic[data-tid="t1"] .mob-tt'); await P.waitForTimeout(300); }
    check('chapter screen: rows show title, preview and tags', /What is a bean\?/.test(await P.textContent('#it-a')) && /A managed object/.test(await P.textContent('#it-a .mob-qp')) && (await P.locator('#it-a .tag').count()) === 1);
    check('chapter screen: subtopic shown inside the topic', (await P.locator('.mob-topic[data-tid="t1"] .sub-h').count()) === 1);
    check('rows and star are touch-sized', await tgt(P, '.mob-q, .mob-star'));
    await P.click('#it-a .mob-star'); await P.waitForTimeout(300);
    check('star a note from the list', await P.evaluate(() => isRev('a')));
    await P.click('.mob-chips [data-f="flag"]'); await P.waitForTimeout(300);
    check('Starred chip filters', (await P.locator('.mob-row').count()) === 1);
    await P.click('.mob-chips [data-f="all"]'); await P.waitForTimeout(300);
    // note screen
    await P.click('#it-a .mob-q'); await P.waitForTimeout(400);
    check('note screen: full-screen note with back to its topic', (await P.locator('.mob-note .fm-main').count()) === 1 && /Core/.test(await P.textContent('.mob-back')) && (await P.locator('.mob-chs, .mob-topic').count()) === 0);
    check('note screen: opens on Learn with the mastery bar; the editor waits in Notes', (await P.getAttribute('.mob-note .fm-tab[aria-selected="true"]', 'data-tab')) === 'learn' && (await P.locator('.mob-note .fm-mastery .fm-ms').count()) === 5 && (await P.locator('.mob-note textarea').count()) === 0);
    await P.click('.mob-note .fm-tab[data-tab="notes"]'); await P.waitForTimeout(250);
    await P.click('.mob-note .fm-view, .mob-note [data-act="fm-edit"]').catch(() => {}); await P.waitForTimeout(250);
    const ta = P.locator('.mob-note textarea.fm-text');
    if (await ta.count() && await ta.isVisible()) { await ta.fill('Edited on the phone'); await P.waitForTimeout(400); }
    else { await P.evaluate(() => { const t = document.querySelector('.mob-note textarea'); t.value = 'Edited on the phone'; t.dispatchEvent(new Event('input', { bubbles: true })); }); await P.waitForTimeout(400); }
    check('note screen: typing saves the note', await P.evaluate(() => findItem('a').i.n === 'Edited on the phone'));
    check('note screen: editor text is 16px (no iOS zoom)', (await P.evaluate(() => getComputedStyle(document.querySelector('.mob-note textarea')).fontSize)) === '16px');
    await P.click('.mob-note [data-act="focus-next"]'); await P.waitForTimeout(350);
    check('note screen: next goes to the next note', await P.evaluate(() => ui.focusItem === 'b'));
    await P.click('.mob-back'); await P.waitForTimeout(300);
    check('back from note returns to the chapter', (await P.locator('.mob-topic').count()) === 2);
    // swipe back
    await P.evaluate(() => { const fire = (type, x) => document.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: document.body, clientX: x, clientY: 300 })], changedTouches: [new Touch({ identifier: 1, target: document.body, clientX: x, clientY: 300 })] })); fire('touchstart', 8); fire('touchend', 160); });
    await P.waitForTimeout(350);
    check('swipe from the left edge goes back to Chapters', (await P.locator('.mob-ch').count()) === 2);
    // FAB on home
    await P.click('.mob-fab'); await P.waitForTimeout(300);
    check('FAB opens a Create sheet', /New chapter/.test(await P.textContent('#dlg')) && /New note/.test(await P.textContent('#dlg')));
    await P.locator('#dlg').getByText('New chapter').click(); await P.waitForTimeout(300);
    await P.fill('#dlg input', 'Kafka'); await P.click('#dlg .btn.pri'); await P.waitForTimeout(450);
    check('new chapter opens its chapter screen', (await P.textContent('.mob-title')) === 'Kafka' && /This chapter is empty/.test(await P.textContent('#main')));
    // read topic
    await P.click('.mob-back'); await P.waitForTimeout(250); await P.click('.mob-ch[data-id="sb"]'); await P.waitForTimeout(300);
    await P.click('.mob-topic[data-tid="t2"] [data-act="readtopic"]'); await P.waitForTimeout(350);
    check('Read topic opens full screen with back', (await P.locator('.mob-read .rd').count()) === 1 && (await P.textContent('.mob-title')) === 'Web');
    await P.click('.mob-back'); await P.waitForTimeout(300);
    check('…back closes read', await P.evaluate(() => !ui.readT) && (await P.locator('.mob-topic').count()) === 2);
    // search
    await P.click('.mob-tab[data-t="notes"]'); await P.waitForTimeout(300);
    await P.click('.mob-bar [data-t="search"]'); await P.waitForTimeout(300);
    check('Search icon in the Notes header focuses the field', await P.evaluate(() => document.activeElement && document.activeElement.id === 'q'));
    await P.keyboard.type('hashmap'); await P.waitForTimeout(500);
    check('search finds notes across chapters, keeps typing focus', /HashMap resize/.test(await P.textContent('#mobRes')) && /Java/.test(await P.textContent('#mobRes .mob-crumb')) && await P.evaluate(() => document.activeElement.id === 'q'));
    await P.click('#mobRes .mob-q'); await P.waitForTimeout(400);
    check('tap a result opens that note', await P.evaluate(() => ui.focusItem === 'd' && route().id === 'ja') && (await P.locator('.mob-note').count()) === 1 && (await P.getAttribute('.mob-tab[data-t="notes"]', 'aria-current')) === 'page');
    // revise + more
    await P.click('.mob-tab[data-t="revise"]'); await P.waitForTimeout(400);
    check('Revise tab shows Revise', await P.evaluate(() => route().v === 'revise') && (await P.getAttribute('.mob-tab[data-t="revise"]', 'aria-current')) === 'page');
    await P.click('.mob-tab[data-t="more"]'); await P.waitForTimeout(300);
    check('More: Settings, Storage, Rename, sample', /Settings[\s\S]*Storage & sync[\s\S]*Rename the app[\s\S]*sample chapter/.test(await P.textContent('#main')));
    await P.click('.mob-card[data-act="mrename"]'); await P.waitForTimeout(250); await P.fill('#dlg input', 'My Notes'); await P.click('#dlg .btn.pri'); await P.waitForTimeout(300);
    check('rename the app from More', await P.evaluate(() => appTitle() === 'My Notes'));
    await P.click('.mob-card[data-v="data"]'); await P.waitForTimeout(400);
    check('Storage opens with back to More', await P.evaluate(() => route().v === 'data') && /More/.test(await P.textContent('.mob-back')));
    await P.click('.mob-back'); await P.waitForTimeout(300);
    check('…back returns to More', /Rename the app/.test(await P.textContent('#main')));
    await P.click('.mob-card[data-act="display"]'); await P.waitForTimeout(300);
    check('Settings has the App-style mobile view switch (on)', await P.evaluate(() => !!document.querySelector('#dlg input[data-r="mobapp"]')?.checked));
    await P.locator('#dlg input[data-r="mobapp"] + .track').click(); await P.waitForTimeout(400); await P.click('#dlg .btn[data-r="done"]'); await P.waitForTimeout(400);
    check('switch off → classic phone layout', await P.evaluate(() => !document.body.classList.contains('mob') && !document.querySelector('#mobTabs') && getComputedStyle(document.querySelector('.wrap>header.top')).display !== 'none'));
    check('phone: no overflow', (await ov(P)) <= 0);
    check('data saved, nothing lost', await P.evaluate(() => { const d = JSON.parse(localStorage.getItem('prep-tracker-v1')); return d.secs.sb.topics[0].items.length === 2 && d.secs.sb.topics[0].items[0].n === 'Edited on the phone' && !!Object.values(d.secs).find(x => x.name === 'Kafka'); }));
    await ctx.close(); }
  // dark theme + tracking mode on phone
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook-dark' });
    await P.click('.mob-ch[data-id="sb"]'); await P.waitForTimeout(300);
    if (!(await P.locator('#it-a').count())) { await P.click('.mob-topic[data-tid="t1"] .mob-tt'); await P.waitForTimeout(300); }
    await P.click('#it-a .mob-ck'); await P.waitForTimeout(300);
    check('tracking mode: tick a note done from the list', await P.evaluate(() => isDone('a')) && (await P.locator('#it-a.done').count()) === 1);
    check('dark theme: no overflow', (await ov(P)) <= 0);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/mobile-app-dark.png' });
    await ctx.close(); }
  // tablets
  { const { ctx, P } = await mk({ width: 820, height: 1180 }, { theme: 'notebook', hideProg: true });
    check('tablet portrait: app-style view, two-column chapter grid', await P.evaluate(() => document.body.classList.contains('mob') && getComputedStyle(document.querySelector('.mob-chs')).gridTemplateColumns.split(' ').length === 2));
    check('tablet portrait: no overflow', (await ov(P)) <= 0);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/mobile-app-tablet.png' });
    await P.setViewportSize({ width: 1180, height: 820 }); await P.waitForTimeout(500);
    check('tablet landscape: split view, no bottom tabs', await P.evaluate(() => !document.body.classList.contains('mob') && !document.querySelector('#mobTabs') && !!document.querySelector('.sv')));
    await ctx.close(); }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
