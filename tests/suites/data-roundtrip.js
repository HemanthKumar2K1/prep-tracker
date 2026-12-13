async page => {
  // Data round-trips for everything added recently: GitHub sync (fake API, two devices), data.json download/import,
  // Markdown export, General Notes, cross-chapter search, theme switching.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const remote = { sha: null, text: null, n: 0 };
  const b64 = s => Buffer.from(s, 'utf8').toString('base64');
  const gh = async route => {
    const req = route.request(), json = (st, b) => route.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() === 'GET') return remote.text ? json(200, { sha: remote.sha, encoding: 'base64', content: b64(remote.text) }) : json(404, { message: 'Not Found' });
    if (req.method() === 'PUT') { const b = JSON.parse(req.postData()); if ((b.sha || null) !== remote.sha) return json(409, { message: 'sha' }); remote.text = Buffer.from(b.content, 'base64').toString('utf8'); remote.sha = 's' + (++remote.n); return json(200, { content: { sha: remote.sha }, commit: { html_url: 'x' } }); }
    return json(405, {});
  };
  const dev = async (name, ui0) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const P = await ctx.newPage();
    await P.route('https://api.github.com/**', gh); P.on('pageerror', e => errors.push(name + ': ' + e));
    await P.goto(BASE); await P.evaluate(u => { localStorage.clear(); localStorage.setItem('prep-tracker-github-v1', JSON.stringify({ owner: 'me', repo: 'data', branch: 'main', path: 'data.json', token: 't' })); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); }, ui0);
    await P.reload(); await P.waitForTimeout(800); return { ctx, P };
  };
  const save = P => P.evaluate(async () => { await flush(); await new Promise(r => setTimeout(r, 300)); });
  const pull2 = P => P.evaluate(async () => { await pull(); await new Promise(r => setTimeout(r, 300)); });
  // ---- device A creates everything ----
  const A = await dev('A', { theme: 'notebook', hideProg: true, showSample: true });
  await A.P.evaluate(() => {
    const nid = 'cA'; S.secs[nid] = { id: nid, name: 'Spring', desc: '', u: Date.now(), topics: [{ id: 'tA', name: 'Core', n: 'overview', subs: [{ id: 'uA', name: 'Beans' }], items: [{ id: 'qA', q: 'What is a bean?', a: 'ans', n: 'see [[Other]]', tags: ['must'], sub: 'uA', sr: { step: 1, due: Date.now() + 3 * 864e5 } }, { id: 'qB', q: 'Other', a: '', tags: [] }] }], imgs: { img1: 'data:image/png;base64,iVBORw0KGgo=' } };
    S.dirty['sec.' + nid] = S.secs[nid].u; touchMeta(m => { m.order = ['cA']; m.rev.qA = 1; m.done.smp_n1 = 1; m.rev.smp_o1 = 1; m.title = 'My Notebook'; m.titleU = Date.now(); m.notes = 'general'; m.notesU = Date.now(); });
  });
  await A.P.evaluate(() => { R.fullOk = true; }); // the first save creates data.json: the user's OK (as pressing Upload / Save now)
  await save(A.P);
  const r = JSON.parse(remote.text || '{}'), t = r.secs && r.secs.cA && r.secs.cA.topics[0];
  check('sync: subtopics reach GitHub', !!t && t.subs && t.subs[0].name === 'Beans' && t.items[0].sub === 'uA');
  check('sync: topic overview, tags, notes reach GitHub', t && t.n === 'overview' && t.items[0].tags[0] === 'must' && /\[\[Other\]\]/.test(t.items[0].n));
  check('sync: spaced-review schedule reaches GitHub', t && t.items[0].sr && t.items[0].sr.step === 1);
  check('sync: pasted images reach GitHub', r.secs && r.secs.cA.imgs && !!r.secs.cA.imgs.img1);
  check('sync: star, app name, general notes reach GitHub', r.meta && r.meta.rev.qA && r.meta.title === 'My Notebook' && r.meta.notes === 'general');
  check('sync: sample chapter never reaches GitHub', !r.secs.__sample && !(r.meta.order || []).includes('__sample') && !Object.keys(r.meta.done).some(k => k.startsWith('smp_')) && !Object.keys(r.meta.rev).some(k => k.startsWith('smp_')));
  // ---- device B pulls ----
  const B = await dev('B', { theme: 'notebook-dark', hideProg: true });
  const bs = await B.P.evaluate(() => { const f = findItem('qA'); return f && { sub: f.i.sub, subName: (f.t.subs || [])[0]?.name, sr: f.i.sr?.step, img: !!imgSrc('img1'), star: isRev('qA'), title: S.meta.title }; });
  check('device B sees subtopic, schedule, image, star, title', bs && bs.sub === 'uA' && bs.subName === 'Beans' && bs.sr === 1 && bs.img && bs.star && bs.title === 'My Notebook', JSON.stringify(bs));
  // B edits subtopic name, A adds a subtopic → both survive (same section: newer wins, older kept as backup)
  await B.P.evaluate(() => touchSec('cA', x => { x.topics[0].subs[0].name = 'Spring beans'; }));
  await save(B.P); await pull2(A.P);
  check('A pulls B\'s subtopic rename', await A.P.evaluate(() => sec('cA').topics[0].subs[0].name === 'Spring beans'));
  // ---- data.json download / import ----
  await A.P.evaluate(() => { window.__saved = null; window.saveFile = async (n, d, t) => { window.__saved = { n, t: t || (typeof d === 'string' ? d : '') }; return true; }; go('data'); }); await A.P.waitForTimeout(300);
  await A.P.click('[data-act="ghdl"]'); await A.P.waitForTimeout(300);
  const sv = await A.P.evaluate(() => window.__saved); let body = null; try { body = JSON.parse(sv.t); } catch (e) {}
  check('download is named data.json', sv && sv.n === 'data.json');
  check('download data.json includes subtopics, images and schedule', body && body.secs.cA.topics[0].subs && body.secs.cA.imgs && body.secs.cA.topics[0].items[0].sr);
  check('download data.json leaves out the sample', body && !body.secs.__sample && !(body.meta.order || []).includes('__sample'));
  const C = await dev('C', { theme: 'neetcode', hideProg: true });
  await C.P.route('https://api.github.com/**', r2 => r2.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
  await C.P.evaluate(() => { localStorage.removeItem('prep-tracker-github-v1'); }); await C.P.reload(); await C.P.waitForTimeout(500);
  await C.P.evaluate(() => go('data')); await C.P.waitForTimeout(300);
  if (body) { await C.P.setInputFiles('#jsonfile', { name: 'data.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(body)) }); await C.P.waitForTimeout(500); const ok = C.P.locator('#dlg .btn.pri, #dlg [data-r="ok"]'); if (await ok.count()) { await ok.first().click(); await C.P.waitForTimeout(500); } }
  check('import data.json restores chapters, subtopics and images', await C.P.evaluate(() => { const s = sec('cA'); return !!s && (s.topics[0].subs || []).length === 1 && !!imgSrc('img1'); }));
  // ---- Markdown export ----
  const md = await A.P.evaluate(() => sections().filter(s => s.id !== '__sample').map(s => secToMd(s, false)).join('\n'));
  check('Markdown export has the chapter, topic and both notes', /Spring/.test(md) && /Core/.test(md) && /What is a bean\?/.test(md) && /Other/.test(md));
  await A.P.evaluate(() => { window.__saved = null; }); await A.P.click('[data-act="expall"]'); await A.P.waitForTimeout(300);
  check('Obsidian one-note export leaves out the sample', await A.P.evaluate(() => !!window.__saved && !/Sample: How to use/.test(window.__saved.t) && /What is a bean/.test(window.__saved.t)));
  // ---- General Notes, search, themes ----
  await A.P.evaluate(() => go('sec-cA')); await A.P.waitForTimeout(300);
  await A.P.click('.sv-general'); await A.P.waitForTimeout(300);
  check('General Notes opens and shows saved text', /general/.test(await A.P.textContent('#svDetail')));
  await A.P.fill('#q', 'bean'); await A.P.waitForTimeout(500);
  check('search finds notes', /What is a bean\?/.test(await A.P.textContent('#content')));
  await A.P.fill('#q', ''); await A.P.waitForTimeout(300);
  for (const [th, bg] of [['neetcode', 'rgb(24, 24, 24)'], ['notebook', 'rgb(238, 230, 223)'], ['notebook-dark', 'rgb(37, 40, 56)']]) {
    await A.P.evaluate(x => { ui.theme = x; saveUi(); applyTheme(); }, th); await A.P.waitForTimeout(100);
    check(`theme ${th} applies`, (await A.P.evaluate(() => getComputedStyle(document.body).backgroundColor)) === bg);
  }
  await A.ctx.close(); await B.ctx.close(); await C.ctx.close();
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
