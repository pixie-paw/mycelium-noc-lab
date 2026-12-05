// FiltersTab.jsx: a stack of effects you can add, hide, reorder and remove.
// Filters run top to bottom, like adjustment layers in Photoshop.
import { For, Show, createSignal } from "solid-js";
import { LAB as L } from "../../core.js";
import { filtersTick, touchFilters } from "../state.js";
import { Control, Mini } from "../controls.jsx";
import { ICON } from "../helpers.js";
import { record } from "../history.js";
import { newFilter, save } from "../persist.js";

const CAT_ORDER = ["Pixels", "Print", "Colour", "Film", "Video", "Music", "Science", "Textile", "Stage"];
const changed = () => { touchFilters(); L.render(); save(); };
function insertFilter(f, i) { L.filters.splice(i, 0, f); changed(); }
function removeFilter(f) { const i = L.filters.indexOf(f); if (i >= 0) L.filters.splice(i, 1); changed(); return i; }
function move(f, dir) {
  const doMove = d => { const i = L.filters.indexOf(f), j = i + d; if (i < 0 || j < 0 || j >= L.filters.length) return false; [L.filters[i], L.filters[j]] = [L.filters[j], L.filters[i]]; changed(); return true; };
  if (doMove(dir)) record({ text: "Move " + L.FILTERS[f.type].name + (dir < 0 ? " up" : " down"), undo: () => doMove(-dir), redo: () => doMove(dir) });
}
const folded = new Set();      // cards you folded stay folded while you switch tabs

export function FiltersTab() {
  const cats = [...new Set(Object.values(L.FILTERS).map(d => d.cat || "Other"))].sort((a, b) => (CAT_ORDER.indexOf(a) + 99) % 99 - (CAT_ORDER.indexOf(b) + 99) % 99);
  const filters = () => { filtersTick(); return [...L.filters]; };
  let sel;
  const add = () => {
    if (!sel.value) return;
    const f = newFilter(sel.value), i = L.filters.length;
    sel.value = "";
    insertFilter(f, i);
    record({ text: "Add filter " + L.FILTERS[f.type].name, undo: () => removeFilter(f), redo: () => insertFilter(f, i) });
  };
  return (
    <div class="tabpane on" id="tab-filters">
      <div class="add-row">
        <select ref={sel} data-tip="Pick an effect to put on top of the stack. Filters run top to bottom, like layers." onChange={add}>
          <option value="">+ Add a filter…</option>
          <For each={cats}>{c => (
            <optgroup label={c}>
              <For each={Object.entries(L.FILTERS).filter(([, d]) => (d.cat || "Other") === c)}>{([k, d]) => <option value={k}>{d.name}</option>}</For>
            </optgroup>
          )}</For>
        </select>
      </div>
      <Show when={filters().length} fallback={
        <p class="note pad">No filters yet. Filters work like adjustment layers in Photoshop: they change the finished picture, top to bottom, and you can stack as many as you like. They come from all kinds of media: print (risograph, CMYK), film (halation, light leaks), video (VHS, CRT, slit-scan), science (thermal camera, microscope, edge detection), textiles, music and stage lighting.</p>
      }>
        <For each={filters()}>{f => <FilterCard f={f} />}</For>
      </Show>
    </div>
  );
}

function FilterCard(props) {
  const f = props.f, def = L.FILTERS[f.type];
  const [isFolded, setFolded] = createSignal(folded.has(f));
  const on = () => { filtersTick(); return f.on; };
  const flip = () => { f.on = !f.on; changed(); };
  const toggleFold = () => { const v = !isFolded(); setFolded(v); v ? folded.add(f) : folded.delete(f); };
  return (
    <div class="fcard" classList={{ off: !on(), folded: isFolded() }}>
      <div class="fcard-h">
        <Mini icon={on() ? ICON.eye : ICON.eyeOff} tip={on() ? "Hide this filter" : "Show this filter"}
          onClick={() => { flip(); record({ text: (f.on ? "Show " : "Hide ") + def.name, undo: flip, redo: flip }); }} />
        <span class="name" data-tip={def.about + "\nClick to fold or unfold."} onClick={toggleFold}>{def.name}</span>
        <span class="cat">{def.cat || ""}</span>
        <Mini icon={ICON.up} tip="Move up (runs earlier)" onClick={() => move(f, -1)} />
        <Mini icon={ICON.down} tip="Move down (runs later)" onClick={() => move(f, 1)} />
        <Mini icon={ICON.x} tip="Remove this filter" onClick={() => {
          const at = removeFilter(f);
          record({ text: "Remove filter " + def.name, undo: () => insertFilter(f, at), redo: () => removeFilter(f) });
        }} />
      </div>
      <div class="sec-body">
        <div class="about">{def.about}</div>
        {/* some filters add their own buttons (the music filter has a song picker) */}
        <Show when={def.extra}><div style={{ display: "contents" }} ref={box => def.extra(box)} /></Show>
        <For each={def.params}>{p => <Control scope={{ store: f.P }} p={p} label={def.name} />}</For>
      </div>
    </div>
  );
}
