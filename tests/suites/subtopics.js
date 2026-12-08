async page => {
  const BASE = 'http://localhost:8765/';
  const SHOT = '/tmp/prep-tracker-shots/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const mk = async (vp, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(() => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: 'notebook', hideProg: true })); });
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, n) => Object.assign({ id, q, a: '', tags: [] }, n ? { n } : {});
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 'tc', name: 'Core Annotations', items: [it('a', 'Overview of annotations', 'x'), it('b', '@Component'), it('c', '@Service'), it('d', '@Bean')] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); go('sec-sb'); });
    await P.waitForTimeout(400); return { ctx, P };
  };
  const order = P => P.evaluate(() => [...document.querySelectorAll('#content .topic[data-tid="tc"] .item')].map(r => r.dataset.id + ':' + (r.dataset.sub || '-')).join(','));
  { const { ctx, P } = await mk({ width: 1440, height: 900 });
    check('topic has a + Subtopic button', (await P.locator('#content [data-act="addsub"][data-tid="tc"]').count()) === 1);
    await P.click('#content [data-act="addsub"][data-tid="tc"]'); await P.waitForTimeout(250);
    check('New subtopic dialog', /New subtopic/.test(await P.textContent('#dlg')));
    await P.fill('#dlg input', 'Stereotypes'); await P.click('#dlg .btn.pri'); await P.waitForTimeout(400);
    await P.click('#content .topic[data-tid="tc"] [data-act="tmenu"]'); await P.waitForTimeout(250);
    check('topic ⋯ menu has Add subtopic', /Add subtopic/.test(await P.textContent('.popmenu')));
    await P.locator('.popmenu').getByText('Add subtopic').click(); await P.waitForTimeout(250);
    await P.fill('#dlg input', 'Beans'); await P.click('#dlg .btn.pri'); await P.waitForTimeout(400);
    const subs = await P.evaluate(() => S.secs.sb.topics[0].subs.map(x => x.name).join(','));
    check('two subtopics saved on the topic', subs === 'Stereotypes,Beans', subs);
    check('subtopic headings shown inside the topic, not in the sidebar', (await P.locator('#content .sub-h').count()) === 2 && (await P.locator('.sv-side .sub-h, .sv-sub .sub-h').count()) === 0);
    check('empty subtopic invites notes', (await P.locator('#content .sub-empty').count()) === 2);
    const st = await P.evaluate(() => S.secs.sb.topics[0].subs[0].id), bn = await P.evaluate(() => S.secs.sb.topics[0].subs[1].id);
    // drag notes into subtopics
    await P.locator('#it-b .sv-q').dragTo(P.locator(`.sub-h[data-sub="${st}"]`)); await P.waitForTimeout(400);
    check('drag a note onto a subtopic heading moves it in', await P.evaluate(s => findItem('b').i.sub === s, st));
    await P.locator('#it-c .sv-q').dragTo(P.locator('#it-b')); await P.waitForTimeout(400);
    check('drag onto a note in a subtopic joins that subtopic', await P.evaluate(s => findItem('c').i.sub === s, st));
    // menu: move to subtopic
    await P.click('#it-d .sv-q'); await P.waitForTimeout(300); await P.click('#svDetail [data-act="qmenu"]'); await P.waitForTimeout(250);
    check('note ⋯ has Move to subtopic…', /Move to subtopic/.test(await P.textContent('.popmenu')));
    await P.locator('.popmenu').getByText('Move to subtopic…').click(); await P.waitForTimeout(250);
    await P.locator('.popmenu').getByText('Beans').click(); await P.waitForTimeout(400);
    check('Move to subtopic puts it there', await P.evaluate(s => findItem('d').i.sub === s, bn));
    check('list order: loose notes, then each subtopic', (await order(P)) === `a:-,c:${st},b:${st},d:${bn}` || (await order(P)) === `a:-,b:${st},c:${st},d:${bn}`, await order(P));
    // add a note straight into a subtopic
    await P.click(`.sub-h[data-sub="${bn}"] [data-act="subaddq"]`); await P.waitForTimeout(250);
    await P.fill('#dlg textarea', '@Configuration'); await P.click('#dlg .btn.pri'); await P.waitForTimeout(400);
    check('+ on a subtopic adds the note inside it', await P.evaluate(s => S.secs.sb.topics[0].items.some(i => i.q === '@Configuration' && i.sub === s), bn));
    // fold a subtopic
    await P.click(`.sub-tog[data-sub="${st}"]`); await P.waitForTimeout(300);
    check('subtopic folds', (await P.locator(`.sub-g[data-sub="${st}"] .item`).count()) === 0 && (await P.getAttribute(`.sub-tog[data-sub="${st}"]`, 'aria-expanded')) === 'false');
    await P.click(`.sub-tog[data-sub="${st}"]`); await P.waitForTimeout(300);
    check('…and unfolds', (await P.locator(`.sub-g[data-sub="${st}"] .item`).count()) === 2);
    // rename inline
    await P.click(`.sub-name[data-sub="${st}"]`); await P.waitForTimeout(200); await P.locator('.inl').fill('Stereotype annotations'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
    check('rename a subtopic inline', await P.evaluate(() => S.secs.sb.topics[0].subs[0].name === 'Stereotype annotations'));
    await P.screenshot({ path: SHOT + 'sub-list.png' });
    // read mode shows subtopic headings
    await P.click('#content .topic[data-tid="tc"] [data-act="readtopic"]'); await P.waitForTimeout(400);
    const rd = await P.evaluate(() => [...document.querySelectorAll('.rd .rd-sub, .rd .rd-note h3')].map(e => e.classList.contains('rd-sub') ? '#' + e.textContent : e.textContent.trim().split('.')[0]).join('|'));
    check('Read mode groups notes under subtopic headings', /^1\|#Stereotype annotations\|2\|3\|#Beans\|4\|5$/.test(rd), rd);
    await P.screenshot({ path: SHOT + 'sub-read.png' });
    await P.click('.rd [data-act="rdclose"]'); await P.waitForTimeout(300);
    // delete subtopic keeps notes
    await P.click(`.sub-h[data-sub="${bn}"] [data-act="submenu"]`); await P.waitForTimeout(250);
    await P.locator('.popmenu').getByText('Delete subtopic').click(); await P.waitForTimeout(250);
    check('delete subtopic says the notes stay', /stay in/.test(await P.textContent('#dlg'))); await P.click('#dlg .btn.danger, #dlg [data-r="ok"]'); await P.waitForTimeout(400);
    check('deleting a subtopic keeps its notes in the topic', await P.evaluate(() => { const t = S.secs.sb.topics[0]; return t.subs.length === 1 && t.items.length === 5 && !findItem('d').i.sub; }));
    check('saved for sync', await P.evaluate(() => !!S.dirty['sec.sb'] && !!JSON.parse(localStorage.getItem('prep-tracker-v1')).secs.sb.topics[0].subs));
    check('no overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await ctx.close(); }
  // phone
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { isMobile: true, hasTouch: true });
    await P.evaluate(() => { touchSec('sb', x => { x.topics[0].subs = [{ id: 'u1', name: 'Stereotypes' }]; x.topics[0].items[1].sub = 'u1'; }); ui.mHome = false; saveUi(); render(); }); await P.waitForTimeout(400);
    check('phone: subtopic heading shown in the topic', (await P.locator('#content .sub-h[data-sub="u1"]').count()) === 1 && (await P.locator('.sub-g[data-sub="u1"] #it-b').count()) === 1);
    const tgt = await P.evaluate(() => { const r = document.querySelector('.sub-tool').getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); });
    check('phone: subtopic buttons are touch-sized', /^(4\d|[5-9]\d)x(4\d|[5-9]\d)$/.test(tgt), tgt);
    check('phone: no overflow', (await P.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await P.screenshot({ path: SHOT + 'sub-phone.png' });
    await ctx.close(); }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
