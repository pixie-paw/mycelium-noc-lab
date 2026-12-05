// HistoryTab.jsx: every change with a preview picture. Click a step to jump back to it,
// star the ones you want to show and export them as one sheet.
import { For, Show, createSignal, createMemo, onMount } from "solid-js";
import { historyTick, touchHistory } from "../state.js";
import { Btn, Mini } from "../controls.jsx";
import { ICON, clock, day } from "../helpers.js";
import { H, SESSION, iters, thumbURL, undo, redo, jumpTo, record, toggleStar, downloadIter, exportSheet, forget } from "../history.js";
import { fullState, applyState } from "../persist.js";

function restoreIter(r) {
  const before = fullState();
  applyState(r.state);
  record({ text: "Restore iteration from " + day(r.t) + " " + clock(r.t), undo: () => applyState(before), redo: () => applyState(r.state) });
}

// one row: a thumbnail, the text, and buttons that show on hover
function Item(props) {
  const rec = () => { historyTick(); return props.rec(); };
  return (
    <li class={props.cls ? props.cls() : ""} data-tip={props.tip} onClick={props.onClick}>
      <div class="thumb" classList={{ wait: !rec() }} style={{ "background-image": thumbURL(rec()) ? "url(" + thumbURL(rec()) + ")" : "" }} />
      <div class="txt"><div>{props.text}</div><div class="when">{props.sub}</div></div>
      <div class="acts">
        <Show when={rec()}>{r => (<>
          <Mini icon={r().star ? ICON.starOn : ICON.star} on={r().star} tip={r().star ? "Unstar" : "Star this iteration, so it goes on the exported sheet"} onClick={() => toggleStar(r().id)} />
          <Mini icon={ICON.dl} tip="Save this preview as a PNG" onClick={() => downloadIter(r())} />
          <Show when={props.restore}><Mini icon={ICON.restore} tip="Restore these settings (you can undo it)" onClick={() => restoreIter(r())} /></Show>
        </>)}</Show>
      </div>
    </li>
  );
}

export function HistoryTab() {
  const [showEarlier, setShowEarlier] = createSignal(30);
  const list = () => { historyTick(); return [...H.list]; };
  const at = () => { historyTick(); return H.at; };
  // previews from earlier sessions: you can't undo into them, but you can restore their settings
  const earlier = createMemo(() => { historyTick(); return [...iters.values()].filter(r => r.session !== SESSION).sort((a, b) => b.t - a.t); });
  // the earlier list with a date line wherever the day changes
  const earlierRows = () => {
    const rows = []; let lastDay = "";
    for (const r of earlier().slice(0, showEarlier())) { const d = day(r.t); if (d !== lastDay) { rows.push(d); lastDay = d; } rows.push(r); }
    return rows;
  };
  let ol;
  onMount(() => { const now = ol.querySelector(".now"); if (now) now.scrollIntoView({ block: "nearest" }); });
  return (
    <div class="tabpane on" id="tab-history">
      <div class="add-row">
        <div class="row">
          <Btn tip="Undo the last change (⌘Z)" onClick={undo}>Undo</Btn>
          <Btn tip="Redo (⇧⌘Z)" onClick={redo}>Redo</Btn>
          <Btn class="btn primary" tip="Save one PNG sheet with the starred previews and their captions, to show your design iterations. Nothing starred? Then it uses everything from this session." onClick={exportSheet}>Export iterations</Btn>
        </div>
        <div class="note">Every change saves a preview a moment later. Star the ones you want to show, then export them as one sheet.</div>
      </div>
      <ol ref={ol} class="hist">
        <Item cls={() => at() === 0 ? "now" : ""} rec={() => iters.get(SESSION + "-0")} text="Start of session" sub={clock(+parseInt(SESSION, 36))}
          tip="Click to go back to how things were when you opened the tool" onClick={() => jumpTo(0)} />
        <For each={list()}>{(e, i) => (
          <Item cls={() => i() + 1 === at() ? "now" : i() >= at() ? "undone" : ""} rec={() => iters.get(e.id)} text={e.text} sub={e.exp + " · " + clock(e.t)}
            tip="Click to jump back to this step. Everything after it stays in the list until you change something." onClick={() => jumpTo(i() + 1)} />
        )}</For>
      </ol>
      <Show when={earlier().length}>
        <div class="hist-group">Earlier sessions</div>
        <ol class="hist">
          <For each={earlierRows()}>{r => typeof r === "string"
            ? <li class="hist-day note">{r}</li>
            : <Item rec={() => r} text={r.text} sub={r.exp + " · " + clock(r.t)} restore />
          }</For>
        </ol>
        <Show when={earlier().length > showEarlier()}>
          <div class="pad"><Btn tip="Show older previews" onClick={() => setShowEarlier(n => n + 30)}>Show more</Btn></div>
        </Show>
        <div class="pad">
          <Btn tip="Clears the earlier sessions from this browser, but keeps the starred ones." onClick={() => { for (const r of earlier()) if (!r.star) forget(r); touchHistory(); }}>Delete unstarred older previews</Btn>
        </div>
      </Show>
    </div>
  );
}
