async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const seed = () => {
    const it = (id, q) => ({ id, q, a: 'ans ' + id, tags: [] });
    const secs = {}; const names = ['Data Structures', 'System Design', 'Java', 'React', 'Python', 'Behavioural', 'Databases', 'Networking', 'Projects', 'Extra'];
    names.forEach((n, k) => { secs['s' + k] = { id: 's' + k, name: n, desc: '', u: 1, topics: [{ id: 't' + k, name: 'Topic ' + k, items: [it('q' + k + 'a', n + ' Q1'), it('q' + k + 'b', n + ' Q2')] }] }; });
    S = { meta: normMeta({ u: 1, order: Object.keys(secs), known: Object.keys(secs), done: { q0a: 1 }, rev: {} }), secs, dirty: {} };
    persistLocal();
  };
  // contrast helper runs in page
  const contrastFn = `(() => { const p = c => { let m = c.match(/[\\d.]+/g).map(Number); if (/^color\\(srgb/.test(c)) m = m.map(v => v * 255); return m.slice(0,3).map(v => { v/=255; return v <= .03928 ? v/12.92 : ((v+.055)/1.055)**2.4; }); };
    const L = c => { const [r,g,b] = p(c); return .2126*r + .7152*g + .0722*b; };
    window.__cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }; })()`;
  const open = async (vp, theme) => {
    const ctx = await browser.newContext({ viewport: vp }); const P = await ctx.newPage();
    P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(t => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: t })); }, theme);
    await P.reload(); await P.waitForTimeout(400); await P.evaluate(seed); await P.goto(BASE + '#sec-s0'); await P.reload(); await P.waitForTimeout(600);
    await P.evaluate(contrastFn);
    return { ctx, P };
  };

  // 1. pick Notebook from the Display dialog
  {
    const { ctx, P } = await open({ width: 1440, height: 900 }, 'neetcode');
    check('starts on NeetCode', (await P.evaluate(() => document.documentElement.dataset.theme)) === 'neetcode');
    const before = await P.evaluate(() => JSON.stringify(S));
    await P.click('#dispBtn, [data-act="display"]'); await P.waitForTimeout(300);
    const choice = P.locator('[data-r="theme:notebook"]');
    check('Display dialog lists Notebook', (await choice.count()) === 1 && /Notebook/.test(await choice.textContent()));
    await choice.click(); await P.waitForTimeout(300);
    check('clicking it applies notebook theme', (await P.evaluate(() => document.documentElement.dataset.theme)) === 'notebook');
    check('choice marked pressed', (await P.locator('[data-r="theme:notebook"]').getAttribute('aria-pressed')) === 'true');
    check('saved in UI prefs', (await P.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-ui-v1')).theme)) === 'notebook');
    check('tracker data untouched by theme switch', (await P.evaluate(() => JSON.stringify(S))) === before);
    await P.keyboard.press('Escape');
    await P.reload(); await P.waitForTimeout(600);
    check('theme survives reload', (await P.evaluate(() => document.documentElement.dataset.theme)) === 'notebook');
    check('phone toolbar colour = beige', (await P.getAttribute('meta[name="theme-color"]', 'content')) === '#EEE6DF');
    await ctx.close();
  }

  // 2. look + contrast at three sizes
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['tablet', { width: 1000, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, P } = await open(vp, 'notebook');
    const r = await P.evaluate(() => {
      const cs = el => getComputedStyle(el);
      const body = cs(document.body);
      const h = document.querySelector('.sechead h2, h2, h1');
      const cards = [...document.querySelectorAll('.sec:not(.addsec)')].filter(e => e.offsetParent);
      const card = cards.map(c => { const t = c.querySelector('.nm, .sv-sec-name') || c; return { bg: cs(c).backgroundColor, fg: cs(t).color, cur: c.getAttribute('aria-current') === 'true', sh: cs(c).boxShadow, ac: cs(c).borderLeftColor, bw: cs(c).borderLeftWidth }; });
      const btn = document.querySelector('.btn.pri');
      return { bg: body.backgroundColor, font: body.fontFamily, h: h ? cs(h).color : '', card,
        btn: btn ? [cs(btn).backgroundColor, cs(btn).color] : null, ink: [body.color, body.backgroundColor],
        ov: document.documentElement.scrollWidth - innerWidth };
    });
    check(`${name}: beige page`, r.bg === 'rgb(238, 230, 223)', r.bg);
    check(`${name}: Avenir-style font`, /Avenir/.test(r.font));
    check(`${name}: plum heading`, r.h === 'rgb(79, 65, 102)', r.h);
    check(`${name}: body text contrast ≥ 4.5`, await P.evaluate(([a, b]) => __cr(a, b) >= 4.5, r.ink));
    if (r.btn) check(`${name}: primary button contrast ≥ 4.5`, await P.evaluate(([a, b]) => __cr(a, b) >= 4.5, r.btn), r.btn.join(' / '));
    const n = Math.min(r.card.length, 9);
    check(`${name}: section cards visible`, r.card.length >= 2, String(r.card.length));
    check(`${name}: first 9 cards have 9 different accent colours`, new Set(r.card.slice(0, 9).map(c => c.ac)).size === n && n === 9, String(new Set(r.card.slice(0, 9).map(c => c.ac)).size));
    check(`${name}: chapter colour is a 3px edge on a tinted (not solid) card`, r.card.every(c => c.bw === '3px'), r.card.map(c => c.bw).join());
    { const flat = []; for (const c of r.card) { const v = await P.evaluate(([a, b]) => __cr(a, b), [c.bg, r.bg]); if (v > 1.35) flat.push(c.bg + ':' + v.toFixed(2)); } check(`${name}: card fills stay close to the page (no saturated blocks)`, flat.length === 0, flat.join(', ')); }
    if (r.card.length > 9) check(`${name}: 10th card repeats the 1st colour`, r.card[9].ac === r.card[0].ac);
    const low = []; for (const c of r.card) { const v = await P.evaluate(([a, b]) => __cr(a, b), [c.fg, c.bg]); if (v < 4.5) low.push(c.bg + ':' + v.toFixed(2)); }
    check(`${name}: every card name contrast ≥ 4.5`, low.length === 0, low.join(', '));
    const cur = r.card.find(c => c.cur);
    check(`${name}: selected card keeps its colour edge, no heavy outline`, !!cur && cur.bg !== 'rgba(0, 0, 0, 0)' && cur.bw === '3px' && !/3\.5px|4px/.test(cur.sh), cur && cur.sh);
    check(`${name}: no horizontal overflow`, r.ov <= 0, String(r.ov));
    // a selected tick/progress uses accent
    await ctx.close();
  }

  // 3. switching away clears the folder colours
  {
    const { ctx, P } = await open({ width: 1440, height: 900 }, 'notebook');
    const nb = await P.evaluate(() => getComputedStyle(document.querySelectorAll('.sec:not(.addsec)')[1]).backgroundColor);
    await P.evaluate(() => { ui.theme = 'neetcode'; saveUi(); applyTheme(); }); await P.waitForTimeout(200);
    const lt = await P.evaluate(() => getComputedStyle(document.querySelectorAll('.sec:not(.addsec)')[1]).backgroundColor);
    check('NeetCode theme drops notebook section colours', nb !== lt, nb + ' → ' + lt);
    await P.evaluate(() => { ui.theme = 'neetcode'; saveUi(); applyTheme(); }); await P.waitForTimeout(200);
    check('NeetCode still works', (await P.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(24, 24, 24)');
    // ticking still works under notebook
    await P.evaluate(() => { ui.theme = 'notebook'; saveUi(); applyTheme(); });
    await P.evaluate(() => touchMeta(m => { m.done.q0b = 1; }));
    check('ticks still save in notebook theme', await P.evaluate(() => isDone('q0b') && JSON.parse(localStorage.getItem('prep-tracker-v1')).meta.done.q0b));
    await ctx.close();
  }
  // 4. no external font beyond existing JetBrains Mono
  {
    const { ctx, P } = await open({ width: 800, height: 600 }, 'notebook');
    const links = await P.evaluate(() => [...document.querySelectorAll('link[href*="fonts.googleapis"]')].map(l => l.href).join(' '));
    check('no extra web font added', !/Caveat/.test(links), links);
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
