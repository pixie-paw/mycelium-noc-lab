// actions.js: things the toolbar, the tabs and the keyboard all do.
import { LAB as L } from "../core.js";
import { setTab, setView, present, setPresent, setTheme, folds } from "./state.js";
import { updateFree, fold } from "./panels.js";
import { toast } from "./helpers.js";

export function switchView(v) {
  L.setView(v); setView(v);
  updateFree(); L.fit();
}
export function zoomBy(f) { L.zoomAt(f, L.free.x + L.free.w / 2, L.free.y + L.free.h / 2); if (L.paused) L.render(); }
export function fitView() { L.fit(); if (L.paused) L.render(); }

export function openTab(name) {
  setTab(name);
  const right = document.getElementById("pRight");
  if (right && folds.right[0]()) fold(right, folds.right);
}

export function togglePresent() {
  const on = !present();
  setPresent(on); document.body.classList.toggle("present", on); updateFree();
  if (on) setTimeout(() => toast("Presentation mode: press Tab to bring the panels back"), 50);
}
export function toggleFull() {
  if (document.fullscreenElement) document.exitFullscreen();
  else { document.documentElement.requestFullscreen(); setPresent(true); document.body.classList.add("present"); updateFree(); }
}
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) { setPresent(false); document.body.classList.remove("present"); updateFree(); } });

export function applyTheme(t) {
  document.documentElement.dataset.theme = t; localStorage.setItem("noc-lab-theme", t);
  setTheme(t);
  if (L.paused) L.render();
}
export const snapshot = () => { L.snapshot(); toast("Saved a PNG snapshot"); };
