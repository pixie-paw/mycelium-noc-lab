// Experiment a: a tree that grows, made of Branch objects.
//
// Book: chapter 8 (Fractals), exercise 8.8. The recursive tree in the book is drawn
// all at once. The exercise asks you to turn it into objects that grow over time:
// each Branch grows a little every frame, and when it is fully grown it makes its
// children. We add one thing: Perlin noise bends every branch while it grows,
// so instead of straight sticks you get the soft curves of our whiplash threads.
import { LAB, Vec, noise, rand } from "./core.js";

class Branch {
  constructor(pos, heading, length, width, depth) {
    this.pos = pos.copy();        // where the tip is right now
    this.heading = heading;       // which way it is growing (an angle)
    this.length = length;         // how long it will get
    this.grown = 0;               // how long it is so far
    this.width = width;
    this.depth = depth;           // 0 = trunk, 1 = first split, ...
    this.done = false;
  }

  // one frame of growth: take a small step, bent by noise, and draw just that step
  grow(ctx, L, P) {
    const step = Math.min(P.speed, this.length - this.grown);
    // noise() gives 0..1, so minus 0.5 turns it into a left or right nudge
    const n = noise(this.pos.x * P.noiseScale, this.pos.y * P.noiseScale, L.time * 0.05);
    this.heading += (n - 0.5) * P.bend * 0.25;
    const next = this.pos.copy().add(Vec.fromAngle(this.heading, step));
    ctx.strokeStyle = L.white(0.9 - this.depth * 0.05);
    ctx.lineWidth = this.width * L.look.weight;
    ctx.beginPath(); ctx.moveTo(this.pos.x, this.pos.y); ctx.lineTo(next.x, next.y); ctx.stroke();
    this.pos = next;
    this.grown += step;
    if (this.grown >= this.length) this.done = true;
  }

  // the recursive part from chapter 8: a finished branch splits into smaller ones
  children(P) {
    const kids = [];
    const k = Math.random() < P.triple ? 3 : 2;
    for (let i = 0; i < k; i++) {
      const off = (k === 2 ? (i === 0 ? -1 : 1) : i - 1) * P.spread * Math.PI / 180 + rand(-0.12, 0.12);   // degrees to radians
      kids.push(new Branch(this.pos, this.heading + off, this.length * P.shrink * rand(0.8, 1.2),
                           Math.max(0.35, this.width * 0.68), this.depth + 1));
    }
    return kids;
  }
}

