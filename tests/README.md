# UI tests

Browser tests for `index.html`, run with [playwright-cli](https://www.npmjs.com/package/@playwright/cli).
GitHub is faked inside the suites, so nothing is sent anywhere.

```bash
./tests/run.sh               # every suite, against a local server on :8765
./tests/run.sh subtopics     # only suites whose name contains "subtopics"
./tests/run.sh --live        # every suite, against the GitHub Pages site
```

Screenshots land in `/tmp/prep-tracker-shots/`. Each suite is one `async page => {…}` file that
returns `passed/total` and a `PASS`/`FAIL` line per check; the runner prints a summary and exits non-zero on any failure.

## What is covered

| Suite | Covers |
|---|---|
| `data-roundtrip` | GitHub sync between two devices of subtopics, overviews, tags, links, review schedule, images, stars, app name, General Notes; sample never synced; data.json download/import; Markdown export; search; all three themes |
| `github-sync` | Two-device merge of ticks, stars, notes, section edits, conflicts kept as backups, 401 handling, two tabs |
| `github-quick-setup` | Create/reuse a private repo with a token, errors (401/403/public repo), phone layout |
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
| `study-3-panel`, `focus-mode`, `ux-polish`, `sidebar-rail`, `inline-edit`, `bulk-select`, `move-question`, `question-menu`, `revise-screen`, `revise-round` | Core Study, Focus, Revise and editing flows |
