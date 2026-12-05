// Experiment c: flocking tips that bundle into cords.
//
// Book: chapter 5, "Flocking". Each tip (a "boid") only looks at its neighbours
// and follows three rules:
//   separation  don't crowd your neighbours
//   alignment   steer the same way as your neighbours
//   cohesion    steer toward the middle of your neighbours
// With strong alignment and cohesion the tips travel in tight groups, and because
// every tip draws a trail, a group draws a bundle of parallel lines: a cord.
// A slow Perlin noise flow field (chapter 5, "Flow Fields") makes the cords sweep.
// The keystones pull the flock a little, so cords tend to wrap around them, and every
// footstep scares the tips away like a fish school. Hold the mouse down to pull the flock toward you.
// A line shape (lines.js) can also turn every tip a bit each frame, and the line drawing
// decides how the trails look. By default there's no extra shape: the flock itself is the shape.
import { LAB, Vec, noise, rand } from "./core.js";
import { shaper, pen, lineParams } from "./lines.js";

class Boid {
  constructor(x, y, a) {
    this.pos = new Vec(x, y);
    this.prev = this.pos.copy();
    this.vel = Vec.fromAngle(a, 1.5);
    this.acc = new Vec();
  }
  steer(desired, P) {          // the same "desired minus velocity" as in experiment b
    return desired.setMag(P.maxSpeed).sub(this.vel).limit(P.maxForce);
  }
}

