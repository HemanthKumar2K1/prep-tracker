## UI Design System
- Spacing uses an 8px grid; maintain a 2:1 horizontal-to-vertical padding ratio on buttons.
- Heights: `32px` for standard/top-bar controls, `26px` for tags/chips, `28px` for editor toolbar targets, `36px` for collapsed rail items and modal CTAs.
- Icons: single monochrome outline set, `16px` size, `1.75px` stroke (`18px` in collapsed rail/modal dismiss).
- Surface hierarchy: the active editor canvas is always the lightest surface on screen (`24px 28px` padding); avoid nesting more than one bordered container in lists.
- Color: parchment/neutral chrome with teal reserved for active selection states; avoid pink/red borders on non-error elements.

Tokens live in the `Design system v2` block at the end of the `<style>` in `index.html` (`--ds-*` variables).
