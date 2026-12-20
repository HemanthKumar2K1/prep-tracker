async page => {
  // Aa: text size and theme, and the exact colours of the design reference.
  // Size changes the note only, theme changes the whole app, both stay on this device.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
  const ev = (fn, a) => P.evaluate(fn, a), wait = ms => P.waitForTimeout(ms);
  await P.goto(BASE + 'manifest.webmanifest'); await ev(() => { localStorage.clear(); localStorage.setItem('prep-notes-ui-v1', JSON.stringify({ noHabits: 1 })); });
  await P.goto(BASE); await wait(600);
  const px = sel => ev(s => getComputedStyle(document.querySelector(s)).fontSize, sel);
  const tok = names => ev(ns => { const p = document.createElement('i'); document.body.appendChild(p); const o = ns.map(n => { p.style.color = ''; p.style.color = 'var(' + n + ')'; return getComputedStyle(p).color; }); p.remove(); return o.join(' | '); }, names);
  // WCAG contrast of two tokens as the browser resolves them
  const ratio = (fg, bg) => ev(([f, b]) => { const rgb = v => { const d = document.createElement('i'); d.style.color = 'var(' + v + ')'; document.body.appendChild(d); const m = getComputedStyle(d).color.match(/[\d.]+/g).map(Number); d.remove(); return m; };
    const lum = m => { const k = m.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
    const a = lum(rgb(f)), c = lum(rgb(b)); return (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05); }, [fg, bg]);
  const NAMES = ['--surface-0', '--surface-1', '--surface-2', '--text-primary', '--text-secondary', '--text-muted', '--fill-primary', '--on-primary', '--bg-success', '--text-success', '--fill-success', '--bg-warning', '--text-warning', '--bg-danger', '--text-danger', '--border-danger', '--fill-danger', '--bg-accent', '--text-accent'];
  // the reference's own values, read from the design files
  const LIGHT = 'rgb(249, 249, 249) | rgb(255, 255, 255) | rgb(255, 255, 255) | rgb(26, 26, 26) | rgb(102, 102, 102) | rgb(135, 135, 135) | rgb(25, 25, 25) | rgb(255, 255, 255) | rgb(222, 242, 224) | rgb(0, 108, 16) | rgb(16, 161, 34) | rgb(255, 246, 227) | rgb(137, 89, 2) | rgb(251, 232, 232) | rgb(164, 37, 40) | rgb(244, 194, 194) | rgb(200, 56, 57) | rgb(229, 239, 251) | rgb(23, 87, 172)';
  const DARK = 'rgb(11, 11, 11) | rgb(25, 25, 25) | rgb(31, 31, 31) | rgb(239, 239, 239) | rgb(156, 156, 156) | rgb(135, 135, 135) | rgb(239, 239, 239) | rgb(25, 25, 25) | rgb(24, 41, 26) | rgb(83, 197, 86) | rgb(16, 161, 34) | rgb(43, 37, 25) | rgb(228, 156, 6) | rgb(64, 32, 32) | rgb(244, 144, 144) | rgb(99, 38, 39) | rgb(220, 60, 61) | rgb(26, 37, 49) | rgb(106, 171, 241)';
  try {
  await P.keyboard.type('Sizes'); await P.keyboard.press('Enter'); await P.keyboard.type('Some text'); await wait(500);
  check('follows the system by default: a light system gives the light look, medium text', (await ev(() => document.documentElement.dataset.theme)) === 'sand' && (await px('.prose')) === '16px' && (await ev(() => ui.theme)) === 'auto');
  check('Sand, the light default: a warm ground, the same greens, reds and blues', (await tok(NAMES)) === 'rgb(227, 217, 207) | rgb(232, 223, 214) | rgb(239, 232, 224) | rgb(26, 26, 26) | rgb(92, 85, 78) | rgb(107, 99, 91) | rgb(25, 25, 25) | rgb(255, 255, 255) | rgb(222, 242, 224) | rgb(0, 108, 16) | rgb(16, 161, 34) | rgb(255, 246, 227) | rgb(137, 89, 2) | rgb(251, 232, 232) | rgb(164, 37, 40) | rgb(244, 194, 194) | rgb(200, 56, 57) | rgb(229, 239, 251) | rgb(23, 87, 172)', await tok(NAMES));
  await ev(() => { ui.theme = 'parchment'; applyUi(); });
  check('Parchment keeps the reference\'s light colours, value for value', (await tok(NAMES)) === LIGHT, await tok(NAMES));
  await ev(() => { ui.theme = 'auto'; applyUi(); });
  check('hairlines and washes are the reference\'s see-through blacks', (await tok(['--border', '--border-strong', '--border-stronger', '--bg-neutral', '--fill-ghost-selected'])) === 'rgba(11, 11, 11, 0.1) | rgba(11, 11, 11, 0.2) | rgba(11, 11, 11, 0.4) | rgba(11, 11, 11, 0.05) | rgba(0, 0, 0, 0.1)');
  check('the system font, as the reference renders', /^ui-sans-serif, system-ui/.test(await ev(() => getComputedStyle(document.body).fontFamily)) && /SF Mono/.test(await ev(() => getComputedStyle(document.documentElement).getPropertyValue('--font-mono'))));
  const heavy = await ev(() => [...new Set([...document.querySelectorAll('#strip *, #side *, #noteP *')].filter(e => !['400', '500'].includes(getComputedStyle(e).fontWeight)).map(e => e.tagName + '.' + e.className + ':' + getComputedStyle(e).fontWeight))].join(' '));
  check('two weights only: regular and 500', heavy === '', heavy);

  await P.click('#strip .s-aa'); await wait(150);
  check('Aa docks a panel beside the note: four sizes, five themes', await ev(() => { const d = document.querySelector('#aaDock'), r = d.getBoundingClientRect(); return !d.hidden && r.width === 230 && Math.round(r.right) === innerWidth && [...d.querySelectorAll('.seg button')].map(b => b.textContent).join() === 'S,M,L,XL,Sand,Parchment,Dark ink,Paper,Auto' && d.innerText.replace(/\s+/g, ' ').trim() === 'Text size S M L XL Theme Sand Parchment Dark ink Paper Auto Saved on this device only'; }));
  check('the note makes room for the panel instead of sitting under it', await ev(() => document.querySelector('#noteP').getBoundingClientRect().right <= document.querySelector('#aaDock').getBoundingClientRect().left + 0.5));
  const strip = await px('#strip');
  for (const [v, want] of [['s', '14px'], ['l', '18px'], ['xl', '20px'], ['m', '16px']]) {
    await P.click(`#aaDock [data-act="fs"][data-v="${v}"]`); await wait(80);
    check(`size ${v.toUpperCase()} sets the note text to ${want}`, (await px('.prose')) === want && (await ev(x => document.querySelector(`#aaDock [data-v="${x}"]`).getAttribute('aria-pressed'), v)) === 'true', await px('.prose'));
  }
  await P.click('#aaDock [data-act="fs"][data-v="l"]'); await wait(80);
  check('the title is the note size plus 6 (24px at L, as in the reference)', (await px('#nTitle')) === '24px' && (await ev(() => getComputedStyle(document.querySelector('#nTitle')).fontWeight)) === '500');
  check('menus and the top strip keep their size', (await px('#strip')) === strip && (await px('#aaDock .seg button')) === '13px');
  check('the picked option is outlined in green', await ev(() => { const s = getComputedStyle(document.querySelector('#aaDock [aria-pressed="true"]')); return parseFloat(s.borderTopWidth) >= 1 && s.borderTopColor === 'rgb(0, 108, 16)' && s.color === 'rgb(0, 108, 16)'; }));   // 1.5px in the stylesheet; a 1x screen draws it as 1px

  for (const th of ['parchment', 'ink', 'paper']) {
    await P.click(`#aaDock [data-act="theme"][data-v="${th}"]`); await wait(80);
    const r1 = await ratio('--text-primary', '--surface-2'), r2 = await ratio('--text-secondary', '--surface-2'), r3 = await ratio('--text-success', '--bg-success'), r4 = await ratio('--text-warning', '--bg-warning'), r5 = await ratio('--on-primary', '--fill-primary'), r6 = await ratio('--text-danger', '--bg-danger'), r7 = await ratio('--text-accent', '--bg-accent');
    check(`${th}: text, secondary text, done, late, missed, tag and button colours pass 4.5:1`, Math.min(r1, r2, r3, r4, r5, r6, r7) >= 4.5, [r1, r2, r3, r4, r5, r6, r7].map(x => x.toFixed(1)).join(' '));
    check(`${th}: theme is applied to the whole page`, (await ev(() => document.documentElement.dataset.theme)) === th);
  }
  const m1 = await ratio('--text-muted', '--surface-2');
  check('caption grey is the reference\'s #878787 (3.5:1 on white: below the 4.5:1 guideline, kept on request)', (await tok(['--text-muted'])) === 'rgb(135, 135, 135)' && m1 > 3.4 && m1 < 3.7, m1.toFixed(2));
  check('Paper sets the note, its title and takeaway in a serif face on white; menus stay sans', await ev(() => ['.prose', '#nTitle', '#nTake'].every(q => /Georgia/.test(getComputedStyle(document.querySelector(q)).fontFamily)) && getComputedStyle(document.querySelector('#main')).backgroundColor === 'rgb(255, 255, 255)' && !/Georgia/.test(getComputedStyle(document.querySelector('#strip')).fontFamily)));
  await P.click('#aaDock [data-act="theme"][data-v="ink"]'); await wait(80);
  check('Dark ink uses the reference\'s dark colours, value for value', (await tok(NAMES)) === DARK, await tok(NAMES));
  check('Dark ink: list on #191919, note on #1F1F1F, browser bar follows', await ev(() => getComputedStyle(document.querySelector('#aaDock')).backgroundColor === 'rgb(25, 25, 25)' && getComputedStyle(document.querySelector('#main')).backgroundColor === 'rgb(31, 31, 31)' && document.querySelector('meta[name="theme-color"]').content === '#1F1F1F'));
  await P.click('#aaDock [data-act="theme"][data-v="auto"]'); await wait(80);
  check('Auto follows a light system', (await ev(() => document.documentElement.dataset.theme)) === 'sand');
  await P.emulateMedia({ colorScheme: 'dark' }); await wait(150);
  check('Auto follows a dark system, without a reload', (await ev(() => document.documentElement.dataset.theme)) === 'ink');
  await P.keyboard.press('Escape'); await wait(100);
  check('Esc closes the panel and the note takes the room back', await ev(() => document.querySelector('#aaDock').hidden && !document.querySelector('#main').classList.contains('aa')));
  await P.click('#strip .s-aa'); await wait(100); await P.click('#strip .s-aa'); await wait(100);
  check('Aa toggles the panel', await ev(() => document.querySelector('#aaDock').hidden));

  check('the choice is kept on this device only, outside the synced data', await ev(() => { const u = JSON.parse(localStorage.getItem('prep-notes-ui-v1')), d = localStorage.getItem('prep-notes-v2'); return u.fs === 'l' && u.theme === 'auto' && !/"theme"|"fs"/.test(d); }));
  await P.reload(); await wait(600);
  check('it survives a reload', (await px('.prose')) === '18px' && (await ev(() => document.documentElement.dataset.theme)) === 'ink');
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 240)); }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
