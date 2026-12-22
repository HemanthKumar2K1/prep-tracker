"use strict";
/* Preparation Tracker: notes and habits. Two things only.
   Data lives in this browser (localStorage + IndexedDB for images) and, when connected, in notes.json of a private GitHub repo. */

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const isMob = () => matchMedia("(max-width:699px)").matches;
const enc = encodeURIComponent;
// Tabler Icons (MIT), outline set: the same icons as the design reference.
const IC = {
  plus: "M12 5l0 14M5 12l14 0",
  folder: "M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2",
  tag: "M6.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M3 6v5.172a2 2 0 0 0 .586 1.414l7.71 7.71a2.41 2.41 0 0 0 3.408 0l5.592 -5.592a2.41 2.41 0 0 0 0 -3.408l-7.71 -7.71a2 2 0 0 0 -1.414 -.586h-5.172a3 3 0 0 0 -3 3",
  trash: "M4 7l16 0M10 11l0 6M14 11l0 6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3",
  chevR: "M9 6l6 6l-6 6",
  chevL: "M15 6l-6 6l6 6",
  chevD: "M6 9l6 6l6 -6",
  chevU: "M6 15l6 -6l6 6",
  headX: "M4 18v-12a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM4 9h16M10 14l2 -2l2 2",
  head: "M4 18v-12a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM4 9h16M10 12l2 2l2 -2",
  check: "M5 12l5 5l10 -10",
  circle: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
  circleCheck: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M9 12l2 2l4 -4",
  clock: "M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0M12 7v5l3 3",
  cloud: "M11 18.004h-4.343c-2.572 -.004 -4.657 -2.011 -4.657 -4.487c0 -2.475 2.085 -4.482 4.657 -4.482c.393 -1.762 1.794 -3.2 3.675 -3.773c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.388 0 2.585 .82 3.138 2.007M15 19l2 2l4 -4",
  cloudOff: "M9.58 5.548c.24 -.11 .492 -.207 .752 -.286c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 .957 -.383 1.824 -1.003 2.454m-2.997 1.033h-11.343c-2.572 -.004 -4.657 -2.011 -4.657 -4.487c0 -2.475 2.085 -4.482 4.657 -4.482c.13 -.582 .37 -1.128 .7 -1.62M3 3l18 18",
  refresh: "M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4",
  dots: "M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
  settings: "M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0",
  sideX: "M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM9 4v16M15 10l-2 2l2 2",
  keyb: "M2 8a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2zM6 10l0 .01M10 10l0 .01M14 10l0 .01M18 10l0 .01M6 14l0 .01M18 14l0 .01M10 14l4 .01",
  side: "M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12M9 4l0 16",
  move: "M3 21v-4a3 3 0 0 1 3 -3h5M8 17l3 -3l-3 -3M3 11v-5a2 2 0 0 1 2 -2h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8",
  compose: "M7 7h-1a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-1M20.385 6.585a2.1 2.1 0 0 0 -2.97 -2.97l-8.415 8.385v3h3l8.385 -8.415zM16 5l3 3",
  pencil: "M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4M13.5 6.5l4 4",
  notes: "M5 5a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -14M9 7l6 0M9 11l6 0M9 15l4 0",
  habits: "M9 11l3 3l8 -8M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9",
  x: "M18 6l-12 12M6 6l12 12",
  list: "M9 6l11 0M9 12l11 0M9 18l11 0M5 6l0 .01M5 12l0 .01M5 18l0 .01",
  code: "M7 8l-4 4l4 4M17 8l4 4l-4 4M14 4l-4 16",
  photo: "M15 8h.01M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3",
  restore: "M3.06 13a9 9 0 1 0 .49 -4.087M3 4.001v5h5M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
  file: "M14 3v4a1 1 0 0 0 1 1h4M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2M9 9l1 0M9 13l6 0M9 17l6 0",
  down: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2M7 11l5 5l5 -5M12 4l0 12",
  pin: "M15 4.5l-4 4l-4 1.5l-1.5 1.5l7 7l1.5 -1.5l1.5 -4l4 -4M9 15l-4.5 4.5M14.5 4l5.5 5.5",
  copy: "M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667zM4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1",
  sort: "M3 9l4 -4l4 4m-4 -4v14M21 15l-4 4l-4 -4m4 4v-14",
  none: "",
  extLink: "M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6M11 13l9 -9M15 4h5v5",
  eye: "M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6",
  eyeOff: "M10.585 10.587a2 2 0 0 0 2.829 2.828M16.681 16.673a8.717 8.717 0 0 1 -4.681 1.327c-3.6 0 -6.6 -2 -9 -6c1.272 -2.12 2.712 -3.678 4.32 -4.674m2.86 -1.146a9.055 9.055 0 0 1 1.82 -.18c3.6 0 6.6 2 9 6c-.666 1.11 -1.379 2.067 -2.138 2.87M3 3l18 18",
  loader: "M12 3a9 9 0 1 0 9 9",
  search: "M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M21 21l-6 -6",
  type: "M4 20l3 0M14 20l7 0M6.9 15l6.9 0M10.2 6.3l5.8 13.7M5 20l6 -16l2 0l7 16",
  pointer: "M7.904 17.563a1.2 1.2 0 0 0 2.228 .308l2.09 -3.093l4.907 4.907a1.067 1.067 0 0 0 1.509 0l.643 -.642a1.067 1.067 0 0 0 0 -1.51l-4.907 -4.907l3.113 -2.09a1.2 1.2 0 0 0 -.309 -2.228l-13.582 -3.904l3.904 13.563z",
  square: "M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z",
  letterT: "M6 4l12 0M12 4l0 16",
  eraser: "M19 20h-10.5l-4.21 -4.3a1 1 0 0 1 0 -1.41l10 -10a1 1 0 0 1 1.41 0l5 5a1 1 0 0 1 0 1.41l-9.2 9.3M18 13.3l-6.3 -6.3",
  undo: "M9 14l-4 -4l4 -4M5 10h11a4 4 0 1 1 0 8h-1",
  redo: "M15 14l4 -4l-4 -4M19 10h-11a4 4 0 1 0 0 8h1",
  sketch: "M3 19c3.333 -2 5 -4 5 -6c0 -3 -1 -3 -2 -3s-2.032 1.085 -2 3c.034 2.048 1.658 2.877 2.5 4c1.5 2 2.5 2.5 3.5 1c.667 -1 1.167 -1.833 1.5 -2.5c1 2.333 2.333 3.5 4 3.5h2.5M20 17v-12c0 -1.1 -.9 -2 -2 -2s-2 .9 -2 2v12l2 2l2 -2zM16 7h4"
};
const I = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

/* ---------- motion: things fold, close and leave smoothly; never while typing; off when the system asks for less motion ---------- */
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches, EASE = "cubic-bezier(.2,.7,.2,1)";
const boxOf = el => { const s = getComputedStyle(el); return { height: el.offsetHeight + "px", paddingTop: s.paddingTop, paddingBottom: s.paddingBottom, marginTop: s.marginTop, marginBottom: s.marginBottom, opacity: 1 }; };
const NONE = { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", marginBottom: "0px", opacity: 0 };
// a block that has just appeared grows from nothing
function slideOpen(el) { if (!el || calm()) return; const to = boxOf(el); el.style.overflow = "hidden"; el.animate([NONE, to], { duration: 200, easing: EASE }).onfinish = () => { el.style.overflow = ""; }; }
// a block shrinks to nothing, then "done" changes the data and redraws
function slideShut(el, done) {
  if (!el || calm() || !el.offsetParent) return done(); let ok = false; const fin = () => { if (!ok) { ok = true; done(); } };
  el.style.overflow = "hidden"; el.style.pointerEvents = "none"; el.animate([boxOf(el), NONE], { duration: 170, easing: EASE, fill: "forwards" }).onfinish = fin; setTimeout(fin, 300);
}
// a chevron turns as its section opens or closes
const spin = (btn, open) => { const ic = btn && btn.querySelector(".ic"); if (ic && !calm()) ic.animate([{ transform: `rotate(${open ? 0 : 90}deg)` }, { transform: `rotate(${open ? 90 : 0}deg)` }], { duration: 180, easing: EASE, fill: "forwards" }); };

/* ---------- state ---------- */
const LS = "prep-notes-v2", LSUI = "prep-notes-ui-v1", LSSY = "prep-notes-synced-v1";
const OLD = "prep-tracker-v1", OLDB = "prep-tracker-built-v1", GHK = "prep-tracker-github-v1";
let D = { v: 2, notes: {}, folders: {}, habits: null, days: {}, tagc: {} };   // tagc: a colour per tag, { tag: { c, u } }
let ui = Object.assign({ theme: "auto", fs: "m", open: {}, seen: "", last: "", noHabits: 0, ack: "" }, lsGet(LSUI, {}));
if (!ui.v6) { ui.v6 = 1; if (ui.theme === "parchment") ui.theme = "auto"; }   // once: the old default becomes "follow the system"
if (!ui.v7) { ui.v7 = 1; ui.theme = "night"; }   // once: the owner asked for the Night look
let SY = lsGet(LSSY, {});     // note id → the "u" it had when last synced; tells a both-sides edit from a plain newer copy
let rev = 0;                  // counts local changes, so a save that finishes late knows more is waiting
let screen = "home", drawn = false, cur = null, listSel = null, setupMode = null, focusTitle = false;
const saveUi = () => lsSet(LSUI, ui);
// a phone keeps its own text size and theme in ui.m (asked for by the owner); a wide screen keeps ui.theme and ui.fs as before
const pref = k => isMob() ? (ui.m || (ui.m = { theme: ui.theme, fs: ui.fs }))[k] : ui[k];
const setPref = (k, v) => { if (isMob()) { pref(k); ui.m[k] = v; } else ui[k] = v; saveUi(); };
let persistT = null, savedAt = 0, saveFail = false;   // savedAt: when this page last wrote the notes to the browser (shown in the sync popover)
function persist() { rev++; clearTimeout(persistT); persistT = null; if (lsSet(LS, D)) { savedAt = Date.now(); saveFail = false; } else { saveFail = true; toast("This browser's storage is full. Connect sync or free some space."); } scheduleSync(2500); }
function persistSoon() { rev++; clearTimeout(persistT); persistT = setTimeout(persist, 400); }

/* ---------- time: a day runs 03:00 to 03:00, so a late night still counts ---------- */
const DAY_H = 3, pad = n => String(n).padStart(2, "0");
const keyOf = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = () => keyOf(new Date(Date.now() - DAY_H * 36e5));
const dateOf = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
const dayLabel = k => dateOf(k).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const hhmm = ts => { const d = new Date(Math.abs(ts)); return d.getHours() + ":" + pad(d.getMinutes()); };
const mins = s => { const [h, m] = String(s).split(":").map(Number); return (h < DAY_H ? h + 24 : h) * 60 + (m || 0); };
const short = t => String(t || "").replace(/^0(\d)/, "$1");   // 09:00 → 9:00
const NUM = ["no", "one", "two", "three", "four"];
// When a note was last touched, short: a time today, a weekday this week, else a date.
const when = ts => { const d = new Date(ts), n = new Date(), days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return days <= 0 ? d.getHours() + ":" + pad(d.getMinutes()) : days < 7 ? d.toLocaleDateString("en-GB", { weekday: "short" }) : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }); };
const nowMins = () => { const n = new Date(); return mins(n.getHours() + ":" + n.getMinutes()); };

/* ---------- notes ---------- */
const live = () => Object.values(D.notes).filter(n => !n.del);
// soft colours for folders and tags; stored by number, so new ones go at the end
const FC = ["#F4D7A1", "#BFE3C6", "#BBD8F2", "#D6CDF2", "#B5E3DD", "#E4DCB4", "#F7C9B0", "#F3E3A0", "#CDE8B5", "#A9DDEA", "#C9D3F5", "#D9D9D9",
  "#8E566A", "#9C5E5E", "#4F7A84", "#58749A", "#5C7D5E", "#75669A"];   // six deeper, muted ones: white text reads on each at 4.5:1 or better
