// LayoutTab.jsx: everything about the real installation, in metres.
// Zones and keystones can also be dragged on the floor while this tab is open (see canvas.js).
import { For, Show, createMemo } from "solid-js";
import { LAB as L } from "../../core.js";
import { valuesTick, layoutTick, selZone, setSelZone, selStone, setSelStone, view } from "../state.js";
import { Control, Section, Btn, Mini } from "../controls.jsx";
import { ICON, m2 } from "../helpers.js";
import { switchView } from "../actions.js";
import { layoutChanged, stoneIssues, sizeTo, addZone, deleteZone, renameZone, addStone, removeStone, fitZones } from "../layout.js";

const KINDS = [["interaction", "Interaction zone"], ["canvas", "Main canvas"], ["other", "Other"]];
const KIND_TIP = "Interaction: footsteps register here. Main canvas: where the keystones lie. Other: shows branches, nothing else.";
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
const screenParams = zoneNames => [
  { id: "count", label: "Screens", min: 1, max: 8, step: 1, value: 4, hint: "How many screens stand next to each other." },
  { id: "w", label: "Screen width", min: 0.3, max: 4, step: 0.05, value: 1.5, unit: " m", hint: "Width of one screen (the visible part)." },
  { id: "h", label: "Screen height", min: 0.3, max: 4, step: 0.05, value: 2, unit: " m", hint: "Height of one screen. Portrait screens are taller than wide." },
  { id: "gap", label: "Gap between screens", min: 0, max: 1, step: 0.01, value: 0.1, unit: " m", hint: "Space between two screens, bezels included." },
  { id: "source", label: "Shows", type: "select", options: zoneNames.map(n => [n, n]).concat([["Whole floor", "Whole floor"]]), value: "Main canvas", hint: "Which part of the floor the screen wall shows. It's cropped to fit the shape of the wall, centred." },
  { id: "gaps", label: "Gaps", type: "select", options: [["Hide content", "Hide what's behind"], ["Squeeze", "Skip the gaps"]], value: "Hide content", hint: "Hide what's behind: the gaps cover part of the picture, like looking through a window frame. Skip the gaps: the picture is cut into equal parts, so nothing goes missing but lines jump at the bezels." }
];

