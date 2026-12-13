async page => {
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !(m.location().url || '').endsWith('favicon.ico')) errors.push(m.text()); });
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')));
  const uiS = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-ui-v1')));
  const txt = s => page.locator(s).first().innerText();
  const sp = t => t.replace(/\s+/g, ' ').trim();

  await page.setViewportSize({ width: 1536, height: 960 });
  await page.goto(BASE);
  await page.evaluate(() => {
    const mk = (id, q, tags, extra = {}) => Object.assign({ id, q, a: '', tags }, extra);
    const sb = { id: 'sb', name: 'Spring Boot', desc: 'Core Spring, AOP and proxies.', u: 1, topics: [
      { id: 't1', name: 'Core', items: [mk('q1', 'IoC and Dependency Injection', ['cv', 'must'], { n: '### What is IoC?\nText\n\n```java\nclass A {}\n```', a: 'Answer one' }), mk('q2', '@Autowired vs Constructor Injection', ['cv']), mk('q3', 'Bean scopes and lifecycle', [])] },
      { id: 't2', name: 'Web & Security', items: [mk('q6', 'Filter vs Interceptor', ['must']), mk('q7', 'Security filter chain', [])] },
      { id: 't3', name: 'Empty topic', items: [] }] };
    const jc = { id: 'jc', name: 'Java Core', u: 1, topics: [{ id: 't9', name: 'Collections', items: [mk('q9', 'HashMap internals', [])] }] };
    localStorage.clear();
    localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['sb', 'jc'], known: ['sb', 'jc'], done: { q1: 1 }, rev: {} }, secs: { sb, jc }, dirty: {} }));
  });
  await page.goto(BASE + '#sec-sb'); await page.reload(); await page.waitForTimeout(300);
  await page.evaluate(() => { ui.focus = false; ui.focusItem = null; ui.svSel = null; ui.svNone = false; ui.filter = 'all'; ui.tag = ''; ui.openT = {}; ui.theme = 'neetcode'; ui.svFilters = false; saveUi(); });
  await page.reload(); await page.waitForTimeout(300);

  // ---- layout ----
  check('three panels rendered', await page.locator('.sv-side').isVisible() && await page.locator('.sv-mid').isVisible() && await page.locator('.sv-detail').isVisible());
  const bx = s => page.locator(s).boundingBox();
  const side = await bx('.sv-side'), mid = await bx('.sv-mid'), det = await bx('.sv-detail');
  check('side 264px, list 260–300px, editor widest', Math.abs(side.width - 264) < 2 && mid.width >= 259 && mid.width <= 301 && det.width > mid.width, `${side.width}/${Math.round(mid.width)}/${Math.round(det.width)}`);
  check('no page scroll (panels scroll themselves)', await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth));
  check('header one row: brand · views · progress', await page.evaluate(() => { const t = ['.top .brand', '.top .views', '.top .overall'].map(s => document.querySelector(s).getBoundingClientRect()); return Math.abs(t[0].top - t[1].top) < 20 && t[0].right < t[1].left && t[1].right < t[2].left; }));
  check('Study tab highlighted', await page.locator('.views button[data-v="study"]').getAttribute('aria-current') === 'page');

  // ---- sidebar ----
  check('Topics label counts sections', sp(await txt('.sv-side-label')).toUpperCase() === 'TOPICS (2)');
  check('current section card highlighted', await page.locator('.sv-sec[data-id="sb"]').getAttribute('aria-current') === 'true');
  check('section card meta "1 / 5 · 20%"', sp(await txt('.sv-sec[data-id="sb"] .sv-sec-meta')) === '1 / 5 · 20%');
  await page.locator('.sv-create-more summary').click();
  check('Create ▾ menu has no duplicates (section, outline)', (await page.locator('.sv-menu button').allInnerTexts()).join('|') === 'New section|Paste an outline' && await page.locator('.sv-menu').isVisible());
  await page.keyboard.press('Escape');
  check('Esc closes the Create menu', !(await page.locator('.sv-menu').isVisible()));
  check('…without closing the open question', await page.locator('.sv-detail h1').count() === 1);

  // ---- middle ----
  check('breadcrumb Study › Spring Boot', sp(await txt('.sv-crumb')) === 'Study Spring Boot');
  check('progress row text', sp(await txt('.sv-prog-row')) === '1 of 5 done • 4 remaining 20%');
  check('filter chip counts', (await page.locator('.sv-chips > .sv-chip').evaluateAll(b => b.map(x => x.getAttribute('aria-label')).join('|'))) === 'All (5)|To Do (4)|Done (1)|Starred (0)');
  check('auto-selects first unfinished (q2)', (await uiS()).focusItem === 'q2' && await page.locator('#it-q2').getAttribute('aria-current') === 'true');
  check('topic with selection auto-opened', await page.locator('.sv-topic[data-tid="t1"] .sv-tt').getAttribute('aria-expanded') === 'true');
  check('other topics collapsed', await page.locator('.sv-topic[data-tid="t2"] .sv-row').count() === 0);
  await page.locator('.sv-topic[data-tid="t2"] .sv-tt').click();
  check('click topic header expands', await page.locator('.sv-topic[data-tid="t2"] .sv-row').count() === 2);
  await page.locator('.sv-topic[data-tid="t2"] .sv-tt').click();
  check('click again collapses', await page.locator('.sv-topic[data-tid="t2"] .sv-row').count() === 0);

  // ---- selecting + detail ----
  await page.locator('#it-q1 .sv-q').click();
  check('row click shows question in panel', (await txt('.sv-detail h1')) === 'IoC and Dependency Injection');
  check('panel breadcrumb Spring Boot › Core', sp(await txt('.fm-panel-crumb')) === 'Spring Boot Core' && (await page.locator('.fm-panel-crumb .fm-chev svg').count()) === 1);
  check('panel tags raw (cv, must)', (await page.locator('.sv-detail .fm-tag').allInnerTexts()).map(t => t.replace('×', '').trim()).join(',') === 'cv,must');
  check('tab icons normal size (≤20px)', await page.evaluate(() => [...document.querySelectorAll('.sv-detail .fm-tab svg')].every(s => s.getBoundingClientRect().width <= 20)));
  check('notes rendered with code header', await page.locator('.sv-detail .codehead').count() === 1);
  await page.locator('#focus-preview-n').click();
  await page.keyboard.type('\nmore');
  check('panel notes auto-save', (await store()).secs.sb.topics[0].items[0].n.endsWith('more'));
  await page.locator('.sv-detail h1').click();
  await page.locator('.sv-detail .fm-tab[data-tab="learn"]').click();
  check('Learn tab in panel shows the answer', (await txt('#focus-panel')).includes('Answer one'));
  await page.locator('.sv-detail .fm-tab[data-tab="notes"]').click();

  // ---- row actions ----
  await page.locator('#it-q3 .sv-ck').click();
  let st = await store();
  check('row check marks done', !!st.meta.done.q3);
  check('row check does not change selection', (await uiS()).focusItem === 'q1');
  check('counts update after done', sp(await txt('.sv-prog-row')).startsWith('2 of 5 done'));
  await page.locator('#it-q3 .sv-ck').click();
  check('row check toggles back', !(await store()).meta.done.q3);
  await page.locator('#it-q2 .sv-star').click();
  check('row star sets revise flag', !!(await store()).meta.rev.q2 && await page.locator('#it-q2 .sv-star').getAttribute('aria-pressed') === 'true');
  check('Starred chip count updates', (await page.locator('.sv-chip[data-f="flag"]').getAttribute('aria-label')) === 'Starred (1)');
  await page.locator('.sv-detail .fm-star').click();
  check('panel star syncs to row', await page.locator('#it-q1 .sv-star').getAttribute('aria-pressed') === 'true');
  await page.locator('.sv-detail .fm-mark').click();
  check('panel Mark as Done (Undo) toggles q1 off', !(await store()).meta.done.q1);
  check('row reflects undone', await page.locator('#it-q1 .sv-ck').getAttribute('aria-pressed') === 'false');
  await page.locator('.sv-detail .fm-mark').click();
  check('Mark as Done advances to next unfinished', (await uiS()).focusItem === 'q2' && !!(await store()).meta.done.q1);
  await page.locator('.sv-detail [data-act="focus-next"]').click();
  check('› next selects q3', (await uiS()).focusItem === 'q3');
  await page.locator('.sv-detail [data-act="focus-next"]').click();
  check('› crosses topic and opens it', (await uiS()).focusItem === 'q6' && await page.locator('#it-q6').getAttribute('aria-current') === 'true');
  await page.locator('body').click({ position: { x: 900, y: 5 } });
  await page.keyboard.press('k');
  check('K shortcut works in Study view', (await uiS()).focusItem === 'q3');
  await page.keyboard.press('Escape');
  check('Esc does nothing outside Focus', await page.locator('.sv').count() === 1);

  // ---- filters ----
  await page.locator('.sv-chip[data-f="done"]').click();
  check('Done filter shows only done', (await page.locator('.sv-row').count()) === 1 && await page.locator('#it-q1').count() === 1);
  await page.locator('.sv-chip[data-f="flag"]').click();
  check('Starred filter', await page.locator('.sv-row').count() === 2);
  await page.locator('.sv-chip[data-f="todo"]').click();
  check('To Do filter', await page.locator('.sv-row').count() === 4);
  await page.locator('.sv-chip[data-f="all"]').click();
  await page.locator('.sv-filter-btn').click();
  check('filter button reveals tags', await page.locator('.sv-more .sv-chip').count() === 2);
  await page.locator('.sv-more .sv-chip[data-t="must"]').click();
  check('tag filter must', await page.locator('.sv-row').count() === 2);
  await page.locator('.sv-more .sv-chip[data-t="must"]').click();
  await page.locator('.sv-filter-btn').click();
  check('filter panel hides', await page.locator('.sv-more').count() === 0);

  // ---- search ----
  await page.locator('#q').fill('filter');
  await page.waitForTimeout(400);
  check('search shows results with crumbs', await page.locator('.sv-results .sv-row').count() === 2 && (await txt('.sv-qcrumb')).includes('›'));
  check('search keeps input focus', await page.evaluate(() => document.activeElement.id === 'q'));
  await page.locator('#q').fill('');
  await page.waitForTimeout(400);
  check('clearing search restores topics', await page.locator('.sv-topic[data-tid="t1"]').count() === 1);

  // ---- general notes ----
  await page.locator('.sv-general').click();
  check('General Notes opens in panel', (await txt('.sv-detail h1')) === 'General Notes' && await page.locator('#focus-gn').isVisible());
  await page.locator('#focus-gn').fill('My plan');
  check('general notes saved in meta', (await store()).meta.notes === 'My plan');
  await page.reload(); await page.waitForTimeout(300);
  check('general notes survive reload', await page.locator('#focus-preview-gn').isVisible() && (await txt('#focus-preview-gn')).includes('My plan'));
  await page.locator('#it-q2 .sv-q').click();
  check('selecting a question leaves General Notes', (await txt('.sv-detail h1')).startsWith('@Autowired') && await page.locator('.sv-general').getAttribute('aria-current') === 'false');

  // ---- edit via ⋯ ----
  await page.locator('.sv-detail .fm-icon-btn[data-act="qmenu"]').click(); await page.waitForTimeout(250);
  check('⋯ opens a popup menu, panel not editable', (await page.locator('.popmenu').count()) === 1 && (await page.locator('.sv-detail #e_q').count()) === 0);
  await page.locator('.popmenu [data-r="edit"]').click(); await page.waitForTimeout(150);
  check('menu → Edit opens edit form in panel', await page.locator('.sv-detail #e_q').isVisible());
  await page.locator('.sv-detail #e_q').fill('@Autowired vs Constructor Injection (edited)');
  await page.locator('.sv-detail [data-act="save"]').click();
  check('save updates row + panel', (await txt('#it-q2 .sv-qt')).endsWith('(edited)') && (await txt('.sv-detail h1')).endsWith('(edited)'));

  // ---- section switch ----
  await page.locator('.sv-sec[data-id="jc"]').click();
  await page.waitForTimeout(200);
  check('section switch updates middle + panel', (await txt('.sv-title-row h2')) === 'Java Core' && (await txt('.sv-detail h1')) === 'HashMap internals');
  await page.locator('.sv-sec[data-id="sb"]').click();

  // ---- Focus round trip ----
  await page.locator('.sv-acts [data-act="focus"]').click();
  check('Focus button enters Focus Mode on same question', await page.locator('.fm').count() === 1 && (await txt('.fm-title-row h1')).startsWith('@Autowired'));
  await page.locator('.top-exit').click();
  check('Exit Focus returns to three-panel', await page.locator('.sv').count() === 1);

  // ---- responsive switch ----
  await page.setViewportSize({ width: 1199, height: 900 });
  await page.waitForTimeout(300);
  check('<1200px falls back to classic view', await page.locator('.sv').count() === 0 && await page.locator('.sechead').count() === 1);
  await page.locator('.topic[data-tid="t1"] .tt').click().catch(() => {});
  await page.waitForTimeout(200);
  check('classic view expands topic without errors (itemHtml fix)', await page.locator('.topic[data-tid="t1"] .item').count() >= 1 && await page.locator('#it-q1').getAttribute('data-tid') === 't1');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  check('phone: no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1536, height: 960 });
  await page.waitForTimeout(300);
  check('back to ≥1200 restores three-panel', await page.locator('.sv').count() === 1);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(200);
  check('1280px: three panels fit, no h-scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  // ---- other views keep working ----
  await page.locator('.views button[data-v="revise"]').click(); await page.waitForTimeout(200);
  check('Revise view renders, header still one row', await page.locator('.sv').count() === 0 && await page.locator('.views button[data-v="revise"]').getAttribute('aria-current') === 'page');
  await page.locator('.views button[data-v="study"]').click(); await page.waitForTimeout(200);
  check('Study button returns to three-panel', await page.locator('.sv').count() === 1);

  // ---- light theme ----
  await page.evaluate(() => { ui.theme = 'light'; saveUi(); applyTheme(); });
  const c = await page.evaluate(() => [getComputedStyle(document.querySelector('.sv-sec[aria-current="true"]')).backgroundColor, getComputedStyle(document.body).backgroundColor]);
  check('light theme: selected card differs from page bg', c[0] !== c[1], c.join(' / '));
  await page.evaluate(() => { ui.theme = 'neetcode'; saveUi(); applyTheme(); });

  check('no JS errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const fails = results.filter(r => r.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
