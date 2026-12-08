async page => {
  // Live Markdown editor (styled copy over the real textarea) + note heading scale and indentation.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const NOTE = '# Title\n## Section two\nIntro paragraph under h2 with a very long line that should wrap across the editor width so wrapping is checked in both layers and nothing drifts.\n\n### Key idea\n- Point one with **bold** and *italic* and `code`\n  - nested [link](https://example.com) and [[Other note]]\n- [ ] task\n\n#### Small heading\n1. First\n\n> quote <b>not html</b>\n\n```java\n@Bean # not a heading\n```\n| a | b |';
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(n => { const it = (id, q, x) => ({ id, q, a: '', tags: [], n: x });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A note', n), it('b', 'Empty note', '')] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); ui.focusItem = 'a'; saveUi(); go('sec-sb'); }, NOTE);
    await P.waitForTimeout(500); return { ctx, P };
  };
  const geo = P => P.evaluate(() => { const ta = document.querySelector('textarea.fm-text:not([hidden])'); if (!ta) return null; const pre = ta.nextElementSibling, a = ta.getBoundingClientRect(), b = pre.getBoundingClientRect();
    return { live: ta.classList.contains('fm-live'), shown: !pre.hidden, dx: Math.abs(b.left - a.left), dy: Math.abs(b.top - a.top), dw: Math.abs(ta.clientWidth - b.width), dh: Math.abs(ta.clientHeight - b.height), sh: [ta.scrollHeight, pre.scrollHeight], st: [ta.scrollTop, pre.scrollTop], text: pre.textContent.replace(/​$/, ''), val: ta.value, color: getComputedStyle(ta).color, mono: /mono/i.test(getComputedStyle(ta).fontFamily) }; });

  { const { ctx, P } = await mk({ width: 1400, height: 1000 }, { theme: 'notebook', hideProg: true });
    // headings in the preview
    const hs = await P.evaluate(() => ['h1', 'h2', 'h3', 'h4'].map(t => { const e = document.querySelector('#svDetail .fm-view ' + t); const c = getComputedStyle(e); return { fs: parseFloat(c.fontSize), bl: c.borderLeftWidth, pl: c.paddingLeft }; }));
    check('preview: # > ## > ### > #### in size', hs[0].fs > hs[1].fs && hs[1].fs > hs[2].fs && hs[2].fs > hs[3].fs, hs.map(h => h.fs).join(' > '));
    check('preview: headings have no left bar or indent', hs.every(h => h.bl === '0px' && h.pl === '0px'), JSON.stringify(hs));
    const ind = await P.evaluate(() => { const v = document.querySelector('#svDetail .fm-view'), base = v.querySelector('h2').getBoundingClientRect().left; return ['p', 'h3', 'h4', 'blockquote'].map(t => Math.round(v.querySelector(t).getBoundingClientRect().left - base)); });
    check('preview: text under a heading starts at the heading edge (no extra indent)', ind.every(x => x === 0), ind.join(','));
    const li = await P.evaluate(() => { const v = document.querySelector('#svDetail .fm-view'), base = v.querySelector('h2').getBoundingClientRect().left, ul = v.querySelector('ul'), sub = ul.querySelector(':scope ul li'); return [Math.round(ul.querySelector('li').getBoundingClientRect().left - base), Math.round(sub.getBoundingClientRect().left - ul.querySelector('li').getBoundingClientRect().left)]; });
    check('preview: list indent one step, nested list one more step', li[0] > 10 && li[0] < 32 && li[1] > 10 && li[1] < 32, li.join(','));
    // editor
    await P.click('#svDetail .fm-view'); await P.waitForTimeout(400);
    let g = await geo(P);
    check('editor: live styling is on by default', g && g.live && g.shown);
    check('editor: styled copy sits exactly on the text box', g.dx < 0.5 && g.dy < 0.5 && g.dw < 0.5 && g.dh < 0.5, JSON.stringify(g));
    check('editor: wrapping identical (same scroll height)', Math.abs(g.sh[0] - g.sh[1]) <= 1, g.sh.join(' vs '));
    check('editor: styled copy has exactly the note text', g.text === g.val);
    check('editor: real text hidden behind (transparent), caret visible', g.color === 'rgba(0, 0, 0, 0)' && await P.evaluate(() => getComputedStyle(document.querySelector('textarea.fm-text:not([hidden])')).caretColor !== 'rgba(0, 0, 0, 0)'));
    check('editor: uses the reading font, not monospace', !g.mono);
    const cls = await P.evaluate(() => { const pre = document.querySelector('.fm-hl:not([hidden])'); const q = s => pre.querySelectorAll(s).length; return { h1: q('.hl-h1'), h2: q('.hl-h2'), h3: q('.hl-h3'), h4: q('.hl-h4'), b: q('.hl-b'), i: q('.hl-i'), code: q('.hl-code'), link: q('.hl-link'), li: q('.hl-li'), task: q('.hl-task'), q: q('.hl-q'), cb: q('.hl-cb'), htmlTag: q('b') }; });
    check('editor: headings h1–h4 styled', cls.h1 === 1 && cls.h2 === 1 && cls.h3 === 1 && cls.h4 === 1, JSON.stringify(cls));
    check('editor: bold, italic, code, links, [[links]] styled', cls.b === 1 && cls.i === 1 && cls.code === 1 && cls.link === 2, JSON.stringify(cls));
    check('editor: list markers, task box, quote styled', cls.li === 4 && cls.task === 1 && cls.q === 1, JSON.stringify(cls));
    check('editor: inside a code block "#" is not a heading', cls.cb === 1 && cls.h1 === 1);
    check('editor: HTML in notes is shown as text, never run', cls.htmlTag === 0);
    const mk2 = await P.evaluate(() => [...document.querySelectorAll('.fm-hl:not([hidden]) .hl-m')].slice(0, 2).map(e => [e.textContent, getComputedStyle(e).opacity]));
    check('editor: # marks are dimmed', mk2[0][0] === '# ' && parseFloat(mk2[0][1]) < 1, JSON.stringify(mk2));
    // typing updates and saves the same text
    const ta = P.locator('textarea.fm-text:not([hidden])');
    await ta.press('Control+End'); await ta.press('Meta+ArrowDown'); await P.keyboard.type('\n## Typed heading');
    await P.waitForTimeout(150); g = await geo(P);
    check('typing: styled copy follows instantly', g.text === g.val && g.text.endsWith('## Typed heading') && await P.evaluate(() => document.querySelectorAll('.fm-hl:not([hidden]) .hl-h2').length === 2));
    // toolbar change without input event
    await ta.press('Meta+ArrowUp'); await P.click('[data-act=focus-format][data-format=bold]'); await P.waitForTimeout(400); g = await geo(P);
    check('toolbar Bold: styled copy stays in step', g.text === g.val, JSON.stringify([g.text.slice(0, 20), g.val.slice(0, 20)]));
    // scroll sync in a short box
    await P.evaluate(() => { const t = document.querySelector('textarea.fm-text:not([hidden])'); t.style.height = '140px'; t.style.minHeight = '0'; t.scrollTop = 120; t.dispatchEvent(new Event('scroll')); });
    await P.waitForTimeout(200); g = await geo(P);
    check('scroll: styled copy scrolls with the text box', g.st[0] > 0 && Math.abs(g.st[0] - g.st[1]) <= 1 && g.dh < 0.5, JSON.stringify(g.st));
    // blur → preview, saved text exact
    await P.evaluate(() => document.activeElement.blur()); await P.waitForTimeout(500);
    const saved = await P.evaluate(() => findItem('a').i.n);
    check('saved note = exactly what was typed (nothing rewritten)', saved === g.val, saved.length + ' vs ' + g.val.length);
    check('preview mode hides the styled copy', await P.evaluate(() => [...document.querySelectorAll('.fm-hl')].every(p => p.hidden)));
    // empty note shows the placeholder
    await P.evaluate(() => { ui.focusItem = 'b'; saveUi(); render(); }); await P.waitForTimeout(400);
    const ph = await P.evaluate(() => { const t = document.querySelector('textarea.fm-text:not([hidden])'); return t && getComputedStyle(t, '::placeholder').color; });
    check('empty note: placeholder visible', ph && ph !== 'rgba(0, 0, 0, 0)', ph);
    // fullscreen editor keeps alignment
    await P.evaluate(() => { ui.focusItem = 'a'; saveUi(); render(); }); await P.waitForTimeout(300); await P.click('#svDetail .fm-view'); await P.waitForTimeout(300);
    const full = P.locator('#svDetail [data-act=fm-full]:visible').first();
    if (await full.count()) { await full.click(); await P.waitForTimeout(500); g = await geo(P); check('full-screen editor: still aligned', g && g.dx < 0.5 && g.dy < 0.5 && g.dw < 0.5 && Math.abs(g.sh[0] - g.sh[1]) <= 1, JSON.stringify(g && [g.dx, g.dy, g.dw, g.sh])); await P.keyboard.press('Escape'); await P.waitForTimeout(300); }
    else check('full-screen button found', false);
    // Settings switch
    await P.evaluate(() => document.activeElement && document.activeElement.blur()); await P.waitForTimeout(300);
    await P.click('#dispBtn'); await P.waitForTimeout(300);
    check('Settings has "Live Markdown while typing" (on)', await P.isChecked('#dlg input[data-r=livemd]'));
    await P.click('#dlg label.switch:has(input[data-r=livemd])'); await P.waitForTimeout(150); await P.click('#dlg .btn[data-r=done]'); await P.waitForTimeout(200);
    await P.click('#svDetail .fm-view'); await P.waitForTimeout(300); g = await geo(P);
    check('switch off: plain text box (no styled copy, text visible)', g && !g.live && !g.shown && g.color !== 'rgba(0, 0, 0, 0)');
    await P.evaluate(() => { ui.liveMd = true; saveUi(); hlAll(); }); await P.waitForTimeout(100);
    // themes
    for (const th of ['neetcode', 'notebook-dark']) { await P.evaluate(t => { ui.theme = t; saveUi(); applyDisplay(); hlAll(); }, th); await P.waitForTimeout(200); g = await geo(P);
      check(th + ': aligned and readable', g && g.live && g.dx < 0.5 && Math.abs(g.sh[0] - g.sh[1]) <= 1 && await P.evaluate(() => { const c = getComputedStyle(document.querySelector('.fm-hl:not([hidden])')).color; return c !== 'rgba(0, 0, 0, 0)'; })); }
    await P.screenshot({ path: '/tmp/prep-tracker-shots/live-markdown-dark.png' });
    await ctx.close(); }

  // phone (app-style): 16px text, aligned
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { ui.mScr = 'note'; ui.mt = 'notes'; saveUi(); render(); }); await P.waitForTimeout(400);
    await P.tap('.mob-note .fm-view'); await P.waitForTimeout(400);
    const g = await geo(P), fs = await P.evaluate(() => getComputedStyle(document.querySelector('textarea.fm-text:not([hidden])')).fontSize);
    check('phone: live editor aligned', g && g.live && g.dx < 0.5 && g.dy < 0.5 && g.dw < 0.5 && Math.abs(g.sh[0] - g.sh[1]) <= 1, JSON.stringify(g && [g.dx, g.dy, g.dw, g.sh]));
    check('phone: 16px text (no iOS zoom)', fs === '16px', fs);
    const hs = await P.evaluate(() => { const ta = document.activeElement; ta.blur(); return true; }); await P.waitForTimeout(400);
    const sizes = await P.evaluate(() => ['h1', 'h2', 'h3', 'h4'].map(t => parseFloat(getComputedStyle(document.querySelector('.mob-note .fm-view ' + t)).fontSize)));
    check('phone preview: heading sizes step down', sizes[0] > sizes[1] && sizes[1] > sizes[2] && sizes[2] > sizes[3], sizes.join(' > '));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/live-markdown-phone.png' });
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
