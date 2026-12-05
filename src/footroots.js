// footroots.js: what happens under people's feet, in every experiment.
//
// This is how the interaction zone works in the real installation: every footstep sends out
// roots, one toward each of the 4 keystones. They shouldn't fly to the stones like arrows,
// so a root starts off in its own direction and only slowly "smells" its stone, the way a
// root bends toward water. Each one gets its own length, so most of them stop halfway and
// now and then one makes it all the way to its stone.
//
// What else grows:
//   side twigs   little forks off a root, so it reads like mycelium and not like a wire
//   fusing       when a root runs into a root of another footstep it joins it (hyphae do
//                that, it's called anastomosis), so the steps of a walk turn into a network
//   blooms       where a root or twig stops, a small flower opens: petals, mushroom gills
//                or a ring of spores. One also opens under the foot itself.
//   foot glow    a soft pool of light and a ripple under every step, gone after 2 seconds
// Everything fades away slowly after that.
//
// Where it comes from (Nature of Code, and the pygame versions in Hohnik/noc-examples-pygame):
//   the pull toward a stone is seek from ch 5 (examples 5.1 and 5.2), but it starts weak and
//   gets stronger the further the root grew, so the path curves instead of going straight.
//   The bend on top is a line shape from lines.js (ch 0 noise and random walks), and the glow
//   adds light on light like example 4.9 (additive blending).
//   Fusing and blooming are our own additions, inspired by fungal colony growth
//   (jasonwebb/morphogenesis-resources).
//
// The roots draw into their own layer. The engine (core.js) puts it on top of the experiment
// before the glow and the zone clipping, so they get the same look as everything else.
// For TouchDesigner: roots = a POP particle system with trails, the glow = a feedback TOP.
import { LAB as L, rand, angleDiff } from "./core.js";
import { shaper, pen } from "./lines.js";

const BLOOMS = [["mix", "Mix"], ["petals", "Petals"], ["gills", "Mushroom gills"], ["spores", "Spore rings"], ["none", "No blooms"]];
const G = "Footstep roots";
export const ROOT_PARAMS = [
  { id: "on", label: "Roots from footsteps", type: "toggle", value: true, group: G, hint: "Every footstep in the interaction zone sends out roots, one toward each keystone. Works in every experiment." },
  { id: "own", label: "Experiment's own step reaction", type: "toggle", value: true, group: G, hint: "Each experiment also has its own way of reacting to a step (planting a tree, scaring the flock...). Turn this off to only see the roots." },
  { id: "reach", label: "Reach", min: 0.1, max: 1.5, step: 0.05, value: 0.6, group: G, hint: "How far the roots get, as a part of the way to their stone. Every root picks its own length below this." },
  { id: "lucky", label: "Roots that make it", min: 0, max: 1, step: 0.05, value: 0.15, group: G, hint: "The chance that a root keeps going until it reaches its stone. 0.15 means about one in seven." },
  { id: "speed", label: "Growth speed", min: 0.1, max: 3, step: 0.05, value: 0.9, unit: " m/s", group: G, hint: "How fast a root grows, in metres per second." },
  { id: "curve", label: "Wander", min: 0, max: 2, step: 0.05, value: 1, group: G, hint: "How far a root wanders off before it finds its way to the stone. 0 points straight at it (the arrow look), 2 makes wide detours." },
  { id: "twigs", label: "Side twigs", min: 0, max: 1, step: 0.05, value: 0.4, group: G, hint: "How often a root forks off a little twig." },
  { id: "fuse", label: "Fuse roots that meet", type: "toggle", value: true, group: G, hint: "When a root bumps into a root of another footstep it joins it and stops, so a walk grows into one network." },
  { id: "bloomKind", label: "Bloom type", type: "select", options: BLOOMS, value: "mix", group: G, hint: "The little flower that opens where a root stops. Petals: a flower. Mushroom gills: thin lines from the middle with a rim, like the underside of a mushroom. Spore rings: rings of dots. Mix: a bit of everything." },
  { id: "bloomSize", label: "Bloom size", min: 0.02, max: 0.4, step: 0.01, value: 0.1, unit: " m", group: G, hint: "How big the blooms get, in metres." },
  { id: "blooms", label: "Bloom chance", min: 0, max: 1, step: 0.05, value: 0.7, group: G, hint: "How many of the roots and twigs end in a bloom. Twigs get smaller ones, so a root ends up looking like a stem with little flowers on it." },
  { id: "footBloom", label: "Bloom under the foot", type: "toggle", value: true, group: G, hint: "A bloom also opens right where the foot landed." },
  { id: "glowPool", label: "Foot glow", min: 0, max: 1.5, step: 0.05, value: 0.6, group: G, hint: "A soft pool of light and a ripple under every step. It's gone after about 2 seconds." },
  { id: "life", label: "Fade time", min: 2, max: 40, step: 0.5, value: 12, unit: " s", group: G, hint: "How long the roots and blooms take to fade away, in seconds." },
  { id: "match", label: "Use the experiment's line look", type: "toggle", value: true, group: G, hint: "On: the roots bend and get drawn like the lines of the experiment you're in (its line shape and line drawing). Off: a soft drift with a taper." }
];
L.ROOT_PARAMS = ROOT_PARAMS;
L.roots = {};
for (const p of ROOT_PARAMS) L.roots[p.id] = p.value;

