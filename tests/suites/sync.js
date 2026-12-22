async page => {
  // Sync between two devices over a fake GitHub (nothing leaves the machine): notes.json only, data.json never touched,
  // newest copy wins per note, both-sides edits keep a copy, ticks from both devices are kept, images, offline, errors, connect.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  // ---- in-memory fake of the GitHub API ----
  const OLD = JSON.stringify({ format: 'prep-tracker-github', v: 1, meta: {}, secs: {} });
  const remote = { files: { 'data.json': { text: OLD, sha: 's0' } }, n: 0, puts: {}, fail: 0, repoPrivate: true };
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  const handler = async route => {
    const req = route.request(), u = new URL(req.url()), json = (status, o) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (remote.fail) return json(remote.fail, { message: 'Bad credentials' });
    if (u.pathname === '/user') return json(200, { login: 'me' });
    if (u.pathname === '/repos/me/data') return json(200, { name: 'data', private: remote.repoPrivate, default_branch: 'main' });
    const m = /^\/repos\/me\/data\/contents\/(.+)$/.exec(u.pathname); if (!m) return json(404, { message: 'Not Found' });
    const path = decodeURIComponent(m[1]), f = remote.files[path];
    if (req.method() === 'GET') {
      if (!f) return json(404, { message: 'Not Found' });
      if ((req.headers().accept || '').includes('raw')) return route.fulfill({ status: 200, contentType: 'text/plain', body: f.text });
      return json(200, { sha: f.sha, encoding: 'base64', content: b64(f.text) });
    }
    if (req.method() === 'PUT') {
      const body = JSON.parse(req.postData()); remote.puts[path] = (remote.puts[path] || 0) + 1;
      if ((body.sha || null) !== (f ? f.sha : null)) return json(f ? 409 : 422, { message: 'sha mismatch' });
      remote.files[path] = { text: Buffer.from(body.content, 'base64').toString('utf8'), sha: 's' + (++remote.n) };
      return json(200, { content: { sha: remote.files[path].sha }, commit: {} });
    }
    return json(405, {});
  };
  const browser = page.context().browser();
  const mk = async (gh = true) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), P = await ctx.newPage();
    await P.route('https://api.github.com/**', handler); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE + 'manifest.webmanifest');
    await P.evaluate(g => { localStorage.clear(); localStorage.setItem('prep-notes-ui-v1', JSON.stringify({ noHabits: 1 })); if (g) localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'me', repo: 'data', branch: 'main', path: 'data.json', token: 'github_pat_test' })); }, gh);
    await P.goto('about:blank'); await P.goto(BASE); await P.waitForTimeout(700); return { ctx, P };
  };
  const syncNow = P => P.evaluate(async () => { const w = async f => { for (let i = 0; i < 60 && f(); i++) await new Promise(r => setTimeout(r, 100)); }; await w(() => syncing); await sync(); await w(() => syncing || syncAgain); await w(() => syncing); });
  const file = () => JSON.parse(remote.files['notes.json'].text);
  const status = P => P.evaluate(() => document.querySelector('#strip .s-sync').textContent);
  const a = await mk(), b = await mk(), A = a.P, B = b.P;
  try {
  // ---------- A writes, the file appears, the old file is left alone ----------
  await A.keyboard.type('Alpha'); await A.keyboard.press('Enter'); await A.keyboard.type('first version'); await A.waitForTimeout(600);
  await syncNow(A);
  const aid = await A.evaluate(() => cur);
  check('a note is saved to notes.json', !!remote.files['notes.json'] && file().notes[aid].body === 'first version' && file().format === 'prep-notes');
  check('status says Synced', (await status(A)) === 'Synced');
  check('the old app\'s data.json is never written', remote.files['data.json'].text === OLD && !remote.puts['data.json']);
  check('a blank note is not uploaded', Object.keys(file().notes).length === 1);

  // ---------- B gets it; idle devices do not keep saving ----------
  await syncNow(B);
  check('the other device gets the note in its Inbox', await B.evaluate(i => !!D.notes[i] && D.notes[i].body === 'first version' && [...document.querySelectorAll('#side .row[data-n]')].some(r => r.textContent === 'Alpha'), aid));
  const puts = remote.puts['notes.json'];
  await syncNow(A); await syncNow(B); await syncNow(A); await syncNow(B);
  check('with nothing new, neither device saves again', remote.puts['notes.json'] === puts, puts + ' → ' + remote.puts['notes.json']);

  // ---------- an edit on B reaches A, also while A has the note open ----------
  await B.evaluate(i => { location.hash = '#/n/' + i; }, aid); await B.waitForTimeout(400); await B.click('.prose'); await B.keyboard.press('Meta+ArrowDown'); await B.keyboard.type(' plus B'); await B.waitForTimeout(600);
  await syncNow(B); await syncNow(A);
  check('the newer text wins and the open editor shows it', (await A.evaluate(i => D.notes[i].body, aid)) === 'first version plus B' && (await A.evaluate(() => document.querySelector('.prose').textContent)) === 'first version plus B');

  // ---------- both edit the same note before syncing: newest wins, the other text is kept as a copy ----------
  await A.click('.prose'); await A.keyboard.press('Meta+ArrowDown'); await A.keyboard.type(' / A offline'); await A.waitForTimeout(600);
  await B.waitForTimeout(30); await B.click('.prose'); await B.keyboard.press('Meta+ArrowDown'); await B.keyboard.type(' / B offline'); await B.waitForTimeout(600);
  await syncNow(A); await syncNow(B); await syncNow(A);
  const titles = P => P.evaluate(() => live().map(n => titleOf(n) + '=' + n.body).sort().join(' || '));
  check('B, edited last, keeps its text and A\'s text survives as a copy', (await titles(B)) === 'Alpha (copy from another device)=first version plus B / A offline || Alpha=first version plus B / B offline', await titles(B));
  check('both devices end up the same', (await titles(A)) === (await titles(B)), await titles(A));

  // ---------- Trash travels ----------
  await A.evaluate(i => trashNote(i), aid); await A.waitForTimeout(400);   // the row folds away first, then the note goes to Trash
  await syncNow(A); await syncNow(B);
  check('a note trashed on one device is in Trash on the other', await B.evaluate(i => D.notes[i].del > 0 && !live().some(n => n.id === i) && (document.querySelector('.side-foot a[href="#/trash"] .n') || {}).textContent === '1', aid));

  // ---------- folders and habits travel; ticks from both devices are kept ----------
  await A.evaluate(() => { const f = addFolder('System design'); const t = Date.now(); D.habits = { list: [{ id: 'h1', name: 'Solve', by: '', where: '', min: '', auto: 0, from: today() }, { id: 'h2', name: 'Write', by: '', where: '', min: '', auto: 0, from: today() }], start: today(), base: { r: 0, b: 0 }, m21: '', u: t }; persist(); renderAll(); });
  await syncNow(A); await syncNow(B);
  const bOnToday = await B.evaluate(() => document.body.dataset.screen);   // habits that arrive open Today, which needs no habit pill in the header
  await B.evaluate(() => { location.hash = '#/'; }); await B.waitForTimeout(300);
  check('folders and the habit list reach the other device', bOnToday === 'today' && await B.evaluate(() => folders().map(f => f.name).join() === 'System design' && D.habits.list.length === 2 && (document.querySelector('#strip .s-n') || {}).textContent === '0 of 2 done'), bOnToday);
  await A.evaluate(() => { const f = folders()[0], t = Date.now(); f.c = 14; f.u = t; D.tagc.resume = { c: '#112233', u: t }; persist(); });
  await syncNow(A); await syncNow(B);
  check('a folder colour and a tag colour reach the other device', await B.evaluate(() => fcOf(folders()[0]) === '#4F7A84' && tagCol('resume') === '#112233'));
  await A.evaluate(() => tick('h1')); await B.evaluate(() => tick('h2'));
  await syncNow(A); await syncNow(B); await syncNow(A);
  check('a tick on each device: both devices show the day complete', await A.evaluate(() => complete(today())) && await B.evaluate(() => complete(today())) && (await A.evaluate(() => document.querySelector('#strip .s-n').textContent)) === 'All done');
  await A.waitForTimeout(20); await A.evaluate(() => tick('h1')); await syncNow(A); await syncNow(B);
  check('a later untick also travels', (await B.evaluate(() => ticked(today(), 'h1'))) === false && await B.evaluate(() => ticked(today(), 'h2')));

  // ---------- images: one file each, fetched when the other device needs it ----------
  await A.keyboard.press('Alt+Shift+KeyN'); await A.waitForTimeout(300); await A.keyboard.type('Pic'); await A.keyboard.press('Enter');
  await A.evaluate(async () => { const c = document.createElement('canvas'); c.width = 30; c.height = 10; c.getContext('2d').fillRect(0, 0, 30, 10); const blob = await new Promise(r => c.toBlob(r, 'image/png')); await addImage(new File([blob], 's.png', { type: 'image/png' })); });
  await A.waitForTimeout(700); await syncNow(A);
  const img = Object.keys(remote.files).filter(k => k.startsWith('notes-img/'));
  check('an image is uploaded as its own file, not inside notes.json', img.length === 1 && remote.files[img[0]].text.startsWith('data:image/png') && !remote.files['notes.json'].text.includes('data:image'));
  await syncNow(A);
  check('it is uploaded once', remote.puts[img[0]] === 1);
  await syncNow(B); const pid = await A.evaluate(() => cur);
  await B.evaluate(i => { location.hash = '#/n/' + i; }, pid); await B.waitForTimeout(900);
  check('the other device downloads and shows it', await B.evaluate(() => { const i = document.querySelector('.prose img'); return !!i && i.src.startsWith('data:image/png') && i.naturalWidth === 30; }));

  // ---------- offline: saved here, synced when back ----------
  await a.ctx.setOffline(true); await A.evaluate(() => window.dispatchEvent(new Event('offline'))); await A.waitForTimeout(100);
  check('offline is shown in words', (await status(A)) === 'Offline · saved on this device');
  await A.click('.prose'); await A.keyboard.press('Meta+ArrowDown'); await A.keyboard.type('typed offline'); await A.waitForTimeout(600);
  check('offline edits are kept in this browser', (await A.evaluate(() => JSON.parse(localStorage.getItem('prep-notes-v2')).notes[cur].body)).includes('typed offline'));
  await a.ctx.setOffline(false); await A.evaluate(() => window.dispatchEvent(new Event('online'))); await syncNow(A);
  check('back online they are synced', (await status(A)) === 'Synced' && file().notes[pid].body.includes('typed offline'));

  // ---------- a refused token: nothing lost, said plainly ----------
  remote.fail = 401; await A.keyboard.type(' more'); await A.waitForTimeout(600); await syncNow(A);
  const failSt = await status(A), failBody = await A.evaluate(() => D.notes[cur].body);
  await A.click('#strip .s-sync'); await A.waitForTimeout(200);   // the pill opens a popover that gives the reason
  const failWhy = await A.evaluate(() => { const e = document.querySelector('#pop:not([hidden]) #spAt .sp-err'); return e ? e.textContent : ''; });
  await A.keyboard.press('Escape'); await A.waitForTimeout(100);
  check('a failed save says so and keeps the note here', failSt === 'Sync failed · saved on this device' && failBody.includes('more') && failWhy === 'GitHub says the token is wrong or expired.', failSt + ' / ' + failWhy);
  remote.fail = 0; await syncNow(A);
  check('the next try goes through', (await status(A)) === 'Synced' && file().notes[pid].body.includes('more'));

  // ---------- a device that has never seen the habits must not ask for them again ----------
  const fresh = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), P = await ctx.newPage(); await P.route('https://api.github.com/**', handler); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE + 'manifest.webmanifest'); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'me', repo: 'data', branch: 'main', path: 'data.json', token: 'github_pat_test' })); });
    await P.goto(BASE); await P.waitForTimeout(900); return { ctx, P }; };
  const habitsU = () => file().habits.u;
  const u0 = habitsU();
  const d = await fresh(), Dv = d.P;
  check('a phone opened for the first time waits for the sync and opens on Today, not on "Start day 1"', (await Dv.evaluate(() => document.body.dataset.screen)) === 'today' && (await Dv.evaluate(() => D.habits.list.map(h => h.name).join())) === 'Solve,Write' && (await Dv.evaluate(() => !document.querySelector('#setupP .su') && !document.body.classList.contains('waiting'))), await Dv.evaluate(() => document.body.dataset.screen));
  check('the habits on GitHub are left as they were', habitsU() === u0);
  await d.ctx.close();
  remote.fail = 500; const e2 = await fresh(), Ev = e2.P;
  check('if that first sync fails, setup is shown, as nothing is known yet', (await Ev.evaluate(() => document.body.dataset.screen)) === 'setup');
  remote.fail = 0; await syncNow(Ev); await Ev.waitForTimeout(300);
  check('when the habits then arrive, setup is left for Today and the phone says why', (await Ev.evaluate(() => document.body.dataset.screen)) === 'today' && (await Ev.textContent('#toast')) === 'Habits loaded from your other device' && (await Ev.evaluate(() => D.habits.list.length)) === 2 && habitsU() === u0, await Ev.evaluate(() => document.body.dataset.screen + ' ' + document.querySelector('#toast').textContent));
  await e2.ctx.close();

  // ---------- connecting a new device ----------
  const c = await mk(false), C = c.P;
  check('a device that is not connected says Sync off', (await status(C)) === 'Sync off');
  await C.click('#strip .s-sync'); await C.waitForTimeout(200);   // the pill opens a popover; its "Set up sync" opens the dialog
  check('the Sync off popover offers to set up sync', await C.evaluate(() => !document.querySelector('#pop').hidden && document.querySelector('#pop [data-pop="setup"]').textContent === 'Set up sync'));
  await C.click('#pop [data-pop="setup"]'); await C.waitForTimeout(200);
  check('the dialog asks for a repo name and a token, pre-filled', await C.evaluate(() => document.querySelector('#dlg').open && document.querySelector('#ghRepo').value === 'prep-tracker-data' && document.querySelector('#ghTok').type === 'password'));
  await C.fill('#ghRepo', 'data');
  check('an empty token is refused: Connect stays off until a token is pasted', await C.evaluate(() => document.querySelector('#ghGo').disabled));
  await C.fill('#ghTok', 'ghp_classic'); await C.click('#ghGo'); await C.waitForTimeout(200);
  check('a classic token is refused before any request', (await C.textContent('#ghErr')).startsWith('That is a classic token') && await C.evaluate(() => document.querySelector('#dlg').open));
  remote.repoPrivate = false; await C.fill('#ghTok', 'github_pat_new'); await C.click('#ghGo'); await C.waitForTimeout(400);
  check('a public repo is refused', (await C.textContent('#ghErr')).startsWith('me/data is public'));
  remote.repoPrivate = true; await C.click('#ghGo'); await C.waitForTimeout(500); await syncNow(C);
  check('connected: the notes arrive and the old file path is kept for the old app', (await C.evaluate(() => live().some(n => n.title === 'Pic'))) && (await C.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-github-v1')).path)) === 'data.json' && (await status(C)) === 'Synced');
  check('data.json is still untouched at the end', remote.files['data.json'].text === OLD && !remote.puts['data.json']);
  await c.ctx.close();
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 240)); }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await a.ctx.close(); await b.ctx.close();
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
