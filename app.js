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
  check: "M5 12l5 5l10 -10",
  circle: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
  circleCheck: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M9 12l2 2l4 -4",
  clock: "M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0M12 7v5l3 3",
  cloud: "M11 18.004h-4.343c-2.572 -.004 -4.657 -2.011 -4.657 -4.487c0 -2.475 2.085 -4.482 4.657 -4.482c.393 -1.762 1.794 -3.2 3.675 -3.773c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.388 0 2.585 .82 3.138 2.007M15 19l2 2l4 -4",
  cloudOff: "M9.58 5.548c.24 -.11 .492 -.207 .752 -.286c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 .957 -.383 1.824 -1.003 2.454m-2.997 1.033h-11.343c-2.572 -.004 -4.657 -2.011 -4.657 -4.487c0 -2.475 2.085 -4.482 4.657 -4.482c.13 -.582 .37 -1.128 .7 -1.62M3 3l18 18",
  refresh: "M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4",
  dots: "M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
  side: "M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12M9 4l0 16",
  move: "M3 21v-4a3 3 0 0 1 3 -3h5M8 17l3 -3l-3 -3M3 11v-5a2 2 0 0 1 2 -2h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8",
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
  type: "M4 20l3 0M14 20l7 0M6.9 15l6.9 0M10.2 6.3l5.8 13.7M5 20l6 -16l2 0l7 16"
};
const I = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