// a palette number, or a colour of the owner's own; anything else (it may come from a synced file) falls back to the first
const colOf = c => typeof c === "string" ? (/^#[0-9a-f]{6}$/i.test(c) ? c : FC[0]) : FC[c % FC.length] || FC[0];
const AUTO = 6;   // a top folder with no colour of its own cycles through the first six
const MAXD = 6;   // folders nest this deep (a top folder is 0)
// Text on a colour: dark on a light one, light on a deep one (--ft goes with --fc everywhere).
const inkOn = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ""); if (!m) return "#1A1A1A"; const [r, g, b] = [0, 2, 4].map(i => { const v = parseInt(m[1].slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.183 ? "#1A1A1A" : "#FFFFFF"; };   // white only where it reaches 4.5:1
const fcCss = c => `--fc:${c};--ft:${inkOn(c)}`;
// A folder may sit inside another (f.p). One without a colour of its own takes its parent's; a top folder takes one by its place.
const parentOf = f => (f.p && D.folders[f.p] && !D.folders[f.p].del && f.p !== f.id ? f.p : null);
const kids = id => folders().filter(f => parentOf(f) === id);
const tree = (id = null, d = 0, out = []) => { if (d < 8) kids(id).forEach(f => { out.push({ f, d }); tree(f.id, d + 1, out); }); return out; };
const under = id => tree(id).reduce((n, x) => n + inFolder(x.f.id).length, inFolder(id).length);
const depthOf = f => { let d = 0; for (let p = parentOf(f); p && d < 9; p = parentOf(D.folders[p])) d++; return d; };
const pathOf = f => { const out = [f.name]; for (let p = parentOf(f), i = 0; p && i < 8; p = parentOf(D.folders[p]), i++) out.unshift(D.folders[p].name); return out.join(" / "); };
const fcOf = (f, i = 0) => f.c != null ? colOf(f.c) : parentOf(f) && i < 8 ? fcOf(D.folders[parentOf(f)], i + 1) : colOf(Math.max(0, kids(null).indexOf(f)) % AUTO);
const tagCol = t => { const x = (D.tagc || {})[t]; return x && x.c != null ? colOf(x.c) : ""; };
const pickCol = r => /^s\d+$/.test(r || "") ? +r.slice(1) : /^#[0-9a-f]{6}$/i.test(r || "") ? r : null;
const folders = () => Object.values(D.folders).filter(f => !f.del).sort((a, b) => (a.o || 0) - (b.o || 0));
const folderOf = n => (n.folder && D.folders[n.folder] && !D.folders[n.folder].del ? n.folder : null);
// how note lists are ordered (this device): newest first by default, or last edited, or by title
const sortBy = l => { const s = ui.sort || "created"; return l.sort(s === "az" ? (a, b) => titleOf(a).localeCompare(titleOf(b), undefined, { numeric: true }) : s === "edited" ? (a, b) => b.u - a.u : (a, b) => b.c - a.c); };
const inFolder = f => sortBy(live().filter(n => folderOf(n) === f));
const pinned = () => live().filter(n => n.pin).sort((a, b) => a.pin - b.pin);   // in the order they were pinned
const words = n => (plain(n.body).replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/[#>*_`~|[\]()-]+/g, " ").match(/\S+/g) || []).length;
const noteInfo = n => `Edited ${when(n.u)} · ${words(n)} word${words(n) === 1 ? "" : "s"} · created ${new Date(n.c).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
function togglePin(id) { const n = D.notes[id]; if (!n) return; if (n.pin) delete n.pin; else n.pin = Date.now(); touch(n); persist(); renderAll(); toast(n.pin ? "Pinned to the top of the list" : "Unpinned"); }
function dupNote(id) {
  const n = D.notes[id]; if (!n) return; flushEdit(); const t = Date.now(), c = Object.assign({}, n, { id: newId("n"), title: titleOf(n) + " (copy)", c: t, u: t, del: 0 }); delete c.pin; delete c.gone;
  D.notes[c.id] = c; persist(); go("#/n/" + c.id); toast("Duplicated");
}
function downloadMd(n) {
  flushEdit(); const md = `# ${titleOf(n)}\n\n${(n.take || "").trim() ? "> " + n.take.trim() + "\n\n" : ""}${(n.tags || []).length ? n.tags.map(t => "#" + t).join(" ") + "\n\n" : ""}${n.body || ""}\n`;
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" })); a.download = (titleOf(n).replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 60) || "note") + ".md";
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function renameTag(a, b) {
  if (!b || a === b) return; const t = Date.now();
  live().forEach(n => { if ((n.tags || []).includes(a)) { n.tags = [...new Set(n.tags.map(x => (x === a ? b : x)))]; n.u = t; } });
  if (!D.tagc) D.tagc = {}; if (D.tagc[a] && D.tagc[a].c != null) { if (!D.tagc[b] || D.tagc[b].c == null) D.tagc[b] = { c: D.tagc[a].c, u: t }; D.tagc[a] = { c: null, u: t }; }
  persist(); if (screen === "list" && listSel && listSel.t === "tag" && listSel.v === a) go("#/tag/" + enc(b)); else renderAll(); if (cur && D.notes[cur]) renderTags(); toast("Renamed to " + b);
}
function deleteTag(a) {
  const t = Date.now(), had = live().filter(n => (n.tags || []).includes(a)); had.forEach(n => { n.tags = n.tags.filter(x => x !== a); n.u = t; });
  persist(); if (screen === "list" && listSel && listSel.t === "tag" && listSel.v === a) go(""); else renderAll(); if (cur && D.notes[cur]) renderTags();
  toast(`Tag removed from ${had.length} note${had.length === 1 ? "" : "s"}`, () => { const u = Date.now(); had.forEach(n => { if (!n.tags.includes(a)) n.tags.push(a); n.u = u; }); persist(); renderAll(); if (cur && D.notes[cur]) renderTags(); });
}
const blank = n => !(n.title || "").trim() && !(n.take || "").trim() && !(n.body || "").trim();
// Lines that carry words: blank lines, code fences and table rules do not count.
// a sketch block is drawing data (JSON), not writing: it is left out of word and line counts, titles and search
const SK_MD = /```sketch\n[\s\S]*?\n```/g, plain = b => String(b || "").replace(SK_MD, " ");
const lineCount = b => plain(b).split("\n").filter(l => !/^(\s|&nbsp;|```.*|[|:\s-]+)*$/.test(l)).length;
function firstLine(b) {
  for (const l of plain(b).split("\n")) {
    if (/^\s*(```|\|?\s*:?-{2,})/.test(l) || /^(\s|&nbsp;)*$/.test(l)) continue;
    const t = l.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^\s*(#{1,6}\s+|>\s*|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)/, "").replace(/[*_`~|\\]/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
    if (t) return t.slice(0, 80);
  }
  return "";
}
const titleOf = n => (n.title || "").trim() || firstLine(n.body) || "Untitled";
const tagCounts = () => { const m = new Map(); live().forEach(n => (n.tags || []).forEach(t => m.set(t, (m.get(t) || 0) + 1))); return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])); };
const cleanTag = s => String(s || "").trim().replace(/^#+/, "").toLowerCase().replace(/\s+/g, "-").replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, 30);
const touch = n => { n.u = Date.now(); };

function newNote(fid) {   // fid: start the note inside that folder
  flushEdit(); fid = fid && D.folders[fid] && !D.folders[fid].del ? fid : null;
  let n = live().find(blank);
  if (!n) { const t = Date.now(); n = { id: newId("n"), title: "", take: "", body: "", tags: [], folder: fid, c: t, u: t, del: 0 }; D.notes[n.id] = n; persist(); }
  else if ((folderOf(n) || null) !== fid) { n.folder = fid; persist(); }
  if (fid) { for (let f = fid, i = 0; f && i < 9; f = parentOf(D.folders[f]), i++) ui.open[f] = 1; saveUi(); }   // open the folder so the new note shows in it
  focusTitle = true;   // the list stays open (asked for by the owner); ⌘\ still hides it
 go("#/n/" + n.id);
}
// A note left with nothing in it is not kept.
function leaveNote(next) {
  if (!cur || cur === next) return;
  flushEdit(); const n = D.notes[cur];
  if (n && !n.del && blank(n)) { if (SY[cur] === undefined) delete D.notes[cur]; else { n.del = Date.now(); n.gone = 1; touch(n); } persist(); }
  cur = null;
}
function moveNote(id, f) {
  const n = D.notes[id]; if (!n) return; const was = n.folder || null; if (folderOf(n) === f) return;
  n.folder = f; touch(n); if (f) ui.open[f] = 1; saveUi(); persist(); renderAll();
  toast("Moved to " + (f ? D.folders[f].name : "Drafts"), () => { n.folder = was; touch(n); persist(); renderAll(); });
}
function trashNote(id) {   // the note's row folds away first
  const r = $(`#side [data-n="${id}"]`), l = $(`#listP .lrow[href="#/n/${id}"]`);
  slideShut((r && (r.closest(".sw") || r)) || l, () => trashNow(id));
}
function trashNow(id) {
  const n = D.notes[id]; if (!n || n.del) return;
  if (id === cur) flushEdit();
  n.del = Date.now(); touch(n); persist();
  if (id === cur) { cur = null; go(isMob() ? "" : "#/"); route(); } else renderAll();
  toast("Moved to Trash", () => { n.del = 0; delete n.gone; touch(n); persist(); renderAll(); });
}
function purgeOld() {
  const lim = Date.now() - 30 * 864e5; let ch = false;
  Object.values(D.notes).forEach(n => { if (n.del && !n.gone && n.del < lim) { stub(n); ch = true; } });
  if (ch) persist();
}
// A note deleted for good keeps only its id and dates, so other devices learn it is gone.
function stub(n) { const t = Date.now(); D.notes[n.id] = { id: n.id, del: n.del || t, u: t, gone: 1, c: n.c || t }; }

/* ---------- habits ----------
   habits = { list: [{ id, name, by, where, min, auto, from }], start, base: { r, b }, m21, u }
   days[key] = { t: { habitId: time ticked, or minus the time it was unticked }, w: lines written that day, u } */
const hlist = day => ((D.habits && D.habits.list) || []).filter(h => !h.from || h.from <= day);
const ticked = (day, id) => (((D.days[day] || {}).t || {})[id] || 0) > 0;
const complete = day => { const l = hlist(day); return l.length > 0 && l.every(h => ticked(day, h.id)); };
const target = d => (d <= 21 ? 21 : d <= 66 ? 66 : d <= 90 ? 90 : Math.ceil(d / 30) * 30);
const isLate = h => !!h.by && nowMins() > mins(h.by);
// The chain is worked out from the ticks alone, so it is the same on every device once they have synced.
// One missed day is marked and the chain holds; two missed days in a row restart it.
function chain() {
  const h = D.habits, td = today(); if (!h || !h.list || !h.list.length) return null;
  let marks = [], miss = 0, broken = false, restarts = (h.base && h.base.r) || 0, best = (h.base && h.base.b) || 0, start = h.start || td;
  for (let d = start, i = 0; d < td && i < 4000; d = addDays(d, 1), i++) {
    const c = complete(d);
    if (broken) { if (c) { broken = false; marks = ["done"]; miss = 0; } continue; }
    if (c) { marks.push("done"); miss = 0; }
    else if (++miss >= 2) { best = Math.max(best, marks.length + 1); restarts++; broken = true; marks = []; }
    else marks.push("miss");
  }
  if (broken) marks = [];
  const day = marks.length + 1;
  return { day, marks, restarts, best: Math.max(best, day), target: target(day), restarted: broken, missed: marks[marks.length - 1] === "miss", free: day === 1 };
}
const dayRec = () => { const k = today(); return D.days[k] || (D.days[k] = { t: {}, w: 0, u: 0 }); };
function tick(id) {
  const td = today(), h = hlist(td).find(x => x.id === id); if (!h) return;
  const d = dayRec(), on = !(d.t[id] > 0), t = Date.now();
  d.t[id] = on ? t : -t; d.u = t; if (on && navigator.vibrate) { try { navigator.vibrate(10); } catch (e) {} }
  afterTick(on); persist(); renderAll();
}
function afterTick(on) {
  const td = today(); if (!on || !complete(td)) return;
  const c = chain(), h = D.habits;
  justDone = td;
  if (c.day >= 21 && h.m21 !== c.day - c.marks.length + "@" + (h.start || "")) {
    // once per chain: a note to look back on the first 21 days
    const key = c.day - c.marks.length + "@" + (h.start || ""), t = Date.now();
    if (c.day === 21) { h.m21 = key; h.u = t; const n = { id: newId("n"), title: "21 days: what changed", take: "", body: "What got easier?\n\nWhat still takes effort?\n\nWhat will I keep for the next " + (target(22) - 21) + " days?\n", tags: [], folder: null, c: t, u: t, del: 0 }; D.notes[n.id] = n; toast("21 days. A note is waiting in Drafts."); }
  }
}
let justDone = "";
// Lines typed into notes today; a habit set to tick itself does so when its number is reached.
function wrote(delta) {
  if (delta <= 0 || !D.habits) return; const d = dayRec(), t = Date.now(); d.w = (d.w || 0) + delta; d.u = t;
  let hit = false;
  hlist(today()).forEach(h => { if (h.auto > 0 && d.t[h.id] === undefined && d.w >= h.auto) { d.t[h.id] = t; hit = true; afterTick(true); toast(h.name + " · ticked"); } });
  if (hit) { renderStrip(); renderBar(); }
}
function gateDue() {
  const td = today(); if (!D.habits) return false;
  if (ui.seen !== td) return true;
  const hr = new Date().getHours();
  return (hr >= 20 || hr < DAY_H) && hlist(td).some(h => !ticked(td, h.id));
}
async function editHabits() {
  const c = chain();
  if (c && !c.free && !c.restarted) {
    const r = await dlg(`<form method="dialog"><h2>Edit habits and restart</h2><p>You're on day ${c.day}. Changing the list restarts the chain at day 1 and adds one restart.</p><div class="acts"><button class="btn pri big" value="">Keep my chain</button><button class="btn danger big" value="edit">Edit and restart</button></div></form>`);
    if (r !== "edit") return; setupMode = { cost: true };
  } else setupMode = { cost: false };
  go("#/setup");
}
// "9:00" or "21:30" → "09:00" / "21:30"; anything else is not a time
const clock = v => { const m = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/.exec(String(v).trim()); return m ? pad(+m[1]) + ":" + m[2] : null; };
function saveSetup() {
  const td = today(), old = (D.habits && D.habits.list) || [], rows = $$("#setupP .su-row").map((r, i) => {
    const v = c => ($("." + c, r).value || "").trim(), auto = Math.min(99, +(/^(\d{1,2})\s*lines?\b/i.exec(v("mn")) || [])[1] || 0);
    return { id: (old[i] && old[i].id) || newId("h"), name: v("nm"), by: v("by"), where: v("wh"), min: v("mn"), auto, from: td };
  }).filter(h => h.name);
  if (!rows.length) { $("#suErr").textContent = "Add at least one habit."; $("#setupP .nm").focus(); return; }
  for (const h of rows) { if (!h.by) continue; const t = clock(h.by); if (!t) { $("#suErr").textContent = "Write the time like 9:00 or 21:30."; return; } h.by = t; }
  const c = chain(), first = !D.habits;
  D.habits = { list: rows, start: td, base: { r: ((c && c.restarts) || 0) + (setupMode && setupMode.cost ? 1 : 0), b: (c && !c.restarted ? c.best : (c && c.best) || 0) }, m21: "", u: Date.now() };
  ui.noHabits = 0; ui.seen = td; ui.ack = td; saveUi(); setupMode = null; persist();
  go(first ? "" : "#/today"); if (first) route();
}
async function addFourth() {
  const r = await dlg(`<form method="dialog"><h2>Add a 4th habit</h2><p>It starts tomorrow, so today and your chain stay as they are.</p><label>Habit<input id="h4n" type="text" autocomplete="off" placeholder="Read for 20 minutes"></label><label>By<input id="h4b" type="time"></label><label>Bad-day minimum<input id="h4m" type="text" autocomplete="off" placeholder="5 pages"></label><div class="acts"><button class="btn big" value="">Cancel</button><button class="btn pri big" value="add">Add habit</button></div></form>`, "", d => ({ n: $("#h4n", d).value.trim(), b: $("#h4b", d).value, m: $("#h4m", d).value.trim() }));
  if (!r || r.value !== "add" || !r.data.n) return;
  D.habits.list.push({ id: newId("h"), name: r.data.n, by: r.data.b, where: "", min: r.data.m, auto: 0, from: addDays(today(), 1) }); D.habits.u = Date.now(); persist(); renderAll();
  toast("Added. It starts tomorrow.");
}

/* ---------- old app → folders and notes (ids are fixed, so two devices migrating the same data make the same notes) ---------- */
function migrateFrom(o) {
  const built = (o && o.defaults) || { secs: [] }, meta = (o && o.meta) || {}, secs = (o && o.secs) || {}, bs = Array.isArray(built.secs) ? built.secs : [];
  const DEF = Object.fromEntries(bs.map(s => [s.id, s]));
  let order = Array.isArray(meta.order) ? meta.order.slice() : bs.map(s => s.id);
  if (Array.isArray(meta.order)) bs.forEach(s => { if (!(meta.known || []).includes(s.id) && !order.includes(s.id)) order.push(s.id); });
  let made = 0;
  order.filter(id => secs[id] || DEF[id]).forEach((sid, si) => {
    const s = secs[sid] || DEF[sid]; if (!s || !Array.isArray(s.topics) || s.sample) return;
    const defItems = new Set(); ((DEF[sid] || {}).topics || []).forEach(t => (t.items || []).forEach(i => defItems.add(i.id)));
    const base = s.u || 1, fid = "mf_" + sid, out = [];
    const withNotes = s.topics.filter(t => (t.items || []).some(i => (i.n || "").trim())).length;
    s.topics.forEach(t => {
      const ttag = withNotes > 1 ? cleanTag(t.name) : "";
      if ((t.n || "").trim()) out.push({ id: "mo_" + t.id, title: t.name + ": overview", body: t.n.trim(), tags: ttag ? [ttag] : [] });
      (t.items || []).forEach(i => {
        const n = (i.n || "").trim(), own = !defItems.has(i.id), a = (i.a || "").trim();
        if (!n && !(own && a)) return;
        const parts = [n, own && a ? (n ? "## Answer\n\n" : "") + a : "", n && (i.deep || "").trim() ? "## Deep dive\n\n" + i.deep.trim() : "", n && (i.f || "").trim() ? "## Follow-ups\n\n" + i.f.trim() : ""].filter(Boolean);
        const tags = [...new Set([...(Array.isArray(i.tags) ? i.tags : []).map(cleanTag), ttag, meta.rev && meta.rev[i.id] ? "starred" : ""].filter(Boolean))];
        out.push({ id: "m_" + i.id, title: String(i.q || "").trim(), body: parts.join("\n\n"), tags });
      });
    });
    if (!out.length) return;
    if (!D.folders[fid]) D.folders[fid] = { id: fid, name: s.name || "Chapter", o: si, u: base, del: 0 };
    out.forEach((n, k) => { if (!D.notes[n.id]) { D.notes[n.id] = Object.assign({ take: "", folder: fid, c: base - k, u: base, del: 0 }, n); made++; } });
    Object.entries(s.imgs || {}).forEach(([id, d]) => { if (!IMG.has(id) && typeof d === "string") { IMG.set(id, { id, d, up: 0 }); idbPut({ id, d, up: 0 }); } });
  });
  if ((meta.notes || "").trim() && !D.notes.m_general) { D.notes.m_general = { id: "m_general", title: "General notes", take: "", body: meta.notes.trim(), tags: [], folder: null, c: meta.notesU || 1, u: meta.notesU || 1, del: 0 }; made++; }
  D.mig = 1; return made;
}
function download(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
async function firstRun() {
  const old = lsGet(OLD, null), built = lsGet(OLDB, null);
  const has = (old && (Object.keys(old.secs || {}).length || ((old.meta || {}).notes || "").trim())) || (built && (built.secs || []).length);
  if (!has) return;
  const o = { format: "prep-tracker-github", v: 1, savedAt: new Date().toISOString(), defaults: built || { secs: [], mig: {} }, meta: (old && old.meta) || {}, secs: (old && old.secs) || {} };
  const r = await dlg(`<form method="dialog"><h2>Back up before simplifying</h2><p>Study, Revision, Interview, Resources and Plans go away. Your notes stay and chapters become folders.</p><div class="acts"><button class="btn pri big" value="backup">Download backup and continue</button></div><p class="skip"><button class="lnk" value="skip">Continue without a backup</button></p></form>`);
  if (r === "backup") download("prep-tracker-backup-" + today() + ".json", JSON.stringify(o, null, 1));
  migrateFrom(o);
}

/* ---------- images: kept in IndexedDB, shown from memory, uploaded one file each ---------- */
const IMG = new Map(), BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==", asked = new Set();
let idbP = null;
const idb = () => idbP || (idbP = new Promise((res, rej) => { const r = indexedDB.open("prep-notes", 1); r.onupgradeneeded = () => r.result.createObjectStore("img", { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
async function idbPut(v) { try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction("img", "readwrite"); t.objectStore("img").put(v); t.oncomplete = res; t.onerror = () => rej(t.error); }); } catch (e) {} }
async function loadImgs() { try { const db = await idb(); const all = await new Promise((res, rej) => { const q = db.transaction("img").objectStore("img").getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); all.forEach(v => { if (!IMG.has(v.id)) IMG.set(v.id, v); }); } catch (e) {} }
const paintImg = id => { const v = IMG.get(id); if (v) $$('img[data-img="' + id + '"]').forEach(el => { el.src = v.d; }); };
function needImg(id) { if (asked.has(id)) return; asked.add(id); if (ghOn()) fetchImg(id); }
async function fetchImg(id) {
  try { const r = await fetch(ghUrl(IMGDIR + id + ".txt") + "?ref=" + enc(GH.branch), { headers: ghHead("application/vnd.github.raw+json"), cache: "no-store" }); if (!r.ok) return;
    const d = (await r.text()).trim(); if (!d.startsWith("data:image/")) return; const v = { id, d, up: 1 }; IMG.set(id, v); idbPut(v); paintImg(id); } catch (e) {}
}
function fileToDataUrl(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = () => rej(fr.error);
    fr.onload = () => {
      const raw = fr.result; if (file.size < 150000 || file.type === "image/gif") return res(raw);
      const im = new Image(); im.onerror = () => res(raw);
      im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); const wp = c.toDataURL("image/webp", 0.82), jp = c.toDataURL("image/jpeg", 0.82), best = wp.startsWith("data:image/webp") && wp.length < jp.length ? wp : jp; res(best.length < raw.length ? best : raw); };
      im.src = raw;
    };
    fr.readAsDataURL(file);
  });
}
async function addImage(file) {
  if (!ed || !file || !file.type.startsWith("image/")) return;
  try { const d = await fileToDataUrl(file), id = newId("img"), v = { id, d, up: 0 }; IMG.set(id, v); idbPut(v);
    ed.chain().focus().insertContent([{ type: "image", attrs: { src: "img:" + id, alt: "image" } }, { type: "paragraph" }]).run(); scheduleSync(2500); }
  catch (e) { toast("That image could not be added."); }
}

/* ---------- editor (Tiptap, from vendor/editor.js) ---------- */
const T = window.PT || {};
let ed = null, edNote = null, saveT = null;
const NoteImage = T.Image && T.Image.extend({
  addAttributes() { const p = this.parent ? this.parent() : {}; return Object.assign({}, p, { src: { default: null, parseHTML: el => (el.getAttribute("data-img") ? "img:" + el.getAttribute("data-img") : el.getAttribute("src")) } }); },
  renderHTML({ HTMLAttributes }) { const src = String(HTMLAttributes.src || ""), id = src.startsWith("img:") ? src.slice(4) : ""; if (!id) return ["img", HTMLAttributes];
    const v = IMG.get(id); if (!v) needImg(id); return ["img", Object.assign({}, HTMLAttributes, { src: v ? v.d : BLANK, "data-img": id })]; }
});
const SLASH = [
  { k: "Heading", hint: "##", run: c => c.setNode("heading", { level: 2 }) }, { k: "Small heading", hint: "###", run: c => c.setNode("heading", { level: 3 }) },
  { k: "Bullet list", hint: "-", run: c => c.toggleBulletList() }, { k: "Numbered list", hint: "1.", run: c => c.toggleOrderedList() }, { k: "To-do list", hint: "[ ]", run: c => c.toggleTaskList() },
  { k: "Code block", hint: "```", run: c => c.setCodeBlock() }, { k: "Quote", hint: ">", run: c => c.setBlockquote() }, { k: "Table", hint: "", run: c => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }) },
  { k: "Divider", hint: "---", run: c => c.setHorizontalRule() }, { k: "Sketch", hint: "draw", run: c => (skFresh = true, c).insertContent([{ type: "codeBlock", attrs: { language: "sketch" }, content: [{ type: "text", text: SK_EMPTY }] }, { type: "paragraph" }]) }, { k: "Image", hint: "", run: c => { setTimeout(() => $("#imgFile").click(), 0); return c; } }
];
const slash = { open: false, items: [], i: 0, from: 0 };
function slashCheck() {
  if (!ed || !ed.isFocused) return slashHide(); const { $from, empty } = ed.state.selection;
  if (!empty || $from.parent.type.name !== "paragraph" || $from.depth !== 1) return slashHide();
  const m = /^\/([a-z -]{0,14})$/i.exec($from.parent.textBetween(0, $from.parentOffset, null, "￼")); if (!m) return slashHide();
  const q = m[1].toLowerCase(), items = SLASH.filter(s => s.k.toLowerCase().includes(q)); if (!items.length) return slashHide();
  slash.open = true; slash.items = items; slash.i = Math.min(slash.i, items.length - 1); slash.from = $from.start();
  const el = $("#slash"), c = ed.view.coordsAtPos($from.pos);
  el.innerHTML = items.map((s, i) => `<button type="button" class="row ${i === slash.i ? "on" : ""}" data-slash="${i}"><span class="t">${s.k}</span><span class="hint">${esc(s.hint)}</span></button>`).join("");
  el.hidden = false; el.style.maxHeight = "";
  const vv = window.visualViewport, top = (vv ? vv.offsetTop : 0) + 8, bot = (vv ? vv.offsetTop + vv.height : innerHeight) - 8;   // the part of the page not under the keyboard
  const below = bot - c.bottom - 6, above = c.top - 6 - top, h0 = el.offsetHeight, down = h0 <= below || below >= above;
  const h = Math.min(h0, Math.max(88, down ? below : above)); el.style.maxHeight = h + "px";
  el.style.left = Math.max(8, Math.min(c.left, innerWidth - el.offsetWidth - 8)) + "px"; el.style.top = (down ? c.bottom + 6 : c.top - 6 - h) + "px";
  const on = el.querySelector(".row.on"); if (on) on.scrollIntoView({ block: "nearest" });
}
function slashHide() { if (slash.open) { slash.open = false; slash.i = 0; } const el = $("#slash"); if (el) el.hidden = true; }
function slashPick(i) {
  const s = slash.items[i === undefined ? slash.i : i]; if (!s || !ed) return; const to = ed.state.selection.from;
  slashHide(); s.run(ed.chain().focus().deleteRange({ from: slash.from, to })).run();
}
const Slash = T.Extension && T.Extension.create({ name: "slash", priority: 1000, addKeyboardShortcuts() {
  const k = fn => () => (slash.open ? (fn(), true) : false);
  return { ArrowDown: k(() => { slash.i = (slash.i + 1) % slash.items.length; slashCheck(); }), ArrowUp: k(() => { slash.i = (slash.i + slash.items.length - 1) % slash.items.length; slashCheck(); }), Enter: k(() => slashPick()), Escape: k(slashHide) };
} });
// "[ ] " or "[x] " typed at the start of a bullet makes that line a to-do (after "- " the editor's own rule no longer applies).
const TaskKeys = T.Extension && T.Plugin && T.Extension.create({ name: "taskKeys", addProseMirrorPlugins() {
  const editor = this.editor;
  return [new T.Plugin({ key: new T.PluginKey("taskKeys"), props: { handleTextInput(view, from, to, text) {
    if (text !== " ") return false; const $f = view.state.doc.resolve(from);
    if ($f.parent.type.name !== "paragraph" || $f.depth < 3 || $f.node(-1).type.name !== "listItem" || $f.node(-2).type.name !== "bulletList") return false;
    const m = /^\[([ xX]?)\]$/.exec($f.parent.textBetween(0, $f.parentOffset, null, "\ufffc")); if (!m) return false;
    // one step at a time: in a single chain the list change sees the old list and turns every bullet into a to-do
    // (editor.commands is read fresh for each step: a kept copy holds the old state)
    editor.commands.deleteRange({ from: $f.start(), to }); editor.commands.liftListItem("listItem"); editor.commands.toggleTaskList();   // only this line; the bullets around it stay bullets
    if (/x/i.test(m[1])) editor.commands.updateAttributes("taskItem", { checked: true });
    return true;
  } } })];
} });
/* Code blocks: a small in-house highlighter (no library is bundled). Words get colour classes (tk-*) as decorations, from the
   block's own language (```js) or a cheap guess; a block is tokenised again only when its text changes (cached by text).
   A zero-height bar before each block holds its language and a Copy button (shown on hover). */
const CB_ALIAS = { js: "js", javascript: "js", jsx: "js", ts: "js", typescript: "js", tsx: "js", node: "js", mjs: "js", json: "json", jsonc: "json", java: "java", py: "py", python: "py",
  sql: "sql", mysql: "sql", postgres: "sql", postgresql: "sql", psql: "sql", sqlite: "sql", sh: "bash", bash: "bash", shell: "bash", zsh: "bash", console: "bash", terminal: "bash",
  html: "html", htm: "html", xml: "html", svg: "html", vue: "html", css: "css", scss: "css", less: "css",
  c: "clike", cpp: "clike", "c++": "clike", cs: "clike", csharp: "clike", go: "clike", golang: "clike", rust: "clike", rs: "clike", kotlin: "clike", kt: "clike", swift: "clike", php: "clike", dart: "clike", scala: "clike" };
