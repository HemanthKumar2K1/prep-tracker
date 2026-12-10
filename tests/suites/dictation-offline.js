async page => {
  // Offline dictation (Whisper on the device). The model worker and the microphone are faked:
  // a tone stands in for speech, and the fake worker returns scripted text. Nothing is downloaded.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const FAKE = () => {
    window.__recs = [];
    window.SpeechRecognition = window.webkitSpeechRecognition = class { constructor() { window.__recs.push(this); } start() { this.on = true; } stop() { this.on = false; } abort() { this.on = false; } };
    const D = window.__dw = { texts: [], runs: [], loads: 0, fail: false, step: 30, terminated: 0 };
    window.Worker = class {
      constructor() { D.inst = this; }
      postMessage(m) {
        if (m.type === 'load') { D.loads++; let p = 0;
          const tick = () => { if (this.dead) return; if (D.fail) return this.onmessage({ data: { type: 'error', id: m.id, msg: 'network' } });
            p += 25; this.onmessage({ data: { type: 'progress', pct: p } }); if (p < 100) setTimeout(tick, D.step); else this.onmessage({ data: { type: 'ok', id: m.id } }); };
          setTimeout(tick, 10); return; }
        D.runs.push({ len: m.pcm.length, lang: m.lang }); const text = D.texts.length ? D.texts.shift() : '';
        setTimeout(() => { if (!this.dead) this.onmessage({ data: { type: 'ok', id: m.id, text } }); }, 30);
      }
      terminate() { this.dead = true; D.terminated++; }
    };
    window.__cdel = []; const del = caches.delete.bind(caches); caches.delete = k => { window.__cdel.push(k); return del(k); };
    navigator.mediaDevices.getUserMedia = async () => { const ac = new AudioContext(); await ac.resume(); const d = ac.createMediaStreamDestination(); window.__fac = ac; window.__fd = d; window.__track = d.stream.getAudioTracks()[0]; return d.stream; };
    window.__speak = sec => { const ac = window.__fac, o = ac.createOscillator(), g = ac.createGain(); g.gain.value = 0.3; o.frequency.value = 220; o.connect(g).connect(window.__fd); o.start(); o.stop(ac.currentTime + sec); };
  };
  const mk = async (vp, u, pref, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); await ctx.addInitScript(FAKE);
    const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(([x, p]) => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); if (p) localStorage.setItem('prep-tracker-dictate-v1', JSON.stringify(p)); }, [u, pref]);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(() => { const it = (id, q, x) => ({ id, q, a: '', tags: [], n: x });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A note', ''), it('b', 'B note', 'Existing text')] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); ui.focusItem = 'a'; saveUi(); go('sec-sb'); });
    await P.waitForTimeout(500); return { ctx, P };
  };
  const val = P => P.evaluate(() => (document.querySelector('textarea.fm-text:not([hidden])') || {}).value);
  const pref = P => P.evaluate(() => JSON.parse(localStorage.getItem('prep-tracker-dictate-v1') || '{}'));
  const toastTxt = P => P.textContent('#toast');
  const waitToast = async (P, re) => { for (let k = 0; k < 40; k++) { const t = await toastTxt(P); if (re.test(t)) return t; await P.waitForTimeout(100); } return await toastTxt(P); };
  const say = async (P, sec, text) => { await P.evaluate(([s, t]) => { window.__dw.texts.push(t); window.__speak(s); }, [sec, text]); await P.waitForTimeout(sec * 1000 + 1300); };
  const listening = P => P.waitForFunction(() => dict && dict.node, null, { timeout: 5000 }).then(() => true, () => false);

  { const { ctx, P } = await mk({ width: 1400, height: 1000 }, { theme: 'notebook', hideProg: true });
    const mic = P.locator('#svDetail .fm-mic');
    check('mic button shown', await mic.count() === 1);
    // first tap: offer the offline model
    await mic.click(); await P.waitForTimeout(250);
    check('first tap: asks to download the offline model', (await P.textContent('dialog')).includes('Type by voice offline?') && (await P.textContent('dialog')).includes('77 MB'));
    check('ask dialog offers online voice typing as the alternative', await P.locator('dialog [data-r="online"]').count() === 1 && await P.locator('dialog [data-r="get"]').count() === 1);
    await P.click('dialog [data-r="online"]'); await P.waitForTimeout(250);
    check('"Use online": remembered, browser recognition starts', (await pref(P)).engine === 'online' && await P.evaluate(() => window.__recs.length === 1 && window.__recs[0].on));
    await P.locator('.fm-dict-stop').click(); await P.waitForTimeout(150);
    await mic.click(); await P.waitForTimeout(250);
    check('not asked again after choosing', !(await P.evaluate(() => dlg.open)) && await P.evaluate(() => window.__recs.length === 2));
    await P.locator('.fm-dict-stop').click(); await P.waitForTimeout(150);

    // online engine while offline: tells the user how to dictate without internet
    await ctx.setOffline(true); await mic.click();
    check('online engine + no internet: points to the offline model', /offline/i.test(await waitToast(P, /offline/i)) && await P.evaluate(() => window.__recs.length === 2));
    await ctx.setOffline(false);

    // download from the ask dialog, with progress in the editor
    await P.evaluate(() => { localStorage.setItem('prep-tracker-dictate-v1', '{}'); window.__dw.step = 250; });
    await mic.click(); await P.waitForTimeout(200); await P.click('dialog [data-r="get"]'); await P.waitForTimeout(400);
    check('download: progress bar in the editor with Cancel', await P.locator('.fm-dict[data-dw] .dw-bar').count() === 1 && /Downloading voice model… \d+%/.test(await P.textContent('.fm-dict[data-dw]')) && await P.locator('.fm-dict[data-dw] [data-act="dw-cancel"]').count() === 1);
    await mic.click();
    check('mic while downloading: says it is still downloading', /still downloading/.test(await waitToast(P, /still downloading/)) && !(await P.evaluate(() => !!dict)));
    await P.waitForFunction(() => !dwDl, null, { timeout: 5000 });
    check('download done: engine offline, ready toast, progress gone', (await pref(P)).engine === 'offline' && /ready/i.test(await toastTxt(P)) && await P.locator('.fm-dict[data-dw]').count() === 0);
    await P.evaluate(() => { window.__dw.step = 5; });

    // dictate offline
    await mic.click();
    check('offline mic: listening with an On-device badge', await listening(P) && (await P.textContent('.fm-dict')).includes('On-device') && (await P.textContent('.fm-dict')).includes('Listening… pause to type') && await mic.getAttribute('aria-pressed') === 'true');
    await say(P, 0.8, ' Hello world.');
    const r1 = await P.evaluate(() => window.__dw.runs[0]);
    check('a phrase is typed after a pause', await val(P) === 'Hello world.', await val(P));
    check('audio sent to the model as 16 kHz samples', !!r1 && r1.len > 16000 * 1.2 && r1.len < 16000 * 2.5 && r1.lang === 'en', JSON.stringify(r1));
    await say(P, 0.8, ' New line. Bullet point, buy milk.');
    check('spoken commands work with Whisper punctuation', await val(P) === 'Hello world.\n- Buy milk.', JSON.stringify(await val(P)));
    await say(P, 0.8, ' And so my fellow Americans');
    await say(P, 0.8, ' Ask not.');
    check('pause mid-sentence: common word lower-cased', (await val(P)).endsWith('And so my fellow Americans ask not.'), JSON.stringify(await val(P)));
    await say(P, 0.8, ' Kafka streams.');
    check('names after a pause keep their capital', (await val(P)).endsWith('ask not. Kafka streams.'), JSON.stringify(await val(P)));
    const before = await val(P);
    await say(P, 0.4, ' Thank you.'); await say(P, 0.8, ' [BLANK_AUDIO]');
    check('silence filler ("Thank you.", [BLANK_AUDIO]) is not typed', await val(P) === before, JSON.stringify(await val(P)));
    const runs = await P.evaluate(() => window.__dw.runs.length);
    await P.waitForTimeout(1500);
    check('quiet room: nothing is sent to the model', await P.evaluate(() => window.__dw.runs.length) === runs);
    // Stop right after speaking: the last phrase is still typed and the mic is released
    await P.evaluate(() => { window.__dw.texts.push(' Last words.'); window.__speak(0.8); }); await P.waitForTimeout(900);
    await P.locator('.fm-dict-stop').click(); await P.waitForTimeout(400);
    check('Stop mid-phrase: last words still typed', (await val(P)).endsWith('Kafka streams. Last words.'), JSON.stringify(await val(P)));
    check('Stop: mic released, button unpressed, bar gone', await P.evaluate(() => window.__track.readyState === 'ended') && await mic.getAttribute('aria-pressed') === 'false' && await P.locator('.fm-dict').count() === 0);
    check('other note untouched', await P.evaluate(() => S.secs.sb.topics[0].items[1].n === 'Existing text'));
    check('device preference never in synced data', await P.evaluate(() => !localStorage.getItem('prep-tracker-v1').includes('dictate') && !JSON.stringify(fileBody()).includes('dictate') && !localStorage.getItem('prep-tracker-ui-v1').includes('offline')));

    // leaving the editor ends offline dictation too
    await mic.click(); await listening(P);
    await P.click('#svDetail h2, #svDetail .note-title, body', { position: { x: 5, y: 5 } }).catch(() => {}); await P.evaluate(() => document.activeElement && document.activeElement.blur()); await P.waitForTimeout(300);
    check('focus leaves the editor: dictation stops, mic released', await P.evaluate(() => !dict && window.__track.readyState === 'ended'));

    // Settings: ready → Remove
    await P.evaluate(() => displayDlg()); await P.waitForTimeout(250);
    check('Settings: Dictation section says Ready with Remove', (await P.textContent('[data-dw-set]')).includes('Ready') && await P.locator('[data-dw-set] [data-r="dwdel"]').count() === 1);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/dw-settings.png' });
    await P.click('[data-dw-set] [data-r="dwdel"]'); await P.waitForTimeout(300);
    check('Remove: model caches deleted, engine back to online', await P.evaluate(() => window.__cdel.includes('transformers-cache') && window.__cdel.includes('prep-tracker-dictate-lib-v1')) && (await pref(P)).engine === 'online');
    check('Remove: row offers Download again, dialog stays open', await P.locator('[data-dw-set] [data-r="dwget"]').count() === 1 && await P.evaluate(() => dlg.open));
    // download from Settings, then cancel
    await P.evaluate(() => { window.__dw.step = 300; });
    await P.click('[data-dw-set] [data-r="dwget"]'); await P.waitForTimeout(450);
    const now = await P.getAttribute('[data-dw-set] .dw-bar', 'aria-valuenow');
    check('Settings download: live progress bar', +now > 0 && (await P.textContent('[data-dw-set]')).includes('Downloading'), now);
    const term = await P.evaluate(() => window.__dw.terminated);
    await P.click('[data-dw-set] [data-r="dwstop"]'); await P.waitForTimeout(300);
    check('Cancel: download stopped, nothing switched on', await P.evaluate(t => window.__dw.terminated > t, term) && (await pref(P)).engine === 'online' && /cancelled/.test(await toastTxt(P)) && await P.locator('[data-dw-set] [data-r="dwget"]').count() === 1);
    // a failed download is reported
    await P.evaluate(() => { window.__dw.fail = true; window.__dw.step = 5; });
    await P.click('[data-dw-set] [data-r="dwget"]');
    check('failed download: user told, still online engine', /Couldn't download/.test(await waitToast(P, /Couldn't download/)) && (await pref(P)).engine === 'online');
    await ctx.close(); }

  // phone (app-style view)
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobApp: true }, { asked: true, engine: 'offline' }, { isMobile: true, hasTouch: true });
    await P.evaluate(() => { ui.mScr = 'note'; ui.mt = 'notes'; saveUi(); render(); }); await P.waitForTimeout(400);
    const mic = P.locator('.mob-note .fm-mic');
    const mb = await mic.boundingBox();
    check('phone: mic visible on screen', !!mb && mb.x >= 0 && mb.x + mb.width <= 390, JSON.stringify(mb));
    await mic.tap(); await listening(P);
    await say(P, 0.8, ' Typed offline on a phone.');
    check('phone: offline dictation types into the note', (await val(P)) === 'Typed offline on a phone.', await val(P));
    const bar = await P.locator('.fm-dict').boundingBox();
    check('phone: status bar fits the screen', !!bar && bar.x >= 0 && bar.x + bar.width <= 390, JSON.stringify(bar));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/dw-phone.png' });
    await P.tap('.fm-dict-stop'); await P.waitForTimeout(200);
    await P.evaluate(() => { localStorage.setItem('prep-tracker-dictate-v1', '{}'); }); await mic.tap(); await P.waitForTimeout(300);
    const db = await P.locator('dialog .dl').boundingBox();
    check('phone: ask dialog fits the screen', !!db && db.x >= 0 && db.x + db.width <= 390, JSON.stringify(db));
    await P.screenshot({ path: '/tmp/prep-tracker-shots/dw-ask-phone.png' });
    await ctx.close(); }

  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