const layer = document.createElement("canvas"), ctx = layer.getContext("2d");
let roots = [], blooms = [], pools = [], stepId = 0;
const grid = new Map(), CELL = 14;                         // where roots have been, for fusing
const cellKey = (x, y) => Math.floor(x / CELL) + "," + Math.floor(y / CELL);

// the line shape and drawing of the experiment you're in, so the roots match it
function lineLook() {
  const R = L.roots, e = L.cur;
  const get = label => { const p = R.match && e ? e.params.find(q => q.label === label) : null; return p ? e.P[p.id] : undefined; };
  let shape = get("Line shape");
  // straight lines would be the arrow look again, and a tendril's tight spiral turns a long root into a coil spring
  if (!shape || shape === "none" || shape === "stones") shape = "drift";
  if (shape === "tendril") shape = "noise";
  return { shape, amt: Math.max(0.8, Math.min(1.6, get("Shape strength") ?? 1)), scale: get("Shape scale") || 0.004, draw: get("Line drawing") || "taper", gap: get("Bead and septa spacing") || 14 };
}

function newRoot(x, y, h, len, stone, sid, gen, w0, look) {
  return { x, y, h, len, stone, sid, gen, w0, look, grown: 0, d: 0, dead: false,
           sh: shaper(look.shape, { amt: look.amt, scale: look.scale, z: rand(100) }) };
}

// ---------- a footstep ----------
L.on("step", s => {
  const R = L.roots;
  if (!R.on) return;
  const sid = ++stepId, look = lineLook();
  pools.push({ x: s.x, y: s.y, t: L.time });
  if (R.footBloom) addBloom(s.x, s.y, L.m(R.bloomSize) * rand(0.8, 1.1), s.h, true);
  if (roots.length > 700) return;                         // a crowded floor: skip roots, keep the glow
  const stones = L.stonesPx();
  const targets = stones.length ? stones : [null, null, null, null];
  for (const k of targets) {
    const to = k ? Math.atan2(k.y - s.y, k.x - s.x) : rand(Math.PI * 2);
    const dist = k ? Math.hypot(k.x - s.x, k.y - s.y) : L.m(1);
    const lucky = k && Math.random() < R.lucky;
    // a lucky root gets more than enough length to arrive (its path curves, so it's longer than the distance)
    const len = lucky ? dist * 2 : dist * rand(0.2, 0.75) * R.reach;
    const h = to + rand(-1, 1) * 1.2 * R.curve;           // its own direction first, the stone comes later
    roots.push(newRoot(s.x + Math.cos(h) * L.m(0.04), s.y + Math.sin(h) * L.m(0.04), h, len, k, sid, 0, 1.7, look));
  }
});

// ---------- growing one root a little ----------
function grow(r, s, pn) {
  const R = L.roots, t = Math.min(1, r.grown / r.len);
  let turn = r.sh.turn(r, r.h, s);
  if (r.stone) {
    const k = r.stone, dx = k.x - r.x, dy = k.y - r.y;
    if (Math.hypot(dx, dy) < k.ring) {                    // made it: a bigger bloom at the edge of the stone
      r.dead = true;
      if (R.blooms > 0) addBloom(r.x, r.y, L.m(R.bloomSize) * 1.1, r.h);
      L.emit("rootReached", k);
      return;
    }
    // seek (NoC 5.1), but weak at first and stronger the further it grew: that's what makes it curve
    const pull = (0.004 + 0.1 * t * t) * (r.gen ? 0.35 : 1);
    turn += angleDiff(Math.atan2(dy, dx), r.h) * Math.min(1, pull * s);
  }
  r.h += turn;
  const nx = r.x + Math.cos(r.h) * s, ny = r.y + Math.sin(r.h) * s;
  const taper = r.look.draw === "taper";                  // the taper style thins the line itself, the others we thin here
  const w = r.w0 * L.look.weight * (taper ? 1 : 1 - 0.6 * t);
  pn(r.look).seg(r.x, r.y, nx, ny, { w, a: r.gen ? 0.62 : 0.88, d0: r.d, d1: r.d + s, f: 1 - 0.85 * t });
  r.x = nx; r.y = ny; r.d += s; r.grown += s;
  if (nx < -20 || ny < -20 || nx > L.W + 20 || ny > L.H + 20) { r.dead = true; return; }

  // fusing: is there a fresh bit of root from another footstep right here?
  const key = cellKey(nx, ny);
  if (R.fuse && r.grown > L.m(0.15)) {
    const o = grid.get(key);
    if (o && o.sid !== r.sid && L.time - o.t < R.life * 0.5) {
      pn(r.look).seg(nx, ny, o.x, o.y, { w, a: 0.8, d0: r.d, d1: r.d + CELL, f: 1 - 0.85 * t });
      dots.push([o.x, o.y, Math.max(1, w * 1.1)]);       // a little knot where they joined
      r.dead = true; return;
    }
  }
  grid.set(key, { x: nx, y: ny, sid: r.sid, t: L.time });

  // a side twig now and then
  if (R.twigs > 0 && r.gen < 2 && t > 0.08 && roots.length < 900 && Math.random() < R.twigs * 0.012 * s / 3) {
    const h = r.h + (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 1.1);
    roots.push(newRoot(nx, ny, h, L.m(rand(0.06, 0.3)) * (r.gen ? 0.6 : 1), r.gen ? null : r.stone, r.sid, r.gen + 1, r.w0 * 0.55, r.look));
  }
  if (r.grown >= r.len) {
    r.dead = true;
    if (Math.random() < R.blooms) addBloom(nx, ny, L.m(R.bloomSize) * (r.gen ? rand(0.35, 0.6) : rand(0.6, 1)), r.h);
  }
}