LAB.add({
  id: "flock",
  liveLayout: true,           // reads the keystones every frame, so moving one needs no restart
  name: "Flocking cords",
  chapter: "Ch 5 · Flocking",
  about: "Tips follow the three flocking rules: separation, alignment and cohesion. Strong alignment and cohesion bundle the trails into cords. Keystones pull the cords around them and footsteps scatter them. Hold the mouse down to pull them toward you.",
  persist: true,
  fade() { return this.P.fade; },
  params: [
    { id: "count", label: "Tips", min: 20, max: 800, step: 10, value: 260, group: "Flock", hint: "How many boids. Changes live: new ones hatch next to existing ones." },
    { id: "groups", label: "Starting groups", min: 1, max: 12, step: 1, value: 5, group: "Flock", kind: "rebuild", hint: "The flock starts in this many clumps, each heading its own way." },
    { id: "sepW", label: "Separation", min: 0, max: 4, step: 0.05, value: 1.5, group: "Rules", hint: "Rule 1: don't crowd your neighbours." },
    { id: "aliW", label: "Alignment", min: 0, max: 4, step: 0.05, value: 1.2, group: "Rules", hint: "Rule 2: steer the same way as your neighbours. High values make long parallel cords." },
    { id: "cohW", label: "Cohesion", min: 0, max: 4, step: 0.05, value: 0.9, group: "Rules", hint: "Rule 3: steer toward the middle of your neighbours. High values make tight bundles." },
    { id: "sepDist", label: "Personal space", min: 2, max: 40, step: 0.5, value: 7, group: "Rules", hint: "Distance in pixels where separation kicks in. Small = tight cords." },
    { id: "view", label: "How far a tip looks", min: 10, max: 120, step: 1, value: 38, group: "Rules", hint: "Only neighbours closer than this count for the rules." },
    { id: "flowW", label: "Noise flow", min: 0, max: 3, step: 0.05, value: 0.6, group: "Forces", hint: "A slow Perlin noise flow field that makes the cords sweep around." },
    { id: "stoneW", label: "Keystone pull", min: 0, max: 2, step: 0.05, value: 0.4, group: "Forces", hint: "Tips near a keystone get pulled toward it and orbit it." },
    { id: "stoneReach", label: "Keystone reach", min: 0.2, max: 3, step: 0.05, value: 1, group: "Forces", hint: "From how far away (in metres) a keystone pulls." },
    { id: "scare", label: "Footstep scare", min: 0, max: 8, step: 0.1, value: 3, group: "Footsteps", hint: "How hard a footstep pushes nearby tips away." },
    { id: "scareReach", label: "Scare reach", min: 0.1, max: 2, step: 0.05, value: 0.6, group: "Footsteps", hint: "How far (in metres) a footstep is felt." },
    { id: "maxSpeed", label: "Max speed", min: 0.5, max: 5, step: 0.1, value: 1.6, group: "Motion", hint: "Pixels per frame." },
    { id: "maxForce", label: "Max steering force", min: 0.005, max: 0.2, step: 0.005, value: 0.035, group: "Motion", hint: "Low = wide lazy turns, high = sharp turns." },
    ...lineParams({ shape: "none", amt: 0.6, scale: 0.006, draw: "hairline", gap: 10 }),
    { id: "fade", label: "Trail fade", min: 0, max: 0.06, step: 0.001, value: 0.005, group: "Trails", hint: "0 keeps every trail, higher wipes old cords faster." }
  ],

  stats() { return this.boids.length + " boids"; },

  setup(L) {
    this.boids = [];
    const P = this.P;
    // start in a few clumps inside the zones, each heading its own way, so cords form quickly
    for (let g = 0; g < P.groups; g++) {
      const c = L.randomIn(), a = rand(Math.PI * 2);
      const n = Math.round(P.count / P.groups);
      for (let i = 0; i < n; i++) this.boids.push(new Boid(c.x + rand(-30, 30), c.y + rand(-30, 30), a + rand(-0.4, 0.4)));
    }
  },

  // a footstep: every tip close by gets a kick away from the foot
  onStep(x, y, L) {
    const R = L.m(this.P.scareReach);
    for (const b of this.boids) {
      const dx = b.pos.x - x, dy = b.pos.y - y, d = Math.hypot(dx, dy);
      if (d < R && d > 0) b.vel.add(new Vec(dx / d, dy / d).mult(this.P.scare * (1 - d / R)));
    }
  },

  frame(ctx, L) {
    const P = this.P, B = this.boids, stones = L.stonesPx(), reach = L.m(P.stoneReach);
    // the Tips slider works live: new boids hatch next to existing ones, extra ones leave
    while (B.length < P.count) { const m = B[Math.floor(rand(B.length))] || new Boid(L.W / 2, L.H / 2, 0); const n = new Boid(m.pos.x + rand(-6, 6), m.pos.y + rand(-6, 6), 0); n.vel = m.vel.copy(); B.push(n); }
    if (B.length > P.count) B.length = P.count;
    // spatial grid: only check boids in nearby cells, so 800 boids stay fast
    const cs = Math.max(10, P.view), cols = Math.ceil(L.W / cs) + 1, grid = new Map();
    for (const b of B) {
      const k = Math.floor(b.pos.x / cs) + Math.floor(b.pos.y / cs) * cols;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(b);
    }
    const view2 = P.view * P.view, sep2 = P.sepDist * P.sepDist;

    for (const b of B) {
      const sep = new Vec(), ali = new Vec(), coh = new Vec();
      let ns = 0, nn = 0;
      const gx = Math.floor(b.pos.x / cs), gy = Math.floor(b.pos.y / cs);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const cell = grid.get(gx + ox + (gy + oy) * cols);
        if (!cell) continue;
        for (const o of cell) {
          if (o === b) continue;
          const dx = b.pos.x - o.pos.x, dy = b.pos.y - o.pos.y, d2 = dx * dx + dy * dy;
          if (d2 > view2) continue;
          ali.add(o.vel); coh.add(o.pos); nn++;
          if (d2 < sep2 && d2 > 0) { sep.add(new Vec(dx / d2, dy / d2)); ns++; }
        }
      }
      if (ns) b.acc.add(b.steer(sep, P).mult(P.sepW));
      if (nn) {
        b.acc.add(b.steer(ali, P).mult(P.aliW));
        coh.div(nn).sub(b.pos);
        b.acc.add(b.steer(coh, P).mult(P.cohW));
      }
      // flow field: noise gives an angle at every spot on the floor, slowly changing over time
      const a = noise(b.pos.x * 0.0018, b.pos.y * 0.0018, L.time * 0.03) * Math.PI * 4;
      b.acc.add(b.steer(Vec.fromAngle(a), P).mult(P.flowW));
      // keystones: a pull toward the closest one, only when it's within reach
      if (P.stoneW > 0) for (const s of stones) {
        const dx = s.x - b.pos.x, dy = s.y - b.pos.y, d = Math.hypot(dx, dy);
        if (d < reach + s.r && d > s.r) b.acc.add(b.steer(new Vec(dx, dy), P).mult(P.stoneW * (1 - (d - s.r) / reach)));
      }
      if (L.mouse.down && !L.editLayout) b.acc.add(b.steer(new Vec(L.mouse.x - b.pos.x, L.mouse.y - b.pos.y), P).mult(1.5));
    }

    const p = pen(ctx, L, P.draw, P.drawGap), w = 0.8 * L.look.weight;
    for (const b of B) {
      b.prev.set(b.pos.x, b.pos.y);
      b.vel.add(b.acc).limit(Math.max(P.maxSpeed, b.vel.mag() * 0.95));   // a scare can go faster, then slows down
      b.pos.add(b.vel);
      b.acc.set(0, 0);
      if (P.shape !== "none") {
        const key = P.shape + P.shapeAmt + "/" + P.shapeScale;     // a new shaper when a shape setting changes
        if (b.shapeKey !== key) { b.shape = shaper(P.shape, { h: b.vel.heading(), amt: P.shapeAmt, scale: P.shapeScale, z: 5.1, stones }); b.shapeKey = key; }
        b.vel.rotate(b.shape.turn(b.pos, b.vel.heading(), b.vel.mag()));
      }
      // wrap around the edges; don't draw the jump across the floor
      let wrapped = false;
      if (b.pos.x < 0) { b.pos.x += L.W; wrapped = true; } else if (b.pos.x > L.W) { b.pos.x -= L.W; wrapped = true; }
      if (b.pos.y < 0) { b.pos.y += L.H; wrapped = true; } else if (b.pos.y > L.H) { b.pos.y -= L.H; wrapped = true; }
      const step = Math.hypot(b.pos.x - b.prev.x, b.pos.y - b.prev.y), d = b.dist || 0;
      if (!wrapped) p.seg(b.prev.x, b.prev.y, b.pos.x, b.pos.y, { w, a: 0.55, d0: d, d1: d + step, f: 1 });
      b.dist = d + step;
    }
    p.done();           // the pen batches all boids into one stroke, much faster than one per boid
  }
});
