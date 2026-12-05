// PresetsTab.jsx: save settings under a name, and export / import everything as one JSON file.
import { For, Show } from "solid-js";
import { LAB as L } from "../../core.js";
import { cur, presetsTick, touchValues } from "../state.js";
import { Section, Btn, Mini } from "../controls.jsx";
import { ICON, toast, downloadText } from "../helpers.js";
import { record } from "../history.js";
import { presets, savePresets, fullState, applyState } from "../persist.js";

function loadPreset(e, pr, label) {
  const before = { P: Object.assign({}, e.P), look: Object.assign({}, L.look) };
  const go = s => {
    if (L.cur !== e) L.choose(L.exps.indexOf(e));
    for (const p of e.params) if (p.id in s.P) e.P[p.id] = s.P[p.id];
    if (s.look) Object.assign(L.look, s.look);
    L.rebuild(true); touchValues();
  };
  go(pr);
  record({ text: "Load preset “" + label + "”", undo: () => go(before), redo: () => go(pr) });
}

export function PresetsTab() {
  let file;
  const importFile = async () => {
    const f = file.files[0]; if (!f) return;
    try {
      const st = JSON.parse(await f.text()), before = fullState();
      applyState(st);
      record({ text: "Import " + f.name, undo: () => applyState(before), redo: () => applyState(st) });
    } catch (err) { toast("Couldn't read " + f.name + ": " + err.message); }
    file.value = "";
  };
  return (
    <div class="tabpane on" id="tab-presets">
      <Show when={cur()} keyed>{e => <ExperimentPresets e={e} />}</Show>
      <Section name="presets-file" title="Export and import">
        <p class="note">Everything in one JSON file: all the experiments, the look, the filter stack and the layout. Handy for the process blog, and to copy the exact numbers into TouchDesigner later.</p>
        <div class="row">
          <Btn tip="Download all settings as one file" onClick={() => downloadText("noc-lab-settings-" + new Date().toISOString().slice(0, 10) + ".json", JSON.stringify(fullState(), null, 2))}>Export JSON</Btn>
          <Btn tip="Load a settings file you exported before (you can undo it)" onClick={() => file.click()}>Import JSON</Btn>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={importFile} />
        </div>
      </Section>
    </div>
  );
}

function ExperimentPresets(props) {
  const e = props.e;
  let name;
  const defaults = {}; for (const p of e.params) defaults[p.id] = p.value;
  const lookDefaults = {}; for (const p of L.LOOK_PARAMS) lookDefaults[p.id] = p.value;
  const list = () => { presetsTick(); return [...(presets[e.id] || [])]; };
  const doSave = () => {
    const n = name.value.trim() || "Preset " + ((presets[e.id] || []).length + 1);
    (presets[e.id] = (presets[e.id] || []).filter(p => p.name !== n)).push({ name: n, P: Object.assign({}, e.P), look: Object.assign({}, L.look) });
    savePresets(); name.value = ""; toast("Saved preset “" + n + "”");
  };
  const Row = p => (
    <li>
      <span class="name">{p.label}</span>
      <Btn tip="Load these settings (you can undo it)" onClick={() => loadPreset(e, p.pr, p.label)}>Load</Btn>
      <Show when={p.del}><Mini icon={ICON.x} tip="Delete this preset" onClick={p.del} /></Show>
    </li>
  );
  return (
    <Section name="presets-save" title={"Presets for " + e.name}>
      <div class="row">
        <input ref={name} class="text-in" placeholder="Name, for example thin cords" aria-label="Preset name" onKeyDown={ev => { if (ev.key === "Enter") doSave(); }} />
        <Btn class="btn primary" tip="Save the current settings of this experiment (and the look) under this name." onClick={doSave}>Save</Btn>
      </div>
      <ul class="plist">
        <Row label="Defaults" pr={{ P: defaults, look: lookDefaults }} />
        <For each={list()}>{pr => <Row label={pr.name} pr={pr} del={() => { presets[e.id].splice(presets[e.id].indexOf(pr), 1); savePresets(); }} />}</For>
      </ul>
    </Section>
  );
}