const CB_LABEL = { js: "js", json: "json", java: "java", py: "python", sql: "sql", bash: "bash", html: "html", css: "css", clike: "code" };
const CB_LIT = new Set("true false null undefined NaN Infinity True False None nil".split(" "));
const CB_LANG = (() => { try {
  const kw = s => new Set(s.split(" ")), S = r => r.source;
  const lc = ["com", S(/\/\/[^\n]*/)], bc = ["com", S(/\/\*[\s\S]*?(?:\*\/|$)/)], dq = ["str", S(/"(?:[^"\\\n]|\\.)*"?/)], sq = ["str", S(/'(?:[^'\\\n]|\\.)*'?/)],
    bt = ["str", S(/`(?:[^`\\]|\\.)*`?/)], num = ["num", S(/\b(?:0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)[lLfFdDn]?\b/)],
    id = ["id", S(/[A-Za-z_$][\w$]*/)], at = ["kw", S(/@[A-Za-z_][\w.]*/)];
  const jsK = "break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield async await of static get set from as interface type enum implements private public protected readonly declare namespace abstract keyof";
  const L = {
    js: { kw: kw(jsK), rules: [lc, bc, bt, dq, sq, num, id] },
    json: { keys: 1, rules: [lc, bc, dq, ["num", S(/-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/)], id] },
    java: { kw: kw("abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while var record yield sealed permits"),
      rules: [lc, bc, ["str", S(/"""[\s\S]*?(?:"""|$)/)], dq, sq, num, at, id] },
    clike: { kw: kw("if else for while do return break continue switch case default goto class struct enum union typedef fn func function def let var const val mut pub use mod import package static void int char float double long short unsigned signed bool boolean string auto new delete this self match impl trait interface public private protected internal override virtual try catch throw throws finally async await go defer type namespace using sizeof extern inline where in is as"),
      rules: [lc, bc, ["kw", S(/#[a-z]+\b/)], dq, sq, bt, num, at, id] },
    py: { kw: kw("and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self print"),
      rules: [["com", S(/#[^\n]*/)], ["str", S(/[rRbBfFuU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$))/)], ["str", S(/[rRbBfFuU]{1,2}(?:"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)/)], dq, sq, num, at, id] },
    sql: { ci: 1, kw: kw("select from where and or not insert into values update set delete create table drop alter add column index view join inner left right outer full cross on as group by order having limit offset union all distinct case when then else end is null like ilike in between exists primary key foreign references default unique constraint check asc desc with returning begin commit rollback transaction if replace database schema grant revoke truncate cascade int integer bigint smallint varchar char text boolean date timestamp numeric decimal serial over partition"),
      rules: [["com", S(/--[^\n]*/)], bc, ["str", S(/'(?:[^']|'')*'?/)], ["key", S(/"[^"\n]*"?|`[^`\n]*`?/)], num, id] },
    bash: { kw: kw("if then else elif fi for while until do done case esac in function return local export exit set unset source alias readonly declare select time"),
      rules: [["com", S(/(?:^|\s)#[^\n]*/), /^\s+/], dq, sq, ["key", S(/\$\{[^}\n]*\}?|\$[A-Za-z_]\w*|\$[0-9@#?*!$-]/)], ["cmd", S(/(?:^|[\n|;&(])[ \t]*[A-Za-z_][\w.-]*/), /^[\s|;&(]+/], num, ["id", S(/[A-Za-z_][\w-]*/)]] },
    html: { rules: [["com", S(/<!--[\s\S]*?(?:-->|$)/)], ["tag", S(/<\/?[A-Za-z!?][^<>]*>?/)], ["num", S(/&#?\w+;/)]] },
    css: { rules: [bc, dq, sq, ["kw", S(/@[\w-]+|!important\b/)], ["key", S(/(?:[{;][ \t\n]*|\n[ \t]+)-{0,2}[A-Za-z][\w-]*(?=\s*:)/), /^[{;\s]+/],
      ["num", S(/#[\da-fA-F]{3,8}\b|-?(?:\d*\.)?\d+(?:px|em|rem|%|vh|vw|vmin|vmax|s|ms|deg|fr|ch|ex|pt)?\b/)], ["id", S(/[A-Za-z-][\w-]*/)]] }
  };
  Object.values(L).forEach(l => { l.re = new RegExp(l.rules.map(r => "(" + r[1] + ")").join("|"), "g"); });
  return L;
} catch (e) { return {}; } })();
const CB_FN = /\s*\(/y, CB_KEY = /\s*:/y;
function cbTag(t, s, e, out) {   // inside an HTML/XML tag: the name, attribute names and values
  const m = /^<\/?[!?]?[\w:.-]*/.exec(t.slice(s, e)), a = /([\w:.@-]+)(?:\s*=\s*("[^"]*"?|'[^']*'?|[^\s>]+))?/g, body = t.slice(s, e); let x;
  out.push(s, s + m[0].length, "tag"); a.lastIndex = m[0].length;
  while ((x = a.exec(body))) { const p = s + x.index; out.push(p, p + x[1].length, "key"); if (x[2]) { const v = s + x.index + x[0].length - x[2].length; out.push(v, v + x[2].length, "str"); } }
  const end = /\/?>$/.exec(body); if (end) out.push(e - end[0].length, e, "tag");
}
function cbTokens(t, lang) {   // a flat list: from, to, class, from, to, class, ...
  const L = CB_LANG[lang], out = []; if (!L) return out; const re = L.re; re.lastIndex = 0; let m;
  while ((m = re.exec(t))) {
    if (!m[0]) { re.lastIndex++; continue; }
    let i = 1; while (m[i] === undefined) i++;
    const r = L.rules[i - 1]; let s = m.index, c = r[0]; const e = s + m[0].length;
    if (r[2]) s += m[0].length - m[0].replace(r[2], "").length;
    if (c === "tag") { cbTag(t, s, e, out); continue; }
    if (c === "id" || c === "cmd") { const w = t.slice(s, e);
      if (L.kw && L.kw.has(L.ci ? w.toLowerCase() : w)) c = "kw"; else if (CB_LIT.has(w)) c = lang === "json" ? "kw" : "num";
      else if (c === "cmd") c = "fn"; else { CB_FN.lastIndex = e; if (CB_FN.test(t)) c = "fn"; else continue; } }
    else if (c === "str" && L.keys) { CB_KEY.lastIndex = e; if (CB_KEY.test(t)) c = "key"; }
    if (e > s) out.push(s, e, c);
  }
  return out;
}
function cbGuess(t) {
  const s = t.slice(0, 3000), h = s.trimStart(); if (!h) return null;
  if (/^[{[]\s*(?:"|-?\d|[[{\]}]|true\b|false\b|null\b)/.test(h)) return "json";
  if (/^<(?:!--|!doctype|\?xml|\/?[a-z][\w:-]*[\s>/])/i.test(h)) return "html";
  if (/^(?:select\s|insert\s+into|update\s+\w+\s+set|delete\s+from|create\s+(?:table|index|view|database|schema|unique|or)|alter\s+table|drop\s+(?:table|index|view)|with\s+\w+\s+as\s*\()/i.test(h)) return "sql";
  if (/^(?:#!.*\b(?:ba|z)?sh\b|\$ |(?:sudo|npm|npx|pnpm|yarn|git|cd|ls|echo|curl|wget|brew|pip3?|docker|kubectl|mkdir|rm|cp|mv|chmod|chown|ssh|scp|cat|grep|source|apt|apt-get|mvn|gradle|make|tar|unzip|export\s+[A-Z_]+=)\s)/.test(h)) return "bash";
  if (/\b(?:public|private|protected)\s+(?:(?:static|final|abstract)\s+)*(?:class|interface|enum|record|void|int|long|boolean|double|String|[A-Z]\w*(?:<[^>]*>)?\s+\w+\s*[(=;])/.test(s) || /\bSystem\.out\.|@Override\b|^\s*package\s+[\w.]+;/m.test(s)) return "java";
  if (/^\s*(?:def\s+\w+\s*\(.*\)\s*(?:->[^:]+)?:\s*$|class\s+\w+(?:\([^)]*\))?:\s*$|from\s+[\w.]+\s+import\s|import\s+[\w.]+(?:\s+as\s+\w+)?\s*$|if\s+__name__|elif\s)/m.test(s) && !/;\s*$/m.test(s)) return "py";
  if (/^[ \t]*[.#@:*\w[\]>+~, -]+\{[^}]*?[\w-]+\s*:[^;{}]+[;}]/m.test(s) && !/\b(?:function|const|let|var|return)\b|=>/.test(s)) return "css";
  if (/\b(?:const|let|var|function|return|import|export|console\.|require\(|async|await|typeof|undefined)\b|=>/.test(s)) return "js";
  if (/[;{}]\s*$/m.test(s) && /\b(?:if|for|while|return|int|void)\b/.test(s)) return "clike";
  return null;
}
const cbCache = new Map();
function cbInfo(node) {
  const text = node.textContent, a = String(node.attrs.language || "").toLowerCase().trim(), k = a + "\u0000" + text; let v = cbCache.get(k); if (v) return v;
  const lang = a ? CB_ALIAS[a] || null : cbGuess(text);
  v = { label: a || (lang ? CB_LABEL[lang] : ""), toks: lang ? cbTokens(text, lang) : [] };
  if (cbCache.size > 300) cbCache.clear(); cbCache.set(k, v); return v;
}
function cbBar(view, getPos, label) {
  const bar = document.createElement("div"); bar.className = "cb-bar"; bar.contentEditable = "false";
  bar.innerHTML = `<span class="cb-tools">${label ? `<span class="cb-lang">${esc(label)}</span>` : ""}<button type="button" class="cb-copy" title="Copy code">${I("copy")}<span aria-live="polite">Copy</span></button></span>`;
  bar.addEventListener("mousedown", e => { e.preventDefault(); e.stopPropagation(); });   // the caret stays where it was
  const b = bar.querySelector(".cb-copy");
  b.addEventListener("click", e => { e.preventDefault(); e.stopPropagation();
    const p = getPos(), n = p == null ? null : view.state.doc.nodeAt(p); if (!n) return;
    const show = ok => { b.classList.toggle("done", ok); b.innerHTML = I(ok ? "check" : "copy") + `<span aria-live="polite">${ok ? "Copied" : "Copy failed"}</span>`;
      clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove("done"); b.innerHTML = I("copy") + `<span aria-live="polite">Copy</span>`; }, 1500); };
    const txt = n.textContent, old = () => {   // where the clipboard API is refused: the browser's copy command, filled by us (the caret stays put)
      let ok = false; const h = ev => { ev.clipboardData.setData("text/plain", txt); ev.preventDefault(); ev.stopPropagation(); ok = true; };
      window.addEventListener("copy", h, true); try { document.execCommand("copy"); } catch (x) {} window.removeEventListener("copy", h, true); show(ok); };
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => show(true), old);
  });
  return bar;
}
function cbBlocks(doc) { const b = []; doc.descendants((n, pos) => { if (n.type.name === "codeBlock") { if (!isSketch(n)) b.push({ pos, node: n }); return false; } return !n.isTextblock && !n.isAtom; }); return b; }
function cbDecos(doc, blocks) {
  const d = [];
  blocks.forEach(({ pos, node }) => { const v = cbInfo(node), s = pos + 1;
    d.push(T.Decoration.widget(pos, (view, getPos) => cbBar(view, getPos, v.label), { side: -1, key: "cb:" + v.label, ignoreSelection: true, stopEvent: () => true }));
    for (let i = 0; i < v.toks.length; i += 3) d.push(T.Decoration.inline(s + v.toks[i], s + v.toks[i + 1], { class: "tk-" + v.toks[i + 2] }));
  });
  return T.DecorationSet.create(doc, d);
}
const CodeLook = T.Extension && T.Plugin && T.Decoration && T.Extension.create({ name: "codeLook", addProseMirrorPlugins() {
  const key = new T.PluginKey("codeLook");
  return [new T.Plugin({ key,
    state: {
      init: (_, st) => { const b = cbBlocks(st.doc); return { b, set: cbDecos(st.doc, b) }; },
      apply(tr, v, o, st) {   // typing outside code blocks only moves the old decorations; a changed block is drawn again
        if (!tr.docChanged) return v; const b = cbBlocks(st.doc);
        const same = b.length === v.b.length && b.every((x, i) => x.node === v.b[i].node && tr.mapping.map(v.b[i].pos, -1) === x.pos);
        return { b, set: same ? v.set.map(tr.mapping, tr.doc) : cbDecos(st.doc, b) };
      }
    },
    props: { decorations: st => key.getState(st).set }
  })];
} });
/* ---------- sketch blocks (asked for by the owner): a drawing inside a note, between paragraphs ----------
   Kept in the note's Markdown as a ```sketch code block holding JSON, so it saves, syncs and downloads like any text:
   {"v":1,"h":220,"s":[shapes]} in a 680-wide space (the note column), drawn as SVG that scales with the column.
   Tools also: eraser (drag across shapes to remove them, E), undo and redo (the note's own history: one stroke at a time).
   Words in a shape: the Text tool on a rectangle or on words, or a double-click with any tool, edits them (Enter keeps, Esc drops).
   Shapes: pen {t:"p",c,d:[[x,y],…]}, rectangle {t:"r",c,x,y,w,h,s?} (s: its centred label), text {t:"x",c,x,y,s}. Colours are names (ink, red, blue,
   green), so a sketch follows the theme. A click on a sketch opens its toolbar: select (drag moves, Delete removes), pen,
   rectangle, text, four colours, delete the sketch, done (Esc). The bottom edge drags to change the height. */
const SK_W = 680, SK_EMPTY = '{"v":1,"h":220,"s":[]}';
let skFresh = false;   // set by the / menu: the sketch it adds opens straight away with the pen, ready to draw
const SK_COL = { ink: "var(--text-primary)", red: "var(--text-danger)", blue: "var(--text-accent)", green: "var(--text-success)" };
const SK_NAME = { ink: "Ink", red: "Red", blue: "Blue", green: "Green" };
const isSketch = n => n.type.name === "codeBlock" && String(n.attrs.language || "").trim().toLowerCase() === "sketch";
function skParse(t) {
  try { const o = JSON.parse(t || "{}"); if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    return { h: Math.min(1200, Math.max(120, +o.h || 220)), s: Array.isArray(o.s) ? o.s.filter(x => x && typeof x === "object") : [] }; } catch (e) { return null; }
}
function skShape(x, i, editing) {
  const c = SK_COL[x.c] || SK_COL.ink, d = ` data-i="${i}"`;
  if (x.t === "p" && Array.isArray(x.d) && x.d.length) {
    const p = x.d, n = p.length; let s = `M${p[0][0]} ${p[0][1]}`;   // smoothed: each point bends the line towards the next midpoint
    if (n === 1) s += "l0.1 0"; for (let k = 1; k < n - 1; k++) s += `Q${p[k][0]} ${p[k][1]} ${(p[k][0] + p[k + 1][0]) / 2} ${(p[k][1] + p[k + 1][1]) / 2}`; if (n > 1) s += `L${p[n - 1][0]} ${p[n - 1][1]}`;
    return `<path d="${s}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path class="sk-hit"${d} d="${s}"/>`;
  }
  if (x.t === "r") { const a = `x="${+x.x || 0}" y="${+x.y || 0}" width="${Math.abs(+x.w || 0)}" height="${Math.abs(+x.h || 0)}" rx="4"`; const lbl = x.s && !editing ? `<text class="sk-lbl" x="${(+x.x || 0) + Math.abs(+x.w || 0) / 2}" y="${(+x.y || 0) + Math.abs(+x.h || 0) / 2}" text-anchor="middle" dominant-baseline="central" fill="${c}">${esc(x.s)}</text>` : "";
    return `<rect ${a} fill="none" stroke="${c}" stroke-width="2"/><rect class="sk-hit"${d} ${a}/>${lbl}`; }
  if (x.t === "x") return editing ? "" : `<text${d} class="sk-txt" x="${+x.x || 0}" y="${+x.y || 0}" fill="${c}">${esc(x.s || "")}</text>`;
  return "";
}
function skMove(x, dx, dy) { if (x.t === "p") x.d = x.d.map(([a, b]) => [a + dx, b + dy]); else { x.x = (+x.x || 0) + dx; x.y = (+x.y || 0) + dy; } }
class SketchView {
  constructor({ node, view, getPos, editor }) {
    Object.assign(this, { node, view, getPos, editor, tool: "pen", col: "ink", sel: -1, on: false, inp: null, editI: -1, last: null });
    const dom = this.dom = document.createElement("div"); dom.className = "sk"; dom.contentEditable = "false"; dom.tabIndex = -1;
    const tools = [["sel", "pointer", "Select and move (V)"], ["pen", "pencil", "Pen (P)"], ["erase", "eraser", "Eraser (E)"], ["rect", "square", "Rectangle (R)"], ["text", "letterT", "Text (T)"]];
    dom.innerHTML = `<div class="sk-bar" role="toolbar" aria-label="Sketch tools">${tools.map(([v, ic, k]) => `<button type="button" data-sk="${v}" aria-label="${k}" title="${k}">${I(ic)}</button>`).join("")}<i class="sk-sep"></i>`
      + Object.keys(SK_COL).map(c => `<button type="button" class="sk-c" data-skc="${c}" aria-label="${SK_NAME[c]}" title="${SK_NAME[c]}" style="--c:${SK_COL[c]}"></button>`).join("")
      + `<i class="sk-sep"></i><button type="button" data-sk="undo" aria-label="Undo" title="Undo (⌘Z)">${I("undo")}</button><button type="button" data-sk="redo" aria-label="Redo" title="Redo (⇧⌘Z)">${I("redo")}</button><button type="button" data-sk="del" aria-label="Delete this sketch" title="Delete this sketch">${I("trash")}</button><button type="button" data-sk="close" aria-label="Done" title="Done (Esc)">${I("x")}</button></div>`
      + `<svg class="sk-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sketch"></svg><div class="sk-grip" title="Drag to change the height"></div><span class="sk-hint"></span>`;
    this.svg = dom.querySelector(".sk-svg"); this.load(node.textContent); this.bind();
    if (skFresh) { skFresh = false; setTimeout(() => { if (this.dom.isConnected) { this.open(); this.dom.scrollIntoView({ block: "nearest" }); } }, 0); }
  }
  load(t) { this.txt = t; const d = skParse(t); this.bad = !d; this.d = d || { h: 220, s: [] }; this.sel = -1; this.dom.classList.toggle("bad", this.bad);
    $(".sk-hint", this.dom).textContent = this.bad ? "This sketch could not be read" : this.d.s.length ? "Click to edit" : "Click to draw"; this.draw(); }
  draw(extra = "") {
    const { h, s } = this.d; this.svg.setAttribute("viewBox", `0 0 ${SK_W} ${Math.round(h)}`); this.svg.style.aspectRatio = `${SK_W} / ${Math.round(h)}`;
    this.svg.innerHTML = s.map((x, i) => skShape(x, i, i === this.editI)).join("") + extra;
    if (this.sel >= 0) { const e = this.svg.querySelector(`[data-i="${this.sel}"]`); try { const b = e && e.getBBox(); if (b) this.svg.insertAdjacentHTML("beforeend", `<rect class="sk-selbox" x="${b.x - 5}" y="${b.y - 5}" width="${b.width + 10}" height="${b.height + 10}" rx="4"/>`); } catch (x) {} }
    this.dom.dataset.tool = this.tool;
    this.dom.querySelectorAll("[data-sk]").forEach(b => b.setAttribute("aria-pressed", b.dataset.sk === this.tool));
    this.dom.querySelectorAll("[data-skc]").forEach(b => b.setAttribute("aria-pressed", b.dataset.skc === this.col));
    ["undo", "redo"].forEach(v => { const u = $(`[data-sk=${v}]`, this.dom); if (u) { u.removeAttribute("aria-pressed"); u.disabled = !this.editor.can()[v](); } });
  }
  pt(e) { const r = this.svg.getBoundingClientRect(), k = SK_W / r.width; return [Math.round((e.clientX - r.left) * k), Math.round((e.clientY - r.top) * k)]; }
  bind() {
    const dom = this.dom;
    dom.addEventListener("mousedown", e => { if (!e.target.closest(".sk-in")) e.preventDefault(); });   // the note's caret stays where it was
    dom.addEventListener("click", e => { const b = e.target.closest("[data-sk],[data-skc]"); if (!b) return; e.preventDefault();
      if (b.dataset.skc) { this.col = b.dataset.skc; if (this.sel >= 0) { this.d.s[this.sel].c = this.col; this.commit(); } this.draw(); return; }
      const v = b.dataset.sk; if (v === "close") return this.close(); if (v === "del") return this.remove();
      if (v === "undo" || v === "redo") { this.endText(true); this.editor.commands[v](); this.draw(); return; }
      this.endText(true); this.tool = v; this.sel = -1; this.draw(); dom.focus({ preventScroll: true }); });
    this.svg.addEventListener("pointerdown", e => this.down(e));
    $(".sk-grip", dom).addEventListener("pointerdown", e => this.grip(e));
    dom.addEventListener("keydown", e => this.key(e));
  }
  open() { if (this.on) return; this.on = true; this.dom.classList.add("on"); this.dom.focus({ preventScroll: true });
    this.away = e => { if (!this.dom.contains(e.target)) this.close(); }; document.addEventListener("pointerdown", this.away, true); this.draw(); }
  close() { if (!this.on) return; this.endText(true); this.on = false; this.sel = -1; this.dom.classList.remove("on"); document.removeEventListener("pointerdown", this.away, true); this.draw(); }
  track(el, id, mv, up) { el.setPointerCapture(id); const fin = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", fin); el.removeEventListener("pointercancel", fin); up(); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin); }
  down(e) {
    if (e.button !== 0) return; if (!this.on) { this.open(); return; } if (this.bad) return;
    e.preventDefault(); const p = this.pt(e), id = e.pointerId;
    const now = Date.now(), dbl = !!this.last && now - this.last.t < 400 && Math.hypot(e.clientX - this.last.x, e.clientY - this.last.y) < 8;
    this.last = dbl ? null : { t: now, x: e.clientX, y: e.clientY };
    if (dbl && this.tool !== "erase") { const l = this.d.s[this.d.s.length - 1]; if (this.tool === "pen" && l && l.t === "p" && l.d.length <= 2) this.d.s.pop();   // the dot the first click left
      this.textAt(p); return; }
    if (this.tool === "text") { this.textAt(p); return; }
    if (this.tool === "erase") {
      const gone = new Set(), at = (x, y) => { const el = document.elementFromPoint(x, y), h = el && el.closest && el.closest(".sk-svg [data-i]"); if (h && this.svg.contains(h)) gone.add(+h.dataset.i); };
      const fade = () => gone.forEach(i => this.svg.querySelectorAll(`[data-i="${i}"]`).forEach(el => { const prev = el.previousElementSibling; el.classList.add("sk-gone"); if (prev && el.classList.contains("sk-hit")) prev.classList.add("sk-gone"); const nx = el.nextElementSibling; if (nx && nx.classList.contains("sk-lbl")) nx.classList.add("sk-gone"); }));
      let lx = e.clientX, ly = e.clientY; at(lx, ly); fade();
      this.track(this.svg, id, ev => { const dx = ev.clientX - lx, dy = ev.clientY - ly, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));   // fill the gaps of a fast swipe
        for (let k = 1; k <= n; k++) at(lx + dx * k / n, ly + dy * k / n); lx = ev.clientX; ly = ev.clientY; fade(); },
        () => { if (gone.size) { this.d.s = this.d.s.filter((x, i) => !gone.has(i)); this.commit(); } this.draw(); });
      return;
    }
    if (this.tool === "sel") {
      const hit = e.target.closest && e.target.closest("[data-i]"); this.sel = hit ? +hit.dataset.i : -1; this.draw(); if (this.sel < 0) return;
      const sh = this.d.s[this.sel]; let last = p, moved = false;
      this.track(this.svg, id, ev => { const q = this.pt(ev), dx = q[0] - last[0], dy = q[1] - last[1]; if (!dx && !dy) return; last = q; moved = true; skMove(sh, dx, dy); this.draw(); }, () => { if (moved) this.commit(); });
      return;
    }
    if (this.tool === "pen") {
      const sh = { t: "p", c: this.col, d: [p] }; this.draw(skShape(sh, -1));
      this.track(this.svg, id, ev => { const q = this.pt(ev), l = sh.d[sh.d.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 2) return; sh.d.push(q); this.draw(skShape(sh, -1)); },
        () => { this.d.s.push(sh); this.commit(); this.draw(); });
      return;
    }
    const sh = { t: "r", c: this.col, x: p[0], y: p[1], w: 0, h: 0 };
    this.track(this.svg, id, ev => { const q = this.pt(ev); sh.w = q[0] - p[0]; sh.h = q[1] - p[1];
      this.draw(skShape({ t: "r", c: sh.c, x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(sh.w), h: Math.abs(sh.h) }, -1)); },
      () => { if (Math.abs(sh.w) > 3 && Math.abs(sh.h) > 3) { this.d.s.push({ t: "r", c: sh.c, x: Math.min(sh.x, sh.x + sh.w), y: Math.min(sh.y, sh.y + sh.h), w: Math.abs(sh.w), h: Math.abs(sh.h) }); this.commit(); } this.draw(); });
  }
  textAt(p) {   // words already there first, then the top rectangle under the point, else new words
    const t = [...this.svg.querySelectorAll(".sk-txt[data-i]")].reverse().find(el => { try { const b = el.getBBox(); return p[0] >= b.x - 4 && p[0] <= b.x + b.width + 4 && p[1] >= b.y - 4 && p[1] <= b.y + b.height + 4; } catch (x) { return false; } });
    if (t) return this.startText(p, +t.dataset.i);
    for (let i = this.d.s.length - 1; i >= 0; i--) { const x = this.d.s[i]; if (x.t === "r" && p[0] >= x.x && p[0] <= x.x + x.w && p[1] >= x.y && p[1] <= x.y + x.h) return this.startText(p, i); }
    this.startText(p);
  }
  startText(p, i) {
    this.endText(true); const sh = i == null ? null : this.d.s[i]; this.editI = sh ? i : -1; this.sel = -1; this.draw();
    const r = this.svg.getBoundingClientRect(), k = r.width / SK_W, inp = this.inp = document.createElement("input"), L = this.svg.offsetLeft, T = this.svg.offsetTop;
    inp.className = "sk-in"; inp.type = "text"; inp.maxLength = 200; inp.setAttribute("aria-label", sh && sh.t === "r" ? "Text in the rectangle" : "Text in the sketch"); this.inpAt = p; inp.value = sh ? sh.s || "" : "";
    const col = SK_COL[sh ? sh.c : this.col] || SK_COL.ink;
    Object.assign(inp.style, sh && sh.t === "r"
      ? { left: L + sh.x * k + "px", width: sh.w * k + "px", minWidth: Math.min(120, sh.w * k) + "px", top: T + (sh.y + sh.h / 2 - 12) * k + "px", textAlign: "center" }
      : sh ? { left: L + sh.x * k + "px", top: T + (sh.y - 17) * k + "px" } : { left: L + p[0] * k + "px", top: T + (p[1] - 12) * k + "px" });
    Object.assign(inp.style, { fontSize: 16 * k + "px", color: col });
    inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); this.endText(true); this.dom.focus({ preventScroll: true }); } else if (e.key === "Escape") { e.preventDefault(); this.endText(false); this.dom.focus({ preventScroll: true }); } });
    inp.addEventListener("blur", () => this.endText(true));
    this.dom.appendChild(inp); setTimeout(() => inp.focus({ preventScroll: true }), 0);
  }
  endText(save) { const inp = this.inp; if (!inp) return; this.inp = null; const v = inp.value.trim(), p = this.inpAt, i = this.editI; this.editI = -1; inp.remove();
    const sh = i >= 0 ? this.d.s[i] : null;
    if (save && sh) { if (v !== (sh.s || "")) { if (v) sh.s = v; else if (sh.t === "r") delete sh.s; else this.d.s.splice(i, 1); this.commit(); } }   // emptied words go; an emptied rectangle keeps its box
    else if (save && v) { this.d.s.push({ t: "x", c: this.col, x: p[0], y: p[1] + 5, s: v }); this.commit(); }
    this.draw(); }
  grip(e) {
    if (e.button !== 0 || this.bad) return; e.preventDefault(); e.stopPropagation(); this.open();
    const k = SK_W / this.svg.getBoundingClientRect().width, y0 = e.clientY, h0 = this.d.h;
    this.track(e.currentTarget, e.pointerId, ev => { this.d.h = Math.min(1200, Math.max(120, h0 + (ev.clientY - y0) * k)); this.draw(); }, () => this.commit());
  }
  key(e) {
    if (e.target.closest(".sk-in")) return; const m = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(); let done = true;
    if (k === "escape") this.close();
    else if ((k === "delete" || k === "backspace") && this.sel >= 0) { this.d.s.splice(this.sel, 1); this.sel = -1; this.commit(); this.draw(); }
    else if (m && k === "z") { this.editor.commands[e.shiftKey ? "redo" : "undo"](); }
    else if (!m && !e.altKey && { v: "sel", p: "pen", e: "erase", r: "rect", t: "text" }[k]) { this.tool = { v: "sel", p: "pen", e: "erase", r: "rect", t: "text" }[k]; this.sel = -1; this.draw(); }
    else done = false;
    if (done) { e.preventDefault(); e.stopPropagation(); }
  }
  commit() {   // one change, one step in the note's undo history
    const pos = this.getPos(); if (typeof pos !== "number") return; const st = this.view.state, node = st.doc.nodeAt(pos); if (!node) return;
    const json = JSON.stringify({ v: 1, h: Math.round(this.d.h), s: this.d.s }).replace(/`/g, "\\u0060"); this.txt = json;   // a backtick in a label would end the ``` fence
    this.view.dispatch(st.tr.replaceWith(pos + 1, pos + node.nodeSize - 1, st.schema.text(json)).setMeta("sketch", true));
  }
  remove() { const pos = this.getPos(); if (typeof pos !== "number") return; const st = this.view.state, node = st.doc.nodeAt(pos); if (!node) return;
    this.close(); this.view.dispatch(st.tr.delete(pos, pos + node.nodeSize).setMeta("sketch", true)); this.editor.commands.focus(); }
  update(node) { if (!isSketch(node)) return false; this.node = node; if (node.textContent !== this.txt) this.load(node.textContent); return true; }
  selectNode() { this.dom.classList.add("picked"); }
  deselectNode() { this.dom.classList.remove("picked"); }
  stopEvent() { return true; }
  ignoreMutation() { return true; }
  destroy() { if (this.away) document.removeEventListener("pointerdown", this.away, true); }
}
// a sketch's data can't be broken by typing: a change that would leave a sketch unreadable (Backspace joining a line into it,
// keys typed while the caret sits in its hidden text) is refused; whole-note loads and undo still pass
function skBad(doc) { let n = 0; doc.descendants(x => { if (x.type.name === "codeBlock") { if (isSketch(x) && !skParse(x.textContent)) n++; return false; } return !x.isTextblock; }); return n; }
const SketchCode = (() => { if (!T.Editor || !T.StarterKit || !T.Plugin) return null; try {
  const tmp = new T.Editor({ extensions: [T.StarterKit] }), cb = tmp.extensionManager.extensions.find(x => x.name === "codeBlock"); tmp.destroy(); if (!cb) return null;
  return cb.extend({
    addNodeView() { return p => (isSketch(p.node) ? new SketchView(p) : null); },
    addProseMirrorPlugins() { const up = this.parent ? this.parent() : [];
      return [...up, new T.Plugin({ key: new T.PluginKey("sketchGuard"), filterTransaction: (tr, st) => {
        if (!tr.docChanged || tr.getMeta("sketch")) return true;
        const s0 = tr.steps[0]; if (tr.steps.length === 1 && s0.from === 0 && s0.to === st.doc.content.size) return true;
        return !st.doc.textContent.includes('"v":1') || skBad(tr.doc) <= skBad(st.doc);
      } })];
    }
  });
} catch (e) { return null; } })();
function mountEditor(n) {
  if (ed) { ed.destroy(); ed = null; } clearTimeout(saveT); saveT = null; slashHide();
  const host = $("#ed"); host.innerHTML = ""; edNote = n.id;
  if (!T.Editor) { host.innerHTML = `<p class="empty">The editor could not load. Check your connection and reload.</p>`; return; }
  const imgs = (view, files) => { const f = [...(files || [])].filter(x => x.type.startsWith("image/")); if (!f.length) return false; f.forEach(addImage); return true; };
  ed = new T.Editor({
    element: host, content: n.body || "", contentType: "markdown",
    extensions: [T.StarterKit.configure(SketchCode ? { link: { openOnClick: false }, codeBlock: false } : { link: { openOnClick: false } }), SketchCode, NoteImage, T.TableKit.configure({ table: { resizable: false } }), T.TaskList, T.TaskItem.configure({ nested: true }),
      T.Placeholder.configure({ placeholder: "Type '/' for blocks, or Markdown…" }), T.Markdown, Slash, TaskKeys, CodeLook].filter(Boolean),
    editorProps: { attributes: { class: "prose", spellcheck: "true", "aria-label": "Note" },
      handlePaste: (v, e) => { if (imgs(v, e.clipboardData && e.clipboardData.files)) { e.preventDefault(); return true; } return false; },
      handleDrop: (v, e) => { if (imgs(v, e.dataTransfer && e.dataTransfer.files)) { e.preventDefault(); return true; } return false; },
      handleClick: (v, pos, e) => { const a = e.target.closest && e.target.closest("a[href]"); if (a && (e.metaKey || e.ctrlKey)) { window.open(a.href, "_blank", "noopener"); return true; } return false; } },
    onUpdate() { clearTimeout(saveT); saveT = setTimeout(flushEdit, 400); keepInView(); },
    onTransaction() { slashCheck(); $("#tblBar").hidden = !ed || !ed.isActive("table"); },
    onFocus() { if (isMob()) { $("#fmt").classList.add("on"); placeFmt(); } },
    onBlur() { flushEdit(); takeState(); setTimeout(() => { if (!ed || !ed.isFocused) { $("#fmt").classList.remove("on"); slashHide(); } }, 150); }
  });
}
let stateTxt = "";
function setState(t) { stateTxt = t; $$(".n-state").forEach(e => { e.textContent = t; }); }
const mdOf = () => { const m = ed.getMarkdown().replace(/\s+$/, "").replace(/^\n+/, ""); return /^(\s|&nbsp;)*$/.test(m) ? "" : m; };
function flushEdit() {
  if (!ed || !saveT) return; clearTimeout(saveT); saveT = null;
  const n = D.notes[edNote]; if (!n || n.del) return; const md = mdOf();
  if (md !== (n.body || "")) { const was = lineCount(n.body), t0 = titleOf(n); n.body = md; touch(n); wrote(lineCount(md) - was); persist(); if (titleOf(n) !== t0) { renderSide(); tabLabel(); } }
  setState("Saved"); blankState();
}
// Typing near the bottom of the screen scrolls the line being written back to the middle. Nothing else moves or fades.
function keepInView() {
  if (!ed) return; const c = ed.view.coordsAtPos(ed.state.selection.head), sc = $("#noteP"), r = sc.getBoundingClientRect();
  const vh = Math.min(r.bottom, window.visualViewport ? window.visualViewport.height + window.visualViewport.offsetTop : innerHeight) - r.top;
  if (c.bottom - r.top > vh * 0.68) sc.scrollTop += c.bottom - r.top - vh * 0.5;
}
// Focus moves at once (the editor's own focus waits a frame, and the next keys would land in the title).
function focusBody() { if (!ed) return; ed.view.dom.focus(); ed.commands.focus("start"); }
function placeFmt() { const vv = window.visualViewport, f = $("#fmt"); if (!vv || !f.classList.contains("on")) return; f.style.bottom = Math.max(0, innerHeight - vv.height - vv.offsetTop) + "px"; }

/* ---------- GitHub sync: notes.json in the same private repo the old app used; data.json is never touched ---------- */
let GH = Object.assign({ owner: "", repo: "", branch: "main", path: "data.json", token: "" }, lsGet(GHK, {}));
const ghOn = () => !!(GH.owner && GH.repo && GH.token);
const NOTES = "notes.json", IMGDIR = "notes-img/";
const R = { state: "local", err: "", at: 0 };
class GhError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const ghUrl = p => `https://api.github.com/repos/${enc(GH.owner)}/${enc(GH.repo)}/contents/${p.split("/").filter(Boolean).map(enc).join("/")}`;
const ghHead = accept => ({ Authorization: "Bearer " + GH.token, Accept: accept || "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" });
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: "timeout" }), ms))]);
async function ghMsg(r) { try { return (await r.json()).message || r.statusText; } catch (e) { return r.statusText; } }
function b64enc(str) { const by = new TextEncoder().encode(str); let bin = ""; for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)); return btoa(bin); }
function b64dec(b) { const bin = atob(b.replace(/\s/g, "")), by = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i); return new TextDecoder().decode(by); }
async function ghGet(path) {
  const url = ghUrl(path) + "?ref=" + enc(GH.branch), r = await timeout(fetch(url, { headers: ghHead(), cache: "no-store" }), 20000);
  if (r.status === 404) return { missing: true };
  if (!r.ok) throw new GhError(r.status, await ghMsg(r));
  const j = await r.json(); let text;
  if (j.encoding === "base64" && j.content) text = b64dec(j.content);
  else { const r2 = await timeout(fetch(url, { headers: ghHead("application/vnd.github.raw+json"), cache: "no-store" }), 20000); if (!r2.ok) throw new GhError(r2.status, await ghMsg(r2)); text = await r2.text(); }
  try { return { sha: j.sha, data: JSON.parse(text) }; } catch (e) { throw new GhError(0, "The file on GitHub is not valid JSON."); }
}
async function ghPut(path, text, sha, message) {
  const body = { message, content: b64enc(text), branch: GH.branch }; if (sha) body.sha = sha;
  const r = await timeout(fetch(ghUrl(path), { method: "PUT", headers: Object.assign(ghHead(), { "Content-Type": "application/json" }), body: JSON.stringify(body) }), 30000);
  if (!r.ok) throw new GhError(r.status, await ghMsg(r));
}
const GH_REPO_URL = name => "https://github.com/new?owner=@me&visibility=private&name=" + enc(name) + "&description=" + enc("Data for Preparation Tracker");
const GH_TOKEN_URL = "https://github.com/settings/personal-access-tokens/new?name=" + enc("Prep Tracker") + "&description=" + enc("Preparation Tracker: read and write notes in one private repo") + "&expires_in=366&contents=write";
async function ghConnect(token, name) {
  if (/^(ghp|gho)_/.test(token)) throw new GhError(0, "That is a classic token, which can reach every repo. Create a fine-grained one with the link in step 2.");
  const h = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }, call = u => timeout(fetch("https://api.github.com" + u, { headers: h, cache: "no-store" }), 20000);
  const ru = await call("/user"); if (!ru.ok) throw new GhError(ru.status, await ghMsg(ru));
  const login = (await ru.json()).login, r = await call("/repos/" + enc(login) + "/" + enc(name));
  if (r.status === 404) throw new GhError(0, "This token can't see " + login + "/" + name + ". Create the repo in step 1, and in step 2 pick it under Only select repositories.");
  if (!r.ok) throw new GhError(r.status, await ghMsg(r));
  const repo = await r.json(); if (!repo.private) throw new GhError(0, login + "/" + name + " is public. Make it private on GitHub, or use another repo.");
  return { owner: login, repo: repo.name || name, branch: repo.default_branch || "main", path: "data.json", token };
}
function ghErrText(e) {
  if (e && e.code === "timeout") return "GitHub did not answer in time.";
  if (e instanceof GhError) { if (e.status === 401) return "GitHub says the token is wrong or expired."; if (e.status === 403) return "GitHub refused access. The token needs Contents: Read and write on this repo."; if (e.status === 404) return "Repo not found, or the token can't see it."; return e.status ? "GitHub error " + e.status + ": " + e.message : e.message; }
  return "No connection to GitHub.";
}
// Same data, same text: keys in a fixed order, so two devices never keep re-saving each other's copy.
const canon = o => (Array.isArray(o) ? o.map(canon) : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).sort().map(k => [k, canon(o[k])])) : o);
const fileBody = () => canon({ notes: Object.fromEntries(Object.entries(D.notes).filter(([id, n]) => !(SY[id] === undefined && !n.del && blank(n)))), folders: D.folders, habits: D.habits, days: D.days, tagc: D.tagc || {} });
function conflictCopy(n, where) { const t = Date.now(), c = Object.assign({}, n, { id: newId("n"), title: titleOf(n) + " (copy from " + where + ")", c: t, u: t, del: 0 }); delete c.gone; D.notes[c.id] = c; }
// Newest copy of each note, folder and tick wins. A note changed on both sides keeps the older text as a copy.
function mergeIn(r) {
  let ch = false; const both = [];
  Object.entries(r.notes || {}).forEach(([id, rn]) => {
    const ln = D.notes[id]; if (!rn || typeof rn !== "object") return;
    if (!ln) { D.notes[id] = rn; ch = true; return; }
    const lu = ln.u || 0, ru = rn.u || 0; if (lu === ru) return;
    const clash = SY[id] !== undefined && lu !== SY[id] && ru !== SY[id] && !ln.del && !rn.del && (ln.body || "") !== (rn.body || "");
    if (ru > lu) { if (clash) both.push([ln, "this device"]); D.notes[id] = rn; ch = true; }
    else if (clash) both.push([rn, "another device"]);
  });
  both.forEach(([n, w]) => { conflictCopy(n, w); ch = true; });
  Object.entries(r.folders || {}).forEach(([id, rf]) => { const lf = D.folders[id]; if (rf && (!lf || (rf.u || 0) > (lf.u || 0))) { D.folders[id] = rf; ch = true; } });
  if (!D.tagc) D.tagc = {};
  Object.entries(r.tagc || {}).forEach(([t, rc]) => { const lc = D.tagc[t]; if (rc && (!lc || (rc.u || 0) > (lc.u || 0))) { D.tagc[t] = rc; ch = true; } });
  if (r.habits && (!D.habits || (r.habits.u || 0) > (D.habits.u || 0))) { D.habits = r.habits; ch = true; }
  Object.entries(r.days || {}).forEach(([k, rd]) => {
    if (!rd) return; const ld = D.days[k] || (D.days[k] = { t: {}, w: 0, u: 0 });
    Object.entries(rd.t || {}).forEach(([h, v]) => { if (Math.abs(v) > Math.abs(ld.t[h] || 0)) { ld.t[h] = v; ch = true; } });
    if ((rd.w || 0) > (ld.w || 0)) { ld.w = rd.w; ch = true; } if ((rd.u || 0) > (ld.u || 0)) ld.u = rd.u;
  });
  return ch;
}
let syncing = false, syncAgain = false, syncT = null;
function setSync(s, err) {
  R.state = s; R.err = err || ""; if (s === "synced") R.at = Date.now();
  const had = document.activeElement && document.activeElement.classList.contains("s-sync");
  $$(".s-sync").forEach(b => { b.outerHTML = syncBtn(); });
  if (had) { const p = syncPill(); if (p) p.focus({ preventScroll: true }); }   // a status change must not drop the keyboard focus
  const at = $("#spAt"); if (at) at.innerHTML = syncState();
}
function scheduleSync(ms) { if (!ghOn()) return; clearTimeout(syncT); syncT = setTimeout(sync, ms); }
async function sync() {
  clearTimeout(syncT);
  if (!ghOn()) return setSync("local");
  if (navigator.onLine === false) return setSync("offline");
  if (syncing) { syncAgain = true; return; }
  syncing = true; setSync("syncing");
  try {
    let changed = false, at = rev, sent = {}; const hadHabits = !!D.habits;
    for (let i = 0; ; i++) {
      const res = await ghGet(NOTES); at = rev;
      if (res.missing && !D.mig && !live().some(n => !blank(n))) { /* a new device: bring the notes over from the old app's file */ try { const od = await ghGet(GH.path || "data.json"); if (!od.missing && od.data && od.data.secs) { if (migrateFrom({ defaults: od.data.defaults, meta: od.data.meta, secs: od.data.secs })) changed = true; } } catch (e) {} D.mig = 1; }
      const curU = cur && D.notes[cur] ? D.notes[cur].u : 0;
      if (!res.missing && mergeIn(res.data || {})) changed = true;
      if (cur && D.notes[cur] && D.notes[cur].u !== curU && !saveT) reopen = true;
      const body = fileBody(); sent = body.notes;
      if (!res.missing && JSON.stringify(body) === JSON.stringify(canon({ notes: res.data.notes || {}, folders: res.data.folders || {}, habits: res.data.habits || null, days: res.data.days || {}, tagc: res.data.tagc || {} }))) break;
      try { await ghPut(NOTES, JSON.stringify(Object.assign({ format: "prep-notes", v: 1, savedAt: new Date().toISOString() }, body), null, 1), res.sha, "Notes and habits: update"); break; }
      catch (e) { if ((e.status === 409 || e.status === 422) && i < 3) continue; throw e; }
    }
    SY = Object.fromEntries(Object.values(sent).map(n => [n.id, n.u || 0])); lsSet(LSSY, SY);   // only what is on GitHub now
    if (changed) { lsSet(LS, D); afterMerge(hadHabits); }
    await pushImgs();
    setSync("synced"); if (rev !== at) syncAgain = true;
  } catch (e) { setSync(navigator.onLine === false ? "offline" : "error", ghErrText(e)); }
  finally { syncing = false; if (syncAgain) { syncAgain = false; scheduleSync(800); } }
}
let reopen = false, booting = true;
function afterMerge(hadHabits) {
  // Habits set up on another device have just arrived: this device must not ask for them again.
  if (!hadHabits && D.habits && !booting) {
    ui.noHabits = 0; saveUi(); setupMode = null;
    if (screen === "setup" || gateDue()) { toast("Habits loaded from your other device"); go("#/today"); if (screen === "today") renderAll(); return; }
  }
  if (screen === "note" && cur) { const n = D.notes[cur]; if (!n || n.del) { cur = null; go(""); route(); return; } if (reopen) { reopen = false; openNote(cur, true); } }
  reopen = false; renderAll();
}
async function pushImgs() {
  for (const v of [...IMG.values()].filter(x => !x.up)) {
    try { await ghPut(IMGDIR + v.id + ".txt", v.d, null, "Notes: image"); } catch (e) { if (!(e instanceof GhError) || (e.status !== 422 && e.status !== 409)) throw e; }
    v.up = 1; idbPut(v);
  }
}
const SYNC_TXT = { local: ["cloudOff", "Sync off"], syncing: ["refresh", "Syncing…"], synced: ["cloud", "Synced"], offline: ["cloudOff", "Offline · saved on this device"], error: ["cloudOff", "Sync failed · saved on this device"] };
// The sync status is a pill; it opens a small popover (a sheet on a phone) about where the notes are kept.
let syncPopOn = false;
const syncBtn = () => { const [ic, tx] = SYNC_TXT[R.state]; return `<button class="s-sync" data-act="sync" data-s="${R.state}" type="button" aria-haspopup="dialog" aria-expanded="${syncPopOn}">${I(ic)}<span>${tx}</span></button>`; };
const syncPill = () => $$(".s-sync").find(x => x.offsetParent) || $(".s-sync");
function syncState() {
  const save = persistT || saveT ? "Saving…" : saveFail ? `<span class="sp-err">Could not save: this browser's storage is full.</span>` : savedAt ? "Last saved on this device at " + hhmm(savedAt) + "." : "Everything is saved on this device.";
  if (!ghOn()) return save;
  const s = R.state === "syncing" ? "Syncing now…" : R.state === "offline" ? "Offline: changes sync when you are back online." : R.state === "error" ? `<span class="sp-err">${esc(R.err || "Sync failed.")}</span>` : R.at ? "Last sync at " + hhmm(R.at) + "." : "";
  return save + (s ? "<br>" + s : "");
}
function syncPopHtml(at) {
  const on = ghOn();
  return `<div class="sp"><h2 id="spH">${on ? "Saved here and on GitHub" : "Saved on this device only"}</h2>
    <p>${on ? `Notes and habits are kept in this browser and copied to <b>${esc(GH.owner)}/${esc(GH.repo)}</b> on GitHub.` : "Notes and habits are kept in this browser on this device. Clearing the browser's data removes them, so download a backup now and then, or set up sync."}</p>
    <p class="sp-at" id="spAt" aria-live="polite">${syncState()}</p>
    <div class="acts"><button type="button" class="btn big" ${at}="backup">Download backup</button><button type="button" class="btn big" ${at}="setup">${on ? "Sync settings" : "Set up sync"}</button></div></div>`;
}
async function syncPop(b) {
  let r;
  if (isMob()) r = await dlg(`<form method="dialog">${syncPopHtml("value")}</form>`);
  else {
    closePop(); const p = $("#pop"); p.setAttribute("aria-label", "Storage and sync"); p.innerHTML = syncPopHtml("data-pop"); placePop(b);
    syncPopOn = true; b.setAttribute("aria-expanded", "true"); $("button", p).focus();
    const away = e => { const t = e.target; if (t.closest && !p.contains(t) && !t.closest(".s-sync")) closePop(); };   // Tab past the last button closes it
    document.addEventListener("focusin", away);
    r = await new Promise(res => { popRes = res; });
    syncPopOn = false; document.removeEventListener("focusin", away); $$(".s-sync").forEach(x => x.setAttribute("aria-expanded", "false"));
    const a = document.activeElement, pill = syncPill();
    if (pill && (r || !a || a === document.body || p.contains(a))) pill.focus({ preventScroll: true });   // Esc or a choice: focus goes back to the pill
  }
  if (r === "backup") { exportAll(); toast("Backup downloaded"); } else if (r === "setup") syncDlg();
}
async function syncDlg() {
  if (!ghOn()) {
    // One left edge: the step numbers sit on it with their text beside them; fields, buttons and the footer start on it too.
    // Only Connect submits (Enter in a field); it stays off until both fields have something in them.
    const repo0 = GH.repo || "prep-tracker-data", ext = t => `${t}${I("extLink")}<span class="sr"> (opens in a new tab)</span>`;
    const pr = dlg(`<form method="dialog" class="sy" aria-labelledby="syH"><div class="sy-hd"><h2 id="syH">Sync between your devices</h2><button type="button" class="sy-x" value="" aria-label="Close">${I("x")}</button></div>
      <p class="sy-in">Notes and habits are saved to <b>notes.json</b> in a private GitHub repo that only you can open.</p>
      <ol class="sy-steps">
        <li class="sy-step"><span class="sy-n" aria-hidden="true">1</span><label class="sy-t" for="ghRepo">Repo name</label>
          <input class="sy-f" id="ghRepo" type="text" value="${esc(repo0)}" autocomplete="off" spellcheck="false" autocapitalize="off">
          <p class="sy-h"><a class="sy-a" id="ghRepoA" href="${GH_REPO_URL(repo0)}" target="_blank" rel="noopener noreferrer">${ext("Create this private repo")}</a><span>(skip if it exists)</span></p></li>
        <li class="sy-step"><span class="sy-n" aria-hidden="true">2</span><label class="sy-t" for="ghTok">Create a fine-grained token for this repo, then paste it below:</label>
          <p class="sy-h"><a class="sy-a" href="${GH_TOKEN_URL}" target="_blank" rel="noopener noreferrer">${ext("Create a token")}</a><span id="syPerm">Repository permissions → <span class="sy-nw">Contents: Read and write</span></span></p>
          <div class="sy-pw"><input class="sy-f" id="ghTok" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="github_pat_…" aria-describedby="syPerm syTrust"><button type="button" class="sy-eye" id="ghEye" aria-label="Show token" aria-pressed="false">${I("eye")}</button></div>
          <p class="sy-h sy-cap" id="syTrust">Saved only in this browser. Sent only to GitHub.</p></li></ol>
      <div class="err sy-err" id="ghErr" role="alert"></div>
      <div class="acts sy-acts"><button type="button" class="btn big" value="">Not now</button><button class="btn pri big" value="go" id="ghGo" disabled>Connect</button></div>
      <div class="sy-ft"><button type="button" class="lnk" value="export">Export backup (.json)</button></div></form>`, "sy-d", null, async (d, v) => {
      if (v !== "go") return true;
      const out = $("#ghErr", d), go = $("#ghGo", d), tk = $("#ghTok", d), tok = tk.value.trim(), name = $("#ghRepo", d).value.trim();
      if (!tok || !name) { out.textContent = !name ? "Type the repo name first." : "Paste the token first."; return false; }
      out.textContent = ""; go.disabled = true; go.classList.add("sy-busy"); go.innerHTML = `${I("loader")}<span>Connecting…</span>`;
      const done = () => { go.classList.remove("sy-busy"); go.textContent = "Connect"; go.disabled = false; };
      try { const g = await ghConnect(tok, name); if (!d.open) return false; GH = g; lsSet(GHK, GH); return true; }   // closed while waiting: keep nothing
      catch (e) { done(); out.textContent = ghErrText(e); if (d.open) tk.focus(); return false; }
    });
    const d = $("#dlg"), rIn = $("#ghRepo", d), tIn = $("#ghTok", d), go = $("#ghGo", d), eye = $("#ghEye", d);
    const fit = () => { if (!go.classList.contains("sy-busy")) go.disabled = !(rIn.value.trim() && tIn.value.trim()); };
    rIn.addEventListener("input", () => { $("#ghRepoA", d).href = GH_REPO_URL(rIn.value.trim() || repo0); fit(); });
    tIn.addEventListener("input", fit);
    eye.addEventListener("click", () => { const on = tIn.type === "password"; tIn.type = on ? "text" : "password"; eye.setAttribute("aria-pressed", String(on)); eye.setAttribute("aria-label", on ? "Hide token" : "Show token"); eye.innerHTML = I(on ? "eyeOff" : "eye"); });
    const r = await pr;
    if (document.activeElement === document.body) { const p = syncPill(); if (p) p.focus({ preventScroll: true }); }   // Esc or ×: back to the pill
    if (r === "go") { toast("Connected. Syncing…"); sync(); } else if (r === "export") exportAll();
    return;
  }
  const at = R.at ? " Last sync " + hhmm(R.at) + "." : "";
  const r = await dlg(`<form method="dialog"><h2>Sync</h2><p>Saved to <b>${esc(GH.owner)}/${esc(GH.repo)}</b> → notes.json.${at}${R.err ? `<br><span style="color:var(--text-warning)">${esc(R.err)}</span>` : ""}</p>
    <div class="acts"><button class="btn big" value="now">Sync now</button><button class="btn big" value="">Close</button></div>
    <p style="margin:16px 0 0;display:flex;gap:16px;flex-wrap:wrap"><button class="lnk" value="export">Download my notes</button><button class="lnk" value="off">Disconnect this device</button><a class="lnk" href="legacy.html">Open the old app</a></p></form>`);
  if (r === "now") sync(); else if (r === "export") exportAll();
  else if (r === "off") { GH.token = ""; lsSet(GHK, GH); setSync("local"); toast("Disconnected. Notes stay on this device."); }
}
const exportAll = () => download("prep-notes-" + today() + ".json", JSON.stringify(Object.assign({ format: "prep-notes", v: 1, savedAt: new Date().toISOString() }, fileBody()), null, 1));

/* ---------- dialog, menu, toast ---------- */
// Resolves with the pressed button's value. "read" collects fields before the dialog closes; "guard" may keep it open.
function dlg(html, cls, read, guard) {
  const d = $("#dlg"); d.className = (cls || "") + (isMob() ? " sheet" : ""); d.innerHTML = html; d.returnValue = "";
  return new Promise(res => {
    let data = null;
    d.onclick = async e => {
      const b = e.target.closest("button[value]"); if (e.target === d) { d.close(""); return; } if (!b) return;
      e.preventDefault(); if (read) data = read(d);
      if (guard && !(await guard(d, b.value))) return;
      d.close(b.value);
    };
    d.onclose = () => { d.onclick = null; res(read ? { value: d.returnValue, data } : d.returnValue); };
    d.tabIndex = -1; d.showModal(); const f = $("input:not([type=checkbox])", d); if (f && !isMob()) f.focus(); else d.focus();   // start on the field, else on the dialog itself: no ring lands on a button or a link
  });
}
let popRes = null;
function closePop(v) { const p = $("#pop"); if (p.hidden) return; p.hidden = true; if (popRes) { const r = popRes; popRes = null; r(v || null); } }
// items: rows, plus { col: current colour, none: label } for a row of colour swatches inside the menu.
// A swatch answers "s" and its number in FC, the picker answers "#rrggbb", the reset answers "none".
// More row kinds, so choices stay inside the menu instead of opening a dialog (asked for by the owner):
//   { sub: [items] }  a row with ›, which slides the menu over to those items (with a Back row)
//   { input: "placeholder" }  a row that turns into a field in place; Enter answers "v:text"
//   { ask: "Click again to …" }  a destructive row that asks once more, in place, before it answers
// A phone keeps its sheet: a sub row opens the next sheet; input and ask rows answer v and the caller asks.
function menu(anchor, items, head) {
  const mob = isMob(), at = mob ? "value" : "data-pop";
  const rows = list => list.map((i, x) => i.sub && !mob ? `<button type="button" class="row" data-sub="${x}" aria-haspopup="menu">${I(i.ic)}<span class="t">${esc(i.k)}</span>${I("chevR")}</button>`
    : i.input !== undefined && !mob ? `<button type="button" class="row ${i.dim ? "mut" : ""}" data-inp="${x}">${I(i.ic)}<span class="t">${esc(i.k)}</span></button>`
    : i.ask && !mob ? `<button type="button" class="row dng" data-ask="${x}">${I(i.ic)}<span class="t">${esc(i.k)}</span></button>`
    : one(i)).join("");
  const one = i => i.info !== undefined ? `<div class="m-info">${esc(i.info)}</div>` : i.col !== undefined
    ? `<div class="fc-pick" role="group" aria-label="Colour">${FC.map((c, n) => `<button type="button" class="fc-sw ${c === i.col ? "on" : ""}" ${at}="s${n}" style="--fc:${c}" aria-label="Colour ${n + 1}"></button>`).join("")}</div><label class="row fc-own">${I("circle")}<span class="t">Customize…</span>${i.col && !FC.includes(i.col) ? `<i class="fc-sw on" style="--fc:${i.col}"></i>` : ""}<input type="color" value="${/^#[0-9a-f]{6}$/i.test(i.col || "") ? i.col : FC[0]}" aria-label="Your own colour"></label>${i.none ? `<button type="button" class="row" ${at}="none">${I("x")}<span class="t">${esc(i.none)}</span></button>` : ""}<div class="fc-line"></div>`
    : `<button type="button" class="row ${i.dng ? "dng" : ""} ${i.on ? "on" : ""}" ${at}="${i.v}">${I(i.ic)}<span class="t">${esc(i.k)}</span>${i.on ? I("check") : ""}</button>`;
  if (mob) {
    const pr = dlg(`<form method="dialog">${head ? `<h2>${esc(head)}</h2>` : ""}<div class="d-rows">${rows(items)}</div><button type="button" class="m-cancel" value="">Cancel</button></form>`); const inp = $('#dlg input[type=color]'); if (inp) inp.onchange = () => $("#dlg").close(inp.value);
    return pr.then(v => { const it = items.find(i => i.sub && i.v === v); return it ? menu(anchor, it.sub) : v; });
  }
  closePop(); const p = $("#pop"); p.setAttribute("aria-label", "Actions");
  const stack = [];
  const show = (list, dir) => {
    p.innerHTML = (stack.length ? `<button type="button" class="row mut" data-back>${I("chevL")}<span class="t">${esc(stack[stack.length - 1].k)}</span></button><div class="fc-line"></div>` : "") + rows(list);
    p._list = list; const inp = $("input[type=color]", p); if (inp) inp.onchange = () => closePop(inp.value);
    placePop(anchor);
    if (dir && !calm()) p.animate([{ opacity: 0, transform: `translateX(${dir * 14}px)` }, { opacity: 1, transform: "none" }], { duration: 170, easing: EASE });
    if (dir) { const f = $("button", p); if (f) f.focus({ preventScroll: true }); }
  };
  // swap the menu's contents after this click has finished, so the outside-click check still finds the clicked row inside the menu
  p.onclick = e => {
    const b = e.target.closest("button"); if (!b || !p.contains(b)) return; const list = p._list;
    if (b.hasAttribute("data-back")) { setTimeout(() => { const prev = stack.pop(); show(prev.list, -1); }); return; }
    if (b.dataset.sub) { const it = list[+b.dataset.sub]; setTimeout(() => { stack.push({ list, k: "Back" }); show(it.sub, 1); }); return; }
    if (b.dataset.inp) { const it = list[+b.dataset.inp]; setTimeout(() => {
      const box = document.createElement("div"); box.className = "row m-inp"; box.innerHTML = `${I(it.ic)}<input type="text" placeholder="${esc(it.input)}" autocomplete="off" spellcheck="false" aria-label="${esc(it.k)}">`;
      b.replaceWith(box); const inp = $("input", box); inp.focus(); placePop(anchor);
      inp.onkeydown = ev => { ev.stopPropagation(); if (ev.key === "Enter") { ev.preventDefault(); const v = inp.value.trim(); if (v) closePop(it.v + ":" + v); } else if (ev.key === "Escape") { ev.preventDefault(); show(list); } };
    }); return; }
    if (b.dataset.ask) { const it = list[+b.dataset.ask]; if (b.classList.contains("sure")) { closePop(it.v); return; }
      setTimeout(() => { b.classList.add("sure"); $(".t", b).textContent = it.ask; b.focus(); }); return; }
  };
  show(items); return new Promise(res => { popRes = res; });
}
function placePop(anchor) { const p = $("#pop"); p.hidden = false; const r = anchor.getBoundingClientRect(); p.style.left = Math.max(8, Math.min(r.right - p.offsetWidth, innerWidth - p.offsetWidth - 8)) + "px"; p.style.top = Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 8) + "px"; }
let toastT = null, toastUndo = null;
function toast(msg, undo) {
  const t = $("#toast"); toastUndo = undo || null; t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button" data-act="undo">Undo</button>` : ""}`; t.classList.add("on");
  t.classList.remove("out"); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.add("out"); toastUndo = null; toastT = setTimeout(() => t.classList.remove("on", "out"), 180); }, undo ? 6000 : 2600);
}
// Move is a menu: Inbox, every folder (the current one ticked), and New folder as a field in place
const moveItems = n => { const at = folderOf(n); return [{ v: "inbox", ic: "file", k: "Drafts", on: !at }, ...tree().map(x => ({ v: x.f.id, ic: "folder", k: pathOf(x.f), on: at === x.f.id })), { v: "new", ic: "plus", k: "New folder", input: "Folder name", dim: 1 }]; };
const isMove = r => !!r && (r === "inbox" || r === "new" || r.startsWith("new:") || !!D.folders[r]);
async function applyMove(id, r) {
  if (!isMove(r)) return;
  if (r === "new") { const f = await askFolder(); if (f) moveNote(id, f); return; }   // a phone answers "new", then asks for the name
  if (r.startsWith("new:")) { moveNote(id, addFolder(r.slice(4))); return; }
  moveNote(id, r === "inbox" ? null : r);
}
async function moveDlg(id, anchor) { const n = D.notes[id]; if (!n) return; applyMove(id, await menu(anchor || $("#nMenu") || $("#strip"), moveItems(n), `Move “${titleOf(n)}”`)); }
async function askFolder(parent) {
  const r = await dlg(`<form method="dialog"><h2>${parent ? "New folder in " + esc(D.folders[parent].name) : "New folder"}</h2><label>Name<input id="fName" type="text" autocomplete="off" placeholder="System design"></label><div class="acts"><button class="btn big" value="">Cancel</button><button class="btn pri big" value="ok">Create</button></div></form>`, "", d => $("#fName", d).value.trim());
  return r.value === "ok" && r.data ? addFolder(r.data, parent) : null;
}
function addFolder(name, parent) { const t = Date.now(), f = { id: newId("f"), name: name.slice(0, 60), o: t, u: t, del: 0 }; if (parent) { f.p = parent; ui.open[parent] = 1; } D.folders[f.id] = f; ui.open[f.id] = 1; saveUi(); persist(); return f.id; }
// A name field ends on Enter, Esc or a click elsewhere in the page; when the window itself loses focus (the emoji picker,
// another app) it stays open, so an emoji or symbol can be put in (the same rule for the app name and tag fields).
function sideInput(host, value, done) {
  host.outerHTML = `<input class="side-in" id="sideIn" type="text" value="${esc(value)}" placeholder="Folder name" autocomplete="off" aria-label="Folder name">`;
  const inp = $("#sideIn"); inp.focus(); inp.select(); let fin = false;
  const end = ok => { if (fin) return; fin = true; const v = inp.value.trim(); inp.remove(); if (ok && v) done(v); renderSide(); };
  inp.onkeydown = e => { if (e.key === "Enter") end(true); else if (e.key === "Escape") end(false); e.stopPropagation(); };
  inp.onblur = () => { if (document.hasFocus()) end(true); };
}
function aaHtml() {
  const mob = isMob();
  // a phone shows the four sizes as the letter A growing; a wide screen uses S M L XL
  const sizes = mob ? [["s", "A", 14, "Small"], ["m", "A", 16, "Medium"], ["l", "A", 18, "Large"], ["xl", "A", 21, "Extra large"]] : [["s", "S"], ["m", "M"], ["l", "L"], ["xl", "XL"]];
  const size = `<div class="seg" role="group" aria-labelledby="aaSz">${sizes.map(([v, k, px, lab]) => `<button type="button" data-act="fs" data-v="${v}" aria-pressed="${pref("fs") === v}"${px ? ` style="font-size:${px}px" aria-label="${lab}"` : ""}>${k}</button>`).join("")}</div>`;
  // each theme shows its own note ground with a dot of its text colour (the values of its token block); Auto is split Sand / Night
  const sw = (g, t) => `<span class="aa-sw" style="--g:${g};--t:${t}" aria-hidden="true"></span>`;
  const themes = [["night", "Night", sw("#242A2F", "#D3D7DC")], ["sand", "Sand", sw("#EFE8E0", "#1A1A1A")], ["parchment", "Parchment", sw("#FFFFFF", "#1A1A1A")], ["ink", "Dark ink", sw("#1F1F1F", "#EFEFEF")], ["paper", "Paper", sw("#FFFFFF", "#1A1A1A")], ["auto", "Auto", `<span class="aa-sw split" style="--g:#EFE8E0;--g2:#242A2F" aria-hidden="true"></span>`]];
  const theme = `<div class="seg two" role="group" aria-labelledby="aaTh">${themes.map(([v, k, s]) => `<button type="button" data-act="theme" data-v="${v}" aria-pressed="${pref("theme") === v}">${s}<span>${k}</span></button>`).join("")}</div>`;
  return `<div class="aa-l" id="aaSz">Text size</div>${size}<div class="aa-l" id="aaTh">Theme</div>${theme}`;
}
// A wide screen shows a small popover under the Aa button; a phone shows it as a sheet.
let aaOn = false;
const aaExp = on => $$("#strip .s-aa").forEach(b => b.setAttribute("aria-expanded", on));
const aaAway = e => { const t = e.target; if (t.closest && !t.closest("#aaDock") && !t.closest('[data-act="aa"]') && !t.closest('[data-act="settings"]')) closeAa(); };   // Tab out of it closes it
let aaFrom = null;
function placeAa() {
  if (!aaOn) return; if (isMob()) { closeAa(); return; }
  const d = $("#aaDock"), w = d.offsetWidth, h = d.offsetHeight;
  if (!(aaFrom && aaFrom.isConnected)) aaFrom = $("#strip .s-set");   // the gear is redrawn with the header: find it again
  const b = aaFrom && aaFrom.offsetParent ? aaFrom : $("#strip .s-aa"); if (!b || !b.offsetParent) return;
  const r = b.getBoundingClientRect();
  let top = r.bottom + 6; if (top + h > innerHeight - 8 && r.top - 6 - h >= 8) top = r.top - 6 - h;   // no room below: open upwards
  d.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + "px"; d.style.top = Math.max(8, top) + "px";
  d.style.transformOrigin = (top < r.top ? "bottom" : "top") + " right";
}
function openAa() {
  if (isMob()) { dlg(`<div id="aaBox">${aaHtml()}</div>`); return; }
  closePop(); clearTimeout(closeAa.t); const d = $("#aaDock"); d.getAnimations().forEach(a => a.cancel()); d.style.pointerEvents = "";
  d.innerHTML = `<div id="aaBox">${aaHtml()}</div>`; d.hidden = false; aaOn = true; aaExp(true); placeAa();
  document.addEventListener("focusin", aaAway);
  ($('[data-act="theme"][aria-pressed="true"]', d) || $("button", d)).focus({ preventScroll: true });
}
// back: Esc sends focus back to the Aa button
function closeAa(back) {
  if (!aaOn) return false; aaOn = false; aaExp(false); document.removeEventListener("focusin", aaAway);
  const d = $("#aaDock"), fin = () => { d.hidden = true; d.innerHTML = ""; d.style.pointerEvents = ""; d.getAnimations().forEach(a => a.cancel()); };
  if (back) { const b = aaFrom && aaFrom.isConnected ? aaFrom : $("#strip .s-aa"); if (b) b.focus({ preventScroll: true }); }
  clearTimeout(closeAa.t);
  if (calm()) fin(); else { d.style.pointerEvents = "none"; d.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96) translateY(-4px)" }], { duration: 100, easing: EASE, fill: "forwards" }); closeAa.t = setTimeout(() => { if (!aaOn) fin(); }, 100); }   // a timer, not onfinish: a background tab may hold animations
  return true;
}
document.addEventListener("pointerdown", e => { if (aaOn && !e.target.closest("#aaDock") && !e.target.closest('[data-act="aa"]')) closeAa(); }, true);   // a press anywhere else closes it
window.addEventListener("resize", placeAa);
// The list's width: dragged on its right edge, kept per device in ui.sideW (160 to 420px; 190 is the reference's width)
const SIDE_MIN = 160, SIDE_MAX = 420, SIDE_W = 190;
function setSideW(w) { w = Math.round(Math.min(SIDE_MAX, Math.max(SIDE_MIN, w || SIDE_W))); document.documentElement.style.setProperty("--sidew", w + "px"); const g = $("#sideGrip"); if (g) g.setAttribute("aria-valuenow", w); return w; }
(() => {
  const g = $("#sideGrip"); if (!g) return;
  g.addEventListener("pointerdown", e => {
    if (e.button !== 0) return; e.preventDefault(); g.setPointerCapture(e.pointerId); document.body.classList.add("resizing");
    const x0 = e.clientX, w0 = $("#side").getBoundingClientRect().width; let w = w0;
    const mv = ev => { w = w0 + ev.clientX - x0; setSideW(w); };
    const up = () => { g.removeEventListener("pointermove", mv); document.body.classList.remove("resizing");
      if (w < SIDE_MIN - 50) { setSideW(ui.sideW); sideTog(); return; }   // dragged well past the narrowest: hide the list, keep its width
      ui.sideW = setSideW(w); saveUi(); };
    g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up, { once: true }); g.addEventListener("pointercancel", up, { once: true });
  });
  g.addEventListener("dblclick", () => { ui.sideW = setSideW(SIDE_W); saveUi(); });
  g.addEventListener("keydown", e => { const d = e.key === "ArrowLeft" ? -10 : e.key === "ArrowRight" ? 10 : 0; if (!d) return; e.preventDefault(); ui.sideW = setSideW((ui.sideW || SIDE_W) + d); saveUi(); });
})();
function applyUi() {
  setSideW(ui.sideW); document.body.classList.toggle("nohead", !!ui.nohead && !isMob());
  const dark = matchMedia("(prefers-color-scheme: dark)").matches, th0 = pref("theme"), th = th0 === "auto" ? (dark ? "night" : "sand") : th0;
  const rt = document.documentElement; if (rt.dataset.theme && rt.dataset.theme !== th && !calm() && !document.hidden && !navigator.webdriver) { rt.classList.add("theming"); clearTimeout(applyUi.t); applyUi.t = setTimeout(() => rt.classList.remove("theming"), 320); }
  rt.dataset.theme = th; document.title = appName();
  const px = (isMob() ? { s: 16, m: 17, l: 19, xl: 21 } : { s: 14, m: 16, l: 18, xl: 20 })[pref("fs")] || 16;
  document.documentElement.style.setProperty("--fs", px + "px");
  $("#nTake").placeholder = isMob() ? "One-line takeaway" : "One-line takeaway, fill in whenever";
  grow();
  const mt = $('meta[name="theme-color"]'); if (mt) mt.content = th === "night" ? "#1D2125" : th === "ink" ? "#1F1F1F" : th === "sand" ? "#EFE8E0" : "#FFFFFF";
}

