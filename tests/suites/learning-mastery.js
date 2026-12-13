async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { const u = m.location().url || ''; if (m.type() === 'error' && !u.endsWith('favicon.ico') && !u.includes('api.github.com')) errors.push(m.text()); }); // the fake GitHub answers 404 until the first upload
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')));
  const txt = s => page.locator(s).first().innerText();
  const sel = () => page.locator('#svDetail .fm-tab[aria-selected="true"]').getAttribute('data-tab');
  const pressed = () => page.evaluate(() => [...document.querySelectorAll('#svDetail .fm-ms-seg .fm-ms[aria-pressed="true"]')].map(e => e.textContent).join(','));
  const pick = async id => { await page.locator(`.sv-row[data-id="${id}"] .sv-q`).click(); await page.waitForTimeout(150); };

  // ---- in-memory fake of the GitHub Contents API (nothing leaves the machine) ----
  const remote = { sha: null, text: null, n: 0, puts: 0 };
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  await page.route('https://api.github.com/**', async route => {
    const req = route.request();
    if (req.method() === 'GET') {
      if (!remote.text) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"message":"Not Found"}' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sha: remote.sha, encoding: 'base64', content: b64(remote.text) }) });
    }
    if (req.method() === 'PUT') {
      remote.puts++;
      const body = JSON.parse(req.postData());
      if ((body.sha || null) !== remote.sha) return route.fulfill({ status: 409, contentType: 'application/json', body: '{"message":"sha mismatch"}' });
      remote.text = Buffer.from(body.content, 'base64').toString('utf8'); remote.sha = 'sha' + (++remote.n);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: remote.sha }, commit: { html_url: 'https://example.invalid/c/' + remote.n } }) });
    }
    return route.fulfill({ status: 405, body: '' });
  });
  // Another device saves: change the remote file by hand and give it a new sha.
  const otherDevice = fn => { const d = JSON.parse(remote.text); fn(d); remote.text = JSON.stringify(d); remote.sha = 'sha' + (++remote.n); };

  // Data as it was before mastery existed: no meta.ms, no meta.rc. focusTab null = no tab picked yet (the shared
  // test layout would otherwise pin the Notes tab).
  const seed = uiExtra => page.evaluate(uiExtra => {
    const mk = (id, q, extra = {}) => Object.assign({ id, q, a: '', tags: [] }, extra);
    const sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [
      { id: 't1', name: 'Core', items: [
        mk('q1', 'IoC and Dependency Injection', { a: 'IoC answer text', n: 'My old note', deep: 'Deep text', interview: 'Expect text', f: '- Follow-up one', resources: '- [Docs](https://example.invalid)', tags: ['must'] }),
        mk('q2', 'Bean scopes', { a: 'Scopes answer' }),
        mk('q3', 'Bean lifecycle')] },
      { id: 't2', name: 'Web', items: [mk('q4', 'Filter vs Interceptor', { a: 'Filter answer' })] }] };
    localStorage.clear();
    localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['sb'], known: ['sb'], done: {}, rev: {} }, secs: { sb }, dirty: {} }));
    const u = Object.assign({ theme: 'neetcode', focusTab: null, focusItem: 'q1', last: 'sb', hideProg: false, focus: false }, uiExtra || {});
    Object.assign(ui, u); // the page saves its own ui when it unloads, so the open page has to agree
    localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u));
  }, uiExtra);

  await page.setViewportSize({ width: 1536, height: 960 });
  await page.goto(BASE); await seed();
  await page.goto(BASE + '#sec-sb'); await page.reload(); await page.waitForTimeout(400);

  // ---------- 1. learning-first Study card ----------
  check('Learn is the tab a question opens on', (await sel()) === 'learn');
  check('tabs are Learn, Recall, Notes, Resources', (await page.evaluate(() => [...document.querySelectorAll('#svDetail .fm-tab')].map(e => e.dataset.tab + ':' + e.textContent.trim()).join(','))) === 'learn:Learn,recall:Recall,notes:Notes,resources:Resources');
  { const t = await txt('#focus-panel');
    check('Learn shows answer, deep dive, interviewer notes, follow-ups, resources', ['IoC answer text', 'Deep text', 'Expect text', 'Follow-up one', 'Docs'].every(x => t.includes(x)), t.slice(0, 120));
    check('Learn shows existing notes, read-only', t.includes('My old note') && (await page.locator('#focus-panel textarea').count()) === 0); }
  check('no editor on screen until Notes is opened', (await page.locator('#svDetail .fm-editor-box').count()) === 0);
  check('no save state shown on a read-only tab', (await page.locator('#svDetail .fm-save-ok').count()) === 0);
  check('old data opens as Not started: nothing pressed, no pips, no roll-up', (await pressed()) === '' && (await page.locator('.ms-pips').count()) === 0 && (await page.locator('.sv-ms-row').count()) === 0);
  check('old data has no mastery record yet', Object.keys((await store()).meta.ms || {}).length === 0);

  // ---------- 2. one-click mastery, no notes needed ----------
  check('mastery bar: four levels + needs practice', (await page.evaluate(() => [...document.querySelectorAll('#svDetail .fm-mastery .fm-ms')].map(e => e.textContent.trim()).join(','))) === 'Learning,Understood,Can explain,Applied,Needs practice');
  await page.locator('#svDetail .fm-ms[data-s="2"]').click();
  { const d = await store();
    check('Understood is saved with one click', d.meta.ms.q1.s === 2 && d.meta.ms.q1.u > 1 && (await pressed()) === 'Understood');
    check('mastery is separate from Done', !d.meta.done.q1);
    check('mastery leaves notes and answer untouched', d.secs.sb.topics[0].items[0].n === 'My old note' && d.secs.sb.topics[0].items[0].a === 'IoC answer text'); }
  check('lower levels show as reached', (await page.locator('#svDetail .fm-ms[data-s="1"]').getAttribute('data-reached')) === 'true' && (await page.locator('#svDetail .fm-ms[data-s="3"]').getAttribute('data-reached')) === 'false');
  check('list row shows mastery pips', (await page.locator('#it-q1 .ms-pips').getAttribute('data-s')) === '2' && (await page.locator('#it-q1 .ms-pips').getAttribute('aria-label')) === 'Mastery: Understood');
  check('chapter roll-up counts it', (await txt('.sv-ms-txt')).replace(/\s+/g, ' ').includes('1 understood'));
  await page.locator('#svDetail .fm-ms[data-s="2"]').click();
  check('clicking the current level clears it', (await store()).meta.ms.q1.s === 0 && (await pressed()) === '' && (await page.locator('#it-q1 .ms-pips').count()) === 0);
  await page.locator('#svDetail .fm-ms[data-s="2"]').click();

  await pick('q3');
  check('a question with nothing written says so, without asking for notes', (await txt('#focus-panel')).includes('Nothing to read here yet'));
  await page.locator('#svDetail .fm-ms[data-s="4"]').click();
  { const d = await store(), it = d.secs.sb.topics[0].items[2];
    check('Applied can be set with no notes and no answer', d.meta.ms.q3.s === 4 && !it.n && !it.a); }
  await page.locator('#svDetail .fm-ms-need').click();
  check('Needs practice is saved and shown', (await store()).meta.ms.q3.p === 1 && (await page.locator('#svDetail .fm-ms-need').getAttribute('aria-pressed')) === 'true' && (await page.locator('#it-q3 .ms-pips').getAttribute('data-p')) === '1');
  check('roll-up shows levels and practice', /1 understood/.test((await txt('.sv-ms-txt')).replace(/\s+/g, ' ')) && /1 applied/.test((await txt('.sv-ms-txt')).replace(/\s+/g, ' ')) && /1 needs practice/.test((await txt('.sv-ms-txt')).replace(/\s+/g, ' ')));
  await page.locator('#svDetail .fm-ms-need').click();
  check('Needs practice clears, level stays', (await store()).meta.ms.q3.p === 0 && (await store()).meta.ms.q3.s === 4);
  await page.screenshot({ path: SHOT + 'learning-learn.png' });

  // ---------- 3. recall ----------
  await pick('q2');
  await page.locator('#svDetail .fm-tab[data-tab="recall"]').click();
  check('Recall hides the answer first', !(await txt('#focus-panel')).includes('Scopes answer') && await page.locator('[data-act="rc-show"]').isVisible());
  await page.locator('[data-act="rc-show"]').click();
  check('Reveal shows the answer and three self-ratings', (await txt('#focus-panel')).includes('Scopes answer') && (await page.locator('[data-act="rc-grade"]').count()) === 3);
  await page.locator('[data-act="rc-grade"][data-g="0"]').click();
  { const d = await store();
    check('a failed recall is recorded', d.meta.rc.q2.h.length === 1 && d.meta.rc.q2.h[0][1] === 0);
    check('first recall moves Not started to Learning', d.meta.ms.q2.s === 1 && (await pressed()) === 'Learning'); }
  await page.locator('#focus-panel [data-act="ms-need"]').click();
  check('failed recall offers the practice flag', (await store()).meta.ms.q2.p === 1);
  await page.locator('[data-act="rc-again"]').click(); await page.locator('[data-act="rc-show"]').click();
  await page.waitForTimeout(5); await page.locator('[data-act="rc-grade"][data-g="2"]').click();
  check('a good recall offers Can explain', await page.locator('#focus-panel [data-act="ms-set"][data-s="3"]').isVisible());
  await page.locator('#focus-panel [data-act="ms-set"][data-s="3"]').click();
  { const d = await store();
    check('Can explain set from Recall; both attempts kept in order', d.meta.ms.q2.s === 3 && d.meta.rc.q2.h.map(x => x[1]).join(',') === '0,2'); }
  await page.locator('#svDetail .fm-tab[data-tab="recall"]').click();
  check('last attempt is shown next time', /Last attempt: Recalled it · just now · 2 attempts/.test((await txt('.fm-rc-last')).replace(/\s+/g, ' ')));
  check('recall never ticks Done', Object.keys((await store()).meta.done).length === 0);
  check('recall history is capped', (await page.evaluate(() => { for (let k = 0; k < 12; k++) S.meta.rc.q4 = { h: rcJoin((S.meta.rc.q4 || {}).h, [[1000 + k, k % 3]]), u: 1 }; const n = S.meta.rc.q4.h.length, first = S.meta.rc.q4.h[0][0]; delete S.meta.rc.q4; return n + ':' + first; })) === '8:1004');
  await page.screenshot({ path: SHOT + 'learning-recall.png' });

  // ---------- 4. notes stay optional and intact ----------
  await pick('q1');
  await page.locator('#svDetail .fm-tab[data-tab="notes"]').click();
  check('Notes tab has the editor with the old note', (await txt('#focus-preview-n')).includes('My old note') && (await txt('#svDetail .fm-hint')).startsWith('Optional'));
  await page.locator('#focus-preview-n').click(); await page.keyboard.press('End'); await page.keyboard.type(' plus more'); await page.waitForTimeout(700);
  check('typing in Notes still auto-saves', (await store()).secs.sb.topics[0].items[0].n.includes('plus more') && (await page.locator('#svDetail .fm-save-ok').count()) === 1);
  await page.keyboard.press('Escape');

  // ---------- 5. Done stays its own thing ----------
  await page.locator('#svDetail .fm-mark').click(); await page.waitForTimeout(150);
  { const d = await store(); check('Mark as Done ticks without changing mastery', d.meta.done.q1 && d.meta.ms.q1.s === 2); }

  // ---------- 6. survives a refresh ----------
  await page.reload(); await page.waitForTimeout(400);
  { const d = await store();
    check('mastery and recall survive a reload', d.meta.ms.q1.s === 2 && d.meta.ms.q2.s === 3 && d.meta.ms.q2.p === 1 && d.meta.ms.q3.s === 4 && d.meta.rc.q2.h.length === 2);
    check('pips and roll-up are back after a reload', (await page.locator('.ms-pips').count()) === 3 && /1 understood/.test((await txt('.sv-ms-txt')).replace(/\s+/g, ' ')));
    check('the picked tab is remembered', (await sel()) === 'notes'); }

  // ---------- 7. tab choices from before Learn existed ----------
  for (const [old, want] of [['notes', 'learn'], ['answer', 'learn'], ['revision', 'learn']]) {
    await page.evaluate(t => { ui.focusTab = t; delete ui.lm; saveUi(); }, old);
    await page.reload(); await page.waitForTimeout(300);
    check(`a remembered "${old}" tab opens ${want} once`, (await sel()) === want);
  }
  await page.locator('#svDetail .fm-tab[data-tab="notes"]').click(); await page.reload(); await page.waitForTimeout(300);
  check('after that, choosing Notes sticks', (await sel()) === 'notes');
  await page.locator('#svDetail .fm-tab[data-tab="learn"]').click();

  // ---------- 8. merge rules ----------
  { const r = await page.evaluate(() => {
      const a = normMeta({ u: 5, ms: { x: { s: 2, p: 0, u: 10 }, y: { s: 1, p: 1, u: 30 } }, rc: { x: { h: [[1, 0], [3, 2]], u: 3 } } });
      const b = normMeta({ u: 9, ms: { x: { s: 4, p: 0, u: 20 }, y: { s: 3, p: 0, u: 5 }, z: { s: 1, p: 0, u: 1 } }, rc: { x: { h: [[2, 1], [3, 2]], u: 2 }, w: { h: [[7, 1]], u: 7 } } });
      const m = mergeMeta(a, b), n = mergeMeta(b, a);
      return { x: m.ms.x.s, y: m.ms.y.s + ':' + m.ms.y.p, z: m.ms.z.s, rcx: m.rc.x.h.map(e => e.join('-')).join(','), w: m.rc.w.h.length, same: JSON.stringify(m.ms) === JSON.stringify(n.ms) && JSON.stringify(m.rc) === JSON.stringify(n.rc),
        old: JSON.stringify(mergeMeta(a, normMeta({ u: 99, done: { q: 1 } })).ms) === JSON.stringify(a.ms) };
    });
    check('merge: newest mastery change per question wins', r.x === 4 && r.y === '1:1' && r.z === 1, JSON.stringify(r));
    check('merge: recall attempts from both devices are kept once, in time order', r.rcx === '1-0,2-1,3-2' && r.w === 1, r.rcx);
    check('merge: same result whichever side is first', r.same);
    check('merge: a copy without mastery fields removes nothing', r.old); }

  // ---------- 9. GitHub sync ----------
  await page.evaluate(() => { localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'me', repo: 'data', branch: 'main', path: 'data.json', token: 'github_pat_test' })); });
  await page.reload(); await page.waitForTimeout(600);
  await page.locator('#dlg button', { hasText: 'Upload' }).click(); await page.waitForTimeout(800);
  { const d = JSON.parse(remote.text || '{}');
    check('mastery and recall are in the GitHub file', d.meta && d.meta.ms.q1.s === 2 && d.meta.rc.q2.h.length === 2, remote.text ? '' : 'nothing uploaded'); }
  otherDevice(d => { d.meta.ms.q4 = { s: 3, p: 0, u: Date.now() + 50 }; d.meta.u = Date.now() + 50; });
  await page.evaluate(() => pull()); await page.waitForTimeout(300);
  check('another device’s mastery arrives', (await store()).meta.ms.q4.s === 3 && (await page.locator('#it-q4 .ms-pips').count()) + (await page.locator('.sv-ms-txt').count()) > 0);
  // Both sides change different questions before syncing: both are kept.
  await page.evaluate(() => { clearTimeout(flushT); msSet('q3', { s: 2 }); clearTimeout(flushT); });
  otherDevice(d => { d.meta.ms.q4 = { s: 4, p: 1, u: Date.now() + 5000 }; d.meta.rc.q2.h.push([Date.now() + 5000, 1]); d.meta.u = Date.now() + 5000; });
  await page.evaluate(() => pull()); await page.waitForTimeout(900);
  { const d = await store(), g = JSON.parse(remote.text);
    check('unsynced change here and a newer one there both survive', d.meta.ms.q3.s === 2 && d.meta.ms.q4.s === 4 && d.meta.ms.q4.p === 1 && d.meta.rc.q2.h.length === 3);
    check('the merged result is saved back to GitHub', g.meta.ms.q3.s === 2 && g.meta.ms.q4.s === 4 && g.meta.rc.q2.h.length === 3); }
  // A copy of the app from before mastery existed saves the file without ms / rc.
  otherDevice(d => { delete d.meta.ms; delete d.meta.rc; d.meta.done.q4 = Date.now() + 9000; d.meta.u = Date.now() + 9000; });
  await page.evaluate(() => pull()); await page.waitForTimeout(900);
  { const d = await store(), g = JSON.parse(remote.text);
    check('an older app version’s save does not wipe mastery here', d.meta.ms.q1.s === 2 && d.meta.ms.q4.s === 4 && d.meta.rc.q2.h.length === 3 && !!d.meta.done.q4);
    check('…and mastery is put back in the GitHub file', !!g.meta.ms && g.meta.ms.q1.s === 2 && g.meta.rc.q2.h.length === 3 && !!g.meta.done.q4); }
  await page.evaluate(() => { localStorage.removeItem('prep-tracker-github-v1'); }); await page.reload(); await page.waitForTimeout(300);

  // ---------- 10. sample chapter is never saved ----------
  { const r = await page.evaluate(() => { ui.showSample = true; const id = sampleSec().topics[0].items[0].id; msSet(id, { s: 2 }); rcAdd(id, 1); const d = JSON.parse(localStorage.getItem('prep-tracker-v1')); const shown = msOf(id); ui.showSample = false; saveUi(); return { saved: !!(d.meta.ms[id] || d.meta.rc[id]), shown, id }; });
    check('sample chapter mastery works but is never stored', !r.saved && r.shown === 2 && r.id.startsWith('smp_'), JSON.stringify(r)); }
  await page.reload(); await page.waitForTimeout(300);

  // ---------- 11. Focus mode ----------
  await page.locator('.sv-btn[data-act="focus"]').click(); await page.waitForTimeout(300);
  check('Focus mode has the same tabs and mastery bar', (await page.locator('.fm-focus .fm-tab').count()) === 4 && (await page.locator('.fm-focus .fm-mastery .fm-ms').count()) === 5);
  check('Focus mode: tabs on one row, mastery above the buttons', await page.evaluate(() => { const t = [...document.querySelectorAll('.fm-focus .fm-tab')].map(e => Math.round(e.getBoundingClientRect().top)); const m = document.querySelector('.fm-focus .fm-mastery').getBoundingClientRect(), b = document.querySelector('.fm-focus .fm-mark').getBoundingClientRect(); return new Set(t).size === 1 && m.bottom <= b.top + 1; }));
  { const want = (await page.evaluate(() => msOf(ui.focusItem))) === 3 ? 4 : 3; // a level that is not the current one (the current one would clear)
    await page.locator(`.fm-focus .fm-ms[data-s="${want}"]`).click();
    check('mastery can be set in Focus mode', (await page.evaluate(() => msOf(ui.focusItem))) === want); }
  check('Focus mode has the rhythm start control', await page.locator('.fm-focus .fm-rh-start').isVisible());
  await page.screenshot({ path: SHOT + 'learning-focus.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);

  // ---------- 12. notebook mode (completion off) ----------
  await page.evaluate(() => { ui.hideProg = true; ui.focusTab = 'resources'; saveUi(); render(); }); await page.waitForTimeout(200);
  check('notebook mode: Learn, Recall, Notes shown; hidden Resources tab falls back to Learn', (await page.evaluate(() => [...document.querySelectorAll('#svDetail .fm-tab')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.dataset.tab).join(','))) === 'learn,recall,notes' && (await sel()) === 'learn');
  check('notebook mode: mastery bar and pips shown, Done hidden', await page.locator('#svDetail .fm-mastery').isVisible() && (await page.locator('.ms-pips').count()) > 0 && !(await page.locator('#svDetail .fm-mark').isVisible()));
  await page.evaluate(() => { ui.hideProg = false; ui.focusTab = 'learn'; saveUi(); render(); });

  // ---------- 12a. 3-2-1 note frame ----------
  const FRAME = '**3 key points**\n- \n- \n- \n\n**2 details**\n- \n- \n\n**1 example**\n- ';
  const open = (id, tab) => page.evaluate(([id, tab]) => { ui.focusItem = id; ui.svNone = false; ui.svSel = null; ui.focusTab = tab; saveUi(); render(); }, [id, tab]);
  const item = async id => (await store()).secs.sb.topics.flatMap(t => t.items).find(i => i.id === id);
  await open('q1', 'notes'); await page.waitForTimeout(150);
  check('3-2-1: no chip on a question that has notes', (await page.locator('#fm-321').count()) === 0);
  await open('q3', 'notes'); await page.waitForTimeout(150);
  check('3-2-1: chip on an empty note, 26px, nothing inserted yet', await page.locator('#fm-321').isVisible() && Math.round((await page.locator('#fm-321').boundingBox()).height) === 26 && (await page.locator('#focus-n').inputValue()) === '' && (await txt('#fm-321')) === 'Start with 3-2-1');
  check('3-2-1: hint says a little is plenty and none is fine', /3 key points, 2 details and 1 example are plenty\. Writing none is fine\./.test(await txt('#svDetail .fm-hint')));
  await page.locator('#fm-321').click(); await page.waitForTimeout(150);
  { const st = await page.evaluate(() => { const t = document.querySelector('#focus-n'); return { v: t.value, at: t.selectionStart, end: t.selectionEnd, focused: document.activeElement === t, shown: !t.hidden, chip: document.querySelector('#fm-321').hidden }; });
    check('3-2-1: click puts the frame in the editor, caret after the first "- "', st.v === FRAME && st.at === FRAME.indexOf('- ') + 2 && st.end === st.at && st.focused && st.shown, JSON.stringify(st).slice(0, 160));
    check('3-2-1: chip hides once the note has text', st.chip === true);
    check('3-2-1: an untouched frame is not stored as a note', !(await item('q3')).n); }
  await page.evaluate(() => document.execCommand('undo')); await page.waitForTimeout(100);
  check('3-2-1: the editor’s undo takes the frame out again', (await page.locator('#focus-n').inputValue()) === '' && await page.locator('#fm-321').isVisible());
  await page.locator('#fm-321').click(); await page.waitForTimeout(100);
  await page.locator('.sv-crumb').click(); await page.waitForTimeout(200);
  check('3-2-1: leaving an untouched frame empties the note again', (await page.locator('#focus-n').inputValue()) === '' && await page.locator('#fm-321').isVisible() && !(await item('q3')).n);
  check('3-2-1: an untouched frame never counts as “with my notes”', (await page.evaluate(() => rvPool({ scope: 'all', pick: 'notes' }).includes('q3'))) === false);
  await page.locator('#fm-321').click(); await page.keyboard.type('Bean is created, then wired'); await page.waitForTimeout(700);
  { const it = await item('q3');
    check('3-2-1: typing into the frame auto-saves the note', it.n === FRAME.replace('- ', '- Bean is created, then wired') && it.ut > 1, JSON.stringify(it.n).slice(0, 80)); }
  await page.locator('.sv-crumb').click(); await page.waitForTimeout(200);
  check('3-2-1: a filled frame shows as a normal note, chip gone', (await txt('#focus-preview-n')).includes('Bean is created, then wired') && !(await page.locator('#fm-321').isVisible()));
  await open('q3', 'learn'); await page.waitForTimeout(150);
  check('3-2-1: the note is in Learn under My notes', (await txt('.fm-learn-notes')).includes('Bean is created, then wired'));
  await page.evaluate(() => touchSec('sb', x => { delete x.topics[0].items[2].n; })); // q3 back to an empty note

  // ---------- 12b. 15 / 3 / 2 study rhythm ----------
  const rh = () => page.evaluate(() => ui.rh ? { id: ui.rh.id, ph: ui.rh.ph } : null);
  const left = () => page.evaluate(() => { const b = document.querySelector('[data-rh-live]'); if (!b) return -1; const [m, s2] = b.textContent.split(':').map(Number); return m * 60 + s2; });
  await open('q2', 'recall'); await page.waitForTimeout(150);
  { const b = await page.locator('#svDetail .fm-rh-start').boundingBox();
    check('rhythm: “15 · 3 · 2” start control on the card, 32px', (await txt('#svDetail .fm-rh-start')).replace(/\s+/g, ' ').trim() === '15 · 3 · 2' && Math.round(b.height) === 32 && (await page.locator('.fm-rh').count()) === 0); }
  const metaBefore = JSON.stringify((await store()).meta);
  await page.locator('#svDetail .fm-rh-start').click(); await page.waitForTimeout(300);
  { const u = await page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-ui-v1')));
    check('rhythm: starts on this question and starts the study timer (no task)', u.rh && u.rh.id === 'q2' && u.rh.ph === 0 && u.tmr && !u.tmr.kid && await page.locator('#tmr').isVisible());
    check('rhythm: opens Learn and shows the strip with a 15:00 countdown', (await sel()) === 'learn' && [899, 900].includes(await left()) && (await page.locator('.fm-rh [aria-current="step"]').innerText()).startsWith('Learn') && /Notes 3m/.test(await txt('.fm-rh')) && /Recall 2m/.test(await txt('.fm-rh')));
    check('rhythm: start control gives way to the strip', (await page.locator('#svDetail .fm-rh-start').count()) === 0);
    check('rhythm: device-only, nothing new in synced data', JSON.stringify((await store()).meta) === metaBefore); }
  await page.reload(); await page.waitForTimeout(500);
  check('rhythm: survives a reload', (await rh())?.ph === 0 && await page.locator('.fm-rh').isVisible() && (await left()) > 880);
  // From here the clock is ours: adv() moves it on and counts as activity (so the 5-minute idle stop stays out of it).
  await page.evaluate(() => { const real = Date.now.bind(Date); window.__sk = 0; Date.now = () => real() + window.__sk; });
  const adv = async (sec, idle) => { await page.evaluate(([s2, idle]) => { window.__sk += s2 * 1000; if (ui.tmr && !idle) ui.tmr.la = Date.now(); }, [sec, !!idle]); await page.waitForTimeout(800); };
  await adv(60);
  check('rhythm: the countdown follows the timer tick', (await left()) >= 835 && (await left()) <= 842, String(await left()));
  await page.locator('#tmr [data-act="tm-pause"]').click(); const paused = await left(); await adv(120);
  check('rhythm: pausing the timer pauses the rhythm', (await left()) === paused && (await rh())?.ph === 0, paused + ' → ' + (await left()));
  await page.locator('#tmr [data-act="tm-pause"]').click(); await page.waitForTimeout(200);
  await adv(paused + 2);
  check('rhythm: after 15 min it moves to Notes and says so', (await rh())?.ph === 1 && (await sel()) === 'notes' && (await txt('#toast')).includes('3 min: jot what is easy to forget') && (await page.locator('.fm-rh [aria-current="step"]').innerText()).startsWith('Notes'));
  check('rhythm: finished phases are marked', (await page.locator('.fm-rh .fm-rh-ph[data-done="true"]').count()) === 1);
  await page.locator('#focus-n').click(); await page.keyboard.type('mid-thought'); await page.waitForTimeout(300);
  await adv(3 * 60 + 2);
  { const st = await page.evaluate(() => ({ tab: fmTab(), focused: document.activeElement && document.activeElement.id, v: document.querySelector('#focus-n')?.value }));
    check('rhythm: a boundary while typing only toasts; tab, focus and text stay', (await rh())?.ph === 2 && st.tab === 'notes' && st.focused === 'focus-n' && st.v === 'mid-thought' && (await txt('#toast')).includes('2 min: explain it without notes'), JSON.stringify(st));
    check('rhythm: the strip still moves on to Recall', (await page.locator('.fm-rh [aria-current="step"]').innerText()).startsWith('Recall')); }
  await page.locator('.fm-rh [data-act="rh-skip"]').click(); await page.waitForTimeout(300);
  check('rhythm: the last phase ends the round, points at mastery, timer keeps running', (await rh()) === null && (await page.locator('.fm-rh').count()) === 0 && (await txt('#toast')).includes('Round done · set your mastery below') && (await page.evaluate(() => !!ui.tmr)) && await page.locator('#svDetail .fm-rh-start').isVisible());
  check('rhythm: note typed during the round was saved', (await item('q2')).n === 'mid-thought');
  await page.locator('#svDetail .fm-rh-start').click(); await page.waitForTimeout(300);
  await page.locator('.fm-rh [data-act="rh-skip"]').click(); await page.waitForTimeout(300);
  check('rhythm: clicking the current phase skips to the next', (await rh())?.ph === 1 && (await sel()) === 'notes' && [179, 180].includes(await left()), String(await left()));
  await page.locator('.fm-rh [data-act="rh-stop"]').click(); await page.waitForTimeout(300);
  check('rhythm: Stop ends the rhythm only', (await rh()) === null && (await page.evaluate(() => !!ui.tmr)) && (await page.locator('.fm-rh').count()) === 0);
  await page.locator('#svDetail .fm-rh-start').click(); await page.waitForTimeout(300);
  await pick('q1');
  check('rhythm: moving to another question ends it', (await rh()) === null && (await page.locator('.fm-rh').count()) === 0 && (await page.evaluate(() => !!ui.tmr)));
  await page.locator('#svDetail .fm-rh-start').click(); await page.waitForTimeout(300);
  await page.locator('#tmr [data-act="tm-stop"]').click(); await page.waitForTimeout(300);
  check('rhythm: stopping the timer ends it', (await rh()) === null && (await page.evaluate(() => !ui.tmr)) && (await page.locator('.fm-rh').count()) === 0);
  await page.locator('#svDetail .fm-rh-start').click(); await page.waitForTimeout(300);
  await adv(6 * 60, true);
  check('rhythm: the 5-minute idle stop ends it too', (await rh()) === null && (await page.evaluate(() => !ui.tmr)) && (await page.locator('.fm-rh').count()) === 0);
  await page.evaluate(() => { ui.rhMin = [1, 1, 1]; render(); });
  check('rhythm: durations can be overridden (ui.rhMin)', (await txt('#svDetail .fm-rh-start')).replace(/\s+/g, ' ').trim() === '1 · 1 · 1');
  await page.evaluate(() => { delete ui.rhMin; ui.focusTab = 'learn'; saveUi(); render(); });
  await page.screenshot({ path: SHOT + 'learning-rhythm-off.png' });

  // ---------- 13. themes ----------
  for (const th of ['notebook', 'notebook-dark']) {
    await page.evaluate(t => { ui.theme = t; saveUi(); applyTheme(); render(); }, th); await page.waitForTimeout(150);
    const c = await page.evaluate(() => { const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      const bgOf = e => { for (let x = e; x; x = x.parentElement) { const b = getComputedStyle(x).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && !/color\(/.test(b)) return b; } return 'rgb(255,255,255)'; };
      const e = document.querySelector('#svDetail .fm-ms[aria-pressed="false"]:not([data-reached="true"])') || document.querySelector('#svDetail .fm-ms-l'), a = lum(getComputedStyle(e).color), b = lum(bgOf(e)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); });
    check(`${th}: mastery labels readable (contrast ≥ 4.5)`, c >= 4.5, c.toFixed(2));
    await page.screenshot({ path: SHOT + 'learning-' + th + '.png' });
  }
  await page.evaluate(() => { ui.theme = 'neetcode'; saveUi(); applyTheme(); render(); });

  // ---------- 14. phones ----------
  for (const [name, mobApp, w] of [['classic phone', false, 390], ['app-style phone', true, 375]]) {
    await page.setViewportSize({ width: w, height: 812 });
    await page.evaluate(m => { ui.mobApp = m; ui.focusItem = 'q1'; ui.focusTab = 'learn'; ui.mt = 'study'; ui.mScr = 'note'; ui.focus = false; saveUi(); }, mobApp);
    await page.goto(BASE + '#sec-sb'); await page.reload(); await page.waitForTimeout(400);
    if (!mobApp) { // classic list: open the topic, then the question
      if (!(await page.locator('#it-q1 .qb').count())) await page.locator('.tt[data-act="topic"]', { hasText: 'Core' }).click();
      if (!(await page.locator('#it-q1 .fm-mastery').count())) await page.locator('#it-q1 .qb').click();
      await page.waitForTimeout(300); }
    const m = await page.evaluate(() => { const bar = document.querySelector('.fm-mastery'); if (!bar) return null; const r = bar.getBoundingClientRect();
      return { over: document.documentElement.scrollWidth - innerWidth, inside: r.left >= 0 && r.right <= innerWidth + 1, clipped: [...bar.querySelectorAll('.fm-ms-seg .fm-ms')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), h: Math.round(r.height), tab: (document.querySelector('.fm-tab[aria-selected="true"]') || {}).dataset?.tab }; });
    check(`${name}: mastery bar fits, labels not cut, no sideways scroll`, !!m && m.over <= 0 && m.inside && m.clipped.length === 0 && m.h >= 32 && m.h <= 36, JSON.stringify(m)); // 32px tap targets, one row
    if (m) { const want = (await page.evaluate(() => msOf('q1'))) === 4 ? 1 : 4;
      await page.locator(`.fm-ms[data-s="${want}"]`).click(); await page.waitForTimeout(150);
      check(`${name}: one tap sets mastery`, (await store()).meta.ms.q1.s === want && (await page.locator('#it-q1 .ms-pips, .fm-ms[aria-pressed="true"]').count()) > 0); }
    if (m && mobApp) {
      check(`${name}: opens on Learn`, m.tab === 'learn');
      await page.locator('.fm-tab[data-tab="recall"]').click(); await page.locator('[data-act="rc-show"]').click();
      check(`${name}: recall ratings fit the screen`, await page.evaluate(() => [...document.querySelectorAll('[data-act="rc-grade"]')].every(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.right <= innerWidth; })));
      await page.locator('.fm-tab[data-tab="learn"]').click();
      const footH = Math.round((await page.locator('.fm-foot').boundingBox()).height);
      await page.locator('.fm-rh-start').click(); await page.waitForTimeout(300);
      const fit = await page.evaluate(() => { const e = document.querySelector('.fm-rh'); if (!e) return null; const r = e.getBoundingClientRect(), tops = [...e.children].filter(c => c.getBoundingClientRect().width > 0).map(c => Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2));
        return { in: r.left >= 0 && r.right <= innerWidth + 1, rows: new Set(tops).size, h: Math.round(r.height), over: document.documentElement.scrollWidth - innerWidth, foot: Math.round(document.querySelector('.fm-foot').getBoundingClientRect().height) }; });
      check(`${name}: rhythm strip fits ${w}px on one row; footer no taller`, !!fit && fit.in && fit.rows === 1 && fit.h <= 34 && fit.over <= 0 && fit.foot === footH, JSON.stringify(fit));
      await page.screenshot({ path: SHOT + 'learning-phone-rhythm.png' });
      await page.locator('.fm-rh [data-act="rh-stop"]').click(); await page.waitForTimeout(200);
      await page.evaluate(() => { tmStop(true); ui.focusItem = 'q3'; ui.focusTab = 'notes'; saveUi(); render(); }); await page.waitForTimeout(200);
      check(`${name}: 3-2-1 chip on the note screen, finger-sized`, await page.locator('#fm-321').isVisible() && Math.round((await page.locator('#fm-321').boundingBox()).height) >= 32);
      await page.evaluate(() => { ui.focusItem = 'q1'; ui.focusTab = 'learn'; saveUi(); render(); }); }
    await page.screenshot({ path: SHOT + 'learning-' + (mobApp ? 'phone-app' : 'phone-classic') + '.png' });
  }

  check('no JS errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const fails = results.filter(r => r.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
