// controls.jsx: the building blocks of every panel.
//
//   <Control>   one setting: drag the name to scrub, type a number, double-click to reset.
//               Toggles, dropdowns and colours use the same component.
//   <Section>   a foldable group that remembers if you had it open
//   <Btn>, <Mini>  a text button and a small icon button, both with a tooltip
//
// A "scope" says where a setting lives: { store: the object holding the value,
// exp?: its experiment, after?: something to do after it changed (for example resize the floor) }.
import { createSignal, createEffect, onCleanup, Show, For } from "solid-js";
import { LAB as L } from "../core.js";
import { valuesTick } from "./state.js";
import { record } from "./history.js";
import { fmt, snap, decimals, isText, optVal, optLabel } from "./helpers.js";

const registry = new WeakMap();          // store -> Map(id -> { flash() })
const reg = store => { if (!registry.has(store)) registry.set(store, new Map()); return registry.get(store); };

// L.setParam changes the value and tells the engine, which fires valuesTick through its "param" event
export const setVal = (scope, p, v) => { L.setParam(scope.store, p, v); if (scope.after) scope.after(p, v); };

// set a value from history or a preset: switch to its experiment if needed, apply, flash the row
export function applyValue(scope, p, v) {
  if (scope.exp && L.cur !== scope.exp) L.choose(L.exps.indexOf(scope.exp));
  setVal(scope, p, v);
  const c = reg(scope.store).get(p.id);
  if (c) c.flash();
}

export function Control(props) {
  const { scope, p, label } = props;
  const store = scope.store;
  const name = (label ? label + " › " : "") + p.label;
  let row, lab;

  // while you drag, "draft" holds the value you see. Settings that rebuild only get it when you let go.
  const [draft, setDraft] = createSignal(null);
  const shown = () => { valuesTick(); const d = draft(); return d !== null ? d : store[p.id]; };
  const changed = () => p.value !== undefined && shown() !== p.value;

  // begin / preview / end: one drag (or one typed value) becomes one history entry
  let start = null, curV = null;
  const begin = () => { if (start === null) { start = store[p.id]; curV = null; } };
  const preview = v => {
    v = isText(p) ? v : snap(p, v);
    curV = v; setDraft(v);
    if (p.kind !== "rebuild") setVal(scope, p, v);
  };
  const end = () => {
    if (start === null) return;
    const from = start, to = curV; start = null; curV = null;
    if (to !== null && to !== from) {
      if (p.kind === "rebuild") setVal(scope, p, to);
      record({ text: name + ": " + fmt(p, from) + " → " + fmt(p, to), undo: () => applyValue(scope, p, from), redo: () => applyValue(scope, p, to) });
    }
    setDraft(null);
  };
  const reset = () => { begin(); preview(p.value); end(); };

  reg(store).set(p.id, { flash: () => { row.classList.add("flash"); setTimeout(() => row.classList.remove("flash"), 400); } });
  onCleanup(() => reg(store).delete(p.id));

  const how = p.type === "toggle" ? "Click the switch to turn it on or off." : isText(p) ? "Double-click the name to reset."
    : "Drag the name left or right to scrub (Shift = fine), or type a number. Double-click the name to reset to " + fmt(p, p.value) + ".";

  // scrub: drag the label sideways, like the little letters in Figma's fields
  const scrub = ev => {
    if (isText(p) || ev.button !== 0 || ev.target.classList.contains("kind")) return;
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
  };

  return (
    <div ref={row} class={"ctrl" + (isText(p) ? " text" : "") + (p.type === "select" || p.type === "color" ? " wide-field" : "")} classList={{ changed: changed() }}>
      <span ref={lab} class="ctrl-label" data-tip={(p.hint ? p.hint + "\n" : "") + how} onPointerDown={scrub} onDblClick={() => p.value !== undefined && reset()}>
        <span class="t">{p.label}</span>
        <Show when={p.kind === "rebuild"}><span class="kind rebuild" data-tip="Rebuild: this needs a new structure, so the old picture crossfades out while a new one starts.">REBUILD</span></Show>
        <Show when={p.kind === "grow"}><span class="kind grow" data-tip="Next growth: this only changes what grows from now on, so old and new sit side by side.">NEXT</span></Show>
      </span>
      {p.type === "toggle" ? <Toggle p={p} shown={shown} flip={() => { begin(); preview(!store[p.id]); end(); }} />
        : p.type === "color" ? <Color p={p} shown={shown} begin={begin} preview={preview} end={end} />
        : p.type === "select" ? <Select p={p} shown={shown} pick={v => { begin(); preview(v); end(); }} />
        : <NumberField p={p} shown={shown} store={store} begin={begin} preview={preview} end={end} />}
    </div>
  );
}

