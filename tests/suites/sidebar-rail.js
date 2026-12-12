async page => { try { return await (async () => {
  const BASE = 'http://localhost:8765/';
  const res = globalThis.__r = [], errors = [];
  const check = (n, ok, info = '') => res.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const SP = '/tmp/prep-tracker-shots/';
  const mk = (id, q) => ({ id, q, a: 'A', tags: [] });
  const secs = { s0: { id: 's0', name: 'Spring Boot', u: 1, topics: [{ id: 't0', name: 'Core', items: [mk('q1', 'Question q1'), mk('q2', 'Question q2')] }] },
                 s1: { id: 's1', name: 'Microservices & system design', u: 1, topics: [{ id: 't1', name: 'X', items: [mk('q3', 'Question q3')] }] },
                 s2: { id: 's2', name: 'Kafka', u: 1, topics: [{ id: 't2', name: 'Y', items: [mk('q4', 'Question q4')] }] } };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(BASE + '#sec-s0'); await page.waitForTimeout(150);
  await page.evaluate(d => { localStorage.clear(); localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['s0', 's1', 's2'], known: ['s0', 's1', 's2'], done: { q1: 1 }, rev: {} }, secs: d, dirty: {} })); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'neetcode', openT: { t0: 1 } })); }, secs);
  await page.goto(BASE + '#sec-s0'); await page.reload(); await page.waitForTimeout(450);
  const side = () => page.locator('.sv-side').boundingBox();
  const btn = page.locator('[data-act="sv-rail"]');
  const w0 = (await side()).width;
  check('expanded by default with collapse button', w0 > 240 && (await btn.getAttribute('aria-expanded')) === 'true' && (await btn.getAttribute('aria-label')) === 'Collapse sidebar');
  const cw = async () => (await page.locator('.sv-mid').boundingBox()).width + ((await page.locator('.sv-detail').boundingBox()) || { width: 0 }).width; const mid0 = await cw();
  await btn.click(); await page.waitForTimeout(350);
  const w1 = (await side()).width, mid1 = await cw();
  check('click → sidebar collapses to a narrow rail (64–72px)', w1 <= 73 && w1 >= 63, String(w1));
  check('the freed space goes to the content', mid1 > mid0 + 195, `${mid0}→${mid1}`);
  check('button now says Expand, focus kept on it', (await btn.getAttribute('aria-expanded')) === 'false' && (await btn.getAttribute('aria-label')) === 'Expand sidebar' && await page.evaluate(() => document.activeElement.dataset.act === 'sv-rail'));
  check('names/labels hidden, initials + rings shown', (await page.locator('.sv-sec-name:visible, .sv-sec-meta:visible, .sv-side-label:visible').count()) === 0 && (await page.locator('.sv-sec-ini').allInnerTexts()).join() === 'SB,MS,K' && (await page.locator('.sv-sec .pring:visible').count()) === 3);
  check('rail items have accessible names + tooltips', (await page.locator('.sv-sec[data-id="s0"]').getAttribute('aria-label')) === 'Spring Boot, 1 of 2 done' && (await page.locator('.sv-sec[data-id="s0"]').getAttribute('title')) === 'Spring Boot · 50%');
  const over = await page.evaluate(() => [...document.querySelectorAll('.sv-side *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > document.querySelector('.sv-side').getBoundingClientRect().right + 1).length);
  check('nothing spills out of the rail', over === 0, String(over));
  check('current section highlighted in rail', (await page.locator('.sv-sec[aria-current="true"]').getAttribute('data-id')) === 's0');
  await page.locator('.sv-sec[data-id="s2"]').click(); await page.waitForTimeout(300);
  check('section switch works from rail', (await page.locator('.sv-mid-head h2').innerText()) === 'Kafka' && (await side()).width <= 73);
  await page.locator('.sv-general').click(); await page.waitForTimeout(250);
  check('General Notes reachable from rail', (await page.locator('.sv-general').getAttribute('aria-current')) === 'true');
  await page.locator('.sv-create-main').click(); await page.waitForTimeout(250);
  check('Create (+) in rail asks: note/question, chapter or quick capture', (await page.locator('.popmenu-item').allInnerTexts()).length === 3);
  await page.locator('.popmenu-item[data-r="chapter"]').click(); await page.waitForTimeout(250);
  check('Create (+) works from rail', (await page.locator('.inl, #dlg[open]').count()) >= 1 || (await page.evaluate(() => !!editing)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  await page.evaluate(() => { if (dlg.open) dlg.close(); });
  await page.reload(); await page.waitForTimeout(450);
  check('collapsed state remembered after reload', (await side()).width <= 73);
  await page.screenshot({ path: SP + 'rail-collapsed.png' });
  // keyboard shortcut
  await page.locator('body').click({ position: { x: 700, y: 880 } }).catch(() => {});
  await page.keyboard.press('['); await page.waitForTimeout(350);
  check('[ key expands', (await side()).width > 240);
  await page.keyboard.press('['); await page.waitForTimeout(350);
  check('[ key collapses', (await side()).width <= 73);
  await page.locator('#it-q4 .sv-q, .sv-row .sv-q').first().click(); await page.waitForTimeout(200);
  await page.locator('.sv-detail [data-act="iq"]').click(); await page.waitForTimeout(100);
  await page.keyboard.type('[x');
  check('[ while typing does not toggle', (await side()).width <= 73);
  await page.keyboard.press('Escape');
  await btn.click(); await page.waitForTimeout(350);
  check('expand again restores full sidebar with names', (await side()).width > 240 && await page.locator('.sv-sec-name').first().isVisible() && !(await page.locator('.sv-sec-ini').first().isVisible()));
  // smaller desktop width
  await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(250);
  await btn.click(); await page.waitForTimeout(350);
  check('1280px: rail works, no sideways scroll', (await side()).width <= 73 && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('[data-act="sv-rail"]').click(); await page.waitForTimeout(300);
  // phone: no rail button (classic view)
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  check('phone: no sidebar toggle (layout has no sidebar)', (await page.locator('[data-act="sv-rail"]:visible').count()) === 0);
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const f = res.filter(x => x.startsWith('FAIL'));
  return `${res.length - f.length}/${res.length}\n` + res.join('\n');
})(); } catch (e) { return 'ERROR ' + e.message.split('\n')[0] + '\n' + (globalThis.__r || []).join('\n'); } }
