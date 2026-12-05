// Toolbar.jsx: the bottom toolbar, like Figma's tool bar. You can drag it by the grip.
import { onMount } from "solid-js";
import { LAB as L } from "../core.js";
import { paused, view, zoomLabel, theme, historyTick, folds } from "./state.js";
import { ICON } from "./helpers.js";
import { H, undo, redo } from "./history.js";
import { floating } from "./panels.js";
import { switchView, zoomBy, fitView, togglePresent, toggleFull, applyTheme, snapshot } from "./actions.js";

export function Toolbar() {
  let bar, grip;
  onMount(() => floating(bar, grip, folds.toolbar));
  const Ico = props => <button class="ico" classList={props.classList} innerHTML={props.icon} data-tip={props.tip} data-key={props.k} disabled={props.disabled} onClick={props.onClick} />;
  return (
    <div ref={bar} class="panel toolbar" id="toolbar" data-name="toolbar">
      <span ref={grip} class="grip" data-tip="Drag to move the toolbar. Double-click to put it back." />
      <Ico icon={paused() ? ICON.play : ICON.pause} classList={{ on: paused() }} tip="Pause or play" k="Space" onClick={() => L.togglePause()} />
      <Ico icon={ICON.step} tip="One frame forward (while paused)" k="→" disabled={!paused()} onClick={() => L.skip(1)} />
      <Ico icon={ICON.restart} tip="Start this experiment again, with a crossfade" k="R" onClick={() => L.rebuild(true)} />
      <Ico icon={ICON.skip} tip="Skip 5 seconds ahead" k="J" onClick={() => L.skip(300)} />
      <span class="sep" />
      <Ico icon={ICON.undo} tip="Undo" k="⌘Z" disabled={(historyTick(), !H.at)} onClick={undo} />
      <Ico icon={ICON.redo} tip="Redo" k="⇧⌘Z" disabled={(historyTick(), H.at >= H.list.length)} onClick={redo} />
      <span class="sep" />
      <div class="seg">
        <button classList={{ on: view() === "floor" }} data-tip="Floor: the installation seen from above, in its real size" data-key="S" onClick={() => switchView("floor")}>Floor</button>
        <button classList={{ on: view() === "screens" }} data-tip="Screen wall: the main canvas split over the row of screens" data-key="S" onClick={() => switchView("screens")}>Screens</button>
      </div>
      <span class="sep" />
      <Ico icon={ICON.minus} tip="Zoom out" k="−" onClick={() => zoomBy(0.8)} />
      <button class="zoom" data-tip="Zoom to fit. You can also pinch, or hold ⌘ and scroll. Scroll or hold Space and drag to pan." data-key="⇧1" onClick={fitView}>{zoomLabel()}</button>
      <Ico icon={ICON.plus} tip="Zoom in" k="+" onClick={() => zoomBy(1.25)} />
      <span class="sep" />
      <Ico icon={ICON.shot} tip="Save what you see as a PNG (without the layout lines)" k="P" onClick={snapshot} />
      <Ico icon={ICON.present} tip="Presentation mode: hide all panels" k="Tab" onClick={togglePresent} />
      <Ico icon={ICON.full} tip="Full screen" k="F" onClick={toggleFull} />
      <Ico icon={theme() === "dark" ? ICON.sun : ICON.moon} tip="Switch between light and dark interface" onClick={() => applyTheme(theme() === "dark" ? "light" : "dark")} />
    </div>
  );
}
