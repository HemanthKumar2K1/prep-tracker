async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  // ---- in-memory fake of the GitHub Contents API (nothing leaves the machine) ----
  const remote = { sha: null, text: null, n: 0, puts: 0, failPut: 0 };
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  const handler = async route => {
    const req = route.request();
    if (req.method() === 'GET') {
      if (!remote.text) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"message":"Not Found"}' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sha: remote.sha, encoding: 'base64', content: b64(remote.text) }) });
    }
    if (req.method() === 'PUT') {
      remote.puts++;
      if (remote.failPut) return route.fulfill({ status: remote.failPut, contentType: 'application/json', body: '{"message":"Bad credentials"}' });
      const body = JSON.parse(req.postData());
      if ((body.sha || null) !== remote.sha) return route.fulfill({ status: 409, contentType: 'application/json', body: '{"message":"sha mismatch"}' });
      remote.text = Buffer.from(body.content, 'base64').toString('utf8'); remote.sha = 'sha' + (++remote.n);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: { sha: remote.sha }, commit: { html_url: 'https://example.invalid/c/' + remote.n } }) });
    }
    return route.fulfill({ status: 405, body: '' });
  };
  const browser = page.context().browser();
  const ctxA = await browser.newContext(), ctxB = await browser.newContext();
  const A = await ctxA.newPage(), B = await ctxB.newPage();
  for (const p of [A, B]) {
    await p.route('https://api.github.com/**', handler);
    p.on('pageerror', e => errors.push(String(e)));
  }
  const mk = (id, q) => ({ id, q, a: '', tags: [] });
  const initial = { format: 'prep-tracker-github', v: 1, defaults: { secs: [], mig: {} },
    meta: { u: 1000, order: ['s0', 's1'], known: ['s0', 's1'], done: { q0: 1 }, rev: {}, notes: '', notesU: 0 },
    secs: { s0: { id: 's0', name: 'Section 0', u: 1000, topics: [{ id: 't0', name: 'T0', items: ['q0', 'q1', 'q2', 'q3'].map(i => mk(i, 'Question ' + i)) }] },
            s1: { id: 's1', name: 'Section 1', u: 1000, topics: [{ id: 't1', name: 'T1', items: [mk('q9', 'Question q9')] }] } } };
  remote.text = JSON.stringify(initial); remote.sha = 'sha0';
  const boot = async p => {
    await p.goto(BASE);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'test', repo: 'data', branch: 'main', path: 'data.json', token: 'test-token' })); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode' })); });
    await p.goto(BASE + '#sec-s0'); await p.reload(); await p.waitForTimeout(800);
  };
  await boot(A); await boot(B);
  const rem = () => JSON.parse(remote.text);
  const save = p => p.evaluate(async () => { await flush(); await new Promise(r => setTimeout(r, 300)); });
  const pullP = p => p.evaluate(async () => { await pull(); await new Promise(r => setTimeout(r, 200)); });
  check('both devices loaded remote data', (await A.evaluate(() => sections().length)) === 2 && (await B.evaluate(() => isDone('q0'))));

  // 1. ticks on two devices merge
  await A.evaluate(() => touchMeta(m => { m.done.q1 = 1; }));
  await save(A);
  await B.evaluate(() => touchMeta(m => { m.done.q2 = 1; }));   // B still has the old sha → 409 → pull → merge
  await save(B); await B.waitForTimeout(400);
  let d = rem().meta.done;
  check('ticks from both devices survive (q0,q1,q2)', !!(d.q0 && d.q1 && d.q2), Object.keys(d).join(','));

  // 2. an un-tick on one device and a tick on another
  await pullP(A);
  await A.evaluate(() => touchMeta(m => { delete m.done.q1; }));
  await save(A);
  await B.evaluate(() => touchMeta(m => { m.done.q3 = 1; }));
  await save(B); await B.waitForTimeout(400);
  d = rem().meta.done;
  check('un-tick on A and tick on B both kept', !d.q1 && !!d.q3 && !!d.q2, Object.keys(d).join(','));
  await pullP(A);
  check('A sees merged progress after refresh', await A.evaluate(() => !isDone('q1') && isDone('q3')));

  // 3. general notes and progress edited on different devices
  await pullP(B);
  await A.evaluate(() => touchMeta(m => { m.notes = 'Plan from A'; m.notesU = Date.now(); }));
  await save(A);
  await B.evaluate(() => touchMeta(m => { m.rev.q0 = 1; }));
  await save(B); await B.waitForTimeout(400);
  check('general notes from A + revise flag from B both kept', rem().meta.notes === 'Plan from A' && !!rem().meta.rev.q0);

  // 4. section edited on both: newer remote wins, older local is backed up (not silently lost)
  await pullP(A); await pullP(B);
  await B.evaluate(() => touchSec('s0', s => { s.topics[0].items[1].a = 'Offline answer from B'; }));
  await A.waitForTimeout(20);
  await A.evaluate(() => touchSec('s0', s => { s.name = 'Section 0 (renamed on A)'; }));
  await save(A);
  await save(B); await B.waitForTimeout(400);
  const backups = await B.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-conflicts-v1') || '[]'));
  check('conflicting section: newer edit wins on GitHub', rem().secs.s0.name === 'Section 0 (renamed on A)');
  check('older offline edit kept as backup with its content', backups.length === 1 && backups[0].sec.topics[0].items[1].a === 'Offline answer from B');
  await B.goto(BASE + '#data'); await B.waitForTimeout(400);
  check('Storage shows the backup card', (await B.locator('.conflicts li').count()) === 1);
  await B.goto(BASE + '#sec-s0'); await B.waitForTimeout(300);

  // 5. a section added offline stays visible after another device reorders
  await pullP(A); await pullP(B);
  await B.evaluate(() => { const nid = 'sNEW'; S.secs[nid] = { id: nid, name: 'New on B', desc: '', topics: [], u: Date.now() }; S.dirty['sec.' + nid] = S.secs[nid].u; touchMeta(m => m.order.push(nid)); });
  await A.evaluate(() => touchMeta(m => { m.order = ['s1', 's0']; }));
  await save(A);
  await save(B); await B.waitForTimeout(400);
  const ord = rem().meta.order;
  check('offline-added section kept in order after reorder elsewhere', ord.includes('sNEW') && ord.indexOf('s1') < ord.indexOf('s0'), ord.join(','));
  // and a deletion on one device is not undone by the other
  await pullP(A); await pullP(B);
  await A.evaluate(() => touchMeta(m => { m.order = m.order.filter(x => x !== 'sNEW'); }));
  await save(A);
  await B.evaluate(() => touchMeta(m => { m.done.q9 = 1; }));
  await save(B); await B.waitForTimeout(400);
  check('section deleted on A stays deleted after B syncs', !rem().meta.order.includes('sNEW') && !!rem().meta.done.q9, rem().meta.order.join(','));

  // 6. import: a full upload asks first; Cancel pauses sync and writes nothing; Save now uploads (and survives a 409 from a stale sha)
  await pullP(A); await pullP(B);
  await A.evaluate(() => touchMeta(m => { m.done.q2 = 1; }));
  await save(A);
  await B.evaluate(() => { const imp = { meta: { u: 5, order: ['sI'], known: ['sI'], done: {}, rev: {} }, secs: { sI: { id: 'sI', name: 'Imported', u: 5, topics: [{ id: 'tI', name: 'TI', items: [{ id: 'qI', q: 'Imported q', a: '', tags: [] }] }] } } }; S = { meta: normMeta(imp.meta), secs: imp.secs, dirty: {} }; markAllDirty(); persistLocal(); });
  const puts6 = remote.puts, text6 = remote.text;
  await B.evaluate(() => { flush(); }); await B.waitForTimeout(300);
  check('full upload asks first: "Upload all your data to GitHub?" and says it replaces the file', /Upload all your data to GitHub/.test(await B.textContent('#dlg h3')) && /replaces data\.json in test\/data/.test(await B.textContent('#dlg p')) && remote.puts === puts6);
  await B.click('#dlg [data-r=no]'); await B.waitForTimeout(300);
  check('Cancel: nothing uploaded, sync paused, change kept locally', remote.puts === puts6 && remote.text === text6 && (await B.evaluate(() => R.state)) === 'paused' && await B.evaluate(() => !!S.dirty.all));
  await B.evaluate(() => { pull(); flush(); }); await B.waitForTimeout(400);
  check('paused: later pulls and saves stay quiet (no dialog, no upload)', remote.puts === puts6 && !(await B.evaluate(() => dlg.open)));
  await B.evaluate(() => go('data')); await B.waitForTimeout(300);
  await B.click('[data-act=ghflush]'); await B.waitForTimeout(900);
  check('Save now uploads without asking again; import survives a 409 and replaces the file', JSON.stringify(rem().meta.order) === '["sI"]' && !!rem().secs.sI && !rem().secs.s0 && (await B.evaluate(() => R.state)) === 'synced', Object.keys(rem().secs).join(','));
  await B.click('[data-act=ghflush]'); await B.waitForTimeout(300);
  check('Save now with nothing changed: "Nothing to save", no upload', /Nothing to save/.test(await B.textContent('#toast')) && JSON.stringify(rem().meta.order) === '["sI"]');

  // 7. auth failure: error state, no silent retry loop
  await pullP(A);
  remote.failPut = 401; const before = remote.puts;
  await A.evaluate(() => touchMeta(m => { m.done.qI = 1; }));
  await save(A);
  await A.waitForTimeout(9000);
  const state = await A.evaluate(() => R.state);
  check('401 → error state, at most one PUT in 9 s', state === 'error' && remote.puts - before <= 1, `state=${state} puts=${remote.puts - before}`);
  check('change still safe locally', await A.evaluate(() => isDone('qI') && !!S.dirty.meta));
  remote.failPut = 0;
  await A.evaluate(() => touchMeta(m => { m.rev.qI = 1; }));
  await save(A); await A.waitForTimeout(400);
  check('next edit after the error saves everything', !!rem().meta.done.qI && !!rem().meta.rev.qI && (await A.evaluate(() => R.state)) === 'synced');

  // 8. two tabs on one device stay in step (storage event)
  const A2 = await ctxA.newPage(); await A2.route('https://api.github.com/**', handler);
  await A2.goto(BASE + '#sec-sI'); await A2.waitForTimeout(800);
  await A.evaluate(() => touchMeta(m => { m.done.qI = 1; m.rev = {}; }));
  await A2.waitForTimeout(300);
  check('second tab picks up the first tab\'s change', await A2.evaluate(() => !isRev('qI')));

  // 9. data integrity: ids/associations intact
  const r = rem();
  const ids = Object.values(r.secs).flatMap(s => s.topics.flatMap(t => t.items.map(i => i.id)));
  check('no duplicate question ids on GitHub', ids.length === new Set(ids).size);
  check('no JS errors on either device', errors.length === 0, errors.slice(0, 2).join(' | '));
  await ctxA.close(); await ctxB.close();
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
