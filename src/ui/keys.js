// keys.js: the keyboard shortcuts (the list is in the README).
import { LAB as L } from "../core.js";
import { setSelZone, setSelStone } from "./state.js";
import { undo, redo } from "./history.js";
import { pan } from "./canvas.js";
import { switchView, openTab, zoomBy, fitView, togglePresent, toggleFull, snapshot } from "./actions.js";

window.addEventListener("keydown", ev => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName) && ev.target.type !== "range" && ev.target.type !== "color";
  const mod = ev.metaKey || ev.ctrlKey;
  if (mod && ev.key.toLowerCase() === "z") { if (typing) return; ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
  if (mod && ev.key.toLowerCase() === "y") { if (typing) return; ev.preventDefault(); redo(); return; }
  if (typing || mod) return;
  if (ev.key === " ") {      // Space: tap to pause, hold and drag to pan (like Figma)
    ev.preventDefault();
    if (!ev.repeat) { L.spaceDown = true; pan.spacePanned = false; document.body.classList.add("panning"); }
    return;
  }
  if (ev.shiftKey && (ev.code === "Digit1" || ev.key === "!")) { fitView(); return; }
  const n = parseInt(ev.key, 10);
  if (n >= 1 && n <= L.exps.length) { if (L.exps[n - 1] !== L.cur) L.choose(n - 1); }
  else if (ev.key === "ArrowRight" && L.paused) L.skip(1);
  else if (ev.key === "r" || ev.key === "R") L.rebuild(true);
  else if (ev.key === "j" || ev.key === "J") L.skip(300);
  else if (ev.key === "p" || ev.key === "P") snapshot();
  else if (ev.key === "s" || ev.key === "S") switchView(L.view === "floor" ? "screens" : "floor");
  else if (ev.key === "l" || ev.key === "L") openTab("layout");
  else if (ev.key === "+" || ev.key === "=") zoomBy(1.25);
  else if (ev.key === "-" || ev.key === "_") zoomBy(0.8);
  else if (ev.key === "Tab") { ev.preventDefault(); togglePresent(); }
  else if (ev.key === "f" || ev.key === "F") toggleFull();
  else if (ev.key === "Escape") { setSelZone(null); setSelStone(null); }
});
window.addEventListener("keyup", ev => {
  if (ev.key !== " ") return;
  if (L.spaceDown && !pan.spacePanned && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(ev.target.tagName)) L.togglePause();
  L.spaceDown = false;
  if (L.view !== "screens" && !pan.on) document.body.classList.remove("panning");
});
