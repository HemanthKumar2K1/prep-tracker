// Source of vendor/editor.js: the Tiptap editor pieces the app uses, bundled into one local file so the app loads nothing from a CDN.
// Rebuild (in an empty folder):
//   npm i @tiptap/core@3.35.2 @tiptap/pm@3.35.2 @tiptap/starter-kit@3.35.2 @tiptap/extension-image@3.35.2 @tiptap/extension-table@3.35.2 @tiptap/extension-list@3.35.2 @tiptap/extensions@3.35.2 @tiptap/markdown@3.35.2 esbuild@0.28.2
//   npx esbuild editor.entry.js --bundle --minify --format=iife --target=es2020 --legal-comments=none --outfile=editor.js
import { Editor, Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
window.PT = { Editor, Extension, StarterKit, Image, TableKit, TaskList, TaskItem, Placeholder, Markdown, Plugin, PluginKey, Decoration, DecorationSet };
