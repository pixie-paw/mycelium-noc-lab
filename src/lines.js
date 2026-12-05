// lines.js: what a line looks like, shared by every experiment.
//
// Two separate questions, two separate settings:
//
//   Line shape    where does a growing line go next? Every step it turns a little (or not),
//                 and the shape decides how. "Noise" is our old whiplash look, the others
//                 are new ways to bend a line, so not everything ends up whiplash.
//   Line drawing  how is the line put on the floor? A plain stroke, a taper toward the tip,
//                 beads, a double hypha wall, cell walls (septa) or a thin hairline.
//
// shaper() makes a little object per line that remembers its own state (where the next kink
// is, how much it curls). pen() draws segments in a style, and batches them into as few
// strokes as possible so it stays fast.
import { noise, rand, angleDiff } from "./core.js";

// ---------- line shapes ----------
export const SHAPES = [
  ["noise", "Noise (whiplash)"],
  ["kinks", "Straight with kinks"],
  ["jagged", "Jagged"],
  ["drift", "Drift"],
  ["curl", "Curl"],
  ["wave", "Wave"],
  ["tendril", "Tendril"],
  ["stones", "Toward the stones"],
  ["none", "Straight / forces only"]
];
const SHAPE_HINT = "How a line bends while it grows. Noise: our whiplash curves from Perlin noise. " +
  "Straight with kinks: straight bits with sudden turns, like hyphae or cracks. Jagged: lots of small random turns around one direction, like lightning. " +
  "Drift: long arcs that slowly change their curve. Curl: follows a swirling flow field, lines run side by side and never bunch up. " +
  "Wave: a regular meander. Tendril: straight at first, then it curls into a spiral at the end. Toward the stones: bends toward the closest keystone. " +
  "Straight / forces only: no extra bending.";

// opts: { amt: strength, scale: like a noise zoom (small = long, slow shapes),
//         z: a seed for the noise, stones: [{x, y}] for "toward the stones" }
export function shaper(kind, opts) {
  const amt = opts.amt, k = opts.scale || 0.004, lambda = 0.25 / k;     // lambda: the shape's length in px (62 px at 0.004)
  const z = opts.z || 0, stones = opts.stones || [];
  let d = 0;                                                             // how far this line has grown
  const st = { next: lambda * rand(0.5, 1.5), curv: rand(-1, 1) * 0.008 * amt, sign: Math.random() < 0.5 ? -1 : 1, phase: rand(Math.PI * 2), off: 0 };
  // turn(pos, heading, step) gives how much to turn (radians) for the next step of `step` px
  const turn = (pos, h, s) => {
    d += s;
    switch (kind) {
      case "noise":            // the whiplash look: Perlin noise nudges left or right
        return (noise(pos.x * k, pos.y * k, z) - 0.5) * amt * s * 0.11;
      case "kinks":            // straight until the next kink, then a sudden turn
        if (d < st.next) return 0;
        st.next = d + lambda * rand(0.5, 1.6);
        return (Math.random() < 0.5 ? -1 : 1) * amt * rand(0.25, 0.7);
      case "jagged": {         // a new random direction every few px, but always around the start direction
        if (d < st.next) return 0;
        st.next = d + lambda * rand(0.08, 0.25);
        const off = rand(-1, 1) * amt * 0.6, r = off - st.off; st.off = off;   // turn by the change, so forces can still steer
        return r;
      }
      case "drift": {          // the curve itself slowly wanders, so you get long arcs
        st.curv += rand(-1, 1) * 0.0015 * amt * s * (62 / lambda);
        const max = 0.02 * amt; st.curv = Math.max(-max, Math.min(max, st.curv));
        return st.curv * s;
      }
      case "curl": {           // curl noise: the sideways slope of a noise hill, so the flow swirls without bunching up
        const e = 1, x = pos.x * k, y = pos.y * k, ek = e * k;
        const dy = noise(x, y + ek, z) - noise(x, y - ek, z), dx = noise(x + ek, y, z) - noise(x - ek, y, z);
        return angleDiff(Math.atan2(-dx, dy), h) * Math.min(1, 0.03 * amt * s);
      }
      case "wave": {           // heading swings around the start direction like a sine
        const off = Math.sin(d / lambda * Math.PI * 2 * 0.25 + st.phase) * amt * 0.5, r = off - st.off; st.off = off;
        return r;
      }
      case "tendril": {        // the further it grows, the tighter it curls
        const curv = Math.min(0.15, Math.pow(d / (lambda * 4), 2) * 0.06 * amt);
        return st.sign * curv * s;
      }
      case "stones": {         // like a root that smells water: steer toward the closest keystone
        let best = null, bd = Infinity;
        for (const p of stones) { const q = (p.x - pos.x) ** 2 + (p.y - pos.y) ** 2; if (q < bd) { bd = q; best = p; } }
        const wob = (noise(pos.x * k, pos.y * k, z) - 0.5) * s * 0.05;
        if (!best || bd < 400) return wob;
        return angleDiff(Math.atan2(best.y - pos.y, best.x - pos.x), h) * Math.min(1, 0.006 * amt * s) + wob;
      }
      default: return 0;
    }
  };
  return { turn };
}

