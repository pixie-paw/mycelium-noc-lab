// RightPanel.jsx: the tabs, like Figma's Design / Prototype panel. Only the open tab is built.
import { For, Switch, Match, onMount } from "solid-js";
import { LAB as L } from "../core.js";
import { tab, folds, filtersTick } from "./state.js";
import { ICON } from "./helpers.js";
import { floating, fold } from "./panels.js";
import { openTab } from "./actions.js";
import { DesignTab } from "./tabs/DesignTab.jsx";
import { LayoutTab } from "./tabs/LayoutTab.jsx";
import { FiltersTab } from "./tabs/FiltersTab.jsx";
import { HistoryTab } from "./tabs/HistoryTab.jsx";
import { PresetsTab } from "./tabs/PresetsTab.jsx";

const TABS = [
  ["props", "Design", "Design: the settings of this experiment and the shared look."],
  ["layout", "Layout", "Layout: the real size of the installation, the zones, the 4 keystones, visitors and the screen wall. While this tab is open you can drag zones and keystones on the floor."],
  ["filters", "Filters", "Filters: effects stacked on top of the picture, like adjustment layers in Photoshop."],
  ["history", "History", "History: every change with a preview picture, so you can go back and export your design iterations."],
  ["presets", "Presets", "Presets: save settings under a name, or export everything as one JSON file."]
];

export function RightPanel() {
  let panel, head;
  const [folded] = folds.right;
  onMount(() => floating(panel, head, folds.right));
  const filterCount = () => { filtersTick(); return L.filters.length ? String(L.filters.filter(f => f.on).length) : ""; };
  return (
    <section ref={panel} class="panel" id="pRight" data-name="right" classList={{ folded: folded() }}>
      <header ref={head} class="panel-h tabs" data-tip="Drag to move this panel. Double-click to put it back.">
        <For each={TABS}>{([id, label, tip]) => (
          <button data-tab={id} classList={{ on: tab() === id }} data-tip={tip} onClick={() => openTab(id)}>
            {label}{id === "filters" ? <i>{filterCount()}</i> : null}
          </button>
        )}</For>
        <button class="ico" innerHTML={folded() ? ICON.unfold : ICON.fold} data-tip={folded() ? "Unfold this panel" : "Fold this panel away"} onClick={() => fold(panel, folds.right)} />
      </header>
      <div class="panel-b">
        <Switch>
          <Match when={tab() === "props"}><DesignTab /></Match>
          <Match when={tab() === "layout"}><LayoutTab /></Match>
          <Match when={tab() === "filters"}><FiltersTab /></Match>
          <Match when={tab() === "history"}><HistoryTab /></Match>
          <Match when={tab() === "presets"}><PresetsTab /></Match>
        </Switch>
      </div>
    </section>
  );
}
