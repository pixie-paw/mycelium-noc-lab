// filters-more.js: effects borrowed from other media.
//
// filters.js has the classic creative coding filters. This file adds looks from
// film, print, video, music, science imaging, textiles and stage lighting.
// They plug into the same stack, so you can mix them with the others.
// Same recipe as filters.js: apply(src, dst, P, F, instance) paints src's new look into dst.
import { LAB, noise, rand } from "./core.js";

(() => {
  const L = LAB;
  const WARM = [246, 244, 238];
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rgba = (h, a) => "rgba(" + hexRgb(h) + "," + a + ")";

  // =============================== FILM ===============================

  // Halation: on real film, bright light bounces off the back of the film and comes back
  // as a reddish glow around bright edges. We blur only the bright parts and tint them.
  L.FILTERS.halation = {
    cat: "Film", name: "Halation",
    about: "The warm red glow you see around bright lights on analog film. Only the brightest parts bleed.",
    params: [
      { id: "radius", label: "Spread", min: 1, max: 40, step: 0.5, value: 10, hint: "How far the red glow spreads out." },
      { id: "amount", label: "Strength", min: 0, max: 2, step: 0.05, value: 0.9 },
      { id: "color", label: "Glow colour", type: "color", value: "#ff4a1c" }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, t = F.canvas("hal", w, h).ctx;
      ctx.drawImage(src, 0, 0, w, h);
      t.globalCompositeOperation = "source-over"; t.filter = "blur(" + P.radius + "px) brightness(1.4)";
      t.fillStyle = "#000"; t.fillRect(0, 0, w, h); t.drawImage(src, 0, 0, w, h); t.filter = "none";
      t.globalCompositeOperation = "multiply"; t.fillStyle = P.color; t.fillRect(0, 0, w, h);   // tint the blur
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(1, P.amount); ctx.drawImage(t.canvas, 0, 0);
      if (P.amount > 1) { ctx.globalAlpha = P.amount - 1; ctx.drawImage(t.canvas, 0, 0); }
    }
  };

  // Light leaks: light sneaking into an old camera paints soft orange blobs that drift.
  L.FILTERS.lightleak = {
    cat: "Film", name: "Light leaks",
    about: "Soft warm blobs of light drifting over the frame, like light sneaking into an old camera.",
    params: [
      { id: "amount", label: "Strength", min: 0, max: 1, step: 0.02, value: 0.45 },
      { id: "a", label: "Colour A", type: "color", value: "#ff7a2e" },
      { id: "b", label: "Colour B", type: "color", value: "#ff2e7e" },
      { id: "speed", label: "Drift speed", min: 0, max: 2, step: 0.05, value: 0.3 }
    ],
    apply(src, dst, P) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, t = L.time * P.speed;
      ctx.drawImage(src, 0, 0, w, h);
      ctx.globalCompositeOperation = "screen";
      [[P.a, 0], [P.b, 40], [P.a, 80]].forEach(([col, seed]) => {
        // noise moves each blob slowly around the edges of the frame
        const x = noise(t * 0.3, seed) * w * 1.4 - w * 0.2, y = noise(seed, t * 0.3) * h * 1.4 - h * 0.2;
        const r = (0.3 + noise(t * 0.2, seed + 7) * 0.5) * Math.max(w, h);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(col, P.amount)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      });
    }
  };

  // Vignette: the corners get darker, the way most lenses do.
  L.FILTERS.vignette = {
    cat: "Film", name: "Vignette",
    about: "Darkens the edges and corners, like most camera lenses do, so your eye goes to the middle.",
    params: [
      { id: "amount", label: "Darkness", min: 0, max: 1, step: 0.02, value: 0.7 },
      { id: "size", label: "Clear middle", min: 0, max: 0.9, step: 0.02, value: 0.35, hint: "How big the untouched part in the middle is." }
    ],
    apply(src, dst, P) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, r = Math.hypot(w, h) / 2;
      ctx.drawImage(src, 0, 0, w, h);
      const g = ctx.createRadialGradient(w / 2, h / 2, r * P.size, w / 2, h / 2, r);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0," + P.amount + ")");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  };

  // Gate weave: in an old projector the film never sits perfectly still, so the frame
  // jitters a pixel or two and the brightness flickers.
  L.FILTERS.gateweave = {
    cat: "Film", name: "Gate weave + flicker",
    about: "The tiny wobble and brightness flicker of film running through an old projector.",
    params: [
      { id: "weave", label: "Wobble", min: 0, max: 8, step: 0.1, value: 1.5, hint: "How many pixels the frame drifts." },
      { id: "flicker", label: "Flicker", min: 0, max: 0.5, step: 0.01, value: 0.12 }
    ],
    apply(src, dst, P) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, t = L.time;
      const dx = (noise(t * 3, 1) - 0.5) * 2 * P.weave, dy = (noise(1, t * 3) - 0.5) * 2 * P.weave;
      ctx.globalAlpha = 1 - P.flicker * Math.random();
      ctx.drawImage(src, dx, dy, w, h);
    }
  };

  // =============================== PRINT ===============================

  // Risograph: a stencil printer that prints one ink colour at a time. The layers never
  // line up perfectly (misregistration) and the ink is grainy. We print on paper, so
  // the bright branches become ink and the black becomes paper.
  L.FILTERS.riso = {
    cat: "Print", name: "Risograph",
    about: "Two grainy ink layers printed slightly out of line on paper, like a risograph print. The branches become ink and the background becomes paper.",
    params: [
      { id: "ink1", label: "Ink 1", type: "color", value: "#ff48b0" },
      { id: "ink2", label: "Ink 2", type: "color", value: "#0078bf" },
      { id: "paper", label: "Paper", type: "color", value: "#f2ede3" },
      { id: "offset", label: "Misregistration", min: 0, max: 12, step: 0.5, value: 3, hint: "How far the two ink layers are shifted from each other." },
      { id: "grain", label: "Grain", min: 0, max: 1, step: 0.02, value: 0.45 },
      { id: "gain", label: "Ink amount", min: 0.3, max: 5, step: 0.05, value: 2 }
    ],
    apply(src, dst, P, F) {
      const s = 2, w = Math.ceil(dst.width / s), h = Math.ceil(dst.height / s);
      const d = F.sample(src, w, h).data, ctx = dst.ctx;
      ctx.fillStyle = P.paper; ctx.fillRect(0, 0, dst.width, dst.height);
      ctx.globalCompositeOperation = "multiply";
      [[P.ink1, 0, 1], [P.ink2, P.offset, 0.75]].forEach(([ink, off, k], li) => {
        const c = F.canvas("riso" + li, w, h), x = c.ctx, img = x.createImageData(w, h), o = img.data, [r, g, b] = hexRgb(ink);
        for (let i = 0; i < w * h; i++) {
          const v = Math.min(1, F.lum(d, i) * P.gain * k);
          const on = v > (1 - P.grain) * 0.5 + Math.random() * P.grain;   // grainy threshold: ink either lands or it doesn't
          o[4 * i] = r; o[4 * i + 1] = g; o[4 * i + 2] = b; o[4 * i + 3] = on ? 235 : 0;
        }
        x.putImageData(img, 0, 0);
        ctx.drawImage(c, off, off * 0.6, w * s, h * s);
      });
    }
  };

  // CMYK halftone: magazines print with four inks (cyan, magenta, yellow, black), each as a
  // grid of dots at its own angle, so the grids don't clash. On paper, like a real print.
  L.FILTERS.cmyk = {
    cat: "Print", name: "CMYK halftone",
    about: "Four rotated dot grids in cyan, magenta, yellow and black on paper, like a magazine print. White branches print in black; put a gradient map before it to get colour.",
    params: [
      { id: "cell", label: "Dot spacing", min: 3, max: 20, step: 0.5, value: 6 },
      { id: "gain", label: "Ink amount", min: 0.3, max: 5, step: 0.05, value: 2.2 },
      { id: "paper", label: "Paper", type: "color", value: "#f5f1e8" }
    ],
    apply(src, dst, P, F) {
      const W = dst.width, H = dst.height, c = P.cell, ctx = dst.ctx;
      const sw = Math.ceil(W / 3), sh = Math.ceil(H / 3), d = F.sample(src, sw, sh).data;
      const at = (x, y, ch) => { const i = (Math.min(sh - 1, Math.max(0, Math.floor(y / 3))) * sw + Math.min(sw - 1, Math.max(0, Math.floor(x / 3)))) * 4; return d[i + ch] / 255; };
      ctx.fillStyle = P.paper; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "multiply";
      const screens = [["#00aeef", 15, 0], ["#ec008c", 75, 1], ["#fff200", 0, 2], ["#231f20", 45, 3]];
      const R = Math.hypot(W, H);
      for (const [col, deg, ch] of screens) {
        const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        ctx.fillStyle = col; ctx.beginPath();
        for (let u = -R / 2; u < R / 2; u += c) for (let v = -R / 2; v < R / 2; v += c) {
          const x = W / 2 + u * ca - v * sa, y = H / 2 + u * sa + v * ca;
          if (x < -c || y < -c || x > W + c || y > H + c) continue;
          // under colour removal: what all three colours share goes to black ink
          const r = at(x, y, 0), g = at(x, y, 1), b = at(x, y, 2), k = Math.min(r, g, b);
          const ink = Math.min(1, (ch === 3 ? k : [r, g, b][ch] - k) * P.gain);
          if (ink < 0.04) continue;
          const rad = c * 0.55 * Math.sqrt(ink);
          ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
  };

  // Cyanotype: the blue photographic print you make in the sun. Paper turns blue where light
  // hits it, and stays white where an object blocks the light. That's a photogram,
  // so the branches come out white on Prussian blue.
  let paperTex = null;
  L.FILTERS.cyanotype = {
    cat: "Print", name: "Cyanotype",
    about: "A sun print: Prussian blue paper with the branches left white, with uneven brushed edges and paper texture. Fits the photogram idea of our style lab.",
    params: [
      { id: "blue", label: "Blue", type: "color", value: "#123f7a" },
      { id: "white", label: "Paper white", type: "color", value: "#eef2ea" },
      { id: "gain", label: "Exposure", min: 0.3, max: 5, step: 0.05, value: 2 },
      { id: "texture", label: "Paper texture", min: 0, max: 1, step: 0.02, value: 0.5 }
    ],
    apply(src, dst, P, F) {
      // work at half size (it's soft anyway), the blotchy coating comes from a noise texture made once
      const s = 2, w = Math.ceil(dst.width / s), h = Math.ceil(dst.height / s), img = F.sample(src, w, h), d = img.data;
      const B = hexRgb(P.blue), Wt = hexRgb(P.white), blot = blotches(w, h);
      for (let i = 0; i < w * h; i++) {
        const b = 1 + (blot[i] - 0.5) * 0.5 * P.texture;          // uneven blue, like a hand-coated sheet
        const v = Math.min(1, F.lum(d, i) * P.gain);
        for (let c = 0; c < 3; c++) d[4 * i + c] = (B[c] * b) * (1 - v) + Wt[c] * v;
        d[4 * i + 3] = 255;
      }
      const c = F.canvas("cyano", w, h); c.ctx.putImageData(img, 0, 0);
      dst.ctx.drawImage(c, 0, 0, dst.width, dst.height);
      if (P.texture > 0) {
        if (!paperTex) {
          const c = document.createElement("canvas"); c.width = c.height = 200;
          const x = c.getContext("2d"), t = x.createImageData(200, 200);
          for (let i = 0; i < t.data.length; i += 4) { const v = 205 + Math.random() * 50; t.data[i] = t.data[i + 1] = t.data[i + 2] = v; t.data[i + 3] = 255; }
          x.putImageData(t, 0, 0); paperTex = c;
        }
        dst.ctx.globalCompositeOperation = "multiply"; dst.ctx.globalAlpha = P.texture;
        dst.ctx.fillStyle = dst.ctx.createPattern(paperTex, "repeat"); dst.ctx.fillRect(0, 0, dst.width, dst.height);
      }
    }
  };
  let blotCache = null;
  function blotches(w, h) {
    if (blotCache && blotCache.w === w && blotCache.h === h) return blotCache.v;
    const v = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) v[y * w + x] = noise(x * 0.02, y * 0.02, 5);
    blotCache = { w, h, v };
    return v;
  }

  // =============================== VIDEO ===============================

  // VHS: worn tape. Lines slide sideways, colours bleed, and a noisy tracking band rolls by.
  L.FILTERS.vhs = {
    cat: "Video", name: "VHS",
    about: "Worn videotape: wobbling lines, colours that bleed sideways and a noisy tracking band rolling through the picture.",
    params: [
      { id: "wobble", label: "Line wobble", min: 0, max: 12, step: 0.2, value: 3 },
      { id: "bleed", label: "Colour bleed", min: 0, max: 12, step: 0.5, value: 4 },
      { id: "band", label: "Tracking band", min: 0, max: 1, step: 0.02, value: 0.5 },
      { id: "noise", label: "Noise", min: 0, max: 1, step: 0.02, value: 0.3 }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, t = L.time, strip = 3;
      const bandY = ((t * 0.15) % 1.3 - 0.15) * h, bandH = h * 0.08;
      // 1. every thin strip of rows gets its own sideways shift
      const tmp = F.canvas("vhs", w, h), x = tmp.ctx;
      x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += strip) {
        let dx = (noise(y * 0.02, t * 2) - 0.5) * 2 * P.wobble;
        if (Math.abs(y - bandY) < bandH) dx += (Math.random() - 0.5) * 30 * P.band;
        x.drawImage(src, 0, y * src.height / h, src.width, strip * src.height / h, dx, y, w, strip);
      }
      // 2. colour bleed: red one way, blue the other
      ctx.globalCompositeOperation = "lighter";
      [["#f00", P.bleed], ["#0f0", 0], ["#00f", -P.bleed * 0.6]].forEach(([col, dx], i) => {
        const c = F.canvas("vhsc" + i, w, h).ctx;
        c.globalCompositeOperation = "source-over"; c.fillStyle = "#000"; c.fillRect(0, 0, w, h);
        c.drawImage(tmp, dx, 0); c.globalCompositeOperation = "multiply"; c.fillStyle = col; c.fillRect(0, 0, w, h);
        ctx.drawImage(c.canvas, 0, 0);
      });
      // 3. snow in the tracking band and a little everywhere
      ctx.globalCompositeOperation = "source-over";
      const n = Math.round(w * h * 0.002 * P.noise);
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      for (let i = 0; i < n; i++) { const yy = Math.random() < 0.6 ? bandY + (Math.random() - 0.5) * bandH * 2 : Math.random() * h; ctx.fillRect(Math.random() * w, yy, rand(2, 10), 1); }
    }
  };

  // Pixel sorting: find runs of bright pixels and sort them by brightness, which smears
  // the image into streaks. A glitch art classic (Kim Asendorf made it famous).
  L.FILTERS.pixelsort = {
    cat: "Video", name: "Pixel sort",
    about: "Finds runs of bright pixels and sorts them by brightness, so the branches melt into streaks. A glitch art classic.",
    params: [
      { id: "dir", label: "Direction", type: "select", options: ["Down", "Right"], value: "Down" },
      { id: "threshold", label: "Threshold", min: 0.01, max: 0.8, step: 0.01, value: 0.08, hint: "Only pixels brighter than this get sorted. Lower = longer streaks." },
      { id: "res", label: "Resolution", min: 1, max: 4, step: 1, value: 2, hint: "Higher numbers sort a smaller picture, which is faster but blockier." }
    ],
    apply(src, dst, P, F) {
      const s = P.res, w = Math.ceil(dst.width / s), h = Math.ceil(dst.height / s);
      const img = F.sample(src, w, h), d = img.data, down = P.dir === "Down";
      const lines = down ? w : h, len = down ? h : w;
      const idx = (a, b) => (down ? b * w + a : a * w + b) * 4;
      for (let a = 0; a < lines; a++) {
        let b = 0;
        while (b < len) {
          while (b < len && F.lum(d, idx(a, b) / 4) < P.threshold) b++;
          const start = b;
          while (b < len && F.lum(d, idx(a, b) / 4) >= P.threshold) b++;
          if (b - start < 2) continue;
          const run = [];
          for (let k = start; k < b; k++) { const i = idx(a, k); run.push([d[i], d[i + 1], d[i + 2], d[i] + d[i + 1] + d[i + 2]]); }
          run.sort((p, q) => p[3] - q[3]);
          run.forEach((px, k) => { const i = idx(a, start + k); d[i] = px[0]; d[i + 1] = px[1]; d[i + 2] = px[2]; });
        }
      }
      const c = F.canvas("psort", w, h); c.ctx.putImageData(img, 0, 0);
      dst.ctx.imageSmoothingEnabled = false; dst.ctx.drawImage(c, 0, 0, w * s, h * s); dst.ctx.imageSmoothingEnabled = true;
    }
  };

  // CRT: an old tube screen. Dark gaps between scan lines, a red-green-blue stripe mask,
  // a bulging (curved) glass and darker corners.
  L.FILTERS.crt = {
    cat: "Video", name: "CRT screen",
    about: "An old tube TV: dark scan lines, the red, green and blue stripes of the shadow mask, and curved glass.",
    params: [
      { id: "lines", label: "Scan lines", min: 0, max: 1, step: 0.02, value: 0.5 },
      { id: "mask", label: "RGB mask", min: 0, max: 1, step: 0.02, value: 0.5 },
      { id: "curve", label: "Curvature", min: 0, max: 0.3, step: 0.01, value: 0.08 },
      { id: "pitch", label: "Line spacing", min: 2, max: 8, step: 1, value: 3 }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, ctx = dst.ctx;
      if (P.curve > 0) {
        // barrel distortion: every output pixel looks up a point pushed outward from the centre
        const s = 2, sw = Math.ceil(w / s), sh = Math.ceil(h / s), inn = F.sample(src, sw, sh).data;
        const c = F.canvas("crt", sw, sh), o = c.ctx.createImageData(sw, sh), od = o.data;
        for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
          const u = x / sw * 2 - 1, v = y / sh * 2 - 1, r2 = u * u + v * v;
          const k = 1 + P.curve * r2, su = u * k, sv = v * k;
          const j = (y * sw + x) * 4;
          if (Math.abs(su) > 1 || Math.abs(sv) > 1) { od[j + 3] = 255; continue; }
          const i = ((((sv + 1) / 2 * sh) | 0) * sw + (((su + 1) / 2 * sw) | 0)) * 4;
          od[j] = inn[i]; od[j + 1] = inn[i + 1]; od[j + 2] = inn[i + 2]; od[j + 3] = 255;
        }
        c.ctx.putImageData(o, 0, 0);
        ctx.drawImage(c, 0, 0, w, h);
      } else ctx.drawImage(src, 0, 0, w, h);
      ctx.globalCompositeOperation = "multiply";
      if (P.mask > 0) {      // vertical red, green and blue stripes
        const m = F.canvas("crtmask", 3, 1), mx = m.ctx;
        ["#f00", "#0f0", "#00f"].forEach((col, i) => { mx.fillStyle = col; mx.fillRect(i, 0, 1, 1); });
        ctx.globalAlpha = P.mask; ctx.fillStyle = ctx.createPattern(m, "repeat"); ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
      }
      if (P.lines > 0) {
        ctx.fillStyle = "rgba(0,0,0," + P.lines + ")";
        for (let y = 0; y < h; y += P.pitch) ctx.fillRect(0, y, w, Math.max(1, P.pitch / 2));
      }
      ctx.globalCompositeOperation = "source-over";
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.hypot(w, h) / 2);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.6)"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  };

  // Slit-scan: every row of the picture comes from a different moment in time.
  // The top is now, the bottom is a second ago, so movement gets stretched and bent.
  const slitFrames = {};
  L.FILTERS.slitscan = {
    cat: "Video", name: "Slit-scan",
    about: "Each row (or column) shows a different moment: one edge is now, the other is up to a few seconds ago. Movement gets stretched and bent, like the stargate scene in 2001.",
    params: [
      { id: "delay", label: "Time span (frames)", min: 2, max: 120, step: 1, value: 45 },
      { id: "dir", label: "Direction", type: "select", options: ["Top to bottom", "Left to right"], value: "Top to bottom" }
    ],
    apply(src, dst, P, F, inst) {
      const s = 2, w = Math.ceil(dst.width / s), h = Math.ceil(dst.height / s);
      const buf = slitFrames[inst.uid] = slitFrames[inst.uid] || { frames: [], w, h };
      if (buf.w !== w || buf.h !== h) { buf.frames = []; buf.w = w; buf.h = h; }
      const c = buf.frames.length >= 120 ? buf.frames.pop() : document.createElement("canvas");
      c.width = w; c.height = h; c.getContext("2d").drawImage(src, 0, 0, w, h);
      buf.frames.unshift(c);                                   // newest first
      const n = Math.min(buf.frames.length, P.delay), ctx = dst.ctx, vertical = P.dir === "Top to bottom";
      const parts = vertical ? h : w;
      for (let i = 0; i < parts; i++) {
        const f = buf.frames[Math.min(n - 1, Math.floor(i / parts * n))];
        if (vertical) ctx.drawImage(f, 0, i, w, 1, 0, i * s, w * s, s); else ctx.drawImage(f, i, 0, 1, h, i * s, 0, s, h * s);
      }
    }
  };

  // =============================== MUSIC ===============================

  // Music pulse: load a song, and its bass makes the picture pulse and its beats flash.
  // This is how the style lab reacted to music, as a filter you can put on anything.
  const music = { ctx: null, an: null, el: null, data: null, bass: 0, avg: 0, flash: 0, name: "" };
  function analyse() {
    if (!music.an) return;
    music.an.getByteFrequencyData(music.data);
    let s = 0; for (let i = 1; i < 12; i++) s += music.data[i];
    const bass = s / 11 / 255;
    music.avg = music.avg * 0.95 + bass * 0.05;
    if (bass > music.avg * 1.35 && bass > 0.3) music.flash = 1;   // a beat: much louder than the recent average
    music.flash *= 0.9;
    music.bass = bass;
  }
  L.FILTERS.music = {
    cat: "Music", name: "Music pulse",
    about: "Load a song: the bass makes the picture swell and brighten, and the beats flash. The music plays in this browser only.",
    params: [
      { id: "amount", label: "Brightness pulse", min: 0, max: 3, step: 0.05, value: 1.2 },
      { id: "zoom", label: "Zoom pulse", min: 0, max: 0.2, step: 0.005, value: 0.04 },
      { id: "flash", label: "Beat flash", min: 0, max: 1, step: 0.02, value: 0.4 }
    ],
    // extra buttons on the filter card (ui.js calls this)
    extra(box) {
      const row = document.createElement("div"); row.className = "row";
      const btn = document.createElement("button"); btn.className = "btn"; btn.textContent = music.name ? "Change song" : "Load a song";
      btn.dataset.tip = "Pick an audio file from your computer. It plays here and nothing is uploaded.";
      const stop = document.createElement("button"); stop.className = "btn"; stop.textContent = "Pause";
      stop.dataset.tip = "Pause or play the song.";
      const name = document.createElement("span"); name.className = "note"; name.textContent = music.name || "No song loaded";
      const file = document.createElement("input"); file.type = "file"; file.accept = "audio/*"; file.hidden = true;
      btn.onclick = () => file.click();
      stop.onclick = () => { if (!music.el) return; if (music.el.paused) { music.el.play(); stop.textContent = "Pause"; } else { music.el.pause(); stop.textContent = "Play"; } };
      file.onchange = () => {
        const f = file.files[0]; if (!f) return;
        if (!music.ctx) {
          music.ctx = new AudioContext(); music.an = music.ctx.createAnalyser(); music.an.fftSize = 512;
          music.data = new Uint8Array(music.an.frequencyBinCount);
          music.el = new Audio(); music.el.loop = true;
          music.ctx.createMediaElementSource(music.el).connect(music.an); music.an.connect(music.ctx.destination);
        }
        music.el.src = URL.createObjectURL(f); music.el.play(); music.ctx.resume();
        music.name = f.name; name.textContent = f.name; btn.textContent = "Change song"; stop.textContent = "Pause";
      };
      row.append(btn, stop, file); box.append(row, name);
    },
    apply(src, dst, P) {
      analyse();
      const w = dst.width, h = dst.height, ctx = dst.ctx, z = 1 + music.bass * P.zoom;
      ctx.translate(w / 2, h / 2); ctx.scale(z, z); ctx.translate(-w / 2, -h / 2);
      ctx.drawImage(src, 0, 0, w, h);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const extra = music.bass * P.amount;
      ctx.globalCompositeOperation = "lighter";
      if (extra > 0) { ctx.globalAlpha = Math.min(1, extra); ctx.drawImage(src, 0, 0, w, h); }
      if (music.flash * P.flash > 0.01) { ctx.globalAlpha = music.flash * P.flash * 0.35; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    }
  };

  // Equalizer: the picture read like a sound spectrum. Each column's brightness becomes a bar.
  L.FILTERS.equalizer = {
    cat: "Music", name: "Equalizer bars",
    about: "Reads the picture like a sound spectrum: each column's brightness becomes a bar of LED segments, mirrored around the middle like a music visualiser.",
    params: [
      { id: "bars", label: "Bars", min: 8, max: 160, step: 1, value: 48 },
      { id: "gain", label: "Height", min: 0.5, max: 10, step: 0.1, value: 4 },
      { id: "mix", label: "Show picture", min: 0, max: 1, step: 0.02, value: 0.35, hint: "How much of the original picture stays visible behind the bars." }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, n = P.bars;
      ctx.globalAlpha = P.mix; ctx.drawImage(src, 0, 0, w, h); ctx.globalAlpha = 1;
      const d = F.sample(src, n, 24).data, bw = w / n, seg = 6;
      ctx.fillStyle = "rgb(" + WARM + ")";
      for (let i = 0; i < n; i++) {
        let s = 0; for (let y = 0; y < 24; y++) s += F.lum(d, y * n + i);
        const v = Math.min(1, s / 24 * P.gain), bh = v * h / 2;
        for (let y = 0; y < bh; y += seg) { ctx.fillRect(i * bw + 1, h / 2 - y - seg + 1, bw - 2, seg - 2); ctx.fillRect(i * bw + 1, h / 2 + y, bw - 2, seg - 2); }
      }
    }
  };

  // =============================== SCIENCE ===============================

  // Thermal camera: warm things glow yellow-white, cold things are purple-black.
  const THERMAL = [[0, 0, 0], [40, 0, 90], [140, 0, 140], [230, 40, 40], [255, 150, 0], [255, 240, 120], [255, 255, 255]];
  L.FILTERS.thermal = {
    cat: "Science", name: "Thermal camera",
    about: "The colours of an infrared camera: cold is black and purple, warm goes through red and orange to white. The brightest branches read as the hottest.",
    params: [
      { id: "gain", label: "Heat", min: 0.3, max: 5, step: 0.05, value: 1.8 },
      { id: "blur", label: "Softness", min: 0, max: 12, step: 0.5, value: 3, hint: "Thermal cameras are blurry, heat spreads out." }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, t = F.canvas("thermb", w, h).ctx;
      t.filter = P.blur ? "blur(" + P.blur + "px)" : "none"; t.drawImage(src, 0, 0, w, h); t.filter = "none";
      const img = t.getImageData(0, 0, w, h), d = img.data, n = THERMAL.length - 1;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.min(1, (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255 * P.gain) * n, k = Math.min(n - 1, v | 0), f = v - k;
        for (let c = 0; c < 3; c++) d[i + c] = THERMAL[k][c] + (THERMAL[k + 1][c] - THERMAL[k][c]) * f;
      }
      dst.ctx.putImageData(img, 0, 0);
    }
  };

  // Microscope: a round field of view, soft focus towards the edge, a slight tint and a scale bar.
  L.FILTERS.microscope = {
    cat: "Science", name: "Microscope",
    about: "Looks like a slide under a microscope: a round field of view, soft focus at the edges, a faint tint and a scale bar. Nice for the mycelium story.",
    params: [
      { id: "size", label: "Field size", min: 0.3, max: 1.2, step: 0.01, value: 0.92 },
      { id: "blur", label: "Edge softness", min: 0, max: 12, step: 0.5, value: 4 },
      { id: "tint", label: "Tint", type: "color", value: "#d8ffe0" }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, r = Math.min(w, h) / 2 * P.size, cx = w / 2, cy = h / 2;
      const soft = F.canvas("micro", w, h).ctx;
      soft.filter = "blur(" + P.blur + "px)"; soft.drawImage(src, 0, 0, w, h); soft.filter = "none";
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(soft.canvas, 0, 0);
      // sharp in the middle, fading into the blurry copy towards the edge
      const sharp = F.canvas("micro2", w, h).ctx;
      sharp.globalCompositeOperation = "source-over"; sharp.clearRect(0, 0, w, h); sharp.drawImage(src, 0, 0, w, h);
      const g = sharp.createRadialGradient(cx, cy, r * 0.35, cx, cy, r);
      g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)");
      sharp.globalCompositeOperation = "destination-in"; sharp.fillStyle = g; sharp.fillRect(0, 0, w, h);
      ctx.drawImage(sharp.canvas, 0, 0);
      ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = P.tint; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
      const v = ctx.createRadialGradient(cx, cy, r * 0.75, cx, cy, r);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.7)"); ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2;
      const bx = cx + r * 0.35, by = cy + r * 0.72;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + r * 0.25, by); ctx.stroke();
      ctx.font = Math.max(10, r * 0.05) + "px ui-monospace, monospace"; ctx.fillText("100 µm", bx, by - 6);
    }
  };

  // Edge detection (Sobel): finds where brightness changes fast. Every branch becomes a pair
  // of thin outlines, which looks a lot like the walls of real hyphae under a microscope.
  function sobel(d, w, h, F) {
    const lum = new Float32Array(w * h), mag = new Float32Array(w * h), ang = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) lum[i] = F.lum(d, i);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = -lum[i - w - 1] - 2 * lum[i - 1] - lum[i + w - 1] + lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1];
      const gy = -lum[i - w - 1] - 2 * lum[i - w] - lum[i - w + 1] + lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1];
      mag[i] = Math.hypot(gx, gy); ang[i] = Math.atan2(gy, gx);
    }
    return { lum, mag, ang };
  }
  L.FILTERS.edges = {
    cat: "Science", name: "Edge detection",
    about: "The Sobel filter from image processing: it keeps only the places where brightness changes, so each branch turns into a double outline, like the walls of real hyphae.",
    params: [
      { id: "res", label: "Detail", min: 1, max: 4, step: 1, value: 1, hint: "1 is full detail, higher numbers work on a smaller picture (faster, chunkier)." },
      { id: "gain", label: "Strength", min: 0.5, max: 10, step: 0.1, value: 3 },
      { id: "color", label: "Colour", type: "color", value: "#f6f4ee" }
    ],
    apply(src, dst, P, F) {
      const s = P.res, w = Math.ceil(dst.width / s), h = Math.ceil(dst.height / s);
      const img = F.sample(src, w, h), d = img.data, { mag } = sobel(d, w, h, F), [r, g, b] = hexRgb(P.color);
      for (let i = 0; i < w * h; i++) { const v = Math.min(1, mag[i] * P.gain); d[4 * i] = r * v; d[4 * i + 1] = g * v; d[4 * i + 2] = b * v; d[4 * i + 3] = 255; }
      const c = F.canvas("edges", w, h); c.ctx.putImageData(img, 0, 0);
      dst.ctx.drawImage(c, 0, 0, w * s, h * s);
    }
  };

  // =============================== TEXTILE ===============================

  L.FILTERS.crossstitch = {
    cat: "Textile", name: "Cross-stitch",
    about: "Each cell becomes a little X of thread on dark fabric, brighter cells get a fuller stitch. Like a hand-embroidered pattern.",
    params: [
      { id: "cell", label: "Stitch size", min: 4, max: 24, step: 1, value: 8 },
      { id: "thread", label: "Thread", type: "color", value: "#f6f4ee" },
      { id: "fabric", label: "Fabric", type: "color", value: "#15161a" },
      { id: "gain", label: "Brightness", min: 0.5, max: 6, step: 0.1, value: 2.5 }
    ],
    apply(src, dst, P, F) {
      const c = P.cell, cols = Math.ceil(dst.width / c), rows = Math.ceil(dst.height / c), d = F.sample(src, cols, rows).data, ctx = dst.ctx;
      ctx.fillStyle = P.fabric; ctx.fillRect(0, 0, dst.width, dst.height);
      ctx.fillStyle = "rgba(255,255,255,0.05)";           // the holes of the aida cloth
      for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) ctx.fillRect(x * c - 0.5, y * c - 0.5, 1, 1);
      ctx.lineCap = "round"; ctx.strokeStyle = P.thread;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const v = Math.min(1, F.lum(d, y * cols + x) * P.gain);
        if (v < 0.12) continue;
        ctx.globalAlpha = 0.4 + v * 0.6; ctx.lineWidth = c * (0.12 + v * 0.18);
        const m = c * 0.18;
        ctx.beginPath(); ctx.moveTo(x * c + m, y * c + m); ctx.lineTo(x * c + c - m, y * c + c - m);
        ctx.moveTo(x * c + c - m, y * c + m); ctx.lineTo(x * c + m, y * c + c - m); ctx.stroke();
      }
    }
  };

  L.FILTERS.weave = {
    cat: "Textile", name: "Woven fabric",
    about: "A plain weave: threads go over and under in a checker pattern, and the picture's brightness sets how light each thread is. Like a woven jacquard of the branches.",
    params: [
      { id: "cell", label: "Thread size", min: 3, max: 20, step: 1, value: 6 },
      { id: "gain", label: "Brightness", min: 0.5, max: 6, step: 0.1, value: 2.2 },
      { id: "dark", label: "Base thread", type: "color", value: "#1d1b22" }
    ],
    apply(src, dst, P, F) {
      const c = P.cell, cols = Math.ceil(dst.width / c), rows = Math.ceil(dst.height / c), d = F.sample(src, cols, rows).data, ctx = dst.ctx;
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, dst.width, dst.height);
      const [br, bg, bb] = hexRgb(P.dark);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const v = Math.min(1, F.lum(d, y * cols + x) * P.gain), over = (x + y) % 2 === 0;
        const col = (k, base) => Math.round(base + (WARM[k] - base) * v);
        ctx.fillStyle = "rgb(" + col(0, br) + "," + col(1, bg) + "," + col(2, bb) + ")";
        if (over) ctx.fillRect(x * c, y * c + c * 0.12, c, c * 0.76); else ctx.fillRect(x * c + c * 0.12, y * c, c * 0.76, c);
        ctx.fillStyle = "rgba(0,0,0,0.25)";       // a shadow line where the thread dives under
        if (over) ctx.fillRect(x * c, y * c + c * 0.7, c, c * 0.18); else ctx.fillRect(x * c + c * 0.7, y * c, c * 0.18, c);
      }
    }
  };

  L.FILTERS.embroidery = {
    cat: "Textile", name: "Embroidery",
    about: "Satin stitches: short shiny strokes laid along the branches (it reads their direction with the same edge detection as the Science filter).",
    params: [
      { id: "cell", label: "Stitch spacing", min: 3, max: 16, step: 1, value: 5 },
      { id: "len", label: "Stitch length", min: 1, max: 4, step: 0.1, value: 2 },
      { id: "thread", label: "Thread", type: "color", value: "#f4e9d0" },
      { id: "gain", label: "Brightness", min: 0.5, max: 6, step: 0.1, value: 2.5 }
    ],
    apply(src, dst, P, F) {
      const c = P.cell, w = Math.ceil(dst.width / c), h = Math.ceil(dst.height / c);
      const d = F.sample(src, w, h).data, { lum, ang } = sobel(d, w, h, F), ctx = dst.ctx;
      ctx.lineCap = "round";
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x, v = Math.min(1, lum[i] * P.gain);
        if (v < 0.15) continue;
        const a = ang[i] + Math.PI / 2, L2 = c * P.len * 0.5;     // along the branch, across the brightness change
        const cx = x * c + c / 2, cy = y * c + c / 2, dx = Math.cos(a) * L2, dy = Math.sin(a) * L2;
        ctx.strokeStyle = P.thread; ctx.globalAlpha = 0.35 + 0.65 * v; ctx.lineWidth = c * 0.45;
        ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = c * 0.12;           // the shine on the thread
        ctx.beginPath(); ctx.moveTo(cx - dx * 0.6, cy - dy * 0.6 - 0.5); ctx.lineTo(cx + dx * 0.6, cy + dy * 0.6 - 0.5); ctx.stroke();
      }
    }
  };

  // =============================== STAGE ===============================

  // LED matrix: every pixel becomes a round LED at a real pitch in millimetres, using the
  // floor's real size. Handy to preview what an LED floor or LED strips would look like.
  L.FILTERS.led = {
    cat: "Stage", name: "LED matrix",
    about: "Shows the picture as round LEDs at a real spacing (pitch), measured on the actual floor size. Use it to check what an LED surface with that pitch would show.",
    params: [
      { id: "pitch", label: "Pitch (mm)", min: 5, max: 100, step: 1, value: 25, hint: "Distance between two LEDs, centre to centre. Small = sharp but expensive, big = blocky." },
      { id: "size", label: "LED size", min: 0.2, max: 1, step: 0.05, value: 0.7 },
      { id: "off", label: "Unlit LEDs", min: 0, max: 0.3, step: 0.01, value: 0.07, hint: "How visible the LEDs are when they're off." },
      { id: "gain", label: "Brightness", min: 0.5, max: 5, step: 0.05, value: 1.6 }
    ],
    apply(src, dst, P, F) {
      // one pixel per LED in a tiny picture, blown up without smoothing, then cut into round dots
      const W = dst.width, H = dst.height, c = Math.max(2, Math.round(P.pitch / 1000 * L.ppm * W / L.W));
      const cols = Math.ceil(W / c), rows = Math.ceil(H / c), ctx = dst.ctx;
      const g = F.canvas("ledgrid", cols, rows), gx = g.ctx;
      gx.filter = "brightness(" + P.gain + ")"; gx.clearRect(0, 0, cols, rows); gx.drawImage(src, 0, 0, cols, rows); gx.filter = "none";
      const dot = F.canvas("leddot" + c + "-" + P.size, c, c), dx = dot.ctx;     // one LED: a round dot in a c × c tile
      dx.clearRect(0, 0, c, c); dx.fillStyle = "#fff"; dx.beginPath(); dx.arc(c / 2, c / 2, c * P.size / 2, 0, Math.PI * 2); dx.fill();
      if (P.off > 0) { ctx.globalAlpha = P.off; ctx.fillStyle = ctx.createPattern(dot, "repeat"); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      const t = F.canvas("ledbig", W, H), tx = t.ctx;
      tx.globalCompositeOperation = "source-over"; tx.clearRect(0, 0, W, H);
      tx.imageSmoothingEnabled = false; tx.drawImage(g, 0, 0, cols * c, rows * c); tx.imageSmoothingEnabled = true;
      tx.globalCompositeOperation = "destination-in"; tx.fillStyle = tx.createPattern(dot, "repeat"); tx.fillRect(0, 0, W, H);
      tx.globalCompositeOperation = "source-over";
      ctx.globalCompositeOperation = "lighter"; ctx.drawImage(t, 0, 0);
    }
  };

  // Laser show: thin saturated lines with a big bloom, plus beams fanning out from a
  // projector point to the brightest spots.
  L.FILTERS.laser = {
    cat: "Stage", name: "Laser show",
    about: "Turns the branches into thin saturated laser lines with a strong bloom, and adds beams that fan out from a projector at the bottom to the brightest points.",
    params: [
      { id: "color", label: "Laser colour", type: "color", value: "#00ff6a" },
      { id: "beams", label: "Beams", min: 0, max: 40, step: 1, value: 12 },
      { id: "bloom", label: "Bloom", min: 0, max: 30, step: 0.5, value: 8 },
      { id: "gain", label: "Strength", min: 0.5, max: 6, step: 0.1, value: 2.5 }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, s = 2, sw = Math.ceil(w / s), sh = Math.ceil(h / s);
      const img = F.sample(src, sw, sh), d = img.data, { mag } = sobel(d, sw, sh, F), [r, g, b] = hexRgb(P.color);
      const pts = [];
      for (let i = 0; i < sw * sh; i++) {
        const v = Math.min(1, (mag[i] * 0.6 + F.lum(d, i) * 0.6) * P.gain);
        d[4 * i] = r * v; d[4 * i + 1] = g * v; d[4 * i + 2] = b * v; d[4 * i + 3] = 255;
        if (v > 0.6 && Math.random() < 0.02) pts.push(i);
      }
      const c = F.canvas("laser", sw, sh); c.ctx.putImageData(img, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      if (P.bloom > 0) { ctx.filter = "blur(" + P.bloom + "px)"; ctx.drawImage(c, 0, 0, w, h); ctx.filter = "none"; }
      ctx.drawImage(c, 0, 0, w, h);
      // beams from the projector at the bottom middle to some of the bright points
      ctx.strokeStyle = rgba(P.color, 0.35); ctx.lineWidth = 1;
      const seedT = Math.floor(L.time * 4);
      for (let k = 0; k < Math.min(P.beams, pts.length); k++) {
        const i = pts[(k * 7919 + seedT * 31) % pts.length], x = (i % sw) * s, y = ((i / sw) | 0) * s;
        ctx.beginPath(); ctx.moveTo(w / 2, h + 5); ctx.lineTo(x, y); ctx.stroke();
      }
    }
  };
})();
