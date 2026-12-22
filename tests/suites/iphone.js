async page => {
  // iPhone-size screen with touch, in the iOS-style phone view: list screen with a large title, compose top right, tab bar (Notes · Today · Settings), note screen with a keyboard bar,
  // swipe left for Move and Trash, Move sheet instead of drag, folder and tag screens, habits by thumb, Aa sheet.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
  const ev = (fn, a) => P.evaluate(fn, a), wait = ms => P.waitForTimeout(ms);
  const scr = () => ev(() => document.body.dataset.screen);
  const fits = () => ev(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#side,#main>section:not([hidden])')].every(e => e.scrollWidth <= e.clientWidth + 1));
  const shown = sel => ev(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, sel);
  const swipe = sel => ev(s => { const r = document.querySelector(s), b = r.getBoundingClientRect(), y = b.top + 12;
    const send = (type, x) => { const t = new Touch({ identifier: 1, target: r, clientX: x, clientY: y }); r.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
    send('touchstart', 320); send('touchmove', 290); send('touchmove', 200); send('touchmove', 150); send('touchend', 150); }, sel);
  await P.clock.setFixedTime(new Date('2026-12-16T10:00:00'));
  await P.goto(BASE + 'manifest.webmanifest'); await ev(() => localStorage.clear()); await P.goto(BASE); await wait(600);
  try {
  // ---------- setup on a phone ----------
  check('setup fits the screen', (await scr()) === 'setup' && (await fits()));
  check('no bottom bar while setting up', !(await shown('#bar')));
  check('every field is at least 16px, so Safari does not zoom in', await ev(() => [...document.querySelectorAll('#setupP input:not([type=checkbox])')].every(i => parseFloat(getComputedStyle(i).fontSize) >= 16)));
  await P.locator('.su-row').nth(0).locator('.nm').fill('Workout'); await P.locator('.su-row').nth(0).locator('.by').fill('20:00'); await P.locator('.su-row').nth(0).locator('.mn').fill('10 push-ups');
  await P.tap('[data-act="setup-save"]'); await wait(400);

  // ---------- home: the list is the first screen ----------
  check('after setup the Notes list is shown', (await scr()) === 'home' && (await shown('#side')) && !(await shown('#main')));
  check('no top strip on a phone; the tab bar has Notes, Today with what is left, Settings; compose sits top right', !(await shown('#strip')) && (await ev(() => document.querySelector('#bar').innerText.replace(/\s+/g, ' ').trim())) === 'Notes Today 1 Settings' && (await shown('#side .m-new')), await ev(() => document.querySelector('#bar').innerText.replace(/\s+/g, ' ').trim()));
  check('bar targets are thumb sized', await ev(() => [...document.querySelectorAll('#bar .tb, #side .m-new')].every(e => e.getBoundingClientRect().height >= 44)));
  check('an empty Inbox invites writing', (await ev(() => document.querySelector('#side').innerText)).includes('Nothing waiting. Tap the pencil to write.'));

  // ---------- + opens a blank note ----------
  await P.tap('#side .m-new'); await wait(400);
  check('compose opens a blank note with the title ready', (await scr()) === 'note' && (await ev(() => document.activeElement.id)) === 'nTitle' && !(await shown('#bar')));
  await P.fill('#nTitle', 'Kafka, my version'); await P.fill('#nTake', 'A log many readers replay');
  await P.tap('.prose'); await wait(200);
  check('a formatting bar appears with the keyboard', await ev(() => document.querySelector('#fmt').classList.contains('on') && getComputedStyle(document.querySelector('#fmt')).display === 'flex'));
  await P.keyboard.type('Kafka is a log, not a queue.'); await P.keyboard.press('Enter');
  await P.tap('#fmt [data-fmt="h"]'); await P.keyboard.type('Why it scales'); await wait(600);
  check('H makes a heading and keeps the cursor in the note', await ev(() => !!document.querySelector('.prose h2') && document.querySelector('.prose h2').textContent === 'Why it scales' && ed.isFocused));
  check('note text is at least 16px, so Safari does not zoom', await ev(() => parseFloat(getComputedStyle(document.querySelector('.prose')).fontSize) >= 16 && parseFloat(getComputedStyle(document.querySelector('#nTitle')).fontSize) >= 16 && parseFloat(getComputedStyle(document.querySelector('#nTake')).fontSize) >= 16), await ev(() => getComputedStyle(document.querySelector('#nTake')).fontSize));
  await P.tap('#fmt [data-fmt="done"]'); await wait(300);
  check('Done puts the keyboard and its bar away', await ev(() => !ed.isFocused && !document.querySelector('#fmt').classList.contains('on')));
  check('the note screen fits', await fits());
  await P.tap('.nhead .back'); await wait(400);
  check('Back returns to the list, which shows title and takeaway', (await scr()) === 'home' && (await ev(() => document.querySelector('#side .sw .row').innerText.replace(/\s+/g, ' ').trim())) === 'Kafka, my version A log many readers replay 10:00');
  const id = await ev(() => live()[0].id);

  // ---------- swipe left: Move and Trash; the Move sheet replaces drag ----------
  await ev(() => { addFolder('System design'); addFolder('Java'); renderAll(); });
  await swipe('#side .sw .row'); await wait(300);
  check('swiping a note left shows Move and Trash', await ev(() => document.querySelector('#side .sw .row').style.transform === 'translateX(-132px)' && [...document.querySelectorAll('#side .sw-acts button')].map(b => b.textContent).join() === 'Move,Trash'));
  await P.tap('#side .sw-acts .a-move'); await wait(300);
  check('Move opens a sheet from the bottom', await ev(() => { const d = document.querySelector('#dlg'); return d.open && d.classList.contains('sheet') && Math.round(d.getBoundingClientRect().bottom) === innerHeight && d.getBoundingClientRect().width === innerWidth; }));
  const fid = await ev(() => folders()[0].id);
  await P.tap(`#dlg button[value="${fid}"]`); await wait(300);
  check('picking a folder files the note, with Undo', (await ev(i => D.notes[i].folder, id)) === fid && (await P.textContent('#toast')) === 'Moved to System designUndo');
  check('the toast sits above the bar', await ev(() => document.querySelector('#toast').getBoundingClientRect().bottom <= document.querySelector('#bar').getBoundingClientRect().top));

  // ---------- folder screen ----------
  await P.tap('#side a[href^="#/f/"]'); await wait(300);
  check('a folder opens as its own screen with its notes', (await scr()) === 'list' && (await ev(() => document.querySelector('#listP h1').textContent)) === 'System design' && (await ev(() => document.querySelectorAll('#listP .sw .row').length)) === 1 && (await shown('#bar')));
  await swipe('#listP .sw .row'); await wait(300); await P.tap('#listP .sw-acts .a-trash'); await wait(300);
  check('Trash from a swipe, with Undo', (await ev(i => D.notes[i].del > 0, id)) && (await P.textContent('#toast')) === 'Moved to TrashUndo');
  await P.tap('#toast [data-act="undo"]'); await wait(300);
  check('Undo brings it back', await ev(i => !D.notes[i].del, id));
  await P.tap('#listP a.back'); await wait(300);

  // ---------- note menu and tags as sheets ----------
  await P.tap('#side a[href^="#/f/"]'); await wait(300); await P.tap('#listP .sw .row'); await wait(400);
  await P.tap('#nMenu'); await wait(200);
  check('the note menu is a sheet too: note info, then Pin, Duplicate, Markdown, Move, tag, Aa, Trash', await ev(() => document.querySelector('#dlg').open && document.querySelector('#dlg').classList.contains('sheet') && !!document.querySelector('#dlg .m-info') && [...document.querySelectorAll('#dlg .row')].map(r => r.textContent.trim()).join('|') === 'Pin to top|Duplicate|Download as Markdown|Move to|Add tag|Text size and theme|Move to Trash'), await ev(() => [...document.querySelectorAll('#dlg .m-info, #dlg .row')].map(r => r.textContent.trim()).join('|')));
  await P.keyboard.press('Escape'); await wait(200);
  await P.tap('[data-act="tag-add"]'); await P.keyboard.type('resume'); await P.keyboard.press('Enter'); await wait(300);
  await P.tap('.nhead .back'); await wait(300); if ((await scr()) !== 'home') { await P.tap('#listP a.back'); await wait(300); }
  await P.tap('#side a[href="#/tag/resume"]'); await wait(300);
  check('a tag opens a list with takeaways', (await ev(() => document.querySelector('#listP .lrow').innerText.replace(/\s+/g, ' ').trim())) === 'Kafka, my version A log many readers replay' && (await fits()));
  await P.tap('#listP a.back'); await wait(300);

  // ---------- habits by thumb ----------
  await P.tap('#bar a.tb[href="#/today"]'); await wait(300);
  check('Today tab opens Today, which fits', (await scr()) === 'today' && (await fits()) && (await ev(() => document.querySelector('#bar .tb.on').textContent.startsWith('Today'))));
  // the 21-day grid spans the column and numbers its days; a phone shows a week a row (asked for by the owner)
  check('the 21-day grid: numbered days, a week a row, inside the screen, 8px corners, today ringed', await ev(() => { const c = [...document.querySelectorAll('.chain i')], tops = [...new Set(c.map(i => Math.round(i.getBoundingClientRect().top)))];
    return c.length === 21 && c.map(i => i.textContent).join() === Array.from({ length: 21 }, (_, k) => k + 1).join() && tops.length === 3 && c.every(i => { const r = i.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && getComputedStyle(i).borderTopLeftRadius === '8px'; }) && c[0].hasAttribute('data-t') && document.querySelectorAll('.chain i[data-t]').length === 1; }),
    await ev(() => [...document.querySelectorAll('.chain i')].map(i => i.textContent + '@' + Math.round(i.getBoundingClientRect().top)).join(' ')));
  check('habit rows are thumb sized, with round ticks', await ev(() => { const b = document.querySelector('.hb'); return b.getBoundingClientRect().height >= 44 && document.querySelector('.hb .bx').getBoundingClientRect().width >= 26 && getComputedStyle(document.querySelector('.hb .bx')).borderTopLeftRadius === '50%'; }));
  await P.tap('.hb'); await wait(300);
  check('a tap ticks, and the badge on the bar goes', (await ev(() => complete(today()))) && !(await ev(() => !!document.querySelector('#bar .bdg'))));
  await P.tap('#bar a.tb:first-child'); await wait(300);
  check('Notes tab goes back to the list', (await scr()) === 'home');

  // ---------- Aa sheet ----------
  check('the list header: sync state and compose, the large title, a search field', (await ev(() => document.querySelector('#side .m-head').innerText.replace(/\s+/g, ' ').trim())) === 'Sync off Notes Search' && (await ev(() => { const c = getComputedStyle(document.querySelector('#side .m-head h1')); return c.fontSize + ' | ' + c.fontWeight; })) === '34px | 700');
  await P.tap('#side .sw .row, #side a[href^="#/f/"]'); await wait(300); if ((await scr()) === 'list') { await P.tap('#listP .sw .row'); await wait(300); }
  await P.tap('#nMenu'); await wait(200); await P.tap('#dlg button[value="aa"]'); await wait(300);
  check('Aa opens a sheet with four sizes and six themes', await ev(() => document.querySelector('#dlg').open && document.querySelector('#dlg').classList.contains('sheet') && [...document.querySelectorAll('#dlg .seg:not(.two) button')].map(b => b.textContent + ':' + b.getAttribute('aria-label')).join() === 'A:Small,A:Medium,A:Large,A:Extra large' && [...document.querySelectorAll('#dlg .seg.two button')].map(b => b.textContent).join() === 'Night,Sand,Parchment,Dark ink,Paper,Auto' && [...document.querySelectorAll('#dlg .seg button')].every(b => b.getBoundingClientRect().height >= 44)),
    await ev(() => [...document.querySelectorAll('#dlg .seg button')].map(b => b.textContent + ':' + Math.round(b.getBoundingClientRect().height)).join()));
  await P.tap('#dlg [data-act="fs"][data-v="xl"]'); await P.tap('#dlg [data-act="theme"][data-v="ink"]'); await wait(200);
  check('size and theme apply at once', (await ev(() => getComputedStyle(document.documentElement).getPropertyValue('--fs').trim())) === '21px' && (await ev(() => document.documentElement.dataset.theme)) === 'ink' && (await ev(() => document.querySelector('#dlg [data-v="xl"]').getAttribute('aria-pressed'))) === 'true');
  check('a phone keeps its own size and theme; the wide screen ones stay as they were', await ev(() => ui.m.fs === 'xl' && ui.m.theme === 'ink' && ui.fs !== 'xl' && ui.theme !== 'ink'), await ev(() => JSON.stringify({ m: ui.m, fs: ui.fs, theme: ui.theme })));
  await P.keyboard.press('Escape'); await wait(200);
  check('on a phone the smallest size is 16px', await ev(() => { ui.m.fs = 's'; applyUi(); return getComputedStyle(document.documentElement).getPropertyValue('--fs').trim(); }) === '16px');
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 240)); }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