/* ---------- screens ---------- */
function parse() {
  const h = location.hash.replace(/^#\/?/, ""), i = h.indexOf("/"), a = i < 0 ? h : h.slice(0, i); let b = ""; try { b = decodeURIComponent(i < 0 ? "" : h.slice(i + 1)); } catch (e) {}
  if (a === "n" && D.notes[b] && !D.notes[b].del) return { s: "note", id: b };
  if (a === "tag" && b) return { s: "list", sel: { t: "tag", v: b } };
  if (a === "trash") return { s: "list", sel: { t: "trash" } };
  if (a === "f" && D.folders[b] && !D.folders[b].del) return { s: "list", sel: { t: "folder", v: b } };
  if (a === "today" && D.habits) return { s: "today" };
  if (a === "setup") return { s: "setup" };
  return { s: "home" };
}
function go(h) { if (location.hash === h || (!h && !location.hash.replace(/^#\/?$/, ""))) { if (!h && location.hash) history.replaceState(null, "", location.pathname + location.search); route(); } else location.hash = h; }
function route() {
  const r = parse(); leaveNote(r.s === "note" ? r.id : null); closePop(); slashHide();
  if (r.s === "home" && !isMob()) {
    // a wide screen has no separate list screen: show the note worked on last, or start one
    const ok = x => x && D.notes[x] && !D.notes[x].del, tabs = ui.tabs ? ui.tabs.filter(ok) : null;
    const id = tabs ? (tabs.includes(ui.last) ? ui.last : tabs[tabs.length - 1]) : ok(ui.last) ? ui.last : (live().sort((a, b) => b.u - a.u)[0] || {}).id;
    if (id) { history.replaceState(null, "", "#/n/" + id); return route(); }
    return newNote();
  }
  const from = screen; screen = r.s; listSel = r.sel || null; document.body.dataset.screen = screen;
  $("#side").setAttribute("role", isMob() && screen === "home" ? "main" : "complementary");   // on a phone the list is its screen's main content
  if (screen !== "note") { document.body.classList.remove("focus", "note-blank"); $("#fmt").classList.remove("on"); closeAa(); }
  if (screen === "today") { ui.seen = today(); saveUi(); }
  if (screen === "setup" && !setupMode) { const c = chain(); setupMode = { cost: !!(c && !c.free && !c.restarted) }; }   // opened by its address: same rule as the Edit button
  if (screen !== "setup") $("#setupP").innerHTML = "";
  if (screen === "note") openNote(r.id);
  renderAll(); grow();
  // a short fade when the screen changes (not on the first draw, and not between two notes)
  if (drawn && from !== screen) { const e = $({ note: "#noteP", list: "#listP", today: "#todayP", setup: "#setupP", home: "#side" }[screen]); if (e) { e.classList.remove("enter"); void e.offsetWidth; e.classList.add("enter"); } }
  drawn = true;
  if (screen === "note" && focusTitle) { focusTitle = false; const t = $("#nTitle"); if (!isMob() || !t.value) t.focus(); }
}
function openNote(id, force) {
  const n = D.notes[id]; if (!n) return;
  if (cur === id && edNote === id && ed && !force) return;
  addTab(id, ui.last);   // on any width, so a window that narrows for a moment does not drop notes from the tabs
  cur = id; ui.last = id; saveUi();
  $("#nTitle").value = n.title || ""; $("#nTake").value = n.take || ""; setState(""); growSoon();
  renderTags(); mountEditor(n); $("#noteP").scrollTop = 0; blankState(); takeState();
  if (!calm() && edNote) { const c = $("#noteP .col"); if (c) c.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 160, easing: EASE }); }
}
// Decided when a note opens and when the body loses the cursor, never on a key press, so nothing appears while typing.
function takeState() { const n = D.notes[cur]; document.body.classList.toggle("take-off", !!n && !(n.take || "").trim() && !(n.body || "").trim()); }
// The title and the takeaway are one logical line each, shown on as many screen lines as they need.
function grow() { ["#nTitle", "#nTake"].forEach(q => { const e = $(q); if (!e.offsetParent) return; e.style.height = "auto"; const h = e.scrollHeight; e.style.height = h > 0 ? h + "px" : ""; }); }   // 0 = not measurable yet: keep the natural height
// measure again once the screen has settled and the fonts are in (a phone can lay the note out before either)
const growSoon = () => requestAnimationFrame(() => requestAnimationFrame(grow));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(growSoon);
window.addEventListener("resize", growSoon); if (window.visualViewport) visualViewport.addEventListener("resize", growSoon);
function renderTags() {
  const n = D.notes[cur]; if (!n) return;
  $("#nTags").innerHTML = (n.tags || []).map(t => `<span class="chip ${tagCol(t) ? "fc" : ""}"${tagCol(t) ? ` style="${fcCss(tagCol(t))}"` : ""}><a href="#/tag/${enc(t)}">${esc(t)}</a><button class="x" type="button" data-act="tag-rm" data-v="${esc(t)}" aria-label="Remove tag ${esc(t)}">${I("x")}</button></span>`).join("") + `<button class="chip add" type="button" data-act="tag-add">+ tag</button><span class="n-state" aria-hidden="true">${esc(stateTxt)}</span>`;
  blankState();
}
// On a phone a blank note shows Aa in its header; a written one shows Saved and the menu.
function blankState() { const n = D.notes[cur]; document.body.classList.toggle("note-blank", !!n && blank(n) && !(n.tags || []).length); }
function renderAll() { renderStrip(); renderTabs(); renderSide(); renderMain(); renderBar(); }
/* ---------- tabs: every note opened on a wide screen; kept on this device only ---------- */
const tabName = n => (blank(n) ? "New note" : titleOf(n));
function addTab(id, from) { const t = ui.tabs || (ui.tabs = []); if (t.includes(id)) return; const i = t.indexOf(from); t.splice(i < 0 ? t.length : i + 1, 0, id); }
function closeTab(id) {   // the tab narrows and fades, then closes
  const el = $(`.tab[data-tab="${id}"]`); if (!el || calm() || el.dataset.closing) return closeNow(id);
  el.dataset.closing = 1; el.style.pointerEvents = "none"; const w = el.offsetWidth + "px";
  el.animate([{ opacity: 1, minWidth: w, maxWidth: w }, { opacity: 0, minWidth: "0px", maxWidth: "0px", marginLeft: "-2px" }], { duration: 160, easing: EASE, fill: "forwards" }).onfinish = () => closeNow(id);
}
let lastTabs = null;
function closeNow(id) {
  const t = ui.tabs || [], i = t.indexOf(id); if (i < 0) return;
  t.splice(i, 1); saveUi();
  if (screen === "note" && cur === id) { const next = t[Math.min(i, t.length - 1)]; go(next ? "#/n/" + next : "#/"); }   // the tab to its right takes its place, else the one to its left
  else renderTabs();
}
function renderTabs() {
  const el = $("#tabs"), on = !isMob() && (screen === "note" || screen === "list");
  $("#main").classList.toggle("tabbed", on); el.hidden = !on; if (!on) return;
  ui.tabs = (ui.tabs || []).filter(id => D.notes[id] && !D.notes[id].del);   // a trashed or emptied note loses its tab
  const hid = document.body.classList.contains("focus");
  el.innerHTML = `<button class="icb tab-side" type="button" data-act="side" aria-label="${hid ? "Show the list" : "Hide the list"}" title="${hid ? "Show the list" : "Hide the list"} (⌘\\)">${I(hid ? "side" : "sideX")}</button>` + ui.tabs.map(id => { const n = D.notes[id], act = screen === "note" && cur === id, nm = esc(tabName(n));
    return `<div class="tab ${act ? "on" : ""}" data-tab="${id}" draggable="true"><a class="tab-a" href="#/n/${id}"${act ? ' aria-current="page"' : ""} title="${nm}">${I("file")}<span class="t">${nm}</span></a><button class="tab-x" type="button" data-act="tab-close" data-id="${id}" aria-label="Close ${nm}" title="Close (⌥W)">${I("x")}</button></div>`; }).join("")
    + `<button class="icb tab-new" type="button" data-act="new" aria-label="New note" title="New note (⌥⇧N)" aria-keyshortcuts="Alt+Shift+N">${I("plus")}</button>`;
  // the open tab is scrolled into view (smoothly, by the bar's own scroll-behavior); only the bar scrolls, nothing around it
  const a = $(".tab.on", el); if (a) { const l = a.offsetLeft - 8, r = a.offsetLeft + a.offsetWidth + 8 - el.clientWidth; if (l < el.scrollLeft) el.scrollLeft = l; else if (r > el.scrollLeft) el.scrollLeft = r; }
  if (!el.dataset.wheel) { el.dataset.wheel = 1;   // a mouse wheel scrolls the tabs sideways: big wheel steps glide, a trackpad's small ones follow the finger
    el.addEventListener("wheel", e => { if (e.ctrlKey || el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1); e.preventDefault();
      if (Math.abs(d) >= 40) el.scrollBy({ left: d, behavior: "smooth" }); else { el.style.scrollBehavior = "auto"; el.scrollLeft += d; el.style.scrollBehavior = ""; } }, { passive: false }); }
  if (lastTabs && !calm()) ui.tabs.filter(id => !lastTabs.includes(id)).forEach(id => { const x = $(`.tab[data-tab="${id}"]`, el); if (x) x.animate([{ opacity: 0, transform: "translateY(4px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: EASE }); });   // a new tab rises in
  lastTabs = ui.tabs.slice();
}
// While typing only the open tab's words change: nothing else is redrawn.
function tabLabel() { const n = D.notes[cur], s = $(`.tab[data-tab="${cur}"] .t`); if (n && s) { const t = tabName(n); if (s.textContent !== t) { s.textContent = t; s.parentNode.title = t; } } }
const appName = () => (ui.name || "").trim() || "Preparation Tracker";
function renderStrip() {
  if ($("#nameIn")) return;   // keep a rename in progress
  const c = chain(), td = today(); let h = `<span class="s-l"><button class="s-side" data-act="side" type="button" aria-label="Hide or show the note list" title="Hide or show the list (⌘\\)">${I("side")}</button><kbd class="s-kbd">⌘\\</kbd><button class="s-name" data-act="name" type="button" title="Click to rename">${esc(appName())}</button></span><span class="s-mid">`;
  const hh = !!ui.nohead, gear = isMob() ? "" : `<button class="icb s-set" type="button" data-act="settings" aria-haspopup="menu" aria-label="Settings" title="Settings">${I("settings")}</button>`;
  // the header's hide handle hangs from the middle of its bottom edge, right where the header folds up to (asked for by the owner)
  const hide = isMob() ? "" : `<button class="s-hide" type="button" data-act="head" aria-label="${hh ? "Keep the header shown" : "Hide the header"}" title="${hh ? "Keep the header shown" : "Hide the header"} (⌘⇧\\)">${I(hh ? "chevD" : "chevU")}</button>`;
  const mob = isMob(); let p = "";   // a wide screen: the Day pill, its ticks and the upcoming habit sit top right (asked for by the owner)
  if (c && screen === "today" && !mob) {}   // the habits page needs no habit pill above it (asked for by the owner)
  else if (c) {
    const l = hlist(td), done = l.filter(x => ticked(td, x.id)).length, all = done === l.length, lt = l.filter(x => !ticked(td, x.id) && isLate(x)).sort((a, b) => mins(a.by) - mins(b.by))[0];
    // one pill holds the day button and the habit marks (buttons can't nest): the day and its count open Today;
    // on Today the pill is marked as the page you are on and the day button goes back to the notes
    const onT = screen === "today";
    p += `<div class="s-pill ${onT ? "on" : ""}" role="group" aria-label="Today's habits"><button class="s-day ${onT ? "on" : ""}" data-act="${onT ? "notes" : "today"}" type="button" title="${onT ? "Go to notes (Esc)" : "Go to habits"}"${onT ? ' aria-current="page"' : ""}><span class="s-d">Day ${c.day}</span><span class="s-n ${all ? "ok" : ""}">${all ? "All done" : `${done} of ${l.length} done`}</span></button>`;
    p += l.map(x => { const ok = ticked(td, x.id), late = !ok && isLate(x); return `<button class="s-h ${ok ? "ok" : late ? "late" : ""}" data-act="tick" data-id="${x.id}" type="button" aria-pressed="${ok}" aria-label="${ok ? "Untick" : "Tick"} ${esc(x.name)}${late ? " (late)" : ""}" data-tip="${esc(x.name)}">${I(ok ? "circleCheck" : late ? "clock" : "circle")}</button>`; }).join("");
    const up = mob ? null : habNow();
    if (up && up.tx) p += `<span class="s-up ${up.cls}" title="${up.say ? esc(up.say) : "Coming up next"}">${esc(up.tx)}</span>`;
    p += `</div>`;
    if (lt && mob) p += `<span class="s-late">${esc(lt.name)} was due ${esc(short(lt.by))} · counts until 03:00</span><button class="s-tick" data-act="tick" data-id="${lt.id}" type="button">Tick</button>`;
  } else p += `<div class="s-pill"><button class="s-day" data-act="setup" type="button">Set up habits</button></div>`;
  $("#strip").innerHTML = mob ? h + p + `</span><span class="s-r">${syncBtn()}</span>` : h + `</span><span class="s-r">${p}${syncBtn()}${gear}</span>${hide}`;
}
// What needs you now, said after the habit ticks top right: the next habit, a late one, a missed day or a restarted chain.
function todayState() {
  const c = chain(), td = today(); if (!c) return null;
  const l = hlist(td), done = l.filter(x => ticked(td, x.id)).length;
  return { c, td, l, done, all: done === l.length };
}
// the best chain as the Today head shows it: a past best (counted without its last day) or this chain, if longer
const bestOf = (c, all) => Math.max(c.best - 1, c.day - 1 + (all ? 1 : 0));
const byDue = (a, b) => (a.by ? mins(a.by) : 1e5) - (b.by ? mins(b.by) : 1e5);
function habNow() {
  const s = todayState(); if (!s) return null;
  const { c, td, l, all } = s, left = l.filter(x => !ticked(td, x.id)).sort(byDue), late = left.find(isLate), nx = left[0];
  const next = nx ? `Up next · ${nx.name}${nx.by ? " · " + short(nx.by) : ""}` : "";
  if (all) return { s, cls: "ok", ic: "circleCheck", tx: "" };
  if (late) return { s, cls: "late", ic: "clock", tx: `${late.name} late · ${short(late.by)}`, say: `${late.name} was due ${short(late.by)}. It still counts until 03:00.` };
  if (c.restarted) return { s, cls: "miss", ic: "refresh", tx: `Chain restarted · ${next}`, say: `Two days were missed, so the chain started again at day 1. Best chain ${bestOf(c, all)}.` };
  if (c.missed) return { s, cls: "miss", ic: "x", tx: `Missed yesterday · ${next}`, say: "Yesterday was missed. Miss today too and the chain restarts." };
  return { s, cls: "next", ic: "circle", tx: next };
}
function noteRow(n, cls, filed, depth) {
  const mob = isMob(), sel = screen === "note" && cur === n.id, take = n.take || (filed ? "No takeaway yet" : "");
  const row = `<a class="row ${cls || ""} ${sel ? "sel" : ""}"${depth != null ? ` style="--d:${depth}"` : ""} href="#/n/${n.id}" data-n="${n.id}" draggable="${!mob}"><span class="t">${esc(titleOf(n))}${mob && take ? `<span class="t2">${esc(take)}</span>` : ""}</span>${mob && !filed ? `<span class="n">${when(n.u)}</span>` : ""}</a>`;
  return mob ? `<div class="sw"><div class="sw-acts"><button type="button" class="a-move" data-act="move" data-id="${n.id}">Move</button><button type="button" class="a-trash" data-act="trash" data-id="${n.id}">Trash</button></div>${row}</div>` : row;
}
/* ---------- search in the list: a field over the New note row, results in place of the sections ---------- */
let sideQ = null, hitSel = 0, hits = [];
const hlq = (s, q) => { if (!q) return esc(s); const lo = s.toLowerCase(), out = []; let i = 0, j; while ((j = lo.indexOf(q, i)) > -1) { out.push(esc(s.slice(i, j)), `<mark>${esc(s.slice(j, j + q.length))}</mark>`); i = j + q.length; } out.push(esc(s.slice(i))); return out.join(""); };
function drawHits() {
  const box = $("#sRes"); if (!box) return;
  const q = (sideQ || "").trim().toLowerCase(), all = live().sort((a, b) => b.u - a.u), inT = n => titleOf(n).toLowerCase().includes(q);
  hits = q ? all.filter(n => [titleOf(n), n.take, (n.tags || []).join(" "), plain(n.body)].join(" ").toLowerCase().includes(q)).sort((a, b) => inT(b) - inT(a)) : all.slice(0, 8);
  hitSel = Math.min(hitSel, Math.max(0, hits.length - 1));
  const snip = n => { if (!q || inT(n)) return n.take ? esc(n.take) : ""; const t = [n.take, plain(n.body)].join(" ").replace(/[#*`>]+|\\(?=\[)/g, " ").replace(/\s+/g, " "), k = t.toLowerCase().indexOf(q); if (k < 0) return (n.tags || []).length ? esc("#" + n.tags.join(" #")) : ""; const a = Math.max(0, k - 24); return (a ? "…" : "") + hlq(t.slice(a, k + q.length + 48), q); };
  box.innerHTML = `<div class="sr-cap">${q ? `${hits.length} ${hits.length === 1 ? "note" : "notes"}` : "Recent"}</div>` + (hits.length ? hits.map((n, i) => { const s = snip(n), f = folderOf(n);
    return `<a class="row hit ${i === hitSel ? "cur" : ""} ${screen === "note" && cur === n.id ? "sel" : ""}" href="#/n/${n.id}" role="option" aria-selected="${i === hitSel}" data-hit="${i}">${I("file")}<span class="hb2"><span class="t">${hlq(titleOf(n), q)}</span>${s ? `<span class="hs">${s}</span>` : ""}</span><span class="n">${esc(f ? D.folders[f].name : "Drafts")}</span></a>`; }).join("") : `<div class="side-empty">No note matches “${esc(sideQ.trim())}”.</div>`);
  const on = $(".hit.cur", box); if (on) on.scrollIntoView({ block: "nearest" });
}
function openFind() {
  if (isMob()) return quickOpen();
  if (document.body.classList.contains("focus")) document.body.classList.remove("focus");
  if (sideQ !== null) { const i = $("#sideQ"); if (i) { i.focus(); i.select(); } return; }
  const rest = $$("#side > :not(.side-top)"), go2 = () => {
    sideQ = ""; hitSel = 0; renderSide();
    const sq = $(".sq"), inp = $("#sideQ"), res = $("#sRes"); if (!inp) return; inp.focus();
    if (!calm()) { sq.animate([{ clipPath: "inset(0 0 0 calc(100% - 32px) round 8px)", opacity: .6 }, { clipPath: "inset(0 0 0 0 round 8px)", opacity: 1 }], { duration: 240, easing: EASE }); res.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: 40, easing: EASE, fill: "backwards" }); }
  };
  if (calm() || !rest.length) return go2();
  rest.forEach(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: "ease-out", fill: "forwards" })); setTimeout(go2, 110);
}
function closeFind(keepFocus) {
  if (sideQ === null) return; const sq = $(".sq"), res = $("#sRes");
  const fin = () => { sideQ = null; renderSide(); if (!calm()) $$("#side > :not(.side-top)").forEach(e => e.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: EASE })); if (!keepFocus) { const f = $("#side .find"); if (f) f.focus({ preventScroll: true }); } };
  if (calm() || !sq) return fin();
  sq.animate([{ clipPath: "inset(0 0 0 0 round 8px)", opacity: 1 }, { clipPath: "inset(0 0 0 calc(100% - 32px) round 8px)", opacity: 0 }], { duration: 180, easing: EASE, fill: "forwards" });
  if (res) res.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-4px)" }], { duration: 150, easing: "ease-in", fill: "forwards" });
  setTimeout(fin, 170);
}
/* a hidden list peeks out as a floating panel while the pointer is at the left edge, on the list button or on the panel itself */
document.body.insertAdjacentHTML("beforeend", `<div id="peek" aria-hidden="true"></div>`);
let peekT = 0;
const peekKeep = el => !!(el && el.closest && (el.closest("#peek") || el.closest("#side") || el.closest(".s-side") || el.closest("#pop") || el.closest("#dlg")));
// The list hides and comes back from the button at its own bottom (no header button, asked for by the owner): a hidden
// list peeks out when the pointer reaches the left edge, and the same button there brings it back for good.
function sideTog() { const on = document.body.classList.toggle("focus"); peek(false); sideLbl(); return on; }
// The header hides too (asked for by the owner): its button shows while it is hovered; a hidden header slides back in
// as a floating bar when the pointer reaches the top edge, and the same button there keeps it shown. Kept per device.
function headTog() { ui.nohead = !ui.nohead; saveUi(); document.body.classList.toggle("nohead", !!ui.nohead && !isMob()); document.body.classList.remove("hpeek"); renderStrip(); }
document.body.insertAdjacentHTML("beforeend", `<div id="hpeek" aria-hidden="true"></div>`);
$("#hpeek").addEventListener("mouseenter", () => document.body.classList.add("hpeek"));
$("#strip").addEventListener("mouseleave", () => { if (!document.body.classList.contains("hpeek")) return;
  clearTimeout(headTog.t); headTog.t = setTimeout(() => { if (!$("#strip").matches(":hover") && $("#pop").hidden && !aaOn && !$("#nameIn")) document.body.classList.remove("hpeek"); }, 300); });
function sideLbl() { const on = document.body.classList.contains("focus"), t = on ? "Show the list" : "Hide the list";
  $$("#tabs .tab-side").forEach(b => { b.setAttribute("aria-label", t); b.title = t + " (⌘\\)"; b.innerHTML = I(on ? "side" : "sideX"); }); }
function peek(on) {
  const b = document.body; clearTimeout(peekT);
  if (on && b.classList.contains("focus") && !isMob()) { if (!b.classList.contains("peek")) { b.classList.add("peek"); renderSide(); } return; }
  if (!on) peekT = setTimeout(() => { if ($("#side").contains(document.activeElement) && document.activeElement.id === "sideQ") return; b.classList.remove("peek"); }, 260);
}
document.addEventListener("mouseover", e => { const t = e.target; if (t.closest && (t.closest("#peek") || t.closest(".s-side") || (document.body.classList.contains("peek") && peekKeep(t)))) peek(true); });
document.addEventListener("mouseout", e => { if (document.body.classList.contains("peek") && !peekKeep(e.relatedTarget)) peek(false); });
// picking a note, or docking the list, closes the peek at once
document.addEventListener("click", e => { const b = document.body; if (!b.classList.contains("peek")) return; if ((e.target.closest && e.target.closest('#side a[href^="#/"]')) || (e.target.closest && e.target.closest(".s-side"))) { clearTimeout(peekT); b.classList.remove("peek"); } }, true);
document.addEventListener("input", e => { if (e.target.id === "sideQ") { sideQ = e.target.value; hitSel = 0; drawHits(); } });
document.addEventListener("keydown", e => {
  if (e.target.id !== "sideQ") return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (e.target.value) { e.target.value = sideQ = ""; drawHits(); } else closeFind(); }
  else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && hits.length) { e.preventDefault(); hitSel = (hitSel + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; drawHits(); }
  else if (e.key === "Enter" && hits[hitSel]) { e.preventDefault(); go("#/n/" + hits[hitSel].id); }
}, true);
function renderSide() {
  if ($("#sideIn")) return;
  if (sideQ !== null && $("#sideQ") && !isMob()) return drawHits();   // keep the field (and what is typed) while the results follow the data
  const mob = isMob(), pins = pinned(), inbox = inFolder(null).filter(n => !n.pin), tags = tagCounts(), tr = Object.values(D.notes).filter(n => n.del && !n.gone).length;
  // sections fold on a wide screen, split by hairlines; a phone keeps plain captions
  const div = mob ? "" : `<div class="sdiv" role="separator"></div>`, open = k => mob || !(ui.sec || {})[k];
  const cap = (k, label, n, more) => mob ? `<div class="cap"${k === "inbox" ? ' data-drop="inbox"' : ""}>${label}</div>`
    : `<div class="cap-row"><button class="cap" type="button" data-act="sec" data-v="${k}" aria-expanded="${open(k)}"${k === "inbox" ? ' data-drop="inbox" title="Notes not in a folder yet. Drop a note here to take it out of its folder."' : ""}>${I("chevR")}${label}${n ? `<span class="n">${n}</span>` : ""}</button>${more || ""}</div>`;
  let h = mob ? `<div class="m-head"><div class="m-nav">${syncBtn()}<button class="icb m-new" type="button" data-act="new" aria-label="New note">${I("compose")}</button></div><h1>Notes</h1><button class="m-search" type="button" data-act="find">${I("search")}<span>Search</span></button></div>` : `<div class="side-top"><button class="newnote" data-act="new" type="button" title="New note (⌥⇧N)" aria-keyshortcuts="Alt+Shift+N">${I("plus")}<span class="t">New note</span><kbd aria-hidden="true">⌥⇧N</kbd></button><button class="find" data-act="find" type="button" aria-label="Search notes" title="Search notes (⌘K)" aria-keyshortcuts="Meta+K" aria-expanded="${sideQ !== null}">${I("search")}</button>${sideQ !== null ? `<div class="sq" role="search"><span class="sq-ic">${I("search")}</span><input id="sideQ" type="text" value="${esc(sideQ)}" placeholder="Search notes" autocomplete="off" spellcheck="false" aria-label="Search notes" aria-controls="sRes"><button class="sq-x" type="button" data-act="find-close" aria-label="Close search" title="Close (Esc)">${I("x")}</button></div>` : ""}</div>`;   // New note and a search button share a row; search opens as a field over the row, and its results replace the list until it closes
  if (!mob && sideQ !== null) { $("#side").innerHTML = h + `<div class="s-res" id="sRes" role="listbox" aria-label="Search results"></div>`; drawHits(); return; }
  h += div;
  if (pins.length) h += cap("pin", "Pinned", pins.length) + (open("pin") ? `<div class="sec-b" data-sec="pin">${pins.map(n => noteRow(n)).join("")}</div>` : "") + div;
  const sortB = `<button class="icb cap-x" type="button" data-act="sort" aria-label="Sort notes" title="Sort notes">${I("sort")}</button>`;
  h += cap("inbox", "Drafts", inbox.length, sortB) + (!open("inbox") ? "" : `<div class="sec-b" data-sec="inbox">` + (inbox.length ? inbox.map(n => noteRow(n)).join("") : mob ? `<div class="sub" style="padding:11px 0;font-size:14px">Nothing waiting. Tap the pencil to write.</div>` : `<div class="side-empty">Nothing here. New notes land in Drafts.</div>`) + `</div>`);
  // folders open and close like an accordion; an open one shows its folders first, then its notes
  // one thing looks selected at a time: the open note's row, or the open folder view's own row; a folder's colour is only a small dot before its count (the icon stays a plain outline)
  const frow = (f, d) => {
    const open = !!ui.open[f.id], n = under(f.id), sel = screen === "list" && listSel && listSel.t === "folder" && listSel.v === f.id, sub = kids(f.id), notes = inFolder(f.id);
    if (mob) return `<a class="row fc" style="${fcCss(fcOf(f))}" href="#/f/${f.id}">${I("folder")}<span class="t">${esc(f.name)}</span><span class="n">${n}${I("chevR")}</span></a>`;
    return `<div class="fg" style="${fcCss(fcOf(f))}"><div class="row fold ${open ? "open" : ""} ${sel ? "sel" : ""}" style="--d:${d}" data-drop="${f.id}" data-id="${f.id}" draggable="true" title="Drag to reorder"><button class="fold-b" type="button" data-act="fold" data-id="${f.id}" aria-expanded="${open}"${sel ? ' aria-current="page"' : ""}>${I("chevR")}<span class="fi">${I("folder")}</span><span class="t">${esc(f.name)}</span></button><button class="more add" type="button" data-act="new-in" data-id="${f.id}" aria-label="New note in ${esc(f.name)}" title="New note in ${esc(f.name)}">${I("plus")}</button><button class="more" type="button" data-act="folder-menu" data-id="${f.id}" aria-label="Folder actions">${I("dots")}</button><span class="n">${n}</span></div>` + (open && d < 8 && (sub.length || notes.length) ? `<div class="fg-in" style="--d:${d}">` + sub.map(k => frow(k, d + 1)).join("") + notes.map(x => noteRow(x, "in", false, d)).join("") + `</div>` : "") + `</div>`;
  };
  const addF = `<button class="icb cap-x cap-add" type="button" data-act="newfolder" aria-label="New folder" title="New folder">${I("plus")}</button>`;
  h += div + cap("folders", "Folders", 0, addF) + (!open("folders") ? "" : `<div class="sec-b" data-sec="folders">` + kids(null).map(f => frow(f, 0)).join("") + `</div>`);
  if (!mob) h += `<div class="side-end">` + (tags.length ? div : "");   // Tags and Trash sit at the bottom of a wide screen's list
  // a long tag list starts folded on a wide screen; the choice is kept once made
  const tOpen = mob || (ui.tags == null ? tags.length <= 3 : !!ui.tags) || (screen === "list" && listSel && listSel.t === "tag");
  if (tags.length) h += (mob ? `<div class="cap">Tags</div>` : `<button class="cap" type="button" data-act="tags" aria-expanded="${tOpen}">${I("chevR")}Tags${tOpen ? "" : `<span class="n">${tags.length}</span>`}</button>`) + (!tOpen ? "" : `<div class="sec-b" data-sec="tags">` + tags.map(([t, n]) => { const sel = screen === "list" && listSel && listSel.t === "tag" && listSel.v === t ? "sel" : "", c = tagCol(t), st = c ? ` style="${fcCss(c)}"` : "";
    // a wide screen gives each tag a ⋯ menu for its colour, as folders have; a phone sets it on the tag's own screen
    return mob ? `<a class="row ${sel} ${c ? "fc" : ""}"${st} href="#/tag/${enc(t)}">${I("tag")}<span class="t">${esc(t)}</span><span class="n">${n}</span></a>`
      : `<div class="row tagrow ${sel} ${c ? "fc" : ""}"${st}><a class="tag-a" href="#/tag/${enc(t)}">${I("tag")}<span class="t">${esc(t)}</span></a><button class="more" type="button" data-act="tag-menu" data-v="${esc(t)}" aria-label="Colour for ${esc(t)}" title="Colour, rename, delete">${I("dots")}</button><span class="n">${n}</span></div>`; }).join("") + `</div>`);
  // Trash is a footer of its own under a 1px line (asked for by the owner), not one more row under Tags
  const trash = `<a class="row ${mob ? "mut " : ""}${screen === "list" && listSel && listSel.t === "trash" ? "sel" : ""}" href="#/trash" data-drop="trash">${I("trash")}<span class="t">Trash</span>${tr ? `<span class="n">${tr}</span>` : ""}</a>`;
  h += mob ? `<div class="sec-b">${trash}</div>` : `</div><div class="side-foot">${div}<div class="side-bar">${trash}</div></div>`;   // Trash sits alone at the very bottom; the list button is at the left end of the tab bar
  // each section scrolls on its own; keep where each one was scrolled across a redraw
  const keep = {}; $$("#side .sec-b").forEach(x => { keep[x.dataset.sec] = x.scrollTop; });
  $("#side").innerHTML = h;
  $$("#side .sec-b").forEach(x => { if (keep[x.dataset.sec]) x.scrollTop = keep[x.dataset.sec]; });
  const on = $("#side .sec-b .row.sel"); if (on) { const b = on.closest(".sec-b"), r = on.getBoundingClientRect(), br = b.getBoundingClientRect(); if (r.top < br.top || r.bottom > br.bottom) on.scrollIntoView({ block: "nearest" }); }   // the open note stays in view
}
function renderPath() {
  const n = D.notes[cur], out = []; if (n) for (let f = folderOf(n), i = 0; f && i < 8; f = parentOf(D.folders[f]), i++) out.unshift(isMob() ? `<span>${esc(D.folders[f].name)}</span>` : `<a href="#/f/${f}">${esc(D.folders[f].name)}</a>`);
  $("#nPath").innerHTML = out.join("<span>/</span>");
}
function renderMain() {
  if (screen === "note") renderPath();
  $("#noteP").hidden = screen !== "note"; $("#listP").hidden = screen !== "list"; $("#todayP").hidden = screen !== "today"; $("#setupP").hidden = screen !== "setup";
  if (screen === "list") renderList(); else if (screen === "today") renderToday(); else if (screen === "setup") renderSetup();
}
function renderList() {
  const s = listSel, mob = isMob(), pf = mob && s.t === "folder" && D.folders[s.v] ? parentOf(D.folders[s.v]) : null;
  const back = pf && D.folders[pf] ? `<a class="back" href="#/f/${pf}">${I("chevL")}${esc(D.folders[pf].name)}</a>` : `<a class="back" href="#">${I("chevL")}Notes</a>`;
  const G = x => mob && x && !x.startsWith('<p class="empty"') ? `<div class="grp">${x}</div>` : x;   // a phone groups the rows on one rounded card
  const lrow = (n, meta) => `<a class="lrow" href="#/n/${n.id}"><span class="t"><b>${esc(titleOf(n))}</b><span>${esc(n.take || "No takeaway yet")}</span></span>${meta ? `<span class="m">${esc(meta)}</span>` : ""}</a>`;
  let h = back;
  if (s.t === "tag") {
    const ns = live().filter(n => (n.tags || []).includes(s.v)).sort((a, b) => b.u - a.u);
    h += `<h1>${I("tag")}<span style="flex:1">${mob ? "" : "Tagged "}${esc(s.v)}</span><button class="icb" type="button" data-act="tag-menu" data-v="${esc(s.v)}" aria-label="Tag colour">${I("dots")}</button></h1>` + G(ns.length ? ns.map(n => lrow(n, folderOf(n) ? D.folders[n.folder].name : "Drafts")).join("") : `<p class="empty">No notes carry this tag now.</p>`);
  } else if (s.t === "folder") {
    const f = D.folders[s.v], ns = inFolder(s.v), sub = kids(s.v);
    h += `<h1><span style="flex:1">${esc(f.name)}</span>${mob ? `<button class="icb" type="button" data-act="new-in" data-id="${f.id}" aria-label="New note in ${esc(f.name)}">${I("compose")}</button>` : ""}<button class="icb" type="button" data-act="folder-menu" data-id="${f.id}" aria-label="Folder actions">${I("dots")}</button></h1>` + G(sub.map(k => `<a class="row fc sub" style="${fcCss(fcOf(k))}" href="#/f/${k.id}">${I("folder")}<span class="t">${esc(k.name)}</span><span class="n">${under(k.id)}${I("chevR")}</span></a>`).join("") + (ns.length ? (mob ? ns.map(n => noteRow(n, "", true)).join("") : ns.map(n => lrow(n)).join("")) : sub.length ? "" : `<p class="empty">Nothing filed here yet. Move a note in from Drafts.</p>`));
  } else {
    const ns = Object.values(D.notes).filter(n => n.del && !n.gone).sort((a, b) => b.del - a.del);
    h += `<h1><span style="flex:1">Trash</span>${ns.length ? `<button class="btn danger" type="button" data-act="empty-trash">Empty Trash</button>` : ""}</h1><p class="sub" style="margin:0 0 4px">Notes stay here for 30 days.</p>` + G(ns.length ? ns.map(n => `<div class="lrow"><span class="t"><b>${esc(titleOf(n))}</b><span>${esc(n.take || firstLine(n.body) || "")}</span></span><button class="btn" type="button" data-act="restore" data-id="${n.id}">Restore</button><button class="btn danger" type="button" data-act="purge" data-id="${n.id}">Delete</button></div>`).join("") : `<p class="empty">Trash is empty.</p>`);
  }
  $("#listP").innerHTML = `<div class="lp">${h}</div>`;
}
function renderToday() {
  const c = chain(), td = today(); if (!c) return;
  const mob = isMob(), l = hlist(td), d = D.days[td] || { t: {}, w: 0 }, open = l.filter(h => !ticked(td, h.id)), nxt = open.slice().sort((a, b) => (a.by ? mins(a.by) : 1e9) - (b.by ? mins(b.by) : 1e9))[0], left = nxt ? [nxt, ...open.filter(h => h !== nxt)] : [], all = !left.length, hit = all && c.day === c.target;
  const many = l.length === 1 ? "habit" : NUM[l.length] || l.length;
  // four looks: done, today (a ring; done and ringed once today is complete), missed, ahead
  let sq = ""; for (let i = 1; i <= c.target; i++) { const m = c.marks[i - 1]; sq += i < c.day ? `<i class="${m}" title="Day ${i} · ${m === "miss" ? "missed" : "done"}">${m === "miss" ? "×" : i}</i>` : i === c.day ? `<i data-t class="${all ? "done" : "today"}" title="Day ${i} · today${all ? " · done" : ""}">${i}</i>` : `<i title="Day ${i} · ahead">${i}</i>`; }
  const cols = Math.ceil(c.target / Math.ceil(c.target / 21));   // 21 a row; a longer target is spread over even rows
  // the day rolls over at 03:00, not midnight; say when, and how long is left
  const now = new Date(), roll = new Date(now); roll.setHours(DAY_H, 0, 0, 0); if (roll <= now) roll.setDate(roll.getDate() + 1);
  const left_m = Math.max(1, Math.round((roll - now) / 6e4)), inT = (left_m >= 60 ? Math.floor(left_m / 60) + "h " : "") + (left_m % 60) + "m";
  const streak = c.day - 1 + (all ? 1 : 0), best = bestOf(c, all);   // days of this chain behind you (the one allowed miss included, as the chain held) plus today once done
  const cont = ui.last && D.notes[ui.last] && !D.notes[ui.last].del ? D.notes[ui.last] : null;
  const hrow = (h, next, last) => {
    const ok = ticked(td, h.id), late = !ok && isLate(h), by = h.by ? short(h.by) : "";
    // a self-ticking habit shows its progress once something is written, its time before that
    const auto = h.auto > 0 && !ok && ((d.w || 0) > 0 || !by) ? `${Math.min(d.w || 0, h.auto)} of ${h.auto} lines · ticks itself` : "";
    let sub, mt;
    if (mob) {   // a phone says it shorter and puts a self-ticking habit's progress under its name
      sub = next ? ["Next", by, h.min && "min " + h.min].filter(Boolean).join(" · ") : auto;
      mt = ok ? "Done " + hhmm(d.t[h.id]) : late ? "late · counts until 03:00" : "";
    } else {
      sub = next ? ["Next", by && "by " + by, h.where, h.min && "minimum " + h.min].filter(Boolean).join(" · ") : "";
      mt = ok ? "Done " + hhmm(d.t[h.id]) : auto || (late ? "late · counts until 03:00" : !next && by ? "by " + by : "");
    }
    return `<button class="hb ${ok ? "ok" : ""} ${late ? "late" : ""} ${next ? "next" : ""} ${last ? "last" : ""}" data-act="tick" data-id="${h.id}" type="button" aria-pressed="${ok}" title="${ok ? "Click to untick" : "Click to tick"}"><span class="bx">${I("check")}</span><span class="nm"><b>${esc(h.name)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</span><span class="mt">${esc(mt)}</span></button>`;
  };
  let h = (mob ? "" : `<button class="t-back" type="button" data-act="notes" title="Go to notes (Esc)">${I("chevL")}Go to notes<kbd>Esc</kbd></button>`) + `<div class="t-head">${hit ? `<h1>${c.day} of ${c.target}</h1><span class="go">Next target: day ${target(c.day + 1)}</span>` : `<h1>Day ${c.day} of ${c.target}</h1>${c.restarted && ui.ack !== td ? "" : `<span class="sub">${dayLabel(td)} · <span class="t-roll" title="The day rolls over at 03:00, not midnight, so anything done after midnight still counts for the day before.">Resets at 03:00 <span class="t-in">(in ${inT})</span></span></span>`}<span class="meta" title="Streak: days of this chain behind you, plus today once it is done. One missed day keeps the chain; two in a row restart it.">Streak ${streak} · Best ${best} · Restarts ${c.restarts}</span>`}</div><div class="chain" style="--cols:${cols}" role="img" aria-label="Day ${c.day} of ${c.target}: ${c.marks.filter(m => m === "done").length + (all ? 1 : 0)} done, ${c.marks.filter(m => m === "miss").length} missed">${sq}</div>`;
  if (c.restarted && ui.ack !== td) h += `<p class="t-say">Two days missed, so the chain starts again. ${mob ? `Best chain ${best}.` : `Same ${many}, or make ${l.length === 1 ? "it" : "them"} smaller?`} Editing is free today.</p><div class="t-foot two"><button class="btn pri" type="button" data-act="keep">Keep the same ${l.length === 1 ? "habit" : "habits"}</button><button class="btn" type="button" data-act="edit-habits">Make ${l.length === 1 ? "it" : "them"} smaller</button></div>`;
  else if (hit) {
    // day 21 (and every later target): only what the day earned
    const back = live().find(n => n.title === "21 days: what changed");
    h += `<div class="t-21">${D.habits.list.length < 4 ? `<button class="btn" type="button" data-act="add4">Add a 4th habit, chain kept</button>` : ""}${back ? `<a class="t-new" href="#/n/${back.id}">${I("file")}<span>New in Drafts${mob ? "" : ": "}<small>21 days, what changed</small></span></a>` : ""}</div>`;
  } else {
    if (all) h += `<div class="note-b ok">${I("check")}<span>Day ${c.day} complete — ${l.length === 1 ? "the habit" : "all " + many + " habits"} done.</span></div>`;
    else if (c.missed) h += `<div class="note-b red">Yesterday missed. Do today's ${many}, even at minimum, and the chain holds.</div>`;
    const rows = [...left, ...l.filter(x => ticked(td, x.id))];
    h += (mob ? `<div class="grp">` : "") + rows.map((x, i) => hrow(x, !all && i === 0, i === rows.length - 1)).join("") + (mob ? `</div>` : "");
    // a quiet way back to the notes: the note worked on last, or a new one
    h += `<div class="t-cont">${cont ? `<a class="t-c" href="#/n/${cont.id}" title="Continue “${esc(titleOf(cont))}”">${I("file")}<span class="t-cl">Continue</span><span class="t-ct">${esc(titleOf(cont))}</span></a>` : ""}<button class="t-c" type="button" data-act="new" title="New note (⌥⇧N)">${I("plus")}New note</button></div>`;
    h += `<div class="t-foot">${c.day > 21 && D.habits.list.length < 4 ? `<button class="btn" type="button" data-act="add4">Add a 4th habit, chain kept</button>` : ""}<button class="r" type="button" data-act="edit-habits">${I("pencil")}Edit habits</button></div>`;
  }
  $("#todayP").innerHTML = `<div class="tp">${h}</div>`;
}
function renderSetup() {
  if ($("#setupP .su")) return;   // keep what is being typed when the rest of the page redraws
  const mob = isMob(), first = !D.habits, rows = ((D.habits && D.habits.list) || []).slice(0, 4).map(h => Object.assign({}, h)); while (rows.length < 3) rows.push({});
  const ph = mob ? [1, 2, 3, 4].map(i => ["Habit " + i, "By", "Where", "Minimum"]) : [["Solve 2 problems", "9:00", "Desk", "1 easy problem"], ["Write one note", "21:00", "Desk", "3 lines"], ["Workout", "20:00", "Terrace", "10 push-ups"], ["Read", "22:00", "Sofa", "5 pages"]];
  $("#setupP").innerHTML = `<div class="tp su"><div class="su-top"><h1>${first ? (mob ? "Pick 3 habits" : "Pick 3 habits for the next 21 days") : "Edit your habits"}</h1><div class="sub">${mob ? "For 21 days · small beats ambitious" : "Small beats ambitious"}</div></div>
    <div class="su-grid heads"><span class="hd">Habit</span><span class="hd">By</span><span class="hd">Where</span><span class="hd">Bad-day minimum</span></div>
    ${rows.map((r, i) => `<div class="su-grid su-row"><input class="nm" type="text" value="${esc(r.name || "")}" placeholder="${ph[i][0]}" aria-label="Habit ${i + 1}" autocomplete="off"><input class="by" type="text" inputmode="numeric" value="${esc(short(r.by))}" placeholder="${ph[i][1]}" aria-label="Habit ${i + 1}: by what time" autocomplete="off"><input class="wh" type="text" value="${esc(r.where || "")}" placeholder="${ph[i][2]}" aria-label="Habit ${i + 1}: where" autocomplete="off"><input class="mn" type="text" value="${esc(r.min || "")}" placeholder="${ph[i][3]}" aria-label="Habit ${i + 1}: bad-day minimum" title="Written as 3 lines, the habit ticks itself once you have written that many lines in your notes that day" autocomplete="off"></div>`).join("")}
    <div class="err" id="suErr"></div>
    <div class="su-foot"><button class="btn pri" type="button" data-act="setup-save">${first ? "Start day 1" : "Save and start day 1"}</button><span class="sub">${mob ? "Day ends 03:00" : "Day ends 03:00 · editing later restarts the chain"}</span><button class="r" type="button" data-act="setup-cancel">${first ? "Not now, open notes" : "Cancel"}</button></div></div>`;
}
function renderBar() {
  const td = today(), left = D.habits ? hlist(td).filter(h => !ticked(td, h.id)).length : 0, hab = screen === "today" || screen === "setup";
  $("#bar").innerHTML = `<a class="tb ${hab ? "" : "on"}" href="#">${I("notes")}Notes</a><a class="tb ${hab ? "on" : ""}" href="${D.habits ? "#/today" : "#/setup"}">${I("habits")}Today${left ? `<span class="bdg">${left}</span>` : ""}</a><button class="tb" type="button" data-act="settings">${I("settings")}Settings</button>`;
}

/* ---------- events ---------- */
document.addEventListener("mousedown", e => { if (e.target.closest && e.target.closest("#slash")) e.preventDefault(); }, true);   // the note keeps focus, so the / menu stays open until the click
document.addEventListener("click", async e => {
  const sl = e.target.closest("[data-slash]"); if (sl) { e.preventDefault(); slashPick(+sl.dataset.slash); return; }
  const pp = e.target.closest("[data-pop]"); if (pp) { closePop(pp.dataset.pop); return; }
  if (!e.target.closest("#pop") && !e.target.closest('[data-act="aa"]')) closePop();
  const b = e.target.closest("[data-act]"); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id;
  if (b.tagName === "BUTTON" && b.closest("a")) e.preventDefault();
  switch (a) {
    case "new": newNote(); break;
    case "new-in": e.stopPropagation(); newNote(id); break;
    case "settings": {   // the gear top right in the header: everything that is set once, in one menu
      const r = await menu(b, [{ v: "aa", ic: "type", k: "Text size and theme" }, { v: "sync", ic: "cloud", k: "Sync between devices" }, { v: "backup", ic: "down", k: "Export backup (.json)" }, ...(D.habits ? [{ v: "habits", ic: "pencil", k: "Edit habits" }] : []), { v: "name", ic: "pencil", k: "Rename the app" }, ...(isMob() ? [] : [{ v: "keys", ic: "keyb", k: "Keyboard shortcuts" }])], isMob() ? "Settings" : undefined);
      if (r === "aa") { aaFrom = b; openAa(); } else if (r === "sync") syncDlg(); else if (r === "backup") { exportAll(); toast("Backup downloaded"); } else if (r === "habits") editHabits(); else if (r === "keys") keysDlg();
      else if (r === "name" && isMob()) { const v = await dlg(`<form method="dialog"><h2>Rename the app</h2><label>Name<input id="nameIn" type="text" value="${esc(appName())}" maxlength="40" autocomplete="off" spellcheck="false"></label><div class="acts"><button class="btn pri" value="ok">Save</button><button class="btn" value="">Cancel</button></div></form>`, "", d => $("#nameIn", d).value); if (v.value === "ok") { ui.name = (v.data || "").trim().slice(0, 40); saveUi(); document.title = appName(); renderStrip(); } }
      else if (r === "name") { document.body.classList.remove("focus"); const nb = $("#strip .s-name"); if (nb) nb.click(); }
      break; }
    case "find": openFind(); break;
    case "find-close": closeFind(); break;
    case "sec": { const k = b.dataset.v; ui.sec = ui.sec || {}; const opening = !!ui.sec[k], body = $(`.sec-b[data-sec="${k}"]`);
      const fin = () => { ui.sec[k] = opening ? 0 : 1; saveUi(); renderSide(); const again = $(`.cap[data-v="${k}"]`); if (again) again.focus({ preventScroll: true }); if (opening) { slideOpen($(`.sec-b[data-sec="${k}"]`)); spin(again, true); } };
      if (!opening && body) { spin(b, false); slideShut(body, fin); } else fin(); break; }
    case "sort": { const s = ui.sort || "created", r = await menu(b, [["created", "Newest first"], ["edited", "Last edited"], ["az", "Title A to Z"]].map(([v, k]) => ({ v, k, ic: v === s ? "check" : "none" }))); if (r) { ui.sort = r; saveUi(); renderAll(); } break; }
    case "empty-trash": { const ns = Object.values(D.notes).filter(n => n.del && !n.gone); if (!ns.length) break;
      const r = !isMob() ? await menu(b, [{ info: `${ns.length} note${ns.length === 1 ? "" : "s"}, gone from every device. Can't be undone.` }, { v: "del", ic: "trash", k: "Empty Trash", ask: "Click again to empty" }]) : await dlg(`<form method="dialog"><h2>Empty Trash</h2><p>${ns.length} note${ns.length === 1 ? "" : "s"} will be gone from every device. This can't be undone.</p><div class="acts"><button class="btn pri big" value="">Keep them</button><button class="btn danger big" value="del">Delete for good</button></div></form>`);
      if (r === "del") { const rows = $$("#listP .lrow"); let left = rows.length; const fin = () => { ns.forEach(stub); persist(); renderAll(); toast("Trash emptied"); }; if (!left) fin(); else rows.forEach((x, i) => setTimeout(() => slideShut(x, () => { if (--left === 0) fin(); }), i * 30)); } break; }
    case "name": { b.outerHTML = `<input class="s-name-in" id="nameIn" type="text" value="${esc(appName())}" maxlength="40" autocomplete="off" spellcheck="false" aria-label="App name">`;
      const inp = $("#nameIn"); inp.focus(); inp.select(); let fin = false;
      const end = ok => { if (fin) return; fin = true; if (ok) { ui.name = inp.value.trim().slice(0, 40); saveUi(); document.title = appName(); } inp.remove(); renderStrip(); };
      inp.onkeydown = ev => { if (ev.key === "Enter") end(true); else if (ev.key === "Escape") end(false); ev.stopPropagation(); }; inp.onblur = () => { if (document.hasFocus()) end(true); }; break; }
    case "home": go(""); break;
    case "tab-close": e.preventDefault(); closeTab(id); break;
    case "side": sideTog(); break;
    case "head": headTog(); break;
    case "today": go("#/today"); break;
    case "notes": go(""); break;
    case "setup": setupMode = { cost: false }; go("#/setup"); break;
    case "tick": tick(id); if (ticked(today(), id)) document.querySelectorAll(`.hb[data-id="${id}"] .bx, .s-h[data-id="${id}"] .ic, .chain i[data-t].done`).forEach(e => e.classList.add("pop")); break;
    case "sync": if (!syncPopOn) syncPop(b); break;   // open: the click outside the popover (above) has just closed it
    case "aa": aaFrom = null; if (isMob() || !closeAa(true)) openAa(); break;
    // only the pressed marks change, so focus stays on the option
    case "fs": setPref("fs", b.dataset.v); applyUi(); $$('#aaBox [data-act="fs"]').forEach(x => x.setAttribute("aria-pressed", x.dataset.v === pref("fs"))); break;
    case "theme": setPref("theme", b.dataset.v); applyUi(); $$('#aaBox [data-act="theme"]').forEach(x => x.setAttribute("aria-pressed", x.dataset.v === pref("theme"))); break;
    case "undo": { const u = toastUndo; toastUndo = null; $("#toast").classList.remove("on"); if (u) u(); break; }
    case "tags": { const o = b.getAttribute("aria-expanded") === "true", body = $('.sec-b[data-sec="tags"]');
      const fin = () => { ui.tags = o ? 0 : 1; saveUi(); if (o && screen === "list" && listSel && listSel.t === "tag") { go(""); return; } renderSide(); const again = $('.cap[data-act="tags"]'); if (again) again.focus({ preventScroll: true }); if (!o) { slideOpen($('.sec-b[data-sec="tags"]')); spin(again, true); } };
      if (o && body) { spin(b, false); slideShut(body, fin); } else fin(); break; }
    case "fold": { const opening = !ui.open[id], row = $(`.fold[data-id="${id}"]`), nx = row && row.nextElementSibling, body = nx && nx.classList.contains("fg-in") ? nx : null;
      const fin = () => { ui.open[id] = opening ? 1 : 0; saveUi(); renderSide(); const again = $(`.fold-b[data-id="${id}"]`); if (again) again.focus({ preventScroll: true }); if (opening && again) { const r2 = again.closest(".fold").nextElementSibling; if (r2 && r2.classList.contains("fg-in")) slideOpen(r2); spin(again, true); } };
      if (!opening && body) { spin(b, false); slideShut(body, fin); } else fin(); break; }
    case "newfolder": {
      ui.sec = ui.sec || {}; if (ui.sec.folders) { ui.sec.folders = 0; saveUi(); renderSide(); }
      const body = $('#side .sec-b[data-sec="folders"]'); if (!body) break;
      const ph = document.createElement("div"); body.appendChild(ph); sideInput(ph, "", v => addFolder(v)); body.scrollTop = body.scrollHeight; break; }
    case "tag-menu": { const t = b.dataset.v, r = await menu(b, [{ col: tagCol(t), none: "Default blue" }, { v: "ren", ic: "pencil", k: "Rename tag", input: t }, { v: "del", ic: "trash", k: "Delete tag", dng: 1 }]);
      if (r && r.startsWith("ren:")) { const nt = cleanTag(r.slice(4)); if (nt) renameTag(t, nt); break; }
      if (r === "ren") { const q = await dlg(`<form method="dialog"><h2>Rename tag</h2><label>Name<input id="tName" type="text" value="${esc(t)}" autocomplete="off" spellcheck="false"></label><div class="acts"><button class="btn big" value="">Cancel</button><button class="btn pri big" value="ok">Rename</button></div></form>`, "", d => cleanTag($("#tName", d).value)); if (q.value === "ok") renameTag(t, q.data); break; }
      if (r === "del") { slideShut(b.closest(".tagrow"), () => deleteTag(t)); break; }
      const c = pickCol(r); if (c == null && r !== "none") break;
      if (!D.tagc) D.tagc = {}; D.tagc[t] = { c: c, u: Date.now() }; persist(); renderAll(); if (cur && D.notes[cur]) renderTags(); break; }
    case "folder-menu": { e.stopPropagation(); const f0 = D.folders[id]; if (!f0) break;
      const r = await menu(b, [{ col: fcOf(f0) }, { v: "note", ic: "plus", k: "New note here" }, { v: "ren", ic: "pencil", k: "Rename" }, ...(depthOf(f0) < MAXD ? [{ v: "sub", ic: "plus", k: "New folder inside", input: "Folder name" }] : []), { v: "del", ic: "trash", k: "Delete folder", dng: 1 }]); const f = D.folders[id]; if (!f) break;
      if (pickCol(r) != null) { f.c = pickCol(r); f.u = Date.now(); persist(); renderAll(); break; }
      if (r === "note") { newNote(id); break; }
      if (r === "sub") { await askFolder(id); renderAll(); break; }
      if (r && r.startsWith("sub:")) { addFolder(r.slice(4), id); renderAll(); break; }
      if (r === "ren") { const host = $(`.fold[data-id="${id}"]`); if (host) sideInput(host, f.name, v => { f.name = v.slice(0, 60); f.u = Date.now(); persist(); }); else { const q = await dlg(`<form method="dialog"><h2>Rename folder</h2><label>Name<input id="fName" type="text" value="${esc(f.name)}" autocomplete="off"></label><div class="acts"><button class="btn big" value="">Cancel</button><button class="btn pri big" value="ok">Save</button></div></form>`, "", d => $("#fName", d).value.trim()); if (q.value === "ok" && q.data) { f.name = q.data.slice(0, 60); f.u = Date.now(); persist(); renderAll(); } } }
      else if (r === "del") {
        // the folders inside it move up one level; Undo puts them back. The folder's block folds away first.
        const fold = $(`.fold[data-id="${id}"]`);
        slideShut(fold && fold.closest(".fg"), () => {
          const ks = kids(id), up = parentOf(f); f.del = Date.now(); f.u = f.del; ks.forEach(k => { if (up) k.p = up; else delete k.p; k.u = f.del; });
          persist(); if (screen === "list" && listSel && listSel.v === id) go(""); else renderAll();
          toast("Folder deleted. Its notes are in Drafts.", () => { f.del = 0; f.u = Date.now(); ks.forEach(k => { k.p = id; k.u = f.u; }); persist(); renderAll(); });
        });
      }
      break; }
    case "note-menu": { const n0 = D.notes[cur]; if (!n0) break; flushEdit();
      const r = await menu(b, [{ info: noteInfo(n0) }, { v: "pin", ic: "pin", k: n0.pin ? "Unpin" : "Pin to top" }, { v: "dup", ic: "copy", k: "Duplicate" }, { v: "md", ic: "down", k: "Download as Markdown" }, { v: "move", ic: "move", k: "Move to", sub: moveItems(n0) }, { v: "tag", ic: "tag", k: "Add tag" }, ...(isMob() ? [{ v: "aa", ic: "type", k: "Text size and theme" }] : []), { v: "trash", ic: "trash", k: "Move to Trash", dng: 1 }]); if (isMove(r)) applyMove(cur, r); else if (r === "pin") togglePin(cur); else if (r === "dup") dupNote(cur); else if (r === "md") downloadMd(D.notes[cur]); else if (r === "move") moveDlg(cur); else if (r === "tag") { const t = $('[data-act="tag-add"]'); if (t) t.click(); } else if (r === "aa") openAa(); else if (r === "trash") trashNote(cur); break; }
    case "move": e.preventDefault(); closeSwipe(); moveDlg(id, b); break;
    case "trash": e.preventDefault(); closeSwipe(); trashNote(id); break;
    case "restore": { const n = D.notes[id]; if (n) slideShut(b.closest(".lrow"), () => { n.del = 0; delete n.gone; touch(n); persist(); renderAll(); toast("Restored"); }); break; }
    case "purge": { const n = D.notes[id]; if (!n) break; const r = !isMob() ? await menu(b, [{ info: "Gone from every device. Can't be undone." }, { v: "del", ic: "trash", k: "Delete for good", ask: "Click again to delete" }]) : await dlg(`<form method="dialog"><h2>Delete for good</h2><p>“${esc(titleOf(n))}” will be gone from every device. This can't be undone.</p><div class="acts"><button class="btn pri big" value="">Keep it</button><button class="btn danger big" value="del">Delete</button></div></form>`); if (r === "del") slideShut(b.closest(".lrow"), () => { stub(n); persist(); renderAll(); }); break; }
    case "tag-rm": { const n = D.notes[cur], chip = b.closest(".chip"), v = b.dataset.v; if (!n) break;
      const fin = () => { n.tags = (n.tags || []).filter(t => t !== v); touch(n); persist(); renderTags(); renderSide(); };
      if (!chip || calm()) fin(); else { chip.style.pointerEvents = "none"; chip.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.6)" }], { duration: 130, easing: EASE, fill: "forwards" }).onfinish = fin; } break; }
    case "tag-add": {   // the app's own suggestion menu: tags in their colours, filtered as you type, ↑ ↓ Enter, or create a new one
      b.outerHTML = `<span class="tag-new"><input class="chip-in" id="tagIn" type="text" placeholder="tag" autocomplete="off" spellcheck="false" aria-label="New tag" aria-autocomplete="list" aria-controls="tagSug"><span id="tagSug" class="tag-sug" role="listbox" aria-label="Tags" hidden></span></span>`;
      const inp = $("#tagIn"), box = $("#tagSug"); let fin = false, sel = 0, moved = false, opts = [];
      const draw = () => {
        const q = cleanTag(inp.value), have = (D.notes[cur] && D.notes[cur].tags) || [];
        opts = tagCounts().map(([t]) => t).filter(t => !have.includes(t) && (!q || t.includes(q))).sort((a, b) => b.startsWith(q) - a.startsWith(q)).slice(0, 8);
        if (q && !have.includes(q) && !opts.includes(q)) opts.push("+" + q);
        sel = Math.min(sel, Math.max(0, opts.length - 1)); box.hidden = !opts.length;
        box.innerHTML = opts.map((t, i) => { const nw = t[0] === "+", v = nw ? t.slice(1) : t, c = tagCol(v);
          return `<span class="row ${i === sel ? "cur" : ""}" data-tag="${esc(v)}" role="option" aria-selected="${i === sel}">${nw ? I("plus") + `<span class="t">Create “${esc(v)}”</span>` : `<span class="chip ${c ? "fc" : ""}"${c ? ` style="${fcCss(c)}"` : ""}>${esc(v)}</span>`}</span>`; }).join("");
      };
      const end = (ok, val) => { if (fin) return; fin = true; const t = cleanTag(val != null ? val : inp.value), n = D.notes[cur]; if (ok && t && n && !(n.tags || []).includes(t)) { n.tags = [...(n.tags || []), t]; touch(n); persist(); renderSide(); } renderTags(); if (ok && t) { const again = $('[data-act="tag-add"]'); if (again && document.activeElement === document.body) again.focus(); } };
      box.onpointerdown = ev => { const o = ev.target.closest("[data-tag]"); if (o) { ev.preventDefault(); end(true, o.dataset.tag); } };
      box.onpointermove = ev => { const o = ev.target.closest("[data-tag]"); if (o) { const k = [...box.children].indexOf(o); if (k !== sel) { sel = k; moved = true; draw(); } } };
      inp.oninput = () => { sel = 0; moved = false; draw(); };
      inp.onkeydown = ev => {
        if ((ev.key === "ArrowDown" || ev.key === "ArrowUp") && opts.length) { ev.preventDefault(); moved = true; sel = (sel + (ev.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length; draw(); }
        else if (ev.key === "Enter") { ev.preventDefault(); end(true, (inp.value.trim() || moved) && opts[sel] ? opts[sel].replace(/^\+/, "") : null); }
        else if (ev.key === ",") { ev.preventDefault(); end(true); }
        else if (ev.key === "Escape") end(false);
        ev.stopPropagation();
      };
      inp.onblur = () => { if (document.hasFocus()) end(true); }; inp.focus(); draw(); break; }
    case "tbl": if (ed) ed.chain().focus()[b.dataset.c]().run(); break;
    case "edit-habits": editHabits(); break;
    case "keep": ui.ack = today(); saveUi(); renderToday(); break;
    case "add4": addFourth(); break;
    case "setup-save": saveSetup(); break;
    case "setup-cancel": setupMode = null; if (!D.habits) { ui.noHabits = 1; saveUi(); go(""); } else go("#/today"); break;
  }
});
$("#nTitle").addEventListener("input", e => { const n = D.notes[cur]; if (!n) return; if (/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\s*\n\s*/g, " "); grow(); n.title = e.target.value; touch(n); persistSoon(); renderSide(); tabLabel(); setState("Saved"); blankState(); });
$("#nTake").addEventListener("input", e => { const n = D.notes[cur]; if (!n) return; if (/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\s*\n\s*/g, " "); grow(); n.take = e.target.value; touch(n); persistSoon(); setState("Saved"); blankState(); });
$("#nTitle").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); if (e.key === "ArrowDown") $("#nTake").focus(); else focusBody(); } });
$("#nTake").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); focusBody(); } else if (e.key === "ArrowUp") { e.preventDefault(); $("#nTitle").focus(); } });
// a click on the empty page under the text puts the cursor at the end of the note
$("#noteP").addEventListener("mousedown", e => { if (ed && (e.target.id === "noteP" || e.target.classList.contains("col"))) { e.preventDefault(); ed.commands.focus("end"); } });
$("#imgFile").addEventListener("change", e => { [...e.target.files].forEach(addImage); e.target.value = ""; });
$("#fmt").addEventListener("pointerdown", e => { if (e.target.closest("button")) e.preventDefault(); });
$("#fmt").addEventListener("click", e => {
  const b = e.target.closest("[data-fmt]"); if (!b || !ed) return; const c = ed.chain().focus();
  ({ h: () => c.toggleHeading({ level: 2 }).run(), ul: () => c.toggleBulletList().run(), code: () => c.toggleCodeBlock().run(), img: () => $("#imgFile").click(), done: () => ed.commands.blur() })[b.dataset.fmt]();
});
document.addEventListener("keydown", e => {
  const typingIn = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable, open = $("#dlg").open;
  if (e.key === "Escape" && !open) { if (!$("#pop").hidden) return closePop(); if (closeAa(true)) return;
    if (typingIn && screen === "note" && !e.defaultPrevented) { e.target.blur(); const r = $(`#side [data-n="${cur}"]`); if (r && !document.body.classList.contains("focus")) r.focus({ preventScroll: true }); return; }   /* Esc leaves the text, so the arrow keys move between notes */
    if (screen === "today") return go(""); if (screen === "setup") { setupMode = null; if (!D.habits) { ui.noHabits = 1; saveUi(); go(""); } else go("#/today"); } return; }
  if (open) return;
  // ⌥⇧N, not ⌥N: on a Mac ⌥N is the dead key for ñ in a text field, and ⌘⇧N belongs to Chrome (incognito)
  if ((e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && e.code === "KeyN") || (e.metaKey && e.code === "KeyN" && matchMedia("(display-mode: standalone)").matches) || (!typingIn && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === "n")) { e.preventDefault(); newNote(); return; }
  if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === "KeyW" && screen === "note" && cur && !isMob()) { e.preventDefault(); closeTab(cur); return; }
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.code === "KeyK") { e.preventDefault(); openFind(); return; }
  // ⌥[ and ⌥] step through the tabs, ⌥1 to ⌥9 jump to one
  const tabs = ui.tabs || [], at = tabs.indexOf(cur);
  if (e.altKey && !e.metaKey && !e.ctrlKey && !isMob() && tabs.length && (e.code === "BracketLeft" || e.code === "BracketRight" || /^Digit[1-9]$/.test(e.code))) {
    e.preventDefault(); const i = e.code.startsWith("Digit") ? Math.min(+e.code.slice(5), tabs.length) - 1 : (Math.max(at, 0) + (e.code === "BracketRight" ? 1 : tabs.length - 1)) % tabs.length; go("#/n/" + tabs[i]); return;
  }
  // out of the text: ↑ and ↓ open the note above or below in the list, ? shows the keys
  if (!typingIn && !e.metaKey && !e.ctrlKey && !e.altKey && !isMob() && screen === "note" && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
    const ids = $$("#side [data-n]").map(a => a.dataset.n), i = ids.indexOf(cur), nx = ids[i < 0 ? 0 : i + (e.key === "ArrowDown" ? 1 : -1)];
    e.preventDefault(); if (nx) { go("#/n/" + nx); requestAnimationFrame(() => { const r = $(`#side [data-n="${nx}"]`); if (r) r.focus({ preventScroll: false }); }); } return;
  }
  if (!typingIn && e.key === "?" && !isMob()) { e.preventDefault(); keysDlg(); return; }
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.code === "Backslash") { e.preventDefault(); if (!isMob()) headTog(); return; }   // ⌘⇧\ hides or shows the header
  if ((e.metaKey || e.ctrlKey) && e.key === "\\") { e.preventDefault(); if (screen !== "today") sideTog(); return; }   // Today has no list to hide
});
// drag to reorder: a tab among the tabs, a folder among the folders (the near half of a row says before or after it)
let dragK = null;
const clearIns = () => $$(".ins-a,.ins-b").forEach(x => x.classList.remove("ins-a", "ins-b"));
document.addEventListener("dragstart", e => {
  const tb = e.target.closest && e.target.closest(".tab"), fd = !tb && e.target.closest && e.target.closest(".fold"); if (!tb && !fd) return;
  dragK = tb ? { k: "tab", id: tb.dataset.tab } : { k: "folder", id: fd.dataset.id }; (tb || fd).classList.add("dragging");
  e.dataTransfer.setData("text/x-" + dragK.k, dragK.id); e.dataTransfer.effectAllowed = "move";
});
document.addEventListener("dragover", e => {
  if (!dragK) return; const t = e.target.closest && e.target.closest(dragK.k === "tab" ? ".tab" : ".fold");
  $$(".ins-a,.ins-b").forEach(x => { if (x !== t) x.classList.remove("ins-a", "ins-b"); });
  if (!t || (t.dataset.tab || t.dataset.id) === dragK.id) return;
  e.preventDefault(); const r = t.getBoundingClientRect(), after = dragK.k === "tab" ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
  t.classList.toggle("ins-b", !after); t.classList.toggle("ins-a", after);
});
document.addEventListener("drop", e => {
  if (!dragK) return; const d = dragK, t = $(".ins-a,.ins-b"); dragK = null; if (!t) return clearIns();
  const after = t.classList.contains("ins-a"); clearIns(); e.preventDefault();
  if (d.k === "tab") { const tt = ui.tabs || [], to = t.dataset.tab; if (tt.indexOf(d.id) < 0) return; tt.splice(tt.indexOf(d.id), 1); tt.splice(tt.indexOf(to) + (after ? 1 : 0), 0, d.id); saveUi(); renderTabs(); }
  else moveFolder(d.id, t.dataset.id, after);
});
document.addEventListener("dragend", () => { dragK = null; clearIns(); $$(".dragging").forEach(x => x.classList.remove("dragging")); });
// a note being dragged fades too, so it is clear what is moving
document.addEventListener("dragstart", e => { const r = e.target.closest && e.target.closest("[data-n]"); if (r) r.classList.add("dragging"); });
// A folder dropped beside another joins that folder's level, in that place.
function moveFolder(id, to, after) {
  const f = D.folders[id], g = D.folders[to]; if (!f || !g || id === to) return;
  for (let p = to, i = 0; p && i < 9; p = parentOf(D.folders[p]), i++) if (p === id) { toast("A folder can't go inside itself."); return; }
  const t = Date.now();
  kids(null).forEach((x, i) => { if (x.c == null) { x.c = i % AUTO; x.u = t; } });   // top folders keep their colours when the order changes
  const np = parentOf(g), sib = kids(np).filter(x => x.id !== id); sib.splice(sib.indexOf(g) + (after ? 1 : 0), 0, f);
  if (np) f.p = np; else delete f.p;
  sib.forEach((x, i) => { if (x.o !== i || x === f) { x.o = i; x.u = t; } });
  persist(); renderAll();
}
// ⌘K: find a note by its title, takeaway, tags or text; ↑ ↓ to pick, Enter to open
async function quickOpen() {
  if ($("#dlg").open) return;
  const all = live().sort((a, b) => b.u - a.u);
  const p = dlg(`<form method="dialog"><input id="qoIn" type="text" placeholder="Find a note" autocomplete="off" spellcheck="false" aria-label="Find a note"><div class="d-rows" id="qoList" role="listbox" aria-label="Notes"></div><p class="qo-k"><kbd>↑</kbd> <kbd>↓</kbd> pick · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</p></form>`, "qo");
  const inp = $("#qoIn"), list = $("#qoList"); let sel = 0, hits = [];
  const draw = () => {
    const q = inp.value.trim().toLowerCase(), inT = n => titleOf(n).toLowerCase().includes(q);
    hits = (q ? all.filter(n => [titleOf(n), n.take, (n.tags || []).join(" "), plain(n.body)].join(" ").toLowerCase().includes(q)).sort((a, b) => inT(b) - inT(a)) : all).slice(0, 12);
    sel = Math.min(sel, Math.max(0, hits.length - 1));
    list.innerHTML = hits.length ? hits.map((n, i) => `<button type="button" class="row ${i === sel ? "cur" : ""}" value="${n.id}" role="option" aria-selected="${i === sel}">${I("file")}<span class="t">${esc(titleOf(n))}</span><span class="n">${esc(folderOf(n) ? D.folders[n.folder].name : "Drafts")}</span></button>`).join("") : `<p class="empty">No note matches.</p>`;
    const on = $(".row.cur", list); if (on) on.scrollIntoView({ block: "nearest" });
  };
  inp.oninput = () => { sel = 0; draw(); };
  inp.onkeydown = e => {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && hits.length) { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; draw(); }
    else if (e.key === "Enter") { e.preventDefault(); if (hits[sel]) $("#dlg").close(hits[sel].id); }
  };
  draw(); inp.focus();
  const id = await p; if (id && D.notes[id] && !D.notes[id].del) go("#/n/" + id);
}
function keysDlg() {
  const k = [["⌘K", "Find a note"], ["⌥⇧N", "New note"], ["⌥W", "Close the tab"], ["⌥[  ⌥]", "Previous / next tab"], ["⌥1 … ⌥9", "Go to tab 1 to 9"], ["Esc", "Leave the text"], ["↑  ↓", "Note above / below (out of the text)"], ["⌘\\", "Hide or show the list"], ["?", "These keys"]];
  dlg(`<form method="dialog"><h2>Keys</h2><div class="keys">${k.map(([a, b]) => `<kbd>${a}</kbd><span>${b}</span>`).join("")}</div><div class="acts"><button class="btn pri big" value="">Close</button></div></form>`);
}
// a middle click closes a tab, as in a browser
document.addEventListener("auxclick", e => { const t = e.button === 1 && e.target.closest && e.target.closest(".tab"); if (t) { e.preventDefault(); closeTab(t.dataset.tab); } });
// drag a note onto a folder, the Inbox or Trash
document.addEventListener("dragstart", e => { const r = e.target.closest && e.target.closest("[data-n]"); if (r) { e.dataTransfer.setData("text/x-note", r.dataset.n); e.dataTransfer.effectAllowed = "move"; } });
document.addEventListener("dragover", e => { const t = e.target.closest && e.target.closest("[data-drop]"); $$(".drop").forEach(x => { if (x !== t) x.classList.remove("drop"); }); if (t && [...e.dataTransfer.types].includes("text/x-note")) { e.preventDefault(); t.classList.add("drop"); } });
document.addEventListener("dragend", () => $$(".drop").forEach(x => x.classList.remove("drop")));
document.addEventListener("drop", e => { const t = e.target.closest && e.target.closest("[data-drop]"), id = e.dataTransfer.getData("text/x-note"); $$(".drop").forEach(x => x.classList.remove("drop")); if (!t || !id) return; e.preventDefault(); const d = t.dataset.drop; if (d === "trash") trashNote(id); else moveNote(id, d === "inbox" ? null : d); });
// phone: swipe a note left for Move and Trash
let sw = null;
const closeSwipe = () => $$(".sw .row").forEach(r => { r.style.transform = ""; r.dataset.open = ""; });
document.addEventListener("touchstart", e => { const r = e.target.closest && e.target.closest(".sw .row"); if (!r) { if (!e.target.closest(".sw-acts")) closeSwipe(); return; } $$(".sw .row").forEach(x => { if (x !== r) { x.style.transform = ""; x.dataset.open = ""; } }); const t = e.touches[0]; sw = { r, x: t.clientX, y: t.clientY, base: r.dataset.open ? -132 : 0, lock: 0, dx: 0 }; }, { passive: true });
document.addEventListener("touchmove", e => { if (!sw) return; const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; if (!sw.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; sw.lock = Math.abs(dx) > Math.abs(dy) ? 1 : 2; } if (sw.lock !== 1) return; sw.dx = Math.max(-132, Math.min(0, sw.base + dx)); sw.r.style.transition = "none"; sw.r.style.transform = `translateX(${sw.dx}px)`; }, { passive: true });
document.addEventListener("touchend", () => { if (!sw) return; const s = sw; sw = null; if (s.lock !== 1) return; s.r.style.transition = ""; const open = s.dx < -56; s.r.style.transform = open ? "translateX(-132px)" : ""; s.r.dataset.open = open ? "1" : ""; s.r.dataset.swiped = "1"; setTimeout(() => { s.r.dataset.swiped = ""; }, 350); });
document.addEventListener("click", e => { const r = e.target.closest && e.target.closest(".sw .row"); if (r && (r.dataset.swiped || r.dataset.open)) { e.preventDefault(); if (!r.dataset.swiped) closeSwipe(); } }, true);

