# UI tests

Browser tests for `index.html`, run with [playwright-cli](https://www.npmjs.com/package/@playwright/cli).
GitHub is faked inside the suites, so nothing is sent anywhere.

```bash
./tests/run.sh               # every suite, against a local server on :8765
./tests/run.sh subtopics     # only suites whose name contains "subtopics"
./tests/run.sh --live        # every suite, against the GitHub Pages site
./tests/run.sh -j 1          # one suite at a time (default: 6 in parallel, each in its own browser; ~2 min for all)
```

Screenshots land in `/tmp/prep-tracker-shots/`. Each suite is one `async page => {…}` file that
returns `passed/total` and a `PASS`/`FAIL` line per check; the runner prints a summary and exits non-zero on any failure.

`run.sh` prepends `classic-layout.js` to every suite except `mobile-app`, so those suites test the classic phone/tablet layout; `mobile-app` tests the app-style mobile view (the default).

## What is covered

| Suite | Covers |
|---|---|
| `data-roundtrip` | GitHub sync between two devices of subtopics, overviews, tags, links, review schedule, images, stars, app name, General Notes; sample never synced; data.json download/import; Markdown export; search; all three themes |
| `github-sync` | Two-device merge of ticks, stars, notes, section edits, conflicts kept as backups, 401 handling, two tabs |
| `github-quick-setup` | Least-privilege setup: links pre-fill a private repo and a fine-grained token (Contents: write only, never the broad `repo` scope); classic `ghp_` tokens refused; app never creates/changes repos; connects and uploads or merges without overwriting; errors (401, repo not visible to token, public repo, read-only token 403, empty repo → README hint); already-connected classic token shows a swap warning that clears once a fine-grained token is saved; phone layout |
| `subtopics` | Add (topic button, ⋯ menu), drag into a subtopic, Move to subtopic…, + add inside, fold, rename, Read-mode headings, delete keeps notes, phone |
| `themes-shortcuts-sample-mobile` | Only NeetCode/Notebook/Notebook dark; old themes migrate; sample chapter switch (never saved, keep a copy, hide); shortcut dialog (change, clash, reset) and keys; phone drill-down; tablet split |
| `accordion-stars-toolbar` | One topic open at a time, note icon, stars, Starred filter, Obsidian-style toolbar (new note/chapter/topic, sort, fold all) |
| `create-and-drag` | Create = new chapter, stays in list, drag chapters and topics across chapters |
| `list-read-mode-folders` | List click opens editor, read-only Read mode, Close read mode, tag filter, chapter folders fold, Read mode button |
| `delete-menus-tag-filters` | Delete only in ⋯ menus with confirm, Study-only delete/reorder, tag filters |
| `notes-power-features` | Drag reorder, full-screen editor, keyboard flow, search highlight, `[[links]]`, pasted images, spaced revision |
| `read-mode`, `read-mode-panel`, `sidebar-topics` | Read mode content and editing, right panel typing, sidebar topic rename/drag/delete |
| `notebook-mode`, `notebook-clean-ui`, `sample-progress-revise-notes` | Track completion off, hidden controls, Revise with notes |
| `theme-notebook`, `theme-notebook-dark` | Colours, contrast (WCAG AA), card colours |
| `display-prefs`, `app-name`, `phone-layout`, `iphone` | Display dialog, rename the app, phone header/strip, iPhone touch |
| `mobile-app` | App-style phone/tablet view: bottom tabs, chapter cards, chapter → note screens, star/filter/tick from list, editing, next, swipe back, FAB create, Read topic, Search, Revise, More (rename, Storage, Settings switch to classic), dark theme, tablet portrait vs landscape |
| `todo` | Plans tab (To do entries): add with Today/Tomorrow/picked date, Overdue/Today/Upcoming/No date/Done groups, tick, edit, ⋯ menu, Clear done, badge, phone tab, per-task sync merge (two devices over fake GitHub), notes left untouched |
| `plans` | Plans page (To-do renamed): kinds To do / Consider / Idea / Someday, `?` `*` `~` prefixes, filter chips with counts, kind sections, Done pill, Change kind and Make it a task menus, thoughts have no due date, Clear done per filter, Alt+N “Add to Plans” box from anywhere (kind + due chips, stays on screen, no Inbox created), old tasks shown as To do, kinds survive reload/merge, phone layout, notes untouched. Mind map view: List / Mind map switch (remembered), four branches with open entries, curved lines (redrawn on resize), fold, + per branch, tap for actions incl. Mark as done, mouse drag to change kind (ghost, drop highlight, Esc cancels, own branch no-op), phone one-column with press-and-hold drag and edge auto-scroll, themes. Board view: a column per kind, sorted cards, tick, tap for actions, + per column, mouse and press-and-hold drag between columns (sideways auto-scroll on phones), wraps on narrow windows. Custom kinds: Kinds dialog (add, rename in place, 9 colors, reorder, delete), duplicate/“To do” names refused, ⋯ on sections/columns/branches, delete asks where entries go (open and done moved), prefixes follow renamed built-ins and become text once deleted, 8-kind limit, unknown kind shows as To do, merge (newest edit per kind), phone dialog fits. Undo: Undo button in the toast and ⌘Z / Ctrl+Z (not while typing), several steps back, covers delete, tick, edit, add, kind change, due date, Clear done, drag, kind add/rename/delete; entries changed since are kept; restored versions win a merge |
| `plans-repeat` | Repeating To do tasks: daily / weekdays / weekly / monthly date rules (year end, 31st in short months, leap year), Repeat chip in the add bar, tick moves to the next date and records it, streak 🔥 and "done X of last N", missed dates roll forward to today (recorded as missed, never overdue, runs once), Skip, stop repeating, edit date moves the anchor, kind change stops it, undo, board and mind map ticks, new day while open, merge keeps rule and history, history cap, phone fit and sheet, notes untouched |
| `live-markdown` | Live Markdown editor: styled copy sits exactly on the text box (position, size, wrapping, scroll, full screen, phone), headings/bold/code/links/lists styled, code blocks and HTML safe, saved text unchanged, Settings switch; note heading scale and no indent under headings |
| `ai-proofread` | AI proofread (fake Anthropic API, real SDK from esm.sh): key setup dialog, key kept only on this device (not in data, settings or the GitHub file), request shape (model, low effort, JSON schema, refusal fallback, `<note>` wrapping), review diff, Keep/Accept, undo, selection-only, note-changed-meanwhile guard, 401/refusal/bad-reply/cancel, remove key, phone |
| `dictation-offline` | Offline voice typing (fake Whisper worker, tone as fake mic): first-tap offer, online fallback remembered, offline + online-engine hint, download progress/cancel/failure (editor and Settings), On-device listening, phrase typed after a pause as 16 kHz audio, commands with Whisper punctuation, mid-sentence casing, silence filler dropped, Stop types the last words and releases the mic, Remove model, nothing in synced data, phone |
| `voice-dictation` | Mic in the note editor (fake speech recognizer): interim vs final words, spacing/capitals, spoken commands (new line, heading, bullet, full stop…), undo, restart after a pause, Stop/Escape/click-away, mic-blocked message, phone |
| `note-links` | Citation-style link badge: counts distinct [[links]] (code ignored, self-links ignored) on list rows, note header, Read view and phone rows; menu lists links, missing ones, Linked from; picking one opens it |
| `menu-icons` | Every popup and phone-sheet menu item has its own icon; subtopic picker marks the current one; No subtopic from a phone sheet; Notebook wording |
| `sync-state-colors` | GitHub save state is easy to see: header button tinted per state (grey/amber/green/red, border + icon + background), larger pulsing dot while saving, green flash after a save, reduced motion, phone home-bar Storage button shows the same state |
| `quick-capture-images` | Quick capture to Inbox (from the menus; Alt+N now adds to Plans) opens a small box, also on Revise and while a note is being edited; Enter or ⌘/Ctrl+Enter saves to an Inbox chapter ("To sort" topic, created once, added after existing chapters; an existing "Inbox" chapter is reused); empty saves are refused, Esc cancels, note-only captures take their first line as title; captures survive reload; existing chapters untouched; listed in Keyboard shortcuts, notebook ⋯ menu and rail + menu. Pasted images: big screenshots stored as WebP (≥ 25% smaller than before, max 1280px), small text screenshots stay PNG, JPEG fallback where WebP can't be encoded, existing images untouched, WebP renders in the note. |
| `theme-polish` | All 3 themes: tinted chapter cards with a 3px colour edge, soft active topic pill (NeetCode emerald 14% + mint), secondary text ≥ 4.5, one editor container, segmented My Notes/Answer, prev/next titles, hover-only topic actions, gear icon, no stuck focus ring, sidebar topic filter + "Show all topics", Settings footer clear on a short window, red Remove buttons, toned-down NeetCode Done; collapsed rail: active badge fill + ring, 12px initials, inset accent pill, + asks New note / New chapter; collapsed topic holding the open note gets a highlight + dot; dark themes: inline code + tag × ≥ 4.5, Settings title + × pinned while scrolling. |
| `ui-review` | Header utilities on the right, soft borders/rings, one active style, sidebar Note/Chapter/⋯/collapse row, topic note counts, pressed ⋯, 920px list width, editor fills panel, plain Auto-saved, Settings (✕, groups, Reset left), phone |
| `study-3-panel`, `focus-mode`, `ux-polish`, `sidebar-rail`, `inline-edit`, `bulk-select`, `move-question`, `question-menu`, `revise-screen`, `revise-round` | Core Study, Focus, Revise and editing flows |
