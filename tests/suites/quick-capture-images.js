async page => {
  // Quick capture to Inbox (menus; ⌥N / Alt+N now adds to Plans, see plans.js) and smaller pasted images (WebP when the browser can encode it).
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const mk = async (theme = 'notebook', vp = { width: 1440, height: 900 }) => {
    const ctx = await browser.newContext({ viewport: vp });
    const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(t => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify({ theme: t, hideProg: true })); }, theme);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, n) => ({ id, q, a: 'Answer', tags: ['core'], n });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, imgs: { imgOld: 'data:image/png;base64,iVBORw0KGgo=' }, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'What is Spring Boot?', 'Auto-config'), it('b', 'Starters', '')] }] };
      S.secs.jv = { id: 'jv', name: 'Java', u: 1, topics: [{ id: 't3', name: 'Collections', items: [it('e', 'HashMap internals', '')] }] };
      S.meta.order = ['sb', 'jv']; S.meta.known = ['sb', 'jv']; S.dirty = {}; persistLocal(); ui.focusItem = 'a'; saveUi(); go('sec-sb'); });
    await P.waitForTimeout(500); return { ctx, P };
  };
  const snap = P => P.evaluate(() => JSON.stringify(['sb', 'jv'].map(id => { const s = JSON.parse(JSON.stringify(S.secs[id])); delete s.u; return s; })));
  const inbox = P => P.evaluate(() => { const s = sections().filter(x => x.inbox || x.name === 'Inbox'); return { n: s.length, names: s.map(x => x.name), flag: s.map(x => !!x.inbox), topics: s[0] ? s[0].topics.map(t => t.name) : [], items: s[0] ? s[0].topics[0].items.map(i => ({ q: i.q, a: i.a })) : [], order: S.meta.order.slice() }; });
  const dlgOpen = P => P.evaluate(() => { const d = document.querySelector('#dlg'); return { open: d.open, cap: d.classList.contains('dlg-capture'), h: (d.querySelector('h3') || {}).textContent || '', focus: document.activeElement && document.activeElement.id }; });

  // ---------- quick capture ----------
  {
    const { ctx, P } = await mk('notebook');
    const before = await snap(P);
    await P.evaluate(() => { quickCapture(); }); await P.waitForTimeout(250);
    let d = await dlgOpen(P);
    check('Quick capture opens with the title focused', d.open && d.h === 'Quick capture' && d.focus === 'f_qt', JSON.stringify(d));
    await P.keyboard.type('What is a deadlock?'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
    let ib = await inbox(P);
    check('Enter saves: Inbox chapter created with a "To sort" topic', ib.n === 1 && ib.flag[0] && ib.topics[0] === 'To sort' && ib.items.length === 1 && ib.items[0].q === 'What is a deadlock?', JSON.stringify(ib));
    check('Inbox is added after existing chapters (order kept)', ib.order[0] === 'sb' && ib.order[1] === 'jv' && ib.order.length === 3, ib.order.join());
    check('dialog closes and a toast confirms', !(await dlgOpen(P)).open && /Saved to Inbox \(1 to sort\)/.test(await P.textContent('#toast')), await P.textContent('#toast'));
    check('existing chapters, notes and images are untouched', (await snap(P)) === before);
    check('still on the same chapter (capture does not navigate)', await P.evaluate(() => route().id === 'sb'));

    // while typing in a note: the note text must not change
    await P.evaluate(() => { const t = fmEditMode('n'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }); await P.waitForTimeout(200);
    const noteBefore = await P.evaluate(() => findItem('a').i.n);
    await P.evaluate(() => { quickCapture(); }); await P.waitForTimeout(250);
    d = await dlgOpen(P);
    check('Quick capture opens while a note is being edited', d.open && d.focus === 'f_qt', JSON.stringify(d));
    await P.keyboard.type('Kafka ISR'); await P.click('#f_qa'); await P.keyboard.type('In-sync replicas\nline two');
    await P.keyboard.press('ControlOrMeta+Enter'); await P.waitForTimeout(300);
    ib = await inbox(P);
    check('⌘/Ctrl+Enter saves from the note box, into the same Inbox', ib.n === 1 && ib.items.length === 2 && ib.items[1].q === 'Kafka ISR' && ib.items[1].a === 'In-sync replicas\nline two', JSON.stringify(ib.items));
    check('the note being edited is unchanged', (await P.evaluate(() => findItem('a').i.n)) === noteBefore);

    // empty save keeps the dialog; Esc cancels; note-only capture takes its first line as title
    await P.keyboard.press('Escape'); await P.waitForTimeout(150);
    await P.evaluate(() => { quickCapture(); }); await P.waitForTimeout(200);
    await P.click('#dlg [data-r="ok"]'); await P.waitForTimeout(200);
    check('empty capture is not saved and the dialog stays open', (await dlgOpen(P)).open && (await inbox(P)).items.length === 2);
    await P.keyboard.press('Escape'); await P.waitForTimeout(200);
    check('Esc cancels without saving', !(await dlgOpen(P)).open && (await inbox(P)).items.length === 2);
    await P.evaluate(() => { quickCapture(); }); await P.waitForTimeout(200);
    await P.click('#f_qa'); await P.keyboard.type('- Read the CAP theorem paper\nmore'); await P.click('#dlg [data-r="ok"]'); await P.waitForTimeout(300);
    ib = await inbox(P);
    check('note-only capture uses its first line as the title', ib.items.length === 3 && ib.items[2].q === 'Read the CAP theorem paper', JSON.stringify(ib.items[2]));

    await P.reload(); await P.waitForTimeout(500);
    ib = await inbox(P);
    check('captures survive a reload', ib.n === 1 && ib.items.length === 3, JSON.stringify(ib.items.map(i => i.q)));
    check('existing chapters still untouched after reload', (await snap(P)) === before);

    // entry points: shortcuts list, notebook toolbar menu
    await P.evaluate(() => shortcutsDlg()); await P.waitForTimeout(200);
    const ks = await P.evaluate(() => [...document.querySelectorAll('#dlg .ks-row')].map(r => r.textContent).find(t => /(⌥N|Alt\+N)/.test(t)) || '');
    check('Alt+N in Keyboard shortcuts now adds to Plans', /Add to Plans/.test(ks), ks);
    await P.keyboard.press('Escape'); await P.waitForTimeout(150);
    await P.click('[data-act="sv-toolmenu"]'); await P.waitForTimeout(200);
    const mi = await P.evaluate(() => [...document.querySelectorAll('.popmenu [data-k], .popmenu button')].map(b => b.textContent.trim()));
    check('notebook toolbar ⋯ menu offers Quick capture', mi.some(t => /Quick capture to Inbox/.test(t)), mi.join(' | '));
    await P.getByRole('menuitem', { name: /Quick capture/ }).click(); await P.waitForTimeout(250);
    check('menu item opens the capture dialog', (await dlgOpen(P)).cap);
    await P.keyboard.press('Escape');
    await ctx.close();
  }
  // existing chapter called "Inbox" (no flag) is reused, not duplicated; works from the Revise screen too
  {
    const { ctx, P } = await mk('neetcode');
    await P.evaluate(() => { S.secs.ib = { id: 'ib', name: 'inbox', u: 1, topics: [{ id: 'tx', name: 'Mine', items: [{ id: 'z', q: 'old', a: '', tags: [] }] }] }; S.meta.order.push('ib'); S.meta.known.push('ib'); persistLocal(); go('revise'); });
    await P.waitForTimeout(300);
    await P.evaluate(() => { quickCapture(); }); await P.waitForTimeout(250);
    await P.keyboard.type('From revise'); await P.keyboard.press('Enter'); await P.waitForTimeout(300);
    const r = await P.evaluate(() => ({ n: sections().filter(x => /inbox/i.test(x.name)).length, items: sec('ib').topics[0].items.map(i => i.q), topic: sec('ib').topics[0].name, v: route().v }));
    check('an existing "inbox" chapter is reused, into its first topic', r.n === 1 && r.topic === 'Mine' && r.items.join() === 'old,From revise', JSON.stringify(r));
    check('Quick capture works from the Revise screen and stays there', r.v === 'revise', r.v);
    await ctx.close();
  }
  // collapsed rail + menu
  {
    const { ctx, P } = await mk('notebook');
    await P.click('[data-act="sv-rail"]'); await P.waitForTimeout(300);
    await P.click('.sv-create-main'); await P.waitForTimeout(200);
    const has = await P.getByRole('menuitem', { name: /Quick capture/ }).count();
    check('collapsed rail + menu offers Quick capture', has === 1, String(has));
    if (has) { await P.getByRole('menuitem', { name: /Quick capture/ }).click(); await P.waitForTimeout(250); check('rail menu item opens the capture dialog', (await dlgOpen(P)).cap); }
    await ctx.close();
  }

  // ---------- pasted images ----------
  {
    const { ctx, P } = await mk('notebook');
    // Screenshot-like test image (gradient, shapes, coloured code text): what people actually paste. Big retina size.
    await P.evaluate(() => { window.__shot = (w, h, plain) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      if (plain) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#123'; g.font = '20px sans-serif'; for (let y = 30; y < h; y += 30) g.fillText('const x = map.get(key); // screenshot text', 20, y); }
      else { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1e293b'); gr.addColorStop(1, '#7c3aed'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 120; i++) { g.fillStyle = `hsla(${rnd() * 360},60%,${40 + rnd() * 40}%,.5)`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 20 + rnd() * 160, 0, 7); g.fill(); }
        g.font = '28px sans-serif'; for (let y = 40; y < h; y += 38) { g.fillStyle = `hsl(${rnd() * 360},80%,85%)`; g.fillText('const value = cache.computeIfAbsent(key, k -> load(k)); // ' + y, 30 + rnd() * 300, y); } }
      return new Promise(res => c.toBlob(b => res(new File([b], 'shot.png', { type: 'image/png' })), 'image/png')); }; });
    const r = await P.evaluate(async () => {
      const big = await __shot(2880, 1800), small = await __shot(900, 500, true);
      const a = await shrinkImg(big), b = await shrinkImg(small);
      const dims = u => new Promise(res => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res([0, 0]); i.src = u; });
      // what the old code stored for the same image: PNG if small enough, else JPEG at the same size and quality
      const bmp = await createImageBitmap(big), c = document.createElement('canvas'); c.width = 1280; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1280, 800); g.drawImage(bmp, 0, 0, 1280, 800);
      const oldPng = c.toDataURL('image/png'), old = oldPng.length < 220000 ? oldPng : c.toDataURL('image/jpeg', .82);
      // Safari-like browser: canvas can't encode WebP (returns PNG) → falls back to JPEG
      const orig = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function (t, q) { return orig.call(this, t === 'image/webp' ? 'image/png' : t, q); };
      const f = await shrinkImg(big); HTMLCanvasElement.prototype.toDataURL = orig;
      return { type: a.slice(5, a.indexOf(';')), kb: Math.round(a.length * .75 / 1024), oldKB: Math.round(old.length * .75 / 1024), dims: await dims(a), shotType: b.slice(5, b.indexOf(';')), fallback: f.slice(5, f.indexOf(';')) };
    });
    check('large screenshot is stored as WebP, max 1280px', r.type === 'image/webp' && Math.max(...r.dims) <= 1280 && r.dims[0] > 0, JSON.stringify(r));
    check('WebP is at least 25% smaller than what the old code stored', r.kb <= r.oldKB * .75, `${r.kb} KB vs ${r.oldKB} KB`);
    check('small text screenshot stays crisp PNG', r.shotType === 'image/png', r.shotType);
    check('browser without WebP encoding falls back to JPEG', r.fallback === 'image/jpeg', r.fallback);

    // real paste into a note editor
    await P.evaluate(() => { const t = fmEditMode('n'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }); await P.waitForTimeout(200);
    await P.evaluate(async () => {
      const dt = new DataTransfer(); dt.items.add(await __shot(2000, 1250));
      document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await P.waitForTimeout(1500);
    const pr = await P.evaluate(() => { const s = S.secs.sb, ids = Object.keys(s.imgs || {}).filter(k => k !== 'imgOld'), v = ids[0] && s.imgs[ids[0]]; const ta = document.querySelector('.fm-text');
      return { n: ids.length, type: v ? v.slice(5, v.indexOf(';')) : '', tag: ta ? ta.value.includes('![image](img:' + ids[0] + ')') : false, old: s.imgs.imgOld === 'data:image/png;base64,iVBORw0KGgo=', toast: document.querySelector('#toast').textContent }; });
    check('pasting an image into a note stores WebP and inserts the tag', pr.n === 1 && pr.type === 'image/webp' && pr.tag, JSON.stringify(pr));
    check('existing stored images are left as they were', pr.old);
    check('toast reports the stored size', /Image added \(\d+ KB\)/.test(pr.toast), pr.toast);
    await P.evaluate(() => { document.activeElement.blur(); }); await P.waitForTimeout(400);
    await P.evaluate(() => { ui.focusItem = 'b'; saveUi(); render(); ui.focusItem = 'a'; saveUi(); render(); }); await P.waitForTimeout(500);
    const shown = await P.evaluate(() => new Promise(res => { const i = [...document.querySelectorAll('#svDetail img, .rd img, .md img')].find(x => /^data:image\/webp/.test(x.src)); if (!i) return res(0); if (i.complete) return res(i.naturalWidth); i.onload = () => res(i.naturalWidth); i.onerror = () => res(-1); }));
    check('the WebP image renders in the note', shown > 0, String(shown));
    await ctx.close();
  }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
