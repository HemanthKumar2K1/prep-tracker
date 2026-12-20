async page => {
  // The 27 screens of the V6 design reference (14 wide, 13 iPhone), one by one: the exact words, parts, colours and
  // sizes each must show, then the same layout rules on every screen (nothing off screen, cut off or touching a
  // button's edge; things on one line share a centre; list rows share an edge; 24px targets on a wide screen, 44px
  // and 16px fields on a phone; no page or console errors). A screenshot of each is saved.
  const BASE = 'http://localhost:8765/', SHOTS = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const seed = mode => {
    localStorage.clear(); if (mode === 'empty') return;
    if (mode === 'old') { localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { order: ['s'], known: [] }, dirty: {}, secs: { s: { id: 's', name: 'Kafka', u: 9, topics: [{ id: 't', name: 'Basics', items: [{ id: 'q', q: 'Kafka, my version', a: '', n: 'A log, not a queue' }] }] } } })); return; }
    const t = Date.now(), k = d => { const x = new Date(t - d * 864e5 - 3 * 36e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const span = { main: 5, miss: 7, restart: 6, d21: 20 }[mode], missed = { main: [2], miss: [1], restart: [2, 1], d21: [14] }[mode];
    const hs = [{ id: 'h1', name: 'Solve 2 problems', by: '09:00', where: '', min: '1 easy problem', auto: 0, from: k(span) }, { id: 'h2', name: 'Write one note', by: '21:00', where: '', min: '3 lines', auto: 3, from: k(span) }, { id: 'h3', name: 'Workout', by: '20:00', where: 'terrace', min: '10 push-ups', auto: 0, from: k(span) }];
    const days = {}; for (let d = span; d >= 1; d--) if (!missed.includes(d)) days[k(d)] = { t: { h1: t, h2: t, h3: t }, w: 4, u: t };
    if (mode === 'main') days[k(0)] = { t: { h1: new Date(new Date(t).setHours(8, 40, 0, 0)).getTime() }, w: 1, u: t };
    const n = (id, title, take, body, tags, folder, c) => ({ id, title, take, body, tags, folder, c: t - c, u: t - c, del: 0 });
    const D = { v: 2, mig: 1, folders: { f1: { id: 'f1', name: 'System design', o: 1, u: 1, del: 0 }, f2: { id: 'f2', name: 'Java', o: 2, u: 1, del: 0 } },
      habits: { list: hs, start: k(span), base: { r: 1, b: 9 }, m21: '', u: t }, days,
      notes: { a: n('a', 'Kafka, my version', 'A log that many readers replay at their own pace.', 'Kafka is a log, not a queue. Consumers remember their own offset.\n\n## Why it scales\n\nA topic is split into partitions, each with one leader.\n\n```\nproducer.send(topic, key, value)\n```', ['resume'], 'f1', 1e5),
        b: n('b', 'Rate limiter I built', 'Token bucket: refill rate is the real limit.', 'Token bucket keeps a burst allowance.', ['resume'], 'f1', 2e5), c: n('c', 'CAP, plainly', '', 'Pick two is the wrong way to say it.', ['weak'], 'f1', 3e5),
        d: n('d', 'Thread pools in my project', '', 'We sized the pool from the queue wait time.', ['resume'], 'f2', 4e5), e: n('e', 'GC basics', '', 'Young and old generations.', ['weak'], 'f2', 5e5),
        f: n('f', '', '', 'Untitled', [], null, 2 * 864e5) } };
    localStorage.setItem('prep-notes-v2', JSON.stringify(D)); localStorage.setItem('prep-notes-ui-v1', JSON.stringify({ v6: 1, theme: 'parchment', seen: mode === 'restart' ? '' : k(0), ack: mode === 'restart' ? '' : k(0), open: { f1: 1 }, last: 'a' }));
  };
  const open = async (mob, mode, iso = '2026-12-16T19:10:00') => {
    const ctx = await browser.newContext(mob ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, colorScheme: 'light' } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: 'light' });
    const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e))); P.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push('console: ' + m.text()); });
    await P.clock.setFixedTime(new Date(iso)); await P.goto(BASE + 'manifest.webmanifest'); await P.evaluate(seed, mode); await P.goto(BASE); await P.waitForTimeout(600);   // seeded on a page that does not start the app
    P.T = sel => P.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; }, sel);
    P.all = sel => P.evaluate(s => [...document.querySelectorAll(s)].map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | '), sel);
    P.css = (sel, props) => P.evaluate(([s, ps]) => { const e = document.querySelector(s); if (!e) return 'missing ' + s; const c = getComputedStyle(e), r = e.getBoundingClientRect(); return ps.map(p => p === 'w' ? Math.round(r.width * 2) / 2 : p === 'h' ? Math.round(r.height) : c[p]).join(' | '); }, [sel, props]);
    P.shown = sel => P.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, sel);
    P.go = async h => { await P.evaluate(x => { location.hash = x; }, h); await P.waitForTimeout(400); };
    return P;
  };
  // the same layout rules for every screen
  const layout = (P, mob) => P.evaluate(mob => {
    const out = [], vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' && r.bottom > 1 && r.top < innerHeight - 1; };
    const name = e => (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : e.id || e.tagName) + ' "' + (e.textContent || e.placeholder || '').trim().slice(0, 18) + '"';
    if (document.documentElement.scrollWidth > innerWidth) out.push('page wider than the screen');
    const top = document.querySelector('#dlg[open]') ? [document.querySelector('#dlg')] : [...document.querySelectorAll('#strip,#side,#main>section:not([hidden]),#aaDock,#bar,#fmt.on,#pop:not([hidden]),#toast.on')].filter(vis);
    top.forEach(sc => {
      if (sc.scrollWidth > sc.clientWidth + 1) out.push((sc.id || 'area') + ' scrolls sideways');
      sc.querySelectorAll('button,a,textarea,input:not([type=checkbox]):not([type=file])').forEach(e => {
        if (!vis(e) || (e.tagName === 'A' && e.closest('p'))) return; const r = e.getBoundingClientRect();   // a link inside a sentence is exempt
        if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push('off screen: ' + name(e));
        // tags are small on purpose; title, takeaway and a habit's name are text lines; Aa has a larger clickable area than its box
        const chip = e.closest('.chip') || e.classList.contains('chip'), line = e.matches('#nTitle,#nTake,.su-row .nm'), aa = !mob && e.classList.contains('s-aa'), min = mob ? (chip ? 22 : line ? 22 : 44) : (chip ? 14 : line || aa ? 18 : 24);
        if (r.height < min - 0.5 || (e.tagName === 'BUTTON' && r.width < min - 0.5)) out.push('small target ' + Math.round(r.width) + '×' + Math.round(r.height) + ': ' + name(e));
        if (mob && e.tagName === 'INPUT' && parseFloat(getComputedStyle(e).fontSize) < 16) out.push('field under 16px: ' + name(e));
      });
      sc.querySelectorAll('.t,.t2,h1:not(.sr),h2,.mt,.sub,.s-late,.btn,.meta,.n,.note-b,.seg button,textarea,.hb b').forEach(e => { if (!vis(e)) return; const s = getComputedStyle(e); if ((e.scrollWidth > e.clientWidth + 1 || (e.tagName === 'TEXTAREA' && e.scrollHeight > e.clientHeight + 1)) && s.textOverflow !== 'ellipsis' && s.display !== 'inline') out.push('text cut off: ' + name(e)); });
      sc.querySelectorAll('.seg button,.btn').forEach(e => { if (!vis(e)) return; const r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), b = e.getBoundingClientRect(); if (t.left < b.left + 3 || t.right > b.right - 3) out.push('label touches the edge: ' + name(e)); });
    });
    document.querySelectorAll('#strip,#bar,.row,.hb,.t-foot,.nhead,.lrow,.m-head,.t-new,.chip,.newnote').forEach(line => {
      if (!vis(line) || getComputedStyle(line).alignItems !== 'center') return; const kids = [...line.children].filter(vis).map(k => k.getBoundingClientRect()); if (kids.length < 2) return;
      if (kids.some(a => kids.some(b => a.top >= b.bottom - 1))) return;   // wrapped onto two rows
      const mid = kids.map(r => (r.top + r.bottom) / 2), d = Math.max(...mid) - Math.min(...mid); if (d > 1.5) out.push('off centre by ' + d.toFixed(1) + 'px in ' + name(line));
    });
    [['#side .row:not(.in)', 'list rows'], ['#side .row.in', 'filed rows'], ...(mob ? [] : [['#side .row .n', 'counts', 'right']]), ['.lrow', 'rows'], ['#todayP .hb:not(.next)', 'habit rows'], ['#nTitle,#nTake,#nTags,.prose', 'note column'], ['.su-row .nm', 'setup rows']].forEach(([sel, what, side]) => {
      const xs = [...document.querySelectorAll(sel)].filter(vis).map(e => Math.round(e.getBoundingClientRect()[side || 'left'] * 2) / 2); if (new Set(xs).size > 1) out.push(what + ' not on one ' + (side || 'left') + ' edge: ' + [...new Set(xs)].join(', '));
    });
    return out;
  }, mob);
  const done = async (id, P, mob) => {
    const bad = await layout(P, mob); check(id + ' · layout', bad.length === 0, bad.slice(0, 6).join(' ; '));
    await P.screenshot({ path: SHOTS + 'v6-' + id.split(' ')[0].toLowerCase() + '.png' }); await P.context().close();
  };
  const GREEN = 'rgb(0, 108, 16)', FILL = 'rgb(16, 161, 34)', WHITE = 'rgb(255, 255, 255)', INK = 'rgb(26, 26, 26)', GREY = 'rgb(102, 102, 102)', MUTED = 'rgb(135, 135, 135)';
  try {
  // =============================== wide screen ===============================
  let P = await open(false, 'old');
  check('W0 backup · the reference\'s words, one main button, a quiet way to skip', (await P.T('#dlg h2')) === 'Back up before simplifying' && (await P.T('#dlg p')) === 'Study, Revision, Interview, Resources and Plans go away. Your notes stay and chapters become folders.' && (await P.T('#dlg .btn.pri')) === 'Download backup and continue' && (await P.T('#dlg .lnk')) === 'Continue without a backup' && (await P.evaluate(() => document.querySelectorAll('#dlg .btn').length)) === 1);
  check('W0 backup · a 350px card, 12px corners, 20px 24px inside, on a plain page (Sand, the light default)', (await P.css('#dlg', ['w', 'borderTopLeftRadius', 'paddingTop', 'paddingLeft', 'backgroundColor'])) === '350 | 12px | 20px | 24px | rgb(239, 232, 224)' && (await P.evaluate(() => getComputedStyle(document.querySelector('#dlg'), '::backdrop').backgroundColor)) === 'rgb(227, 217, 207)');
  check('W0 backup · no focus ring lands on a button or link', (await P.evaluate(() => document.activeElement.id)) === 'dlg');
  await done('W0 backup', P, false);

  P = await open(false, 'empty');
  check('W1 first run · heading, four columns, three rows, Start day 1, and a way to the notes without habits', (await P.T('#setupP .su-top')) === 'Pick 3 habits for the next 21 days Small beats ambitious' && (await P.all('.su-grid .hd')) === 'Habit | By | Where | Bad-day minimum' && (await P.evaluate(() => document.querySelectorAll('.su-row').length + ':' + document.querySelectorAll('.su-row input').length)) === '3:12' && (await P.T('#setupP .su-foot')) === 'Start day 1 Day ends 03:00 · editing later restarts the chain Not now, open notes');
  check('W1 first run · a page of its own (no strip, no list); 64px time column; fields 13px, 5px 10px, 8px corners', !(await P.shown('#strip')) && !(await P.shown('#side')) && (await P.evaluate(() => getComputedStyle(document.querySelector('.su-row')).gridTemplateColumns.split(' ')[1])) === '64px' && (await P.css('.su-row input', ['fontSize', 'paddingTop', 'paddingLeft', 'borderTopLeftRadius', 'h'])) === '13px | 5px | 10px | 8px | 28');
  check('W1 first run · the examples are 9:00, 21:00, 20:00', (await P.evaluate(() => [...document.querySelectorAll('.su-row .by')].map(i => i.placeholder).join())) === '9:00,21:00,20:00');
  await done('W1 first-run', P, false);

  P = await open(false, 'main'); await P.click('#strip .s-day'); await P.waitForTimeout(300);
  check('W2 today · a page of its own: day, date, counters', (await P.T('#todayP .t-head')) === 'Day 6 of 21 Wed 16 Dec · ends 03:00 Restarts 1 · Best chain 9' && !(await P.shown('#strip')) && !(await P.shown('#side')), await P.T('#todayP .t-head'));
  check('W2 today · chain: 21 squares of 22px, done green, missed red ×, today outlined', (await P.evaluate(() => { const c = [...document.querySelectorAll('.chain i')]; return c.length + ':' + c.filter(i => i.className === 'done').length + ':' + c[3].className + c[3].textContent + ':' + c[5].className; })) === '21:4:miss×:today' && (await P.css('.chain i.done', ['w', 'h', 'backgroundColor', 'color', 'borderTopLeftRadius', 'fontSize'])) === '22 | 22 | ' + FILL + ' | ' + WHITE + ' | 4px | 11px' && (await P.css('.chain i.today', ['borderTopWidth', 'borderTopColor', 'fontWeight'])) === '2px | ' + GREEN + ' | 500');
  check('W2 today · next habit big (18px, 500) in a hairline card; progress; done time only', (await P.T('.hb.next')) === 'Workout Next · by 20:00 · terrace · minimum 10 push-ups' && (await P.css('.hb.next .nm b', ['fontSize', 'fontWeight'])) === '18px | 500' && (await P.css('.hb.next', ['paddingTop', 'paddingLeft', 'borderTopLeftRadius', 'h'])) === '12px | 14px | 8px | 65' && (await P.T('.hb[data-id="h2"]')) === 'Write one note 1 of 3 lines · ticks itself' && (await P.T('.hb.ok')) === 'Solve 2 problems 8:40', (await P.css('.hb.next', ['paddingTop', 'paddingLeft', 'borderTopLeftRadius', 'h'])) + ' / ' + (await P.T('.hb.next')));
  check('W2 today · rows 14px, 38px tall, 16px boxes; done row grey and struck', (await P.css('.hb:not(.next)', ['fontSize', 'h'])) === '14px | 38' && (await P.css('.hb:not(.next) .bx', ['w', 'h', 'borderTopLeftRadius'])) === '16 | 16 | 4px' && (await P.css('.hb.ok', ['color'])) === MUTED && (await P.css('.hb.ok .bx', ['backgroundColor'])) === FILL && (await P.css('.hb.ok .nm b', ['textDecorationLine'])) === 'line-through');
  check('W2 today · Open notes with Esc, Edit habits', (await P.T('#todayP .t-foot')) === 'Open notes Esc Edit habits' && (await P.css('.t-foot .btn', ['fontSize', 'paddingTop', 'paddingLeft', 'h'])) === '13px | 7px | 14px | 32');
  await done('W2 today', P, false);

  P = await open(false, 'main'); await P.evaluate(() => setSync('synced')); await P.click('.prose'); await P.keyboard.press('Meta+ArrowDown'); await P.keyboard.type('!'); await P.waitForTimeout(600); await P.click('#nMenu'); await P.waitForTimeout(150);
  check('W3 notes · strip: Day 6 (500), 1 of 3, three shaped icons, Synced, Aa', (await P.T('#strip')) === 'Day 6 1 of 3 Synced Aa' && (await P.evaluate(() => [...document.querySelectorAll('#strip .s-h')].map(b => b.getAttribute('aria-label')).join('|'))) === 'Solve 2 problems: done|Write one note: not done|Workout: not done' && (await P.css('#strip', ['fontSize', 'paddingTop', 'paddingLeft', 'h', 'backgroundColor'])) === '13px | 8px | 12px | 38 | ' + WHITE && (await P.css('.s-day', ['fontWeight'])) === '500' && (await P.css('#strip .s-h.ok', ['color'])) === GREEN && (await P.css('#strip .s-aa', ['fontSize', 'paddingLeft', 'h'])) === '12px | 8px | 21', (await P.T('#strip')) + ' / ' + (await P.css('#strip', ['fontSize', 'paddingTop', 'paddingLeft', 'h', 'backgroundColor'])) + ' / ' + (await P.css('#strip .s-aa', ['fontSize', 'paddingLeft', 'h'])));
  check('W3 notes · sidebar words: New note ⌥N, Inbox, open folder with its notes, counts, New folder, Tags, Trash', (await P.T('#side')) === 'New note ⌥N Inbox · not filed yet Untitled Folders System design 3 Kafka, my version Rate limiter I built CAP, plainly Java 2 New folder Tags resume 3 weak 2 Trash', await P.T('#side'));
  check('W3 notes · sidebar sizes: 190px wide, 10px 8px inside, 13px rows 26px tall, 12px captions, filed notes indented 28px', (await P.css('#side', ['w', 'paddingTop', 'paddingLeft'])) === '190 | 10px | 8px' && (await P.css('#side a.row:not(.in)', ['fontSize', 'h', 'paddingLeft', 'color'])) === '13px | 26 | 8px | ' + GREY && (await P.css('#side .cap', ['fontSize', 'color'])) === '12px | ' + MUTED && (await P.css('#side .row.in', ['paddingLeft'])) === '28px' && (await P.css('.newnote', ['h', 'paddingLeft', 'borderTopLeftRadius'])) === '32 | 10px | 8px');
  check('W3 notes · the open note is a wash of its folder block\'s text colour, with that text, in medium weight', await P.evaluate(() => { const r = document.querySelector('#side .fg .row.sel'), c = getComputedStyle(r), g = getComputedStyle(r.closest('.fg.own')); return /^color\(srgb .* \/ 0\.2\)$/.test(c.backgroundColor) && c.color === g.color && c.fontWeight === '500'; }));
  check('W3 notes · title 22px 500, takeaway 14px grey with a green bar, tag blue, + tag grey, Saved beside them', (await P.inputValue('#nTitle')) === 'Kafka, my version' && (await P.css('#nTitle', ['fontSize', 'fontWeight'])) === '22px | 500' && (await P.css('#nTake', ['fontSize', 'color', 'borderLeftWidth', 'borderLeftColor', 'paddingLeft'])) === '14px | ' + GREY + ' | 2px | ' + FILL + ' | 12px' && (await P.css('#nTags .chip', ['backgroundColor', 'color', 'fontSize', 'h'])) === 'rgb(229, 239, 251) | rgb(23, 87, 172) | 12px | 19' && (await P.css('#nTags .chip.add', ['backgroundColor', 'color'])) === 'rgba(11, 11, 11, 0.05) | ' + GREY && (await P.T('#nTags')) === 'resume + tag Saved');
  check('W3 notes · note text 16px on 1.7, on a white page', (await P.css('.prose', ['fontSize', 'lineHeight'])) === '16px | 27.2px' && (await P.css('#main', ['backgroundColor'])) === WHITE && (await P.css('.col', ['paddingTop', 'paddingLeft'])) === '24px | 28px');
  check('W3 notes · menu: Move to…, Add tag, Move to Trash (red)', (await P.all('#pop .row')) === 'Move to… | Add tag | Move to Trash' && (await P.css('#pop .row.dng', ['color'])) === 'rgb(164, 37, 40)' && (await P.css('#pop', ['borderTopLeftRadius', 'boxShadow'])) === '8px | none');
  await P.click('#pop [data-pop="tag"]'); await P.waitForTimeout(150);
  check('W3 notes · Add tag from the menu opens the tag field', (await P.evaluate(() => document.activeElement.id)) === 'tagIn');
  await P.keyboard.press('Escape'); await P.click('#nMenu'); await P.waitForTimeout(150);
  await done('W3 notes', P, false);

  P = await open(false, 'main', '2026-12-16T21:10:00'); await P.go('#/n/a');
  check('W4 strip · the habit that has waited longest is named, with a clock icon and a Tick button', (await P.T('#strip')) === 'Day 6 1 of 3 Workout was due 20:00 · counts until 03:00 Tick Sync off Aa' && (await P.evaluate(() => document.querySelector('#strip .s-h.late[data-id="h3"]').getAttribute('aria-label'))) === 'Workout: late' && (await P.css('.s-late', ['backgroundColor', 'color', 'paddingLeft', 'borderTopLeftRadius'])) === 'rgb(255, 246, 227) | rgb(137, 89, 2) | 10px | 8px' && (await P.css('.s-tick', ['paddingTop', 'paddingLeft'])) === '3px | 12px', await P.T('#strip'));
  await P.screenshot({ path: SHOTS + 'v6-w4a-strip-late.png', clip: { x: 0, y: 0, width: 1280, height: 60 } });
  for (const h of ['h2', 'h3']) { await P.click(`#strip .s-h[data-id="${h}"]`); await P.waitForTimeout(100); }
  check('W4 strip · the icons tick in place; all done reads 3 of 3 · day complete in green', (await P.T('#strip')) === 'Day 6 3 of 3 · day complete Sync off Aa' && (await P.css('#strip .s-n', ['color'])) === GREEN, await P.T('#strip'));
  await done('W4 strip', P, false);

  P = await open(false, 'main'); await P.keyboard.press('Alt+KeyN'); await P.waitForTimeout(300);
  check('W5 new note · only Title and the page: the takeaway line keeps its room but stays unseen until the body has text; no tags row, no menu', (await P.evaluate(() => [document.querySelector('#nTitle').placeholder, document.querySelector('#nTake').placeholder, document.querySelector('.prose p').dataset.placeholder, document.activeElement.id].join('|'))) === 'Title|One-line takeaway, fill in whenever|Explain it like teaching a friend.|nTitle' && !(await P.shown('#nTags')) && !(await P.shown('#nMenu')) && (await P.css('#nTake', ['borderLeftColor'])) === 'rgba(0, 0, 0, 0)' && (await P.evaluate(() => getComputedStyle(document.querySelector('#nTake'), '::placeholder').color)) === 'rgba(0, 0, 0, 0)');
  check('W5 new note · strip keeps only the list button, ⌘\\, the three marks and Aa; the list is hidden', (await P.T('#strip')) === '⌘\\ Aa' && (await P.shown('#strip .s-side')) && (await P.evaluate(() => document.querySelectorAll('#strip .s-h').length)) === 3 && !(await P.shown('#side')) && !(await P.shown('#strip .s-sync')), await P.T('#strip'));
  await P.screenshot({ path: SHOTS + 'v6-w5.png' });
  await P.keyboard.type('T'); await P.keyboard.press('Enter');
  check('W5 new note · Enter moves from the title to the body; the tags row and menu appear once there is something', (await P.evaluate(() => ed.isFocused)) && (await P.shown('#nTags')) && (await P.shown('#nMenu')));
  { const bad = await layout(P, false); check('W5 new-note · layout', bad.length === 0, bad.join(' ; ')); await P.context().close(); }

  P = await open(false, 'main'); await P.click('.prose'); await P.keyboard.press('Meta+ArrowDown'); await P.keyboard.press('Enter'); await P.keyboard.type('Replicas follow the leader');
  check('W6 writing · the text stays steady while typing: nothing fades (changed from the design on request)', await P.evaluate(() => [...document.querySelectorAll('.prose > *')].every(e => getComputedStyle(e).opacity === '1')));
  check('W6 writing · the shortcut hint sits 10px under the text, 13px grey', (await P.T('.ed-hint')) === '## heading · - list · ``` code · / table · paste image' && (await P.css('.ed-hint', ['fontSize', 'color'])) === '13px | ' + MUTED && (await P.evaluate(() => { const h = document.querySelector('.ed-hint').getBoundingClientRect(), p = document.querySelector('.prose').getBoundingClientRect(); return Math.round(h.top - p.bottom); })) === 10);
  await P.waitForTimeout(450); await P.screenshot({ path: SHOTS + 'v6-w6.png' });
  await P.mouse.click(640, 760); await P.waitForTimeout(150);
  check('W6 writing · a click on the empty page below puts the cursor at the end', await P.evaluate(() => ed.isFocused && ed.state.selection.from >= ed.state.doc.content.size - 2));
  { const bad = await layout(P, false); check('W6 writing · layout', bad.length === 0, bad.join(' ; ')); await P.context().close(); }

  P = await open(false, 'main'); await P.click('#side a[href="#/tag/resume"]'); await P.waitForTimeout(300);
  check('W7 tag view · Tagged resume (16px 500), each note with its takeaway (or No takeaway yet) and folder', (await P.T('#listP h1')) === 'Tagged resume' && (await P.css('#listP h1', ['fontSize', 'fontWeight'])) === '16px | 500' && (await P.all('#listP .lrow')) === 'Kafka, my version A log that many readers replay at their own pace. System design | Rate limiter I built Token bucket: refill rate is the real limit. System design | Thread pools in my project No takeaway yet Java' && (await P.evaluate(() => document.querySelector('#side a[href="#/tag/resume"]').classList.contains('sel'))));
  check('W7 tag view · rows 14px with a 12px grey line under, 55px tall, 20px 24px around', (await P.css('#listP .lrow', ['fontSize', 'h'])) === '14px | 55' && (await P.css('#listP .lrow .t span', ['fontSize', 'color'])) === '12px | ' + MUTED && (await P.css('#listP .lp', ['paddingTop', 'paddingLeft'])) === '20px | 24px', await P.css('#listP .lrow', ['fontSize', 'h']));
  await done('W7 tag-view', P, false);

  P = await open(false, 'main'); await P.click('#strip .s-aa'); await P.waitForTimeout(150); await P.click('#aaDock [data-v="l"]'); await P.waitForTimeout(100);
  check('W8 Aa · a 230px panel docked on the right: Text size S M L XL, Theme Sand Parchment Dark ink Paper Auto', (await P.T('#aaDock')) === 'Text size S M L XL Theme Sand Parchment Dark ink Paper Auto Saved on this device only' && (await P.css('#aaDock', ['w', 'paddingTop', 'backgroundColor'])) === '230 | 14px | ' + WHITE && (await P.evaluate(() => [...document.querySelectorAll('#aaDock [aria-pressed="true"]')].map(b => b.textContent).join())) === 'L,Parchment');
  check('W8 Aa · L makes the note 18px and the title 24px; the picked options are outlined in green', (await P.css('.prose', ['fontSize'])) === '18px' && (await P.css('#nTitle', ['fontSize'])) === '24px' && (await P.css('#aaDock [aria-pressed="true"]', ['color', 'borderTopColor'])) === GREEN + ' | ' + GREEN && (await P.css('#aaDock .seg button', ['fontSize', 'paddingTop', 'paddingLeft', 'borderTopLeftRadius'])) === '13px | 5px | 10px | 8px');
  await done('W8 aa', P, false);

  P = await open(false, 'main');
  const st = async s => { await P.evaluate(x => setSync(x), s); return P.T('#strip .s-sync'); };
  check('W9 states · Synced, Syncing…, Offline · saved on this device (amber)', (await st('synced')) === 'Synced' && (await st('syncing')) === 'Syncing…' && (await st('offline')) === 'Offline · saved on this device' && (await P.css('#strip .s-sync', ['color', 'fontSize'])) === 'rgb(137, 89, 2) | 12px');
  await P.evaluate(() => moveNote('f', 'f1')); await P.waitForTimeout(150);
  check('W9 states · Moved to System design with Undo: dark pill, 13px, 6px 12px, 28px tall', (await P.T('#toast')) === 'Moved to System design Undo' && (await P.css('#toast', ['backgroundColor', 'color', 'fontSize', 'paddingTop', 'paddingLeft', 'h', 'borderTopLeftRadius'])) === 'rgb(25, 25, 25) | ' + WHITE + ' | 13px | 6px | 12px | 28 | 8px');
  await P.screenshot({ path: SHOTS + 'v6-w9a-moved.png' });
  await P.evaluate(() => trashNote('f')); await P.waitForTimeout(150);
  check('W9 states · Moved to Trash with Undo', (await P.T('#toast')) === 'Moved to Trash Undo');
  await P.click('#toast [data-act="undo"]'); await P.waitForTimeout(150);
  check('W9 states · Undo restores the note', await P.evaluate(() => !D.notes.f.del));
  await P.evaluate(() => trashNote('f')); await P.waitForTimeout(150);
  await done('W9 states', P, false);

  P = await open(false, 'miss', '2026-12-16T08:10:00'); await P.click('#strip .s-day'); await P.waitForTimeout(300);
  check('W10 one miss · day 8, × on day 7, what to do next', (await P.T('#todayP .t-head')) === 'Day 8 of 21 Wed 16 Dec · ends 03:00 Restarts 1 · Best chain 9' && (await P.evaluate(() => { const i = document.querySelector('.chain i:nth-child(7)'); return i.className + i.textContent; })) === 'miss×' && (await P.T('.note-b.red')) === "Yesterday missed. Do today's three, even at minimum, and the chain holds.", await P.T('#todayP .t-head'));
  check('W10 one miss · the habit due first is next; the others keep their order and show their time', (await P.T('.hb.next')) === 'Solve 2 problems Next · by 9:00 · minimum 1 easy problem' && (await P.all('.hb:not(.next)')) === 'Write one note by 21:00 | Workout by 20:00', (await P.T('.hb.next')) + ' / ' + (await P.all('.hb:not(.next)')));
  check('W10 one miss · the reference\'s reds: banner and missed square', (await P.css('.note-b.red', ['color', 'backgroundColor', 'fontSize', 'paddingTop', 'paddingLeft'])) === 'rgb(164, 37, 40) | rgb(251, 232, 232) | 13px | 8px | 12px' && (await P.css('.chain i.miss', ['backgroundColor', 'color'])) === 'rgb(251, 232, 232) | rgb(164, 37, 40)');
  await done('W10 one-miss', P, false);

  P = await open(false, 'restart', '2026-12-16T08:10:00');
  check('W11 restarted · opens by itself: day 1, one more restart, best kept, the choice', (await P.evaluate(() => document.body.dataset.screen)) === 'today' && (await P.T('#todayP .t-head')) === 'Day 1 of 21 Restarts 2 · Best chain 9' && (await P.T('.t-say')) === 'Two days missed, so the chain starts again. Same three, or make them smaller? Editing is free today.' && (await P.all('#todayP .btn')) === 'Keep the same habits | Make them smaller' && (await P.evaluate(() => document.querySelector('#todayP .btn').classList.contains('pri') && document.querySelectorAll('.hb').length === 0)), await P.T('#todayP'));
  check('W11 restarted · text 14px on 1.6 in grey; black main button beside an outlined one', (await P.css('.t-say', ['fontSize', 'color'])) === '14px | ' + GREY && (await P.css('#todayP .btn.pri', ['backgroundColor', 'color', 'h'])) === 'rgb(25, 25, 25) | ' + WHITE + ' | 30');
  await done('W11 restarted', P, false);

  P = await open(false, 'main'); await P.click('#strip .s-day'); await P.waitForTimeout(200); await P.click('[data-act="edit-habits"]'); await P.waitForTimeout(200);
  check('W12 edit · warns with the day, Keep my chain is the main button, Edit and restart is red', (await P.T('#dlg h2')) === 'Edit habits and restart' && (await P.T('#dlg p')) === "You're on day 6. Changing the list restarts the chain at day 1 and adds one restart." && (await P.evaluate(() => [...document.querySelectorAll('#dlg .btn')].map(b => b.textContent + ':' + b.className.replace('btn ', '').replace(' big', '')).join('|'))) === 'Keep my chain:pri|Edit and restart:danger' && (await P.css('#dlg .btn.danger', ['color', 'borderTopColor'])) === 'rgb(164, 37, 40) | rgb(244, 194, 194)');
  check('W12 edit · title 16px 500, text 13px on 1.6 in grey', (await P.css('#dlg h2', ['fontSize', 'fontWeight'])) === '16px | 500' && (await P.css('#dlg p', ['fontSize', 'color'])) === '13px | ' + GREY);
  await done('W12 edit-confirm', P, false);

  P = await open(false, 'd21'); await P.click('#strip .s-day'); await P.waitForTimeout(200); for (const h of ['h1', 'h2', 'h3']) { await P.click(`.hb[data-id="${h}"]`); await P.waitForTimeout(120); }
  check('W13 day 21 · 21 of 21, next target 66 in green, and only what the day earned', (await P.T('#todayP .t-head')) === '21 of 21 Next target: day 66' && (await P.css('.t-head .go', ['color', 'fontSize'])) === GREEN + ' | 13px' && (await P.T('.t-21')) === 'Add a 4th habit, chain kept New in Inbox: 21 days, what changed' && (await P.evaluate(() => document.querySelectorAll('.chain i.done').length + ':' + document.querySelectorAll('.hb').length)) === '20:0', await P.T('#todayP'));
  check('W13 day 21 · the button on the left, the note on the right of one row', await P.evaluate(() => { const b = document.querySelector('[data-act="add4"]').getBoundingClientRect(), n = document.querySelector('.t-new').getBoundingClientRect(); return Math.abs((b.top + b.bottom) / 2 - (n.top + n.bottom) / 2) < 2 && n.left > b.right; }));
  await P.evaluate(() => { document.querySelector('#toast').classList.remove('on'); }); await P.screenshot({ path: SHOTS + 'v6-w13.png' });
  await P.click('.t-new'); await P.waitForTimeout(300);
  check('W13 day 21 · the link opens that note', (await P.inputValue('#nTitle')) === '21 days: what changed');
  await P.go('#/today'); { const bad = await layout(P, false); check('W13 day-21 · layout', bad.length === 0, bad.join(' ; ')); await P.context().close(); }

  // =============================== iPhone ===============================
  // The reference draws its phones 224px wide; the app uses each of its sizes times 1.31 (its 13px row text = 17px).
  const U = 1.31, u = n => (Math.round(n * U * 100) / 100) + 'px';
  P = await open(true, 'empty');
  check('P1 first run · Pick 3 habits, one hairline card per habit, Start day 1, Day ends 03:00', (await P.T('#setupP .su-top')) === 'Pick 3 habits For 21 days · small beats ambitious' && (await P.evaluate(() => [...document.querySelectorAll('.su-row')].every(r => parseFloat(getComputedStyle(r).borderTopWidth) > 0 && getComputedStyle(r).borderTopLeftRadius === '8px'))) && (await P.T('#setupP .su-foot')) === 'Start day 1 Day ends 03:00 Not now, open notes' && (await P.evaluate(() => [...document.querySelectorAll('.su-row .nm')].map(i => i.placeholder).join())) === 'Habit 1,Habit 2,Habit 3' && !(await P.shown('#bar')));
  check('P1 first run · the name on top; time and place on one row; the minimum under them', await P.evaluate(() => { const r = document.querySelector('.su-row'), g = c => r.querySelector(c).getBoundingClientRect(); return g('.by').top === g('.wh').top && g('.by').top > g('.nm').bottom - 1 && g('.mn').top > g('.by').bottom - 1 && g('.wh').left > g('.by').right; }));
  check('P1 first run · title 18 × 1.31, button full width', (await P.css('#setupP h1', ['fontSize', 'fontWeight'])) === u(18) + ' | 500' && (await P.evaluate(() => document.querySelector('#setupP .btn.pri').getBoundingClientRect().width > 330)));
  await done('P1 first-run', P, true);

  P = await open(true, 'main'); await P.tap('#bar a.tb:last-child'); await P.waitForTimeout(300);
  check('P2 today · Day 6 of 21 with Restarts 1; next habit said short; progress under a self-ticking habit; done time only', (await P.T('#todayP .t-head')) === 'Day 6 of 21 Restarts 1' && (await P.T('.hb.next')) === 'Workout Next · 20:00 · min 10 push-ups' && (await P.T('.hb[data-id="h2"]')) === 'Write one note 1 of 3 lines · ticks itself' && (await P.T('.hb.ok')) === 'Solve 2 problems 8:40' && !(await P.shown('.t-foot [data-act="notes"]')) && (await P.T('#bar .tb.on')) === 'Habits 2', (await P.T('#todayP .t-head')) + ' / ' + (await P.T('.hb.next')));
  check('P2 today · plain squares (grey, green, a green ring for today), 26 and 30 unit boxes, sizes × 1.31', (await P.css('.chain i', ['w', 'backgroundColor', 'fontSize'])) === Math.round(12 * U * 2) / 2 + ' | ' + FILL + ' | 0px' && (await P.css('.chain i.today', ['borderTopWidth', 'borderTopColor'])) === '2px | ' + GREEN && (await P.css('.t-head h1', ['fontSize'])) === u(18) && (await P.css('.hb.next .nm b', ['fontSize'])) === u(17) && (await P.css('.hb:not(.next)', ['fontSize'])) === u(13) && (await P.evaluate(() => Math.round(document.querySelector('.hb.next .bx').getBoundingClientRect().width) + ':' + Math.round(document.querySelector('.hb:not(.next) .bx').getBoundingClientRect().width))) === Math.round(30 * U) + ':' + Math.round(26 * U), await P.css('.chain i', ['w', 'backgroundColor', 'fontSize']));
  await done('P2 today', P, true);

  P = await open(true, 'main'); await P.evaluate(() => setSync('synced'));
  check('P3 notes · Notes, Synced, Inbox with when, folders with count and arrow, tags, Trash; nothing else', (await P.T('#side')) === 'Notes Synced Inbox · not filed yet Move Trash Untitled Mon Folders System design 3 Java 2 Tags resume 3 weak 2 Trash', await P.T('#side'));
  check('P3 notes · bar: Notes lit green, a black + in the middle, Habits with an amber count; no top strip', (await P.T('#bar')) === 'Notes Habits 2' && (await P.css('#bar .tb.on', ['color'])) === GREEN && (await P.css('#bar .plus', ['backgroundColor', 'w'])) === 'rgb(25, 25, 25) | ' + Math.round(40 * U * 2) / 2 && (await P.css('#bar .bdg', ['backgroundColor', 'color'])) === 'rgb(255, 246, 227) | rgb(137, 89, 2)' && !(await P.shown('#strip')) && (await P.evaluate(() => { const r = document.querySelector('#bar .plus').getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 1; })));
  check('P3 notes · title 18, rows 13, captions 12 (× 1.31); rows divided by hairlines; white page', (await P.css('.m-head h1', ['fontSize', 'fontWeight'])) === u(18) + ' | 500' && (await P.css('#side a.row', ['fontSize', 'color'])) === u(13) + ' | ' + INK && (await P.css('#side .cap', ['fontSize', 'color'])) === u(12) + ' | ' + MUTED && (await P.css('#side', ['backgroundColor'])) === WHITE && (await P.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#side a.row')).borderBottomWidth) > 0)));
  await done('P3 notes', P, true);

  P = await open(true, 'main'); await P.tap('#side a[href="#/f/f1"]'); await P.waitForTimeout(300);
  check('P4 folder · back to Notes, the folder name, notes with takeaway or No takeaway yet', (await P.T('#listP a.back')) === 'Notes' && (await P.T('#listP h1')) === 'System design' && (await P.all('#listP .sw .row')) === 'Kafka, my version A log that many readers replay at their own pace. | Rate limiter I built Token bucket: refill rate is the real limit. | CAP, plainly No takeaway yet' && (await P.css('#listP .sw .row', ['backgroundColor'])) === WHITE);
  await done('P4 folder', P, true);

  P = await open(true, 'main');
  await P.evaluate(() => { const r = document.querySelector('#side .sw .row'), b = r.getBoundingClientRect(), y = b.top + 12; const send = (type, x) => { const t = new Touch({ identifier: 1, target: r, clientX: x, clientY: y }); r.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); }; send('touchstart', 320); send('touchmove', 280); send('touchmove', 160); send('touchend', 160); });
  await P.waitForTimeout(300);
  check('P5 swipe · Move (blue) and Trash (red) sit behind the row, as tall as the row', await P.evaluate(() => { const row = document.querySelector('#side .sw .row').getBoundingClientRect(), b = [...document.querySelectorAll('#side .sw-acts button')], q = b.map(x => x.getBoundingClientRect()); return document.querySelector('#side .sw .row').style.transform === 'translateX(-132px)' && q.every(x => x.width === 66 && Math.abs(x.height - row.height) <= 1.5) && getComputedStyle(b[0]).backgroundColor === 'rgb(229, 239, 251)' && getComputedStyle(b[0]).color === 'rgb(23, 87, 172)' && getComputedStyle(b[1]).backgroundColor === 'rgb(251, 232, 232)' && getComputedStyle(b[1]).color === 'rgb(164, 37, 40)'; }));
  await P.screenshot({ path: SHOTS + 'v6-p5a-swiped.png' });
  await P.tap('#side .sw-acts .a-trash'); await P.waitForTimeout(300);
  check('P5 swipe · Moved to Trash with Undo at its right end, a dark bar above the tab bar', (await P.T('#toast')) === 'Moved to Trash Undo' && (await P.evaluate(() => { const t = document.querySelector('#toast').getBoundingClientRect(), u = document.querySelector('#toast button').getBoundingClientRect(); return t.bottom <= document.querySelector('#bar').getBoundingClientRect().top && t.width > 330 && u.right > t.right - 24; })));
  await done('P5 swipe-undo', P, true);

  P = await open(true, 'main'); await P.tap('#bar .plus'); await P.waitForTimeout(400);
  check('P6 new note · back to Notes and Aa in the header; Title, a short takeaway prompt, the page; no tags row, no menu, no bar', (await P.T('.nhead')) === 'Notes Aa' && (await P.evaluate(() => [document.querySelector('#nTitle').placeholder, document.querySelector('#nTake').placeholder, document.querySelector('.prose p').dataset.placeholder].join('|'))) === 'Title|One-line takeaway|Explain it like teaching a friend.' && !(await P.shown('#nTags')) && !(await P.shown('#nMenu')) && !(await P.shown('#bar')) && (await P.evaluate(() => document.activeElement.id)) === 'nTitle', await P.T('.nhead'));
  await P.tap('.prose'); await P.waitForTimeout(250);
  check('P6 new note · keyboard bar: H, list, code, image, Done at the right', (await P.evaluate(() => [...document.querySelectorAll('#fmt button')].map(b => b.getAttribute('aria-label') || b.textContent).join('|'))) === 'Heading|Bullet list|Code block|Add image|Done' && (await P.evaluate(() => document.querySelector('#fmt').classList.contains('on') && document.querySelector('#fmt .done').getBoundingClientRect().right > innerWidth - 24)));
  await done('P6 new-note', P, true);

  P = await open(true, 'main'); await P.go('#/n/a'); await P.tap('.prose'); await P.keyboard.press('Meta+ArrowDown'); await P.keyboard.press('Enter'); await P.keyboard.type('Replicas follow'); await P.waitForTimeout(700);
  check('P7 writing · Saved and ⋯ in the header (no Aa); title, takeaway with a green bar, 17px text; nothing fades', (await P.T('.nhead')) === 'Notes Saved' && (await P.shown('#nMenu')) && !(await P.shown('.nhead .s-aa')) && (await P.css('.prose', ['fontSize'])) === '17px' && (await P.css('#nTitle', ['fontSize'])) === u(18) && (await P.css('#nTake', ['borderLeftColor', 'color'])) === FILL + ' | ' + GREY && (await P.evaluate(() => [...document.querySelectorAll('.prose > *')].every(e => getComputedStyle(e).opacity === '1'))), await P.T('.nhead'));
  check('P7 writing · a long takeaway wraps instead of being cut off', await P.evaluate(() => { const e = document.querySelector('#nTake'); return e.tagName === 'TEXTAREA' && e.scrollHeight <= e.clientHeight + 1 && e.clientHeight > 40 && e.scrollWidth <= e.clientWidth; }));
  await done('P7 writing', P, true);

  P = await open(true, 'main'); await P.go('#/n/a'); await P.tap('#nMenu'); await P.waitForTimeout(200); await P.tap('#dlg button[value="aa"]'); await P.waitForTimeout(300);
  check('P8 Aa sheet · from the bottom, full width, a grab bar; four As growing; themes two by two', (await P.T('#dlg')) === 'Text size A A A A Theme Sand Parchment Dark ink Paper Auto Saved on this device only' && (await P.evaluate(() => { const d = document.querySelector('#dlg'), r = d.getBoundingClientRect(), b = [...d.querySelectorAll('.seg.two button')].map(x => x.getBoundingClientRect()), a = [...d.querySelectorAll('.seg:not(.two) button')].map(x => parseFloat(x.style.fontSize)); return d.classList.contains('sheet') && r.width === innerWidth && Math.round(r.bottom) === innerHeight && getComputedStyle(d, '::before').width === '36px' && b[0].top === b[1].top && b[2].top > b[0].bottom && a.join() === '14,16,18,21'; })));
  await done('P8 aa-sheet', P, true);

  P = await open(true, 'main'); await P.tap('#side a[href="#/f/f1"]'); await P.waitForTimeout(250); await P.evaluate(() => { moveDlg('a'); }); await P.waitForTimeout(300);
  check('P9 move · sheet with the note name, Inbox, folders (current one green with a tick), New folder', (await P.T('#dlg h2')) === 'Move “Kafka, my version”' && (await P.all('#dlg .d-rows .row')) === 'Inbox | System design | Java | New folder' && (await P.evaluate(() => { const r = document.querySelector('#dlg button[value="f1"]'); return getComputedStyle(r).color === 'rgb(0, 108, 16)' && r.querySelectorAll('svg').length === 2; })) && (await P.css('#dlg', ['borderTopLeftRadius'])) === '16px');
  await done('P9 move-sheet', P, true);

  P = await open(true, 'main'); await P.tap('#side a[href="#/tag/resume"]'); await P.waitForTimeout(300);
  check('P10 tag · back, a tag icon with the tag name, notes with their takeaways and nothing at the right', (await P.T('#listP a.back')) === 'Notes' && (await P.T('#listP h1')) === 'resume' && (await P.shown('#listP h1 svg')) && (await P.all('#listP .lrow')) === 'Kafka, my version A log that many readers replay at their own pace. | Rate limiter I built Token bucket: refill rate is the real limit. | Thread pools in my project No takeaway yet');
  await done('P10 tag', P, true);

  P = await open(true, 'miss', '2026-12-16T08:10:00'); await P.tap('#bar a.tb:last-child'); await P.waitForTimeout(300);
  check('P11 one miss · day 8, a solid red square, what to do, the next habit said short, plain rows', (await P.T('#todayP .t-head')) === 'Day 8 of 21 Restarts 1' && (await P.T('.note-b.red')) === "Yesterday missed. Do today's three, even at minimum, and the chain holds." && (await P.css('.chain i.miss', ['backgroundColor', 'fontSize'])) === 'rgb(200, 56, 57) | 0px' && (await P.T('.hb.next')) === 'Solve 2 problems Next · 9:00 · min 1 easy problem' && (await P.all('.hb:not(.next)')) === 'Write one note | Workout', (await P.T('.hb.next')) + ' / ' + (await P.all('.hb:not(.next)')));
  check('P11 one miss · the habit name stays on one line', await P.evaluate(() => document.querySelector('.hb.next b').getBoundingClientRect().height < 34));
  await done('P11 one-miss', P, true);

  P = await open(true, 'restart', '2026-12-16T08:10:00');
  check('P12 restarted · day 1, Restarts 2, the reference\'s words, two full-width buttons one under the other', (await P.T('#todayP .t-head')) === 'Day 1 of 21 Restarts 2' && (await P.T('.t-say')) === 'Two days missed, so the chain starts again. Best chain 9. Editing is free today.' && (await P.evaluate(() => { const b = [...document.querySelectorAll('#todayP .t-foot .btn')].map(x => x.getBoundingClientRect()); return b.length === 2 && b[0].width === b[1].width && b[1].top >= b[0].bottom && b[0].width > 330; })), await P.T('#todayP'));
  await done('P12 restarted', P, true);

  P = await open(true, 'd21'); await P.tap('#bar a.tb:last-child'); await P.waitForTimeout(250); for (const h of ['h1', 'h2', 'h3']) { await P.tap(`.hb[data-id="${h}"]`); await P.waitForTimeout(120); }
  check('P13 day 21 · 21 of 21, Next target: day 66 on its own green line, the look-back note in two lines, the 4th-habit button at the bottom', (await P.T('#todayP .t-head')) === '21 of 21 Next target: day 66' && (await P.T('.t-new')) === 'New in Inbox 21 days, what changed' && (await P.evaluate(() => { const h = document.querySelector('.t-head h1').getBoundingClientRect(), g = document.querySelector('.t-head .go').getBoundingClientRect(), b = document.querySelector('[data-act="add4"]').getBoundingClientRect(), n = document.querySelector('.t-new').getBoundingClientRect(), bar = document.querySelector('#bar').getBoundingClientRect(); return g.top >= h.bottom - 2 && b.width > 330 && b.top > n.bottom && bar.top - b.bottom < 40 && document.querySelectorAll('.hb').length === 0; })) && !(await P.shown('#bar .bdg')), (await P.T('#todayP .t-head')) + ' / ' + (await P.T('.t-new')));
  await P.evaluate(() => { document.querySelector('#toast').classList.remove('on'); });
  await done('P13 day-21', P, true);
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 240)); }
  check('no page or console errors on any screen', errors.length === 0, [...new Set(errors)].slice(0, 4).join(' | '));
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
