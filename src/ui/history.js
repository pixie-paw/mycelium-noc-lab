// history.js: undo / redo, and a preview picture of every change.
//
// Every change is an entry with a text, an undo() and a redo(). "at" is how many are applied.
// A moment after each change we also save a preview picture, so the history doubles as
// a record of design iterations (stored in this browser, so it survives a reload).
import { LAB as L } from "../core.js";
import { touchHistory } from "./state.js";
import { toast, stamp, clock, day } from "./helpers.js";
import { fullState, save } from "./persist.js";

export const SESSION = Date.now().toString(36);
export const H = { list: [], at: 0, n: 0 };

export function record(entry) {
  H.list.length = H.at;
  entry.id = SESSION + "-" + (++H.n); entry.t = Date.now(); entry.exp = L.cur.name;
  H.list.push(entry); H.at++;
  if (H.list.length > 300) { H.list.shift(); H.at--; }
  afterChange(entry.text);
  capture(entry);
  const first = iters.get(SESSION + "-0");
  if (H.n === 1 && first) IDB.put(first).catch(() => {});
}
export function undo() { if (!H.at) return; const e = H.list[--H.at]; e.undo(); afterChange("Undo: " + e.text); }
export function redo() { if (H.at >= H.list.length) return; const e = H.list[H.at++]; e.redo(); afterChange("Redo: " + e.text); }
export function jumpTo(n) { while (H.at > n) undo(); while (H.at < n) redo(); }
function afterChange(text) { toast(text); touchHistory(); save(); }

// ---------- iteration previews in IndexedDB (the browser's own little database) ----------
export const IDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open("noc-lab", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("iter", { keyPath: "id" });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const run = (mode, fn) => open().then(db => new Promise((res, rej) => {
    const t = db.transaction("iter", mode), req = fn(t.objectStore("iter"));
    t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
  }));
  return { put: r => run("readwrite", s => s.put(r)), del: id => run("readwrite", s => s.delete(id)), all: () => run("readonly", s => s.getAll()) };
})();
export const iters = new Map();   // id -> saved iteration { id, session, t, text, exp, star, thumb, full, state }
const urls = new Map();           // id -> object URL of its thumbnail
export const thumbURL = r => { if (!r || !r.thumb) return null; if (!urls.has(r.id)) urls.set(r.id, URL.createObjectURL(r.thumb)); return urls.get(r.id); };
const scaled = (src, w) => { const c = document.createElement("canvas"); c.width = Math.min(w, src.width); c.height = Math.round(src.height * c.width / src.width); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c; };
const toBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
const blobImage = b => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = URL.createObjectURL(b); });

export function capture(entry, delay = 1600) {
  clearTimeout(entry.capT);
  entry.capT = setTimeout(async () => {
    const src = L.outputCanvas();
    const [thumb, full] = await Promise.all([toBlob(scaled(src, 210), "image/jpeg", 0.8), toBlob(scaled(src, 1600), "image/jpeg", 0.88)]);
    const old = iters.get(entry.id);
    const rec = { id: entry.id, session: SESSION, t: entry.t, text: entry.text, exp: entry.exp, view: L.view, star: old ? old.star : false, thumb, full, state: fullState() };
    if (urls.has(rec.id)) { URL.revokeObjectURL(urls.get(rec.id)); urls.delete(rec.id); }
    iters.set(rec.id, rec);
    // the start of a session is only kept once you actually change something
    if (rec.id !== SESSION + "-0" || H.n > 0) IDB.put(rec).then(prune).catch(() => {});   // no database (private window): previews still work until reload
    touchHistory();
  }, delay);
}
// keep the newest 200 previews, but never throw away a starred one
async function prune() {
  const all = [...iters.values()].sort((a, b) => b.t - a.t);
  for (const r of all.slice(200)) if (!r.star) { iters.delete(r.id); IDB.del(r.id).catch(() => {}); }
}
export function forget(r) { iters.delete(r.id); IDB.del(r.id).catch(() => {}); }
export function loadEarlier() {
  return IDB.all().then(list => { for (const r of list) if (!iters.has(r.id)) iters.set(r.id, r); touchHistory(); }).catch(() => {});
}
export function toggleStar(id) {
  const r = iters.get(id); if (!r) return;
  r.star = !r.star; IDB.put(r).catch(() => {}); touchHistory();
}
export async function downloadIter(r) {
  const img = await blobImage(r.full);
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0);
  L.download(c, "noc-lab-iteration-" + stamp(r.t) + ".png");
}

// one big PNG with all starred iterations (or this session's, if nothing is starred) and their captions
export async function exportSheet() {
  let list = [...iters.values()].filter(r => r.star);
  const starred = list.length > 0;
  if (!starred) list = [...iters.values()].filter(r => r.session === SESSION);
  if (!list.length) { toast("No previews yet. Change something first."); return; }
  list.sort((a, b) => a.t - b.t);
  const imgs = await Promise.all(list.map(r => blobImage(r.full)));
  const cols = list.length < 3 ? list.length : list.length === 4 ? 2 : 3, cw = 560, pad = 32, cap = 46;
  const ch = Math.max(...imgs.map(i => i.height * cw / i.width));
  const rows = Math.ceil(list.length / cols);
  const c = document.createElement("canvas");
  c.width = pad + cols * (cw + pad); c.height = 96 + rows * (ch + cap + pad);
  const x = c.getContext("2d");
  x.fillStyle = "#0b0b0b"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#f6f4ee"; x.font = "600 22px Inter, system-ui, sans-serif"; x.fillText("NoC Lab · design iterations", pad, 46);
  x.fillStyle = "#8a8a8a"; x.font = "14px Inter, system-ui, sans-serif";
  x.fillText(day(list[0].t) + " · " + list.length + (starred ? " starred" : "") + " iterations · " + L.layout.width + " × " + L.layout.depth + " m floor", pad, 70);
  list.forEach((r, i) => {
    const cx = pad + (i % cols) * (cw + pad), cy = 96 + Math.floor(i / cols) * (ch + cap + pad), img = imgs[i], h = img.height * cw / img.width;
    x.drawImage(img, cx, cy + (ch - h) / 2, cw, h);
    x.strokeStyle = "#2a2a2a"; x.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);
    x.fillStyle = "#f6f4ee"; x.font = "500 14px Inter, system-ui, sans-serif";
    x.fillText(clip(x, (i + 1) + ". " + r.text, cw), cx, cy + ch + 20);
    x.fillStyle = "#8a8a8a"; x.font = "12px Inter, system-ui, sans-serif";
    x.fillText(r.exp + " · " + clock(r.t), cx, cy + ch + 38);
  });
  L.download(c, "noc-lab-iterations-" + stamp(Date.now()) + ".png");
  toast("Saved the iteration sheet (" + list.length + " pictures)");
}
const clip = (x, s, w) => { if (x.measureText(s).width <= w) return s; while (s.length > 3 && x.measureText(s + "…").width > w) s = s.slice(0, -1); return s + "…"; };