function Toggle(props) {
  return <button class="switch" classList={{ on: !!props.shown() }} role="switch" aria-label={props.p.label} aria-checked={String(!!props.shown())} onClick={props.flip} />;
}

// a colour field: the picker updates live while you drag, one history entry when you close it
function Color(props) {
  let col;
  createEffect(() => { col.value = props.shown(); });
  return (
    <label class="colorfield">
      <input ref={col} class="swatch" type="color" aria-label={props.p.label} onInput={() => { props.begin(); props.preview(col.value); }} onChange={props.end} />
      <span class="hex">{String(props.shown()).slice(1)}</span>
    </label>
  );
}

function Select(props) {
  let sel;
  createEffect(() => { sel.value = props.shown(); });     // after the options exist
  return (
    <select ref={sel} class="sel" aria-label={props.p.label} onChange={() => props.pick(sel.value)}>
      <For each={props.p.options}>{o => <option value={optVal(o)}>{optLabel(o)}</option>}</For>
    </select>
  );
}

// a number box plus a slider under it
function NumberField(props) {
  const { p, store, begin, preview, end } = props;
  let num, range;
  const text = v => (+v).toFixed(decimals(p)) + (p.unit || "");
  createEffect(() => {
    const v = props.shown();
    if (document.activeElement !== num) num.value = text(v);
    range.value = v;
    range.style.setProperty("--pct", ((v - p.min) / (p.max - p.min) * 100) + "%");
  });
  const resetText = () => { num.value = text(store[p.id]); };
  // type a value and press Enter (or click away); arrow keys nudge
  const typed = () => { const v = parseFloat(num.value); if (!isNaN(v)) { begin(); preview(v); end(); } resetText(); };
  const keys = ev => {
    if (ev.key === "Enter") { typed(); num.blur(); }
    else if (ev.key === "Escape") { resetText(); num.blur(); }
    else if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
      ev.preventDefault(); begin();
      preview(store[p.id] + (ev.key === "ArrowUp" ? 1 : -1) * p.step * (ev.shiftKey ? 10 : 1)); end(); resetText();
    }
  };
  return (<>
    <input ref={num} class="num" type="text" inputmode="decimal" spellcheck={false} aria-label={p.label}
      onKeyDown={keys} onBlur={typed} onFocus={() => num.select()} />
    <input ref={range} type="range" min={p.min} max={p.max} step={p.step} aria-label={p.label}
      onPointerDown={begin} onInput={() => { begin(); preview(+range.value); }} onChange={end} />
  </>);
}

// a foldable section (remembers whether you had it open)
const openState = JSON.parse(localStorage.getItem("noc-lab-open") || "{}");
export function Section(props) {
  const open = props.name in openState ? openState[props.name] : props.open !== false;
  const toggled = ev => { openState[props.name] = ev.currentTarget.open; localStorage.setItem("noc-lab-open", JSON.stringify(openState)); };
  return (
    <details class="sec" open={open} on:toggle={toggled}>
      <summary>{props.title}<Show when={props.count !== undefined}><span class="count">{props.count}</span></Show></summary>
      <div class="sec-body">{props.children}</div>
    </details>
  );
}

export const Btn = props => (
  <button class={props.class || "btn"} data-tip={props.tip} onClick={props.onClick}>{props.children}</button>
);
export const Mini = props => (
  <button class="mini" classList={{ on: !!props.on }} data-tip={props.tip} innerHTML={props.icon}
    onClick={ev => { ev.stopPropagation(); props.onClick(); }} />
);
