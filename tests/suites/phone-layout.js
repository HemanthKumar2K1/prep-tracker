async page => {
  const BASE = 'http://localhost:8765/';
  const res = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  const seed = async (ui) => {
    await page.goto(BASE);
    await page.evaluate(ui => {
      const mk = (id, q, tags) => ({ id, q, a: 'Answer ' + q, tags });
      const sb = { id: 'sb', name: 'Spring Boot', desc: 'Core Spring, AOP and proxies, transactions, JPA and Liquibase, plus a long tail of text.', u: 1, topics: [
        { id: 't1', name: 'Core', items: [mk('q1','IoC and DI',['cv','must']), mk('q2','Autowired vs constructor',['cv']), mk('q3','Bean scopes',[])] },
        { id: 't2', name: 'Web', items: [mk('q6','Filter vs Interceptor',['must'])] }] };
      const jc = { id: 'jc', name: 'Java Core', u: 1, topics: [{ id: 't9', name: 'Collections', items: [mk('q9','HashMap',[])] }] };
      localStorage.clear();
      localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['sb','jc'], known: ['sb','jc'], done: {q1:1}, rev: {q2:1} }, secs: { sb, jc }, dirty: {} }));
      localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(Object.assign({ theme: 'neetcode' }, ui)));
    }, ui);
    await page.goto(BASE + '#sec-sb'); await page.reload(); await page.waitForTimeout(600);
  };
  const vis = sel => page.locator(sel).first().isVisible();
  // ---------- phone ----------
  await page.setViewportSize({ width: 393, height: 852 });
  await seed({ openT: { t1: 1 } });
  if (!(await page.locator('[data-id="q2"]').count())) { await page.locator('[data-tid="t1"] [data-act="topic"]').click(); await page.waitForTimeout(300); await page.evaluate(() => scrollTo(0, 0)); }
  check('phone: seeded topic open', (await page.locator('[data-id="q2"]').count()) === 1);
  const navTop = await page.evaluate(() => document.querySelector('.top>.views').getBoundingClientRect().top);
  const hdr = await page.evaluate(() => document.querySelector('.top').getBoundingClientRect().height);
  check('phone: header is one row (≤ 48px)', hdr <= 48, hdr);
  check('phone: overall progress card hidden on Study', !(await vis('.top>.overall')));
  const sy = await page.evaluate(() => { const b = document.querySelector('#sync').getBoundingClientRect(); return { w: b.width, h: b.height, txt: document.querySelector('#sync').innerText.trim(), name: document.querySelector('#syncTxt').textContent }; });
  check('phone: GitHub status is a 40px icon button', sy.w === 40 && sy.h === 40, JSON.stringify(sy));
  check('phone: status text kept for screen readers', /GitHub|device/.test(sy.name), sy.name);
  const q1 = await page.evaluate(() => document.querySelector('[data-id="q2"]').getBoundingClientRect().bottom);
  check('phone: first questions visible on first screen (no scrolling)', q1 < navTop, `${Math.round(q1)} < ${Math.round(navTop)}`);
  const desc = await page.evaluate(() => { const p = document.querySelector('.sechead p.inl-t'); return { h: p.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(p).lineHeight) || 20 }; });
  check('phone: description clamped to one line', desc.h <= desc.lh * 1.3, JSON.stringify(desc));
  check('phone: "topics completed / remaining" caption hidden', !(await vis('.progress-caption')));
  const ic = await page.evaluate(() => {
    const ctr = (e, r) => { const b = e.getBoundingClientRect(); return Math.max(Math.abs((r.x + r.width/2) - (b.x + b.width/2)), Math.abs((r.y + r.height/2) - (b.y + b.height/2))); };
    const d = document.querySelector('#dispBtn'), ps = getComputedStyle(d, '::before');
    const a = document.querySelector('.strip .addsec').getBoundingClientRect();
    return { sync: ctr(document.querySelector('#sync'), document.querySelector('#sync svg').getBoundingClientRect()), ref: ctr(document.querySelector('#ghRefresh'), document.querySelector('#ghRefresh svg').getBoundingClientRect()),
      disp: [ps.width, ps.height, ps.content, ps.maskImage || ps.webkitMaskImage], colors: [...new Set(['#sync', '#ghRefresh', '#dispBtn'].map(x => getComputedStyle(document.querySelector(x)).color))].length,
      add: [a.x, a.width], fl: [...new Set(['.fbtn', '[data-act="showans"]', '[data-act="expand"]'].map(x => Math.round(document.querySelector(x).getBoundingClientRect().top)))].length };
  });
  check('icons: GitHub + refresh icons centred in their buttons', ic.sync <= 1 && ic.ref <= 1, JSON.stringify([ic.sync, ic.ref]));
  check('icons: Display icon is a centred 20px glyph (no stray "Aa")', ic.disp[0] === '20px' && ic.disp[1] === '20px' && ic.disp[2] === '""' && /svg/.test(ic.disp[3] || ''), ic.disp.slice(0, 3).join(' '));
  check('icons: three header icons share one colour', ic.colors === 1);
  check('icons: + Create section fully on screen, compact', ic.add[0] >= 0 && ic.add[1] === 48, JSON.stringify(ic.add));
  check('icons: Filter / Expand buttons on one line', ic.fl === 1);
  check('phone: filter chips hidden behind Filter button', (await vis('.fbtn')) && !(await vis('.filter-group')));
  const fb = await page.locator('.fbtn').boundingBox();
  check('phone: Filter button ≥ 40px tall', fb.height >= 40, fb.height);
  check('phone: Filter collapsed state announced', (await page.locator('.fbtn').getAttribute('aria-expanded')) === 'false');
  await page.locator('.fbtn').click(); await page.waitForTimeout(200);
  check('phone: tap Filter → status + tag chips shown', (await vis('.status-filters')) && (await vis('.tag-filters')));
  check('phone: Filter expanded state announced', (await page.locator('.fbtn').getAttribute('aria-expanded')) === 'true');
  await page.locator('.filters [data-act="filter"][data-f="todo"]').click(); await page.waitForTimeout(200);
  check('phone: To do filter applied (done q1 hidden)', !(await page.locator('[data-id="q1"]').count()) && (await page.locator('[data-id="q2"]').count()) === 1);
  check('phone: chips stay open after choosing', await vis('.status-filters'));
  check('phone: Filter button shows active filter', (await page.locator('.fbtn').innerText()).trim() === 'To do' && (await page.locator('.fbtn').getAttribute('aria-pressed')) === 'true');
  await page.locator('.filters [data-act="tag"][data-t="cv"]').click(); await page.waitForTimeout(200);
  check('phone: label combines status + tag', (await page.locator('.fbtn').innerText()).trim() === 'To do · CV', await page.locator('.fbtn').innerText());
  await page.locator('.fbtn').click(); await page.waitForTimeout(200);
  check('phone: tap Filter again hides chips, filter still active', !(await vis('.filter-group')) && (await page.locator('.fbtn').innerText()).includes('To do'));
  await page.locator('.fbtn').click(); await page.locator('.filters [data-act="filter"][data-f="all"]').click(); await page.waitForTimeout(200);
  check('phone: All clears filters, label back to "Filter"', (await page.locator('.fbtn').innerText()).trim() === 'Filter' && (await page.locator('[data-id="q1"]').count()) === 1);
  check('phone: Expand answers / topics still reachable', (await vis('[data-act="showans"]')) && (await vis('[data-act="expand"]')));
  check('phone: no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('.sechead [data-act="isname"]').click(); await page.waitForTimeout(200);
  check('phone: section title still inline-editable', (await page.locator('.inl').count()) === 1);
  await page.keyboard.press('Escape');
  await page.locator('.top>.views [data-v="revise"]').click(); await page.waitForTimeout(400);
  check('phone: overall progress still shown on Revise', await vis('.top>.overall'));
  await page.locator('.top>.views [data-v="study"]').click(); await page.waitForTimeout(400);
  // ---------- 360px XL ----------
  await page.setViewportSize({ width: 360, height: 740 });
  await page.evaluate(() => { ui.fs = 'xl'; saveUi(); }); await page.reload(); await page.waitForTimeout(500);
  check('360px XL: no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('360px XL: header one row', (await page.evaluate(() => document.querySelector('.top').getBoundingClientRect().height)) <= 48);
  await page.evaluate(() => { ui.fs = 'm'; saveUi(); });
  // ---------- desktop / tablet unaffected ----------
  await page.setViewportSize({ width: 1000, height: 800 }); await page.reload(); await page.waitForTimeout(500);
  check('1000px: Filter button hidden, chips shown inline', !(await vis('.fbtn')) && (await vis('.status-filters')));
  check('1000px: overall progress shown', await vis('.top>.overall'));
  check('1000px: sync is icon-only and overlaps nothing in the header', !(await vis('#syncTxt')) && await page.evaluate(() => { const s = $('#sync').getBoundingClientRect(); return [...document.querySelectorAll('header.top button')].filter(b => b.id !== 'sync' && b.offsetWidth).every(b => { const r = b.getBoundingClientRect(); return r.right <= s.left + 1 || r.left >= s.right - 1 || r.bottom <= s.top + 1 || r.top >= s.bottom - 1; }); }));
  await page.setViewportSize({ width: 1440, height: 900 }); await page.reload(); await page.waitForTimeout(500);
  check('1440px: three-panel unaffected (no Filter button)', (await page.locator('.sv').count()) === 1 && !(await vis('.fbtn')));
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `${res.length - f.length}/${res.length}\n` + res.join('\n');
}
