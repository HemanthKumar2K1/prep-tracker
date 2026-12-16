async page => {
  // Moving from the old app: backup offered once, chapters become folders, only notes you wrote come along,
  // the old data is left exactly as it was, two devices make the same notes, and legacy.html still opens the old app.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const built = { secs: [{ id: 'sb', name: 'Spring Boot', u: 5, topics: [{ id: 't1', name: 'Overview', items: [{ id: 'q1', q: 'What is Spring Boot?', a: 'Built-in answer', tags: ['core'] }, { id: 'q2', q: 'Starters', a: 'Built-in' }] }, { id: 't2', name: 'Web layer', items: [{ id: 'q3', q: 'DispatcherServlet', a: 'x' }] }] }], mig: {} };
  const old = { meta: { u: 9, order: ['sb', 'mine'], known: ['sb'], done: {}, rev: { q1: 1 }, notes: 'General scratch', notesU: 7 }, dirty: {}, secs: {
    sb: { id: 'sb', name: 'Spring Boot', u: 100, imgs: { imgA: PNG }, topics: [
      { id: 't1', name: 'Overview', n: 'Topic overview text', items: [{ id: 'q1', q: 'What is Spring Boot?', a: 'Built-in answer', tags: ['core'], n: 'My own words about boot\n\n![image](img:imgA)', deep: 'Deep stuff' }, { id: 'q2', q: 'Starters', a: 'Built-in' }] },
      { id: 't2', name: 'Web layer', items: [{ id: 'q3', q: 'DispatcherServlet', a: 'x', n: 'Front controller' }] }] },
    mine: { id: 'mine', name: 'Kafka', u: 200, topics: [{ id: 't9', name: 'Basics', items: [{ id: 'q9', q: 'Kafka, my version', a: '', n: 'A log, not a queue', tags: ['resume'] }, { id: 'q10', q: 'Own with answer only', a: 'Answer I wrote' }] }] } } };
  const browser = page.context().browser();
  const mk = async seed => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.addInitScript(() => { window.__dl = []; const mkUrl = URL.createObjectURL; const blobs = new Map(); URL.createObjectURL = b => { const u = mkUrl.call(URL, b); blobs.set(u, b); return u; };
      const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { const b = blobs.get(this.href); b.text().then(t => window.__dl.push({ n: this.download, t })); return; } return click.call(this); }; });
    await P.goto(BASE + 'manifest.webmanifest');
    await P.evaluate(([b, o, s]) => { localStorage.clear(); if (s) { localStorage.setItem('prep-tracker-built-v1', JSON.stringify(b)); localStorage.setItem('prep-tracker-v1', JSON.stringify(o)); } }, [built, old, seed]);
    await P.goto('about:blank'); await P.goto(BASE); await P.waitForTimeout(600); return { ctx, P };
  };
  const shape = P => P.evaluate(() => JSON.stringify({ f: folders().map(f => f.id + ':' + f.name), n: Object.values(D.notes).sort((a, b) => a.id.localeCompare(b.id)).map(n => [n.id, n.title, n.body, n.tags.join(','), n.folder, n.u]) }));
  const a = await mk(true), A = a.P;
  try {
  // ---------- the backup dialog ----------
  check('old data found: a backup is offered before anything else', await A.evaluate(() => document.querySelector('#dlg').open && document.querySelector('#dlg h2').textContent === 'Back up before simplifying' && document.querySelector('#dlg .btn.pri').textContent === 'Download backup and continue'));
  check('nothing is migrated until an answer is given', (await A.evaluate(() => localStorage.getItem('prep-notes-v2'))) === null);
  const rawOld = await A.evaluate(() => localStorage.getItem('prep-tracker-v1'));
  await A.click('#dlg button[value="backup"]'); await A.waitForTimeout(600);
  const dl = await A.evaluate(() => window.__dl);
  const bk = dl.length ? JSON.parse(dl[0].t) : {};
  check('the backup is a file the old app can import', dl.length === 1 && /^prep-tracker-backup-\d{4}-\d\d-\d\d\.json$/.test(dl[0].n) && bk.format === 'prep-tracker-github' && bk.secs.mine.name === 'Kafka' && bk.defaults.secs[0].id === 'sb' && bk.meta.notes === 'General scratch');

  // ---------- what comes along ----------
  check('chapters become folders, in their old order', (await A.evaluate(() => folders().map(f => f.name).join())) === 'Spring Boot,Kafka');
  const n = id => A.evaluate(i => D.notes[i] || null, id);
  const q1 = await n('m_q1');
  check('a question with your notes becomes a note: its title, your words, the deep dive', !!q1 && q1.title === 'What is Spring Boot?' && q1.body === 'My own words about boot\n\n![image](img:imgA)\n\n## Deep dive\n\nDeep stuff' && q1.folder === 'mf_sb', JSON.stringify(q1));
  check('its tags stay; the topic and the star become tags', !!q1 && q1.tags.join() === 'core,overview,starred', q1 && q1.tags.join());
  check('a built-in question you never wrote on is left behind', (await n('m_q2')) === null);
  check('a topic overview becomes a note', ((await n('mo_t1')) || {}).body === 'Topic overview text' && ((await n('mo_t1')) || {}).title === 'Overview: overview');
  check('a chapter with one topic adds no topic tag', ((await n('m_q9')) || {}).tags.join() === 'resume');
  check('your own question with only an answer keeps the answer', ((await n('m_q10')) || {}).body === 'Answer I wrote');
  check('General notes land in the Inbox', ((await n('m_general')) || {}).body === 'General scratch' && ((await n('m_general')) || {}).folder === null);
  check('six notes in all', (await A.evaluate(() => live().length)) === 6, String(await A.evaluate(() => live().length)));
  check('pasted images come along', await A.evaluate(() => IMG.has('imgA') && IMG.get('imgA').d.startsWith('data:image/png')));
  check('the old data is left exactly as it was', (await A.evaluate(() => localStorage.getItem('prep-tracker-v1'))) === rawOld && (await A.evaluate(() => !!localStorage.getItem('prep-tracker-built-v1'))));
  check('then habits are asked for', (await A.evaluate(() => document.body.dataset.screen)) === 'setup');
  await A.keyboard.press('Escape'); await A.waitForTimeout(400);
  await A.evaluate(() => { location.hash = '#/n/m_q1'; }); await A.waitForTimeout(500);
  check('a migrated note opens with its image and headings', await A.evaluate(() => !!document.querySelector('.prose h2') && !!document.querySelector('.prose img[data-img="imgA"]') && document.querySelector('.prose img').src.startsWith('data:image/png')));
  check('opening it does not rewrite it', (await n('m_q1')).body === q1.body && (await n('m_q1')).u === q1.u);
  const shapeA = await shape(A);
  await A.reload(); await A.waitForTimeout(500);
  check('the dialog shows once only', !(await A.evaluate(() => document.querySelector('#dlg').open)) && (await shape(A)) === shapeA);

  // ---------- a second device with the same old data makes the same notes ----------
  const b = await mk(true), B = b.P;
  await B.click('#dlg button[value="skip"]'); await B.waitForTimeout(500);
  check('Continue without a backup downloads nothing', (await B.evaluate(() => window.__dl.length)) === 0);
  check('same ids, same text, same dates: no duplicates after a sync', (await shape(B)) === shapeA);
  await b.ctx.close();
  const c = await mk(true), C = c.P;
  await C.keyboard.press('Escape'); await C.waitForTimeout(500);
  check('closing the dialog still brings the notes over', (await C.evaluate(() => live().length)) === 6);
  await c.ctx.close();

  // ---------- nothing to migrate ----------
  const d = await mk(false), Dp = d.P;
  check('a fresh browser sees no backup dialog', !(await Dp.evaluate(() => document.querySelector('#dlg').open)) && (await Dp.evaluate(() => document.body.dataset.screen)) === 'setup');
  await d.ctx.close();

  // ---------- a new device that only has the GitHub file of the old app ----------
  const remote = { files: { 'data.json': { text: JSON.stringify({ format: 'prep-tracker-github', v: 1, defaults: built, meta: old.meta, secs: old.secs }), sha: 's0' } }, n: 0, puts: {} };
  const e = await browser.newContext({ viewport: { width: 1280, height: 800 } }), E = await e.newPage(); E.on('pageerror', x => errors.push(String(x)));
  await E.route('https://api.github.com/**', async route => {
    const req = route.request(), u = new URL(req.url()), json = (s, o) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    const m = /^\/repos\/me\/data\/contents\/(.+)$/.exec(u.pathname); if (!m) return json(404, {}); const path = decodeURIComponent(m[1]), f = remote.files[path];
    if (req.method() === 'GET') return f ? json(200, { sha: f.sha, encoding: 'base64', content: Buffer.from(f.text, 'utf8').toString('base64') }) : json(404, { message: 'Not Found' });
    const body = JSON.parse(req.postData()); remote.puts[path] = (remote.puts[path] || 0) + 1; remote.files[path] = { text: Buffer.from(body.content, 'base64').toString('utf8'), sha: 's' + (++remote.n) }; return json(200, { content: { sha: remote.files[path].sha }, commit: {} });
  });
  await E.goto(BASE + 'manifest.webmanifest'); await E.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-notes-ui-v1', JSON.stringify({ noHabits: 1 })); localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'me', repo: 'data', branch: 'main', path: 'data.json', token: 'github_pat_test' })); });
  await E.goto('about:blank'); await E.goto(BASE); await E.waitForTimeout(1500);
  check('with no notes.json yet, notes are read from the old data.json', (await E.evaluate(() => live().filter(x => x.id.startsWith('m')).length)) === 6 && (await E.evaluate(() => folders().map(f => f.name).join())) === 'Spring Boot,Kafka');
  check('notes.json is created and data.json is not written', !!remote.files['notes.json'] && !remote.puts['data.json'] && Object.keys(JSON.parse(remote.files['notes.json'].text).notes).length === 6);
  await e.close();

  // ---------- the old app is still there ----------
  await A.goto(BASE + 'legacy.html'); await A.waitForTimeout(700);
  check('legacy.html opens the old app with its old data', await A.evaluate(() => !!document.querySelector('nav.views [data-v="study"]') && typeof S === 'object' && !!S.secs.mine));
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 240)); }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await a.ctx.close();
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
