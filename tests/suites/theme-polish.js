async page => {
  // UI/theme polish across NeetCode, Notebook and Notebook dark: calm chapter cards, readable secondary text,
  // one editor container, segmented tabs, topic filter, prev/next titles, Settings fixes, hover actions, focus rings.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const CR = () => { const p = c => { let m = c.match(/[\d.]+/g).map(Number); if (/^color\(srgb/.test(c)) m = m.map(v => v * 255); return m.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); };
    const L = c => { const [r, g, b] = p(c); return .2126 * r + .7152 * g + .0722 * b; };
    window.__cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    // effective background: first ancestor with an opaque-ish fill
    // effective background: blend translucent layers down to the first opaque one
    const rgba = c => { const d = document.createElement('i'); d.style.color = c; document.body.appendChild(d); const v = getComputedStyle(d).color; d.remove();
      let m = v.match(/[\d.]+/g).map(Number); if (/^color\(srgb/.test(v)) m = [m[0] * 255, m[1] * 255, m[2] * 255, m.length > 3 ? m[3] : 1]; return [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; };
    window.__bg = el => { const layers = []; for (let e = el; e; e = e.parentElement) { const v = rgba(getComputedStyle(e).backgroundColor); if (v[3] > 0) { layers.push(v); if (v[3] >= 1) break; } }
      let acc = layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop() : [255, 255, 255, 1];
      while (layers.length) { const l = layers.pop(); acc = [0, 1, 2].map(i => l[i] * l[3] + acc[i] * (1 - l[3])).concat(1); }
      return `rgb(${acc.map(Math.round).slice(0, 3).join(', ')})`; }; };
  const mk = async (theme, vp = { width: 1440, height: 900 }) => {
    const ctx = await browser.newContext({ viewport: vp }); await ctx.addInitScript(CR);
    const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(t => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: t, hideProg: true })); }, theme);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, x) => ({ id, q, a: 'Answer', tags: ['core'], n: x });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'What is Spring Boot?', 'Auto-config'), it('b', 'Starters', '')] }, { id: 't2', name: 'Foundations', items: [it('c', 'Dependency injection', 'DI'), it('d', 'Bean scopes', '')] }] };
      S.secs.jv = { id: 'jv', name: 'Java', u: 1, topics: [{ id: 't3', name: 'Collections', items: [it('e', 'HashMap internals', '')] }] };
      S.meta.order = ['sb', 'jv']; S.meta.known = ['sb', 'jv']; S.dirty = {}; persistLocal(); ui.focusItem = 'a'; saveUi(); go('sec-sb'); });
    await P.waitForTimeout(500); return { ctx, P };
  };

  for (const theme of ['neetcode', 'notebook', 'notebook-dark']) {
    const { ctx, P } = await mk(theme);
    const r = await P.evaluate(() => {
      const cs = e => getComputedStyle(e), page = cs(document.body).backgroundColor;
      const cards = [...document.querySelectorAll('.sv-secwrap.nb')].map(w => ({ bg: cs(w).backgroundColor, edge: cs(w).borderLeftWidth, ec: cs(w).borderLeftColor, name: cs(w.querySelector('.sv-sec-name')).color }));
      return { page, cards };
    });
    const flat = await P.evaluate(([cs, pg]) => cs.map(c => __cr(__bg(document.querySelector('.sv-secwrap.nb')) && c.bg, pg).toFixed(2)), [r.cards, r.page]);
    check(`${theme}: chapter cards are tinted, not solid blocks`, flat.every(v => +v <= 1.35), flat.join());
    check(`${theme}: each chapter keeps its colour as a 3px edge`, r.cards.every(c => c.edge === '3px') && new Set(r.cards.map(c => c.ec)).size === r.cards.length, r.cards.map(c => c.ec).join());
    check(`${theme}: chapter names readable (≥ 4.5)`, await P.evaluate(cs => cs.every(c => __cr(c.name, c.bg) >= 4.5), r.cards));
    // active topic pill
    await P.click('.sv-subt[data-tid="t2"]'); await P.mouse.move(700, 880); await P.waitForTimeout(400);
    const pill = await P.evaluate(() => { const e = document.querySelector('.sv-subt[aria-current="true"]'), c = getComputedStyle(e); return { bg: c.backgroundColor, fg: c.color, eff: __bg(e) }; });
    check(`${theme}: active topic pill is a soft accent tint with crisp text (≥ 4.5)`, await P.evaluate(p => __cr(p.fg, p.eff) >= 4.5, pill) && !/rgb\((1[0-9]{2}), \1, \1\)/.test(pill.bg), JSON.stringify(pill));
    if (theme === 'neetcode') check('neetcode: active pill is emerald 14% with mint text', pill.bg === 'rgba(34, 197, 94, 0.14)' && pill.fg === 'rgb(209, 250, 229)', JSON.stringify(pill));
    // topic filter
    check(`${theme}: sidebar topic filters the middle pane to that topic`, await P.evaluate(() => [...document.querySelectorAll('#content .topic')].map(t => t.dataset.tid).join() === 't2') && (await P.textContent('.sv-scope')).includes('Foundations'));
    await P.click('.sv-scope [data-act="stall"]'); await P.waitForTimeout(300);
    check(`${theme}: "Show all topics" brings every topic back`, await P.evaluate(() => document.querySelectorAll('#content .topic').length === 2 && !document.querySelector('.sv-scope')));
    // secondary text contrast (breadcrumb, + Add description, + Add tag, timestamp, search placeholder)
    const low = await P.evaluate(() => { const out = [];
      for (const q of ['.sv-crumb span', '.sv-desc-add', '.fm-addtag', '.fm-edited', '.fm-panel-crumb span']) { const e = document.querySelector(q); if (!e) { out.push(q + ' missing'); continue; } const c = getComputedStyle(e); const v = __cr(c.color, __bg(e)) * (+c.opacity < 1 ? 0 : 1); if (v < 4.5) out.push(q + ' ' + v.toFixed(2)); }
      const s = document.querySelector('#q'), ph = getComputedStyle(s, '::placeholder'); const v = __cr(ph.color, __bg(s)); if (v < 4.5) out.push('placeholder ' + v.toFixed(2));
      return out; });
    check(`${theme}: secondary text and placeholders ≥ 4.5`, low.length === 0, low.join(', '));
    // editor: one container, focus lights the container (no inner ring)
    await P.evaluate(() => { const t = fmEditMode('n'); t.focus(); }); await P.waitForTimeout(200);
    const ed = await P.evaluate(() => { const b = document.querySelector('#svDetail .fm-editor-box'), t = b.querySelector('textarea.fm-text'); return { inner: getComputedStyle(t).boxShadow, box: getComputedStyle(b).boxShadow, tbBorder: getComputedStyle(b.querySelector('.fm-toolbar')).borderBottomWidth, tbOwn: getComputedStyle(b.querySelector('.fm-toolbar')).borderTopWidth }; });
    check(`${theme}: editor is one container with a 1px divider; focus rings the container, not a box inside`, ed.inner === 'none' && ed.box !== 'none' && ed.tbBorder === '1px' && ed.tbOwn === '0px', JSON.stringify(ed));
    await P.evaluate(() => document.activeElement.blur());
    // segmented control
    const seg = await P.evaluate(() => { const t = document.querySelector('#svDetail .fm-tabs'), c = getComputedStyle(t), on = t.querySelector('[aria-selected="true"]'), off = t.querySelector('[aria-selected="false"]'); return { border: c.borderTopWidth, bg: c.backgroundColor, onBg: getComputedStyle(on).backgroundColor, offBg: getComputedStyle(off).backgroundColor, w: t.getBoundingClientRect().width, kids: [...t.children].filter(x => x.offsetWidth).reduce((n, x) => n + x.offsetWidth, 0) }; });
    check(`${theme}: My Notes / Answer sit in one bordered track`, seg.border === '1px' && seg.onBg !== seg.offBg && seg.w - seg.kids < 20, JSON.stringify(seg));
    // prev / next name their target
    const nav = await P.evaluate(() => [...document.querySelectorAll('#svDetail .fm-sq')].map(b => b.title));
    check(`${theme}: next arrow names the next note`, /Next: Starters/.test(nav[1] || ''), nav.join(' | '));
    // hover-only secondary actions
    await P.mouse.move(700, 880); await P.evaluate(() => document.activeElement && document.activeElement.blur()); await P.waitForTimeout(200);
    const hid = await P.evaluate(() => getComputedStyle(document.querySelector('#content .sv-th .sv-tread')).opacity);
    await P.hover('#content .sv-topic .sv-th'); await P.waitForTimeout(200);
    const shown = await P.evaluate(() => getComputedStyle(document.querySelector('#content .sv-topic .sv-th .sv-tread')).opacity);
    check(`${theme}: topic actions (read, ⋯) appear on hover`, hid === '0' && shown === '1', hid + '→' + shown);
    // gear icon, no stuck focus ring after closing Settings with the mouse
    check(`${theme}: Settings button is a gear icon`, await P.evaluate(() => { const b = [...document.querySelectorAll('[data-act="display"]')].find(x => x.offsetParent); return !!b && !!b.querySelector('svg') && !/Aa/.test(b.textContent); }));
    await P.locator('[data-act="display"]:visible').first().click(); await P.waitForTimeout(300);
    await P.click('#dlg .set-foot [data-r="done"]'); await P.waitForTimeout(300);
    const ring = await P.evaluate(() => { const b = document.activeElement; const c = getComputedStyle(b); return { tag: b.dataset.act || b.tagName, vis: b.matches(':focus-visible'), ow: c.outlineStyle === 'none' ? '0' : c.outlineWidth }; });
    check(`${theme}: closing Settings with the mouse leaves no focus ring`, !ring.vis || ring.ow === '0', JSON.stringify(ring));
    await ctx.close();
  }

  // Next / Prev into another topic moves the filter along
  { const { ctx, P } = await mk('neetcode');
    await P.click('.sv-subt[data-tid="t1"]'); await P.waitForTimeout(300);
    await P.click('#content #it-b .sv-q'); await P.waitForTimeout(300);
    await P.click('#svDetail .fm-sq[data-act="focus-next"]'); await P.waitForTimeout(400);
    check('Next into another topic: filter follows to that topic', await P.evaluate(() => ui.focusItem === 'c' && [...document.querySelectorAll('#content .topic')].map(t => t.dataset.tid).join() === 't2' && document.querySelector('.sv-subt[data-tid="t2"]').getAttribute('aria-current') === 'true'));
    await P.click('.sec[data-id="jv"]'); await P.waitForTimeout(300); await P.click('.sec[data-id="sb"]'); await P.waitForTimeout(300);
    check('clicking a chapter clears the topic filter', await P.evaluate(() => document.querySelectorAll('#content .topic').length === 2 && !document.querySelector('.sv-scope')));
    await ctx.close(); }

  // Collapsed rail: active chapter obvious, clean accent pill, + asks Note or Chapter; collapsed topic holding the open note is marked
  for (const theme of ['notebook', 'notebook-dark', 'neetcode']) {
    const { ctx, P } = await mk(theme);
    await P.evaluate(() => { ui.svRail = true; ui.focusItem = 'd'; saveUi(); render(); }); await P.waitForTimeout(400); await P.mouse.move(700, 880);
    const rb = await P.evaluate(() => { const g = id => { const b = document.querySelector(`.sv-rail .sv-sec[data-id="${id}"]`), c = getComputedStyle(b), i = getComputedStyle(b.querySelector('.sv-sec-ini')), pill = getComputedStyle(b, '::before'); return { bg: c.backgroundColor, sh: c.boxShadow, bl: c.borderLeftWidth, ov: c.overflow, fs: parseFloat(i.fontSize), fw: +i.fontWeight, pill: [pill.width, pill.position] }; }; return { on: g('sb'), off: g('jv') }; });
    check(`${theme}: rail active chapter has a fill + 1.5px ring; others don't`, rb.on.bg !== rb.off.bg && /1\.5px/.test(rb.on.sh) && !/1\.5px/.test(rb.off.sh), JSON.stringify(rb));
    check(`${theme}: rail initials 11–12px, weight ≥ 600`, [rb.on, rb.off].every(x => x.fs >= 11 && x.fs <= 12.5 && x.fw >= 600));
    check(`${theme}: rail accent is a clean inset 3px pill (no curved bracket border)`, [rb.on, rb.off].every(x => x.bl === '1px' && x.ov === 'hidden' && x.pill[0] === '3px' && x.pill[1] === 'absolute'));
    await P.click('[data-act="sv-create"]'); await P.waitForTimeout(250);
    const mi = await P.evaluate(() => [...document.querySelectorAll('.popmenu-item')].map(x => x.textContent).join('|'));
    check(`${theme}: rail + opens New note / New chapter / Quick capture`, mi === 'New note|New chapter|Quick capture to Inbox' && /note or chapter/.test(await P.getAttribute('[data-act="sv-create"]', 'title')), mi);
    const before = await P.evaluate(() => S.secs.sb.topics[1].items.length);
    await P.click('.popmenu-item[data-r="note"]'); await P.waitForTimeout(400);
    if (await P.locator('#dlg[open]').count()) { await P.keyboard.press('Escape'); await P.waitForTimeout(200); }
    check(`${theme}: choosing New note does not touch existing notes`, await P.evaluate(n => S.secs.sb.topics[1].items.length >= n && S.secs.sb.topics[1].items.some(i => i.id === 'd'), before));
    // collapse the topic that holds the open note
    await P.evaluate(() => { ui.svRail = false; saveUi(); render(); }); await P.waitForTimeout(300);
    if (await P.evaluate(() => document.querySelector('#content .topic[data-tid="t2"]').classList.contains('open'))) { await P.click('#content .topic[data-tid="t2"] .sv-tt'); await P.waitForTimeout(300); }
    const hc = await P.evaluate(() => { const t = document.querySelector('#content .topic[data-tid="t2"]'), o = document.querySelector('#content .topic[data-tid="t1"]'); return { cur: t.classList.contains('has-cur') && !t.classList.contains('open'), bg: getComputedStyle(t.querySelector('.sv-th')).backgroundColor, dot: getComputedStyle(t.querySelector('.sv-tt h3'), '::after').width, other: getComputedStyle(o.querySelector('.sv-tt h3'), '::after').content }; });
    check(`${theme}: collapsed topic holding the open note gets a soft highlight + dot`, hc.cur && hc.dot === '7px' && !/rgba\(0, 0, 0, 0\)/.test(hc.bg) && hc.other === 'none', JSON.stringify(hc));
    if (theme === 'notebook') await P.screenshot({ path: '/tmp/prep-tracker-shots/polish-hascur.png', clip: { x: 280, y: 60, width: 480, height: 420 } });
    await ctx.close();
  }

  // Settings on a short window: last row clear of the sticky footer; destructive + reset buttons
  for (const theme of ['neetcode', 'notebook']) {
    const { ctx, P } = await mk(theme, { width: 1280, height: 640 });
    await P.evaluate(() => { localStorage.setItem('prep-tracker-ai-v1', JSON.stringify({ key: 'sk-ant-x' })); localStorage.setItem('prep-tracker-dictate-v1', JSON.stringify({ asked: true, engine: 'offline' })); displayDlg(); }); await P.waitForTimeout(300);
    await P.evaluate(() => { const d = document.querySelector('#dlg'); d.scrollTop = 1e6; const dl = d.querySelector('.dl'); if (dl) dl.scrollTop = 1e6; }); await P.waitForTimeout(200);
    const st = await P.evaluate(() => { const rows = [...document.querySelectorAll('#dlg .mobile-setting')], last = rows[rows.length - 1].getBoundingClientRect(), keys = document.querySelector('#dlg .ds-row').getBoundingClientRect(), foot = document.querySelector('#dlg .set-foot'), f = foot.getBoundingClientRect();
      const app = rows.find(r => /App-style mobile view/.test(r.textContent)).getBoundingClientRect();
      return { gap: f.top - keys.bottom, appBottom: app.bottom, footTop: f.top, footBorder: getComputedStyle(foot).borderTopWidth }; });
    check(`${theme}: Settings scrolled to the end shows everything above the footer, with room`, st.gap >= 8 && st.appBottom < st.footTop && st.footBorder === '1px', JSON.stringify(st));
    const btn = await P.evaluate(() => { const c = s => getComputedStyle(document.querySelector(s)); return { rm: c('[data-r="dwdel"]').color, key: c('[data-r="aidel"]').color, danger: getComputedStyle(document.documentElement).getPropertyValue('--danger').trim(), reset: document.querySelector('[data-r="reset"]').textContent, done: c('#dlg .set-foot [data-r="done"]').backgroundColor }; });
    const dRgb = await P.evaluate(h => { const d = document.createElement('i'); d.style.color = h; document.body.appendChild(d); const v = getComputedStyle(d).color; d.remove(); return v; }, btn.danger);
    check(`${theme}: Remove / Remove key look destructive (danger colour)`, btn.rm === dRgb && btn.key === dRgb, JSON.stringify(btn));
    check(`${theme}: reset says what it resets`, btn.reset === 'Reset display settings');
    if (theme === 'neetcode') check('neetcode: Done button toned down', btn.done === 'rgb(31, 122, 69)', btn.done);
    await P.screenshot({ path: `/tmp/prep-tracker-shots/polish-settings-${theme}.png` });
    await ctx.close();
  }

  // Final pass: dark themes readable (inline code, tag ×), Settings title + close stay visible while scrolling
  for (const theme of ['notebook-dark', 'neetcode']) {
    const { ctx, P } = await mk(theme);
    await P.evaluate(() => { S.secs.sb.topics[1].items[0].n = 'Use `@Autowired` here'; persistLocal(); ui.focusItem = 'c'; saveUi(); render(); }); await P.waitForTimeout(400);
    const cc = await P.evaluate(() => { const e = document.querySelector('#svDetail .md :not(pre)>code'), x = document.querySelector('#svDetail .fm-tag-x'); const eff = el => { const c = getComputedStyle(el), m0 = c.color.match(/[\d.]+/g).map(Number), m = /^color\(srgb/.test(c.color) ? [m0[0] * 255, m0[1] * 255, m0[2] * 255].concat(m0.slice(3)) : m0, a = (m.length > 3 ? m[3] : 1) * +c.opacity, b = __bg(el).match(/[\d.]+/g).map(Number); return [`rgb(${[0, 1, 2].map(i => Math.round(m[i] * a + b[i] * (1 - a))).join(', ')})`, __bg(el)]; };
      return { code: e ? __cr(...eff(e)) : 0, x: x ? __cr(...eff(x)) : 0 }; });
    check(`${theme}: inline code and tag × readable (≥ 4.5)`, cc.code >= 4.5 && cc.x >= 4.5, JSON.stringify(cc));
    await P.setViewportSize({ width: 1280, height: 640 });
    await P.evaluate(() => displayDlg()); await P.waitForTimeout(300);
    await P.evaluate(() => { const d = document.querySelector('#dlg'); d.scrollTop = Math.round((d.scrollHeight - d.clientHeight) / 2); }); await P.waitForTimeout(200);
    const hd = await P.evaluate(() => { const d = document.querySelector('#dlg').getBoundingClientRect(), h = document.querySelector('#dlg .set-head').getBoundingClientRect(), x = document.querySelector('#dlg .set-head .dlg-x'); const at = document.elementFromPoint(x.getBoundingClientRect().left + 10, x.getBoundingClientRect().top + 10); return { scrolled: document.querySelector('#dlg').scrollTop > 0, headTop: Math.round(h.top - d.top), xOnTop: x.contains(at) }; });
    check(`${theme}: Settings title and × stay pinned while scrolling`, hd.scrolled && hd.headTop <= 2 && hd.xOnTop, JSON.stringify(hd));
    await ctx.close();
  }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
