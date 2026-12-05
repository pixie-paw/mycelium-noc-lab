// Experiment b: branch tips that steer toward a stone.
//
// Book: chapter 5 (Autonomous Agents). Every branch tip is a "vehicle" with a
// position, velocity and acceleration (chapter 1 and 2). Each frame it adds up
// three steering forces, Craig Reynolds style:
//   seek      steer toward the closest stone   (desired velocity minus current velocity)
//   wander    a small random drift, so the path stays alive
//   separate  move away from tips that are too close, so threads don't pile up
// The tip leaves a line behind it, and that line is the branch.
// The stones are the 4 keystones from the Layout tab. Footsteps in the interaction zone send
// out new tips, so visitors literally start the threads that grow toward the stones.
// Click to add an extra stone (up to 3) to test other spots. Tips that reach a stone stop there.
// On top of the forces, a line shape (lines.js) can turn the tip a bit every frame, so the
// path gets kinks, waves or spirals while the forces keep steering it to the stone.
import { LAB, Vec, rand, randSign } from "./core.js";
import { shaper, pen, lineParams } from "./lines.js";

class Tip {
  constructor(pos, vel, gen) {
    this.pos = pos.copy();
    this.prev = pos.copy();
    this.vel = vel.copy();
    this.acc = new Vec();
    this.gen = gen;                    // 0 = started from the edge, 1 = split from that, ...
    this.wanderTheta = rand(Math.PI * 2);
    this.age = 0;
    this.dist = 0;                     // how far it has travelled, for beads and septa
    this.dead = false;
  }

  applyForce(f) { this.acc.add(f); }   // Newton's second law with mass = 1 (chapter 2)

  // seek: desired = full speed toward the target, steer = desired - velocity
  seek(target, P) {
    const desired = Vec.sub(target, this.pos);
    const d = desired.mag();
    // arrive: slow down close to the stone so tips curl into it instead of overshooting
    const speed = d < 120 ? P.maxSpeed * (d / 120) : P.maxSpeed;
    desired.setMag(speed);
    return desired.sub(this.vel).limit(P.maxForce);
  }

  // wander: aim at a point on a small circle in front of you, and let that point drift
  wander(P) {
    this.wanderTheta += rand(-0.15, 0.15);   // small changes = smooth curves
    const ahead = this.vel.copy().setMag(30);
    const offset = Vec.fromAngle(this.wanderTheta + this.vel.heading(), 14);
    const target = this.pos.copy().add(ahead).add(offset);
    return this.seek(target, P);
  }

  // separate: for every tip that is too close, push away (stronger when closer)
  separate(tips, P) {
    const sum = new Vec(); let count = 0;
    for (const o of tips) {
      if (o === this) continue;
      const dx = this.pos.x - o.pos.x, dy = this.pos.y - o.pos.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < P.sepDist * P.sepDist) {
        const d = Math.sqrt(d2);
        sum.add(new Vec(dx / d / d, dy / d / d)); count++;
      }
    }
    if (!count) return sum;
    sum.setMag(P.maxSpeed);
    return sum.sub(this.vel).limit(P.maxForce);
  }

  update(P) {
    this.prev.set(this.pos.x, this.pos.y);
    this.vel.add(this.acc).limit(P.maxSpeed);
    this.pos.add(this.vel);
    this.acc.set(0, 0);
    this.age++;
  }
}

