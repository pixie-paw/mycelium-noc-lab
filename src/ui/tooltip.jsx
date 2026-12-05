// tooltip.jsx: anything with a data-tip attribute shows a small dark label after a short hover,
// like in Figma. One <Tooltip> lives at the root and listens to the whole page.
import { onMount } from "solid-js";

let tipEl, tipTarget = null, tipTimer = 0, tipShownAt = 0, dragging = false;
export const setDragging = v => { dragging = v; };

function showTip(t) {
  tipEl.textContent = t.dataset.tip;
  if (t.dataset.key) { const k = document.createElement("kbd"); k.textContent = t.dataset.key; tipEl.append(k); }
  tipEl.classList.add("show");
  const r = t.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
  if (y + h > innerHeight - 8) y = r.top - h - 8;           // no room below: show it above
  x = Math.max(8, Math.min(innerWidth - w - 8, x));
  tipEl.style.left = x + "px"; tipEl.style.top = y + "px";
  tipShownAt = performance.now();
}
export function hideTip() { clearTimeout(tipTimer); if (tipEl) tipEl.classList.remove("show"); tipTarget = null; }

export function Tooltip() {
  onMount(() => {
    document.addEventListener("pointerover", ev => {
      const t = ev.target.closest && ev.target.closest("[data-tip]");
      if (t === tipTarget) return;
      const recent = performance.now() - tipShownAt < 600 && tipEl.classList.contains("show");
      hideTip(); if (!t || dragging) return;
      tipTarget = t;
      tipTimer = setTimeout(() => showTip(t), recent ? 60 : 450);   // moving from tip to tip feels instant
    });
    document.addEventListener("pointerdown", hideTip, true);
    window.addEventListener("blur", hideTip);
  });
  return <div ref={tipEl} id="tip" class="tip" />;
}