window.addEventListener("hashchange", route);
window.addEventListener("resize", grow);
window.addEventListener("pagehide", () => { flushEdit(); if (persistT) persist(); });
window.addEventListener("online", () => sync());
window.addEventListener("offline", () => { if (ghOn()) setSync("offline"); });
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); flushEdit(); if (persistT) persist(); return; }
  sync(); if (hiddenAt && Date.now() - hiddenAt > 3e5 && gateDue() && !(ed && ed.isFocused) && screen !== "setup") go("#/today"); else renderAll();
});
matchMedia("(max-width:699px)").addEventListener("change", () => { applyUi(); route(); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyUi);
if (window.visualViewport) { visualViewport.addEventListener("resize", placeFmt); visualViewport.addEventListener("scroll", placeFmt); }
let lastDay = today();
setInterval(() => { const t = today(); if (t !== lastDay) { lastDay = t; renderAll(); } else { renderStrip(); if (screen === "today" && !$("#dlg").open) renderToday(); } }, 60000);
setInterval(() => { if (!document.hidden) sync(); }, 120000);

/* ---------- start ---------- */
(async function boot() {
  const sl = document.createElement("div"); sl.id = "slash"; sl.hidden = true; sl.setAttribute("role", "dialog"); sl.setAttribute("aria-label", "Insert a block"); document.body.appendChild(sl);
  $(".nhead .back").innerHTML = I("chevL") + "Notes"; $("#nMenu").innerHTML = I("dots");
  $('[data-fmt="ul"]').innerHTML = I("list"); $('[data-fmt="code"]').innerHTML = I("code"); $('[data-fmt="img"]').innerHTML = I("photo");
  applyUi();
  const saved = lsGet(LS, null);
  await loadImgs();
  if (saved && saved.notes) D = Object.assign(D, saved); else { await firstRun(); lsSet(LS, D); }
  purgeOld();
  if (ghOn()) R.state = navigator.onLine === false ? "offline" : "syncing";
  // A device with no habits of its own waits for the first sync before asking for them:
  // they may already be set up on another device.
  let synced = false;
  if (ghOn() && navigator.onLine !== false && !D.habits) { document.body.classList.add("waiting"); synced = true; await Promise.race([sync(), new Promise(r => setTimeout(r, 8000))]); document.body.classList.remove("waiting"); }
  booting = false; if (D.habits) ui.noHabits = 0;
  const want = !D.habits && !ui.noHabits ? "#/setup" : gateDue() ? "#/today" : null;
  if (want && location.hash !== want) location.hash = want; else route();
  if (!synced) sync();
})();