LAB.add({
  id: "steer",
  liveLayout: true,           // reads the keystones every frame, so moving one needs no restart
  name: "Steering tips",
  chapter: "Ch 5 · Autonomous agents",
  about: "Each branch tip is a vehicle that seeks the closest keystone, wanders a bit and keeps its distance from other tips. Footsteps send out new tips. Click to add an extra stone, up to three.",
  persist: true,
  fade() { return this.P.fade; },
  params: [
    { id: "spawn", label: "Tips from the edges per second", min: 0, max: 20, step: 0.5, value: 1.5, group: "Emitter", hint: "New tips that start at the edge of the floor and head inward." },
    { id: "perStep", label: "Tips per footstep", min: 0, max: 8, step: 1, value: 2, group: "Emitter", hint: "How many tips a footstep in the interaction zone sends out." },
    { id: "split", label: "Split chance", min: 0, max: 0.03, step: 0.001, value: 0.003, group: "Emitter", hint: "Chance per frame that a tip splits off a side branch." },
    { id: "seekW", label: "Seek (pull to the stone)", min: 0, max: 3, step: 0.05, value: 0.8, group: "Forces", hint: "How hard a tip steers toward its closest stone." },
    { id: "wanderW", label: "Wander", min: 0, max: 3, step: 0.05, value: 0.7, group: "Forces", hint: "A random drift that keeps the path from becoming a straight line." },
    { id: "sepW", label: "Separation", min: 0, max: 4, step: 0.05, value: 1.4, group: "Forces", hint: "How hard tips push away from each other, so threads don't pile up." },
    { id: "sepDist", label: "Separation distance", min: 4, max: 80, step: 1, value: 22, group: "Forces", hint: "Tips closer than this (in pixels, 200 px = 1 m) push each other away." },
    { id: "maxSpeed", label: "Max speed", min: 0.5, max: 6, step: 0.1, value: 1.8, group: "Motion", hint: "Pixels per frame. Higher speeds give longer, straighter strokes." },
    { id: "maxForce", label: "Max steering force", min: 0.01, max: 0.4, step: 0.005, value: 0.045, group: "Motion", hint: "Low = wide lazy turns, high = sharp turns." },
    ...lineParams({ shape: "kinks", amt: 0.9, scale: 0.006, draw: "septa", gap: 12 }),
    { id: "fade", label: "Trail fade", min: 0, max: 0.05, step: 0.001, value: 0.008, group: "Trails", hint: "0 keeps everything, higher wipes old branches faster." }
  ],

  stats() { return this.tips.length + " tips · " + this.targets().length + " stones"; },

  setup(L) {
    this.tips = [];
    this.extra = [];             // stones you clicked, on top of the keystones
    this.spawnAcc = 0;
    for (let i = 0; i < 12; i++) this.spawnFromEdge(L);
  },

  // keystones from the layout, plus clicked ones. With none at all, aim for the middle.
  targets() {
    const t = LAB.stonesPx().map(s => ({ pos: new Vec(s.x, s.y), r: s.r })).concat(this.extra);
    return t.length ? t : [{ pos: new Vec(LAB.W / 2, LAB.H / 2), r: 8 }];
  },

  click(x, y) {
    this.extra.push({ pos: new Vec(x, y), r: 10 });
    if (this.extra.length > 3) this.extra.shift();
  },

  onStep(x, y, L) {
    const here = new Vec(x, y), [stone] = this.closestStone(here);
    for (let i = 0; i < this.P.perStep && this.tips.length < 500; i++) {
      const v = Vec.sub(stone.pos, here).setMag(this.P.maxSpeed).rotate(rand(-1.2, 1.2));
      this.tips.push(new Tip(here, v, 0));
    }
  },

  spawnFromEdge(L) {
    // pick a random point on the edge and point inward
    const side = Math.floor(rand(4));
    const p = side === 0 ? new Vec(rand(L.W), -5) : side === 1 ? new Vec(L.W + 5, rand(L.H))
            : side === 2 ? new Vec(rand(L.W), L.H + 5) : new Vec(-5, rand(L.H));
    const inward = Vec.sub(new Vec(L.W / 2, L.H / 2), p).setMag(this.P.maxSpeed).rotate(rand(-0.8, 0.8));
    this.tips.push(new Tip(p, inward, 0));
  },

  closestStone(pos) {
    let best = null, bd = Infinity;
    for (const s of this.targets()) { const d = s.pos.dist(pos) - s.r; if (d < bd) { bd = d; best = s; } }
    return [best, bd];
  },

  frame(ctx, L) {
    const P = this.P;
    this.spawnAcc += P.spawn / 60;
    while (this.spawnAcc >= 1 && this.tips.length < 400) { this.spawnFromEdge(L); this.spawnAcc--; }

    const born = [], p = pen(ctx, L, P.draw, P.drawGap), stones = L.stonesPx();
    for (const t of this.tips) {
      const [stone, d] = this.closestStone(t.pos);
      t.applyForce(t.seek(stone.pos, P).mult(P.seekW));
      t.applyForce(t.wander(P).mult(P.wanderW));
      t.applyForce(t.separate(this.tips, P).mult(P.sepW));
      t.update(P);
      // the line shape turns the tip a little on top of the forces
      // (a new shaper when you change a shape setting, so the sliders work live)
      const key = P.shape + P.shapeAmt + "/" + P.shapeScale;
      if (t.shapeKey !== key) { t.shape = shaper(P.shape, { h: t.vel.heading(), amt: P.shapeAmt, scale: P.shapeScale, z: 3.7, stones }); t.shapeKey = key; }
      const step = t.vel.mag();
      t.vel.rotate(t.shape.turn(t.pos, t.vel.heading(), step));

      // draw the newest bit of the branch (it gets thinner as the tip gets older, for the taper)
      p.seg(t.prev.x, t.prev.y, t.pos.x, t.pos.y, { w: Math.max(0.4, 1.8 - t.gen * 0.4) * L.look.weight, a: 0.85 - Math.min(0.5, t.gen * 0.12), d0: t.dist, d1: t.dist + step, f: 1 - t.age / 600 });
      t.dist += step;

      // reached the rim of the stone: stop and leave a bead
      if (d < 4 + rand(10)) {
        t.dead = true;
        ctx.fillStyle = L.white(0.9);
        ctx.beginPath(); ctx.arc(t.pos.x, t.pos.y, 1.3 * L.look.weight, 0, Math.PI * 2); ctx.fill();
      }
      if (t.age > 900) t.dead = true;           // tips that never arrive give up after 15 s
      // splitting: a copy that turns off to one side
      if (!t.dead && t.gen < 3 && t.age > 20 && Math.random() < P.split)
        born.push(new Tip(t.pos, t.vel.copy().rotate(randSign() * rand(0.4, 0.9)), t.gen + 1));
    }
    p.done();
    this.tips = this.tips.filter(t => !t.dead).concat(born);
  },

  // the clicked stones are drawn on top every frame (the keystones are drawn by the layout)
  overlay(ctx, L) {
    ctx.strokeStyle = L.white(0.35); ctx.lineWidth = 1;
    for (const s of this.extra) {
      ctx.beginPath(); ctx.arc(s.pos.x, s.pos.y, s.r, 0, Math.PI * 2); ctx.stroke();
    }
  }
});