/* ---------- state ---------- */
const LS = "prep-notes-v2", LSUI = "prep-notes-ui-v1", LSSY = "prep-notes-synced-v1";
const OLD = "prep-tracker-v1", OLDB = "prep-tracker-built-v1", GHK = "prep-tracker-github-v1";
let D = { v: 2, notes: {}, folders: {}, habits: null, days: {}, tagc: {} };   // tagc: a colour per tag, { tag: { c, u } }
let ui = Object.assign({ theme: "auto", fs: "m", open: {}, seen: "", last: "", noHabits: 0, ack: "" }, lsGet(LSUI, {}));
if (!ui.v6) { ui.v6 = 1; if (ui.theme === "parchment") ui.theme = "auto"; }   // once: the old default becomes "follow the system"
let SY = lsGet(LSSY, {});     // note id → the "u" it had when last synced; tells a both-sides edit from a plain newer copy
let rev = 0;                  // counts local changes, so a save that finishes late knows more is waiting
let screen = "home", drawn = false, cur = null, listSel = null, setupMode = null, focusTitle = false;
const saveUi = () => lsSet(LSUI, ui);
let persistT = null;
function persist() { rev++; clearTimeout(persistT); persistT = null; if (!lsSet(LS, D)) toast("This browser's storage is full. Connect sync or free some space."); scheduleSync(2500); }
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
const inFolder = f => live().filter(n => folderOf(n) === f).sort((a, b) => b.c - a.c);
const blank = n => !(n.title || "").trim() && !(n.take || "").trim() && !(n.body || "").trim();
// Lines that carry words: blank lines, code fences and table rules do not count.
const lineCount = b => String(b || "").split("\n").filter(l => !/^(\s|&nbsp;|```.*|[|:\s-]+)*$/.test(l)).length;
function firstLine(b) {
  for (const l of String(b || "").split("\n")) {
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

function newNote() {
  flushEdit();
  let n = live().find(blank);
  if (!n) { const t = Date.now(); n = { id: newId("n"), title: "", take: "", body: "", tags: [], folder: null, c: t, u: t, del: 0 }; D.notes[n.id] = n; persist(); }
  else if (folderOf(n)) { n.folder = null; }
  if (!isMob()) document.body.classList.add("focus");
  focusTitle = true; go("#/n/" + n.id);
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
  toast("Moved to " + (f ? D.folders[f].name : "Inbox"), () => { n.folder = was; touch(n); persist(); renderAll(); });
}
function trashNote(id) {
  const n = D.notes[id]; if (!n) return;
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
    if (c.day === 21) { h.m21 = key; h.u = t; const n = { id: newId("n"), title: "21 days: what changed", take: "", body: "What got easier?\n\nWhat still takes effort?\n\nWhat will I keep for the next " + (target(22) - 21) + " days?\n", tags: [], folder: null, c: t, u: t, del: 0 }; D.notes[n.id] = n; toast("21 days. A note is waiting in your Inbox."); }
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
  { k: "Divider", hint: "---", run: c => c.setHorizontalRule() }, { k: "Image", hint: "", run: c => { setTimeout(() => $("#imgFile").click(), 0); return c; } }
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
  el.hidden = false; const h = el.offsetHeight, vh = (window.visualViewport ? window.visualViewport.height : innerHeight);
  el.style.left = Math.max(8, Math.min(c.left, innerWidth - el.offsetWidth - 8)) + "px"; el.style.top = (c.bottom + 6 + h > vh ? Math.max(8, c.top - h - 6) : c.bottom + 6) + "px";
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
function mountEditor(n) {
  if (ed) { ed.destroy(); ed = null; } clearTimeout(saveT); saveT = null; slashHide();
  const host = $("#ed"); host.innerHTML = ""; edNote = n.id;
  if (!T.Editor) { host.innerHTML = `<p class="empty">The editor could not load. Check your connection and reload.</p>`; return; }
  const imgs = (view, files) => { const f = [...(files || [])].filter(x => x.type.startsWith("image/")); if (!f.length) return false; f.forEach(addImage); return true; };
  ed = new T.Editor({
    element: host, content: n.body || "", contentType: "markdown",
    extensions: [T.StarterKit.configure({ link: { openOnClick: false } }), NoteImage, T.TableKit.configure({ table: { resizable: false } }), T.TaskList, T.TaskItem.configure({ nested: true }),
      T.Placeholder.configure({ placeholder: "Explain it like teaching a friend." }), T.Markdown, Slash],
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
  if (md !== (n.body || "")) { const was = lineCount(n.body), t0 = titleOf(n); n.body = md; touch(n); wrote(lineCount(md) - was); persist(); if (titleOf(n) !== t0) renderSide(); }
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
function setSync(s, err) { R.state = s; R.err = err || ""; if (s === "synced") R.at = Date.now(); $$(".s-sync").forEach(b => { b.outerHTML = syncBtn(); }); }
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
const syncBtn = () => { const [ic, tx] = SYNC_TXT[R.state]; return `<button class="s-sync" data-act="sync" data-s="${R.state}" type="button" title="${esc(R.err || (R.state === "local" ? "Notes stay in this browser. Click to set up sync." : "Sync settings"))}">${I(ic)}<span>${tx}</span></button>`; };
async function syncDlg() {
  if (!ghOn()) {
    const r = await dlg(`<form method="dialog"><h2>Sync between your devices</h2><p>Notes and habits are saved to <b>notes.json</b> in a private GitHub repo that only you can open.</p>
      <ol><li><label>Repo name<input id="ghRepo" type="text" value="${esc(GH.repo || "prep-tracker-data")}" autocomplete="off" spellcheck="false"></label><a id="ghRepoA" href="${GH_REPO_URL(GH.repo || "prep-tracker-data")}" target="_blank" rel="noopener">Create this private repo</a> (skip if it exists)</li>
      <li><a href="${GH_TOKEN_URL}" target="_blank" rel="noopener">Create a token</a> for that repo only, then paste it here<label style="margin-top:6px">Token<input id="ghTok" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></label></li></ol>
      <div class="err" id="ghErr" style="margin:0 0 12px"></div><div class="acts"><button class="btn big" value="">Not now</button><button class="btn pri big" value="go" id="ghGo">Connect</button></div>
      <p style="margin:16px 0 0"><button class="lnk" value="export">Download my notes</button></p></form>`, "", null, async (d, v) => {
      if (v !== "go") return true; const out = $("#ghErr", d), tok = $("#ghTok", d).value.trim(), name = $("#ghRepo", d).value.trim() || "prep-tracker-data";
      if (!tok) { out.textContent = "Paste the token first."; return false; }
      out.textContent = "Checking…";
      try { GH = await ghConnect(tok, name); lsSet(GHK, GH); return true; } catch (e) { out.textContent = ghErrText(e); return false; }
    });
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
function menu(anchor, items) {
  const mob = isMob(), at = mob ? "value" : "data-pop";
  const html = items.map(i => i.col !== undefined
    ? `<div class="fc-pick" role="group" aria-label="Colour">${FC.map((c, n) => `<button type="button" class="fc-sw ${c === i.col ? "on" : ""}" ${at}="s${n}" style="--fc:${c}" aria-label="Colour ${n + 1}"></button>`).join("")}</div><label class="row fc-own">${I("circle")}<span class="t">Customize…</span>${i.col && !FC.includes(i.col) ? `<i class="fc-sw on" style="--fc:${i.col}"></i>` : ""}<input type="color" value="${/^#[0-9a-f]{6}$/i.test(i.col || "") ? i.col : FC[0]}" aria-label="Your own colour"></label>${i.none ? `<button type="button" class="row" ${at}="none">${I("x")}<span class="t">${esc(i.none)}</span></button>` : ""}<div class="fc-line"></div>`
    : `<button type="button" class="row ${i.dng ? "dng" : ""}" ${at}="${i.v}">${I(i.ic)}<span class="t">${esc(i.k)}</span></button>`).join("");
  if (mob) { const pr = dlg(`<form method="dialog"><div class="d-rows">${html}</div></form>`); const inp = $('#dlg input[type=color]'); if (inp) inp.onchange = () => $("#dlg").close(inp.value); return pr; }
  closePop(); const p = $("#pop"); p.setAttribute("aria-label", "Actions"); p.innerHTML = html;
  const inp = $("input[type=color]", p); if (inp) inp.onchange = () => closePop(inp.value);
  placePop(anchor); return new Promise(res => { popRes = res; });
}
function placePop(anchor) { const p = $("#pop"); p.hidden = false; const r = anchor.getBoundingClientRect(); p.style.left = Math.max(8, Math.min(r.right - p.offsetWidth, innerWidth - p.offsetWidth - 8)) + "px"; p.style.top = Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 8) + "px"; }
let toastT = null, toastUndo = null;
function toast(msg, undo) {
  const t = $("#toast"); toastUndo = undo || null; t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button" data-act="undo">Undo</button>` : ""}`; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove("on"); toastUndo = null; }, undo ? 6000 : 2600);
}
async function moveDlg(id) {
  const n = D.notes[id]; if (!n) return; const at = folderOf(n);
  const row = (v, ic, k) => `<button class="row ${at === (v === "inbox" ? null : v) ? "on" : ""}" value="${v}">${I(ic)}<span class="t">${esc(k)}</span>${at === (v === "inbox" ? null : v) ? I("check") : ""}</button>`;
  const r = await dlg(`<form method="dialog"><h2>Move “${esc(titleOf(n))}”</h2><div class="d-rows">${row("inbox", "file", "Inbox")}${tree().map(x => row(x.f.id, "folder", pathOf(x.f))).join("")}<button class="row mut" value="new">${I("plus")}<span class="t">New folder</span></button></div></form>`);
  if (!r) return;
  if (r === "new") { const f = await askFolder(); if (f) moveNote(id, f); return; }
  moveNote(id, r === "inbox" ? null : r);
}
async function askFolder(parent) {
  const r = await dlg(`<form method="dialog"><h2>${parent ? "New folder in " + esc(D.folders[parent].name) : "New folder"}</h2><label>Name<input id="fName" type="text" autocomplete="off" placeholder="System design"></label><div class="acts"><button class="btn big" value="">Cancel</button><button class="btn pri big" value="ok">Create</button></div></form>`, "", d => $("#fName", d).value.trim());
  return r.value === "ok" && r.data ? addFolder(r.data, parent) : null;
}
function addFolder(name, parent) { const t = Date.now(), f = { id: newId("f"), name: name.slice(0, 60), o: t, u: t, del: 0 }; if (parent) { f.p = parent; ui.open[parent] = 1; } D.folders[f.id] = f; ui.open[f.id] = 1; saveUi(); persist(); return f.id; }
function sideInput(host, value, done) {
  host.outerHTML = `<input class="side-in" id="sideIn" type="text" value="${esc(value)}" placeholder="Folder name" autocomplete="off" aria-label="Folder name">`;
  const inp = $("#sideIn"); inp.focus(); inp.select(); let fin = false;
  const end = ok => { if (fin) return; fin = true; const v = inp.value.trim(); inp.remove(); if (ok && v) done(v); renderSide(); };
  inp.onkeydown = e => { if (e.key === "Enter") end(true); else if (e.key === "Escape") end(false); e.stopPropagation(); };
  inp.onblur = () => end(true);
}
function aaHtml() {
  const mob = isMob();
  // a phone shows the four sizes as the letter A growing; a wide screen uses S M L XL
  const sizes = mob ? [["s", "A", 14, "Small"], ["m", "A", 16, "Medium"], ["l", "A", 18, "Large"], ["xl", "A", 21, "Extra large"]] : [["s", "S"], ["m", "M"], ["l", "L"], ["xl", "XL"]];
  const size = `<div class="seg">${sizes.map(([v, k, px, lab]) => `<button type="button" data-act="fs" data-v="${v}" aria-pressed="${ui.fs === v}"${px ? ` style="font-size:${px}px" aria-label="${lab}"` : ""}>${k}</button>`).join("")}</div>`;
  const theme = `<div class="seg two">${[["sand", "Sand"], ["parchment", "Parchment"], ["ink", "Dark ink"], ["paper", "Paper"], ["auto", "Auto"]].map(([v, k]) => `<button type="button" data-act="theme" data-v="${v}" aria-pressed="${ui.theme === v}">${k}</button>`).join("")}</div>`;
  return `<div class="aa-l">Text size</div>${size}<div class="aa-l">Theme</div>${theme}<div class="aa-f">Saved on this device only</div>`;
}
// A wide screen docks the panel beside the note; a phone shows it as a sheet.
function openAa() {
  if (isMob()) { dlg(`<div id="aaBox">${aaHtml()}</div>`); return; }
  const d = $("#aaDock"); d.innerHTML = `<div id="aaBox">${aaHtml()}</div>`; d.hidden = false; $("#main").classList.add("aa"); grow();
}
function closeAa() { const d = $("#aaDock"); if (d.hidden) return false; d.hidden = true; d.innerHTML = ""; $("#main").classList.remove("aa"); grow(); return true; }
function applyUi() {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches, th = ui.theme === "auto" ? (dark ? "ink" : "sand") : ui.theme;
  document.documentElement.dataset.theme = th;
  const px = (isMob() ? { s: 16, m: 17, l: 19, xl: 21 } : { s: 14, m: 16, l: 18, xl: 20 })[ui.fs] || 16;
  document.documentElement.style.setProperty("--fs", px + "px");
  $("#nTake").placeholder = isMob() ? "One-line takeaway" : "One-line takeaway, fill in whenever";
  grow();
  const mt = $('meta[name="theme-color"]'); if (mt) mt.content = th === "ink" ? "#1F1F1F" : th === "sand" ? "#EFE8E0" : "#FFFFFF";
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
    const id = ui.last && D.notes[ui.last] && !D.notes[ui.last].del ? ui.last : (live().sort((a, b) => b.u - a.u)[0] || {}).id;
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
  cur = id; ui.last = id; saveUi();
  $("#nTitle").value = n.title || ""; $("#nTake").value = n.take || ""; setState("");
  renderTags(); mountEditor(n); $("#noteP").scrollTop = 0; blankState(); takeState();
}
// Decided when a note opens and when the body loses the cursor, never on a key press, so nothing appears while typing.
function takeState() { const n = D.notes[cur]; document.body.classList.toggle("take-off", !!n && !(n.take || "").trim() && !(n.body || "").trim()); }
// The title and the takeaway are one logical line each, shown on as many screen lines as they need.
function grow() { ["#nTitle", "#nTake"].forEach(q => { const e = $(q); if (!e.offsetParent) return; e.style.height = "auto"; e.style.height = e.scrollHeight + "px"; }); }
function renderTags() {
  const n = D.notes[cur]; if (!n) return;
  $("#nTags").innerHTML = (n.tags || []).map(t => `<span class="chip ${tagCol(t) ? "fc" : ""}"${tagCol(t) ? ` style="${fcCss(tagCol(t))}"` : ""}><a href="#/tag/${enc(t)}">${esc(t)}</a><button class="x" type="button" data-act="tag-rm" data-v="${esc(t)}" aria-label="Remove tag ${esc(t)}">${I("x")}</button></span>`).join("") + `<button class="chip add" type="button" data-act="tag-add">+ tag</button><span class="n-state" aria-hidden="true">${esc(stateTxt)}</span>`;
  blankState();
}
// On a phone a blank note shows Aa in its header; a written one shows Saved and the menu.
function blankState() { const n = D.notes[cur]; document.body.classList.toggle("note-blank", !!n && blank(n) && !(n.tags || []).length); }
function renderAll() { renderStrip(); renderSide(); renderMain(); renderBar(); }
function renderStrip() {
  const c = chain(), td = today(); let h = `<button class="s-side" data-act="side" type="button" aria-label="Show the note list" title="Show the note list (⌘\\)">${I("side")}</button><kbd class="s-kbd">⌘\\</kbd>`;
  if (c) {
    const l = hlist(td), done = l.filter(x => ticked(td, x.id)).length, all = done === l.length, lt = l.filter(x => !ticked(td, x.id) && isLate(x)).sort((a, b) => mins(a.by) - mins(b.by))[0];
    h += `<button class="s-day" data-act="today" type="button" title="Open today's habits">Day ${c.day}</button><span class="s-n ${all ? "ok" : ""}">${done} of ${l.length}${all ? " · day complete" : ""}</span>`;
    h += l.map(x => { const ok = ticked(td, x.id), late = !ok && isLate(x); return `<button class="s-h ${ok ? "ok" : late ? "late" : ""}" data-act="tick" data-id="${x.id}" type="button" aria-pressed="${ok}" aria-label="${esc(x.name)}: ${ok ? "done" : late ? "late" : "not done"}" title="${esc(x.name)}${x.by ? " · by " + short(x.by) : ""}">${I(ok ? "circleCheck" : late ? "clock" : "circle")}</button>`; }).join("");
    if (lt) h += `<span class="s-late">${esc(lt.name)} was due ${esc(short(lt.by))} · counts until 03:00</span><button class="s-tick" data-act="tick" data-id="${lt.id}" type="button">Tick</button>`;
  } else h += `<button class="s-day" data-act="setup" type="button">Set up habits</button>`;
  $("#strip").innerHTML = h + `<span class="s-gap"></span>${syncBtn()}<button class="s-aa" data-act="aa" type="button" aria-label="Text size and theme">Aa</button>`;
}
function noteRow(n, cls, filed, depth) {
  const mob = isMob(), sel = screen === "note" && cur === n.id, take = n.take || (filed ? "No takeaway yet" : "");
  const row = `<a class="row ${cls || ""} ${sel ? "sel" : ""}"${depth != null ? ` style="--d:${depth}"` : ""} href="#/n/${n.id}" data-n="${n.id}" draggable="${!mob}"><span class="t">${esc(titleOf(n))}${mob && take ? `<span class="t2">${esc(take)}</span>` : ""}</span>${mob && !filed ? `<span class="n">${when(n.u)}</span>` : ""}</a>`;
  return mob ? `<div class="sw"><div class="sw-acts"><button type="button" class="a-move" data-act="move" data-id="${n.id}">Move</button><button type="button" class="a-trash" data-act="trash" data-id="${n.id}">Trash</button></div>${row}</div>` : row;
}
function renderSide() {
  if ($("#sideIn")) return;
  const mob = isMob(), inbox = inFolder(null), tags = tagCounts(), tr = Object.values(D.notes).filter(n => n.del && !n.gone).length;
  let h = mob ? `<div class="m-head"><h1>Notes</h1>${syncBtn()}</div>` : `<button class="newnote" data-act="new" type="button"><span>${I("plus")}New note</span><kbd>⌥N</kbd></button>`;
  h += `<div class="cap" data-drop="inbox">Inbox · not filed yet</div>` + (inbox.length ? inbox.map(n => noteRow(n)).join("") : mob ? `<div class="sub" style="padding:11px 0;font-size:14px">Nothing waiting. Tap + to write.</div>` : "");
  // folders open and close like an accordion; an open one shows its folders first, then its notes
  // the block you are in (it holds the open note, or is the open folder) shows its colour in full; the others are a soft tint
  const isOwn = f => !parentOf(f) || f.c != null;
  let at = screen === "note" && D.notes[cur] ? folderOf(D.notes[cur]) : screen === "list" && listSel && listSel.t === "folder" ? listSel.v : null;
  for (let i = 0; at && !isOwn(D.folders[at]) && i < 9; i++) at = parentOf(D.folders[at]);
  const frow = (f, d, v) => {
    const open = !!ui.open[f.id], n = under(f.id), own = d === 0 || f.c != null, inner = d > 0 && own, vv = inner ? 0 : v;
    if (mob) return `<a class="row fc" style="${fcCss(fcOf(f))}" href="#/f/${f.id}">${I("folder")}<span class="t">${esc(f.name)}</span><span class="n">${n}${I("chevR")}</span></a>`;
    return `<div class="fg ${own ? "own" : ""} ${own && f.id === at ? "cur" : ""}" style="${own ? fcCss(fcOf(f)) : ""}${inner ? `;margin-left:${22 + (v - 1) * 14}px` : ""}"><div class="row fold ${open ? "open" : ""}" style="--d:${vv}" data-drop="${f.id}" data-id="${f.id}"><button class="fold-b" type="button" data-act="fold" data-id="${f.id}" aria-expanded="${open}">${I(open ? "chevD" : "chevR")}<span class="t">${esc(f.name)}</span></button><button class="more" type="button" data-act="folder-menu" data-id="${f.id}" aria-label="Folder actions">${I("dots")}</button><span class="n">${n}</span></div>` + (open && d < 8 ? `<div class="fg-in" style="--d:${vv}">` + kids(f.id).map(k => frow(k, d + 1, vv + 1)).join("") + inFolder(f.id).map(x => noteRow(x, "in", false, vv)).join("") + `</div>` : "") + `</div>`;
  };
  h += `<div class="cap">Folders</div>` + kids(null).map(f => frow(f, 0, 0)).join("") + (mob ? "" : `<button class="row mut" type="button" data-act="newfolder">${I("plus")}<span class="t">New folder</span></button>`);
  if (!mob) h += `<div class="side-end">`;   // Tags and Trash sit at the bottom of a wide screen's list
  // a long tag list starts folded on a wide screen; the choice is kept once made
  const tOpen = mob || (ui.tags == null ? tags.length <= 3 : !!ui.tags) || (screen === "list" && listSel && listSel.t === "tag");
  if (tags.length) h += (mob ? `<div class="cap">Tags</div>` : `<button class="cap" type="button" data-act="tags" aria-expanded="${tOpen}">${I(tOpen ? "chevD" : "chevR")}Tags${tOpen ? "" : `<span class="n">${tags.length}</span>`}</button>`) + (!tOpen ? "" : tags.map(([t, n]) => `<a class="row ${screen === "list" && listSel && listSel.t === "tag" && listSel.v === t ? "sel" : ""} ${tagCol(t) ? "fc" : ""}"${tagCol(t) ? ` style="${fcCss(tagCol(t))}"` : ""} href="#/tag/${enc(t)}">${I("tag")}<span class="t">${esc(t)}</span><span class="n">${n}</span></a>`).join(""));
  h += `<a class="row mut ${screen === "list" && listSel && listSel.t === "trash" ? "sel" : ""}" href="#/trash" data-drop="trash">${I("trash")}<span class="t">Trash</span>${tr ? `<span class="n">${tr}</span>` : ""}</a>`;
  $("#side").innerHTML = h + (mob ? "" : `</div>`);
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
  const s = listSel, mob = isMob(), back = `<a class="back" href="#">${I("chevL")}Notes</a>`;
  const lrow = (n, meta) => `<a class="lrow" href="#/n/${n.id}"><span class="t"><b>${esc(titleOf(n))}</b><span>${esc(n.take || "No takeaway yet")}</span></span>${meta ? `<span class="m">${esc(meta)}</span>` : ""}</a>`;
  let h = back;
  if (s.t === "tag") {
    const ns = live().filter(n => (n.tags || []).includes(s.v)).sort((a, b) => b.u - a.u);
    h += `<h1>${I("tag")}<span style="flex:1">${mob ? "" : "Tagged "}${esc(s.v)}</span><button class="icb" type="button" data-act="tag-menu" data-v="${esc(s.v)}" aria-label="Tag colour">${I("dots")}</button></h1>` + (ns.length ? ns.map(n => lrow(n, folderOf(n) ? D.folders[n.folder].name : "Inbox")).join("") : `<p class="empty">No notes carry this tag now.</p>`);
  } else if (s.t === "folder") {
    const f = D.folders[s.v], ns = inFolder(s.v), sub = kids(s.v);
    h += `<h1><span style="flex:1">${esc(f.name)}</span><button class="icb" type="button" data-act="folder-menu" data-id="${f.id}" aria-label="Folder actions">${I("dots")}</button></h1>` + sub.map(k => `<a class="row fc sub" style="${fcCss(fcOf(k))}" href="#/f/${k.id}">${I("folder")}<span class="t">${esc(k.name)}</span><span class="n">${under(k.id)}${I("chevR")}</span></a>`).join("") + (ns.length ? (mob ? ns.map(n => noteRow(n, "", true)).join("") : ns.map(n => lrow(n)).join("")) : sub.length ? "" : `<p class="empty">Nothing filed here yet. Move a note in from the Inbox.</p>`);
  } else {
    const ns = Object.values(D.notes).filter(n => n.del && !n.gone).sort((a, b) => b.del - a.del);
    h += `<h1>Trash</h1><p class="sub" style="margin:0 0 4px">Notes stay here for 30 days.</p>` + (ns.length ? ns.map(n => `<div class="lrow"><span class="t"><b>${esc(titleOf(n))}</b><span>${esc(n.take || firstLine(n.body) || "")}</span></span><button class="btn" type="button" data-act="restore" data-id="${n.id}">Restore</button><button class="btn danger" type="button" data-act="purge" data-id="${n.id}">Delete</button></div>`).join("") : `<p class="empty">Trash is empty.</p>`);
  }
  $("#listP").innerHTML = `<div class="lp">${h}</div>`;
}
function renderToday() {
  const c = chain(), td = today(); if (!c) return;
  const mob = isMob(), l = hlist(td), d = D.days[td] || { t: {}, w: 0 }, open = l.filter(h => !ticked(td, h.id)), nxt = open.slice().sort((a, b) => (a.by ? mins(a.by) : 1e9) - (b.by ? mins(b.by) : 1e9))[0], left = nxt ? [nxt, ...open.filter(h => h !== nxt)] : [], all = !left.length, hit = all && c.day === c.target;
  const many = l.length === 1 ? "habit" : NUM[l.length] || l.length;
  let sq = ""; for (let i = 1; i <= c.target; i++) { const m = c.marks[i - 1]; sq += i < c.day ? `<i class="${m}">${m === "miss" ? "×" : i}</i>` : i === c.day ? `<i data-t class="${all ? "done" : "today"}">${i}</i>` : `<i>${i}</i>`; }
  const hrow = (h, next, last) => {
    const ok = ticked(td, h.id), late = !ok && isLate(h), by = h.by ? short(h.by) : "";
    // a self-ticking habit shows its progress once something is written, its time before that
    const auto = h.auto > 0 && !ok && ((d.w || 0) > 0 || !by) ? `${Math.min(d.w || 0, h.auto)} of ${h.auto} lines · ticks itself` : "";
    let sub, mt;
    if (mob) {   // a phone says it shorter and puts a self-ticking habit's progress under its name
      sub = next ? ["Next", by, h.min && "min " + h.min].filter(Boolean).join(" · ") : auto;
      mt = ok ? hhmm(d.t[h.id]) : late ? "late · counts until 03:00" : "";
    } else {
      sub = next ? ["Next", by && "by " + by, h.where, h.min && "minimum " + h.min].filter(Boolean).join(" · ") : "";
      mt = ok ? hhmm(d.t[h.id]) : auto || (late ? "late · counts until 03:00" : !next && by ? "by " + by : "");
    }
    return `<button class="hb ${ok ? "ok" : ""} ${late ? "late" : ""} ${next ? "next" : ""} ${last ? "last" : ""}" data-act="tick" data-id="${h.id}" type="button" aria-pressed="${ok}"${ok ? ' title="Click to untick"' : ""}><span class="bx">${I("check")}</span><span class="nm"><b>${esc(h.name)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</span><span class="mt">${esc(mt)}</span></button>`;
  };
  let h = `<div class="t-head">${hit ? `<h1>${c.day} of ${c.target}</h1><span class="go">Next target: day ${target(c.day + 1)}</span>` : `<h1>Day ${c.day} of ${c.target}</h1>${c.restarted && ui.ack !== td ? "" : `<span class="sub">${dayLabel(td)} · ends 03:00</span>`}<span class="meta">Restarts ${c.restarts}${mob ? "" : " · Best chain " + c.best}</span>`}</div><div class="chain" role="img" aria-label="Day ${c.day} of ${c.target}: ${c.marks.filter(m => m === "done").length + (all ? 1 : 0)} done, ${c.marks.filter(m => m === "miss").length} missed">${sq}</div>`;
  if (c.restarted && ui.ack !== td) h += `<p class="t-say">Two days missed, so the chain starts again. ${mob ? `Best chain ${c.best}.` : `Same ${many}, or make ${l.length === 1 ? "it" : "them"} smaller?`} Editing is free today.</p><div class="t-foot two"><button class="btn pri" type="button" data-act="keep">Keep the same ${l.length === 1 ? "habit" : "habits"}</button><button class="btn" type="button" data-act="edit-habits">Make ${l.length === 1 ? "it" : "them"} smaller</button></div>`;
  else if (hit) {
    // day 21 (and every later target): only what the day earned
    const back = live().find(n => n.title === "21 days: what changed");
    h += `<div class="t-21">${D.habits.list.length < 4 ? `<button class="btn" type="button" data-act="add4">Add a 4th habit, chain kept</button>` : ""}${back ? `<a class="t-new" href="#/n/${back.id}">${I("file")}<span>New in Inbox${mob ? "" : ": "}<small>21 days, what changed</small></span></a>` : ""}</div>`;
  } else {
    if (all) h += `<div class="note-b ok">Day complete. Come back tomorrow.</div>`;
    else if (c.missed) h += `<div class="note-b red">Yesterday missed. Do today's ${many}, even at minimum, and the chain holds.</div>`;
    const rows = [...left, ...l.filter(x => ticked(td, x.id))];
    h += rows.map((x, i) => hrow(x, !all && i === 0, i === rows.length - 1)).join("");
    h += `<div class="t-foot"><button class="btn" type="button" data-act="notes">Open notes</button><kbd>Esc</kbd>${c.day > 21 && D.habits.list.length < 4 ? `<button class="btn" type="button" data-act="add4">Add a 4th habit, chain kept</button>` : ""}<button class="r" type="button" data-act="edit-habits">${I("pencil")}Edit habits</button></div>`;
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
  $("#bar").innerHTML = `<a class="tb ${hab ? "" : "on"}" href="#">${I("notes")}Notes</a><button class="plus" type="button" data-act="new" aria-label="New note">${I("plus")}</button><a class="tb ${hab ? "on" : ""}" href="${D.habits ? "#/today" : "#/setup"}">${I("habits")}Habits${left ? `<span class="bdg">${left}</span>` : ""}</a>`;
}

/* ---------- events ---------- */
document.addEventListener("click", async e => {
  const sl = e.target.closest("[data-slash]"); if (sl) { e.preventDefault(); slashPick(+sl.dataset.slash); return; }
  const pp = e.target.closest("[data-pop]"); if (pp) { closePop(pp.dataset.pop); return; }
  if (!e.target.closest("#pop") && !e.target.closest('[data-act="aa"]')) closePop();
  const b = e.target.closest("[data-act]"); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id;
  if (b.tagName === "BUTTON" && b.closest("a")) e.preventDefault();
  switch (a) {
    case "new": newNote(); break;
    case "home": go(""); break;
    case "side": document.body.classList.toggle("focus"); break;
    case "today": go("#/today"); break;
    case "notes": go(""); break;
    case "setup": setupMode = { cost: false }; go("#/setup"); break;
    case "tick": tick(id); if (ticked(today(), id)) document.querySelectorAll(`.hb[data-id="${id}"] .bx, .s-h[data-id="${id}"] .ic, .chain i[data-t].done`).forEach(e => e.classList.add("pop")); break;
    case "sync": syncDlg(); break;
    case "aa": if (isMob() || !closeAa()) openAa(); break;
    case "fs": ui.fs = b.dataset.v; saveUi(); applyUi(); $("#aaBox").innerHTML = aaHtml(); break;
    case "theme": ui.theme = b.dataset.v; saveUi(); applyUi(); $("#aaBox").innerHTML = aaHtml(); break;
    case "undo": { const u = toastUndo; toastUndo = null; $("#toast").classList.remove("on"); if (u) u(); break; }
    case "tags": { const o = $('.cap[data-act="tags"]').getAttribute("aria-expanded") === "true"; ui.tags = o ? 0 : 1; saveUi(); if (o && screen === "list" && listSel && listSel.t === "tag") { go(""); break; } renderSide(); const again = $('.cap[data-act="tags"]'); if (again) again.focus({ preventScroll: true }); break; }
    case "fold": ui.open[id] = ui.open[id] ? 0 : 1; saveUi(); renderSide(); { const again = $(`.fold-b[data-id="${id}"]`); if (again) again.focus({ preventScroll: true }); } break;
    case "newfolder": sideInput(b, "", v => addFolder(v)); break;
    case "tag-menu": { const t = b.dataset.v, r = await menu(b, [{ col: tagCol(t), none: "Default blue" }]); const c = pickCol(r); if (c == null && r !== "none") break;
      if (!D.tagc) D.tagc = {}; D.tagc[t] = { c: c, u: Date.now() }; persist(); renderAll(); if (cur && D.notes[cur]) renderTags(); break; }
    case "folder-menu": { e.stopPropagation(); const f0 = D.folders[id]; if (!f0) break;
      const r = await menu(b, [{ col: fcOf(f0) }, { v: "ren", ic: "pencil", k: "Rename" }, ...(depthOf(f0) < MAXD ? [{ v: "sub", ic: "plus", k: "New folder inside" }] : []), { v: "del", ic: "trash", k: "Delete folder", dng: 1 }]); const f = D.folders[id]; if (!f) break;
      if (pickCol(r) != null) { f.c = pickCol(r); f.u = Date.now(); persist(); renderAll(); break; }
      if (r === "sub") { await askFolder(id); renderAll(); break; }
      if (r === "ren") { const host = $(`.fold[data-id="${id}"]`); if (host) sideInput(host, f.name, v => { f.name = v.slice(0, 60); f.u = Date.now(); persist(); }); else { const q = await dlg(`<form method="dialog"><h2>Rename folder</h2><label>Name<input id="fName" type="text" value="${esc(f.name)}" autocomplete="off"></label><div class="acts"><button class="btn big" value="">Cancel</button><button class="btn pri big" value="ok">Save</button></div></form>`, "", d => $("#fName", d).value.trim()); if (q.value === "ok" && q.data) { f.name = q.data.slice(0, 60); f.u = Date.now(); persist(); renderAll(); } } }
      else if (r === "del") {
        // the folders inside it move up one level; Undo puts them back
        const ks = kids(id), up = parentOf(f); f.del = Date.now(); f.u = f.del; ks.forEach(k => { if (up) k.p = up; else delete k.p; k.u = f.del; });
        persist(); if (screen === "list" && listSel && listSel.v === id) go(""); else renderAll();
        toast("Folder deleted. Its notes are in the Inbox.", () => { f.del = 0; f.u = Date.now(); ks.forEach(k => { k.p = id; k.u = f.u; }); persist(); renderAll(); });
      }
      break; }
    case "note-menu": { const r = await menu(b, [{ v: "move", ic: "move", k: "Move to…" }, { v: "tag", ic: "tag", k: "Add tag" }, ...(isMob() ? [{ v: "aa", ic: "type", k: "Text size and theme" }] : []), { v: "trash", ic: "trash", k: "Move to Trash", dng: 1 }]); if (r === "move") moveDlg(cur); else if (r === "tag") { const t = $('[data-act="tag-add"]'); if (t) t.click(); } else if (r === "aa") openAa(); else if (r === "trash") trashNote(cur); break; }
    case "move": e.preventDefault(); closeSwipe(); moveDlg(id); break;
    case "trash": e.preventDefault(); closeSwipe(); trashNote(id); break;
    case "restore": { const n = D.notes[id]; if (n) { n.del = 0; touch(n); persist(); renderAll(); toast("Restored"); } break; }
    case "purge": { const n = D.notes[id]; if (!n) break; const r = await dlg(`<form method="dialog"><h2>Delete for good</h2><p>“${esc(titleOf(n))}” will be gone from every device. This can't be undone.</p><div class="acts"><button class="btn pri big" value="">Keep it</button><button class="btn danger big" value="del">Delete</button></div></form>`); if (r === "del") { stub(n); persist(); renderAll(); } break; }
    case "tag-rm": { const n = D.notes[cur]; if (n) { n.tags = (n.tags || []).filter(t => t !== b.dataset.v); touch(n); persist(); renderTags(); renderSide(); } break; }
    case "tag-add": { b.outerHTML = `<input class="chip-in" id="tagIn" type="text" placeholder="tag" autocomplete="off" list="tagList" aria-label="New tag"><datalist id="tagList">${tagCounts().map(([t]) => `<option value="${esc(t)}">`).join("")}</datalist>`;
      const inp = $("#tagIn"); inp.focus(); let fin = false;
      const end = ok => { if (fin) return; fin = true; const t = cleanTag(inp.value), n = D.notes[cur]; if (ok && t && n && !(n.tags || []).includes(t)) { n.tags = [...(n.tags || []), t]; touch(n); persist(); renderSide(); } renderTags(); if (ok && t) { const again = $('[data-act="tag-add"]'); if (again && document.activeElement === document.body) again.focus(); } };
      inp.onkeydown = ev => { if (ev.key === "Enter" || ev.key === ",") { ev.preventDefault(); end(true); } else if (ev.key === "Escape") end(false); ev.stopPropagation(); }; inp.onblur = () => end(true); break; }
    case "tbl": if (ed) ed.chain().focus()[b.dataset.c]().run(); break;
    case "edit-habits": editHabits(); break;
    case "keep": ui.ack = today(); saveUi(); renderToday(); break;
    case "add4": addFourth(); break;
    case "setup-save": saveSetup(); break;
    case "setup-cancel": setupMode = null; if (!D.habits) { ui.noHabits = 1; saveUi(); go(""); } else go("#/today"); break;
  }
});
$("#nTitle").addEventListener("input", e => { const n = D.notes[cur]; if (!n) return; if (/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\s*\n\s*/g, " "); grow(); n.title = e.target.value; touch(n); persistSoon(); renderSide(); setState("Saved"); blankState(); });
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
  if (e.key === "Escape" && !open) { if (!$("#pop").hidden) return closePop(); if (closeAa()) return; if (screen === "today") return go(""); if (screen === "setup") { setupMode = null; if (!D.habits) { ui.noHabits = 1; saveUi(); go(""); } else go("#/today"); } return; }
  if (open) return;
  if ((e.altKey && !e.metaKey && !e.ctrlKey && e.code === "KeyN") || (e.metaKey && e.code === "KeyN" && matchMedia("(display-mode: standalone)").matches) || (!typingIn && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === "n")) { e.preventDefault(); newNote(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === "\\") { e.preventDefault(); document.body.classList.toggle("focus"); return; }
});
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