// ---------- blooms ----------
// A bloom is a few little paths that grow out over about a second, plus some dots.
// Each path is a function from 0..1 to a point, and every frame we draw the next bit of it.
function addBloom(x, y, R, rot, foot) {
  let kind = L.roots.bloomKind;
  if (kind === "none" || R < 3 || blooms.length > 260) return;
  if (kind === "mix") kind = foot ? "gills" : ["petals", "gills", "spores"][Math.floor(rand(3))];
  const parts = [], spots = [], TAU = Math.PI * 2;
  const P = (at, dur, w, f) => parts.push({ at, dur, w, f, done: 0 });
  if (kind === "petals") {
    // a petal is a loop: out from the middle and back, while the angle sweeps a little. That gives a teardrop.
    const n = 5 + Math.floor(rand(4)), double = Math.random() < 0.5;
    for (let ring = 0; ring < (double ? 2 : 1); ring++) {
      const rr = ring ? R * 0.55 : R, off = ring ? Math.PI / n : 0, sweep = Math.PI / n * rand(0.75, 1.05);
      for (let i = 0; i < n; i++) {
        const a = rot + off + i / n * TAU;
        P(ring ? 0.3 : 0, 0.7, ring ? 0.7 : 0.9, t => { const aa = a + (t - 0.5) * 2 * sweep, r = rr * Math.sin(Math.PI * t); return [x + Math.cos(aa) * r, y + Math.sin(aa) * r]; });
      }
    }
    for (let i = 0; i < 5; i++) { const a = rot + i / 5 * TAU; spots.push({ at: 0.55, x: x + Math.cos(a) * R * 0.18, y: y + Math.sin(a) * R * 0.18, r: Math.max(0.7, R * 0.035) }); }
  } else if (kind === "gills") {
    // thin lines from a small middle out to a rim, like the underside of a mushroom cap
    // the cap isn't a perfect circle: its edge waves a little, and the gills follow it
    const n = 18 + Math.floor(rand(12)), r0 = R * 0.2, curl = rand(-0.5, 0.5), lobes = 3 + Math.floor(rand(4)), ph = rand(TAU);
    const edge = a => R * (1 + 0.12 * Math.sin(lobes * a + ph));
    for (let i = 0; i < n; i++) {
      const a = rot + i / n * TAU + rand(-0.05, 0.05), len = edge(a) * rand(0.7, 1);
      P(rand(0, 0.15), 0.6, 0.5, t => { const r = r0 + (len - r0) * t, aa = a + curl * t * t; return [x + Math.cos(aa) * r, y + Math.sin(aa) * r]; });
    }
    if (Math.random() < 0.6) P(0.5, 0.5, 0.6, t => { const a = rot + TAU * t, r = edge(a) * 1.04; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
    P(0.1, 0.4, 0.6, t => { const a = rot + TAU * t; return [x + Math.cos(a) * r0, y + Math.sin(a) * r0]; });
  } else {
    // spores: rings of dots that appear from the inside out, on a few hairline stalks
    for (let j = 0; j < 3; j++) {
      const rr = R * (0.35 + 0.32 * j), m = 6 + j * 5;
      for (let i = 0; i < m; i++) { const a = rot + (i + (j % 2) * 0.5) / m * TAU; spots.push({ at: 0.1 + j * 0.25 + rand(0.12), x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr, r: Math.max(0.6, R * rand(0.03, 0.06)) }); }
    }
    for (let i = 0; i < 5; i++) { const a = rot + i / 5 * TAU + rand(-0.2, 0.2); P(0, 0.6, 0.35, t => [x + Math.cos(a) * R * t, y + Math.sin(a) * R * t]); }
  }
  spots.push({ at: 0, x, y, r: Math.max(0.8, R * 0.06) });
  blooms.push({ t0: L.time, dur: 0.8 + R / L.m(0.1) * 0.5, parts, spots });
}

const ease = x => 1 - Math.pow(1 - x, 3);
let dots = [];                                           // dots to fill this frame: [x, y, r]
function drawBloom(b, pn) {
  const p = (L.time - b.t0) / b.dur, w = L.look.weight;
  for (const pt of b.parts) {
    const to = ease(Math.max(0, Math.min(1, (p - pt.at) / pt.dur)));
    if (to <= pt.done) continue;
    const n = Math.max(1, Math.ceil((to - pt.done) * 40));
    let [x0, y0] = pt.f(pt.done);
    for (let i = 1; i <= n; i++) {
      const [x1, y1] = pt.f(pt.done + (to - pt.done) * i / n);
      pn.seg(x0, y0, x1, y1, { w: pt.w * w, a: 0.85 });
      x0 = x1; y0 = y1;
    }
    pt.done = to;
  }
  for (const s of b.spots) if (!s.shown && p >= s.at) { s.shown = true; dots.push([s.x, s.y, s.r * w]); }
  return p >= 1;
}

// ---------- every frame ----------
function sim() {
  const R = L.roots, q = L.q;
  ctx.setTransform(q, 0, 0, q, 0, 0);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // fade everything a little: down to 4% after "Fade time". Saved up and done every k frames,
  // the same trick core.js uses, so dim lines don't get stuck as grey ghosts.
  const f = 1 - Math.pow(0.04, 1 / (60 * R.life)), k = Math.max(1, Math.ceil(0.08 / f));
  if (L.frame % k === 0) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0,0,0," + (1 - Math.pow(1 - f, k)) + ")"; ctx.fillRect(0, 0, L.W, L.H);
    ctx.globalCompositeOperation = "source-over";
  }
  // one pen per drawing style (normally they're all the same, so that's one pen)
  const pens = new Map();
  const pn = look => { const key = look.draw + look.gap; if (!pens.has(key)) pens.set(key, pen(ctx, L, look.draw, look.gap)); return pens.get(key); };
  const per = L.m(R.speed) / 60;
  for (let i = 0, n = roots.length; i < n; i++) {         // twigs added this frame start growing next frame
    const r = roots[i];
    for (let left = per; left > 0 && !r.dead; left -= 3) grow(r, Math.min(3, left), pn);
  }
  roots = roots.filter(r => !r.dead);
  const bp = pen(ctx, L, "plain");
  blooms = blooms.filter(b => !drawBloom(b, bp));
  bp.done();
  for (const p of pens.values()) p.done();
  if (dots.length) {
    ctx.fillStyle = L.white(0.9); ctx.beginPath();
    for (const [x, y, r] of dots) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
    ctx.fill(); dots = [];
  }
  pools = pools.filter(p => L.time - p.t < 2.2);
  if (L.frame % 600 === 0) for (const [key, o] of grid) if (L.time - o.t > R.life) grid.delete(key);
}

