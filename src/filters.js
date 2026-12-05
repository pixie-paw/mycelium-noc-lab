// filters.js: post-processing filters, stacked like adjustment layers in Photoshop.
//
// After an experiment has drawn its frame (with glow), the picture goes through every
// filter in the Filters tab from top to bottom. Each filter gets the picture so far
// ("src") and paints its version into "dst". These are classic creative coding tricks:
// dithering, ASCII art, halftone, scan lines and video feedback.
//
// Filters run at normal screen pixels (not retina) to stay fast. Most of them first shrink
// the picture to a small grid (one pixel per cell) and then read that, which is very cheap.
//
// To add a filter: LAB.FILTERS.myFilter = { name, about, params: [...], apply(src, dst, P, F) }.
import { LAB } from "./core.js";

(() => {
  const L = LAB;
  const WARM = [246, 244, 238];

  // ---------- helpers every filter can use (passed in as F) ----------
  const scratch = {};
  // a reusable canvas by name, so we don't create new canvases every frame
  function canvas(name, w, h, read) {
    let c = scratch[name];
    if (!c) { c = scratch[name] = document.createElement("canvas"); c.ctx = c.getContext("2d", read ? { willReadFrequently: true } : undefined); }
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return c;
  }
  // shrink the picture to w x h and return its pixels (r, g, b, a for every pixel)
  function sample(src, w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const c = canvas("sample" + w + "x" + h, w, h, true);   // one per size, so filters don't fight over it
    c.ctx.imageSmoothingEnabled = true; c.ctx.imageSmoothingQuality = "medium";
    c.ctx.clearRect(0, 0, w, h);
    c.ctx.drawImage(src, 0, 0, w, h);
    return c.ctx.getImageData(0, 0, w, h);
  }
  // brightness of pixel i, 0..1 (the usual weights: our eyes see green brightest)
  const lum = (d, i) => (d[4 * i] * 0.299 + d[4 * i + 1] * 0.587 + d[4 * i + 2] * 0.114) / 255;
  const black = (ctx, w, h) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h); };
  const F = { canvas, sample, lum, black, WARM };

  // ---------- the stack: called by core.js every frame ----------
  // Gets the finished frame and returns the filtered one. Filters work at world size
  // (the floor in pixels, 200 per metre), so their sizes don't depend on your screen.
  L.applyFilters = first => {
    const on = L.filters.filter(f => f.on && L.FILTERS[f.type]);
    if (!on.length) return first;
    const fq = Math.min(1, L.q), W = Math.round(L.W * fq), H = Math.round(L.H * fq);   // big floors: filter a smaller picture
    let src = first;
    on.forEach((f, i) => {
      const dst = canvas(i % 2 ? "pingB" : "pingA", W, H);
      const ctx = dst.ctx;
      black(ctx, W, H);
      L.FILTERS[f.type].apply(src, dst, f.P, F, f);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.filter = "none";
      src = dst;
    });
    return src;
  };

  // ---------- Bayer matrices for ordered dithering ----------
  // A Bayer matrix is a grid of thresholds that are spread out as evenly as possible.
  // Compare each pixel with the threshold at its spot: brighter = white, darker = black.
  function bayer(n) {
    let m = [[0]];
    while (m.length < n) {
      const s = m.length, k = [];
      for (let y = 0; y < s * 2; y++) { k[y] = []; for (let x = 0; x < s * 2; x++) {
        const q = [[0, 2], [3, 1]][y < s ? 0 : 1][x < s ? 0 : 1];
        k[y][x] = 4 * m[y % s][x % s] + q;
      } }
      m = k;
    }
    return m.map(r => r.map(v => (v + 0.5) / (n * n)));
  }
  const BAYER = { 4: bayer(4), 8: bayer(8) };

  // 1. DITHER ----------------------------------------------------------
  L.FILTERS.dither = {
    cat: "Pixels",
    name: "Dither",
    about: "Turns the picture into pure black and white dots, like an old Mac or a 1-bit printer. Bayer uses a fixed pattern, Floyd–Steinberg and Atkinson pass each pixel's error on to its neighbours.",
    params: [
      { id: "mode", label: "Method", type: "select", options: ["Bayer 4×4", "Bayer 8×8", "Floyd–Steinberg", "Atkinson"], value: "Bayer 4×4" },
      { id: "size", label: "Pixel size", min: 1, max: 8, step: 1, value: 2 },
      { id: "gain", label: "Brightness", min: 0.2, max: 4, step: 0.05, value: 1.6 },
      { id: "contrast", label: "Contrast", min: 0.3, max: 3, step: 0.05, value: 1 }
    ],
    apply(src, dst, P, F) {
      const w = Math.ceil(dst.width / P.size), h = Math.ceil(dst.height / P.size);
      const img = F.sample(src, w, h), d = img.data, n = w * h;
      const v = new Float32Array(n);
      for (let i = 0; i < n; i++) v[i] = Math.min(1.5, Math.max(0, (F.lum(d, i) * P.gain - 0.5) * P.contrast + 0.5));
      if (P.mode.startsWith("Bayer")) {
        const M = BAYER[P.mode.includes("8") ? 8 : 4], s = M.length;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; v[i] = v[i] > M[y % s][x % s] ? 1 : 0; }
      } else {
        // error diffusion: round each pixel, then push the rounding error onto the pixels not done yet
        const fs = P.mode === "Floyd–Steinberg";
        const taps = fs ? [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]]
                        : [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = y * w + x, old = v[i], nu = old > 0.5 ? 1 : 0, err = old - nu;
          v[i] = nu;
          for (const [dx, dy, k] of taps) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < w && yy < h) v[yy * w + xx] += err * k; }
        }
      }
      for (let i = 0; i < n; i++) { const on = v[i] > 0.5; d[4 * i] = on ? WARM[0] : 0; d[4 * i + 1] = on ? WARM[1] : 0; d[4 * i + 2] = on ? WARM[2] : 0; d[4 * i + 3] = 255; }
      const c = F.canvas("dither", w, h); c.ctx.putImageData(img, 0, 0);
      dst.ctx.imageSmoothingEnabled = false; dst.ctx.drawImage(c, 0, 0, w * P.size, h * P.size); dst.ctx.imageSmoothingEnabled = true;
    }
  };

  // 2 + 3. ASCII and BINARY -------------------------------------------
  // The picture is cut into cells. Each cell's brightness picks a character from a "ramp"
  // that goes from empty to full. The characters are drawn once into an atlas and then copied,
  // because copying a picture is much faster than drawing text.
  const RAMPS = { "Classic": " .:-=+*#%@", "Blocks": " ░▒▓█", "Lines": " .-~/|\\╳", "Mycelium": " ·∙:;+*✳❋", "Binary": "01" };
  const atlases = {};
  function atlas(chars, cell) {
    const key = chars + "|" + cell;
    if (atlases[key]) return atlases[key];
    const c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = cell * chars.length; c.height = cell;
    x.font = Math.round(cell * 0.95) + "px ui-monospace, Menlo, monospace";
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "rgb(" + WARM + ")";
    [...chars].forEach((ch, i) => x.fillText(ch, i * cell + cell / 2, cell / 2 + 1));
    return (atlases[key] = c);
  }
  function asciiApply(src, dst, P, F, chars, binary) {
    const cell = P.cell, cols = Math.ceil(dst.width / cell), rows = Math.ceil(dst.height / cell);
    const img = F.sample(src, cols, rows), d = img.data;
    const A = atlas(chars, cell), n = chars.length, ctx = dst.ctx;
    const tick = Math.floor(L.time * P.flicker * 4);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const b = Math.min(1, F.lum(d, y * cols + x) * P.gain);
      if (b < P.cut) continue;                                  // skip the dark cells: that's most of them
      let k;
      if (binary) k = ((x * 73856093) ^ (y * 19349663) ^ (tick * 83492791)) >>> 0 & 1;   // a 0 or 1 that changes now and then
      else k = Math.max(1, Math.min(n - 1, Math.round(b * (n - 1))));
      ctx.globalAlpha = binary ? b : Math.min(1, 0.35 + b);
      ctx.drawImage(A, k * cell, 0, cell, cell, x * cell, y * cell, cell, cell);
    }
    ctx.globalAlpha = 1;
  }
  L.FILTERS.ascii = {
    cat: "Pixels",
    name: "ASCII",
    about: "Each cell becomes a character: darker cells get light characters, bright cells get heavy ones. Try the Mycelium ramp.",
    params: [
      { id: "ramp", label: "Characters", type: "select", options: ["Classic", "Blocks", "Lines", "Mycelium"], value: "Classic" },
      { id: "cell", label: "Cell size", min: 5, max: 32, step: 1, value: 10 },
      { id: "gain", label: "Brightness", min: 0.5, max: 6, step: 0.1, value: 2.5 },
      { id: "cut", label: "Ignore below", min: 0, max: 0.5, step: 0.01, value: 0.04 }
    ],
    apply(src, dst, P, F) { asciiApply(src, dst, Object.assign({ flicker: 0 }, P), F, RAMPS[P.ramp], false); }
  };
  L.FILTERS.binary = {
    cat: "Pixels",
    name: "Binary",
    about: "The 0s and 1s look from the style lab: wherever there are branches, the cells fill with flickering binary.",
    params: [
      { id: "cell", label: "Cell size", min: 5, max: 32, step: 1, value: 9 },
      { id: "gain", label: "Brightness", min: 0.5, max: 6, step: 0.1, value: 3 },
      { id: "flicker", label: "Flicker speed", min: 0, max: 10, step: 0.1, value: 2 },
      { id: "cut", label: "Ignore below", min: 0, max: 0.5, step: 0.01, value: 0.05 }
    ],
    apply(src, dst, P, F) { asciiApply(src, dst, P, F, RAMPS.Binary, true); }
  };

  // 4. HALFTONE ---------------------------------------------------------
  L.FILTERS.halftone = {
    cat: "Print",
    name: "Halftone",
    about: "Newspaper print: a grid of dots (or squares, or lines) that get bigger where the picture is brighter.",
    params: [
      { id: "shape", label: "Shape", type: "select", options: ["Dots", "Squares", "Lines"], value: "Dots" },
      { id: "cell", label: "Grid size", min: 3, max: 30, step: 1, value: 7 },
      { id: "scale", label: "Dot size", min: 0.3, max: 2.5, step: 0.05, value: 1.2 },
      { id: "gain", label: "Brightness", min: 0.5, max: 6, step: 0.1, value: 2 }
    ],
    apply(src, dst, P, F) {
      const c = P.cell, cols = Math.ceil(dst.width / c), rows = Math.ceil(dst.height / c);
      const d = F.sample(src, cols, rows).data, ctx = dst.ctx;
      ctx.fillStyle = "rgb(" + WARM + ")";
      ctx.beginPath();                    // one path for all dots, filled once: fast
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const b = Math.min(1, F.lum(d, y * cols + x) * P.gain);
        if (b < 0.03) continue;
        const r = c * 0.5 * Math.sqrt(b) * P.scale, cx = x * c + c / 2, cy = y * c + c / 2;
        if (P.shape === "Dots") { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2); }
        else if (P.shape === "Squares") ctx.rect(cx - r, cy - r, r * 2, r * 2);
        else ctx.rect(x * c, cy - r * 0.5, c, r);
      }
      ctx.fill();
    }
  };

  // 5. SCAN LINES ---------------------------------------------------------
  L.FILTERS.scan = {
    cat: "Video",
    name: "Scan lines",
    about: "The scan-line look from the style lab: horizontal lines that lift up wherever the picture is bright, like an old oscilloscope.",
    params: [
      { id: "gap", label: "Line spacing", min: 3, max: 20, step: 1, value: 6 },
      { id: "lift", label: "Lift", min: 0, max: 5, step: 0.1, value: 2.2 },
      { id: "width", label: "Line width", min: 0.3, max: 3, step: 0.05, value: 1 },
      { id: "base", label: "Empty lines", min: 0, max: 0.6, step: 0.01, value: 0.14, hint: "How visible the flat lines are where nothing is" },
      { id: "wave", label: "Wave", min: 0, max: 3, step: 0.05, value: 0.4 }
    ],
    apply(src, dst, P, F) {
      const S = P.gap, step = 3, cols = Math.ceil(dst.width / step) + 1, rows = Math.ceil(dst.height / S);
      const d = F.sample(src, cols, rows).data, ctx = dst.ctx, t = L.time;
      const yAt = (x, r) => { const b = Math.min(1, F.lum(d, r * cols + x) * 2); return r * S + S / 2 - b * P.lift * S + Math.sin(x * 0.08 + r * 0.7 + t * 1.5) * P.wave * b * S * 0.3; };
      ctx.lineWidth = P.width; ctx.lineJoin = "round";
      // pass 1: every row, dim
      ctx.strokeStyle = "rgba(" + WARM + "," + P.base + ")";
      ctx.beginPath();
      for (let r = 0; r < rows; r++) { ctx.moveTo(0, yAt(0, r)); for (let x = 1; x < cols; x++) ctx.lineTo(x * step, yAt(x, r)); }
      ctx.stroke();
      // pass 2: only the stretches where something is, bright
      ctx.strokeStyle = "rgba(" + WARM + ",0.95)";
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        let pen = false;
        for (let x = 0; x < cols; x++) {
          const lit = F.lum(d, r * cols + x) > 0.02;
          if (lit && !pen) { ctx.moveTo(x * step, yAt(x, r)); pen = true; }
          else if (lit) ctx.lineTo(x * step, yAt(x, r));
          else pen = false;
        }
      }
      ctx.stroke();
    }
  };

  // 6. PIXELATE ---------------------------------------------------------
  L.FILTERS.pixelate = {
    cat: "Pixels",
    name: "Pixelate",
    about: "Shrinks the picture and blows it back up without smoothing, so you see big square pixels.",
    params: [{ id: "size", label: "Pixel size", min: 2, max: 48, step: 1, value: 8 }],
    apply(src, dst, P, F) {
      const w = Math.ceil(dst.width / P.size), h = Math.ceil(dst.height / P.size);
      const c = F.canvas("pix", w, h); c.ctx.imageSmoothingEnabled = true; c.ctx.drawImage(src, 0, 0, w, h);
      dst.ctx.imageSmoothingEnabled = false; dst.ctx.drawImage(c, 0, 0, w * P.size, h * P.size); dst.ctx.imageSmoothingEnabled = true;
    }
  };

  // 7. POSTERIZE / THRESHOLD ---------------------------------------------
  L.FILTERS.posterize = {
    cat: "Colour",
    name: "Posterize",
    about: "Cuts the smooth glow into a few flat bands of brightness. With 2 levels it becomes a hard threshold: only black and white.",
    params: [
      { id: "levels", label: "Levels", min: 2, max: 8, step: 1, value: 3 },
      { id: "gain", label: "Brightness", min: 0.3, max: 4, step: 0.05, value: 1.3 }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, img = F.sample(src, w, h), d = img.data, n = P.levels - 1;
      for (let i = 0; i < d.length; i += 4) {
        const b = Math.min(1, (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255 * P.gain);
        const q = Math.round(b * n) / n;
        d[i] = WARM[0] * q; d[i + 1] = WARM[1] * q; d[i + 2] = WARM[2] * q; d[i + 3] = 255;
      }
      dst.ctx.putImageData(img, 0, 0);
    }
  };

  // 8. FRINGE + GRAIN -----------------------------------------------------
  // Chromatic aberration: split the picture into red, green and blue and shift them apart.
  let grainPat = null;
  function grain(ctx) {
    if (!grainPat) {
      const c = document.createElement("canvas"); c.width = c.height = 160;
      const x = c.getContext("2d"), img = x.createImageData(160, 160);
      for (let i = 0; i < img.data.length; i += 4) { const v = 120 + Math.random() * 135; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
      x.putImageData(img, 0, 0); grainPat = ctx.createPattern(c, "repeat");
    }
    return grainPat;
  }
  L.FILTERS.fringe = {
    cat: "Film",
    name: "Fringe + grain",
    about: "Shifts the red and blue apart like a cheap lens, and adds film grain on the bright parts (black stays black).",
    params: [
      { id: "shift", label: "Colour shift", min: 0, max: 16, step: 0.5, value: 3 },
      { id: "grain", label: "Grain", min: 0, max: 1, step: 0.02, value: 0.35 }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, ctx = dst.ctx, tmp = F.canvas("fringe", w, h), t = tmp.ctx;
      ctx.globalCompositeOperation = "lighter";
      [["#f00", -P.shift], ["#0f0", 0], ["#00f", P.shift]].forEach(([col, dx]) => {
        t.globalCompositeOperation = "source-over"; t.fillStyle = "#000"; t.fillRect(0, 0, w, h);
        t.drawImage(src, dx, 0, w, h);
        t.globalCompositeOperation = "multiply"; t.fillStyle = col; t.fillRect(0, 0, w, h);   // keep only this channel
        ctx.drawImage(tmp, 0, 0);
      });
      if (P.grain > 0) {
        ctx.globalCompositeOperation = "multiply"; ctx.globalAlpha = P.grain;
        ctx.fillStyle = grain(ctx);
        const ox = Math.random() * 160, oy = Math.random() * 160;
        ctx.translate(-ox, -oy); ctx.fillRect(0, 0, w + ox, h + oy); ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
  };

  // 9. FEEDBACK -----------------------------------------------------------
  // Video feedback: every frame we draw the previous result slightly zoomed and rotated,
  // then the new picture on top. Old frames keep echoing outward like a tunnel.
  L.FILTERS.feedback = {
    cat: "Video",
    name: "Feedback trails",
    about: "Each frame echoes the last one a little bigger and turned, so everything leaves a spiralling tunnel of light. A classic from video synths and TouchDesigner.",
    params: [
      { id: "keep", label: "Echo strength", min: 0.5, max: 0.99, step: 0.01, value: 0.88 },
      { id: "zoom", label: "Zoom", min: 0.95, max: 1.08, step: 0.002, value: 1.012 },
      { id: "turn", label: "Turn", min: -3, max: 3, step: 0.05, value: 0.3, fmt: v => v + "°" },
      { id: "driftY", label: "Drift up/down", min: -4, max: 4, step: 0.1, value: 0 }
    ],
    apply(src, dst, P, F, inst) {
      const w = dst.width, h = dst.height;
      const fb = F.canvas("fb-" + inst.uid, w, h), prev = F.canvas("fbprev", w, h);
      prev.ctx.clearRect(0, 0, w, h); prev.ctx.drawImage(fb, 0, 0);
      const x = fb.ctx;
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
      x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
      x.translate(w / 2, h / 2 + P.driftY); x.rotate(P.turn * Math.PI / 180); x.scale(P.zoom, P.zoom); x.translate(-w / 2, -h / 2);
      x.globalAlpha = P.keep; x.drawImage(prev, 0, 0);
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
      x.globalCompositeOperation = "lighter"; x.drawImage(src, 0, 0, w, h);
      x.globalCompositeOperation = "source-over";
      dst.ctx.drawImage(fb, 0, 0);
    }
  };

  // 10. INVERT -------------------------------------------------------------
  L.FILTERS.invert = {
    cat: "Colour",
    name: "Invert",
    about: "Black becomes white and white becomes black: the photogram negative, dark threads on light paper.",
    params: [{ id: "amount", label: "Amount", min: 0, max: 1, step: 0.05, value: 1 }],
    apply(src, dst, P) {
      const ctx = dst.ctx, w = dst.width, h = dst.height;
      ctx.drawImage(src, 0, 0, w, h);
      ctx.globalCompositeOperation = "difference"; ctx.globalAlpha = P.amount;
      ctx.fillStyle = "rgb(" + WARM + ")"; ctx.fillRect(0, 0, w, h);
    }
  };
  // 11. GRADIENT MAP -------------------------------------------------------
  // Like Photoshop's Gradient Map: every pixel's brightness picks a colour from a gradient.
  // Dark stays black, the dim glow gets the first colour, the bright lines the last one.
  // We precompute the 256 possible colours once (a "lookup table"), so each pixel is one lookup.
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const PALETTES = {
    "Neon": ["#ff2fb0", "#22e6ff", "#c8ff7a"],          // the pink, cyan and green of the style lab
    "Bioluminescent": ["#0a3d62", "#19c3a6", "#e9fff4"],
    "Fire": ["#5a0a00", "#ff5a1f", "#fff1b8"],
    "Ice": ["#0b1d5e", "#5aa9ff", "#f2fbff"],
    "Sunset": ["#4b1d6b", "#ff6f61", "#ffd8a8"]
  };
  let lut = null, lutKey = "";
  function buildLut(P) {
    const cols = P.palette === "Custom" ? [P.c1, P.c2, P.c3] : PALETTES[P.palette];
    const key = cols.join() + P.black;
    if (key === lutKey) return lut;
    const stops = [[0, 0, 0], ...cols.map(hexRgb)];
    lut = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      if (t < P.black) continue;                                   // below the black point: stays black
      const u = (t - P.black) / (1 - P.black) * (stops.length - 1);
      const k = Math.min(stops.length - 2, Math.floor(u)), f = u - k;
      for (let c = 0; c < 3; c++) lut[i * 3 + c] = stops[k][c] + (stops[k + 1][c] - stops[k][c]) * f;
    }
    lutKey = key;
    return lut;
  }
  L.FILTERS.gradmap = {
    cat: "Colour",
    name: "Gradient map",
    about: "Colours the picture by brightness, like Photoshop's Gradient Map: black, then the dim glow colour, then the line colour. Cycle slides the colours along over time (palette cycling, an old demoscene trick). Pick Custom to use your own three colours.",
    params: [
      { id: "palette", label: "Palette", type: "select", options: [...Object.keys(PALETTES), "Custom"], value: "Neon" },
      { id: "c1", label: "Glow colour (custom)", type: "color", value: "#3a1cff" },
      { id: "c2", label: "Mid colour (custom)", type: "color", value: "#ff3dbb" },
      { id: "c3", label: "Line colour (custom)", type: "color", value: "#fff6e8" },
      { id: "gain", label: "Brightness", min: 0.3, max: 4, step: 0.05, value: 1.4 },
      { id: "black", label: "Black point", min: 0, max: 0.5, step: 0.01, value: 0.02 },
      { id: "cycle", label: "Cycle speed", min: 0, max: 2, step: 0.01, value: 0 }
    ],
    apply(src, dst, P, F) {
      const w = dst.width, h = dst.height, img = F.sample(src, w, h), d = img.data, T = buildLut(P);
      const shift = (L.time * P.cycle * 0.25) % 1;
      for (let i = 0; i < d.length; i += 4) {
        let b = Math.min(1, (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255 * P.gain);
        if (shift && b > P.black) b = P.black + ((b - P.black + shift * (1 - P.black)) % (1 - P.black));
        const k = Math.round(b * 255) * 3;
        d[i] = T[k]; d[i + 1] = T[k + 1]; d[i + 2] = T[k + 2]; d[i + 3] = 255;
      }
      dst.ctx.putImageData(img, 0, 0);
    }
  };

  // 12. GRADIENT OVERLAY -----------------------------------------------------
  // A colour gradient laid over the picture with a blend mode. With "Color" or "Multiply"
  // the black background stays black, so only the branches pick up the colours.
  L.FILTERS.gradient = {
    cat: "Colour",
    name: "Gradient overlay",
    about: "Lays a linear, radial or angle gradient over the picture with a blend mode, like a gradient fill layer. Spin makes it slowly turn, so colours drift through the branches.",
    params: [
      { id: "shape", label: "Type", type: "select", options: ["Linear", "Radial", "Angle"], value: "Linear" },
      { id: "a", label: "Colour A", type: "color", value: "#22e6ff" },
      { id: "b", label: "Colour B", type: "color", value: "#ff2fb0" },
      { id: "blend", label: "Blend mode", type: "select", options: ["Color", "Multiply", "Screen", "Overlay", "Soft light", "Hue"], value: "Color" },
      { id: "opacity", label: "Opacity", min: 0, max: 1, step: 0.02, value: 0.9 },
      { id: "angle", label: "Angle", min: 0, max: 360, step: 1, value: 30, fmt: v => v + "°" },
      { id: "spin", label: "Spin", min: -60, max: 60, step: 1, value: 6, fmt: v => v + "°/s" }
    ],
    apply(src, dst, P) {
      const ctx = dst.ctx, w = dst.width, h = dst.height, cx = w / 2, cy = h / 2;
      ctx.drawImage(src, 0, 0, w, h);
      const a = (P.angle + L.time * P.spin) * Math.PI / 180, r = Math.hypot(w, h) / 2;
      let g;
      if (P.shape === "Linear") g = ctx.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else if (P.shape === "Radial") g = ctx.createRadialGradient(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3, 0, cx, cy, r);
      else g = ctx.createConicGradient(a, cx, cy);
      g.addColorStop(0, P.a); g.addColorStop(P.shape === "Angle" ? 0.5 : 1, P.b);
      if (P.shape === "Angle") g.addColorStop(1, P.a);              // close the circle so there's no seam
      ctx.globalCompositeOperation = P.blend.toLowerCase().replace(" ", "-");
      ctx.globalAlpha = P.opacity; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  };
})();
