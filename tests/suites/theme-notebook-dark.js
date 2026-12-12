async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport: vp }); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode', hideProg: true, mHome: true })); });
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const nid = addSample(); for (let k = 0; k < 9; k++) { const id = 'x' + k; S.secs[id] = { id, name: 'Chapter ' + k, desc: '', u: 1, topics: [] }; S.meta.order.push(id); } persistLocal(); ui.readT = S.secs[nid].topics[0].id; saveUi(); go('sec-' + nid); });
    await P.waitForTimeout(400);
    await P.click('#dispBtn'); await P.waitForTimeout(250);
    await P.locator('#dlg .theme-choice').filter({ hasText: /^\s*Notebook dark\s*$/ }).click(); await P.waitForTimeout(250);
    await P.click('#dlg [data-r="done"]'); await P.waitForTimeout(300);
    await P.evaluate(() => { const p = c => c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); const L = c => { const [r, g, b] = p(c); return .2126 * r + .7152 * g + .0722 * b; }; window.__cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }; });
    const r = await P.evaluate(() => { const cs = e => getComputedStyle(e); const cards = [...document.querySelectorAll('.sec:not(.addsec)')].filter(e => e.getBoundingClientRect().width > 0).slice(0, 9);
      return { theme: document.documentElement.dataset.theme, saved: JSON.parse(localStorage.getItem('prep-tracker-ui-v1')).theme, bg: cs(document.body).backgroundColor, scheme: cs(document.documentElement).colorScheme, meta: document.querySelector('meta[name="theme-color"]').content,
        h2: cs(document.querySelector('.rd-head h2') || document.querySelector('.m-title') || document.querySelector('h2')).color, ink: [cs(document.body).color, cs(document.body).backgroundColor],
        cards: cards.map(c => { const box = c.closest('.sv-secwrap.nb') || c; return [cs(c.querySelector('.nm, .sv-sec-name') || c).color, cs(box).backgroundColor, box.classList.contains('sv-secwrap') ? cs(box).borderLeftColor : cs(box).backgroundColor]; }), pri: (() => { const b = [...document.querySelectorAll('.btn.pri, .sv-create-main')].find(e => e.getBoundingClientRect().width > 0); if (!b) return null; let bgEl = b; while (bgEl && /rgba\(0, 0, 0, 0\)|transparent/.test(cs(bgEl).backgroundColor)) bgEl = bgEl.parentElement; return [cs(b).color, cs(bgEl).backgroundColor]; })() }; });
    check(`${name}: Notebook dark picked and saved`, r.theme === 'notebook-dark' && r.saved === 'notebook-dark');
    check(`${name}: dark charcoal page, dark color-scheme`, r.bg === 'rgb(37, 40, 56)' && /dark/.test(r.scheme), r.bg + ' ' + r.scheme);
    check(`${name}: phone toolbar colour follows`, r.meta === '#252838');
    check(`${name}: lavender headings (notebook layout rules apply)`, r.h2 === 'rgb(201, 214, 255)', r.h2);
    check(`${name}: body text contrast ≥ 4.5`, await P.evaluate(([a, b]) => __cr(a, b) >= 4.5, r.ink));
    const low = []; for (const [f, b] of r.cards) { const v = await P.evaluate(([a, c]) => __cr(a, c), [f, b]); if (v < 4.5) low.push(b + ':' + v.toFixed(2)); }
    check(`${name}: section cards distinct (own edge colour) and readable (≥ 4.5)`, r.cards.length >= (name === 'desktop' ? 9 : 2) && new Set(r.cards.map(c => c[2])).size === r.cards.length && low.length === 0, `${r.cards.length} cards ${low.join(',')}`);
    if (r.pri) check(`${name}: primary button contrast ≥ 4.5`, await P.evaluate(([a, b]) => __cr(a, b) >= 4.5, r.pri), r.pri.join(' on '));
    check(`${name}: no overflow`, (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await P.evaluate(() => { ui.theme = 'notebook'; saveUi(); applyTheme(); }); await P.waitForTimeout(150);
    check(`${name}: light Notebook unchanged`, (await P.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(238, 230, 223)');
    await ctx.close();
  }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
