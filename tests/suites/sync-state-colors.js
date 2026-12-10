async page => {
  // The GitHub button in the header takes the colour of its save state, and flashes green when a save finishes.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const look = (P, sel) => P.evaluate(q => { const b = document.querySelector(q), c = getComputedStyle(b), d = getComputedStyle(b.querySelector('i'));
    return { border: c.borderTopColor, bg: c.backgroundColor, ink: c.color, dot: d.backgroundColor, size: parseFloat(d.width) }; }, sel);
  for (const [label, vp, u, opts, sel = '#sync'] of [
    ['desktop notebook', { width: 1280, height: 800 }, { theme: 'notebook' }],
    ['desktop dark', { width: 1280, height: 800 }, { theme: 'dark' }],
    ['phone neetcode', { width: 390, height: 844 }, { theme: 'neetcode', mobApp: true }, { isMobile: true, hasTouch: true }, '.mob-sync']]) {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u); await P.reload(); await P.waitForTimeout(400);
    if (sel === '.mob-sync') { await P.evaluate(() => { S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); ui.mScr = 'home'; saveUi(); go('sec-sb'); }); await P.waitForTimeout(400); }
    const st = {};
    for (const s of ['local', 'saving', 'synced', 'error']) { await P.evaluate(x => setSync(x), s); await P.waitForTimeout(30); st[s] = await look(P, sel); }
    const inks = new Set(Object.values(st).map(x => x.ink));
    check(label + ': each state has its own icon colour', inks.size === 4, JSON.stringify([...inks]));
    check(label + ': saving and error tint the button background', st.saving.bg !== st.local.bg && st.error.bg !== st.local.bg && st.saving.bg !== st.error.bg);
    if (sel === '#sync') check(label + ': state border differs from the idle border', st.saving.border !== st.local.border && st.error.border !== st.local.border && st.synced.border !== st.local.border);
    check(label + ': dot is larger (9px) and matches the icon', st.saving.size === 9 && st.saving.dot === st.saving.ink && st.error.dot === st.error.ink && st.synced.dot === st.synced.ink);
    check(label + ': saving dot pulses', await P.evaluate(q => { setSync('saving'); return getComputedStyle(document.querySelector(q + '>i')).animationName === 'syncpulse'; }, sel));
    await P.evaluate(() => setSync('synced')); await P.waitForTimeout(150);
    check(label + ': finished save flashes green', await P.evaluate(q => { const b = document.querySelector(q), a = getComputedStyle(b, '::after'); return b.classList.contains('just-saved') && a.animationName === 'syncok'; }, sel));
    await P.waitForTimeout(2000);
    check(label + ': flash clears on its own', await P.evaluate(q => !document.querySelector(q).classList.contains('just-saved'), sel));
    await P.evaluate(() => setSync('synced')); await P.waitForTimeout(50);
    check(label + ': no flash when not coming from a save', await P.evaluate(q => !document.querySelector(q).classList.contains('just-saved'), sel));
    const box = await P.locator(sel).boundingBox();
    if (sel === '.mob-sync') { check(label + ': tooltip/label says the state', (await P.getAttribute(sel, 'aria-label')).includes('Saved to GitHub')); await P.screenshot({ path: '/tmp/prep-tracker-shots/sync-phone.png', clip: { x: 0, y: 0, width: 390, height: 120 } }); }
    check(label + ': button still fits the header', !!box && box.x >= 0 && box.x + box.width <= vp.width && box.height <= 48, JSON.stringify(box));
    await ctx.close();
  }
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }); const P = await ctx.newPage();
    await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'notebook' })); }); await P.reload(); await P.waitForTimeout(400);
    check('reduced motion: no pulse', await P.evaluate(() => { setSync('saving'); return getComputedStyle(document.querySelector('#sync>i')).animationName === 'none'; }));
    await ctx.close(); }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
