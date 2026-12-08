async page => {
  const BASE = 'http://localhost:8765/';
  const res = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(BASE); await page.waitForTimeout(300);
  check('iPhone user agent + touch', (await page.evaluate(() => navigator.maxTouchPoints > 0)) && /iPhone/.test(await page.evaluate(() => navigator.userAgent)));
  const head = await page.evaluate(() => ({
    manifest: document.querySelector('link[rel=manifest]')?.href, touch: document.querySelector('link[rel=apple-touch-icon]')?.href,
    cap: document.querySelector('meta[name=apple-mobile-web-app-capable]')?.content, title: document.querySelector('meta[name=apple-mobile-web-app-title]')?.content,
    vp: document.querySelector('meta[name=viewport]').content }));
  check('viewport-fit=cover', head.vp.includes('viewport-fit=cover'));
  check('apple-mobile-web-app-capable + title', head.cap === 'yes' && head.title === 'Prep');
  const man = await page.evaluate(async u => { const r = await fetch(u); return { ok: r.ok, j: await r.json() }; }, head.manifest);
  check('manifest loads, display standalone', man.ok && man.j.display === 'standalone' && man.j.start_url === './', JSON.stringify(man.j.display));
  for (const src of [head.touch, ...man.j.icons.map(i => new URL(i.src, head.manifest).href)]) {
    const r = await page.evaluate(async u => { const r = await fetch(u); const b = await r.blob(); const im = await createImageBitmap(b); return [r.status, b.type, im.width]; }, src);
    check('icon ' + src.split('/').pop() + ' ' + r[2] + 'px', r[0] === 200 && r[1] === 'image/png', r.join(','));
  }
  await page.goto(BASE + '#sec-s0'); await page.waitForTimeout(200);
  // seed data at Small text size (inputs would be 14px → iOS zooms on focus)
  await page.evaluate(() => {
    const items = Array.from({ length: 30 }, (_, k) => ({ id: 'q' + k, q: 'Question number ' + k + ' about something long enough to wrap on a phone', a: '**A** ' + k, tags: k % 3 ? [] : ['cv'] }));
    localStorage.clear();
    localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['s0', 's1'], known: ['s0', 's1'], done: { q0: 1 }, rev: { q2: 1 } }, secs: { s0: { id: 's0', name: 'Java', u: 1, topics: [{ id: 't0', name: 'Core', items }] }, s1: { id: 's1', name: 'Spring', u: 1, topics: [{ id: 't1', name: 'Boot', items: [{ id: 'z1', q: 'Z', a: '', tags: [] }] }] } }, dirty: {} }));
    localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'light', fs: 's', openT: { t0: 1 } }));
  });
  await page.reload(); await page.waitForTimeout(300);
  check('seeded Small text + old Light theme → Notebook', await page.evaluate(() => document.documentElement.dataset.fs === 's' && document.documentElement.dataset.theme === 'notebook'));
  for (const h of ['#sec-s0', '#revise', '#data']) {
    await page.goto(BASE + h); await page.reload(); await page.waitForTimeout(400);
    const o = await page.evaluate(() => ({ ov: document.documentElement.scrollWidth - innerWidth,
      nf: [...document.querySelectorAll('input:not([type=checkbox]):not([type=file]),select,textarea')].filter(e => e.offsetParent).length, small: [...document.querySelectorAll('input:not([type=checkbox]):not([type=file]):not([type=radio]),select,textarea')].filter(e => e.offsetParent).map(e => parseFloat(getComputedStyle(e).fontSize)).filter(f => f < 16).length,
      nav: (() => { const v = document.querySelector('.views'); if (!v || getComputedStyle(v).display === 'none') return 'none'; const r = v.getBoundingClientRect(); return Math.round(innerHeight - r.bottom); })() }));
    check(h + ': no sideways scroll', o.ov <= 0, String(o.ov));
    check(h + ': every visible field ≥16px (no focus zoom)', o.small === 0, o.small + ' small of ' + o.nf);
    check(h + ': bottom nav pinned to bottom', o.nav === 0, String(o.nav));
    await page.screenshot({ path: '/tmp/prep-tracker-shots/ios' + h.replace('#', '-') + '.png' });
  }
  // Revise round on the phone: tap a size, start, answer with taps
  await page.goto(BASE + '#revise'); await page.waitForTimeout(300);
  await page.locator('[data-act="rvsize"][data-n="10"]').tap(); await page.waitForTimeout(150);
  check('phone: tap 10 → start with 10', (await page.locator('[data-act="rvstart"]').innerText()) === 'Start with 10 questions');
  await page.locator('[data-act="rvstart"]').tap(); await page.waitForTimeout(200);
  await page.locator('[data-act="rvshow"]').tap(); await page.waitForTimeout(150);
  const bar = await page.locator('.rvbtns.stick').evaluate(e => { const r = e.getBoundingClientRect(), n = document.querySelector('.views').getBoundingClientRect(); return { b: r.bottom, n: n.top, vis: r.top < innerHeight }; });
  check('answer buttons sit above the bottom nav', bar.vis && bar.b <= bar.n + 1, JSON.stringify(bar));
  await page.screenshot({ path: '/tmp/prep-tracker-shots/ios-card.png' });
  await page.locator('[data-act="rvgot"]').tap(); await page.waitForTimeout(150);
  check('phone: Got it → question 2 of 10', (await page.locator('.rvtop').innerText()).includes('2 of 10'));
  // theme-color follows the theme (iOS tints the status bar from it in home-screen mode)
  const tcs = [];
  for (const t of ['notebook', 'notebook-dark', 'neetcode']) { await page.evaluate(t => { ui.theme = t; saveUi(); applyTheme(); }, t); tcs.push(await page.evaluate(() => document.querySelector('meta[name=theme-color]').content)); }
  check('theme-color tracks theme', new Set(tcs).size === 3, tcs.join(','));
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `${res.length - f.length}/${res.length}\n` + res.join('\n');
}
