// panels.js: floating panels you can drag anywhere, like in Figma.
//
// Each panel remembers where you put it, measured from the nearest window edge,
// so a panel docked on the right stays on the right when the window gets wider.
// The floor is always fitted in the space the panels leave free (updateFree).
import { LAB as L } from "../core.js";
import { present, savedPanels } from "./state.js";
import { hideTip, setDragging } from "./tooltip.jsx";

const PANELS = [];                 // the panel elements, filled by floating()
let zTop = 10;
const store = savedPanels;
const persist = () => localStorage.setItem("noc-lab-panels", JSON.stringify(store));

function defaultPos(p) {
  if (p.id === "pLeft") return { ax: "l", x: 12, ay: "t", y: 12 };
  if (p.id === "pRight") return { ax: "r", x: 12, ay: "t", y: 12 };
  return { ax: "c", x: 0, ay: "b", y: 16 };
}
export function place(p) {
  const s = store[p.dataset.name] || defaultPos(p), w = p.offsetWidth;
  let x = s.ax === "l" ? s.x : s.ax === "r" ? innerWidth - w - s.x : innerWidth / 2 - w / 2 + s.x;
  x = Math.max(4 - w + 60, Math.min(innerWidth - 60, x));
  p.style.left = Math.round(x) + "px";
  if (p.id === "toolbar") {
    const h = p.offsetHeight, y = s.ay === "b" ? innerHeight - h - s.y : s.y;
    p.style.top = Math.round(Math.max(4, Math.min(innerHeight - h - 4, y))) + "px";
  } else {
    const y = Math.max(4, Math.min(innerHeight - 48, s.ay === "b" ? innerHeight - 200 - s.y : s.y));
    p.style.top = Math.round(y) + "px";
    p.style.maxHeight = (innerHeight - y - 12) + "px";
    p.style.height = p.classList.contains("folded") ? "" : (innerHeight - y - 12) + "px";
  }
}
function rememberPos(p) {
  const r = p.getBoundingClientRect(), cx = r.left + r.width / 2;
  const s = p.id === "toolbar"
    ? { ax: "c", x: Math.round(cx - innerWidth / 2), ay: r.top + r.height / 2 > innerHeight / 2 ? "b" : "t", y: Math.round(r.top + r.height / 2 > innerHeight / 2 ? innerHeight - r.bottom : r.top) }
    : { ax: cx < innerWidth / 2 ? "l" : "r", x: Math.round(cx < innerWidth / 2 ? r.left : innerWidth - r.right), ay: "t", y: Math.round(r.top) };
  s.folded = p.classList.contains("folded");
  store[p.dataset.name] = s; persist();
}

// make a panel float: drag it by its handle, double-click the handle to put it back.
// fold is the panel's [folded, setFolded] signal.
export function floating(p, handle, [folded, setFolded]) {
  PANELS.push(p);
  handle.addEventListener("pointerdown", ev => {
    if (ev.button !== 0 || ev.target.closest("button")) return;
    ev.preventDefault(); hideTip();
    p.style.zIndex = ++zTop;                         // the panel you grab comes to the front
    const r = p.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
    handle.setPointerCapture(ev.pointerId); p.classList.add("dragging"); setDragging(true); handle.style.cursor = "grabbing";
    const move = e => {
      p.style.left = Math.round(Math.max(-r.width + 60, Math.min(innerWidth - 60, e.clientX - dx))) + "px";
      const top = Math.round(Math.max(4, Math.min(innerHeight - 44, e.clientY - dy)));
      p.style.top = top + "px";
      if (p.id !== "toolbar") { p.style.maxHeight = (innerHeight - top - 12) + "px"; if (!folded()) p.style.height = (innerHeight - top - 12) + "px"; }
      updateFree();
    };
    const up = () => {
      handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up);
      p.classList.remove("dragging"); setDragging(false); handle.style.cursor = "";
      rememberPos(p); updateFree();
    };
    handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", up);
  });
  handle.addEventListener("dblclick", ev => {       // double-click: back to the default spot
    if (ev.target.closest("button")) return;
    delete store[p.dataset.name]; persist();
    setFolded(false); place(p); updateFree();
  });
  place(p);
}
export function fold(p, [folded, setFolded]) { setFolded(!folded()); place(p); rememberPos(p); updateFree(); }

// The free area: start with the whole window and cut away every panel, from the side
// that leaves the biggest artboard. That's the area the floor gets fitted in.
export function updateFree() {
  let f = { x: 0, y: 0, w: innerWidth, h: innerHeight };
  if (!present()) {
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
window.addEventListener("resize", () => { PANELS.forEach(place); updateFree(); });
