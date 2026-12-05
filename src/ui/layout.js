// layout.js: changes to the installation layout (zones and keystones), all with undo.
// Used by the Layout tab and by editing directly on the floor (canvas.js).
import { LAB as L } from "../core.js";
import { touchLayout, touchValues, selZone, setSelZone, selStone, setSelStone } from "./state.js";
import { record } from "./history.js";
import { save } from "./persist.js";
import { m2 } from "./helpers.js";

export const liveLayout = () => !!L.cur.liveLayout;            // experiments that read the layout every frame

// after a layout change: experiments that place things at the start need a fresh start
export function layoutChanged(rebuild) {
  touchLayout(); touchValues();
  if (rebuild && !liveLayout()) L.rebuild(true);
  else if (L.paused) L.render();
  save();
}

// the rules for keystones: fully inside the main canvas, and far enough apart
export function stoneIssues() {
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

export function sizeTo(w, d) {
  const lay = L.layout, before = { width: lay.width, depth: lay.depth };
  const go = s => { Object.assign(lay, s); L.resizeWorld(); touchLayout(); touchValues(); save(); };
  go({ width: w, depth: d });
  record({ text: "Floor size: " + m2(before.width) + " × " + m2(before.depth) + " → " + m2(w) + " × " + m2(d) + " m", undo: () => go(before), redo: () => go({ width: w, depth: d }) });
}

// add / delete with undo: the same object goes back in, so its controls keep working
const ZONE_COLORS = { interaction: "#0d99ff", canvas: "#14ae5c", other: "#9747ff" };
export function addZone(kind) {
  const lay = L.layout, z = { id: "z" + Date.now().toString(36), name: kind === "canvas" ? "Main canvas " + (L.zonesOf("canvas").length + 1) : "Interaction zone " + (L.zonesOf("interaction").length + 1), kind, x: 0.5, y: 0.5, w: Math.min(2, lay.width - 0.5), h: Math.min(1.5, lay.depth - 0.5), color: ZONE_COLORS[kind] };
  const put = () => { lay.zones.push(z); setSelZone(z); layoutChanged(true); };
  const take = () => { lay.zones.splice(lay.zones.indexOf(z), 1); if (selZone() === z) setSelZone(null); layoutChanged(true); };
  put(); record({ text: "Add zone " + z.name, undo: take, redo: put });
}
export function deleteZone(z) {
  const lay = L.layout, i = lay.zones.indexOf(z);
  const take = () => { lay.zones.splice(lay.zones.indexOf(z), 1); if (selZone() === z) setSelZone(null); layoutChanged(true); };
  const put = () => { lay.zones.splice(i, 0, z); layoutChanged(true); };
  take(); record({ text: "Delete zone " + z.name, undo: put, redo: take });
}
export function renameZone(z, to) {
  const lay = L.layout, from = z.name;
  if (!to || to === from) return;
  const go = v => { const s = lay.screens; if (s.source === z.name) s.source = v; z.name = v; touchLayout(); touchValues(); save(); };
  go(to); record({ text: "Rename zone " + from + " → " + to, undo: () => go(from), redo: () => go(to) });
}
export function addStone() {
  const lay = L.layout, c = L.zonesOf("canvas")[0] || { x: 0, y: 0, w: lay.width, h: lay.depth };
  const s = { id: "k" + Date.now().toString(36), x: +(c.x + c.w / 2).toFixed(2), y: +(c.y + c.h / 2).toFixed(2) };
  const put = () => { lay.stones.push(s); setSelStone(s); layoutChanged(true); };
  const take = () => { lay.stones.splice(lay.stones.indexOf(s), 1); if (selStone() === s) setSelStone(null); layoutChanged(true); };
  put(); record({ text: "Add keystone " + lay.stones.length, undo: take, redo: put });
}
export function removeStone(s) {
  const lay = L.layout, i = lay.stones.indexOf(s);
  const take = () => { lay.stones.splice(lay.stones.indexOf(s), 1); if (selStone() === s) setSelStone(null); layoutChanged(true); };
  const put = () => { lay.stones.splice(i, 0, s); layoutChanged(true); };
  take(); record({ text: "Remove keystone " + (i + 1), undo: put, redo: take });
}
// scale every zone and stone so the layout fills the current floor size again
export function fitZones() {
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
  const go = json => { const v = JSON.parse(json); v.zones.forEach((z, i) => Object.assign(zs[i], z)); v.stones.forEach((s, i) => Object.assign(lay.stones[i], s)); layoutChanged(true); };
  go(after); record({ text: "Fit zones to the " + m2(lay.width) + " × " + m2(lay.depth) + " m floor", undo: () => go(before), redo: () => go(after) });
}