LAB.add({
  id: "tree",
  name: "Growing tree",
  chapter: "Ch 8 · Fractals",
  about: "Branch objects grow a little every frame and split when they are done, like exercise 8.8. Perlin noise bends them as they grow. Trees start at the keystones, and every footstep in the interaction zone plants a small new one. Click to plant one yourself.",
  persist: true,              // keep what was drawn, we only add the newest step each frame
  params: [
    { id: "fromStones", label: "Grow from keystones", type: "toggle", value: true, group: "Structure", kind: "rebuild", hint: "Start trunks at the rim of every keystone, growing outward." },
    { id: "perStone", label: "Trunks per keystone", min: 1, max: 6, step: 1, value: 3, group: "Structure", kind: "rebuild", hint: "How many trunks leave each keystone, spread evenly around it." },
    { id: "trees", label: "Extra trees", min: 0, max: 16, step: 1, value: 2, group: "Structure", kind: "rebuild", hint: "Trees planted at random spots inside the zones, on top of the keystone trees." },
    { id: "length", label: "Trunk length", min: 40, max: 500, step: 5, value: 200, group: "Structure", kind: "rebuild", hint: "Length of the first branch in world pixels. 200 px is 1 metre." },
    { id: "shrink", label: "Shrink per split", min: 0.4, max: 0.9, step: 0.01, value: 0.66, group: "Growth", kind: "grow", hint: "Each new branch is this times as long as its parent." },
    { id: "spread", label: "Split angle", min: 5, max: 80, step: 1, value: 29, fmt: v => v + "°", group: "Growth", kind: "grow", hint: "The angle between two children, in degrees. The book's tree uses about 30." },
    { id: "triple", label: "Chance of 3 instead of 2", min: 0, max: 1, step: 0.05, value: 0.2, group: "Growth", kind: "grow", hint: "0 means every split makes 2 branches, 1 means always 3." },
    { id: "depth", label: "Max splits", min: 1, max: 9, step: 1, value: 6, group: "Growth", kind: "grow", hint: "How many times a branch can split before it stops. Each split doubles the number of tips." },
    { id: "speed", label: "Growth speed", min: 0.5, max: 8, step: 0.1, value: 2.2, group: "Growth", hint: "How many pixels a branch grows per frame." },
    { id: "bend", label: "Noise bend", min: 0, max: 3, step: 0.05, value: 0.8, group: "Noise", kind: "grow", hint: "How much Perlin noise bends the branches. 0 gives straight book-style branches." },
    { id: "noiseScale", label: "Noise zoom", min: 0.0005, max: 0.02, step: 0.0005, value: 0.004, group: "Noise", kind: "grow", hint: "Small numbers give long lazy curves, big ones give wiggles." },
    { id: "stepSize", label: "Footstep tree size", min: 0, max: 1, step: 0.05, value: 0.35, group: "Footsteps", hint: "How big the tree is that a footstep plants, compared to a normal tree. 0 turns it off." },
    { id: "loop", label: "Start over when done", type: "toggle", value: true, group: "Loop", hint: "When everything has finished growing, wait 4 seconds and crossfade into a fresh forest." }
  ],

  stats() { return this.branches.length + " growing branches"; },

  setup(L) {
    this.branches = [];
    this.doneAt = 0;
    if (this.P.fromStones) for (const s of L.stonesPx()) {
      const a0 = rand(Math.PI * 2), n = this.P.perStone;
      for (let i = 0; i < n; i++) {
        const a = a0 + i / n * Math.PI * 2 + rand(-0.3, 0.3);
        this.branches.push(new Branch(new Vec(s.x, s.y).add(Vec.fromAngle(a, s.r)), a, this.P.length, 2.2, 0));
      }
    }
    for (let i = 0; i < this.P.trees; i++) { const p = L.randomIn(); this.plant(p.x, p.y, 1); }
  },

  plant(x, y, size) {
    const h = rand(Math.PI * 2);
    // two trunks back to back, so a tree grows out in both directions like our threads do
    this.branches.push(new Branch(new Vec(x, y), h, this.P.length * size, 2.2 * Math.sqrt(size), 0));
    this.branches.push(new Branch(new Vec(x, y), h + Math.PI, this.P.length * 0.6 * size, 1.8 * Math.sqrt(size), 1));
    this.doneAt = 0;
  },

  click(x, y) { this.plant(x, y, 1); },
  onStep(x, y) { if (this.P.stepSize > 0 && this.branches.length < 2500) this.plant(x, y, this.P.stepSize); },

  frame(ctx, L) {
    const P = this.P, next = [];
    for (const b of this.branches) {
      b.grow(ctx, L, P);
      if (!b.done) next.push(b);
      else if (b.depth < P.depth && this.branches.length < 3000) next.push(...b.children(P));   // cap, so 3-way splits can't explode
      else this.bead(ctx, L, b);
    }
    this.branches = next;
    // when everything is grown, wait a few seconds and start over (installation loop)
    if (!next.length && P.loop) {
      if (!this.doneAt) this.doneAt = L.time;
      else if (L.time - this.doneAt > 4) L.rebuild(true);     // crossfade into a fresh forest
    }
  },

  // a tiny bead on the very last branches, a nod to the bead clusters in the style lab
  bead(ctx, L, b) {
    if (Math.random() > 0.35) return;
    ctx.fillStyle = L.white(0.95);
    ctx.beginPath(); ctx.arc(b.pos.x, b.pos.y, 1.4 * L.look.weight, 0, Math.PI * 2); ctx.fill();
  }
});
