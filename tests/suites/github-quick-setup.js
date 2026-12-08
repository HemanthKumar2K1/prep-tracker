async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  // fake GitHub: nothing leaves the machine
  let G;
  const reset = o => { G = Object.assign({ userStatus: 200, createStatus: 201, repos: {}, files: {}, posts: [], puts: 0, n: 0 }, o || {}); };
  const handler = async route => {
    const req = route.request(), u = new URL(req.url()), m = req.method(), p = u.pathname;
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/user') return G.userStatus === 200 ? json(200, { login: 'me' }) : json(G.userStatus, { message: 'Bad credentials' });
    if (p === '/user/repos' && m === 'POST') {
      const body = JSON.parse(req.postData()); G.posts.push(body);
      if (G.createStatus === 403) return json(403, { message: 'Resource not accessible' });
      if (G.repos[body.name]) return json(422, { message: 'name already exists' });
      G.repos[body.name] = { name: body.name, private: body.private, default_branch: 'main' };
      return json(201, G.repos[body.name]);
    }
    let mm = p.match(/^\/repos\/me\/([^/]+)$/);
    if (mm) return G.repos[mm[1]] ? json(200, G.repos[mm[1]]) : json(404, { message: 'Not Found' });
    mm = p.match(/^\/repos\/me\/([^/]+)\/contents\/data\.json$/);
    if (mm) {
      const f = G.files[mm[1]];
      if (m === 'GET') return f ? json(200, { sha: f.sha, encoding: 'base64', content: b64(f.text) }) : json(404, { message: 'Not Found' });
      if (m === 'PUT') {
        G.puts++; const body = JSON.parse(req.postData());
        if ((body.sha || null) !== (f ? f.sha : null)) return json(409, { message: 'sha mismatch' });
        G.files[mm[1]] = { text: Buffer.from(body.content, 'base64').toString('utf8'), sha: 's' + (++G.n) };
        return json(200, { content: { sha: G.files[mm[1]].sha }, commit: { html_url: 'https://example.invalid/c' } });
      }
    }
    return json(404, { message: 'Not Found' });
  };
  const browser = page.context().browser();
  const run = async (name, vp, fn) => {
    const ctx = await browser.newContext({ viewport: vp }); const P = await ctx.newPage();
    await P.route('https://api.github.com/**', handler); P.on('pageerror', e => errors.push(name + ': ' + e));
    await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode' })); });
    await P.goto(BASE + '#data'); await P.reload(); await P.waitForTimeout(600);
    try { await fn(P); } finally { await ctx.close(); }
  };
  const create = async (P, tok, name) => { await P.fill('#gh_qtoken', tok); if (name != null) await P.fill('#gh_qrepo', name); await P.click('[data-act="ghcreate"]'); await P.waitForTimeout(900); };
  const out = P => P.textContent('#ghQOut');

  // 1. card + validation + errors
  reset();
  await run('ui', { width: 1280, height: 900 }, async P => {
    check('quick setup card shown when not connected', await P.isVisible('.card.quick'));
    const a = P.locator('.card.quick a.btn');
    check('token link pre-fills repo scope', (await a.getAttribute('href')) === 'https://github.com/settings/tokens/new?scopes=repo&description=Prep%20Tracker');
    check('token link opens in new tab safely', (await a.getAttribute('target')) === '_blank' && /noopener/.test(await a.getAttribute('rel')));
    check('repo name defaults to prep-tracker-data', (await P.inputValue('#gh_qrepo')) === 'prep-tracker-data');
    check('token field is a password field', (await P.getAttribute('#gh_qtoken', 'type')) === 'password');
    await P.click('[data-act="ghcreate"]'); await P.waitForTimeout(200);
    check('empty token → asks for token, no request', /Paste the token/.test(await out(P)) && G.posts.length === 0);
    await create(P, 't', 'bad name!');
    check('invalid repo name rejected, no request', /letters, numbers/.test(await out(P)) && G.posts.length === 0);
    G.userStatus = 401; await create(P, 'wrong', 'prep-tracker-data');
    check('401 → wrong token message', /401/.test(await out(P)), await out(P));
    check('button re-enabled after error', await P.isEnabled('[data-act="ghcreate"]'));
    check('nothing saved after error', await P.evaluate(() => !localStorage.getItem('prep-tracker-github-v1') || !JSON.parse(localStorage.getItem('prep-tracker-github-v1')).token));
    G.userStatus = 200; G.createStatus = 403; await create(P, 'fine', null);
    check('403 → tells user to use repo scope', /repo' scope/.test(await out(P)), await out(P));
  });

  // 2. happy path: new repo, local data uploaded
  reset();
  await run('new', { width: 1280, height: 900 }, async P => {
    const before = await P.evaluate(() => { touchMeta(m => { m.done.localTick = 1; }); return JSON.stringify(sections().map(s => s.id)); });
    await create(P, 'tok-ok', 'my-prep');
    const post = G.posts[0] || {};
    check('POST creates private auto-init repo', post.name === 'my-prep' && post.private === true && post.auto_init === true, JSON.stringify(post));
    check('data.json written to new repo', !!G.files['my-prep']);
    const f = G.files['my-prep'] ? JSON.parse(G.files['my-prep'].text) : {};
    check('uploaded file has local tick', !!(f.meta && f.meta.done && f.meta.done.localTick), JSON.stringify(f.meta && f.meta.done));
    const gh = await P.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-github-v1')));
    check('settings saved (owner from /user, data.json, main)', gh.owner === 'me' && gh.repo === 'my-prep' && gh.path === 'data.json' && gh.branch === 'main' && gh.token === 'tok-ok');
    check('state synced', (await P.evaluate(() => R.state)) === 'synced');
    check('quick card hidden once connected', (await P.locator('.card.quick').count()) === 0);
    check('form fields filled with new repo', (await P.inputValue('#gh_owner')) === 'me' && (await P.inputValue('#gh_repo')) === 'my-prep');
    check('local sections unchanged', (await P.evaluate(() => JSON.stringify(sections().map(s => s.id)))) === before);
  });

  // 3. existing private repo with data → merged, not overwritten
  reset();
  G.repos['prep-tracker-data'] = { name: 'prep-tracker-data', private: true, default_branch: 'trunk' };
  G.files['prep-tracker-data'] = { sha: 's0', text: JSON.stringify({ format: 'prep-tracker-github', v: 1, defaults: { secs: [], mig: {} },
    meta: { u: 1000, order: ['r1'], known: ['r1'], done: { rq: 1 }, rev: {}, notes: 'remote notes', notesU: 5 },
    secs: { r1: { id: 'r1', name: 'Remote sec', u: 1000, topics: [{ id: 'rt', name: 'RT', items: [{ id: 'rq', q: 'Remote Q', a: 'keep me', tags: [] }] }] } } }) };
  await run('reuse', { width: 1280, height: 900 }, async P => {
    await create(P, 'tok', null);
    check('existing private repo reused (422 → GET)', G.posts.length === 1);
    const gh = await P.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-github-v1')));
    check('uses repo default branch', gh.branch === 'trunk');
    check('remote section loaded', await P.evaluate(() => sections().some(s => s.id === 'r1')));
    check('remote answer and tick kept', await P.evaluate(() => isDone('rq') && S.secs.r1.topics[0].items[0].a === 'keep me'));
    const f = JSON.parse(G.files['prep-tracker-data'].text);
    check('remote file not wiped', !!(f.secs && f.secs.r1) && f.secs.r1.topics[0].items[0].a === 'keep me' && f.meta.notes === 'remote notes');
  });

  // 4. existing PUBLIC repo → refused
  reset();
  G.repos['prep-tracker-data'] = { name: 'prep-tracker-data', private: false, default_branch: 'main' };
  await run('public', { width: 1280, height: 900 }, async P => {
    await create(P, 'tok', null);
    check('public repo refused with message', /is public/.test(await out(P)), await out(P));
    check('no data written to public repo', G.puts === 0 && !G.files['prep-tracker-data']);
    check('not connected', (await P.evaluate(() => ghOn())) === false);
  });

  // 5. phone layout
  reset();
  await run('phone', { width: 375, height: 812 }, async P => {
    const ov = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('phone: no horizontal overflow', ov <= 0, 'overflow ' + ov);
    const bx = await P.locator('[data-act="ghcreate"]').boundingBox();
    check('phone: create button visible and tappable', bx && bx.height >= 36 && bx.x >= 0 && bx.x + bx.width <= 375, JSON.stringify(bx));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/create-phone.png', fullPage: false });
  });
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
