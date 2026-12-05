// helpers.js: small things every panel uses. Icons, number formatting, dates and the toast.
import { createSignal } from "solid-js";

// ---------- icons (small inline SVGs, drawn with the text colour) ----------
const svg = d => '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
export const ICON = {
  play: svg('<path d="M5 3.5v9l7-4.5z" fill="currentColor"/>'),
  pause: svg('<path d="M5.5 3.5v9M10.5 3.5v9" stroke-width="1.8"/>'),
  step: svg('<path d="M4 3.5v9l6-4.5z" fill="currentColor"/><path d="M12.5 3.5v9" stroke-width="1.6"/>'),
  restart: svg('<path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M3 2.5v3h3"/>'),
  skip: svg('<path d="M2.5 4v8l5-4zM8 4v8l5-4z" fill="currentColor" stroke="none"/>'),
  undo: svg('<path d="M5.5 5H10a3.5 3.5 0 0 1 0 7H6"/><path d="M7.5 2.5 5 5l2.5 2.5"/>'),
  redo: svg('<path d="M10.5 5H6a3.5 3.5 0 0 0 0 7h4"/><path d="M8.5 2.5 11 5 8.5 7.5"/>'),
  shot: svg('<rect x="2" y="4.5" width="12" height="9" rx="1.5"/><circle cx="8" cy="9" r="2.3"/><path d="M5.5 4.5 6.5 2.5h3l1 2"/>'),
  present: svg('<rect x="2" y="3" width="12" height="9" rx="1"/><path d="M6 14h4M8 12v2"/>'),
  full: svg('<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>'),
  moon: svg('<path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z"/>'),
  sun: svg('<circle cx="8" cy="8" r="2.8"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/>'),
  minus: svg('<path d="M4 8h8"/>'),
  plus: svg('<path d="M4 8h8M8 4v8"/>'),
  fold: svg('<path d="M3 10l5-5 5 5"/>'),
  unfold: svg('<path d="M3 6l5 5 5-5"/>'),
  eye: svg('<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>'),
  eyeOff: svg('<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" opacity=".4"/><path d="M2.5 13.5 13.5 2.5"/>'),
  up: svg('<path d="M4 10l4-4 4 4"/>'),
  down: svg('<path d="M4 6l4 4 4-4"/>'),
  x: svg('<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>'),
  star: svg('<path d="M8 2.2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.4l-3.6 1.9.7-4L2.2 6.5l4-.6z"/>'),
  starOn: svg('<path d="M8 2.2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.4l-3.6 1.9.7-4L2.2 6.5l4-.6z" fill="currentColor"/>'),
  dl: svg('<path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10"/>'),
  restore: svg('<path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M3 2.5v3h3"/><path d="M8 5.5V8l1.8 1.2"/>')
};

// ---------- numbers ----------
export const m2 = v => (+v).toFixed(2).replace(/\.?0+$/, "");          // 2.40 -> "2.4"
export const decimals = p => { const s = String(p.step); return s.includes(".") ? s.split(".")[1].length : 0; };
export const isText = p => p.type === "select" || p.type === "color" || p.type === "toggle";   // words, colours or on/off
export const optVal = o => (Array.isArray(o) ? o[0] : o);
export const optLabel = o => (Array.isArray(o) ? o[1] : o);
export const fmt = (p, v) => {
  if (p.type === "toggle") return v ? "on" : "off";
  if (p.type === "select") { const o = p.options.find(o => optVal(o) === v); return o ? optLabel(o) : String(v); }
  if (p.type === "color") return String(v);
  return p.fmt ? p.fmt(v) : (+v).toFixed(decimals(p)) + (p.unit || "");
};
export const snap = (p, v) => +Math.min(p.max, Math.max(p.min, Math.round((v - p.min) / p.step) * p.step + p.min)).toFixed(decimals(p));

// ---------- dates ----------
export const stamp = t => { const d = new Date(t), z = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "-" + z(d.getHours()) + "-" + z(d.getMinutes()); };
export const clock = t => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const day = t => new Date(t).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });

export function downloadText(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- the toast: a short message near the toolbar ----------
const [toastText, setToastText] = createSignal("");
const [toastTop, setToastTop] = createSignal(0);
const [toastOn, setToastOn] = createSignal(false);
let toastTimer = 0;
export { toastText, toastTop, toastOn };
export function toast(text) {
  setToastText(text); setToastOn(true);
  const tb = document.getElementById("toolbar");
  if (tb) { const r = tb.getBoundingClientRect(); setToastTop(r.top > innerHeight / 2 ? r.top - 44 : r.bottom + 10); }
  else setToastTop(innerHeight - 110);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => setToastOn(false), 3500);
}
