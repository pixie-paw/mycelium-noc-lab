// Experiment e: particles flowing along the branches.
//
// Book: chapter 4 (Particle Systems) for the emitter and the particles that are
// born, live and die, and chapter 5 ("Path Following") for moving along a path.
// The branches are paths. A particle starts at a root, travels along its branch
// and at every split picks one of the children, until it reaches a tip and fades
// out with a small flash. It looks like nutrients or signals moving through the mycelium.
// The roots sit on the keystones, so the stones feed the network. A footstep sends a burst
// of particles from the branch closest to the foot. Click near a branch to do the same.
import { LAB, Vec, buildTree, rand } from "./core.js";
import { shaper, pen, lineParams } from "./lines.js";

class Spark {
  constructor(branch, i, speed) {
    this.b = branch;           // which branch it is on
    this.i = i;                // where on that branch (a point index, with a fraction)
    this.speed = speed;
    this.trail = [];           // the last few positions, drawn as a fading tail
    this.dead = false;
    this.flash = 0;
  }
  // one step along the path. At the end of a branch, hop onto one of its children.
  update(P) {
    this.i += this.speed * P.speed;
    while (this.i >= this.b.pts.length - 1) {
      if (!this.b.kids.length) { this.dead = true; this.flash = 1; this.i = this.b.pts.length - 1; break; }
      this.i -= this.b.pts.length - 1;
      this.b = this.b.kids[Math.floor(rand(this.b.kids.length))];
    }
    const pos = this.pos();
    this.trail.push(pos);
    if (this.trail.length > P.tail) this.trail.shift();
  }
  pos() {
    const p = this.b.pts, k = Math.min(Math.floor(this.i), p.length - 2), f = this.i - k;
    return new Vec(p[k].x + (p[k + 1].x - p[k].x) * f, p[k].y + (p[k + 1].y - p[k].y) * f);
  }
}

LAB.add({
  id: "flow",
  name: "Particles along branches",
  chapter: "Ch 4 + 5 · Particles, path following",
  about: "A fixed branch network that grows out of the keystones is the path. Particles are born at the roots, follow the branches, pick a child at every split and flash at the tips. Footsteps and clicks send a burst from the closest branch.",
  persist: false,
  params: [
    { id: "fromStones", label: "Grow from keystones", type: "toggle", value: true, group: "Structure", kind: "rebuild", hint: "Start the roots at the rim of every keystone." },
    { id: "perStone", label: "Trunks per keystone", min: 1, max: 6, step: 1, value: 3, group: "Structure", kind: "rebuild", hint: "How many trunks leave each keystone." },
    { id: "roots", label: "Extra roots", min: 0, max: 16, step: 1, value: 3, group: "Structure", kind: "rebuild", hint: "Roots at random spots inside the zones, on top of the keystone ones." },
    { id: "length", label: "Trunk length", min: 60, max: 600, step: 5, value: 280, group: "Structure", kind: "rebuild", hint: "Length of the first branch, in pixels (200 px = 1 m)." },
    { id: "depth", label: "Max splits", min: 1, max: 7, step: 1, value: 5, group: "Structure", kind: "rebuild", hint: "How many times a branch splits." },
    // the id bend is kept from before, so old saved settings still load
    ...lineParams({ shape: "curl", amt: 1.4, scale: 0.003, draw: "beads", gap: 9, kind: "rebuild", ids: { amt: "bend" } }),
    { id: "rate", label: "Particles per second", min: 0, max: 200, step: 1, value: 40, group: "Emitter", hint: "New particles born at the roots every second." },
    { id: "burst", label: "Burst per footstep", min: 0, max: 80, step: 1, value: 25, group: "Footsteps", hint: "How many particles a footstep (or a click) sends out." },
    { id: "speed", label: "Speed", min: 0.05, max: 2, step: 0.05, value: 0.35, group: "Particles", hint: "How fast particles travel along the branches." },
    { id: "tail", label: "Tail length", min: 1, max: 60, step: 1, value: 14, group: "Particles", hint: "How many past positions each particle drags behind it." },
    { id: "base", label: "Branch brightness", min: 0, max: 1, step: 0.02, value: 0.22, group: "Branches", hint: "How visible the branches are under the particles." }
  ],

  stats() { return this.sparks.length + " particles"; },

  setup(L) {
    const P = this.P;
    const starts = L.treeStarts(P.fromStones, P.perStone, P.roots);
    const z = rand(1000), stones = L.stonesPx();
    const shape = h => shaper(P.shape, { amt: P.bend, scale: P.shapeScale, z, stones });
    this.tree = starts.length ? buildTree({ starts, depth: P.depth, shape, length: P.length, step: 6, W: L.W, H: L.H }) : [];
    this.trunks = this.tree.filter(b => !b.parent);
    this.sparks = [];
    this.acc = 0;
  },

  // find the branch point closest to (x, y), and burst from there
  burst(x, y) {
    let best = null, bi = 0, bd = Infinity;
    for (const b of this.tree) b.pts.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd && i < b.pts.length - 1) { bd = d; best = b; bi = i; }
    });
    if (best) for (let n = 0; n < this.P.burst && this.sparks.length < 3000; n++) this.sparks.push(new Spark(best, bi, rand(0.6, 1.6)));
  },
  click(x, y) { this.burst(x, y); },
  onStep(x, y) { this.burst(x, y); },

  frame(ctx, L) {
    const P = this.P;
    // the branches themselves, dim, redrawn every frame so the brightness slider is live
    const pn = pen(ctx, L, P.draw, P.drawGap), D = P.depth + 1;
    if (P.base > 0) for (const b of this.tree) pn.poly(b.pts, { w: b.width * 0.7 * L.look.weight, a: P.base, f0: 1 - b.depth / D, f1: 1 - (b.depth + 1) / D });
    pn.done();

    // the emitter: new particles at random roots
    this.acc += P.rate / 60;
    while (this.acc >= 1 && this.sparks.length < 3000 && this.trunks.length) {
      this.sparks.push(new Spark(this.trunks[Math.floor(rand(this.trunks.length))], 0, rand(0.6, 1.6)));
      this.acc--;
    }
    if (!this.trunks.length) this.acc = 0;

    // update and draw the particles: a tail that gets brighter toward the head
    for (const s of this.sparks) {
      if (!s.dead) s.update(P);
      const t = s.trail;
      for (let i = 1; i < t.length; i++) {
        ctx.strokeStyle = L.white(i / t.length);
        ctx.lineWidth = 1.4 * L.look.weight;
        ctx.beginPath(); ctx.moveTo(t[i - 1].x, t[i - 1].y); ctx.lineTo(t[i].x, t[i].y); ctx.stroke();
      }
      if (s.dead) {        // the flash at the tip fades out, then the particle is removed
        const h = t[t.length - 1];
        if (h) { ctx.fillStyle = L.white(s.flash); ctx.beginPath(); ctx.arc(h.x, h.y, 2.4 * L.look.weight * s.flash, 0, Math.PI * 2); ctx.fill(); }
        s.flash -= 0.04;
        t.shift();
      }
    }
    this.sparks = this.sparks.filter(s => !s.dead || s.flash > 0);
  }
});
