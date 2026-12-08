async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !(m.location().url || '').endsWith('favicon.ico')) errors.push(m.text()); });
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const uiS = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-ui-v1') || '{}'));
  const setUi = async (o, hash = '#sec-sb') => { await page.goto(BASE + hash); await page.waitForTimeout(80); await page.evaluate(o => localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(Object.assign({ mobileEnhanced: true, openT: { t1: 1 } }, o))), o); await page.reload(); await page.waitForTimeout(350); };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(BASE);
  await page.evaluate(() => {
    const mk = (id, q, tags = []) => ({ id, q, a: 'ans', tags });
    const sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Core', items: [mk('q1', 'IoC', ['cv']), mk('q2', 'Autowired'), mk('q3', 'Scopes'), mk('q4', 'Auto-config')] }] };
    const jc = { id: 'jc', name: 'Java Core', u: 1, topics: [{ id: 't9', name: 'Collections', items: [mk('q9', 'HashMap')] }] };
    localStorage.clear();
    localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['sb', 'jc'], known: ['sb', 'jc'], done: { q1: 1, q9: 1 }, rev: {} }, secs: { sb, jc }, dirty: {} }));
  });

  // ---- themes ----
  for (const [old, want] of [['leetcode', 'neetcode'], ['algomonster', 'neetcode'], ['tuf', 'neetcode'], ['bogus', 'neetcode']]) {
    await setUi({ theme: old });
    check(`retired theme "${old}" → ${want} and saved`, (await page.evaluate(() => document.documentElement.dataset.theme)) === want && (await uiS()).theme === want);
  }
  await page.emulateMedia({ colorScheme: 'light' }); await setUi({ theme: 'classic' });
  check('classic on a light OS → notebook', (await uiS()).theme === 'notebook');
  await page.emulateMedia({ colorScheme: 'dark' }); await setUi({ theme: 'classic' });
  check('classic on a dark OS → notebook dark', (await uiS()).theme === 'notebook-dark');
  await setUi({});
  check('new user default is NeetCode', (await uiS()).theme === 'neetcode');
  await page.locator('#dispBtn').click();
  const choices = await page.locator('#dlg .theme-choice').allInnerTexts();
  check('picker offers exactly NeetCode, Notebook, Notebook dark', choices.map(x => x.trim()).join('|') === 'NeetCode|Notebook|Notebook dark', choices.join('|'));
  for (const [label, val, bg] of [['NeetCode', 'neetcode', '#181818'], ['Notebook', 'notebook', '#EEE6DF'], ['Notebook dark', 'notebook-dark', '#252838']]) {
    await page.locator('#dlg .theme-choice').filter({ hasText: new RegExp('^\\s*' + label + '\\s*$') }).click();
    const st = await page.evaluate(() => ({ t: document.documentElement.dataset.theme, meta: document.querySelector('meta[name=theme-color]').content, bg: getComputedStyle(document.body).backgroundColor, pressed: document.querySelector('#dlg .theme-choice[aria-pressed=true]').innerText.trim() }));
    check(`choose ${label}: applied, saved, phone toolbar colour ${bg}`, st.t === val && (await uiS()).theme === val && st.meta === bg && st.pressed === label);
  }
  check('no retired theme CSS left', await page.evaluate(() => ![...document.styleSheets].some(sh => { try { return [...sh.cssRules].some(r => /data-theme="(leetcode|classic|algomonster|tuf)"/.test(r.cssText)); } catch (e) { return false; } })));

  // ---- text size ----
  const sizes = await page.locator('#dlg [data-r^="fs:"]').allInnerTexts();
  check('text size offers S / M / L / XL', sizes.join('|') === 'Small|Medium|Large|Extra large', sizes.join('|'));
  const measure = () => page.evaluate(() => ({ root: parseFloat(getComputedStyle(document.documentElement).fontSize), h1: parseFloat(getComputedStyle(document.querySelector('.sv-detail h1, .fm-title-row h1')).fontSize), row: parseFloat(getComputedStyle(document.querySelector('.sv-q, .fm-q')).fontSize) }));
  const sz = {};
  for (const k of ['s', 'm', 'l', 'xl']) { await page.locator(`#dlg [data-r="fs:${k}"]`).click(); sz[k] = await measure(); }
  check('three-panel text scales S<M<L<XL (title + rows)', sz.s.h1 < sz.m.h1 && sz.m.h1 < sz.l.h1 && sz.l.h1 < sz.xl.h1 && sz.s.row < sz.xl.row, JSON.stringify(sz));
  await page.locator('#dlg .btn[data-r="done"]').click();
  check('text size remembered', (await uiS()).fs === 'xl');
  await setUi({ theme: 'neetcode', fs: 'xl', focus: true, focusItem: 'q2' });
  const fxl = await measure();
  check('Focus Mode honours XL', fxl.root === 20 && fxl.h1 > 28, JSON.stringify(fxl));
  check('Focus top bar has one Aa (Display) and no separate theme toggle', await page.locator('.top-tools [data-act="display"]').isVisible() && await page.locator('[data-act="theme-toggle"]').count() === 0);
  await page.locator('.top-tools [data-act="display"]').click();
  check('Aa in Focus opens Display (theme + size)', await page.locator('#dlg .theme-choice').count() === 3 && await page.locator('#dlg [data-r^="fs:"]').count() === 4);
  await page.locator('#dlg .btn[data-r="done"]').click();
  // phone at XL in every view: no sideways scroll
  for (const [focus, hash, label] of [[false, '#sec-sb', 'study'], [true, '#sec-sb', 'focus'], [false, '#revise', 'revise'], [false, '#data', 'storage']]) {
    for (const theme of ['notebook', 'notebook-dark', 'neetcode']) {
      await page.setViewportSize({ width: 360, height: 760 });
      await setUi({ theme, fs: 'xl', focus, focusItem: 'q2' }, hash);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(`phone 360px XL ${label} ${theme}: no h-scroll`, over <= 0, over + 'px');
    }
  }
  await page.setViewportSize({ width: 360, height: 760 }); await setUi({ theme: 'neetcode', fs: 'xl' });
  await page.locator('#dispBtn').click();
  const dlgBox = await page.locator('#dlg').boundingBox();
  check('Display dialog fits a 360px phone', dlgBox.x >= 0 && dlgBox.x + dlgBox.width <= 361, JSON.stringify(dlgBox));
  await page.locator('#dlg [data-r="reset"]').click();
  check('Reset restores NeetCode + medium text', (await uiS()).theme === 'neetcode' && !(await uiS()).fs && (await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)) === '16px');
  await page.locator('#dlg .btn[data-r="done"]').click();

  // ---- progress ring ----
  await page.setViewportSize({ width: 1440, height: 900 }); await setUi({ theme: 'neetcode' });
  const ring = await page.evaluate(() => [...document.querySelectorAll('.sv-sec')].map(c => { const f = c.querySelector('.pring-fill'); const len = parseFloat(f.getAttribute('stroke-dasharray')), off = parseFloat(f.getAttribute('stroke-dashoffset')); return { id: c.dataset.id, shown: Math.round((1 - off / len) * 100), bars: c.querySelectorAll('.sv-sec-bar, .mini').length }; }));
  check('three-panel ring matches progress (25%, 100%) and no bars', ring[0].shown === 25 && ring[1].shown === 100 && ring.every(r => r.bars === 0), JSON.stringify(ring));
  await page.locator('#it-q2 .sv-ck').click();
  check('ring updates on tick (50%)', await page.evaluate(() => { const f = document.querySelector('.sv-sec[data-id=sb] .pring-fill'); return Math.round((1 - parseFloat(f.getAttribute('stroke-dashoffset')) / parseFloat(f.getAttribute('stroke-dasharray'))) * 100); }) === 50);
  await page.setViewportSize({ width: 375, height: 812 }); await page.waitForTimeout(350);
  check('phone section chips show the ring, no segment bars', await page.locator('.sec[data-id=sb] .pring').isVisible() && await page.locator('.sec .mini').count() === 0);
  const ringBox = await page.locator('.sec[data-id=sb] .pring').boundingBox(), nameBox = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.sec[data-id=sb] .nm')); const b = r.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });
  check('phone ring does not overlap the section name', ringBox.x >= nameBox.x + nameBox.width - 1 || ringBox.y >= nameBox.y + nameBox.height, JSON.stringify({ ringBox, nameBox }));

  // ---- duplicate actions gone ----
  await page.setViewportSize({ width: 1440, height: 900 });
  await setUi({ theme: 'neetcode' }, '#revise');
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('prep-tracker-v1')); d.meta.rev = { q3: Date.now() }; localStorage.setItem('prep-tracker-v1', JSON.stringify(d)); }); await page.reload(); await page.waitForTimeout(300);
  check('Revise: no "Only the N starred" shortcut (select covers it)', await page.locator('[data-act="rvflag"]').count() === 0 && await page.locator('#rv_pick option[value=flag]').count() === 1);
  check('Revise keeps the reset card', await page.locator('[data-act="resetall"]').count() === 1);
  await setUi({ theme: 'neetcode' }, '#data');
  check('Storage: duplicate reset card removed', await page.locator('[data-act="resetall"]').count() === 0);
  await setUi({ theme: 'neetcode', focusItem: 'q3' });
  await page.locator('.sv-detail .fm-addtag').click();
  check('+ Add tag opens an inline tag field', await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('inl-tag')));
  await page.keyboard.press('Escape');
  check('Options "⋯" shows one glyph on phone', await (async () => { await page.setViewportSize({ width: 375, height: 812 }); await page.waitForTimeout(350); return page.evaluate(() => getComputedStyle(document.querySelector('.acts [data-act=smenu]'), '::before').content === 'none'); })());

  check('no JS errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const fails = results.filter(r => r.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