// the foot glow is drawn fresh every frame (it isn't kept in the layer), light added on light (NoC 4.9)
function live(c) {
  const g = L.roots.glowPool;
  if (g <= 0 || !pools.length) return;
  c.globalCompositeOperation = "lighter";
  for (const p of pools) {
    const age = L.time - p.t, a = g * (age < 0.15 ? age / 0.15 : Math.pow(1 - (age - 0.15) / 2.05, 2));
    if (a <= 0) continue;
    const r = L.m(0.3), grad = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    grad.addColorStop(0, L.white(0.28 * a)); grad.addColorStop(1, L.white(0));
    c.fillStyle = grad; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
    // a ripple that runs outward from the foot
    const t = Math.min(1, age / 1.6), rr = L.m(0.08 + 0.42 * ease(t));
    c.strokeStyle = L.white(0.35 * a * (1 - t)); c.lineWidth = 1.2 * L.look.weight;
    c.beginPath(); c.arc(p.x, p.y, rr, 0, Math.PI * 2); c.stroke();
  }
  c.globalCompositeOperation = "source-over";
}

function reset() {
  roots = []; blooms = []; pools = []; dots = []; grid.clear();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, layer.width, layer.height);
}

L.addLayer({ canvas: layer, sim, live, reset, stats: () => roots.length ? roots.length + " roots" : "" });
