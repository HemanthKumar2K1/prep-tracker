async page => {
  const BASE = 'http://localhost:8765/';
  const results = [];
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !(m.location().url || '').endsWith('favicon.ico')) errors.push(m.text() + ' @ ' + m.location().url); });
  const check = (name, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : ''));
  const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-v1')));
  const ui = () => page.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-ui-v1') || '{}'));

  async function seed(uiPatch) {
    await page.goto(BASE);
    await page.evaluate((uiPatch) => {
      const note = "### What is IoC?\nInversion of Control moves object creation to the container.\n\n### Key Points\n- Container creates beans.\n- Constructor, Setter, Field (`@Autowired`).\n\n```java\n@Service\npublic class OrderService {}\n```";
      const mk = (id, q, tags, extra = {}) => Object.assign({ id, q, a: '', tags }, extra);
      const sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [
        { id: 't1', name: 'Core', items: [
          mk('q1', 'IoC and Dependency Injection', ['cv', 'must'], { n: note, a: 'IoC answer text', deep: 'Deep text', f: 'Follow-up text' }),
          mk('q2', '@Autowired vs Constructor Injection', ['cv']),
          mk('q3', 'Bean scopes and lifecycle', []),
          mk('q4', 'How Spring Boot auto-configuration works', ['cv']),
          mk('q5', 'Config priority: env vs application.properties', ['must'])] },
        { id: 't2', name: 'Web & Security', items: [mk('q6', 'Filter vs Interceptor', []), mk('q7', 'Security filter chain', [])] },
        { id: 't3', name: 'Empty topic', items: [] }] };
      const jc = { id: 'jc', name: 'Java Core', u: 1, topics: [{ id: 't9', name: 'Collections', items: [mk('q9', 'HashMap internals', [])] }] };
      const em = { id: 'em', name: 'Empty Section', u: 1, topics: [] };
      localStorage.clear();
      localStorage.setItem('prep-tracker-v1', JSON.stringify({ meta: { u: 1, order: ['sb', 'jc', 'em'], known: ['sb','jc','em'], done: { q1: 1 }, rev: {} }, secs: { sb, jc, em }, dirty: {} }));
      localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(Object.assign({ theme: 'neetcode', mobileEnhanced: true }, uiPatch)));
    }, uiPatch);
    await page.goto(BASE + '#sec-sb');
    await page.reload();
    await page.waitForTimeout(300);
    if (await page.locator('.fm').count()) { await page.locator('.top-exit:visible, .fm-exit:visible').click(); await page.waitForTimeout(200); }
    await page.evaluate(() => { ui.focusItem = null; ui.focusTab = 'notes'; saveUi(); });
  }

  // ---------- 1. entering focus from normal study view ----------
  await page.setViewportSize({ width: 1600, height: 940 });
  await seed({});
  check('normal study view renders without focus', await page.locator('.fm').count() === 0);
  await page.locator('.acts [data-act="focus"]:visible, .sv-acts [data-act="focus"]:visible').click();
  await page.waitForSelector('.fm');
  check('Focus button opens Focus Mode', await page.locator('.fm').isVisible());
  check('top bar shows Exit Focus, hides progress', await page.locator('.top-exit').isVisible() && !(await page.locator('.top .overall').isVisible()));
  check('section strip hidden', await page.locator('#strip').count() === 0);

  // ---------- 2. layout regression (the original bug) ----------
  const box = s => page.locator(s).boundingBox();
  const nav = await box('.fm-nav'), main = await box('.fm-main');
  check('nav column 240-340px', nav.width >= 239 && nav.width <= 341, Math.round(nav.width) + 'px');
  check('main card wide (bug was ~0px)', main.width > 900, Math.round(main.width) + 'px');
  check('nav left of main', nav.x + nav.width <= main.x);
  const hScroll = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check('no horizontal scroll (desktop)', !hScroll);

  // ---------- 3. header ----------
  check('breadcrumb = Spring Boot > Core (chevron)', (await page.locator('.fm-crumb').innerText()).replace(/\s+/g, ' ') === 'Spring Boot Core' && (await page.locator('.fm-crumb .fm-chev svg').count()) === 1);
  check('first undone question auto-selected', (await page.locator('.fm-title-row h1').innerText()).startsWith('@Autowired'));
  check('progress shows 2 of 7 · 14%', (await page.locator('.fm-progress-row').innerText()).replace(/\s+/g, ' ') === '2 of 7 14%');

  // ---------- 4. navigator ----------
  check('navigator title', (await page.locator('.fm-nav-title').innerText()).replace(/\s+/g, ' ') === 'In this Section (Core) 1 / 5');
  check('navigator lists only current topic (5)', await page.locator('.fm-q').count() === 5);
  check('single group → no group heading', await page.locator('.fm-nav-group h3').count() === 0);
  check('done item ticked in nav', await page.locator('.fm-q[data-id="q1"]').getAttribute('aria-checked') === 'true');
  await page.locator('.fm-q[data-id="q1"]').click();
  check('click nav item selects it', (await page.locator('.fm-title-row h1').innerText()) === 'IoC and Dependency Injection');
  check('current item highlighted', await page.locator('.fm-q[data-id="q1"]').getAttribute('aria-current') === 'true');

  // ---------- 5. title row + tags ----------
  check('done badge shows q1 completed', await page.locator('.fm-done-ic').getAttribute('data-done') === 'true');
  check('tags rendered (cv, must)', (await page.locator('.fm-tags .tag').allInnerTexts()).map(t => t.replace('×', '').trim()).join(',') === 'CV,Must Know');
  await page.locator('.fm-star').click();
  check('star toggles revise flag', !!(await store()).meta.rev.q1 && await page.locator('.fm-star').getAttribute('aria-pressed') === 'true');
  await page.keyboard.press('r');
  check('R shortcut toggles revise off', !(await store()).meta.rev.q1);

  // ---------- 6. notes editor: preview → edit → preview ----------
  check('notes show rendered preview first', await page.locator('#focus-preview-n').isVisible() && !(await page.locator('#focus-n').isVisible()));
  check('code block has language label + copy', (await page.locator('#focus-preview-n .codehead span').innerText()) === 'java' && await page.locator('#focus-preview-n .codecopy').count() === 1);
  check('headings use ink colour (not accent)', await page.evaluate(() => getComputedStyle(document.querySelector('#focus-preview-n h3')).color === getComputedStyle(document.querySelector('.fm-title-row h1')).color));
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#focus-preview-n .codecopy').click();
  check('copy button copies code, stays in preview', (await page.evaluate(() => navigator.clipboard.readText())).includes('OrderService') && await page.locator('#focus-preview-n').isVisible());
  check('toolbar uses SVG icons (8 + 3)', await page.locator('.fm-tool:not(.fm-mic):not(.fm-ai) svg').count() === 11);
  check('preview renders headings + code', await page.locator('#focus-preview-n h3').count() === 2 && await page.locator('#focus-preview-n pre').count() >= 1);
  await page.locator('#focus-preview-n').click();
  check('click preview opens textarea', await page.locator('#focus-n').isVisible());
  check('textarea focused', await page.evaluate(() => document.activeElement.id === 'focus-n'));
  await page.keyboard.type('\n- typed by playwright');
  let saved = (await store()).secs.sb.topics[0].items[0];
  check('typing auto-saves to localStorage', saved.n.endsWith('- typed by playwright'));
  check('edit timestamp recorded', typeof saved.ut === 'number');
  check('footer shows Last edited just now', (await page.locator('#fm-save').innerText()).includes('Last edited just now'));
  // toolbar keeps focus + bold wraps selection
  await page.evaluate(() => { const t = document.querySelector('#focus-n'); t.setSelectionRange(t.value.length - 10, t.value.length); });
  await page.locator('.fm-tool[data-format="bold"]').click();
  check('toolbar Bold wraps selection', (await store()).secs.sb.topics[0].items[0].n.endsWith('**playwright**'));
  check('textarea stays open after toolbar click', await page.locator('#focus-n').isVisible());
  await page.keyboard.press('Meta+i');
  check('⌘I inserts italic', (await page.locator('#focus-n').inputValue()).includes('*'));
  await page.locator('.fm-tool[data-act="fm-undo"]').click();
  check('Undo button reverts ⌘I', (await page.locator('#focus-n').inputValue()).endsWith('**playwright**'));
  await page.locator('.fm-tool[data-act="fm-redo"]').click();
  check('Redo button re-applies ⌘I', (await page.locator('#focus-n').inputValue()).endsWith('***playwright***'));
  await page.locator('.fm-tool[data-act="fm-undo"]').click();
  await page.evaluate(() => { const t = document.querySelector('#focus-n'); t.setSelectionRange(t.value.length, t.value.length); });
  await page.locator('.fm-tool[data-format="code"]').click();
  check('inner text selected after insert', await page.evaluate(() => { const t = document.querySelector('#focus-n'); return t.value.slice(t.selectionStart, t.selectionEnd) === 'text'; }));
  await page.keyboard.type('mycode');
  check('</> with no selection → code block', (await page.locator('#focus-n').inputValue()).endsWith('```java\nmycode\n```'));
  await page.evaluate(() => { const t = document.querySelector('#focus-n'); const i = t.value.lastIndexOf('mycode'); t.setSelectionRange(i, i + 6); });
  await page.locator('.fm-tool[data-format="code"]').click();
  check('</> on one-line selection → inline code', (await page.locator('#focus-n').inputValue()).includes('`mycode`'));
  await page.locator('.fm-tool[data-act="fm-undo"]').click();
  await page.locator('.fm-tool[data-act="fm-undo"]').click();
  await page.locator('.fm-tool[data-act="fm-undo"]').click();
  { const v = await page.locator('#focus-n').inputValue(), sv = (await store()).secs.sb.topics[0].items[0].n;
    check('undo restores autosaved value too', v === sv, JSON.stringify(v.slice(-30)) + ' vs ' + JSON.stringify(sv.slice(-30))); }
  for (const f of ['quote', 'table', 'bullet', 'number', 'code', 'link']) {
    await page.evaluate(() => { const t = document.querySelector('#focus-n'); t.setSelectionRange(t.value.length, t.value.length); });
    const before = await page.locator('#focus-n').inputValue();
    await page.locator(`.fm-tool[data-format="${f}"]`).click();
    if (f === 'table') await page.locator('.tb-pop .tb-cell[data-tr="2"][data-tc="2"]').click(); // rows × columns picker
    check(`toolbar ${f} changes text`, (await page.locator('#focus-n').inputValue()) !== before);
  }
  { const v = await page.locator('#focus-n').inputValue();
    check('block tools start on new line', !/[^\n](```java|> Quote|- Item|1\. Item)/.test(v) && /\n\| Column 1 \| Column 2 \|/.test(v) && !v.includes('- - Item'), JSON.stringify(v.slice(-120))); }
  await page.keyboard.press('Escape');
  check('Esc in editor returns to preview (not exit)', await page.locator('#focus-preview-n').isVisible() && await page.locator('.fm').count() === 1);
  check('preview updated with new content', (await page.locator('#focus-preview-n').innerText()).includes('playwright'));
  await page.locator('#focus-preview-n').click();
  await page.locator('.fm-title-row h1').click();
  check('blur returns to preview', await page.locator('#focus-preview-n').isVisible());

  // empty notes → textarea shown directly
  await page.locator('.fm-q[data-id="q3"]').click();
  check('empty notes show textarea directly', await page.locator('#focus-n').isVisible() && !(await page.locator('#focus-preview-n').isVisible()));
  await page.locator('#focus-n').click();
  await page.locator('.fm-title-row h1').click();
  check('empty textarea stays (no blank preview)', await page.locator('#focus-n').isVisible());

  // ---------- 7. tabs ----------
  await page.locator('.fm-q[data-id="q1"]').click();
  await page.locator('.fm-tab[data-tab="learn"]').click();
  check('Learn tab shows answer', (await page.locator('#focus-panel').innerText()).includes('IoC answer text'));
  await page.locator('.fm-tab[data-tab="resources"]').click();
  check('Resources tab shows editor', await page.locator('#focus-resources').isVisible());
  await page.locator('#focus-resources').fill('- [Docs](https://spring.io)');
  check('resources auto-save', (await store()).secs.sb.topics[0].items[0].resources === '- [Docs](https://spring.io)');
  await page.locator('.fm-tab[data-tab="learn"]').click();
  const rev = await page.locator('#focus-panel').innerText();
  check('Learn tab shows deep + follow-ups + saved resources', rev.includes('Deep text') && rev.includes('Follow-up text') && rev.includes('Docs'));
  await page.locator('.fm-q[data-id="q2"]').click();
  check('tab persists across questions', await page.locator('.fm-tab[data-tab="learn"]').getAttribute('aria-selected') === 'true');
  await page.locator('.fm-tab[data-tab="notes"]').click();

  // ---------- 8. Mark as Done / Undo / navigation ----------
  await page.locator('.fm-mark').click();
  let st = await store();
  check('Mark as Done marks q2', !!st.meta.done.q2);
  check('auto-advances to next undone (q3)', (await page.locator('.fm-title-row h1').innerText()).startsWith('Bean scopes'));
  await page.locator('.fm-q[data-id="q2"]').click();
  check('done button shows Undo', (await page.locator('.fm-mark').innerText()).includes('Undo'));
  await page.locator('.fm-mark').click();
  check('Undo unmarks q2 and stays', !(await store()).meta.done.q2 && (await page.locator('.fm-title-row h1').innerText()).startsWith('@Autowired'));
  check('title check is a status badge, not a second button', await page.locator('.fm-done-ic').evaluate(e => e.tagName === 'SPAN' && !e.dataset.act) && await page.locator('.fm-done-ic').getAttribute('data-done') === 'false');
  await page.locator('.fm-mark').click(); await page.locator('.fm-q[data-id="q2"]').click();
  check('badge reflects done after Mark as Done', !!(await store()).meta.done.q2 && await page.locator('.fm-done-ic').getAttribute('data-done') === 'true');
  await page.locator('.fm-q[data-id="q1"]').click();
  check('Previous disabled on first', await page.locator('[data-act="focus-prev"]').isDisabled());
  await page.locator('[data-act="focus-next"]').click();
  check('Next → q2', (await ui()).focusItem === 'q2');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('j');
  check('J shortcut → next', (await ui()).focusItem === 'q3');
  await page.keyboard.press('k');
  check('K shortcut → previous', (await ui()).focusItem === 'q2');
  // cross topic boundary
  await page.locator('.fm-q[data-id="q5"]').click();
  await page.locator('[data-act="focus-next"]').click();
  check('Next crosses into next topic', (await page.locator('.fm-crumb').innerText()).includes('Web & Security'));
  check('navigator switches to new topic', (await page.locator('.fm-nav-title').innerText()).includes('Web & Security') && await page.locator('.fm-q').count() === 2);
  await page.locator('.fm-q[data-id="q7"]').click();
  check('Next disabled on last', await page.locator('[data-act="focus-next"]').isDisabled());

  // ---------- 9. edit details via ⋯ ----------
  await page.locator('.fm-icon-btn[data-act="qmenu"]').click(); await page.waitForTimeout(250);
  check('⋯ opens a menu, not the editor', (await page.locator('.popmenu, #dlg[open] .sheet').count()) === 1 && (await page.locator('#focus-panel #e_a').count()) === 0);
  await page.locator('.popmenu [data-r="edit"], #dlg [data-r="edit"]').first().click(); await page.waitForTimeout(150);
  check('menu → Edit opens edit form', await page.locator('#focus-panel .ed, #focus-panel textarea#e_a').first().isVisible());
  await page.locator('[data-act="cancel"]').first().click();
  check('cancel returns to notes', await page.locator('.fm-tabs').isVisible());

  // ---------- 10. other sections ----------
  await page.goto(BASE + '#sec-jc');
  await page.waitForTimeout(200);
  check('switching section re-targets focus', (await page.locator('.fm-crumb').innerText()).includes('Java Core'));
  await page.goto(BASE + '#sec-em');
  await page.waitForTimeout(200);
  check('empty section shows empty state', (await page.locator('.fm').innerText()).includes('No questions in this section yet'));

  // ---------- 11. exit ----------
  await page.goto(BASE + '#sec-sb');
  await page.waitForTimeout(200);
  await page.locator('.top-exit:visible, .fm-exit:visible').click();
  check('Exit Focus returns to normal view', await page.locator('.fm').count() === 0 && await page.locator('#strip').isVisible());
  check('desktop normal view is three-panel', await page.locator('.sv .sv-side').isVisible() && await page.locator('.sv-detail .fm-main').isVisible());
  await page.locator('.acts [data-act="focus"]:visible, .sv-acts [data-act="focus"]:visible').click();
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Escape');
  check('Esc exits Focus Mode', await page.locator('.fm').count() === 0);

  // ---------- 12. persistence across reload ----------
  await page.locator('.acts [data-act="focus"]:visible, .sv-acts [data-act="focus"]:visible').click();
  await page.locator('.fm-q[data-id="q4"]').click();
  await page.reload(); await page.waitForTimeout(300);
  check('reload keeps focus + selected question', (await page.locator('.fm-title-row h1').innerText()).startsWith('How Spring Boot'));

  // ---------- 13. responsive ----------
  for (const [w, h, label] of [[1024, 768, 'tablet'], [375, 812, 'phone']]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(400);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`${label}: no horizontal page scroll`, over <= 0, over + 'px');
    const m = await box('.fm-main');
    check(`${label}: main card fits viewport`, m.x >= 0 && m.x + m.width <= w + 1, Math.round(m.width) + 'px');
    check(`${label}: footer buttons visible`, await page.locator('.fm-mark').isVisible() && await page.locator('[data-act="focus-next"]').isVisible());
  }
  check('phone: tabs in one row of 4', await page.evaluate(() => { const t = [...document.querySelectorAll('.fm-tab')].map(e => e.getBoundingClientRect().top); return new Set(t.map(Math.round)).size === 1; }));
  check('phone: footer pinned to bottom', await page.evaluate(() => { const r = document.querySelector('.fm-foot').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.bottom > innerHeight - 120; }));
  { const sizes = await page.evaluate(() => [...document.querySelectorAll('.fm-tool,.fm-tab,.fm-exit,.fm-mark,.fm-nav-btn,.fm-q')].filter(e => e.offsetParent).map(e => [Math.round(e.getBoundingClientRect().height), e.className + '/' + (e.dataset.act || '')]));
    const small = sizes.filter(x => x[0] < 40);
    check('phone: tap targets ≥ 40px', small.length === 0, JSON.stringify(small)); }
  check('phone: editor font ≥16px (no iOS zoom)', await page.evaluate(() => { const t = document.querySelector('#focus-n'); return parseFloat(getComputedStyle(t).fontSize) >= 16; }));
  await page.locator('.fm-q[data-id="q5"]').click();
  check('phone: current chip scrolled into view', await page.evaluate(() => { const l = document.querySelector('.fm-nav-list').getBoundingClientRect(), c = document.querySelector('.fm-q[aria-current="true"]').getBoundingClientRect(); return c.left >= l.left - 1 && c.right <= l.right + 1; }));
  check('phone: nav becomes horizontal chips', await page.evaluate(() => getComputedStyle(document.querySelector('.fm-nav-list')).display === 'flex'));

  // ---------- 14. light theme ----------
  await page.setViewportSize({ width: 1600, height: 940 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => { const u = JSON.parse(localStorage.getItem('prep-tracker-ui-v1')); u.theme = 'light'; localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(u)); });
  await page.reload(); await page.waitForTimeout(300);
  const colors = await page.evaluate(() => { const m = getComputedStyle(document.querySelector('.fm-main')); return [m.backgroundColor, m.color]; });
  check('light theme renders card', colors[0] !== colors[1], colors.join(' / '));
  await page.emulateMedia({ colorScheme: 'dark' });

  check('no JS errors in console', errors.length === 0, errors.slice(0, 3).join(' | '));
  const fails = results.filter(r => r.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
