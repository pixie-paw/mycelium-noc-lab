# NoC Lab

A small studio app where we try out techniques from **The Nature of Code** (Daniel Shiffman, [natureofcode.com](https://natureofcode.com)) on the generative branches of our bachelor project.

**Try it online:** [pixie-paw.github.io/noc-experiment-tool](https://pixie-paw.github.io/noc-experiment-tool/)

![NoC Lab](docs/screenshot.png)

## Who we are and what we're making

We're Irina and Halim, Digital Design and Development students at Howest Devine (Team 18). For our bachelor project we're designing an interactive installation for a design fair. A big part of it is a pattern of glowing white branches, a bit like mycelium, that grows across the floor and reacts to the people walking through it.

We already had a branch pattern we liked, which we call the "whiplash" look. It came out of an earlier style lab and it's basically one algorithm with a lot of hand-tuned numbers. So we wanted to step back and test a few simulation techniques to see which ones make the branches feel more alive. Each question became its own experiment:

- Can branches **grow** step by step, so you see them appear over time?
- Can they **steer** toward something, like a stone a visitor walks up to?
- Can they **bundle** into thicker cords, the way real mycelium does?
- Can they **sway** and react physically when someone moves past?
- Can we show something **flowing** through them, like nutrients or signals?

The plan is to pick the two or three that work best, combine them with the whiplash look, and then rebuild the result in TouchDesigner, because that's what will run in the real installation (it has to hold 60 fps there). This lab is the step before that, so nothing in here is final yet.

## How we use The Nature of Code

The book explains how to simulate natural systems in code: vectors, forces, particles, flocking, physics and fractals. Its examples are written in p5.js. We rewrote the parts we needed in plain JavaScript and kept the same names (`Vec` works like `p5.Vector`, and `noise()` like p5's Perlin noise), so you can read one of our files next to the chapter it comes from.

| Experiment | Chapter | What we're testing |
|---|---|---|
| 1. Growing tree | [Ch 8, Fractals](https://natureofcode.com/fractals/) (exercise 8.8) | `Branch` objects grow a step every frame and split when they're done. Perlin noise bends them, so they curve like our threads. |
| 2. Steering tips | [Ch 5, Autonomous agents](https://natureofcode.com/autonomous-agents/) | Every branch tip is a "vehicle" that seeks the closest stone, wanders a bit and keeps its distance from the other tips. |
| 3. Flocking cords | [Ch 5, Flocking](https://natureofcode.com/autonomous-agents/#flocking) | Separation, alignment and cohesion, plus a noise flow field. The trails bundle into cords. |
| 4. Springy branches | [Ch 6, Physics libraries](https://natureofcode.com/physics-libraries/) | A grown tree turns into Verlet points joined by springs. It sways in a noise wind and gets pushed when you move through it. |
| 5. Particles along branches | [Ch 4, Particles](https://natureofcode.com/particles/) and ch 5 path following | Particles start at the roots, follow the branches and flash when they reach a tip. |

In all five, the branches start at the keystones or steer toward them, and they react to the footsteps of visitors.

## The tool

The first version was one page with sliders, and every time you moved a slider the whole animation started over. That made it really hard to see what a setting actually did. So we rebuilt it as a small tool that looks and works a lot like Figma, where you can change things while the animation keeps running and look back at what you did.

**Built around the real installation.** Everything is measured in metres. The floor starts at the 7 × 3 m we agreed on, seen from above, and you can make it bigger later (there's a 7 × 23 m preset, and "Fit zones" stretches the layout to the new size). In the Layout tab you place the zones (the interaction zone where the branches react to footsteps, and the main canvas with the keystones) and the 4 keystones. You can type exact positions or just drag the zones and stones on the floor. The tool checks our rules for the stones: each one has to lie fully inside the main canvas and there has to be at least 1.8 m between two stones. When a pair is too close, the gap shows up in red with its distance.

**Footsteps and visitors.** If you move your mouse through the interaction zone you leave footsteps, one every 70 cm, and every experiment reacts to them in its own way. A footstep plants a small tree, sends out new steering tips, scares the flock, pushes the springy branches away or sends a burst of particles. You can also add simulated visitors that walk across the floor, slow down and sometimes stop at a keystone, so you can see what happens with a few people in the room without having to move the mouse yourself.

**Floor view and screen wall.** Besides the floor there's a second space with a row of 3 or 4 screens next to each other. The Screens view takes the main canvas, crops it to the shape of that wall and splits it over the screens. You set the number of screens, their size and the gap between them, and you choose if the gaps hide part of the picture (like looking through window frames) or if the picture is cut into equal parts.

**Floating panels.** The panels float on top of the canvas like in Figma, and you can drag them wherever you want. The floor is always fitted in the space the panels leave free, so the visuals never end up under a panel. You can zoom (pinch, or ⌘ and scroll) and pan (scroll, or hold Space and drag). There's a light and a dark interface, and Tab hides all the panels for presenting.

**Changing settings while it runs.** Most settings update right away. Some are marked *NEXT*: those only change what grows from that moment on, so the old shape and the new shape end up next to each other and you can compare them on the same canvas. A few settings need a completely new structure (like the number of trunks per keystone). Those are marked *REBUILD*, and when you change one the old picture fades out while the new one starts growing.

**Controls.** You can drag the name of a setting left or right to scrub its value, type an exact number, or double-click the name to go back to the default. A small blue dot shows which settings you changed. If you hover over anything (a button, a tab, a setting, a filter) you get a short explanation of what it does.

**History with previews.** Every change gets written down, for example "Split angle: 29° → 54°", and a moment later the tool saves a small picture of what the floor looked like. You can undo and redo with ⌘Z and ⇧⌘Z, or click a line to jump back to that moment. The previews stay in the browser after a reload, so older sessions show up too and you can restore their settings. You can star the iterations you like and export them as one PNG sheet with captions, which is what we use to show our design iterations.

**Filters.** On top of the animation you can stack effects the same way you'd stack adjustment layers in Photoshop, and hide, reorder or remove them again. Some are classic creative coding effects (dither, ASCII, halftone, pixelate, posterize, feedback trails, gradient maps). Others come from other media, so we could see how the branches feel in a completely different material:

- Film: halation, light leaks, vignette, gate weave and flicker, colour fringe with grain
- Print: risograph, CMYK halftone, cyanotype
- Video: VHS, CRT screen, pixel sorting, slit-scan, scan lines
- Music: a pulse that reacts to a song you load, equalizer bars
- Science: thermal camera, microscope, edge detection (the Sobel filter)
- Textile: cross-stitch, woven fabric, embroidery
- Stage: an LED matrix with a real pitch in millimetres, and a laser show

**Presets.** You can save the settings you like under a name and load them again later, or export everything (all experiments, the look, the filters and the layout) as one JSON file. We'll use that file to copy the exact numbers into TouchDesigner.

## Run it

The easiest way is the online version: [pixie-paw.github.io/noc-experiment-tool](https://pixie-paw.github.io/noc-experiment-tool/). It updates by itself every time something is merged into `main`.

To run it on your own laptop you need [Node.js](https://nodejs.org) (version 20 or newer). Then, in the folder:

```bash
npm install
npm run dev
```

The tool opens in your browser and reloads every time you save a file. `npm run build` makes the finished version in `dist/`, which is exactly what goes online. Double-clicking `index.html` doesn't work anymore, because the code is split into modules now and browsers only load those from a server.

We use [Vite](https://vite.dev) for this. It's the dev server and the bundler, and it's what lets every file `import` what it needs instead of everything living in one global scope. A GitHub Action (`.github/workflows/deploy.yml`) builds the tool and puts it on GitHub Pages.

### Shortcuts

| Key | What it does |
|---|---|
| 1 to 5 | switch experiment |
| Space | pause or play (hold it and drag to pan) |
| → | one frame forward while paused |
| R | restart (with a crossfade) |
| J | skip 5 seconds ahead |
| S | switch between the floor and the screen wall |
| L | open the Layout tab |
| + / − and ⇧1 | zoom in, zoom out, fit |
| ⌘Z / ⇧⌘Z | undo / redo |
| P | save a PNG |
| Tab | presentation mode |
| F | full screen |

## The files

| File | What it does |
|---|---|
| `index.html` | The layout of the tool: the canvas, the panels and the toolbar. |
| `src/main.js` | The starting point. It loads the engine, the filters, the experiments and the panels in the right order. |
| `src/styles.css` | How the tool looks (light and dark). |
| `src/core.js` | Shared tools (`Vec`, Perlin `noise()`, `buildTree()`) and the engine: the floor in metres, the zones and keystones, footsteps and visitors, the camera, the glow, the frame loop, the crossfade and the screen wall. |
| `src/filters.js` | The classic filters. Each one is a small object with its settings and an `apply()` function. |
| `src/filters-more.js` | The filters from other media (film, print, video, music, science, textile, stage). |
| `src/ui.js` | The panels: controls, tooltips, the Layout tab and editing on the floor, history with previews, filters, presets, saving and the shortcuts. |
| `src/exp-a-tree.js` to `src/exp-e-flow.js` | One file per experiment. Each one starts with a comment that explains the idea from the book. |
| `vite.config.js`, `package.json` | The Vite setup. The `base` path is the name of the repo, so the links work on GitHub Pages. |
| `.github/workflows/deploy.yml` | Builds the tool and publishes it on GitHub Pages after every merge into `main`. |

If you want to add an experiment, copy one of the `src/exp-*.js` files, change it, and add an `import` line for it in `src/main.js` (the order of those lines is the order of the experiments). Each setting needs an `id`, `label`, `min`, `max`, `step` and `value`, plus a `hint` for the hover text. You can also give it a `group` (the section it shows up in) and a `kind` (`"grow"` or `"rebuild"`, or leave it out if it should change right away). An experiment can use `LAB.stonesPx()` for the keystones, `LAB.randomIn("canvas")` for a random spot in a zone, and an `onStep(x, y)` function to react to footsteps.

## How we work on it

Every important change gets its own branch off `main`, with a prefix that says what kind of change it is:

| Prefix | For |
|---|---|
| `feature/` | something new, like an experiment or a tool |
| `fix/` | a bug |
| `design/` | changes to how it looks |
| `docs/` | the README and other text |
| `chore/` | cleanup that doesn't change what the tool does |

Each branch becomes a pull request that explains why we made the change and what changed, and it's merged into `main` once it works. We keep the branches after merging, so the list of branches shows step by step how the tool was built.

## Credits

- Daniel Shiffman, *The Nature of Code* (2024 edition), [natureofcode.com](https://natureofcode.com), with its examples at [github.com/nature-of-code/noc-book-2](https://github.com/nature-of-code/noc-book-2).
- The steering and flocking behaviours come from Craig Reynolds' work on autonomous characters, which chapter 5 explains.
- We used Claude (Anthropic) as a coding partner while building this.
