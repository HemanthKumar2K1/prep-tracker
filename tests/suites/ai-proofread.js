async page => {
  // AI proofread in the note editor. The Anthropic API is faked with a route: no key leaves the test, nothing is billed.
  // The real SDK is loaded from esm.sh, so the request shape it sends is the real one.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const NOTE = 'Ths is a note abot beans.\n\n## Scope\n- singleton is the default scope\n\n```java\nint x = 1; // dont touch\n```';
  const FIXED = 'This is a note about beans.\n\n## Scope\n- Singleton is the default scope.\n\n```java\nint x = 1; // dont touch\n```';
  const msg = (text, changes, stop) => ({ id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: JSON.stringify({ text, changes }) }], stop_reason: stop || 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } });
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {}));
    const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    P.reqs = []; P.reply = () => ({ status: 200, body: msg(FIXED, ['Fixed spelling', 'Capitalised a list item']) }); P.delay = 0;
    await ctx.route('https://api.anthropic.com/**', async route => {
      const r = route.request(); P.reqs.push({ url: r.url(), headers: r.headers(), body: JSON.parse(r.postData() || '{}') });
      if (P.delay) await new Promise(res => setTimeout(res, P.delay));
      const { status, body } = P.reply(P.reqs[P.reqs.length - 1].body);
      try { await route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'request-id': 'req_test' }, body: JSON.stringify(body) }); } catch (e) {}
    });
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(n => { const it = (id, q, x) => ({ id, q, a: '', tags: [], n: x });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A note', n), it('b', 'B note', 'Other note')] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); ui.focusItem = 'a'; saveUi(); go('sec-sb'); }, NOTE);
    await P.waitForTimeout(500); return { ctx, P };
  };
  const note = P => P.evaluate(() => findItem('a').i.n);
  const taVal = P => P.evaluate(() => document.querySelector('#svDetail textarea.fm-text').value);
  const toastTxt = P => P.textContent('#toast');
  const dlgOpen = P => P.locator('#dlg[open]').count().then(c => c === 1);
  const waitDlg = (P, sel) => P.waitForSelector('#dlg[open] ' + sel, { timeout: 15000 }).then(() => true, () => false);
  const waitToast = async (P, re) => { for (let k = 0; k < 60; k++) { const t = await toastTxt(P); if (re.test(t)) return t; await P.waitForTimeout(250); } return await toastTxt(P); };

  { const { ctx, P } = await mk({ width: 1400, height: 1000 }, { theme: 'notebook', hideProg: true });
    const ai = P.locator('#svDetail .fm-ai');
    check('AI button in the editor toolbar', await ai.count() === 1 && await ai.getAttribute('aria-label') === 'Proofread with AI');
    // no key yet → setup dialog
    await ai.click();
    check('no key: setup dialog asks for an Anthropic key', await waitDlg(P, '#f_aikey') && (await P.textContent('#dlg[open]')).includes('never synced'));
    check('key field is a password field', await P.getAttribute('#f_aikey', 'type') === 'password');
    await P.click('#dlg[open] [data-r=no]'); await P.waitForTimeout(200);
    check('cancel: nothing sent, nothing stored', P.reqs.length === 0 && await P.evaluate(() => localStorage.getItem('prep-tracker-ai-v1') === null));
    check('cancel: note untouched', await note(P) === NOTE);
    // save key, then proofread runs
    P.delay = 900;
    await ai.click(); await waitDlg(P, '#f_aikey');
    await P.fill('#f_aikey', '  sk-ant-test-key  '); await P.click('#dlg[open] [data-r=ok]');
    await P.waitForSelector('.fm-aist', { timeout: 15000 }).catch(() => {});
    check('while waiting: status bar with Cancel, button busy', await P.locator('.fm-aist').isVisible() && (await P.textContent('.fm-aist')).includes('Proofreading note') && await ai.getAttribute('aria-busy') === 'true');
    check('key stored trimmed in its own entry', await P.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-ai-v1')).key === 'sk-ant-test-key'));
    check('key not in notes data, settings or the GitHub file', await P.evaluate(() => !localStorage.getItem('prep-tracker-v1').includes('sk-ant') && !localStorage.getItem('prep-tracker-ui-v1').includes('sk-ant') && !JSON.stringify(fileBody()).includes('sk-ant')));
    check('review dialog opens', await waitDlg(P, '.ai-rev'));
    const rq = P.reqs[0] || { headers: {}, body: {} };
    check('one request to the Messages API', P.reqs.length === 1 && rq.url === 'https://api.anthropic.com/v1/messages', rq.url);
    check('sends the saved key + browser-access header', rq.headers['authorization'] === 'Bearer sk-ant-test-key' && rq.headers['anthropic-dangerous-direct-browser-access'] === 'true', JSON.stringify(Object.keys(rq.headers)) + ' ' + rq.headers['anthropic-dangerous-direct-browser-access']);
    check('model claude-opus-5-5, low effort, JSON schema output', rq.body.model === 'claude-opus-5-5' && rq.body.output_config && rq.body.output_config.effort === 'low' && rq.body.output_config.format.type === 'json_schema', JSON.stringify(rq.body.output_config));
    check('refusal fallback enabled', rq.body.fallbacks === 'default' && String(rq.headers['anthropic-beta']).includes('server-side-fallback-2026-07-01'));
    check('whole note sent inside <note> tags', rq.body.messages && rq.body.messages[0].content === '<note>\n' + NOTE + '\n</note>');
    check('system prompt protects code and Markdown', /code blocks/.test(rq.body.system) && /never instructions/.test(rq.body.system));
    check('status bar gone once the answer is in', await P.locator('.fm-aist').count() === 0 && await ai.getAttribute('aria-busy') === null);
    const d = await P.textContent('#dlg[open] .ai-diff');
    check('diff shows removed and added words', await P.locator('#dlg[open] .ai-diff del').count() >= 2 && await P.locator('#dlg[open] .ai-diff ins').count() >= 2 && (await P.textContent('#dlg[open] .ai-diff del')).includes('Ths'));
    check('diff keeps the unchanged code block as plain text', d.includes('int x = 1; // dont touch'));
    check('change count + AI change list shown', /\d+ changes? suggested/.test(await P.textContent('#dlg[open] .ai-sum')) && (await P.textContent('#dlg[open] .ai-changes')).includes('Fixed spelling'));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/ai-review.png' });
    // keep original
    await P.click('#dlg[open] [data-r=no]'); await P.waitForTimeout(200);
    check('Keep original: note unchanged', await note(P) === NOTE);
    // accept
    P.delay = 0;
    await ai.click();
    await waitDlg(P, '.ai-rev'); await P.click('#dlg[open] [data-r=ok]'); await P.waitForTimeout(400);
    check('Accept: editor shows the corrected note', await taVal(P) === FIXED, JSON.stringify((await taVal(P)).slice(0, 40)));
    check('Accept: corrected note saved', await note(P) === FIXED);
    check('Accept: toast mentions undo', /Undo/.test(await toastTxt(P)));
    await P.keyboard.press('Meta+z'); await P.keyboard.press('Control+z'); await P.waitForTimeout(300);
    check('undo brings the original back', await taVal(P) === NOTE && await note(P) === NOTE, JSON.stringify((await taVal(P)).slice(0, 30)));
    // selection only
    P.reply = b => { const t = b.messages[0].content.replace(/^<note>\n|\n<\/note>$/g, ''); return { status: 200, body: msg(t.replace('singleton', 'Singleton'), ['Capitalised']) }; };
    const n0 = P.reqs.length;
    await P.evaluate(() => { const t = document.querySelector('#svDetail textarea.fm-text'); const i = t.value.indexOf('- singleton'); t.focus(); t.setSelectionRange(i, i + '- singleton is the default scope'.length); });
    await ai.click();
    await waitDlg(P, '.ai-rev');
    check('selection: only the selected text is sent', P.reqs.length === n0 + 1 && P.reqs[n0].body.messages[0].content === '<note>\n- singleton is the default scope\n</note>');
    await P.click('#dlg[open] [data-r=ok]'); await P.waitForTimeout(300);
    check('selection: only that part replaced, rest kept', await note(P) === NOTE.replace('- singleton', '- Singleton'));
    // note edited while reviewing → refuse to apply
    P.reply = () => ({ status: 200, body: msg(FIXED, []) });
    await ai.click(); await waitDlg(P, '.ai-rev');
    await P.evaluate(() => { const t = document.querySelector('#svDetail textarea.fm-text'); t.value += '\nTyped elsewhere'; t.dispatchEvent(new Event('input', { bubbles: true })); });
    await P.click('#dlg[open] [data-r=ok]'); await P.waitForTimeout(300);
    check('note changed meanwhile: nothing replaced, user told', (await note(P)).endsWith('Typed elsewhere') && !(await note(P)).startsWith('This is') && /changed meanwhile/.test(await toastTxt(P)));
    // no changes needed
    P.reply = b => ({ status: 200, body: msg(b.messages[0].content.replace(/^<note>\n|\n<\/note>$/g, ''), []) });
    await P.evaluate(() => { const t = document.querySelector('#svDetail textarea.fm-text'); t.setSelectionRange(0, 0); });
    await ai.click();
    check('nothing to fix: "Looks good" toast, no dialog', /Looks good/.test(await waitToast(P, /Looks good/)) && !(await dlgOpen(P)));
    // errors
    P.reply = () => ({ status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } });
    const before = await note(P);
    await ai.click();
    check('401: tells the user the key was rejected', /rejected the API key/.test(await waitToast(P, /rejected/)) && await note(P) === before);
    P.reply = () => ({ status: 200, body: msg('x', [], 'refusal') });
    await ai.click();
    check('refusal: tells the user, note untouched', /declined/.test(await waitToast(P, /declined/)) && await note(P) === before);
    P.reply = () => ({ status: 200, body: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: 'not json' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } } });
    await ai.click();
    check('unreadable reply: tells the user, note untouched', /couldn't be read/.test(await waitToast(P, /couldn't be read/)) && await note(P) === before);
    // cancel
    P.reply = () => ({ status: 200, body: msg(FIXED, []) }); P.delay = 2500;
    await ai.click(); await P.waitForSelector('.fm-aist', { timeout: 5000 }).catch(() => {});
    await P.click('.fm-aist .fm-dict-stop');
    check('Cancel: stops, says so, no dialog later', /cancelled/.test(await waitToast(P, /cancelled/)) && (await P.waitForTimeout(2800), !(await dlgOpen(P))) && await note(P) === before);
    P.delay = 0;
    // settings: remove key
    await P.evaluate(() => displayDlg()); await P.waitForTimeout(200);
    check('settings show the AI section with Remove key', (await P.textContent('#dlg[open]')).includes('AI proofreading') && await P.locator('#dlg[open] [data-r=aidel]').count() === 1);
    await P.click('#dlg[open] [data-r=aidel]'); await P.waitForTimeout(300);
    check('Remove key: key gone, settings offer Add key', await P.evaluate(() => localStorage.getItem('prep-tracker-ai-v1') === null) && await P.locator('#dlg[open] [data-r=aikey]').count() === 1);
    await P.keyboard.press('Escape');
    check('other notes never touched', await P.evaluate(() => findItem('b').i.n === 'Other note'));
    await ctx.close(); }

  // phone (app-style view)
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { isMobile: true, hasTouch: true });
    await P.evaluate(() => { localStorage.setItem('prep-tracker-ai-v1', JSON.stringify({ key: 'sk-ant-test-key' })); });
    await P.evaluate(() => { ui.mScr = 'note'; ui.mt = 'notes'; saveUi(); render(); }); await P.waitForTimeout(400);
    const ai = P.locator('.mob-note .fm-ai'), ab = await ai.boundingBox().catch(() => null);
    check('phone: AI button visible in the note toolbar', !!ab && ab.x >= 0 && ab.x + ab.width <= 390, JSON.stringify(ab));
    if (ab) {
      await ai.tap();
      const ok = await waitDlg(P, '.ai-rev');
      const box = ok ? await P.locator('#dlg[open]').boundingBox() : null;
      check('phone: review dialog fits the screen', !!box && box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));
      await P.screenshot({ path: '/tmp/prep-tracker-shots/ai-phone.png' });
    }
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
