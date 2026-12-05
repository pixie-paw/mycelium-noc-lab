// ui.js: the tool around the canvas, built to feel like Figma.
//
//   Panels     floating panels you can drag anywhere (positions are remembered).
//              The floor is always fitted in the space the panels leave free.
//   Controls   drag a setting's name to scrub it, type a number, double-click to reset
//   Tooltips   hover anything for a short explanation
//   Layout     the installation in metres: size, zones, keystones, visitors, screen wall.
//              While the Layout tab is open you can drag zones and keystones on the floor.
//   History    every change with a preview picture, undo / redo, stars and an iteration sheet
//   Filters    a stack of effects you can add, hide, reorder and remove
//   Presets    save settings under a name, export / import everything as JSON
import { LAB } from "./core.js";

(() => {
  const L = LAB;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const tip = (e, text, key) => { e.dataset.tip = text; if (key) e.dataset.key = key; return e; };
  const m2 = v => (+v).toFixed(2).replace(/\.?0+$/, "");          // 2.40 -> "2.4"

  // ---------- icons (small inline SVGs, drawn with the text colour) ----------
  const svg = d => '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
  const ICON = {
    play: svg('<path d="M5 3.5v9l7-4.5z" fill="currentColor"/>'),
    pause: svg('<path d="M5.5 3.5v9M10.5 3.5v9" stroke-width="1.8"/>'),
    step: svg('<path d="M4 3.5v9l6-4.5z" fill="currentColor"/><path d="M12.5 3.5v9" stroke-width="1.6"/>'),
    restart: svg('<path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M3 2.5v3h3"/>'),
    skip: svg('<path d="M2.5 4v8l5-4zM8 4v8l5-4z" fill="currentColor" stroke="none"/>'),
    undo: svg('<path d="M5.5 5H10a3.5 3.5 0 0 1 0 7H6"/><path d="M7.5 2.5 5 5l2.5 2.5"/>'),
    redo: svg('<path d="M10.5 5H6a3.5 3.5 0 0 0 0 7h4"/><path d="M8.5 2.5 11 5 8.5 7.5"/>'),
    shot: svg('<rect x="2" y="4.5" width="12" height="9" rx="1.5"/><circle cx="8" cy="9" r="2.3"/><path d="M5.5 4.5 6.5 2.5h3l1 2"/>'),
    present: svg('<rect x="2" y="3" width="12" height="9" rx="1"/><path d="M6 14h4M8 12v2"/>'),
    full: svg('<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>'),
    moon: svg('<path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z"/>'),
    sun: svg('<circle cx="8" cy="8" r="2.8"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/>'),
    minus: svg('<path d="M4 8h8"/>'),
    plus: svg('<path d="M4 8h8M8 4v8"/>'),
    fold: svg('<path d="M3 10l5-5 5 5"/>'),
    unfold: svg('<path d="M3 6l5 5 5-5"/>'),
    eye: svg('<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>'),
    eyeOff: svg('<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" opacity=".4"/><path d="M2.5 13.5 13.5 2.5"/>'),
    up: svg('<path d="M4 10l4-4 4 4"/>'),
    down: svg('<path d="M4 6l4 4 4-4"/>'),
    x: svg('<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>'),
    star: svg('<path d="M8 2.2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.4l-3.6 1.9.7-4L2.2 6.5l4-.6z"/>'),
    starOn: svg('<path d="M8 2.2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.4l-3.6 1.9.7-4L2.2 6.5l4-.6z" fill="currentColor"/>'),
    dl: svg('<path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10"/>'),
    restore: svg('<path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M3 2.5v3h3"/><path d="M8 5.5V8l1.8 1.2"/>')
  };

  // ---------- what the book teaches for each experiment (left panel) ----------
  const BOOK = {
    tree: { url: "https://natureofcode.com/fractals/", text: "A fractal tree is recursion: a branch draws itself, then two smaller copies of itself. Exercise 8.8 turns that into objects that grow over time, so you can watch the recursion happen.", try: "Lower the split angle while it grows: the new branches come out narrower next to the old ones." },
    steer: { url: "https://natureofcode.com/autonomous-agents/", text: "Craig Reynolds' steering: a vehicle wants to go somewhere (desired velocity), and steers by the difference with where it is going now, capped by a max force.", try: "Move a keystone in the Layout tab and watch the tips change their aim." },
    flock: { url: "https://natureofcode.com/autonomous-agents/#flocking", text: "Flocking is three simple rules per boid: separation, alignment, cohesion. Nobody leads, the group shape just emerges.", try: "Set personal space very low and alignment high to get thin tight cords." },
    verlet: { url: "https://natureofcode.com/physics-libraries/", text: "Chapter 6 uses toxiclibs' Verlet physics. Verlet stores where a point was last frame instead of its speed, and springs keep pairs of points at their rest length.", try: "Add a few visitors in the Layout tab and watch the branches move out of their way." },
    flow: { url: "https://natureofcode.com/particles/", text: "A particle system is an emitter that keeps making particles, which live, move and die. Here they move along the branches like path following in chapter 5.", try: "Push the tail length and lower the branch brightness: only the moving light is left." }
  };
  const CLICK_HINT = {
    tree: "Click to plant a tree. Move the mouse through the blue zone to leave footsteps.",
    steer: "Footsteps in the blue zone send out tips. Click to add an extra stone.",
    flock: "Footsteps scare the flock. Hold the mouse down to pull it.",
    verlet: "Move the mouse through the branches to push them",
    flow: "Footsteps and clicks send a burst of particles"
  };

  // ---------- number helpers ----------
  const decimals = p => { const s = String(p.step); return s.includes(".") ? s.split(".")[1].length : 0; };
  const isText = p => p.type === "select" || p.type === "color" || p.type === "toggle";   // words, colours or on/off
  const optVal = o => (Array.isArray(o) ? o[0] : o), optLabel = o => (Array.isArray(o) ? o[1] : o);
  const fmt = (p, v) => {
    if (p.type === "toggle") return v ? "on" : "off";
    if (p.type === "select") { const o = p.options.find(o => optVal(o) === v); return o ? optLabel(o) : String(v); }
    if (p.type === "color") return String(v);
    return p.fmt ? p.fmt(v) : (+v).toFixed(decimals(p)) + (p.unit || "");
  };
  const snap = (p, v) => +Math.min(p.max, Math.max(p.min, Math.round((v - p.min) / p.step) * p.step + p.min)).toFixed(decimals(p));

  // ================= TOOLTIPS =================
  // Anything with data-tip shows a small dark label after a short hover, like in Figma.
  const tipEl = $("#tip");
  let tipTarget = null, tipTimer = 0, tipShownAt = 0;
  function showTip(t) {
    tipEl.innerHTML = "";
    tipEl.append(document.createTextNode(t.dataset.tip));
    if (t.dataset.key) tipEl.append(el("kbd", null, t.dataset.key));
    tipEl.classList.add("show");
    const r = t.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
    if (y + h > innerHeight - 8) y = r.top - h - 8;           // no room below: show it above
    x = Math.max(8, Math.min(innerWidth - w - 8, x));
    tipEl.style.left = x + "px"; tipEl.style.top = y + "px";
    tipShownAt = performance.now();
  }
  function hideTip() { clearTimeout(tipTimer); tipEl.classList.remove("show"); tipTarget = null; }
  document.addEventListener("pointerover", ev => {
    const t = ev.target.closest && ev.target.closest("[data-tip]");
    if (t === tipTarget) return;
    const recent = performance.now() - tipShownAt < 600 && tipEl.classList.contains("show");
    hideTip(); if (!t || dragging) return;
    tipTarget = t;
    tipTimer = setTimeout(() => showTip(t), recent ? 60 : 450);   // moving from tip to tip feels instant
  });
  document.addEventListener("pointerdown", hideTip, true);
  window.addEventListener("blur", hideTip);

  function toast(text) {
    const t = $("#toast"); t.textContent = text; t.classList.remove("gone");
    const tb = $("#toolbar").getBoundingClientRect();
    t.style.top = (tb.top > innerHeight / 2 ? tb.top - 44 : tb.bottom + 10) + "px";
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add("gone"), 3500);
  }

  // ================= HISTORY =================
  // Every change is an entry with a text, an undo() and a redo(). "at" is how many are applied.
  // A moment after each change we also save a preview picture, so the history doubles as
  // a record of design iterations (stored in this browser, so it survives a reload).
  const SESSION = Date.now().toString(36);
  const H = { list: [], at: 0, n: 0 };
  function record(entry) {
    H.list.length = H.at;
    entry.id = SESSION + "-" + (++H.n); entry.t = Date.now(); entry.exp = L.cur.name;
    H.list.push(entry); H.at++;
    if (H.list.length > 300) { H.list.shift(); H.at--; }
    afterChange(entry.text);
    capture(entry);
    const first = iters.get(SESSION + "-0");
    if (H.n === 1 && first) IDB.put(first).catch(() => {});
  }
  function undo() { if (!H.at) return; const e = H.list[--H.at]; e.undo(); afterChange("Undo: " + e.text); }
  function redo() { if (H.at >= H.list.length) return; const e = H.list[H.at++]; e.redo(); afterChange("Redo: " + e.text); }
  function jumpTo(n) { while (H.at > n) undo(); while (H.at < n) redo(); }
  function afterChange(text) { toast(text); renderHistory(); updateUndoButtons(); save(); }

  // ---------- iteration previews in IndexedDB (the browser's own little database) ----------
  const IDB = (() => {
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
  const iters = new Map();          // id -> saved iteration { id, session, t, text, exp, star, thumb, full, state }
  const urls = new Map();           // id -> object URL of its thumbnail
  const thumbURL = r => { if (!r || !r.thumb) return null; if (!urls.has(r.id)) urls.set(r.id, URL.createObjectURL(r.thumb)); return urls.get(r.id); };
  const scaled = (src, w) => { const c = document.createElement("canvas"); c.width = Math.min(w, src.width); c.height = Math.round(src.height * c.width / src.width); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c; };
  const toBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));

  function capture(entry, delay = 1600) {
    clearTimeout(entry.capT);
    entry.capT = setTimeout(async () => {
      const src = L.outputCanvas();
      const [thumb, full] = await Promise.all([toBlob(scaled(src, 210), "image/jpeg", 0.8), toBlob(scaled(src, 1600), "image/jpeg", 0.88)]);
      const old = iters.get(entry.id);
      const rec = { id: entry.id, session: SESSION, t: entry.t, text: entry.text, exp: entry.exp, view: L.view, star: old ? old.star : false, thumb, full, state: fullState() };
      if (urls.has(rec.id)) { URL.revokeObjectURL(urls.get(rec.id)); urls.delete(rec.id); }
      iters.set(rec.id, rec);
      // the start of a session is only kept once you actually change something
      if (rec.id !== SESSION + "-0" || H.n > 0) IDB.put(rec).then(prune).catch(() => {});      // no database (private window): previews still work until reload
      renderHistory();
    }, delay);
  }
  // keep the newest 200 previews, but never throw away a starred one
  async function prune() {
    const all = [...iters.values()].sort((a, b) => b.t - a.t);
    for (const r of all.slice(200)) if (!r.star) { iters.delete(r.id); IDB.del(r.id).catch(() => {}); }
  }
  function toggleStar(id) {
    const r = iters.get(id); if (!r) return;
    r.star = !r.star; IDB.put(r).catch(() => {}); renderHistory();
  }
  async function downloadIter(r) {
    const img = await blobImage(r.full);
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0);
    L.download(c, "noc-lab-iteration-" + stamp(r.t) + ".png");
  }
  const blobImage = b => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = URL.createObjectURL(b); });
  const stamp = t => { const d = new Date(t), z = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "-" + z(d.getHours()) + "-" + z(d.getMinutes()); };
  const clock = t => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const day = t => new Date(t).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });

  // one big PNG with all starred iterations (or this session's, if nothing is starred) and their captions
  async function exportSheet() {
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

  // ================= CONTROLS =================
  // A "scope" says where a setting lives: { store: the object holding the value, exp?: its experiment,
  // after?: something to do after it changed (for example resize the floor) }.
  const registry = new WeakMap();          // store -> Map(id -> { show(v), row })
  const reg = store => { if (!registry.has(store)) registry.set(store, new Map()); return registry.get(store); };
  const setVal = (scope, p, v) => { L.setParam(scope.store, p, v); if (scope.after) scope.after(p, v); };

  // set a value from history / presets: switch to its experiment if needed, apply, update the control
  function applyValue(scope, p, v) {
    if (scope.exp && L.cur !== scope.exp) L.choose(L.exps.indexOf(scope.exp));
    setVal(scope, p, v);
    const c = reg(scope.store).get(p.id);
    if (c) { c.show(v); flash(c.row); }
  }
  function flash(row) { row.classList.add("flash"); setTimeout(() => row.classList.remove("flash"), 400); }

  function makeControl(scope, p, label) {
    const store = scope.store;
    const row = el("div", "ctrl" + (isText(p) ? " text" : "") + (p.type === "select" || p.type === "color" ? " wide-field" : ""));
    const lab = el("span", "ctrl-label"), t = el("span", "t", p.label);
    lab.append(t);
    const how = p.type === "toggle" ? "Click the switch to turn it on or off." : isText(p) ? "Double-click the name to reset." : "Drag the name left or right to scrub (Shift = fine), or type a number. Double-click the name to reset to " + fmt(p, p.value) + ".";
    tip(lab, (p.hint ? p.hint + "\n" : "") + how);
    if (p.kind === "rebuild") lab.append(tip(el("span", "kind rebuild", "REBUILD"), "Rebuild: this needs a new structure, so the old picture crossfades out while a new one starts."));
    if (p.kind === "grow") lab.append(tip(el("span", "kind grow", "NEXT"), "Next growth: this only changes what grows from now on, so old and new sit side by side."));
    row.append(lab);
    const name = (label ? label + " › " : "") + p.label;

    // begin / preview / end: one drag (or one typed value) becomes one history entry
    let start = null, cur = null;
    const begin = () => { if (start === null) { start = store[p.id]; cur = null; } };
    const preview = v => {
      v = isText(p) ? v : snap(p, v);
      cur = v; show(v);
      if (p.kind !== "rebuild") setVal(scope, p, v);       // rebuild settings wait until you let go
    };
    const end = () => {
      if (start === null) return;
      const from = start, to = cur; start = null; cur = null;
      if (to === null || to === from) return;
      if (p.kind === "rebuild") setVal(scope, p, to);
      record({ text: name + ": " + fmt(p, from) + " → " + fmt(p, to), undo: () => applyValue(scope, p, from), redo: () => applyValue(scope, p, to) });
    };
    const markChanged = () => row.classList.toggle("changed", p.value !== undefined && store[p.id] !== p.value);

    let show;
    if (p.type === "toggle") {
      const sw = el("button", "switch"); sw.setAttribute("role", "switch"); sw.setAttribute("aria-label", p.label);
      sw.addEventListener("click", () => { begin(); preview(!store[p.id]); end(); });
      row.append(sw);
      show = v => { sw.classList.toggle("on", !!v); sw.setAttribute("aria-checked", String(!!v)); markChanged(); };
    } else if (p.type === "color") {
      // a colour field: the picker updates live while you drag, one history entry when you close it
      const box = el("label", "colorfield"), col = el("input", "swatch"), hex = el("span", "hex");
      col.type = "color"; col.setAttribute("aria-label", p.label);
      col.addEventListener("input", () => { begin(); preview(col.value); });
      col.addEventListener("change", end);
      box.append(col, hex); row.append(box);
      show = v => { col.value = v; hex.textContent = v.slice(1); markChanged(); };
    } else if (p.type === "select") {
      const sel = el("select", "sel");
      for (const o of p.options) sel.add(new Option(optLabel(o), optVal(o)));
      sel.setAttribute("aria-label", p.label);
      sel.addEventListener("change", () => { begin(); preview(sel.value); end(); });
      row.append(sel);
      show = v => { sel.value = v; markChanged(); };
    } else {
      const num = el("input", "num"); num.type = "text"; num.inputMode = "decimal"; num.spellcheck = false;
      num.setAttribute("aria-label", p.label);
      const range = el("input"); range.type = "range";
      Object.assign(range, { min: p.min, max: p.max, step: p.step });
      range.setAttribute("aria-label", p.label);
      row.append(num, range);
      show = v => {
        num.value = (+v).toFixed(decimals(p)) + (p.unit || ""); range.value = v;
        range.style.setProperty("--pct", ((v - p.min) / (p.max - p.min) * 100) + "%");
        markChanged();
      };
      range.addEventListener("pointerdown", begin);
      range.addEventListener("input", () => { begin(); preview(+range.value); });
      range.addEventListener("change", end);
      // number box: type a value and press Enter (or click away); arrow keys nudge
      const typed = () => { const v = parseFloat(num.value); if (isNaN(v)) { show(store[p.id]); return; } begin(); preview(v); end(); };
      num.addEventListener("keydown", ev => {
        if (ev.key === "Enter") { typed(); num.blur(); }
        else if (ev.key === "Escape") { show(store[p.id]); num.blur(); }
        else if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
          ev.preventDefault(); begin();
          preview(store[p.id] + (ev.key === "ArrowUp" ? 1 : -1) * p.step * (ev.shiftKey ? 10 : 1)); end();
        }
      });
      num.addEventListener("blur", typed);
      num.addEventListener("focus", () => num.select());
      // scrub: drag the label sideways, like the little letters in Figma's fields
      lab.addEventListener("pointerdown", ev => {
        if (ev.button !== 0 || ev.target.classList.contains("kind")) return;
        ev.preventDefault();
        lab.setPointerCapture(ev.pointerId);
        const x0 = ev.clientX, v0 = store[p.id];
        let moved = false;
        const move = e => {
          const dx = e.clientX - x0;
          if (!moved && Math.abs(dx) < 2) return;
          if (!moved) { moved = true; begin(); document.body.style.cursor = "ew-resize"; }
          preview(v0 + dx * (p.max - p.min) / 260 * (e.shiftKey ? 0.1 : 1));
        };
        const up = () => { lab.removeEventListener("pointermove", move); lab.removeEventListener("pointerup", up); document.body.style.cursor = ""; if (moved) end(); };
        lab.addEventListener("pointermove", move); lab.addEventListener("pointerup", up);
      });
    }
    if (p.value !== undefined) lab.addEventListener("dblclick", () => { begin(); preview(p.value); end(); });
    show(store[p.id]);
    reg(store).set(p.id, { show, row });
    return row;
  }

  // a foldable section (remembers whether you had it open)
  const openState = JSON.parse(localStorage.getItem("noc-lab-open") || "{}");
  function section(key, title, open = true, extra) {
    const d = el("details", "sec"); d.open = key in openState ? openState[key] : open;
    d.addEventListener("toggle", () => { openState[key] = d.open; localStorage.setItem("noc-lab-open", JSON.stringify(openState)); });
    const s = el("summary", null, title); if (extra) s.append(extra);
    d.append(s);
    const body = el("div", "sec-body"); d.append(body);
    return [d, body];
  }
  const button = (text, tipText, fn, cls = "btn") => { const b = tip(el("button", cls, text), tipText); b.addEventListener("click", fn); return b; };
  const mini = (icon, tipText, fn, on) => { const b = el("button", "mini" + (on ? " on" : "")); b.innerHTML = icon; tip(b, tipText); b.addEventListener("click", ev => { ev.stopPropagation(); fn(); }); return b; };

  // ================= DESIGN TAB =================
  function renderProps() {
    const box = $("#tab-props"); box.innerHTML = "";
    const e = L.cur, scope = { store: e.P, exp: e };
    const groups = new Map();
    for (const p of e.params) { const g = p.group || "Settings"; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); }
    for (const [g, ps] of groups) {
      const [d, body] = section(e.id + ":" + g, g);
      for (const p of ps) body.append(makeControl(scope, p, e.name));
      box.append(d);
    }
    const [d, body] = section("look", "Look", true, el("span", "count", "all experiments"));
    for (const p of L.LOOK_PARAMS) body.append(makeControl({ store: L.look }, p, "Look"));
    box.append(d);
    const lg = el("div", "legend");
    lg.innerHTML = '<div>Settings without a tag change <b>live</b>.</div>' +
      '<div><span class="kind grow">NEXT</span>changes only what grows from now on.</div>' +
      '<div><span class="kind rebuild">REBUILD</span>starts a new structure, crossfading from the old one.</div>' +
      '<div>Drag a name to scrub, double-click it to reset. A blue dot means it differs from the default.</div>';
    box.append(lg);
  }

  // ================= LAYOUT TAB =================
  // Everything about the real installation, in metres. Zones and keystones can also be
  // dragged on the floor while this tab is open (the canvas switches to edit mode).
  const KINDS = [["interaction", "Interaction zone"], ["canvas", "Main canvas"], ["other", "Other"]];
  const KIND_TIP = "Interaction: footsteps register here. Main canvas: where the keystones lie. Other: shows branches, nothing else.";
  let selZone = null, selStone = null;
  const liveLayout = () => !!L.cur.liveLayout;            // experiments that read the layout every frame
  // after a layout change: experiments that place things at the start need a fresh start
  function layoutChanged(rebuild) {
    if (rebuild && !liveLayout()) L.rebuild(true);
    else if (L.paused) L.render();
    save();
  }
  const zoneP = id => ({ id, label: { x: "X (from left)", y: "Y (from top)", w: "Width", h: "Depth" }[id], min: id === "w" || id === "h" ? 0.1 : 0, max: 60, step: 0.05, unit: " m", kind: "rebuild" });
  const stoneP = id => ({ id, label: id === "x" ? "X (from left)" : "Y (from top)", min: 0, max: 60, step: 0.05, unit: " m", kind: "rebuild" });

  const LAYOUT_PARAMS = {
    width: { id: "width", label: "Width", min: 1, max: 60, step: 0.1, value: 7, unit: " m", kind: "rebuild", hint: "How wide the floor is, left to right." },
    depth: { id: "depth", label: "Depth", min: 1, max: 60, step: 0.1, value: 3, unit: " m", kind: "rebuild", hint: "How deep the floor is, top to bottom on the plan." },
    stoneSize: { id: "stoneSize", label: "Keystone size", min: 0.1, max: 1.5, step: 0.05, value: 0.45, unit: " m", kind: "rebuild", hint: "Diameter of one keystone." },
    ring: { id: "ring", label: "Ring around a stone", min: 0, max: 1.5, step: 0.05, value: 0.4, unit: " m", hint: "The area around each stone where someone counts as standing at it (dashed circle)." },
    minGap: { id: "minGap", label: "Minimum gap", min: 0, max: 5, step: 0.05, value: 1.8, unit: " m", hint: "The smallest allowed distance between two stones, edge to edge. Pairs that are closer get a warning." },
    stride: { id: "stride", label: "Step length", min: 0.3, max: 1.2, step: 0.05, value: 0.7, unit: " m", hint: "Distance between two footsteps. An average walking step is about 0.7 m." },
    visitors: { id: "visitors", label: "Simulated visitors", min: 0, max: 20, step: 1, value: 0, hint: "Fake visitors that walk across the floor, slow down and stop at some keystones. Their footsteps count in the interaction zone." },
    walkSpeed: { id: "walkSpeed", label: "Walking speed", min: 0.3, max: 2, step: 0.05, value: 1.2, unit: " m/s", hint: "1.2 m/s is a normal walk, a slow museum stroll is about 0.8." },
    showSteps: { id: "showSteps", label: "Show footprints", type: "toggle", value: true, hint: "Draw footprints and visitors on top of the floor (they never end up in a PNG)." },
    clip: { id: "clip", label: "Only inside zones", type: "toggle", value: true, hint: "Hide branches that grow outside every zone, like the real floor edge." },
    showLayout: { id: "showLayout", label: "Show zones and stones", type: "toggle", value: true, hint: "Draw the zone outlines, names and keystones on top of the visuals." },
    showGrid: { id: "showGrid", label: "Show metre grid", type: "toggle", value: true, hint: "A faint line every metre, so you can read sizes on the floor." }
  };
  const SCREEN_PARAMS = () => [
    { id: "count", label: "Screens", min: 1, max: 8, step: 1, value: 4, hint: "How many screens stand next to each other." },
    { id: "w", label: "Screen width", min: 0.3, max: 4, step: 0.05, value: 1.5, unit: " m", hint: "Width of one screen (the visible part)." },
    { id: "h", label: "Screen height", min: 0.3, max: 4, step: 0.05, value: 2, unit: " m", hint: "Height of one screen. Portrait screens are taller than wide." },
    { id: "gap", label: "Gap between screens", min: 0, max: 1, step: 0.01, value: 0.1, unit: " m", hint: "Space between two screens, bezels included." },
    { id: "source", label: "Shows", type: "select", options: L.layout.zones.map(z => [z.name, z.name]).concat([["Whole floor", "Whole floor"]]), value: "Main canvas", hint: "Which part of the floor the screen wall shows. It's cropped to fit the shape of the wall, centred." },
    { id: "gaps", label: "Gaps", type: "select", options: [["Hide content", "Hide what's behind"], ["Squeeze", "Skip the gaps"]], value: "Hide content", hint: "Hide what's behind: the gaps cover part of the picture, like looking through a window frame. Skip the gaps: the picture is cut into equal parts, so nothing goes missing but lines jump at the bezels." }
  ];

  function stoneIssues() {
    const lay = L.layout, issues = [], bad = new Set(), canv = L.zonesOf("canvas"), r = lay.stoneSize / 2;
    const name = s => "Keystone " + (lay.stones.indexOf(s) + 1);
    for (const s of lay.stones) {
      const inside = canv.some(z => s.x - r >= z.x && s.x + r <= z.x + z.w && s.y - r >= z.y && s.y + r <= z.y + z.h);
      if (canv.length && !inside) { issues.push(name(s) + " is not fully inside the main canvas."); bad.add(s); }
    }
    for (let i = 0; i < lay.stones.length; i++) for (let j = i + 1; j < lay.stones.length; j++) {
      const a = lay.stones[i], b = lay.stones[j], gap = Math.hypot(a.x - b.x, a.y - b.y) - lay.stoneSize;
      if (gap < lay.minGap) { issues.push(name(a) + " and " + (j + 1) + " are " + m2(Math.max(0, gap)) + " m apart, the rule is " + m2(lay.minGap) + " m."); bad.add(a); bad.add(b); }
    }
    return { issues, bad };
  }

  function renderLayout() {
    const box = $("#tab-layout"); box.innerHTML = "";
    const lay = L.layout;
    const lscope = { store: lay, after: p => { if (p.id === "width" || p.id === "depth") { L.resizeWorld(); renderLayout(); } else if (p.id === "stoneSize") { renderLayout(); layoutChanged(true); } else layoutChanged(false); } };

    box.append(Object.assign(el("p", "note pad"), { textContent: "While this tab is open, drag zones and keystones on the floor to move them. Drag a zone's corner to resize it. Everything snaps to 5 cm." }));

    // floor size
    const [d1, b1] = section("lay-floor", "Floor", true, el("span", "count", m2(lay.width) + " × " + m2(lay.depth) + " m"));
    b1.append(makeControl(lscope, LAYOUT_PARAMS.width, "Floor"), makeControl(lscope, LAYOUT_PARAMS.depth, "Floor"));
    const chips = el("div", "chips");
    const sizeTo = (w, d) => {
      const before = { width: lay.width, depth: lay.depth };
      const go = s => { Object.assign(lay, s); L.resizeWorld(); renderLayout(); save(); };
      go({ width: w, depth: d });
      record({ text: "Floor size: " + m2(before.width) + " × " + m2(before.depth) + " → " + m2(w) + " × " + m2(d) + " m", undo: () => go(before), redo: () => go({ width: w, depth: d }) });
    };
    chips.append(
      button("7 × 3 m", "The size we agreed on first. Everything is designed for this size.", () => sizeTo(7, 3)),
      button("7 × 23 m", "Scaled up: the same width, a much longer floor.", () => sizeTo(7, 23)),
      button("Fit zones", "Stretch the zones to fill the whole floor again, keeping their split.", fitZones)
    );
    b1.append(chips);
    box.append(d1);

    // zones
    const [d2, b2] = section("lay-zones", "Zones", true, el("span", "count", String(lay.zones.length)));
    lay.zones.forEach(z => {
      const r = el("div", "zone-row" + (z === selZone ? " sel" : ""));
      const dot = el("span", "dot"); dot.style.background = z.color;
      r.append(dot, el("span", "nm", z.name), el("span", "meta", m2(z.w) + " × " + m2(z.h) + " m"));
      r.append(mini(ICON.x, "Delete this zone", () => deleteZone(z)));
      tip(r, (KINDS.find(k => k[0] === z.kind) || [, ""])[1] + ". Click to edit.");
      r.addEventListener("click", () => { selZone = selZone === z ? null : z; selStone = null; renderLayout(); L.render(); });
      b2.append(r);
      if (z === selZone) {
        const sub = el("div", "sub"), zs = { store: z, after: (p) => { if (p.id === "name") renderLayout(); layoutChanged(p.kind === "rebuild" || p.id === "kind"); } };
        const nm = el("input", "text-in"); nm.value = z.name; nm.setAttribute("aria-label", "Zone name"); tip(nm, "The zone's name. The screen wall finds its source by this name.");
        nm.addEventListener("change", () => {
          const from = z.name, to = nm.value.trim() || from;
          const go = v => { const s = lay.screens; if (s.source === z.name) s.source = v; z.name = v; renderLayout(); save(); };
          go(to); record({ text: "Rename zone " + from + " → " + to, undo: () => go(from), redo: () => go(to) });
        });
        sub.append(nm,
          makeControl(zs, { id: "kind", label: "Type", type: "select", options: KINDS, value: z.kind, hint: KIND_TIP }, z.name),
          makeControl(zs, { id: "color", label: "Colour", type: "color", value: z.color, hint: "Only used for the outline in this tool." }, z.name));
        for (const id of ["x", "y", "w", "h"]) sub.append(makeControl(zs, zoneP(id), z.name));
        b2.append(sub);
      }
    });
    b2.append(el("div", "row"));
    b2.lastChild.append(
      button("+ Interaction zone", "Add an interaction zone (blue): footsteps here make the branches react.", () => addZone("interaction")),
      button("+ Main canvas", "Add a main canvas zone (green): the keystones belong in here.", () => addZone("canvas")));
    box.append(d2);

    // keystones
    const { issues, bad } = stoneIssues();
    const [d3, b3] = section("lay-stones", "Keystones", true, el("span", "count", String(lay.stones.length)));
    lay.stones.forEach((s, i) => {
      const r = el("div", "stone-row" + (s === selStone ? " sel" : "") + (bad.has(s) ? " bad" : ""));
      r.append(el("span", "dot"), el("span", "nm", "Keystone " + (i + 1)), el("span", "meta", m2(s.x) + ", " + m2(s.y) + " m"));
      r.append(mini(ICON.x, "Remove this keystone", () => removeStone(s)));
      tip(r, "Click to type an exact position, or drag the stone on the floor.");
      r.addEventListener("click", () => { selStone = selStone === s ? null : s; selZone = null; renderLayout(); L.render(); });
      b3.append(r);
      if (s === selStone) {
        const sub = el("div", "sub"), ss = { store: s, after: () => { renderStoneWarnings(); layoutChanged(true); } };
        sub.append(makeControl(ss, stoneP("x"), "Keystone " + (i + 1)), makeControl(ss, stoneP("y"), "Keystone " + (i + 1)));
        b3.append(sub);
      }
    });
    const add = button("+ Keystone", "Add a keystone in the middle of the main canvas.", addStone);
    b3.append(el("div", "row")); b3.lastChild.append(add);
    for (const id of ["stoneSize", "ring", "minGap"]) b3.append(makeControl(lscope, LAYOUT_PARAMS[id], "Keystones"));
    const w = el("div", "warns"); w.id = "stoneWarns"; b3.append(w);
    box.append(d3);
    renderStoneWarnings(issues);

    // visitors and footsteps
    const [d4, b4] = section("lay-visitors", "Visitors and footsteps");
    b4.append(el("p", "note", "Move your mouse through an interaction zone to walk. Every step you take there counts as a footstep."));
    for (const id of ["stride", "visitors", "walkSpeed", "showSteps"]) b4.append(makeControl(lscope, LAYOUT_PARAMS[id], "Visitors"));
    box.append(d4);

    // screen wall
    const [d5, b5] = section("lay-screens", "Screen wall", true, el("span", "count", lay.screens.count + " screens"));
    b5.append(el("p", "note", "A row of screens in the second space shows part of the floor. Switch to Screens in the toolbar to see how the picture is split."));
    const sscope = { store: lay.screens, after: p => { if (p.id === "count") d5.querySelector(".count").textContent = lay.screens.count + " screens"; if (L.view === "screens") L.fit(); if (L.paused) L.render(); save(); } };
    for (const p of SCREEN_PARAMS()) b5.append(makeControl(sscope, p, "Screen wall"));
    b5.append(el("div", "row"));
    b5.lastChild.append(button(L.view === "screens" ? "Back to the floor" : "Show the screen wall", "Switch the canvas between the floor and the screen wall.", () => setView(L.view === "screens" ? "floor" : "screens")));
    box.append(d5);

    // display
    const [d6, b6] = section("lay-display", "Display");
    for (const id of ["clip", "showLayout", "showGrid"]) b6.append(makeControl(lscope, LAYOUT_PARAMS[id], "Display"));
    box.append(d6);
  }
  function renderStoneWarnings(issues) {
    const w = $("#stoneWarns"); if (!w) return;
    issues = issues || stoneIssues().issues;
    w.innerHTML = "";
    if (!issues.length) w.append(el("div", "ok", "All keystones follow the rules: inside the main canvas and at least " + m2(L.layout.minGap) + " m apart."));
    for (const t of issues) w.append(el("div", "warn", t));
  }

  // add / delete with undo: the same object goes back in, so its controls keep working
  const ZONE_COLORS = { interaction: "#0d99ff", canvas: "#14ae5c", other: "#9747ff" };
  function addZone(kind) {
    const lay = L.layout, z = { id: "z" + Date.now().toString(36), name: kind === "canvas" ? "Main canvas " + (L.zonesOf("canvas").length + 1) : "Interaction zone " + (L.zonesOf("interaction").length + 1), kind, x: 0.5, y: 0.5, w: Math.min(2, lay.width - 0.5), h: Math.min(1.5, lay.depth - 0.5), color: ZONE_COLORS[kind] };
    const put = () => { lay.zones.push(z); selZone = z; renderLayout(); layoutChanged(true); };
    const take = () => { lay.zones.splice(lay.zones.indexOf(z), 1); if (selZone === z) selZone = null; renderLayout(); layoutChanged(true); };
    put(); record({ text: "Add zone " + z.name, undo: take, redo: put });
  }
  function deleteZone(z) {
    const lay = L.layout, i = lay.zones.indexOf(z);
    const take = () => { lay.zones.splice(lay.zones.indexOf(z), 1); if (selZone === z) selZone = null; renderLayout(); layoutChanged(true); };
    const put = () => { lay.zones.splice(i, 0, z); renderLayout(); layoutChanged(true); };
    take(); record({ text: "Delete zone " + z.name, undo: put, redo: take });
  }
  function addStone() {
    const lay = L.layout, c = L.zonesOf("canvas")[0] || { x: 0, y: 0, w: lay.width, h: lay.depth };
    const s = { id: "k" + Date.now().toString(36), x: +(c.x + c.w / 2).toFixed(2), y: +(c.y + c.h / 2).toFixed(2) };
    const put = () => { lay.stones.push(s); selStone = s; renderLayout(); layoutChanged(true); };
    const take = () => { lay.stones.splice(lay.stones.indexOf(s), 1); if (selStone === s) selStone = null; renderLayout(); layoutChanged(true); };
    put(); record({ text: "Add keystone " + lay.stones.length, undo: take, redo: put });
  }
  function removeStone(s) {
    const lay = L.layout, i = lay.stones.indexOf(s);
    const take = () => { lay.stones.splice(lay.stones.indexOf(s), 1); if (selStone === s) selStone = null; renderLayout(); layoutChanged(true); };
    const put = () => { lay.stones.splice(i, 0, s); renderLayout(); layoutChanged(true); };
    take(); record({ text: "Remove keystone " + (i + 1), undo: put, redo: take });
  }
  // scale every zone and stone so the layout fills the current floor size again
  function fitZones() {
    const lay = L.layout, zs = lay.zones;
    if (!zs.length) return;
    const minX = Math.min(...zs.map(z => z.x)), minY = Math.min(...zs.map(z => z.y));
    const maxX = Math.max(...zs.map(z => z.x + z.w)), maxY = Math.max(...zs.map(z => z.y + z.h));
    const sx = lay.width / (maxX - minX), sy = lay.depth / (maxY - minY);
    const before = JSON.stringify({ zones: zs, stones: lay.stones });
    const r5 = v => Math.round(v * 20) / 20;
    for (const z of zs) Object.assign(z, { x: r5((z.x - minX) * sx), y: r5((z.y - minY) * sy), w: r5(z.w * sx), h: r5(z.h * sy) });
    for (const s of lay.stones) Object.assign(s, { x: r5((s.x - minX) * sx), y: r5((s.y - minY) * sy) });
    const after = JSON.stringify({ zones: zs, stones: lay.stones });
    const go = json => { const v = JSON.parse(json); v.zones.forEach((z, i) => Object.assign(zs[i], z)); v.stones.forEach((s, i) => Object.assign(lay.stones[i], s)); renderLayout(); layoutChanged(true); };
    go(after); record({ text: "Fit zones to the " + m2(lay.width) + " × " + m2(lay.depth) + " m floor", undo: () => go(before), redo: () => go(after) });
  }

  // ================= EDITING THE LAYOUT ON THE CANVAS =================
  // Hit testing happens in world pixels. Dragging changes the layout live;
  // letting go writes one history entry with the before and after position.
  let edit = null;
  const snap5 = v => Math.round(v * 20) / 20;
  function hitLayout(wx, wy) {
    const lay = L.layout, tol = 7 / L.cam.scale;
    for (let i = lay.stones.length - 1; i >= 0; i--) {
      const s = lay.stones[i];
      if (Math.hypot(L.m(s.x) - wx, L.m(s.y) - wy) < L.m(lay.stoneSize / 2) + tol) return { type: "stone", obj: s };
    }
    const order = selZone ? [selZone, ...lay.zones.filter(z => z !== selZone).reverse()] : [...lay.zones].reverse();
    for (const z of order) {
      const x0 = L.m(z.x), y0 = L.m(z.y), x1 = L.m(z.x + z.w), y1 = L.m(z.y + z.h);
      for (const [cx, cy, hx, hy] of [[x0, y0, 0, 0], [x1, y0, 1, 0], [x0, y1, 0, 1], [x1, y1, 1, 1]])
        if (Math.abs(wx - cx) < tol * 1.4 && Math.abs(wy - cy) < tol * 1.4) return { type: "corner", obj: z, hx, hy };
      if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) return { type: "zone", obj: z };
    }
    return null;
  }
  const CURSORS = { stone: "move", zone: "move", corner: "nwse-resize" };
  function editDown(ev) {
    const [wx, wy] = L.toWorld(ev.clientX, ev.clientY), hit = hitLayout(wx, wy);
    if (!hit) { selZone = selStone = null; renderLayout(); L.render(); return; }
    if (hit.type === "stone") { selStone = hit.obj; selZone = null; } else { selZone = hit.obj; selStone = null; }
    edit = Object.assign(hit, { wx, wy, before: Object.assign({}, hit.obj), moved: false });
    L.viewEl.setPointerCapture(ev.pointerId);
    renderLayout();
  }
  function editMove(ev) {
    const [wx, wy] = L.toWorld(ev.clientX, ev.clientY), lay = L.layout;
    if (!edit) { const h = hitLayout(wx, wy); L.viewEl.style.cursor = h ? (h.type === "corner" ? ((h.hx === h.hy) ? "nwse-resize" : "nesw-resize") : CURSORS[h.type]) : ""; return; }
    const dx = (wx - edit.wx) / L.ppm, dy = (wy - edit.wy) / L.ppm, b = edit.before, o = edit.obj;
    if (!edit.moved && Math.hypot(dx, dy) * L.ppm * L.cam.scale < 3) return;
    edit.moved = true;
    const clampX = v => Math.max(0, Math.min(lay.width, v)), clampY = v => Math.max(0, Math.min(lay.depth, v));
    if (edit.type === "stone") { o.x = snap5(clampX(b.x + dx)); o.y = snap5(clampY(b.y + dy)); }
    else if (edit.type === "zone") { o.x = snap5(Math.max(0, Math.min(lay.width - b.w, b.x + dx))); o.y = snap5(Math.max(0, Math.min(lay.depth - b.h, b.y + dy))); }
    else {     // corner: move only the two sides that meet at that corner
      let x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
      if (edit.hx) x1 = snap5(clampX(x1 + dx)); else x0 = snap5(clampX(x0 + dx));
      if (edit.hy) y1 = snap5(clampY(y1 + dy)); else y0 = snap5(clampY(y0 + dy));
      o.x = Math.min(x0, x1); o.y = Math.min(y0, y1); o.w = Math.max(0.1, Math.abs(x1 - x0)); o.h = Math.max(0.1, Math.abs(y1 - y0));
    }
    const c = reg(o); for (const k of ["x", "y", "w", "h"]) if (c.get(k)) c.get(k).show(o[k]);
    if (edit.type === "stone") renderStoneWarnings();
    if (L.paused) L.render();
  }
  function editUp() {
    if (!edit) return;
    const e = edit; edit = null;
    if (!e.moved) return;
    const o = e.obj, from = e.before, to = Object.assign({}, o);
    const go = v => { Object.assign(o, v); renderLayout(); layoutChanged(true); };
    const name = e.type === "stone" ? "Keystone " + (L.layout.stones.indexOf(o) + 1) : o.name;
    const text = e.type === "corner" ? "Resize " + name + ": " + m2(from.w) + " × " + m2(from.h) + " → " + m2(to.w) + " × " + m2(to.h) + " m"
      : "Move " + name + " to " + m2(to.x) + ", " + m2(to.y) + " m";
    go(to); record({ text, undo: () => go(from), redo: () => go(to) });
  }

  // ================= DRAWING THE LAYOUT ON TOP (the "overlay") =================
  // Drawn in screen pixels so the lines stay 1 px sharp at every zoom level.
  let themeText = "#757575";
  L.on("overlay", ctx => {
    const c = L.cam, lay = L.layout, dpr = L.dpr;
    const X = x => c.ox + x * c.scale, Y = y => c.oy + y * c.scale, S = v => v * c.scale;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "500 11px Inter, system-ui, sans-serif"; ctx.textBaseline = "alphabetic";
    const [aw, ah] = L.artSize();

    // the frame name above the artboard, like Figma's frame labels
    ctx.fillStyle = themeText;
    const title = L.view === "screens"
      ? "Screen wall · " + lay.screens.count + " screens · " + m2(lay.screens.count * lay.screens.w + (lay.screens.count - 1) * lay.screens.gap) + " × " + m2(lay.screens.h) + " m"
      : "Floor · top view";
    ctx.fillText(title, X(0), Y(0) - 8);
    // the size badge under the artboard (blue, like Figma's selection size)
    const size = L.view === "screens" ? m2(aw / L.ppm) + " × " + m2(ah / L.ppm) + " m" : m2(lay.width) + " × " + m2(lay.depth) + " m";
    const tw = ctx.measureText(size).width + 10, bx = X(aw / 2) - tw / 2, by = Y(ah) + 8;
    ctx.fillStyle = "#0d99ff"; roundRect(ctx, bx, by, tw, 18, 3); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(size, bx + 5, by + 13);
    // scale bar: 1 metre
    const bar = S(L.ppm);
    if (bar > 24) {
      ctx.strokeStyle = themeText; ctx.lineWidth = 1; ctx.beginPath();
      const x0 = Math.round(X(0)) + 0.5, y0 = Math.round(Y(ah) + 17) + 0.5;
      ctx.moveTo(x0, y0 - 4); ctx.lineTo(x0, y0); ctx.lineTo(x0 + bar, y0); ctx.lineTo(x0 + bar, y0 - 4); ctx.stroke();
      ctx.fillStyle = themeText; ctx.fillText("1 m", x0 + bar + 6, y0 + 3);
    }

    if (L.view === "screens") {
      const s = lay.screens;
      ctx.fillStyle = themeText;
      for (let i = 0; i < s.count; i++) ctx.fillText("Screen " + (i + 1), X(i * (s.w + s.gap) * L.ppm) + 6, Y(0) + 16 > Y(ah) ? Y(0) - 8 : Y(0) + 16);
      ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 1;
      for (let i = 0; i < s.count; i++) { const x = X(i * (s.w + s.gap) * L.ppm), w = S(s.w * L.ppm); ctx.strokeRect(Math.round(x) + 0.5, Math.round(Y(0)) + 0.5, Math.round(w) - 1, Math.round(S(ah)) - 1); }
      return;
    }

    ctx.save();
    ctx.beginPath(); ctx.rect(X(0), Y(0), S(L.W), S(L.H)); ctx.clip();
    // metre grid
    if (lay.showGrid) {
      ctx.strokeStyle = "rgba(255,255,255,0.07)"; ctx.lineWidth = 1; ctx.beginPath();
      const half = S(L.ppm) > 140;
      for (let m = 0.5; m < lay.width; m += 0.5) { if (!half && m % 1) continue; const x = Math.round(X(L.m(m))) + 0.5; ctx.moveTo(x, Y(0)); ctx.lineTo(x, Y(L.H)); }
      for (let m = 0.5; m < lay.depth; m += 0.5) { if (!half && m % 1) continue; const y = Math.round(Y(L.m(m))) + 0.5; ctx.moveTo(X(0), y); ctx.lineTo(X(L.W), y); }
      ctx.stroke();
    }
    // footprints and visitors
    if (lay.showSteps) {
      for (const f of L.footsteps) {
        const age = L.time - f.t; if (age > 8 || age < 0) continue;
        ctx.save(); ctx.translate(X(f.x), Y(f.y)); ctx.rotate(f.h);
        ctx.fillStyle = "rgba(255,170,70," + (0.55 * (1 - age / 8)) + ")";
        ctx.beginPath(); ctx.ellipse(0, 0, S(L.m(0.13)), S(L.m(0.05)), 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      for (const v of L.visitors) {
        ctx.fillStyle = "rgba(255,176,32,0.25)"; ctx.strokeStyle = "rgba(255,176,32,0.9)"; ctx.lineWidth = 1.2;
        ctx.save(); ctx.translate(X(v.x), Y(v.y)); ctx.rotate(v.h);
        ctx.beginPath(); ctx.ellipse(0, 0, S(L.m(0.13)), S(L.m(0.24)), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();   // shoulders, seen from above
        ctx.beginPath(); ctx.arc(0, 0, S(L.m(0.1)), 0, Math.PI * 2); ctx.stroke();                                         // head
        ctx.restore();
      }
    }
    ctx.restore();

    if (!lay.showLayout && !L.editLayout) return;
    // zones: an outline in their colour, a name tag and (in edit mode) corner handles
    for (const z of lay.zones) {
      const x = X(L.m(z.x)), y = Y(L.m(z.y)), w = S(L.m(z.w)), h = S(L.m(z.h)), sel = L.editLayout && z === selZone;
      if (L.editLayout) { ctx.fillStyle = z.color + (sel ? "22" : "10"); ctx.fillRect(x, y, w, h); }
      ctx.strokeStyle = z.color; ctx.lineWidth = sel ? 2 : 1; ctx.setLineDash(z.kind === "interaction" ? [5, 4] : []);
      ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1);
      ctx.setLineDash([]);
      const label = z.name + "  " + m2(z.w) + " × " + m2(z.h) + " m", lw = ctx.measureText(label).width + 10;
      if (lw < w - 4) { ctx.fillStyle = z.color; roundRect(ctx, x + 4, y + 4, lw, 17, 3); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillText(label, x + 9, y + 16); }
      if (sel) for (const [hx, hy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { ctx.fillStyle = "#fff"; ctx.strokeStyle = z.color; ctx.lineWidth = 1; ctx.fillRect(hx - 3.5, hy - 3.5, 7, 7); ctx.strokeRect(hx - 3.5, hy - 3.5, 7, 7); }
    }
    // keystones: the stone, its dashed ring, a number, and the gap to close neighbours
    const { bad } = stoneIssues(), r = L.m(lay.stoneSize / 2), ring = L.m(lay.stoneSize / 2 + lay.ring);
    if (L.editLayout) {
      ctx.font = "500 10px Inter, system-ui, sans-serif";
      for (let i = 0; i < lay.stones.length; i++) for (let j = i + 1; j < lay.stones.length; j++) {
        const a = lay.stones[i], b = lay.stones[j], gap = Math.hypot(a.x - b.x, a.y - b.y) - lay.stoneSize;
        if (gap > lay.minGap * 1.5) continue;
        const ok = gap >= lay.minGap, col = ok ? "rgba(20,174,92,0.9)" : "#f24822";
        const ang = Math.atan2(b.y - a.y, b.x - a.x), ca = Math.cos(ang), sa = Math.sin(ang);
        const ax = X(L.m(a.x) + ca * r), ay = Y(L.m(a.y) + sa * r), bx2 = X(L.m(b.x) - ca * r), by2 = Y(L.m(b.y) - sa * r);
        ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.stroke(); ctx.setLineDash([]);
        const t = m2(Math.max(0, gap)) + " m", tw2 = ctx.measureText(t).width + 8, mx = (ax + bx2) / 2, my = (ay + by2) / 2;
        ctx.fillStyle = col; roundRect(ctx, mx - tw2 / 2, my - 8, tw2, 16, 3); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillText(t, mx - tw2 / 2 + 4, my + 4);
      }
      ctx.font = "500 11px Inter, system-ui, sans-serif";
    }
    lay.stones.forEach((s, i) => {
      const x = X(L.m(s.x)), y = Y(L.m(s.y)), isBad = bad.has(s), sel = L.editLayout && s === selStone;
      ctx.strokeStyle = isBad ? "rgba(242,72,34,0.8)" : "rgba(255,255,255,0.35)"; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(x, y, S(ring), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "rgba(40,40,40,0.85)"; ctx.strokeStyle = sel ? "#0d99ff" : isBad ? "#f24822" : "rgba(255,255,255,0.8)"; ctx.lineWidth = sel ? 2 : 1.2;
      ctx.beginPath(); ctx.arc(x, y, S(r), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; const n = String(i + 1); ctx.fillText(n, x - ctx.measureText(n).width / 2, y + 4);
    });
  });
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

  // ================= FILTERS TAB =================
  let uid = 1;
  const folded = new Set();
  const newFilter = (type, P, on = true) => {
    const def = L.FILTERS[type], f = { uid: uid++, type, on, P: {} };
    for (const p of def.params) f.P[p.id] = P && p.id in P ? P[p.id] : p.value;
    return f;
  };
  function insertFilter(f, i) { L.filters.splice(i, 0, f); renderFilters(); L.render(); }
  function removeFilter(f) { const i = L.filters.indexOf(f); if (i >= 0) L.filters.splice(i, 1); renderFilters(); L.render(); return i; }
  const CAT_ORDER = ["Pixels", "Print", "Colour", "Film", "Video", "Music", "Science", "Textile", "Stage"];

  function renderFilters() {
    const box = $("#tab-filters"); box.innerHTML = "";
    const on = L.filters.filter(f => f.on).length;
    $("#filterCount").textContent = L.filters.length ? String(on) : "";
    const add = el("div", "add-row");
    const sel = el("select");
    tip(sel, "Pick an effect to put on top of the stack. Filters run top to bottom, like layers.");
    sel.add(new Option("+ Add a filter…", ""));
    const cats = [...new Set(Object.values(L.FILTERS).map(d => d.cat || "Other"))].sort((a, b) => (CAT_ORDER.indexOf(a) + 99) % 99 - (CAT_ORDER.indexOf(b) + 99) % 99);
    for (const c of cats) {
      const g = document.createElement("optgroup"); g.label = c;
      for (const [k, def] of Object.entries(L.FILTERS)) if ((def.cat || "Other") === c) g.append(new Option(def.name, k));
      sel.append(g);
    }
    sel.addEventListener("change", () => {
      if (!sel.value) return;
      const f = newFilter(sel.value), i = L.filters.length;
      insertFilter(f, i);
      record({ text: "Add filter " + L.FILTERS[f.type].name, undo: () => removeFilter(f), redo: () => insertFilter(f, i) });
    });
    add.append(sel); box.append(add);
    if (!L.filters.length) {
      box.append(el("p", "note pad", "No filters yet. Filters work like adjustment layers in Photoshop: they change the finished picture, top to bottom, and you can stack as many as you like. They come from all kinds of media: print (risograph, CMYK), film (halation, light leaks), video (VHS, CRT, slit-scan), science (thermal camera, microscope, edge detection), textiles, music and stage lighting."));
      return;
    }
    L.filters.forEach((f, i) => {
      const def = L.FILTERS[f.type];
      const card = el("div", "fcard" + (f.on ? "" : " off") + (folded.has(f) ? " folded" : ""));
      const h = el("div", "fcard-h");
      const nm = el("span", "name", def.name); tip(nm, def.about + "\nClick to fold or unfold.");
      nm.addEventListener("click", () => { folded.has(f) ? folded.delete(f) : folded.add(f); card.classList.toggle("folded"); });
      h.append(
        mini(f.on ? ICON.eye : ICON.eyeOff, f.on ? "Hide this filter" : "Show this filter", () => {
          const flip = () => { f.on = !f.on; renderFilters(); L.render(); };
          flip(); record({ text: (f.on ? "Show " : "Hide ") + def.name, undo: flip, redo: flip });
        }),
        nm, el("span", "cat", def.cat || ""),
        mini(ICON.up, "Move up (runs earlier)", () => move(f, -1)),
        mini(ICON.down, "Move down (runs later)", () => move(f, 1)),
        mini(ICON.x, "Remove this filter", () => {
          const at = removeFilter(f);
          record({ text: "Remove filter " + def.name, undo: () => insertFilter(f, at), redo: () => removeFilter(f) });
        })
      );
      const body = el("div", "sec-body");
      body.append(el("div", "about", def.about));
      if (def.extra) def.extra(body);
      for (const p of def.params) body.append(makeControl({ store: f.P }, p, def.name));
      card.append(h, body); box.append(card);
    });
  }
  function move(f, dir) {
    const doMove = d => { const i = L.filters.indexOf(f), j = i + d; if (i < 0 || j < 0 || j >= L.filters.length) return false; [L.filters[i], L.filters[j]] = [L.filters[j], L.filters[i]]; renderFilters(); L.render(); return true; };
    if (doMove(dir)) record({ text: "Move " + L.FILTERS[f.type].name + (dir < 0 ? " up" : " down"), undo: () => doMove(-dir), redo: () => doMove(dir) });
  }

  // ================= HISTORY TAB =================
  let showEarlier = 30;
  function renderHistory() {
    const box = $("#tab-history");
    if (!box.classList.contains("on")) return;          // only build it when you look at it
    const scroll = box.parentElement.scrollTop;
    box.innerHTML = "";
    const top = el("div", "add-row");
    const r1 = el("div", "row");
    r1.append(
      button("Undo", "Undo the last change (⌘Z)", undo),
      button("Redo", "Redo (⇧⌘Z)", redo),
      button("Export iterations", "Save one PNG sheet with the starred previews and their captions, to show your design iterations. Nothing starred? Then it uses everything from this session.", exportSheet, "btn primary"));
    top.append(r1, el("div", "note", "Every change saves a preview a moment later. Star the ones you want to show, then export them as one sheet."));
    box.append(top);

    const ol = el("ol", "hist");
    const item = (cls, rec, text, sub, onClick) => {
      const li = el("li", cls), th = el("div", "thumb" + (rec ? "" : " wait"));
      const url = thumbURL(rec); if (url) th.style.backgroundImage = "url(" + url + ")";
      const txt = el("div", "txt"); txt.append(el("div", null, text), el("div", "when", sub));
      const acts = el("div", "acts");
      if (rec) acts.append(
        mini(rec.star ? ICON.starOn : ICON.star, rec.star ? "Unstar" : "Star this iteration, so it goes on the exported sheet", () => toggleStar(rec.id), rec.star),
        mini(ICON.dl, "Save this preview as a PNG", () => downloadIter(rec)));
      li.append(th, txt, acts);
      if (onClick) li.addEventListener("click", onClick);
      ol.append(li); return li;
    };
    tip(item(H.at === 0 ? "now" : "", iters.get(SESSION + "-0"), "Start of session", clock(+parseInt(SESSION, 36)), () => jumpTo(0)), "Click to go back to how things were when you opened the tool");
    H.list.forEach((e, i) => {
      const li = item(i + 1 === H.at ? "now" : i >= H.at ? "undone" : "", iters.get(e.id), e.text, e.exp + " · " + clock(e.t), () => jumpTo(i + 1));
      tip(li, "Click to jump back to this step. Everything after it stays in the list until you change something.");
    });
    box.append(ol);
    const nowLi = ol.querySelector(".now");

    // previews from earlier sessions: you can't undo into them, but you can restore their settings
    const earlier = [...iters.values()].filter(r => r.session !== SESSION).sort((a, b) => b.t - a.t);
    if (earlier.length) {
      box.append(el("div", "hist-group", "Earlier sessions"));
      const ol2 = el("ol", "hist");
      let lastDay = "";
      for (const r of earlier.slice(0, showEarlier)) {
        const d = day(r.t);
        if (d !== lastDay) { ol2.append(el("li", "hist-day note", d)); lastDay = d; }
        const li = el("li"), th = el("div", "thumb"); th.style.backgroundImage = "url(" + thumbURL(r) + ")";
        const txt = el("div", "txt"); txt.append(el("div", null, r.text), el("div", "when", r.exp + " · " + clock(r.t)));
        const acts = el("div", "acts");
        acts.append(
          mini(r.star ? ICON.starOn : ICON.star, r.star ? "Unstar" : "Star this iteration", () => toggleStar(r.id), r.star),
          mini(ICON.dl, "Save this preview as a PNG", () => downloadIter(r)),
          mini(ICON.restore, "Restore these settings (you can undo it)", () => restoreIter(r)));
        li.append(th, txt, acts); ol2.append(li);
      }
      box.append(ol2);
      if (earlier.length > showEarlier) { const more = el("div", "pad"); more.append(button("Show more", "Show older previews", () => { showEarlier += 30; renderHistory(); })); box.append(more); }
      const clr = el("div", "pad"); clr.append(button("Delete unstarred older previews", "Clears the earlier sessions from this browser, but keeps the starred ones.", () => {
        for (const r of earlier) if (!r.star) { iters.delete(r.id); IDB.del(r.id).catch(() => {}); }
        renderHistory();
      }));
      box.append(clr);
    }
    box.parentElement.scrollTop = scroll;
    if (nowLi && renderHistory.follow) { nowLi.scrollIntoView({ block: "nearest" }); renderHistory.follow = false; }
  }
  function restoreIter(r) {
    const before = fullState();
    applyState(r.state);
    record({ text: "Restore iteration from " + day(r.t) + " " + clock(r.t), undo: () => applyState(before), redo: () => applyState(r.state) });
  }
  function updateUndoButtons() { $("#btnUndo").disabled = !H.at; $("#btnRedo").disabled = H.at >= H.list.length; }

  // ================= STATE, PRESETS, EXPORT =================
  const clone = o => JSON.parse(JSON.stringify(o));
  // the full state: every experiment's settings, the look, the filter stack and the layout
  function fullState() {
    const experiments = {};
    for (const e of L.exps) experiments[e.id] = Object.assign({}, e.P);
    return { app: "noc-lab", version: 3, current: L.cur ? L.cur.id : null, experiments, look: Object.assign({}, L.look),
             filters: L.filters.map(f => ({ type: f.type, on: f.on, P: Object.assign({}, f.P) })), layout: clone(L.layout) };
  }
  // copy only settings we know, so an old file with renamed settings can't break anything
  function applyState(st, rebuild = true) {
    for (const e of L.exps) { const src = st.experiments && st.experiments[e.id]; if (src) for (const p of e.params) if (p.id in src) e.P[p.id] = src[p.id]; }
    if (st.look) for (const p of L.LOOK_PARAMS) if (p.id in st.look) L.look[p.id] = st.look[p.id];
    if (Array.isArray(st.filters)) L.filters = st.filters.filter(f => L.FILTERS[f.type]).map(f => newFilter(f.type, f.P, f.on !== false));
    let resized = false;
    if (st.layout && st.layout.zones) {
      const lay = L.layout, s = clone(st.layout);
      resized = s.width !== lay.width || s.depth !== lay.depth;
      for (const k of Object.keys(lay)) if (k in s && k !== "screens") lay[k] = s[k];
      if (s.screens) Object.assign(lay.screens, s.screens);
      selZone = selStone = null;
    }
    if (!rebuild) return;
    if (resized) L.resizeWorld();
    const i = L.exps.findIndex(e => e.id === st.current);
    if (i >= 0 && L.exps[i] !== L.cur) L.choose(i); else L.rebuild(true);
    renderProps(); renderFilters(); renderLayout(); renderPresets();
  }
  function save() { clearTimeout(save.t); save.t = setTimeout(() => localStorage.setItem("noc-lab-state", JSON.stringify(fullState())), 300); }

  const presets = JSON.parse(localStorage.getItem("noc-lab-presets") || "{}");   // { expId: [{ name, P, look }] }
  const savePresets = () => localStorage.setItem("noc-lab-presets", JSON.stringify(presets));
  function loadPreset(e, pr, label) {
    const before = { P: Object.assign({}, e.P), look: Object.assign({}, L.look) };
    const go = s => {
      if (L.cur !== e) L.choose(L.exps.indexOf(e));
      for (const p of e.params) if (p.id in s.P) e.P[p.id] = s.P[p.id];
      if (s.look) Object.assign(L.look, s.look);
      L.rebuild(true); renderProps();
    };
    go(pr);
    record({ text: "Load preset “" + label + "”", undo: () => go(before), redo: () => go(pr) });
  }
  function downloadText(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function renderPresets() {
    const box = $("#tab-presets"); box.innerHTML = "";
    const e = L.cur;
    const [d1, b1] = section("presets-save", "Presets for " + e.name);
    const row = el("div", "row"), name = el("input", "text-in"), sv = button("Save", "Save the current settings of this experiment (and the look) under this name.", () => doSave(), "btn primary");
    name.placeholder = "Name, for example thin cords"; name.setAttribute("aria-label", "Preset name");
    const doSave = () => {
      const n = name.value.trim() || "Preset " + ((presets[e.id] || []).length + 1);
      (presets[e.id] = (presets[e.id] || []).filter(p => p.name !== n)).push({ name: n, P: Object.assign({}, e.P), look: Object.assign({}, L.look) });
      savePresets(); renderPresets(); toast("Saved preset “" + n + "”");
    };
    name.addEventListener("keydown", ev => { if (ev.key === "Enter") doSave(); });
    row.append(name, sv); b1.append(row);
    const ul = el("ul", "plist");
    const defaults = {}; for (const p of e.params) defaults[p.id] = p.value;
    const lookDefaults = {}; for (const p of L.LOOK_PARAMS) lookDefaults[p.id] = p.value;
    const item = (label, pr, del) => {
      const li = el("li"); li.append(el("span", "name", label));
      li.append(button("Load", "Load these settings (you can undo it)", () => loadPreset(e, pr, label)));
      if (del) li.append(mini(ICON.x, "Delete this preset", del));
      ul.append(li);
    };
    item("Defaults", { P: defaults, look: lookDefaults });
    (presets[e.id] || []).forEach((pr, i) => item(pr.name, pr, () => { presets[e.id].splice(i, 1); savePresets(); renderPresets(); }));
    b1.append(ul); box.append(d1);

    const [d2, b2] = section("presets-file", "Export and import");
    b2.append(el("p", "note", "Everything in one JSON file: all five experiments, the look, the filter stack and the layout. Handy for the process blog, and to copy the exact numbers into TouchDesigner later."));
    const r2 = el("div", "row"), file = el("input");
    file.type = "file"; file.accept = "application/json,.json"; file.hidden = true;
    r2.append(
      button("Export JSON", "Download all settings as one file", () => downloadText("noc-lab-settings-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify(fullState(), null, 2))),
      button("Import JSON", "Load a settings file you exported before (you can undo it)", () => file.click()), file);
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      try {
        const st = JSON.parse(await f.text()), before = fullState();
        applyState(st);
        record({ text: "Import " + f.name, undo: () => applyState(before), redo: () => applyState(st) });
      } catch (err) { toast("Couldn't read " + f.name + ": " + err.message); }
      file.value = "";
    };
    b2.append(r2); box.append(d2);
  }

  // ================= LEFT PANEL =================
  function renderLeft() {
    const ol = $("#expList"); ol.innerHTML = "";
    L.exps.forEach((e, i) => {
      const li = el("li", e === L.cur ? "on" : "");
      li.append(el("span", "n", String(i + 1)), el("span", "t", e.name), el("span", "c", e.chapter || ""));
      tip(li, e.about, String(i + 1));
      li.onclick = () => { if (L.cur !== e) L.choose(i); };
      ol.append(li);
    });
    const b = BOOK[L.cur.id], box = $("#book"); box.innerHTML = "";
    box.append(el("p", "chap", L.cur.chapter || ""));
    if (b) {
      box.append(el("p", null, b.text));
      box.append(el("p", "try", "Try this: " + b.try));
      const a = el("a", null, "Read the chapter on natureofcode.com ↗"); a.href = b.url; a.target = "_blank"; a.rel = "noopener";
      const p = el("p"); p.append(a); box.append(p);
    }
  }

  let lastStatus = 0;
  L.on("tick", () => {
    const now = performance.now(); if (now - lastStatus < 250) return; lastStatus = now;
    $("#stFps").textContent = L.paused ? "Paused" : L.fps + " fps";
    $("#stStats").textContent = L.cur.stats ? L.cur.stats() : "";
    $("#stMouse").textContent = L.mouse.inside ? "x " + (L.mouse.x / L.ppm).toFixed(2) + " m   y " + (L.mouse.y / L.ppm).toFixed(2) + " m" : "Floor " + m2(L.layout.width) + " × " + m2(L.layout.depth) + " m" + (L.layout.visitors ? " · " + L.layout.visitors + " visitors" : "");
  });
  L.on("exp", () => { renderLeft(); renderProps(); renderPresets(); toast(CLICK_HINT[L.cur.id] || L.cur.name); save(); });
  L.on("pause", setPlayIcon);
  L.on("camera", updateZoomLabel);
  function setPlayIcon() { const b = $("#btnPlay"); b.innerHTML = L.paused ? ICON.play : ICON.pause; b.classList.toggle("on", L.paused); $("#btnStep").disabled = !L.paused; }
  function updateZoomLabel() { const z = L.cam.zoom; $("#btnZoom").textContent = Math.abs(z - 1) < 0.01 && !L.cam.panX && !L.cam.panY ? "Fit" : Math.round(z * 100) + "%"; }

  // ================= FLOATING PANELS =================
  // Each panel remembers where you put it, measured from the nearest window edge,
  // so a panel docked on the right stays on the right when the window gets wider.
  const PANELS = ["#pLeft", "#pRight", "#toolbar"].map(s => $(s));
  const layoutStore = JSON.parse(localStorage.getItem("noc-lab-panels") || "{}");
  let dragging = false, zTop = 10;
  function defaultPos(p) {
    if (p.id === "pLeft") return { ax: "l", x: 12, ay: "t", y: 12 };
    if (p.id === "pRight") return { ax: "r", x: 12, ay: "t", y: 12 };
    return { ax: "c", x: 0, ay: "b", y: 16 };
  }
  function place(p) {
    const s = layoutStore[p.dataset.name] || defaultPos(p), w = p.offsetWidth;
    let x = s.ax === "l" ? s.x : s.ax === "r" ? innerWidth - w - s.x : innerWidth / 2 - w / 2 + s.x;
    x = Math.max(4 - w + 60, Math.min(innerWidth - 60, x));
    p.style.left = Math.round(x) + "px";
    if (p.id === "toolbar") {
      const h = p.offsetHeight; let y = s.ay === "b" ? innerHeight - h - s.y : s.y;
      p.style.top = Math.round(Math.max(4, Math.min(innerHeight - h - 4, y))) + "px";
    } else {
      const y = Math.max(4, Math.min(innerHeight - 48, s.ay === "b" ? innerHeight - 200 - s.y : s.y));
      p.style.top = Math.round(y) + "px";
      p.style.maxHeight = (innerHeight - y - 12) + "px";
      if (!p.classList.contains("folded")) p.style.height = (innerHeight - y - 12) + "px"; else p.style.height = "";
    }
  }
  function rememberPos(p) {
    const r = p.getBoundingClientRect(), cx = r.left + r.width / 2;
    const s = p.id === "toolbar"
      ? { ax: "c", x: Math.round(cx - innerWidth / 2), ay: r.top + r.height / 2 > innerHeight / 2 ? "b" : "t", y: Math.round(r.top + r.height / 2 > innerHeight / 2 ? innerHeight - r.bottom : r.top) }
      : { ax: cx < innerWidth / 2 ? "l" : "r", x: Math.round(cx < innerWidth / 2 ? r.left : innerWidth - r.right), ay: "t", y: Math.round(r.top) };
    s.folded = p.classList.contains("folded");
    layoutStore[p.dataset.name] = s;
    localStorage.setItem("noc-lab-panels", JSON.stringify(layoutStore));
  }
  function makeDraggable(p, handle) {
    handle.addEventListener("pointerdown", ev => {
      if (ev.button !== 0 || ev.target.closest("button")) return;
      ev.preventDefault(); hideTip();
      p.style.zIndex = ++zTop;                         // the panel you grab comes to the front
      const r = p.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
      handle.setPointerCapture(ev.pointerId); p.classList.add("dragging"); dragging = true; handle.style.cursor = "grabbing";
      const move = e => {
        p.style.left = Math.round(Math.max(-r.width + 60, Math.min(innerWidth - 60, e.clientX - dx))) + "px";
        const top = Math.round(Math.max(4, Math.min(innerHeight - 44, e.clientY - dy)));
        p.style.top = top + "px";
        if (p.id !== "toolbar") { p.style.maxHeight = (innerHeight - top - 12) + "px"; if (!p.classList.contains("folded")) p.style.height = (innerHeight - top - 12) + "px"; }
        updateFree();
      };
      const up = () => {
        handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up);
        p.classList.remove("dragging"); dragging = false; handle.style.cursor = "";
        rememberPos(p); updateFree();
      };
      handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", up);
    });
    handle.addEventListener("dblclick", ev => {     // double-click: back to the default spot
      if (ev.target.closest("button")) return;
      delete layoutStore[p.dataset.name]; localStorage.setItem("noc-lab-panels", JSON.stringify(layoutStore));
      p.classList.remove("folded"); setFoldIcon(p); place(p); updateFree();
    });
  }
  function setFoldIcon(p) { const b = p.querySelector(".panel-h > .ico:last-child"); if (b) { b.innerHTML = p.classList.contains("folded") ? ICON.unfold : ICON.fold; b.dataset.tip = p.classList.contains("folded") ? "Unfold this panel" : "Fold this panel away"; } }
  function fold(p) { p.classList.toggle("folded"); setFoldIcon(p); place(p); rememberPos(p); updateFree(); }

  // The free area: start with the whole window and cut away every panel, from the side
  // that leaves the biggest artboard. That's the area the floor gets fitted in.
  function updateFree() {
    let f = { x: 0, y: 0, w: innerWidth, h: innerHeight };
    if (!document.body.classList.contains("present")) {
      const [aw, ah] = L.artSize();
      const fit = r => Math.min((r.w - 64) / aw, (r.h - 80) / ah) + (r.w * r.h) * 1e-9;
      const rects = PANELS.map(p => p.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height);
      for (const r of rects) {
        const gap = 8, l = r.left - gap, t = r.top - gap, rr = r.right + gap, b = r.bottom + gap;
        if (rr <= f.x || l >= f.x + f.w || b <= f.y || t >= f.y + f.h) continue;    // doesn't overlap the free area
        const opts = [
          { x: rr, y: f.y, w: f.x + f.w - rr, h: f.h },          // keep what's right of the panel
          { x: f.x, y: f.y, w: l - f.x, h: f.h },                // keep what's left of it
          { x: f.x, y: b, w: f.w, h: f.y + f.h - b },            // keep what's below it
          { x: f.x, y: f.y, w: f.w, h: t - f.y }                 // keep what's above it
        ].filter(o => o.w > 80 && o.h > 80);
        if (opts.length) f = opts.sort((a, b) => fit(b) - fit(a))[0];
      }
    }
    L.setFree(f);
    if (L.cur && L.paused) L.render();
  }

  // ================= VIEW, ZOOM AND PAN =================
  function setView(v) {
    L.setView(v);
    document.querySelectorAll("#viewSeg button").forEach(b => b.classList.toggle("on", b.dataset.view === v));
    updateFree(); L.fit();
    if ($("#tab-layout").classList.contains("on")) renderLayout();
    updateEditMode();
  }
  function zoomBy(f) { L.zoomAt(f, L.free.x + L.free.w / 2, L.free.y + L.free.h / 2); if (L.paused) L.render(); }
  const view = $("#view");
  view.addEventListener("wheel", ev => {
    ev.preventDefault();
    if (ev.ctrlKey || ev.metaKey) L.zoomAt(Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.01)), ev.clientX, ev.clientY);   // pinch arrives as ctrl + wheel
    else L.pan(-ev.deltaX, -ev.deltaY);
    if (L.paused) L.render();
  }, { passive: false });
  let pan = null;
  view.addEventListener("pointerdown", ev => {
    if (ev.button === 1 || (ev.button === 0 && (L.spaceDown || L.view === "screens"))) {
      ev.preventDefault(); pan = { x: ev.clientX, y: ev.clientY }; view.setPointerCapture(ev.pointerId);
      document.body.classList.add("panning", "grabbing"); if (L.spaceDown) spacePanned = true;
      return;
    }
    if (ev.button === 0 && L.editLayout) editDown(ev);
  });
  view.addEventListener("pointermove", ev => {
    if (pan) { L.pan(ev.clientX - pan.x, ev.clientY - pan.y); pan.x = ev.clientX; pan.y = ev.clientY; if (L.paused) L.render(); return; }
    if (L.editLayout) editMove(ev); else view.style.cursor = "";
  });
  view.addEventListener("pointerup", () => {
    if (pan) { pan = null; document.body.classList.remove("grabbing"); if (!L.spaceDown && L.view !== "screens") document.body.classList.remove("panning"); return; }
    editUp();
  });
  // edit mode is on while the Layout tab is visible and we look at the floor
  function updateEditMode() {
    L.editLayout = $("#tab-layout").classList.contains("on") && L.view === "floor" && !$("#pRight").classList.contains("folded") && !document.body.classList.contains("present");
    document.body.classList.toggle("panning", L.view === "screens");
    if (!L.editLayout) view.style.cursor = "";
    if (L.paused) L.render();
  }

  // ================= BUTTONS =================
  const btn = (id, icon, fn) => { const b = $(id); if (icon) b.innerHTML = ICON[icon]; b.addEventListener("click", fn); };
  btn("#btnPlay", "pause", () => L.togglePause());
  btn("#btnStep", "step", () => L.skip(1));
  btn("#btnRestart", "restart", () => L.rebuild(true));
  btn("#btnSkip", "skip", () => L.skip(300));
  btn("#btnUndo", "undo", undo);
  btn("#btnRedo", "redo", redo);
  btn("#btnZoomIn", "plus", () => zoomBy(1.25));
  btn("#btnZoomOut", "minus", () => zoomBy(0.8));
  btn("#btnZoom", null, () => { L.fit(); if (L.paused) L.render(); });
  btn("#btnShot", "shot", () => { L.snapshot(); toast("Saved a PNG snapshot"); });
  btn("#btnPresent", "present", () => togglePresent());
  btn("#btnFull", "full", () => toggleFull());
  btn("#btnTheme", null, () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
  $("#btnCollapseL").addEventListener("click", () => fold($("#pLeft")));
  $("#btnCollapseR").addEventListener("click", () => { fold($("#pRight")); updateEditMode(); });
  document.querySelectorAll("#viewSeg button").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));
  function togglePresent() { document.body.classList.toggle("present"); updateFree(); updateEditMode(); if (document.body.classList.contains("present")) setTimeout(() => toast("Presentation mode: press Tab to bring the panels back"), 50); }
  function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else { document.documentElement.requestFullscreen(); document.body.classList.add("present"); updateFree(); } }
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) { document.body.classList.remove("present"); updateFree(); } });
  function setTheme(t) {
    document.documentElement.dataset.theme = t; localStorage.setItem("noc-lab-theme", t);
    $("#btnTheme").innerHTML = t === "dark" ? ICON.sun : ICON.moon;
    themeText = t === "dark" ? "#b3b3b3" : "#757575";
    if (L.paused) L.render();
  }

  function openTab(name) {
    document.querySelectorAll(".tabs button[data-tab]").forEach(x => x.classList.toggle("on", x.dataset.tab === name));
    document.querySelectorAll(".tabpane").forEach(x => x.classList.toggle("on", x.id === "tab-" + name));
    if (name === "history") { renderHistory.follow = true; renderHistory(); }
    if (name === "layout") renderLayout();
    if ($("#pRight").classList.contains("folded")) fold($("#pRight"));
    updateEditMode();
  }
  document.querySelectorAll(".tabs button[data-tab]").forEach(b => b.addEventListener("click", () => openTab(b.dataset.tab)));

  // ================= KEYS =================
  let spacePanned = false;
  window.addEventListener("keydown", ev => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName) && ev.target.type !== "range" && ev.target.type !== "color";
    const mod = ev.metaKey || ev.ctrlKey;
    if (mod && ev.key.toLowerCase() === "z") { if (typing) return; ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
    if (mod && ev.key.toLowerCase() === "y") { if (typing) return; ev.preventDefault(); redo(); return; }
    if (typing || mod) return;
    if (ev.key === " ") {      // Space: tap to pause, hold and drag to pan (like Figma)
      ev.preventDefault();
      if (!ev.repeat) { L.spaceDown = true; spacePanned = false; document.body.classList.add("panning"); }
      return;
    }
    if (ev.shiftKey && (ev.code === "Digit1" || ev.key === "!")) { L.fit(); if (L.paused) L.render(); return; }
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= L.exps.length) { if (L.exps[n - 1] !== L.cur) L.choose(n - 1); }
    else if (ev.key === "ArrowRight" && L.paused) L.skip(1);
    else if (ev.key === "r" || ev.key === "R") L.rebuild(true);
    else if (ev.key === "j" || ev.key === "J") L.skip(300);
    else if (ev.key === "p" || ev.key === "P") { L.snapshot(); toast("Saved a PNG snapshot"); }
    else if (ev.key === "s" || ev.key === "S") setView(L.view === "floor" ? "screens" : "floor");
    else if (ev.key === "l" || ev.key === "L") openTab("layout");
    else if (ev.key === "+" || ev.key === "=") zoomBy(1.25);
    else if (ev.key === "-" || ev.key === "_") zoomBy(0.8);
    else if (ev.key === "Tab") { ev.preventDefault(); togglePresent(); }
    else if (ev.key === "f" || ev.key === "F") toggleFull();
    else if (ev.key === "Escape") { selZone = selStone = null; if ($("#tab-layout").classList.contains("on")) renderLayout(); }
  });
  window.addEventListener("keyup", ev => {
    if (ev.key !== " ") return;
    if (L.spaceDown && !spacePanned && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(ev.target.tagName)) L.togglePause();
    L.spaceDown = false;
    if (L.view !== "screens" && !pan) document.body.classList.remove("panning");
  });
  window.addEventListener("resize", () => { PANELS.forEach(place); updateFree(); });

  // ================= START =================
  setTheme(localStorage.getItem("noc-lab-theme") || "light");
  try { const st = JSON.parse(localStorage.getItem("noc-lab-state") || "null"); if (st) applyState(st, false); } catch (e) { /* a broken save just means defaults */ }
  for (const p of PANELS) {
    const s = layoutStore[p.dataset.name];
    if (s && s.folded) p.classList.add("folded");
    setFoldIcon(p);
    makeDraggable(p, p.id === "toolbar" ? p.querySelector(".grip") : p.querySelector(".panel-h"));
    place(p);
  }
  L.start(view);
  updateFree(); L.fit();
  renderFilters(); updateUndoButtons(); setPlayIcon(); updateZoomLabel();
  // the starting point gets a preview too, so the iteration sheet can show where you began
  capture({ id: SESSION + "-0", t: +parseInt(SESSION, 36), text: "Start of session", get exp() { return L.cur.name; } }, 2500);
  IDB.all().then(list => { for (const r of list) if (!iters.has(r.id)) iters.set(r.id, r); renderHistory(); }).catch(() => {});
  // optional link settings, e.g. index.html?exp=3&skip=600&tab=layout&view=screens
  const q = new URLSearchParams(location.search);
  if (q.has("exp")) { const i = +q.get("exp") - 1; if (L.exps[i]) L.choose(i); }
  if (q.has("tab")) openTab(q.get("tab"));
  if (q.has("view")) setView(q.get("view"));
  if (q.has("visitors")) { L.layout.visitors = +q.get("visitors"); }
  if (q.has("skip")) setTimeout(() => L.skip(+q.get("skip")), 400);   // after the first layout has settled
  window.NOC_UI = { record, H, iters, fullState, applyState, renderLayout, setView, openTab, exportSheet, toggleStar };   // handy in the console
})();
