async page => {
  // Habits with a fixed clock: setup, ticking, the Today screen that opens itself, the 03:00 day end,
  // one miss marked / two misses restart, editing costs the chain, a habit that ticks itself, day 21.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
  const ev = (fn, a) => P.evaluate(fn, a), wait = ms => P.waitForTimeout(ms);
  const at = async iso => { await P.clock.setFixedTime(new Date(iso)); };
  const load = async iso => { if (iso) await at(iso); await P.reload(); await wait(500); };
  const open = async iso => { await at(iso); await P.goto('about:blank'); await P.goto(BASE); await wait(500); }; // a fresh open, as from the home screen
  const scr = () => ev(() => document.body.dataset.screen);
  const head = () => ev(() => document.querySelector('#todayP .t-head').innerText.replace(/\s+/g, ' ').trim());
  const strip = () => ev(() => { const p = document.querySelector('#strip .s-pill'); return p ? p.innerText.replace(/\s+/g, ' ').trim() : ''; });   // the habit pill top right: day, count, ticks, what is up next
  const tickAll = day => ev(d => { const t = Date.now(); D.days[d] = { t: Object.fromEntries(D.habits.list.map(h => [h.id, t])), w: 0, u: t }; persist(); }, day);
  await at('2026-12-16T10:00:00'); await P.goto(BASE + 'manifest.webmanifest'); await ev(() => localStorage.clear()); await P.goto(BASE); await wait(500);
  try {
  // ---------- setup ----------
  check('first run opens setup with three rows', (await scr()) === 'setup' && (await ev(() => document.querySelectorAll('.su-row').length)) === 3);
  await P.click('[data-act="setup-save"]');
  check('an empty list is refused', (await P.textContent('#suErr')) === 'Add at least one habit.' && (await ev(() => D.habits)) === null);
  const rows = await P.$$('.su-row');
  await (await rows[0].$('.nm')).fill('Solve 2 problems'); await (await rows[0].$('.by')).fill('09:00'); await (await rows[0].$('.mn')).fill('1 easy problem');
  await (await rows[1].$('.nm')).fill('Write one note'); await (await rows[1].$('.mn')).fill('3 lines');   // a minimum written as lines makes the habit tick itself
  await (await rows[2].$('.nm')).fill('Workout'); await (await rows[2].$('.by')).fill('20:00'); await (await rows[2].$('.wh')).fill('Terrace'); await (await rows[2].$('.mn')).fill('10 push-ups');
  await P.click('[data-act="setup-save"]'); await wait(400);
  check('Start day 1 saves three habits and goes straight to a blank note', (await ev(() => D.habits.list.map(h => h.name + ':' + h.auto).join())) === 'Solve 2 problems:0,Write one note:3,Workout:0' && (await scr()) === 'note' && (await ev(() => document.activeElement.id)) === 'nTitle');
  const ids = await ev(() => D.habits.list.map(h => h.id));

  // ---------- strip: calm by default, names a late habit, ticks in place ----------
  check('a new note: the header holds the app name, the habit pill with three ticks, Sync and Settings; no Aa', await ev(() => { const v = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; }; return v('#strip .s-name') && v('#strip .s-pill .s-day') && document.querySelectorAll('#strip .s-pill .s-h').length === 3 && v('#strip .s-sync') && v('#strip .s-set') && !document.querySelector('#strip .s-aa') && document.querySelector('#strip .s-name').textContent === 'Preparation Tracker'; }));
  check('the habit ticks are named by a tooltip', (await ev(() => [...document.querySelectorAll('#strip .s-h')].map(b => b.dataset.tip).join('|'))) === 'Solve 2 problems|Write one note|Workout');
  check('strip shows the day, the count and names the late habit', (await strip()) === 'Day 1 0 of 3 done Solve 2 problems late · 9:00', await strip());
  check('late habit has a clock icon, not colour alone', await ev(() => { const b = document.querySelector('#strip .s-h.late'); return b.getAttribute('aria-label') === 'Tick Solve 2 problems (late)' && b.querySelector('path').getAttribute('d') === IC.clock; }));
  await P.click('#strip .s-h.late'); await wait(200);
  check('a tick in the strip ticks it without leaving the note', (await strip()).startsWith('Day 1 1 of 3 done') && !(await strip()).includes('late') && (await scr()) === 'note' && (await ev(() => document.querySelector('#strip .s-h[aria-pressed="true"]').getAttribute('aria-label'))) === 'Untick Solve 2 problems', await strip());
  check('with nothing late the pill says what is up next', (await strip()) === 'Day 1 1 of 3 done Up next · Workout · 20:00', await strip());

  // ---------- Today ----------
  await P.click('#strip .s-day'); await wait(300);
  check('Today is a page of its own: the header stays without the habit pill, no list, no tabs', await ev(() => getComputedStyle(document.querySelector('#strip')).display !== 'none' && !document.querySelector('#strip .s-pill') && getComputedStyle(document.querySelector('#side')).display === 'none' && document.querySelector('#tabs').hidden));
  check('Today shows the day, date, when it resets and the counters', (await head()) === 'Day 1 of 21 Wed 16 Dec · Resets at 03:00 (in 17h 0m) Streak 0 · Best 0 · Restarts 0', await head());
  check('Go to notes (Esc) sits above the title', (await ev(() => document.querySelector('#todayP .t-back').innerText.replace(/\s+/g, ' ').trim())) === 'Go to notes Esc' && (await ev(() => document.querySelector('#todayP .t-back').getBoundingClientRect().bottom <= document.querySelector('#todayP .t-head h1').getBoundingClientRect().top)));
  check('21 squares, today outlined', await ev(() => document.querySelectorAll('.chain i').length === 21 && document.querySelector('.chain i.today').textContent === '1'));
  check('next habit is shown big with its cue', (await ev(() => document.querySelector('.hb.next').innerText.replace(/\s+/g, ' ').trim())) === 'Workout Next · by 20:00 · Terrace · minimum 10 push-ups', await ev(() => document.querySelector('.hb.next').innerText));
  check('a self-ticking habit shows its progress', (await ev(() => [...document.querySelectorAll('.hb')].find(b => b.textContent.includes('Write one note')).querySelector('.mt').textContent)) === '0 of 3 lines · ticks itself');
  check('a done habit shows when', (await ev(() => document.querySelector('.hb.ok').innerText.replace(/\s+/g, ' ').trim())) === 'Solve 2 problems Done 10:00');
  await P.click('.hb.ok'); await wait(200);
  check('a tick can be undone the same day', (await ev(i => ticked(today(), i), ids[0])) === false && (await ev(i => D.days[today()].t[i] < 0, ids[0])));
  await P.click(`.hb[data-id="${ids[0]}"]`); await wait(200);
  await P.keyboard.press('Escape'); await wait(300);
  check('Esc goes back to the notes', (await scr()) === 'note');

  // ---------- a habit that ticks itself after 3 written lines ----------
  await P.click('#nTitle'); await P.keyboard.type('Day one'); await P.keyboard.press('Enter');
  await P.keyboard.type('first line'); await P.keyboard.press('Enter'); await P.keyboard.press('Enter'); await P.keyboard.press('Enter'); await P.keyboard.type('second line'); await wait(600);
  check('two lines and some blank ones are not enough', (await ev(i => ticked(today(), i), ids[1])) === false && (await ev(() => D.days[today()].w)) === 2, String(await ev(() => D.days[today()].w)));
  await P.keyboard.press('Enter'); await P.keyboard.type('third line'); await wait(600);
  check('the third line ticks it and says so', (await ev(i => ticked(today(), i), ids[1])) && (await P.textContent('#toast')) === 'Write one note · ticked');
  check('strip follows', (await strip()).startsWith('Day 1 2 of 3'), await strip());

  // ---------- the gate: first open of the day, and after 20:00 while something is left ----------
  await load();
  check('same day, before 20:00: opens on the notes', (await scr()) === 'note');
  await load('2026-12-16T20:30:00');
  check('after 20:00 with a habit left: opens on Today', (await scr()) === 'today' && (await ev(() => location.hash)) === '#/today');
  check('a habit past its time is marked late but still counts', await ev(() => document.querySelector('.hb.next.late .mt').textContent) === 'late · counts until 03:00');
  await P.click('.hb.next'); await wait(300);
  check('all ticked: day complete, square filled', (await ev(() => document.querySelector('.note-b.ok').textContent)) === 'Day 1 complete — all three habits done.' && await ev(() => document.querySelector('.chain i.done').textContent === '1'), await ev(() => (document.querySelector('.note-b') || {}).textContent));
  await P.keyboard.press('Escape'); await wait(300);
  check('strip says all done, with nothing up next', (await scr()) === 'note' && (await strip()) === 'Day 1 All done' && (await ev(() => document.querySelectorAll('#strip .s-h.ok').length)) === 3 && !(await ev(() => !!document.querySelector('#strip .s-up'))), await strip());
  await open('2026-12-16T20:40:00');
  check('after 20:00 with nothing left: opens on the notes', (await scr()) === 'note');

  // ---------- the day ends at 03:00 ----------
  await open('2026-12-17T02:30:00');
  check('02:30 still belongs to the day before', (await ev(() => today())) === '2026-12-16' && (await scr()) === 'note' && (await strip()) === 'Day 1 All done', await strip());
  await open('2026-12-17T03:01:00');
  check('03:01 is a new day, and the first open shows Today', (await ev(() => today())) === '2026-12-17' && (await scr()) === 'today' && (await head()).startsWith('Day 2 of 21 Thu 17 Dec'), await head());
  check('yesterday is a filled square', await ev(() => document.querySelector('.chain i:nth-child(1)').className === 'done' && document.querySelector('.chain i:nth-child(2)').className === 'today'));

  // ---------- one missed day is marked and the chain holds ----------
  await tickAll('2026-12-17'); await load('2026-12-19T10:00:00');
  check('after one missed day the count goes on', (await head()).startsWith('Day 4 of 21') && (await head()).endsWith('Streak 3 · Best 3 · Restarts 0'), await head());
  check('the missed day is a red × square', await ev(() => { const i = document.querySelector('.chain i:nth-child(3)'); return i.className === 'miss' && i.textContent === '×'; }));
  check('the banner says what to do', (await ev(() => document.querySelector('.note-b.red').textContent)) === "Yesterday missed. Do today's three, even at minimum, and the chain holds.");

  // ---------- two missed days in a row restart it ----------
  await load('2026-12-20T10:00:00');
  check('two misses restart the chain and are counted once', (await head()).startsWith('Day 1 of 21') && (await head()).endsWith('Streak 0 · Best 3 · Restarts 1'), await head());
  check('the restart screen offers the same habits or smaller ones', (await ev(() => [...document.querySelectorAll('#todayP .btn')].map(b => b.textContent).join('|'))) === 'Keep the same habits|Make them smaller' && (await ev(() => document.querySelectorAll('.hb').length)) === 0);
  await P.click('[data-act="edit-habits"]'); await wait(300);
  check('editing is free on a restart day: no warning, form filled in', (await scr()) === 'setup' && !(await ev(() => document.querySelector('#dlg').open)) && (await ev(() => [...document.querySelectorAll('.su-row .nm')].map(i => i.value).join())) === 'Solve 2 problems,Write one note,Workout');
  await P.click('[data-act="setup-cancel"]'); await wait(300);
  await P.click('[data-act="keep"]'); await wait(200);
  check('Keep the same habits shows today\'s list', (await ev(() => document.querySelectorAll('.hb').length)) === 3);
  await load('2026-12-23T10:00:00');
  check('more missed days do not add more restarts', (await head()).endsWith('Best 3 · Restarts 1'), await head());

  // ---------- editing mid-chain costs the chain ----------
  await tickAll('2026-12-23'); await load('2026-12-24T10:00:00');
  check('a full day after a restart starts the count again', (await head()).startsWith('Day 2 of 21'), await head());
  await P.click('[data-act="edit-habits"]'); await wait(200);
  check('editing on day 2 warns first', await ev(() => document.querySelector('#dlg').open && document.querySelector('#dlg p').textContent === "You're on day 2. Changing the list restarts the chain at day 1 and adds one restart."));
  await P.click('#dlg button[value=""]'); await wait(200);
  check('Keep my chain changes nothing', (await scr()) === 'today' && (await head()).startsWith('Day 2 of 21'));
  await P.click('[data-act="edit-habits"]'); await wait(200); await P.click('#dlg button[value="edit"]'); await wait(300);
  await P.locator('.su-row').nth(2).locator('.nm').fill('Walk'); await P.locator('.su-row').nth(2).locator('.mn').fill('5 minutes');
  await P.click('[data-act="setup-save"]'); await wait(300);
  check('Edit and restart: day 1 again, one more restart, best kept', (await head()).startsWith('Day 1 of 21') && (await head()).endsWith('Streak 0 · Best 3 · Restarts 2') && (await ev(() => D.habits.list[2].name)) === 'Walk', await head());
  check('the habit keeps its id, so today\'s ticks stay', (await ev(() => D.habits.list.map(h => h.id).join())) === ids.join());
  await P.click('[data-act="edit-habits"]'); await wait(300);
  check('editing again on day 1 is free', (await scr()) === 'setup' && !(await ev(() => document.querySelector('#dlg').open)));
  await P.click('[data-act="setup-cancel"]'); await wait(200);

  // ---------- day 21 ----------
  await ev(() => { const t = Date.now(); D.habits.start = '2026-12-04'; D.habits.base = { r: 0, b: 0 }; D.habits.list.forEach(h => { h.from = '2026-12-04'; }); D.days = {}; for (let d = '2026-12-04'; d < '2026-12-24'; d = addDays(d, 1)) D.days[d] = { t: Object.fromEntries(D.habits.list.map(h => [h.id, t])), w: 0, u: t }; delete D.days['2026-12-10']; persist(); });
  await load(); await ev(() => { location.hash = '#/today'; }); await wait(300);
  check('day 21 with one earlier miss', (await head()).startsWith('Day 21 of 21') && await ev(() => document.querySelectorAll('.chain i.done').length === 19 && document.querySelectorAll('.chain i.miss').length === 1), await head());
  check('no 4th habit before the day is done', !(await ev(() => !!document.querySelector('[data-act="add4"]'))));
  for (const i of ids) { await P.click(`.hb[data-id="${i}"]`); await wait(150); }
  check('21 of 21, next target 66', (await head()).startsWith('21 of 21 Next target: day 66'), await head());
  check('a look-back note is waiting in Drafts (the Inbox), once', (await ev(() => live().filter(n => n.title === '21 days: what changed' && !n.folder).length)) === 1 && (await P.textContent('#toast')).startsWith('21 days.'));
  check('the day-21 page shows only what the day earned', (await ev(() => document.querySelectorAll('.hb').length)) === 0 && (await ev(() => document.querySelector('.t-new').innerText.replace(/\s+/g, ' '))) === 'New in Drafts: 21 days, what changed', await ev(() => (document.querySelector('.t-new') || {}).innerText));
  await ev(i => { tick(i); tick(i); }, ids[0]); await wait(200);
  check('unticking and ticking again makes no second note', (await ev(() => live().filter(n => n.title === '21 days: what changed').length)) === 1);
  await P.click('[data-act="add4"]'); await wait(200); await P.fill('#h4n', 'Read'); await P.fill('#h4m', '5 pages'); await P.click('#dlg button[value="add"]'); await wait(300);
  check('a 4th habit is added for tomorrow, today stays complete', (await ev(() => D.habits.list.length)) === 4 && (await ev(() => D.habits.list[3].from)) === '2026-12-25' && (await ev(() => complete(today()))) && !(await ev(() => !!document.querySelector('[data-act="add4"]'))));
  await load('2026-12-25T10:00:00');
  check('day 22 counts toward 66 with four habits and the chain kept', (await head()).startsWith('Day 22 of 66') && (await ev(() => document.querySelectorAll('.hb').length)) === 4 && (await ev(() => document.querySelectorAll('.chain i').length)) === 66 && (await head()).endsWith('Streak 21 · Best 21 · Restarts 0'), await head());
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 200)); }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
