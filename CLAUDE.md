## What this app is
Two things only: **notes** (write first, organise second) and **habits** (a strict daily chain). `index.html` holds the markup and styles, `app.js` the logic, `vendor/editor.js` the bundled editor (built from `vendor/editor.entry.js`). `legacy.html` is the old app, kept as it was; do not change it.

## Design: the V6 reference is the spec
The look is taken value for value from the owner's V6 design reference (two HTML files of 14 wide and 13 iPhone screens). Do not restyle by taste; change a value only to match the reference or because the owner asked.

- **Tokens** live in the `:root` block at the top of the `<style>` in `index.html`, under the reference's own names (`--surface-0/1/2`, `--text-primary/secondary/muted`, `--border`, `--border-strong`, `--border-stronger`, `--fill-primary`, `--bg-/--text-/--fill-success`, `-warning`, `-danger`, `-accent`). `html[data-theme="ink"]` holds the reference's dark values; `paper` only swaps the note font to a serif.
- **Colour roles**: green = done and selected option, amber = late, red = missed and destructive, blue = tags and the cursor, black = the main button. A selected list row is a grey wash with dark text, never a colour.
- **Type**: the system font; two weights only, 400 and 500. Wide screen: 13px interface, 12px captions, 16px note text on 1.7, 22px/500 title (note size + 6).
- **Shape**: 0.5px hairlines, 8px corners (12px for dialogs, 4px for chain squares and small boxes), no shadows, no gradients.
- **Icons**: Tabler outline, stroke 2, 16px (paths are in `IC` in `app.js`).
- **Wide screen**: 190px list, strip 8px 12px, rows 5px 8px (26px tall), note column 24px 28px. Today and setup are pages of their own: no strip, no list, no card.
- **Phone** (under 700px): every size is the reference's number times `--u` (1.31px), because the reference draws its phones 224px wide; note text stays 17px. Fields are at least 16px (Safari zooms otherwise) and anything tapped is at least 44px tall.
- The editor stays still while typing: no fading, dimming or blinking status on key presses (asked for by the owner), and typing must not redraw the strip or the list.
- No interactive element inside another (a row with two actions is a plain row holding two buttons).
- **Asked for by the owner, beyond the reference**: the **Sand** theme (warm ground; what Auto gives a light system, Parchment keeps the reference's white); **folder colours** (`FC` in `app.js`, stored by number so new ones go at the end; a folder and all it holds sit on one block of its colour, `--fc`, as a soft 40% tint; only the block you are in shows it in full, with text that reads on it, `--ft`; a folder inside with its own colour is a block within the block); **tag colours** (`D.tagc`, synced); **folders inside folders** (`f.p`); colours are picked from the swatch row at the top of the folder or tag menu; the folder path above a note's title; Tags and Trash at the bottom of the wide list; a short fade on screen changes and a pop on a tick.
- Known trade-off: caption grey `#878787` is 3.6:1 on white, under the 4.5:1 guideline; it is the reference's value and stays unless the owner says otherwise.
