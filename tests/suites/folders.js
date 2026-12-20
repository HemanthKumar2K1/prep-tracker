async page => {
  // Folders on a wide screen: folders inside folders, one colour block per folder, colours picked in the menu,
  // tag colours, the folder path above a note, Tags and Trash at the bottom. Nothing is sent anywhere.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
  const ev = (fn, a) => P.evaluate(fn, a), wait = ms => P.waitForTimeout(ms);
  await P.goto(BASE + 'manifest.webmanifest'); await ev(() => localStorage.clear()); await P.goto(BASE); await wait(500);
  const menuOf = async id => { await P.hover(`.fold[data-id="${id}"]`); await P.click(`.fold[data-id="${id}"] .more`); await wait(120); };
  const L = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const cr = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);

  try {
  await P.keyboard.press('Escape'); await wait(400);
  const ids = await ev(() => {
    const a = addFolder('System design'), b = addFolder('Java'), t = Date.now();
    D.notes.k1 = { id: 'k1', title: 'Kafka, my version', body: 'log', take: '', tags: ['resume'], folder: a, u: t, c: t };
    D.notes.k2 = { id: 'k2', title: 'CAP, plainly', body: 'x', take: '', tags: ['resume', 'weak'], folder: a, u: t, c: t - 1 };
    persist(); document.body.classList.remove('focus'); renderAll(); return { a, b };
  });

  // ---------- colours ----------
  const pal = await ev(() => FC.map(c => [c, inkOn(c)]));
  check('eighteen colours, and the text on each reads at 4.5:1 or better', pal.length === 18 && pal.every(([c, t]) => cr(c, t) >= 4.5), pal.filter(([c, t]) => cr(c, t) < 4.5).join());
  check('the six deep colours take white text, the light ones dark', pal.slice(12).every(x => x[1] === '#FFFFFF') && pal.slice(0, 12).every(x => x[1] === '#1A1A1A'));
  check('a top folder gets a colour by its place', await ev(([a, b]) => fcOf(D.folders[a]) === FC[0] && fcOf(D.folders[b]) === FC[1], [ids.a, ids.b]));
  await menuOf(ids.a);
  check('the folder menu: swatches on top, then Customize, Rename, New folder inside, Delete', (await ev(() => document.querySelector('#pop').innerText.replace(/\s+/g, ' ').trim())) === 'Customize… Rename New folder inside Delete folder' && (await ev(() => document.querySelectorAll('#pop .fc-sw').length === 18 && document.querySelector('#pop').firstElementChild.classList.contains('fc-pick') && document.querySelector('#pop .fc-sw.on').dataset.pop === 's0')));
  await P.click('#pop .fc-sw[data-pop="s14"]'); await wait(150);
  check('a swatch colours the folder block: a soft tint with the list\'s dark text while you are elsewhere', await ev(a => { const g = document.querySelector(`.fold[data-id="${a}"]`).closest('.fg.own'), c = getComputedStyle(g); return D.folders[a].c === 14 && !g.classList.contains('cur') && /^color\(srgb/.test(c.backgroundColor) && c.color === 'rgb(26, 26, 26)'; }, ids.a));
  await ev(() => { location.hash = '#/n/k2'; }); await wait(300);
  check('the block you are in shows its colour in full, with white text on a deep one; the other block stays a tint', await ev(([a, b]) => { const g = document.querySelector(`.fold[data-id="${a}"]`).closest('.fg.own'), c = getComputedStyle(g), o = document.querySelector(`.fold[data-id="${b}"]`).closest('.fg.own'); return g.classList.contains('cur') && c.backgroundColor === 'rgb(79, 122, 132)' && c.color === 'rgb(255, 255, 255)' && !o.classList.contains('cur') && /^color\(srgb/.test(getComputedStyle(o).backgroundColor); }, [ids.a, ids.b]));
  await menuOf(ids.a); await ev(() => { const i = document.querySelector('#pop input[type=color]'); i.value = '#f3e3a0'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(150);
  check('Customize takes any colour; a light one gets dark text', await ev(a => { const c = getComputedStyle(document.querySelector(`.fold[data-id="${a}"]`).closest('.fg.own')); return D.folders[a].c === '#f3e3a0' && document.querySelector('#pop').hidden && c.backgroundColor === 'rgb(243, 227, 160)' && c.color === 'rgb(26, 26, 26)'; }, ids.a));
  check('a colour that is not #rrggbb (it may come from a synced file) is not put on the page', await ev(a => { const was = D.folders[a].c; D.folders[a].c = 'red" data-x="1'; renderAll(); const bad = !!document.querySelector('#side [data-x]'), shown = fcOf(D.folders[a]); D.folders[a].c = was; renderAll(); return !bad && shown === FC[0]; }, ids.a));

  // ---------- folders inside folders ----------
  await menuOf(ids.a); await P.click('#pop [data-pop="sub"]'); await wait(150);
  check('New folder inside asks for a name under its parent', (await ev(() => document.querySelector('#dlg h2').textContent)) === 'New folder in System design');
  await P.fill('#fName', 'Messaging'); await P.click('#dlg button[value="ok"]'); await wait(200);
  const sub = await ev(a => kids(a)[0].id, ids.a);
  await ev(s => { D.notes.k1.folder = s; persist(); renderAll(); }, sub);
  check('the folder inside shows in its parent\'s block, indented, with its note under it', await ev(([a, s]) => { const g = document.querySelector(`.fold[data-id="${a}"]`).closest('.fg'), r = document.querySelector(`.fold[data-id="${s}"]`); return g.contains(r) && !r.closest('.fg').classList.contains('own') && r.style.getPropertyValue('--d') === '1' && [...g.querySelectorAll('.row .t')].map(t => t.textContent).join() === 'System design,Messaging,Kafka, my version,CAP, plainly'; }, [ids.a, sub]));
  check('it takes its parent\'s colour, and the parent counts the notes inside it', await ev(([a, s]) => fcOf(D.folders[s]) === fcOf(D.folders[a]) && document.querySelector(`.fold[data-id="${a}"] .n`).textContent === '2', [ids.a, sub]));
  await menuOf(sub); await P.click('#pop .fc-sw[data-pop="s8"]'); await wait(150);
  check('given its own colour it becomes a block within the block', await ev(s => { const g = document.querySelector(`.fold[data-id="${s}"]`).closest('.fg'); return g.classList.contains('own') && g.style.getPropertyValue('--fc') === '#CDE8B5' && !!g.parentElement.closest('.fg.own'); }, sub));
  await ev(() => { location.hash = '#/n/k1'; }); await wait(300);
  check('with the open note in the inner block, only that block is in full colour', await ev(([a, s]) => { const g = document.querySelector(`.fold[data-id="${s}"]`).closest('.fg'), p = document.querySelector(`.fold[data-id="${a}"]`).closest('.fg'); return g.classList.contains('cur') && getComputedStyle(g).backgroundColor === 'rgb(205, 232, 181)' && !p.classList.contains('cur'); }, [ids.a, sub]));
  await P.click(`.fold[data-id="${ids.a}"] .fold-b`); await wait(150);
  check('closing the parent hides everything under it', await ev(() => [...document.querySelectorAll('#side .fold .t')].map(t => t.textContent).join() === 'System design,Java'));
  await P.click(`.fold[data-id="${ids.a}"] .fold-b`); await wait(150);
  await ev(() => { moveDlg('k2'); }); await wait(150);
  check('Move lists folders by their full path', (await ev(() => [...document.querySelectorAll('#dlg .row')].map(r => r.textContent).join('|'))) === 'Inbox|System design|System design / Messaging|Java|New folder');
  await P.keyboard.press('Escape'); await wait(150);
  check('a folder at the deepest level offers no folder inside; the others do', await ev(a => { let p = a; for (let i = 0; i < MAXD; i++) p = addFolder('L' + i, p); renderAll(); const out = depthOf(D.folders[p]) === MAXD && document.querySelectorAll('#side .fold').length === folders().length; folders().filter(f => /^L\d$/.test(f.name)).forEach(f => { delete D.folders[f.id]; }); renderAll(); return out; }, ids.b));

  // ---------- the path above a note ----------
  await ev(() => { location.hash = '#/n/k1'; }); await wait(300);
  check('a filed note shows its folders above the title, each a link', (await ev(() => document.querySelector('#nPath').innerText.replace(/\s+/g, ' '))) === 'System design / Messaging' && await ev(s => [...document.querySelectorAll('#nPath a')].pop().getAttribute('href') === '#/f/' + s, sub));
  await P.click('#nPath a'); await wait(300);
  check('a link in the path opens that folder, which lists the folder inside it', await ev(a => document.body.dataset.screen === 'list' && listSel.v === a && document.querySelector('#listP .row.sub .t').textContent === 'Messaging', ids.a));
  await ev(() => { D.notes.k9 = { id: 'k9', title: 'Loose', body: 'x', take: '', tags: [], folder: null, u: Date.now(), c: Date.now() }; persist(); location.hash = '#/n/k9'; }); await wait(300);
  check('a note in the Inbox shows no path', await ev(() => getComputedStyle(document.querySelector('#nPath')).display === 'none'));

  // ---------- deleting a folder that holds folders ----------
  await menuOf(ids.a); await P.click('#pop [data-pop="del"]'); await wait(200);
  check('deleting a folder moves the folders inside it up a level', await ev(s => !parentOf(D.folders[s]) && kids(null).map(f => f.name).join() === 'Java,Messaging', sub));
  await P.click('#toast button'); await wait(200);
  check('Undo brings it back with its folders inside', await ev(([a, s]) => D.folders[s].p === a && kids(null).map(f => f.name).join() === 'System design,Java', [ids.a, sub]));

  // ---------- tag colours ----------
  await ev(() => { location.hash = '#/tag/resume'; }); await wait(300);
  await P.click('[data-act="tag-menu"]'); await wait(120);
  check('the tag menu offers the swatches, Customize and Default blue', (await ev(() => document.querySelector('#pop').innerText.replace(/\s+/g, ' ').trim())) === 'Customize… Default blue');
  await P.click('#pop .fc-sw[data-pop="s14"]'); await wait(150);
  await ev(() => { location.hash = '#/n/k2'; }); await wait(300);
  check('a tag colour shows on its chip with readable text; other tags stay blue', await ev(() => { const [a, b] = [...document.querySelectorAll('#nTags .chip:not(.add)')].map(c => getComputedStyle(c)); return a.backgroundColor === 'rgb(79, 122, 132)' && a.color === 'rgb(255, 255, 255)' && b.color === 'rgb(23, 87, 172)'; }));
  await ev(() => { location.hash = '#/tag/resume'; }); await wait(300); await P.click('[data-act="tag-menu"]'); await wait(120); await P.click('#pop [data-pop="none"]'); await wait(150);
  check('Default blue takes the colour off again', await ev(() => tagCol('resume') === '' && D.tagc.resume.c === null));

  // ---------- the bottom of the list, and a reload ----------
  check('Tags and Trash sit at the bottom of the list', await ev(() => { const e = document.querySelector('.side-end'), s = document.querySelector('#side').getBoundingClientRect(); return /Tags/.test(e.innerText) && /Trash/.test(e.innerText) && s.bottom - e.getBoundingClientRect().bottom <= 12; }));
  await P.reload(); await wait(600);
  check('colours and folders inside folders are kept after a reload', await ev(([a, s]) => D.folders[a].c === '#f3e3a0' && D.folders[s].c === 8 && D.folders[s].p === a, [ids.a, sub]));
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 200)); }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