// ---------- line drawing styles ----------
export const DRAWS = [
  ["plain", "Plain"],
  ["taper", "Taper"],
  ["beads", "Beads"],
  ["double", "Double wall"],
  ["septa", "Septa (cell walls)"],
  ["hairline", "Hairline"]
];
const DRAW_HINT = "How the line is drawn. Plain: one stroke. Taper: thick at the start, thin at the tips. " +
  "Beads: little dots on a faint thread, like spores. Double wall: two thin lines, like the wall of a hypha seen under a microscope. " +
  "Septa: a line with small cross marks, the cell walls inside a hypha. Hairline: very thin and sharp.";

// pen(ctx, L, style, gap): seg() draws one piece, poly() a whole line.
// o = { w: width, a: alpha, d0, d1: distance along the line (for beads and septa), f: 1 at the base, 0 at the tip }
export function pen(ctx, L, style, gap = 14) {
  let line = null, extra = null, cw = -1, ca = -1;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const flush = () => {
    if (!line) return;
    const thin = style === "beads" || style === "double";
    ctx.strokeStyle = L.white(style === "beads" ? ca * 0.4 : style === "hairline" ? Math.min(1, ca * 1.2) : ca);
    ctx.lineWidth = style === "hairline" ? Math.max(0.3, cw * 0.28) : thin ? Math.max(0.3, cw * 0.35) : cw;
    ctx.stroke(line);
    if (extra) {
      if (style === "beads") { ctx.fillStyle = L.white(ca); ctx.fill(extra); }
      else { ctx.lineWidth = Math.max(0.4, cw * 0.55); ctx.strokeStyle = L.white(ca); ctx.stroke(extra); }
    }
    line = extra = null;
  };
  const start = (w, a) => {
    if (Math.abs(w - cw) > 0.04 || Math.abs(a - ca) > 0.02) { flush(); cw = w; ca = a; }
    if (!line) { line = new Path2D(); extra = new Path2D(); }
  };
  const seg = (x0, y0, x1, y1, o) => {
    let w = o.w;
    if (style === "taper") w = o.w * (0.12 + 0.88 * Math.max(0, Math.min(1, o.f === undefined ? 1 : o.f)));
    start(Math.round(w * 20) / 20, o.a);
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1e-6, nx = -dy / len, ny = dx / len;
    if (style === "double") {
      const off = w * 0.9 + 0.7;
      line.moveTo(x0 + nx * off, y0 + ny * off); line.lineTo(x1 + nx * off, y1 + ny * off);
      line.moveTo(x0 - nx * off, y0 - ny * off); line.lineTo(x1 - nx * off, y1 - ny * off);
    } else { line.moveTo(x0, y0); line.lineTo(x1, y1); }
    // beads and septa sit at fixed distances along the line, so they don't bunch up when the step changes
    if ((style === "beads" || style === "septa") && o.d1 !== undefined) {
      for (let m = Math.ceil(o.d0 / gap) * gap; m < o.d1; m += gap) {
        const t = (m - o.d0) / Math.max(1e-6, o.d1 - o.d0), px = x0 + dx * t, py = y0 + dy * t;
        if (style === "beads") { const r = Math.max(0.6, w * 0.85); extra.moveTo(px + r, py); extra.arc(px, py, r, 0, Math.PI * 2); }
        else { const h = w * 1.8 + 1.5; extra.moveTo(px + nx * h, py + ny * h); extra.lineTo(px - nx * h, py - ny * h); }
      }
    }
  };
  // a whole line through pts, with the taper going from f0 at the first point to f1 at the last
  const poly = (pts, o) => {
    let d = o.d0 || 0;
    const n = pts.length - 1;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], s = Math.hypot(b.x - a.x, b.y - a.y);
      const f = o.f0 + (o.f1 - o.f0) * (i - 0.5) / n;
      seg(a.x, a.y, b.x, b.y, { w: o.w, a: o.a, d0: d, d1: d + s, f });
      d += s;
    }
  };
  return { seg, poly, done: flush };
}

// ---------- the settings every experiment gets ----------
// ids lets an experiment keep the ids it already had (so old saved settings still load).
export function lineParams(def) {
  const ids = Object.assign({ shape: "shape", amt: "shapeAmt", scale: "shapeScale", draw: "draw", gap: "drawGap" }, def.ids);
  return [
    { id: ids.shape, label: "Line shape", type: "select", options: def.shapes || SHAPES, value: def.shape, group: "Line shape", kind: def.kind, hint: SHAPE_HINT },
    { id: ids.amt, label: "Shape strength", min: 0, max: def.amtMax || 3, step: 0.05, value: def.amt, group: "Line shape", kind: def.kind, hint: "How strongly the shape bends the line. 0 keeps it straight." },
    { id: ids.scale, label: "Shape scale", min: 0.0005, max: 0.02, step: 0.0005, value: def.scale || 0.004, group: "Line shape", kind: def.kind, hint: "The size of the shape. Small numbers give long, lazy shapes (long kinks, wide waves), big numbers give small, busy ones." },
    { id: ids.draw, label: "Line drawing", type: "select", options: DRAWS, value: def.draw, group: "Line drawing", kind: def.drawKind, hint: DRAW_HINT },
    { id: ids.gap, label: "Bead and septa spacing", min: 3, max: 60, step: 1, value: def.gap || 14, group: "Line drawing", kind: def.drawKind, hint: "Distance in pixels between two beads or two cell walls (200 px = 1 m)." }
  ];
}
