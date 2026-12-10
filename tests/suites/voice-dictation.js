async page => {
  // Voice dictation in the note editor. A fake SpeechRecognition stands in for the browser's (no mic, nothing sent).
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const FAKE = () => {
    window.__recs = [];
    window.SpeechRecognition = window.webkitSpeechRecognition = class { constructor() { this.started = 0; this.stopped = 0; window.__recs.push(this); } start() { this.started++; this.on = true; } stop() { this.stopped++; this.on = false; } abort() { this.stop(); } };
    window.__say = (parts, idx) => { const r = window.__recs[window.__recs.length - 1]; const res = parts.map(([t, fin]) => Object.assign([{ transcript: t, confidence: .9 }], { isFinal: !!fin }));
      r.onresult({ resultIndex: idx || 0, results: res }); };
  };
  const mk = async (vp, u, opts, fake = true) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); if (fake) await ctx.addInitScript(FAKE);
    const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); localStorage.setItem('prep-tracker-dictate-v1', JSON.stringify({ asked: true, engine: 'online' })); }, u);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, x) => ({ id, q, a: '', tags: [], n: x });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A note', ''), it('b', 'B note', 'Existing text')] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); ui.focusItem = 'a'; saveUi(); go('sec-sb'); });
    await P.waitForTimeout(500); return { ctx, P };
  };
  const val = P => P.evaluate(() => (document.querySelector('textarea.fm-text:not([hidden])') || {}).value);

  { const { ctx, P } = await mk({ width: 1400, height: 1000 }, { theme: 'notebook', hideProg: true });
    const mic = P.locator('#svDetail .fm-mic');
    check('mic button in the editor toolbar', await mic.count() === 1 && await mic.getAttribute('aria-label') === 'Dictate: speak to type');
    await mic.click(); await P.waitForTimeout(200);
    check('tap mic: starts listening, button pressed, editor open', await P.evaluate(() => window.__recs.length === 1 && window.__recs[0].on && window.__recs[0].continuous && window.__recs[0].interimResults) && await mic.getAttribute('aria-pressed') === 'true' && await P.locator('#svDetail textarea.fm-text:not([hidden])').count() === 1);
    check('status bar says Listening with a Stop button', (await P.textContent('.fm-dict')).includes('Listening') && await P.locator('.fm-dict-stop').isVisible());
    check('focus stays in the note', await P.evaluate(() => document.activeElement.classList.contains('fm-text')));
    await P.evaluate(() => __say([['hello world', 0]]));
    check('interim words shown in the status bar, not typed yet', (await P.textContent('.fm-dict-t')).startsWith('hello world') && await val(P) === '');
    await P.evaluate(() => __say([['hello world', 1]]));
    check('final words typed at the cursor, first letter capitalised', await val(P) === 'Hello world', await val(P));
    await P.evaluate(() => __say([['this is spring boot full stop it is fast', 1]]));
    check('words join with a space; "full stop" → "." and next sentence capitalised', await val(P) === 'Hello world this is spring boot. It is fast', await val(P));
    await P.evaluate(() => __say([['new line heading beans bullet point one bullet point two new paragraph done', 1]]));
    check('"new line", "heading", "bullet point", "new paragraph" format the note', await val(P) === 'Hello world this is spring boot. It is fast\n## Beans\n- One\n- Two\n\nDone', JSON.stringify(await val(P)));
    await P.evaluate(() => __say([['what is a bean question mark', 1]]));
    check('"question mark" → "?"', (await val(P)).endsWith('Done what is a bean?'), JSON.stringify((await val(P)).slice(-24)));
    // live markdown copy follows
    check('live Markdown copy follows dictated text', await P.evaluate(() => { const t = document.querySelector('textarea.fm-text:not([hidden])'); return t.nextElementSibling.textContent.replace(/​$/, '') === t.value; }));
    // browser ends after a pause → restarts
    await P.evaluate(() => window.__recs[0].onend()); await P.waitForTimeout(100);
    check('after a pause the browser stops: listening resumes by itself', await P.evaluate(() => window.__recs[0].started === 2));
    // undo works
    await P.evaluate(() => __say([['oops', 1]]));
    await P.keyboard.press('Meta+z'); await P.keyboard.press('Control+z'); await P.waitForTimeout(100);
    check('undo removes the last dictated words', !(await val(P)).includes('Oops') && !(await val(P)).includes('oops'), JSON.stringify((await val(P)).slice(-20)));
    // stop
    await P.click('.fm-dict-stop'); await P.waitForTimeout(150);
    check('Stop ends listening and removes the status bar', await P.evaluate(() => window.__recs[0].stopped >= 1) && await P.locator('.fm-dict').count() === 0 && await mic.getAttribute('aria-pressed') === 'false');
    check('editor still open after Stop', await P.evaluate(() => document.activeElement.classList.contains('fm-text')));
    await P.evaluate(() => __say([['late words', 1]]));
    check('words after Stop are ignored', !(await val(P)).includes('Late words'));
    // saved
    await P.evaluate(() => document.activeElement.blur()); await P.waitForTimeout(500);
    check('dictated note is saved', await P.evaluate(() => findItem('a').i.n.startsWith('Hello world this is spring boot.') && findItem('a').i.n.includes('## Beans')));
    // existing text: inserts at the cursor with a space
    await P.evaluate(() => { ui.focusItem = 'b'; saveUi(); render(); }); await P.waitForTimeout(400);
    await P.locator('#svDetail .fm-mic').click(); await P.waitForTimeout(150);
    await P.evaluate(() => __say([['and more', 1]]));
    check('existing note: words added after a space at the cursor', await val(P) === 'Existing text and more', await val(P));
    // leaving the editor stops
    await P.evaluate(() => document.activeElement && document.activeElement.blur()); await P.waitForTimeout(300);
    check('clicking away stops dictation', await P.evaluate(() => window.__recs[window.__recs.length - 1].on === false) && await P.locator('.fm-dict').count() === 0);
    // Escape stops
    const shot = await P.evaluate(() => ({ view: !!document.querySelector('#svDetail .fm-view:not([hidden])'), ta: !!document.querySelector('#svDetail textarea.fm-text:not([hidden])'), sel: ui.svSel, fi: ui.focusItem }));
    if (!shot.view) results.push('INFO ' + JSON.stringify(shot));
    await P.locator('#svDetail .fm-mic').click(); await P.waitForTimeout(150);
    await P.keyboard.press('Escape'); await P.waitForTimeout(150);
    check('Escape stops dictation', await P.evaluate(() => window.__recs[window.__recs.length - 1].on === false));
    // errors
    await P.locator('#svDetail .fm-mic').click(); await P.waitForTimeout(150);
    await P.evaluate(() => window.__recs[window.__recs.length - 1].onerror({ error: 'not-allowed' })); await P.waitForTimeout(150);
    check('mic blocked: clear message, listening off', (await P.textContent('#toast')).includes('Microphone is blocked') && await P.locator('.fm-dict').count() === 0);
    await P.locator('#svDetail .fm-mic').click(); await P.waitForTimeout(150);
    await P.evaluate(() => window.__recs[window.__recs.length - 1].onerror({ error: 'no-speech' })); await P.waitForTimeout(100);
    check('silence ("no-speech") keeps listening', await P.locator('.fm-dict').count() === 1);
    await P.locator('#svDetail .fm-mic').click(); await P.waitForTimeout(100);
    check('tap mic again stops', await P.locator('.fm-dict').count() === 0);
    // General Notes editor has a mic too
    await P.evaluate(() => { ui.svSel = 'general'; saveUi(); render(); }); await P.waitForTimeout(300);
    check('General Notes editor has a mic', await P.locator('.fm-mic:visible').count() >= 1);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/voice-desktop.png' });
    await ctx.close(); }

  // phone
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { ui.mScr = 'note'; ui.mt = 'notes'; saveUi(); render(); }); await P.waitForTimeout(400);
    const mic = P.locator('.mob-note .fm-mic');
    const box = await mic.boundingBox();
    check('phone: mic visible in the toolbar', !!box && box.x + box.width <= 390, JSON.stringify(box));
    await mic.tap(); await P.waitForTimeout(200);
    await P.evaluate(() => __say([['typed by voice on phone', 1]]));
    check('phone: dictation types into the note', await val(P) === 'Typed by voice on phone', await val(P));
    const bar = await P.locator('.fm-dict').boundingBox();
    check('phone: status bar fits the screen', bar && bar.x >= 0 && bar.x + bar.width <= 390, JSON.stringify(bar));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/voice-phone.png' });
    await P.tap('.fm-dict-stop'); await ctx.close(); }

  // unsupported browser: no mic button
  { const { ctx, P } = await mk({ width: 1400, height: 900 }, { theme: 'notebook', hideProg: true }, {}, false);
    const has = await P.evaluate(() => !!(window.SpeechRecognition || window.webkitSpeechRecognition));
    check('browser without speech recognition: mic hidden (or shown only where supported)', has ? await P.locator('#svDetail .fm-mic').count() === 1 : await P.locator('#svDetail .fm-mic').count() === 0, 'supported=' + has);
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
