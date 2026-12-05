// Experiment d: grown branches that turn into springy chains.
//
// Book: chapter 6 (Physics Libraries) uses toxiclibs' Verlet physics for soft,
// springy things. Here we write a tiny Verlet engine ourselves, it's short:
//   - every point remembers where it was last frame. Velocity is just (now - before),
//     so we never store velocity at all. That's the Verlet trick.
//   - "sticks" (springs) between neighbouring points try to keep their rest length.
//     Running the sticks a few times per frame makes them stiffer.
//   - extra sticks that skip one point resist bending, so a branch keeps its curve.
//   - every point is also pulled softly back to where it grew (its "home").
// The roots are pinned (most of them to a keystone). Noise wind sways everything,
// and footsteps and the mouse push it away, so the branches bend around the visitors.
import { LAB, buildTree, noise, rand } from "./core.js";
import { shaper, pen, lineParams } from "./lines.js";

class Pt {
  constructor(v, pinned) {
    this.x = this.ox = this.hx = v.x;     // now, before (old), home
    this.y = this.oy = this.hy = v.y;
    this.pinned = pinned;
  }
}

LAB.add({
  id: "verlet",
  name: "Springy branches",
  chapter: "Ch 6 · Physics (Verlet)",
  about: "The branches grow from the keystones, then every point becomes a Verlet particle tied to its neighbours with springs. Noise wind makes them sway, and footsteps and your mouse push them away.",
  persist: false,             // everything moves, so we redraw the whole thing every frame
  params: [
    { id: "fromStones", label: "Grow from keystones", type: "toggle", value: true, group: "Structure", kind: "rebuild", hint: "Pin the roots to the rim of every keystone." },
    { id: "perStone", label: "Trunks per keystone", min: 1, max: 6, step: 1, value: 3, group: "Structure", kind: "rebuild", hint: "How many trunks leave each keystone." },
    { id: "roots", label: "Extra plants", min: 0, max: 16, step: 1, value: 2, group: "Structure", kind: "rebuild", hint: "Plants at random spots inside the zones, on top of the keystone ones." },
    { id: "length", label: "Trunk length", min: 60, max: 500, step: 5, value: 240, group: "Structure", kind: "rebuild", hint: "Length of the first branch, in pixels (200 px = 1 m)." },
    { id: "depth", label: "Max splits", min: 1, max: 6, step: 1, value: 4, group: "Structure", kind: "rebuild", hint: "How many times a branch splits. Every extra split doubles the number of points." },
    // the id bend is kept from before, so old saved settings still load
    ...lineParams({ shape: "drift", amt: 1, scale: 0.004, draw: "double", kind: "rebuild", ids: { amt: "bend" } }),
    { id: "stiff", label: "Stiffness (passes per frame)", min: 1, max: 12, step: 1, value: 4, group: "Springs", hint: "How many times per frame the springs get solved. More passes = stiffer branches." },
    { id: "home", label: "Pull back home", min: 0, max: 0.05, step: 0.001, value: 0.008, group: "Springs", hint: "0 = branches can drift freely, higher = they spring back to their shape fast." },
    { id: "damp", label: "Damping", min: 0.85, max: 1, step: 0.005, value: 0.96, group: "Springs", hint: "Lower = they settle fast, 1 = they keep swinging." },
    { id: "wind", label: "Wind", min: 0, max: 0.4, step: 0.01, value: 0.08, group: "Forces", hint: "A noise wind that makes everything sway a little." },
    { id: "push", label: "Mouse push", min: 0, max: 6, step: 0.1, value: 2.2, group: "Forces", hint: "How hard the mouse pushes the branches away, a bit more when it moves fast." },
    { id: "reach", label: "Mouse reach", min: 20, max: 300, step: 5, value: 110, group: "Forces", hint: "Radius around the mouse in pixels." },
    { id: "kick", label: "Footstep push", min: 0, max: 20, step: 0.5, value: 6, group: "Footsteps", hint: "How hard a footstep shoves the branches around it." },
    { id: "kickReach", label: "Footstep reach", min: 0.1, max: 2, step: 0.05, value: 0.5, group: "Footsteps", hint: "How far (in metres) a footstep is felt." },
    { id: "growSpeed", label: "Growth speed", min: 0.2, max: 6, step: 0.1, value: 1.5, group: "Growth", hint: "How fast the branches grow in at the start." }
  ],

  stats() { return this.pts.length + " points · " + this.sticks.length + " springs"; },

  setup(L) {
    const P = this.P;
    const starts = L.treeStarts(P.fromStones, P.perStone, P.roots);
    const z = rand(1000), stones = L.stonesPx();
    const shape = h => shaper(P.shape, { amt: P.bend, scale: P.shapeScale, z, stones });
    const tree = starts.length ? buildTree({ starts, depth: P.depth, length: P.length, shape, step: 10, W: L.W, H: L.H }) : [];
    this.pts = []; this.sticks = []; this.lines = [];
    // turn every branch into a chain of points. A child's first point is its parent's last point.
    const lastPt = new Map();
    for (const b of tree) {
      const chain = [];
      b.pts.forEach((v, i) => {
        if (i === 0 && b.parent) { chain.push(lastPt.get(b.parent)); return; }
        const p = new Pt(v, i === 0 && !b.parent);       // only the very first point of a trunk is pinned
        p.order = (b.parent ? this.orderOf(b.parent) : 0) + i;   // when this point appears while growing
        this.pts.push(p); chain.push(p);
      });
      b.order = chain[chain.length - 1].order;
      lastPt.set(b, chain[chain.length - 1]);
      for (let i = 1; i < chain.length; i++) this.addStick(chain[i - 1], chain[i]);
      for (let i = 2; i < chain.length; i++) this.addStick(chain[i - 2], chain[i]);   // bend resistance
      this.lines.push({ chain, width: b.width, depth: b.depth });
    }
    this.grown = 0;
  },

  orderOf(b) { return b.order || 0; },

  addStick(a, b) { this.sticks.push({ a, b, len: Math.hypot(a.x - b.x, a.y - b.y) }); },

  // a footstep: shove every point close by away from the foot (Verlet: just move the point,
  // the difference with its old position becomes its speed)
  onStep(x, y, L) {
    const R = L.m(this.P.kickReach);
    for (const p of this.pts) {
      if (p.pinned) continue;
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      if (d < R && d > 0.1) { const f = (1 - d / R) * this.P.kick; p.x += dx / d * f; p.y += dy / d * f; }
    }
  },

  frame(ctx, L) {
    const P = this.P, m = L.mouse;
    this.grown += P.growSpeed;
    const mdx = m.x - m.px, mdy = m.y - m.py;      // how fast the mouse moves
    const mouseOn = m.inside && !L.editLayout;

    // 1. move every point (Verlet integration)
    for (const p of this.pts) {
      if (p.pinned) continue;
      if (p.order > this.grown) { p.ox = p.x; p.oy = p.y; continue; }   // not grown yet: just tag along, no speed
      let vx = (p.x - p.ox) * P.damp, vy = (p.y - p.oy) * P.damp;
      p.ox = p.x; p.oy = p.y;
      // wind: a noise value per spot and moment, turned into a sideways push
      const w = noise(p.hx * 0.003, p.hy * 0.003, L.time * 0.25) - 0.5;
      vx += w * P.wind; vy += w * P.wind * 0.5;
      vx += (p.hx - p.x) * P.home; vy += (p.hy - p.y) * P.home;
      // mouse: push away, a bit more when the mouse moves fast
      if (mouseOn) {
        const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
        if (d < P.reach && d > 0.1) {
          const f = (1 - d / P.reach) * P.push * (0.3 + Math.min(1, Math.hypot(mdx, mdy) / 20));
          vx += dx / d * f; vy += dy / d * f;
        }
      }
      p.x += vx; p.y += vy;
    }
    // 2. let the sticks pull their two points back to the right distance, a few passes
    for (let it = 0; it < P.stiff; it++) {
      for (const s of this.sticks) {
        const a = s.a, b = s.b;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - s.len) / d * 0.5;
        const ox = dx * diff, oy = dy * diff;
        if (!a.pinned) { a.x += ox; a.y += oy; }
        if (!b.pinned) { b.x -= ox; b.y -= oy; }
      }
    }
    // 3. draw each chain up to how far it has grown, in the chosen line drawing
    const p = pen(ctx, L, P.draw, P.drawGap), D = P.depth + 1;
    for (const ln of this.lines) {
      const c = ln.chain, vis = [c[0]];
      let i = 1;
      for (; i < c.length && c[i].order <= this.grown; i++) vis.push(c[i]);
      if (i < c.length && i > 0) {          // the growing tip: part of the next segment
        const f = Math.max(0, Math.min(1, this.grown - c[i - 1].order));
        vis.push({ x: c[i - 1].x + (c[i].x - c[i - 1].x) * f, y: c[i - 1].y + (c[i].y - c[i - 1].y) * f });
      }
      if (vis.length > 1) p.poly(vis, { w: ln.width * L.look.weight, a: 0.9, f0: 1 - ln.depth / D, f1: 1 - (ln.depth + 1) / D });
    }
    p.done();
  }
});
