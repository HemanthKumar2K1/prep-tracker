async page => {
  // Notes editor tables: rows × columns picker (grid, numbers, keyboard), row/column menu inside a table, Tab between cells,
  // align/tidy/delete, undo, autosave + preview, code fences ignored, phone sheet + dialog.
  const BASE = 'http://localhost:8765/';
  const results = [], errors = [];
  const check = (n, ok, info = '') => results.push((ok ? 'PASS ' : 'FAIL ') + n + (info ? ' — ' + info : ''));
  const browser = page.context().browser();
  const NOTE = 'Intro line';
  const mk = async (vp, u, opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: vp }, opts || {})); const P = await ctx.newPage(); P.on('pageerror', e => errors.push(String(e)));
    await P.goto(BASE); await P.evaluate(x => { localStorage.clear(); localStorage.setItem('prep-tracker-ui-v1', JSON.stringify(x)); }, u);
    await P.reload(); await P.waitForTimeout(400);
    await P.evaluate(n => { const it = (id, q, x) => ({ id, q, a: '', tags: [], n: x });
      S.secs.sb = { id: 'sb', name: 'Spring Boot', u: 1, topics: [{ id: 't1', name: 'Overview', items: [it('a', 'A note', n), it('b', 'Other', 'Other note')] }] };
      S.meta.order = ['sb']; S.meta.known = ['sb']; S.dirty = {}; persistLocal(); ui.focusItem = 'a'; saveUi(); go('sec-sb'); }, NOTE);
    await P.waitForTimeout(500); return { ctx, P };
  };
  const TA = 'textarea.fm-text:not([hidden])';
  const val = P => P.inputValue(TA);
  const sel = P => P.evaluate(s => { const t = document.querySelector(s); return t.value.slice(t.selectionStart, t.selectionEnd); }, TA);
  const setCaret = (P, find, off = 0) => P.evaluate(([s, f, o]) => { const t = document.querySelector(s); const i = f === null ? t.value.length : t.value.indexOf(f) + o; t.focus(); t.setSelectionRange(i, i); t.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true })); }, [TA, find, off]);
  const grid = P => P.evaluate(s => { const v = document.querySelector(s).value, L = v.split('\n').filter(l => l.trim().startsWith('|')); return L.length ? { rows: L.length - 1, cols: L[0].split('|').length - 2, lines: L } : null; }, TA);
  const tool = '.fm-tool[data-format="table"]';
  const edit = async P => { if (!(await P.locator(TA).count())) { await P.evaluate(() => { const v = [...document.querySelectorAll('.fm-view')].find(x => !x.hidden && x.offsetParent); if (v) fmEditMode(v.dataset.field); }); await P.waitForTimeout(150); } };
  const setVal = async (P, text) => { await edit(P); await P.evaluate(([s, x]) => { const t = document.querySelector(s); t.focus(); t.value = x; t.dispatchEvent(new Event('input', { bubbles: true })); }, [TA, text]); };
  const pick = async (P, label) => { await P.click(tool); await P.waitForTimeout(150); await P.click(`.popmenu-item:has-text("${label}")`); await P.waitForTimeout(150); };

  try {
  { const { ctx, P } = await mk({ width: 1400, height: 1000 }, { theme: 'notebook', hideProg: true });
    await P.click('#svDetail .fm-view'); await P.waitForTimeout(300); await setCaret(P, null);
    // picker
    check('table tool says it picks rows × columns', (await P.getAttribute(tool, 'title')).includes('rows × columns'));
    await P.click(tool); await P.waitForTimeout(150);
    check('table tool opens the picker (nothing inserted yet)', await P.locator('.tb-pop').isVisible() && (await val(P)) === NOTE);
    check('picker starts at 3 × 3 with 9 cells lit', (await P.textContent('.tb-pop .tb-size')) === '3 × 3' && await P.locator('.tb-pop .tb-cell.on').count() === 9);
    check('picker has an 8 × 8 grid and number fields', await P.locator('.tb-pop .tb-cell').count() === 64 && await P.locator('.tb-pop .tb-rows').count() === 1 && await P.locator('.tb-pop .tb-cols').count() === 1);
    check('editor stays in edit mode while the picker is open', await P.locator(TA).count() === 1);
    const pb = await P.evaluate(() => { const r = document.querySelector('.tb-pop').getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0 && r.top >= 0; });
    check('picker fits on screen', pb);
    await P.hover('.tb-pop .tb-cell[data-tr="4"][data-tc="5"]'); await P.waitForTimeout(80);
    check('hover shows the size (4 × 5) and lights 20 cells', (await P.textContent('.tb-pop .tb-size')) === '4 × 5' && await P.locator('.tb-pop .tb-cell.on').count() === 20 && (await P.inputValue('.tb-pop .tb-rows')) === '4');
    await P.screenshot({ path: '/tmp/prep-tracker-shots/editor-table-picker.png' });
    await P.click('.tb-pop .tb-cell[data-tr="4"][data-tc="5"]'); await P.waitForTimeout(200);
    let g = await grid(P), v = await val(P);
    check('click inserts a 4 × 5 table (header + 3 rows, 5 columns)', g && g.rows === 4 && g.cols === 5, JSON.stringify(g));
    check('blank line between the text and the table', v.startsWith(NOTE + '\n\n| Column 1 '), JSON.stringify(v.slice(0, 40)));
    check('separator row is there and columns line up', /^\| -{3,} \|/.test(g.lines[1]) && new Set(g.lines.map(l => l.length)).size === 1);
    check('first header cell is selected, ready to type', (await sel(P)) === 'Column 1' && !(await P.locator('.tb-pop').count()));
    check('table tool shows "on" with the caret inside the table', await P.locator(tool + '.on').count() === 1);
    // Tab between cells
    await P.keyboard.type('Name'); await P.keyboard.press('Tab');
    check('Tab moves to the next cell and selects it', (await sel(P)) === 'Column 2');
    await P.keyboard.type('Age'); await P.keyboard.press('Shift+Tab');
    check('Shift+Tab goes back a cell', (await sel(P)) === 'Name');
    check('typed headers kept', (await grid(P)).lines[0].includes('Name') && (await grid(P)).lines[0].includes('Age'));
    await setCaret(P, null); await P.evaluate(s => { const t = document.querySelector(s); const L = t.value.split('\n'); const i = t.value.length - 3; t.setSelectionRange(i, i); }, TA);
    await P.keyboard.press('Tab'); await P.waitForTimeout(80);
    check('Tab in the last cell adds a new row', (await grid(P)).rows === 5, JSON.stringify((await grid(P)).rows));
    // saved
    await P.waitForTimeout(300);
    check('table autosaves into the note', await P.evaluate(() => (S.secs.sb.topics[0].items[0].n || '').includes('| Name ')));
    // row / column menu
    await setCaret(P, 'Age', 1); await P.click(tool); await P.waitForTimeout(150);
    check('inside a table the tool opens the row/column menu', await P.locator('.popmenu').isVisible() && await P.locator('.popmenu-item').count() === 12 && !(await P.locator('.tb-pop').count()));
    check('menu lists insert/delete row and column, align, tidy, delete table', (await P.locator('.popmenu').innerText()).match(/Insert row above[\s\S]*Insert column right[\s\S]*Align column center[\s\S]*Delete column[\s\S]*Delete table/) !== null);
    await P.screenshot({ path: '/tmp/prep-tracker-shots/editor-table-menu.png' });
    await P.keyboard.press('Escape'); await P.waitForTimeout(120);
    check('Esc closes the menu, editor keeps focus and caret', await P.locator(TA).count() === 1 && await P.evaluate(s => document.activeElement === document.querySelector(s), TA));
    await setCaret(P, 'Age', 1); await pick(P, 'Insert column right');
    g = await grid(P); check('Insert column right → 6 columns', g.cols === 6, JSON.stringify(g.lines[0]));
    check('new column sits right of Age', /Age +\| +\| Column 3/.test(g.lines[0]), g.lines[0]);
    await setCaret(P, 'Name', 1); await pick(P, 'Insert column left');
    g = await grid(P); check('Insert column left → 7 columns, new one first', g.cols === 7 && /^\| +\| Name/.test(g.lines[0]), g.lines[0]);
    await pick(P, 'Delete column');
    g = await grid(P); check('Delete column → back to 6, Name first', g.cols === 6 && /^\| Name/.test(g.lines[0]), g.lines[0]);
    await setCaret(P, 'Name', 1); await pick(P, 'Insert row above');
    g = await grid(P); check('Insert row above on the header adds a row under it (header stays first)', g.rows === 6 && /^\| Name/.test(g.lines[0]));
    await pick(P, 'Insert row below');
    g = await grid(P); check('Insert row below → one more row', g.rows === 7);
    await pick(P, 'Delete row');
    g = await grid(P); check('Delete row → one fewer row', g.rows === 6);
    await setCaret(P, 'Name', 1); const before = await val(P); await pick(P, 'Delete row');
    check('the header row cannot be deleted (text unchanged)', (await val(P)) === before);
    await setCaret(P, 'Age', 1); await pick(P, 'Align column center');
    g = await grid(P); check('Align column center → :---: under Age', /^\| -+ \| :-+: \|/.test(g.lines[1]), g.lines[1]);
    await pick(P, 'Align column right');
    g = await grid(P); check('Align column right → ---: under Age', /^\| -+ \| -+: \|/.test(g.lines[1]), g.lines[1]);
    await pick(P, 'Delete table');
    check('Delete table removes it all', !(await val(P)).includes('|') && (await val(P)).startsWith(NOTE));
    await P.click('.fm-tool[data-act="fm-undo"]'); await P.waitForTimeout(120);
    check('Undo brings the table back', (await grid(P) || {}).rows === 6);
    // preview
    await P.evaluate(s => document.querySelector(s) && document.querySelector(s).blur(), TA); await P.waitForTimeout(250);
    const pv = await P.evaluate(() => { const t = document.querySelector('#svDetail .fm-view:not([hidden]) table'); return t ? { th: t.querySelectorAll('thead th').length, tr: t.querySelectorAll('tbody tr').length, al: getComputedStyle(t.querySelectorAll('thead th')[1]).textAlign } : null; });
    check('preview renders the table (6 columns, 5 body rows, Age right-aligned)', pv && pv.th === 6 && pv.tr === 5 && pv.al === 'right', JSON.stringify(pv));
    // number fields
    await setVal(P, 'Top'); await setCaret(P, null);
    await P.click(tool); await P.waitForTimeout(120);
    await P.fill('.tb-pop .tb-rows', '12'); await P.fill('.tb-pop .tb-cols', '9');
    check('typing numbers updates the size label', (await P.textContent('.tb-pop .tb-size')) === '12 × 9');
    await P.press('.tb-pop .tb-cols', 'Enter'); await P.waitForTimeout(150);
    g = await grid(P); check('Enter in the number fields inserts 12 × 9 (bigger than the grid)', g && g.rows === 12 && g.cols === 9, JSON.stringify(g && [g.rows, g.cols]));
    // keyboard on the grid
    await setVal(P, 'K'); await setCaret(P, null);
    await P.click(tool); await P.waitForTimeout(120);
    check('grid takes keyboard focus', await P.evaluate(() => document.activeElement.classList.contains('tb-cell')));
    await P.keyboard.press('ArrowRight'); await P.keyboard.press('ArrowDown');
    check('arrow keys grow the selection (4 × 4)', (await P.textContent('.tb-pop .tb-size')) === '4 × 4');
    await P.keyboard.press('Enter'); await P.waitForTimeout(150);
    g = await grid(P); check('Enter inserts the 4 × 4 table', g && g.rows === 4 && g.cols === 4);
    // Escape and outside click cancel
    await setCaret(P, 'K', 1); await P.click(tool); await P.waitForTimeout(120); const v2 = await val(P);
    await P.keyboard.press('Escape'); await P.waitForTimeout(120);
    check('Esc closes the picker without inserting, editor focused', !(await P.locator('.tb-pop').count()) && (await val(P)) === v2 && await P.evaluate(s => document.activeElement === document.querySelector(s), TA));
    await P.click(tool); await P.waitForTimeout(120); await P.mouse.click(5, 500); await P.waitForTimeout(120);
    check('clicking outside closes the picker, nothing inserted', !(await P.locator('.tb-pop').count()) && (await P.inputValue('textarea.fm-text')) === v2);
    // selected text goes into the first cell
    await setVal(P, 'Alpha'); await P.evaluate(s => document.querySelector(s).setSelectionRange(0, 5), TA);
    await P.click(tool); await P.click('.tb-pop .tb-cell[data-tr="2"][data-tc="2"]'); await P.waitForTimeout(120);
    g = await grid(P); check('selected text becomes the first body cell', g && /^\| Alpha /.test(g.lines[2]) && !(await val(P)).startsWith('Alpha'), JSON.stringify(g && g.lines));
    // Tab outside a table is untouched; code fences are not tables
    await setVal(P, '```\n| a | b |\n| --- | --- |\n```\nplain');
    await setCaret(P, '| a', 2);
    check('a table inside a code block is not treated as a table', await P.locator(tool + '.on').count() === 0);
    await P.keyboard.press('Tab'); await P.waitForTimeout(80);
    check('Tab outside a table is not captured (text unchanged)', (await P.evaluate(s => document.querySelector(s) && document.querySelector(s).value, 'textarea.fm-text')) === '```\n| a | b |\n| --- | --- |\n```\nplain');
    // messy table gets lined up
    await setVal(P, 'a|bb|c\n-|-|-\n1|22222|3\n4');
    await setCaret(P, 'bb', 0); await pick(P, 'Line up the columns');
    g = await grid(P); check('Line up the columns tidies a table without outer pipes', g && g.rows === 2 && g.cols === 3 && new Set(g.lines.map(l => l.length)).size === 1, JSON.stringify(g && g.lines));
    check('…and the line "4" after it is left as it was', (await val(P)).endsWith('\n4'));
    check('table tool title switches to edit wording', (await P.getAttribute(tool, 'title')).startsWith('Table: insert or delete'));
    await ctx.close(); }

  // phone: picker in a dialog, row/column actions in the bottom sheet
  { const { ctx, P } = await mk({ width: 390, height: 844 }, { theme: 'notebook', hideProg: true, mobView: false }, { hasTouch: true, isMobile: true });
    await P.evaluate(() => { ui.focus = true; ui.focusItem = 'a'; saveUi(); render(); }); await P.waitForTimeout(300);
    const pv = await P.locator('.fm-view:visible').first(); if (await pv.count()) { await pv.click(); await P.waitForTimeout(250); }
    if (await P.locator(TA).count()) {
      await setCaret(P, null); await P.locator(tool).first().click(); await P.waitForTimeout(200);
      check('phone: picker opens as a dialog', await P.evaluate(() => document.querySelector('#dlg').open && !!document.querySelector('#dlg .tb-in-dlg')));
      check('phone: grid cells are tappable size (≥ 28px)', await P.evaluate(() => document.querySelector('#dlg .tb-cell').getBoundingClientRect().width >= 28));
      check('phone: dialog fits the screen', await P.evaluate(() => { const r = document.querySelector('#dlg .dl').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; }));
      await P.screenshot({ path: '/tmp/prep-tracker-shots/editor-table-phone.png' });
      await P.click('#dlg .tb-cell[data-tr="3"][data-tc="2"]'); await P.waitForTimeout(250);
      const g = await grid(P); check('phone: tap inserts 3 × 2 and closes', g && g.rows === 3 && g.cols === 2 && !(await P.evaluate(() => document.querySelector('#dlg').open)), JSON.stringify(g));
      await setCaret(P, 'Column 1', 2); await P.locator(tool).first().click(); await P.waitForTimeout(200);
      check('phone: inside a table the tool opens the action sheet (12 actions)', await P.locator('#dlg .sheet-action').count() === 12);
      await P.click('#dlg .sheet-action[data-r="tb-rdn"]'); await P.waitForTimeout(200);
      check('phone: Insert row below works from the sheet', (await grid(P) || {}).rows === 4);
    } else check('phone: editor opened', false, 'no textarea');
    await ctx.close(); }

  } catch (e) { check('suite ran to the end', false, String(e).slice(0, 300)); }
  check('no JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  const fails = results.filter(x => x.startsWith('FAIL'));
  return `${results.length - fails.length}/${results.length} passed\n` + results.join('\n');
}
