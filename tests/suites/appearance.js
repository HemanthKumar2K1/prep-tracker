async page => {
  // Aa: text size and theme, and the exact colours of the design reference.
  // Size changes the note only, theme changes the whole app, both stay on this device.
  // On a wide screen Aa opens from the Settings gear in the header as a 264px popover.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
  const ev = (fn, a) => P.evaluate(fn, a), wait = ms => P.waitForTimeout(ms);
  await P.goto(BASE + 'manifest.webmanifest'); await ev(() => { localStorage.clear(); localStorage.setItem('prep-notes-ui-v1', JSON.stringify({ noHabits: 1, v7: 1 })); });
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
    // secondary and caption greys raised to #BCBCBC and #ADADAD for WCAG AA on the selected wash (asked for by the owner)
  const DARK = 'rgb(11, 11, 11) | rgb(25, 25, 25) | rgb(31, 31, 31) | rgb(239, 239, 239) | rgb(188, 188, 188) | rgb(173, 173, 173) | rgb(239, 239, 239) | rgb(25, 25, 25) | rgb(24, 41, 26) | rgb(83, 197, 86) | rgb(16, 161, 34) | rgb(43, 37, 25) | rgb(228, 156, 6) | rgb(64, 32, 32) | rgb(244, 144, 144) | rgb(99, 38, 39) | rgb(220, 60, 61) | rgb(26, 37, 49) | rgb(106, 171, 241)';
  // a theme change fades colours for 0.3s; read the tokens once it has settled
  const setTheme = async th => { await ev(x => { ui.theme = x; applyUi(); }, th); await wait(400); };
  const openAa = async () => { await P.click('#strip [data-act="settings"]'); await wait(150); await P.click('#pop [data-pop="aa"]'); await wait(250); };
  try {
  await P.keyboard.type('Sizes'); await P.keyboard.press('Enter'); await P.keyboard.type('Some text'); await wait(500);
  check('follows the system by default: a light system gives the light look, medium text', (await ev(() => document.documentElement.dataset.theme)) === 'sand' && (await px('.prose')) === '16px' && (await ev(() => ui.theme)) === 'auto');
  check('Sand, the light default: a warm ground, the same greens, reds and blues', (await tok(NAMES)) === 'rgb(227, 217, 207) | rgb(232, 223, 214) | rgb(239, 232, 224) | rgb(26, 26, 26) | rgb(92, 85, 78) | rgb(97, 89, 81) | rgb(25, 25, 25) | rgb(255, 255, 255) | rgb(222, 242, 224) | rgb(0, 108, 16) | rgb(16, 161, 34) | rgb(255, 246, 227) | rgb(137, 89, 2) | rgb(251, 232, 232) | rgb(164, 37, 40) | rgb(244, 194, 194) | rgb(200, 56, 57) | rgb(229, 239, 251) | rgb(23, 87, 172)', await tok(NAMES));
  await setTheme('parchment');
  check('Parchment keeps the reference\'s light colours, value for value', (await tok(NAMES)) === LIGHT, await tok(NAMES));
  await setTheme('night');
  check('Night, the owner\'s dark look: #242A2F ground, #1D2125 chrome, #D3D7DC text, serif note text', (await tok(['--surface-2', '--surface-1', '--text-primary'])) === 'rgb(36, 42, 47) | rgb(29, 33, 37) | rgb(211, 215, 220)' && /Georgia/.test(await ev(() => getComputedStyle(document.querySelector('.prose')).fontFamily)) && (await ev(() => document.querySelector('meta[name="theme-color"]').content)) === '#1D2125', await tok(['--surface-2', '--surface-1', '--text-primary']));
  await setTheme('auto');
  // the strongest edge is .48, not the reference's .4: checkbox edges need 3:1
  check('hairlines and washes are the reference\'s see-through blacks', (await tok(['--border', '--border-strong', '--border-stronger', '--bg-neutral', '--fill-ghost-selected'])) === 'rgba(11, 11, 11, 0.1) | rgba(11, 11, 11, 0.2) | rgba(11, 11, 11, 0.48) | rgba(11, 11, 11, 0.05) | rgba(0, 0, 0, 0.1)', await tok(['--border', '--border-strong', '--border-stronger', '--bg-neutral', '--fill-ghost-selected']));
  check('the system font, as the reference renders', /^ui-sans-serif, system-ui/.test(await ev(() => getComputedStyle(document.body).fontFamily)) && /SF Mono/.test(await ev(() => getComputedStyle(document.documentElement).getPropertyValue('--font-mono'))));
  const heavy = await ev(() => [...new Set([...document.querySelectorAll('#strip *, #side *, #noteP *')].filter(e => !['400', '500'].includes(getComputedStyle(e).fontWeight)).map(e => e.tagName + '.' + e.className + ':' + getComputedStyle(e).fontWeight))].join(' '));
  check('two weights only: regular and 500', heavy === '', heavy);

  const noteBox = await ev(() => JSON.stringify(document.querySelector('#noteP').getBoundingClientRect()));
  await openAa();
  check('Settings → Text size and theme opens a 264px popover under the gear: four sizes, six themes', await ev(() => { const d = document.querySelector('#aaDock'), r = d.getBoundingClientRect(), g = document.querySelector('#strip [data-act="settings"]').getBoundingClientRect(); return !d.hidden && r.width === 264 && Math.round(r.right) === Math.round(g.right) && r.top >= g.bottom && r.top - g.bottom <= 8 && [...d.querySelectorAll('.seg button')].map(b => b.textContent).join() === 'S,M,L,XL,Night,Sand,Parchment,Dark ink,Paper,Auto' && d.innerText.replace(/\s+/g, ' ').trim() === 'Text size S M L XL Theme Night Sand Parchment Dark ink Paper Auto'; }), await ev(() => document.querySelector('#aaDock').innerText.replace(/\s+/g, ' ').trim()));
  check('the popover floats over the page with 12px corners and a shadow; the note stays where it is', await ev(() => { const s = getComputedStyle(document.querySelector('#aaDock')); return s.position === 'fixed' && s.borderTopLeftRadius === '12px' && s.boxShadow !== 'none'; }) && (await ev(() => JSON.stringify(document.querySelector('#noteP').getBoundingClientRect()))) === noteBox);
  const strip = await px('#strip');
  for (const [v, want] of [['s', '14px'], ['l', '18px'], ['xl', '20px'], ['m', '16px']]) {
    await P.click(`#aaDock [data-act="fs"][data-v="${v}"]`); await wait(80);
    check(`size ${v.toUpperCase()} sets the note text to ${want}`, (await px('.prose')) === want && (await ev(x => document.querySelector(`#aaDock [data-v="${x}"]`).getAttribute('aria-pressed'), v)) === 'true', await px('.prose'));
  }
  await P.click('#aaDock [data-act="fs"][data-v="l"]'); await wait(80);
  check('the title is the note size plus 10 (28px at L; asked for by the owner)', (await px('#nTitle')) === '28px' && (await ev(() => getComputedStyle(document.querySelector('#nTitle')).fontWeight)) === '500', await px('#nTitle'));
  check('menus and the top strip keep their size', (await px('#strip')) === strip && (await px('#aaDock .seg button')) === '13px');
  check('the picked option is a grey wash with dark text, like a selected row (asked for by the owner)', await ev(() => { const b = document.querySelector('#aaDock [aria-pressed="true"]'), o = document.querySelector('#aaDock [aria-pressed="false"]'), s = getComputedStyle(b), t = document.createElement('i'); t.style.color = 'var(--fill-ghost-selected)'; document.body.appendChild(t); const wash = getComputedStyle(t).color; t.style.color = 'var(--text-primary)'; const ink = getComputedStyle(t).color; t.remove(); return s.backgroundColor === wash && s.color === ink && getComputedStyle(o).backgroundColor !== wash; }));

  for (const th of ['night', 'sand', 'parchment', 'ink', 'paper']) {
    await P.click(`#aaDock [data-act="theme"][data-v="${th}"]`); await wait(400);
    const r1 = await ratio('--text-primary', '--surface-2'), r2 = await ratio('--text-secondary', '--surface-2'), r3 = await ratio('--text-success', '--bg-success'), r4 = await ratio('--text-warning', '--bg-warning'), r5 = await ratio('--on-primary', '--fill-primary'), r6 = await ratio('--text-danger', '--bg-danger'), r7 = await ratio('--text-accent', '--bg-accent');
    check(`${th}: text, secondary text, done, late, missed, tag and button colours pass 4.5:1`, Math.min(r1, r2, r3, r4, r5, r6, r7) >= 4.5, [r1, r2, r3, r4, r5, r6, r7].map(x => x.toFixed(1)).join(' '));
    check(`${th}: theme is applied to the whole page`, (await ev(() => document.documentElement.dataset.theme)) === th);
  }
  const m1 = await ratio('--text-muted', '--surface-2');
  check('caption grey is the reference\'s #878787 (3.5:1 on white: below the 4.5:1 guideline, kept on request)', (await tok(['--text-muted'])) === 'rgb(135, 135, 135)' && m1 > 3.4 && m1 < 3.7, m1.toFixed(2));
  check('Paper sets the note, its title and takeaway in a serif face on white; menus stay sans', await ev(() => ['.prose', '#nTitle', '#nTake'].every(q => /Georgia/.test(getComputedStyle(document.querySelector(q)).fontFamily)) && getComputedStyle(document.querySelector('#main')).backgroundColor === 'rgb(255, 255, 255)' && !/Georgia/.test(getComputedStyle(document.querySelector('#strip')).fontFamily)));
  await P.click('#aaDock [data-act="theme"][data-v="ink"]'); await wait(400);
  check('Dark ink uses the reference\'s dark colours, value for value', (await tok(NAMES)) === DARK, await tok(NAMES));
  check('Dark ink: list on #191919, note and popover on #1F1F1F, browser bar follows', await ev(() => getComputedStyle(document.querySelector('#side')).backgroundColor === 'rgb(25, 25, 25)' && getComputedStyle(document.querySelector('#aaDock')).backgroundColor === 'rgb(31, 31, 31)' && getComputedStyle(document.querySelector('#main')).backgroundColor === 'rgb(31, 31, 31)' && document.querySelector('meta[name="theme-color"]').content === '#1F1F1F'));
  await P.click('#aaDock [data-act="theme"][data-v="auto"]'); await wait(400);
  check('Auto follows a light system with Sand', (await ev(() => document.documentElement.dataset.theme)) === 'sand');
  await P.emulateMedia({ colorScheme: 'dark' }); await wait(400);
  check('Auto follows a dark system with Night, without a reload', (await ev(() => document.documentElement.dataset.theme)) === 'night');
  await P.keyboard.press('Escape'); await wait(250);
  check('Esc closes the popover and puts focus back on the gear', await ev(() => document.querySelector('#aaDock').hidden && document.activeElement === document.querySelector('#strip [data-act="settings"]')));
  await openAa(); await P.click('.prose'); await wait(250);
  check('a click outside the popover closes it', await ev(() => document.querySelector('#aaDock').hidden));

  check('the choice is kept on this device only, outside the synced data', await ev(() => { const u = JSON.parse(localStorage.getItem('prep-notes-ui-v1')), d = localStorage.getItem('prep-notes-v2'); return u.fs === 'l' && u.theme === 'auto' && !/"theme"|"fs"/.test(d); }));
  await P.reload(); await wait(600);
  check('it survives a reload', (await px('.prose')) === '18px' && (await ev(() => document.documentElement.dataset.theme)) === 'night');
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 240)); }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
