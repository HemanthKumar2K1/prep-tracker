async page => {
  // Notes on a wide screen: write first (blank page, title → body, Markdown as you type), organise second
  // (Drafts (the Inbox), folders, drag or Move, tags, Trash with undo). Nothing is sent anywhere.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
  const ev = fn => P.evaluate(fn), wait = ms => P.waitForTimeout(ms);
  const listShown = () => ev(() => !document.body.classList.contains('focus') && getComputedStyle(document.querySelector('#side')).visibility === 'visible');
  const note = () => ev(() => { const n = D.notes[cur]; return n ? { id: n.id, title: n.title, take: n.take, body: n.body, tags: n.tags, folder: n.folder, del: n.del } : null; });
  await P.goto(BASE + 'manifest.webmanifest'); await ev(() => localStorage.clear()); await P.goto(BASE); await wait(500);   // storage is set up on a page that does not start the app

  try {
  // ---------- first run ----------
  check('first run asks for habits', await ev(() => document.body.dataset.screen) === 'setup');
  await P.keyboard.press('Escape'); await wait(400);
  check('Esc puts habits off and goes straight to a blank note', await ev(() => document.body.dataset.screen === 'note' && !!cur && D.notes[cur].title === '' && D.notes[cur].body === ''));
  check('cursor is in the title', await ev(() => document.activeElement.id) === 'nTitle');
  check('the list stays open while writing a new note', await listShown());
  check('no dialog is open', !(await ev(() => document.querySelector('#dlg').open)));
  check('placeholder invites writing', (await ev(() => document.querySelector('.prose p').dataset.placeholder)) === "Type '/' for blocks, or Markdown…");

  // ---------- title → Enter → body, Markdown as you type ----------
  await P.keyboard.type('Kafka, my version'); await P.keyboard.press('Enter');
  await P.keyboard.type('Kafka is a log, not a queue.'); await P.keyboard.press('Enter');
  await P.keyboard.type('## Why it scales'); await P.keyboard.press('Enter');
  await P.keyboard.type('- partitions'); await P.keyboard.press('Enter'); await P.keyboard.type('one leader each'); await P.keyboard.press('Enter'); await P.keyboard.press('Enter');
  await P.keyboard.type('```'); await P.keyboard.press('Enter'); await P.keyboard.type('producer.send(topic)');
  check('nothing fades or moves while typing', await ev(() => [...document.querySelectorAll('.prose > *')].every(e => getComputedStyle(e).opacity === '1' && getComputedStyle(e).transitionDuration === '0s') && !document.body.className.includes('typing')));
  await wait(700);
  let n = await note();
  check('Enter in the title moves to the body, nothing leaks into the title', n.title === 'Kafka, my version', n.title);
  check('body is saved as Markdown', n.body === 'Kafka is a log, not a queue.\n\n## Why it scales\n\n- partitions\n- one leader each\n\n```\nproducer.send(topic)\n```', JSON.stringify(n.body));
  check('## becomes a heading, - a list, ``` a code block', await ev(() => !!document.querySelector('.prose h2') && document.querySelectorAll('.prose ul li').length === 2 && !!document.querySelector('.prose pre code')));
  check('status says Saved, beside the tags', (await P.textContent('#nState')) === 'Saved' && await ev(() => { const e = document.querySelector('#nTags .n-state'); return e.textContent === 'Saved' && getComputedStyle(e).display !== 'none' && getComputedStyle(document.querySelector('#nState')).display === 'none'; }));
  await ev(() => { document.querySelector('#strip').firstElementChild.dataset.keep = '1'; window.__blink = 0; new MutationObserver(() => { if (document.querySelector('#nTags .n-state').textContent !== 'Saved') window.__blink++; }).observe(document.querySelector('#nTags'), { subtree: true, childList: true, characterData: true }); });
  await P.keyboard.type(' and more'); await wait(100); await P.keyboard.type(' text'); await wait(700);
  check('Saved stays put while typing: no blinking on each key', (await ev(() => window.__blink)) === 0 && (await P.textContent('#nState')) === 'Saved');
  check('typing in the body redraws neither the top strip nor the list', await ev(() => document.querySelector('#strip').firstElementChild.dataset.keep === '1'));
  await P.fill('#nTake', 'A log that many readers replay at their own pace.'); await wait(600);
  check('takeaway is saved', (await ev(() => JSON.parse(localStorage.getItem('prep-notes-v2')).notes[cur].take)) === 'A log that many readers replay at their own pace.');

  // ---------- survives a reload, and opening a note does not rewrite it ----------
  const before = await ev(() => JSON.stringify(D.notes[cur]));
  await P.reload(); await wait(600);
  check('reload opens the same note', await ev(() => document.body.dataset.screen === 'note' && document.querySelector('#nTitle').value === 'Kafka, my version'));
  check('opening a note leaves its text untouched', (await ev(() => JSON.stringify(D.notes[cur]))) === before);
  check('the list shows it under Drafts', await ev(() => { const r = document.querySelector('#side .sec-b[data-sec="inbox"] .row[data-n]'); return !!r && r.textContent === 'Kafka, my version' && r.classList.contains('sel') && document.querySelector('#side .cap[data-v="inbox"]').textContent.startsWith('Drafts'); }));

  // ---------- new note: Alt+Shift+N, blank page reused, an empty note is not kept ----------
  const kafka = (await note()).id;
  await P.keyboard.press('Alt+Shift+KeyN'); await wait(300);
  const b1 = (await note()).id;
  check('⌥⇧N opens a new blank note, and the list stays open', b1 !== kafka && (await ev(() => document.activeElement.id)) === 'nTitle' && await listShown());
  await P.keyboard.press('Alt+Shift+KeyN'); await wait(300);
  check('a second ⌥⇧N reuses the blank page', (await note()).id === b1 && (await ev(() => live().length)) === 2);
  await P.keyboard.press('Meta+Backslash'); await wait(350);
  const hid = !(await listShown());
  await P.keyboard.press('Meta+Backslash'); await wait(350);
  check('⌘\\ hides the list, and shows it again', hid && await listShown());
  await P.click(`#side .row[data-n="${kafka}"]`); await wait(300);
  check('a note left empty is not kept', await ev(() => live().length) === 1);
  await P.keyboard.press('Alt+Shift+KeyN'); await wait(300); await P.keyboard.press('Enter'); await P.keyboard.type('Just a body line'); await wait(600);
  check('a note with no title is listed by its first line', await ev(() => document.querySelector('#side .row.sel').textContent) === 'Just a body line');
  const second = (await note()).id;

  // ---------- folders: create, move by menu, undo, drag ----------
  if (!(await listShown())) { await P.keyboard.press('Meta+Backslash'); await wait(350); }
  await P.click('[data-act="newfolder"]'); await P.keyboard.type('System design'); await P.keyboard.press('Enter'); await wait(200);
  await P.click('[data-act="newfolder"]'); await P.keyboard.type('Java'); await P.keyboard.press('Enter'); await wait(200);
  const fid = await ev(() => folders().map(f => f.id));
  check('two folders are listed in the order made', (await ev(() => folders().map(f => f.name).join())) === 'System design,Java');
  await P.click(`#side .row[data-n="${kafka}"]`); await wait(250);
  await P.click('#nMenu'); await P.click('#pop [data-sub]'); await wait(250);
  check('Move to slides the menu over to Drafts, the folders and New folder', (await ev(() => [...document.querySelectorAll('#pop .row:not([data-back])')].map(r => r.textContent.trim()).join('|'))) === 'Drafts|System design|Java|New folder' && await ev(() => !!document.querySelector('#pop [data-back]') && !document.querySelector('#dlg').open));
  await P.click(`#pop [data-pop="${fid[0]}"]`); await wait(300);
  check('the note is filed and its folder opens', (await note()).folder === fid[0] && await ev(() => !!document.querySelector('#side .fold.open') && !!document.querySelector('#side .row.in.sel')));
  check('a toast offers Undo', (await ev(() => document.querySelector('#toast').textContent)) === 'Moved to System designUndo');
  await P.click('#toast [data-act="undo"]'); await wait(200);
  check('Undo puts it back in Drafts', (await note()).folder === null);
  await P.dragAndDrop(`#side .row[data-n="${kafka}"]`, `#side .fold[data-id="${fid[0]}"]`); await wait(300);
  check('dragging onto a folder files the note', (await note()).folder === fid[0]);
  await P.dragAndDrop(`#side .row[data-n="${second}"]`, `#side .fold[data-id="${fid[1]}"]`); await wait(300);
  check('folder counts follow', (await ev(() => [...document.querySelectorAll('#side .fold .n')].map(x => x.textContent).join())) === '1,1');
  await P.dragAndDrop(`#side .row[data-n="${second}"]`, '#side .cap[data-drop="inbox"]'); await wait(300);
  check('dragging onto Drafts takes it out again', await ev(() => inFolder(null).length) === 1);
  await P.hover(`#side .fold[data-id="${fid[1]}"]`); await P.click(`#side .fold[data-id="${fid[1]}"] [data-act="folder-menu"]`); await P.click('#pop [data-pop="ren"]'); await P.keyboard.type('Java core'); await P.keyboard.press('Enter'); await wait(200);
  check('a folder can be renamed in place', (await ev(() => folders().map(f => f.name).join())) === 'System design,Java core');
  await P.hover(`#side .fold[data-id="${fid[1]}"]`); await P.click(`#side .fold[data-id="${fid[1]}"] [data-act="folder-menu"]`); await P.click('#pop [data-pop="del"]'); await wait(450);
  check('a folder can be deleted, with Undo', (await ev(() => folders().length)) === 1 && (await ev(() => document.querySelector('#toast').textContent)).includes('Undo'));

  // ---------- tags and the tag view ----------
  await P.click('[data-act="tag-add"]'); await P.keyboard.type('Resume'); await P.keyboard.press('Enter'); await wait(200);
  check('a tag is added in lower case', (await note()).tags.join() === 'resume');
  check('the tag is listed in the sidebar with its count', (await ev(() => { const r = document.querySelector('#side a[href="#/tag/resume"]'); return r && r.closest('.tagrow').textContent; })) === 'resume1');
  await P.click('#side a[href="#/tag/resume"]'); await wait(300);
  check('the tag view lists the note with its takeaway and folder', (await ev(() => document.querySelector('#listP .lrow').textContent)) === 'Kafka, my versionA log that many readers replay at their own pace.System design');
  await P.click('#listP .lrow'); await wait(300);
  await P.hover('#nTags .chip'); await P.click('#nTags .chip .x'); await wait(200);   // the × shows when the pointer is on the tag
  check('a tag can be removed', (await note()).tags.length === 0 && !(await ev(() => !!document.querySelector('#side a[href="#/tag/resume"]'))));

  // ---------- slash menu and tables ----------
  await P.click('.prose'); await P.keyboard.press('Meta+ArrowDown'); await P.keyboard.press('Enter'); await P.keyboard.press('Enter'); await P.keyboard.press('Enter');
  await P.keyboard.type('/'); await wait(150);
  check('typing / opens a menu of blocks, Sketch among them', await ev(() => !document.querySelector('#slash').hidden && document.querySelectorAll('#slash .row').length === 11 && /Sketch/.test(document.querySelector('#slash').textContent)));
  await P.keyboard.type('tab'); await wait(100); await P.keyboard.press('Enter'); await wait(300);
  check('/table inserts a 3 by 3 table', await ev(() => document.querySelectorAll('.prose table tr').length === 3 && document.querySelectorAll('.prose table th').length === 3));
  check('table buttons show while the cursor is in it', !(await ev(() => document.querySelector('#tblBar').hidden)));
  await P.keyboard.type('Topic'); await P.keyboard.press('Tab'); await P.keyboard.type('Why'); await P.click('#tblBar [data-c="addRowAfter"]'); await wait(600);
  check('Add row adds one', await ev(() => document.querySelectorAll('.prose table tr').length) === 4);
  check('the table is stored as a Markdown table', /\| Topic \| Why \|/.test((await note()).body), (await note()).body.slice(-120));

  // ---------- pasted image ----------
  await ev(async () => { const c = document.createElement('canvas'); c.width = 40; c.height = 20; c.getContext('2d').fillRect(0, 0, 40, 20); const blob = await new Promise(r => c.toBlob(r, 'image/png')); ed.commands.focus('end'); await addImage(new File([blob], 'shot.png', { type: 'image/png' })); });
  await wait(700);
  n = await note();
  check('an image is stored once and referenced by id', /!\[image\]\(img:img[a-z0-9]+\)/.test(n.body) && (await ev(() => IMG.size)) === 1, n.body.slice(-60));
  check('the image shows in the note', await ev(() => { const i = document.querySelector('.prose img'); return !!i && i.src.startsWith('data:image/png') && i.naturalWidth === 40; }));
  await P.reload(); await wait(700);
  check('the image is still there after a reload', await ev(() => { const i = document.querySelector('.prose img'); return !!i && i.src.startsWith('data:image/png'); }));

  // ---------- Trash: undo, restore, delete for good ----------
  await P.click('#nMenu'); await P.click('#pop [data-pop="trash"]'); await wait(300);
  check('Move to Trash takes the note out of the list', (await ev(() => live().some(x => x.title === 'Kafka, my version'))) === false);
  await P.click('#toast [data-act="undo"]'); await wait(200);
  check('Undo brings it back', await ev(() => live().some(x => x.title === 'Kafka, my version')));
  await P.dragAndDrop(`#side .row[data-n="${kafka}"]`, '#side a[data-drop="trash"]'); await wait(300);
  await P.click('#side a[href="#/trash"]'); await wait(300);
  check('Trash lists the note with Restore and Delete', (await ev(() => [...document.querySelectorAll('#listP .lrow button')].map(b => b.textContent).join())) === 'Restore,Delete');
  await P.click('#listP [data-act="restore"]'); await wait(450);
  check('Restore returns it to its folder', await ev(() => live().some(x => x.title === 'Kafka, my version' && folderOf(x))));
  await ev(() => { trashNote(live().find(x => x.title === 'Kafka, my version').id); }); await wait(200);
  await P.click('#side a[href="#/trash"]'); await wait(200); await P.click('#listP [data-act="purge"]'); await wait(200);
  check('Delete opens a menu that says it can\'t be undone', await ev(() => !document.querySelector('#pop').hidden && !document.querySelector('#dlg').open && document.querySelector('#pop .m-info').textContent === "Gone from every device. Can't be undone." && document.querySelector('#pop [data-ask]').textContent === 'Delete for good'));
  await P.click('#pop [data-ask]'); await wait(150);
  check('Delete asks once more, in place, before it deletes', await ev(() => !document.querySelector('#pop').hidden && document.querySelector('#pop [data-ask]').textContent === 'Click again to delete' && !Object.values(D.notes).some(y => y.gone)));
  await P.click('#pop [data-ask]'); await wait(450);
  check('deleted for good: only an empty marker is kept', await ev(() => { const x = Object.values(D.notes).find(y => y.gone); return !!x && x.title === undefined && x.body === undefined; }) && (await ev(() => document.querySelector('#listP .empty').textContent)) === 'Trash is empty.');

  // ---------- no leftovers of the old app ----------
  check('only notes and habits are on screen: no Study, Revise, Plans or search', await ev(() => !/Study|Revise|Plans|Interview|Resources|Search/.test(document.body.innerText)));
  } catch (e) { check('suite ran to the end', false, String(e).split('\n')[0].slice(0, 200) + ' | side=' + await ev(() => getComputedStyle(document.querySelector('#side')).display + ' screen=' + document.body.dataset.screen + ' focus=' + document.body.classList.contains('focus'))); }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
  const passed = results.filter(r => r.startsWith('PASS')).length;
  return passed + '/' + results.length + '\n' + results.join('\n');
}