export function LayoutTab() {
  const lay = L.layout;
  const lscope = { store: lay, after: p => {
    if (p.id === "width" || p.id === "depth") L.resizeWorld();
    else layoutChanged(p.id === "stoneSize");
  } };
  const sscope = { store: lay.screens, after: () => { if (L.view === "screens") L.fit(); if (L.paused) L.render(); layoutChanged(false); } };
  const zones = () => { layoutTick(); return [...lay.zones]; };
  const stones = () => { layoutTick(); return [...lay.stones]; };
  const issues = () => { layoutTick(); valuesTick(); return stoneIssues(); };
  // the screen wall's "Shows" list only changes when a zone is added, removed or renamed
  const zoneNames = createMemo(() => { layoutTick(); valuesTick(); return lay.zones.map(z => z.name).join("\n"); });
  const sParams = createMemo(() => screenParams(zoneNames().split("\n").filter(Boolean)));
  const v = fn => () => { valuesTick(); return fn(); };      // a bit of text that follows the values

  return (
    <div class="tabpane on" id="tab-layout">
      <p class="note pad">While this tab is open, drag zones and keystones on the floor to move them. Drag a zone's corner to resize it. Everything snaps to 5 cm.</p>

      <Section name="lay-floor" title="Floor" count={v(() => m2(lay.width) + " × " + m2(lay.depth) + " m")()}>
        <Control scope={lscope} p={LAYOUT_PARAMS.width} label="Floor" />
        <Control scope={lscope} p={LAYOUT_PARAMS.depth} label="Floor" />
        <div class="chips">
          <Btn tip="The size we agreed on first. Everything is designed for this size." onClick={() => sizeTo(7, 3)}>7 × 3 m</Btn>
          <Btn tip="Scaled up: the same width, a much longer floor." onClick={() => sizeTo(7, 23)}>7 × 23 m</Btn>
          <Btn tip="Stretch the zones to fill the whole floor again, keeping their split." onClick={fitZones}>Fit zones</Btn>
        </div>
      </Section>

      <Section name="lay-zones" title="Zones" count={String(zones().length)}>
        <For each={zones()}>{z => (<>
          <div class="zone-row" classList={{ sel: selZone() === z }} data-tip={(KINDS.find(k => k[0] === z.kind) || [, ""])[1] + ". Click to edit."}
            onClick={() => { setSelZone(selZone() === z ? null : z); setSelStone(null); }}>
            <span class="dot" style={{ background: v(() => z.color)() }} />
            <span class="nm">{v(() => z.name)()}</span>
            <span class="meta">{v(() => m2(z.w) + " × " + m2(z.h) + " m")()}</span>
            <Mini icon={ICON.x} tip="Delete this zone" onClick={() => deleteZone(z)} />
          </div>
          <Show when={selZone() === z}>
            <ZoneEditor z={z} />
          </Show>
        </>)}</For>
        <div class="row">
          <Btn tip="Add an interaction zone (blue): footsteps here make the branches react." onClick={() => addZone("interaction")}>+ Interaction zone</Btn>
          <Btn tip="Add a main canvas zone (green): the keystones belong in here." onClick={() => addZone("canvas")}>+ Main canvas</Btn>
        </div>
      </Section>

      <Section name="lay-stones" title="Keystones" count={String(stones().length)}>
        <For each={stones()}>{(s, i) => (<>
          <div class="stone-row" classList={{ sel: selStone() === s, bad: issues().bad.has(s) }} data-tip="Click to type an exact position, or drag the stone on the floor."
            onClick={() => { setSelStone(selStone() === s ? null : s); setSelZone(null); }}>
            <span class="dot" /><span class="nm">Keystone {i() + 1}</span>
            <span class="meta">{v(() => m2(s.x) + ", " + m2(s.y) + " m")()}</span>
            <Mini icon={ICON.x} tip="Remove this keystone" onClick={() => removeStone(s)} />
          </div>
          <Show when={selStone() === s}>
            <div class="sub">
              <For each={["x", "y"]}>{id => <Control scope={{ store: s, after: () => layoutChanged(true) }} p={stoneP(id)} label={"Keystone " + (i() + 1)} />}</For>
            </div>
          </Show>
        </>)}</For>
        <div class="row"><Btn tip="Add a keystone in the middle of the main canvas." onClick={addStone}>+ Keystone</Btn></div>
        <For each={["stoneSize", "ring", "minGap"]}>{id => <Control scope={lscope} p={LAYOUT_PARAMS[id]} label="Keystones" />}</For>
        <div class="warns">
          <Show when={issues().issues.length} fallback={<div class="ok">All keystones follow the rules: inside the main canvas and at least {v(() => m2(lay.minGap))()} m apart.</div>}>
            <For each={issues().issues}>{t => <div class="warn">{t}</div>}</For>
          </Show>
        </div>
      </Section>

      <Section name="lay-visitors" title="Visitors and footsteps">
        <p class="note">Move your mouse through an interaction zone to walk. Every step you take there counts as a footstep.</p>
        <For each={["stride", "visitors", "walkSpeed", "showSteps"]}>{id => <Control scope={lscope} p={LAYOUT_PARAMS[id]} label="Visitors" />}</For>
      </Section>

      <Section name="lay-screens" title="Screen wall" count={v(() => lay.screens.count + " screens")()}>
        <p class="note">A row of screens in the second space shows part of the floor. Switch to Screens in the toolbar to see how the picture is split.</p>
        <Show when={sParams()} keyed>{ps => <For each={ps}>{p => <Control scope={sscope} p={p} label="Screen wall" />}</For>}</Show>
        <div class="row">
          <Btn tip="Switch the canvas between the floor and the screen wall." onClick={() => switchView(view() === "screens" ? "floor" : "screens")}>
            {view() === "screens" ? "Back to the floor" : "Show the screen wall"}
          </Btn>
        </div>
      </Section>

      <Section name="lay-display" title="Display">
        <For each={["clip", "showLayout", "showGrid"]}>{id => <Control scope={lscope} p={LAYOUT_PARAMS[id]} label="Display" />}</For>
      </Section>
    </div>
  );
}

// the settings of one zone, shown under its row when you select it
function ZoneEditor(props) {
  const z = props.z;
  const zs = { store: z, after: p => layoutChanged(p.kind === "rebuild" || p.id === "kind") };
  // the default for type and colour is what the zone had when you opened it
  const kindP = { id: "kind", label: "Type", type: "select", options: KINDS, value: z.kind, hint: KIND_TIP };
  const colorP = { id: "color", label: "Colour", type: "color", value: z.color, hint: "Only used for the outline in this tool." };
  let nm;
  return (
    <div class="sub">
      <input ref={nm} class="text-in" value={(valuesTick(), z.name)} aria-label="Zone name" data-tip="The zone's name. The screen wall finds its source by this name."
        onChange={() => { renameZone(z, nm.value.trim()); nm.value = z.name; }} />
      <Control scope={zs} p={kindP} label={z.name} />
      <Control scope={zs} p={colorP} label={z.name} />
      <For each={["x", "y", "w", "h"]}>{id => <Control scope={zs} p={zoneP(id)} label={z.name} />}</For>
    </div>
  );
}
