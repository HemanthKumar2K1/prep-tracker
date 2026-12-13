async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  // fake GitHub: nothing leaves the machine
  let G;
  const reset = o => { G = Object.assign({ userStatus: 200, putStatus: 0, repos: {}, files: {}, posts: [], puts: 0, n: 0, reqs: 0 }, o || {}); };
  const handler = async route => {
    const req = route.request(), u = new URL(req.url()), m = req.method(), p = u.pathname; G.reqs++;
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/user') return G.userStatus === 200 ? json(200, { login: 'me' }) : json(G.userStatus, { message: 'Bad credentials' });
    if (m === 'POST' || m === 'PATCH' || m === 'DELETE') { G.posts.push(p); return json(403, { message: 'not allowed in this test' }); }
    let mm = p.match(/^\/repos\/me\/([^/]+)$/);
    if (mm) return G.repos[mm[1]] ? json(200, G.repos[mm[1]]) : json(404, { message: 'Not Found' });
    mm = p.match(/^\/repos\/me\/([^/]+)\/contents\/data\.json$/);
    if (mm) {
      const f = G.files[mm[1]];
      if (m === 'GET') return f ? json(200, { sha: f.sha, encoding: 'base64', content: b64(f.text) }) : json(404, { message: 'Not Found' });
      if (m === 'PUT') {
        G.puts++; if (G.putStatus) return json(G.putStatus, { message: 'Resource not accessible by personal access token' }); const body = JSON.parse(req.postData());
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
  const create = async (P, tok, name) => { await P.fill('#gh_qtoken', tok); if (name != null) await P.fill('#gh_qrepo', name); await P.click('[data-act="ghconnect"]'); await P.waitForTimeout(900); };
  const out = P => P.textContent('#ghQOut');

  // 1. card + validation + errors
  reset();
  await run('ui', { width: 1280, height: 900 }, async P => {
    check('quick setup card shown when not connected', await P.isVisible('.card.quick'));
    const links = P.locator('.card.quick a.btn');
    check('three steps: repo link, token link, paste', (await links.count()) === 2 && (await P.locator('.card.quick .qsteps > li').count()) === 3);
    const repoHref = await P.getAttribute('#ghRepoLink', 'href'), tokHref = await links.nth(1).getAttribute('href');
    check('repo link opens GitHub new-repo page pre-filled private', /^https:\/\/github\.com\/new\?/.test(repoHref) && /visibility=private/.test(repoHref) && /name=prep-tracker-data/.test(repoHref) && /owner=@me/.test(repoHref), repoHref);
    const tu = new URL(tokHref);
    check('token link is a fine-grained token, Contents write only', tu.pathname === '/settings/personal-access-tokens/new' && tu.searchParams.get('contents') === 'write' && [...tu.searchParams.keys()].sort().join() === 'contents,description,expires_in,name', tokHref);
    check('token link never asks for the broad repo scope', !/scopes=repo|settings\/tokens\/new/.test(tokHref));
    check('steps tell user to pick Only select repositories + README', /Only select repositories/.test(await P.textContent('.card.quick')) && /Add a README file/.test(await P.textContent('.card.quick')));
    check('links open in new tab safely', (await links.evaluateAll(a => a.every(x => x.target === '_blank' && /noopener/.test(x.rel)))));
    check('repo name defaults to prep-tracker-data', (await P.inputValue('#gh_qrepo')) === 'prep-tracker-data');
    await P.fill('#gh_qrepo', 'my-notes');
    check('repo link follows the typed name', /name=my-notes/.test(await P.getAttribute('#ghRepoLink', 'href')));
    check('token field is a password field with github_pat_ hint', (await P.getAttribute('#gh_qtoken', 'type')) === 'password' && (await P.getAttribute('#gh_qtoken', 'placeholder')) === 'github_pat_…');
    await P.click('[data-act="ghconnect"]'); await P.waitForTimeout(200);
    check('empty token → asks for token, no request', /Paste the token/.test(await out(P)) && G.reqs === 0);
    await create(P, 'ghp_classic123', 'prep-tracker-data');
    check('classic ghp_ token refused before any request', /classic token/.test(await out(P)) && G.reqs === 0, await out(P));
    await create(P, 't', 'bad name!');
    check('invalid repo name rejected, no request', /letters, numbers/.test(await out(P)) && G.reqs === 0);
    G.userStatus = 401; await create(P, 'wrong', 'prep-tracker-data');
    check('401 → wrong token message', /401/.test(await out(P)), await out(P));
    check('button re-enabled after error', await P.isEnabled('[data-act="ghconnect"]'));
    check('nothing saved after error', await P.evaluate(() => !localStorage.getItem('prep-tracker-github-v1') || !JSON.parse(localStorage.getItem('prep-tracker-github-v1')).token));
    G.userStatus = 200; await create(P, 'github_pat_x', 'prep-tracker-data');
    check('repo the token cannot see → explains steps 1 and 2', /can't see me\/prep-tracker-data/.test(await out(P)) && /Only select repositories/.test(await out(P)), await out(P));
    check('app never tries to create, change or delete repos', G.posts.length === 0, G.posts.join());
  });

  // 2. happy path: repo made on GitHub (README only), local data uploaded
  reset(); G.repos['my-prep'] = { name: 'my-prep', private: true, default_branch: 'main' };
  await run('new', { width: 1280, height: 900 }, async P => {
    const before = await P.evaluate(() => { touchMeta(m => { m.done.localTick = 1; }); return JSON.stringify(sections().map(s => s.id)); });
    await create(P, 'tok-ok', 'my-prep');
    check('empty repo: asks before uploading, says it creates data.json', /Upload all your data to GitHub/.test(await P.textContent('#dlg h3')) && /There is no data\.json in me\/my-prep yet/.test(await P.textContent('#dlg p')) && !G.files['my-prep']);
    await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(900);
    check('no repo created by the app', G.posts.length === 0, G.posts.join());
    check('data.json written to the repo', !!G.files['my-prep']);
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
    check('existing private repo used, nothing created', G.posts.length === 0);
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
    check('public repo refused with message', /is public/.test(await out(P)) && /Change visibility/.test(await out(P)), await out(P));
    check('no data written to public repo', G.puts === 0 && !G.files['prep-tracker-data']);
    check('not connected', (await P.evaluate(() => ghOn())) === false);
  });

  // 5. phone layout
  reset();
  await run('phone', { width: 375, height: 812 }, async P => {
    const ov = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('phone: no horizontal overflow', ov <= 0, 'overflow ' + ov);
    const bx = await P.locator('[data-act="ghconnect"]').boundingBox();
    check('phone: Connect button visible and tappable', bx && bx.height >= 36 && bx.x >= 0 && bx.x + bx.width <= 375, JSON.stringify(bx));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/create-phone.png', fullPage: false });
  });
  // 5b. empty repo, user says Cancel: nothing written, sync paused, local data kept
  reset(); G.repos['empty'] = { name: 'empty', private: true, default_branch: 'main' };
  await run('cancel', { width: 1280, height: 900 }, async P => {
    await P.evaluate(() => touchMeta(m => { m.done.mine = 1; }));
    await create(P, 'tok-ok', 'empty'); await P.click('#dlg [data-r=no]'); await P.waitForTimeout(600);
    check('Cancel on an empty repo: nothing written, sync paused, local tick kept', G.puts === 0 && !G.files['empty'] && (await P.evaluate(() => R.state)) === 'paused' && await P.evaluate(() => isDone('mine')));
    check('paused state explained on Storage', /Sync is paused/.test(await P.textContent('#storeState')));
  });
  // 6. token can read but not write → clear 403 message, local data kept
  reset(); G.repos['ro'] = { name: 'ro', private: true, default_branch: 'main' }; G.putStatus = 403;
  await run('readonly', { width: 1280, height: 900 }, async P => {
    await P.evaluate(() => touchMeta(m => { m.done.keepMe = 1; }));
    await create(P, 'github_pat_ro', 'ro'); await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(900);
    const st = await P.evaluate(() => ({ s: R.state, t: document.querySelector('#toast').textContent, kept: isDone('keepMe') }));
    check('read-only token → error state, says Contents: Read and write', st.s === 'error' && /Contents: Read and write/.test(st.t), JSON.stringify(st));
    check('local progress kept after failed save', st.kept);
  });

  // 7. already connected with a classic token → warning card with the swap steps
  reset(); G.repos['old'] = { name: 'old', private: true, default_branch: 'main' }; G.files['old'] = { sha: 's0', text: JSON.stringify({ format: 'prep-tracker-github', v: 1, defaults: { secs: [], mig: {} }, meta: { u: 1, order: ['o1'], known: ['o1'], done: {}, rev: {} }, secs: { o1: { id: 'o1', name: 'Old', u: 1, topics: [] } } }) };
  await run('classic', { width: 1280, height: 900 }, async P => {
    await P.evaluate(() => { localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'me', repo: 'old', branch: 'main', path: 'data.json', token: 'ghp_oldbroad' })); });
    await P.reload(); await P.waitForTimeout(900);
    const w = await P.evaluate(() => { const c = document.querySelector('.card.ghwarn'); return c ? { t: c.textContent, links: [...c.querySelectorAll('a')].map(a => a.getAttribute('href')) } : null; });
    check('classic token → warning card on Storage', !!w && /can reach every repo/.test(w.t) && /me\/old/.test(w.t), JSON.stringify(w && w.t.slice(0, 80)));
    check('warning links: limited token + delete old token', !!w && /personal-access-tokens\/new/.test(w.links[0]) && w.links[1] === 'https://github.com/settings/tokens');
    check('sync still works with the old token (nothing breaks)', (await P.evaluate(() => R.state)) === 'synced');
    await P.fill('#gh_token', 'github_pat_new'); await P.click('[data-act="ghsave"]'); await P.waitForTimeout(900);
    const after = await P.evaluate(() => ({ tok: JSON.parse(localStorage.getItem('prep-tracker-github-v1')).token, warn: !!document.querySelector('.card.ghwarn'), s: R.state }));
    check('pasting a fine-grained token removes the warning', after.tok === 'github_pat_new' && !after.warn && after.s === 'synced', JSON.stringify(after));
  });
  // 8. empty repo where GitHub refuses the first file → hint to add a README
  reset(); G.repos['empty'] = { name: 'empty', private: true, default_branch: 'main' }; G.putStatus = 409;
  await run('empty', { width: 1280, height: 900 }, async P => {
    await create(P, 'github_pat_e', 'empty'); await P.click('#dlg [data-r=ok]'); await P.waitForTimeout(900);
    const st = await P.evaluate(() => ({ s: R.state, t: document.querySelector('#toast').textContent }));
    check('first save refused → error state + add-a-README hint', st.s === 'error' && /add a README/.test(st.t), JSON.stringify(st));
  });
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
