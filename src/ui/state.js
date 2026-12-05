// state.js: the reactive state of the interface, as Solid signals.
//
// The engine (core.js) keeps its data in plain objects: L.cur.P, L.look, L.layout, L.filters.
// Solid can't see changes inside those objects, so every kind of change gets a small "tick"
// signal. A component that reads a tick re-runs that bit of the page when the tick fires.
// So the rule is: change the plain object, then fire its tick.
import { createSignal } from "solid-js";

const tick = () => {
  const [read, write] = createSignal(0, { equals: false });   // equals: false = always notify
  return [() => read(), () => write(0)];
};

export const [valuesTick, touchValues] = tick();     // any setting changed (experiment, look, layout, filter)
export const [layoutTick, touchLayout] = tick();     // zones or keystones were added, removed or moved
export const [filtersTick, touchFilters] = tick();   // the filter stack changed
export const [historyTick, touchHistory] = tick();   // a history entry or a preview picture
export const [presetsTick, touchPresets] = tick();   // saved presets changed

export const [cur, setCur] = createSignal(null);                 // the experiment on screen
export const [tab, setTab] = createSignal("props");              // the open tab in the right panel
export const [view, setView] = createSignal("floor");            // "floor" or "screens"
export const [paused, setPaused] = createSignal(false);
export const [zoomLabel, setZoomLabel] = createSignal("Fit");
export const [theme, setTheme] = createSignal(localStorage.getItem("noc-lab-theme") || "light");
export const [present, setPresent] = createSignal(false);       // presentation mode: panels hidden
export const [selZone, setSelZone] = createSignal(null);         // the zone being edited
export const [selStone, setSelStone] = createSignal(null);       // the keystone being edited
export const [status, setStatus] = createSignal({ fps: "", stats: "", mouse: "" });

// which panels are folded away (remembered between visits)
const savedPanels = JSON.parse(localStorage.getItem("noc-lab-panels") || "{}");
const foldSignal = name => createSignal(!!(savedPanels[name] && savedPanels[name].folded));
export const folds = { left: foldSignal("left"), right: foldSignal("right"), toolbar: foldSignal("toolbar") };
export { savedPanels };
