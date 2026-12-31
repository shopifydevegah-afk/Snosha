# Technology Selection

Read in Stage A/B, before any code. Goal: the simplest technology that meets the **approved** motion spec, with a fallback.

Browser-support notes below are deliberately conservative. Before relying on a newer API, check current support (MDN / caniuse) at implementation time and record the result in the plan — support data changes faster than this file.

## 1. Decision process: two independent decisions

Choose **A. how pixels are produced** and **B. what drives change over time** separately, then check the pair. A scroll-linked requirement (B) never overrides a frame-based rendering requirement (A), and a frame-based visual (A) does not by itself require GSAP (B).

```
0. Does the motion serve a purpose in the approved spec (guide attention, explain, give feedback, show state)?
   └─ No → no motion. Stop.
1. Does the theme already provide it (setting, reveal utility, slideshow, view transitions, marquee, sticky)?
   └─ Yes → use/extend the native feature. Stop.
```

### A. Visual rendering technique — "what must the user see?"

```
A1. Can the visual be built from the section's real HTML content, CSS shapes, gradients and transforms?
    └─ Yes → HTML/CSS.
A2. Is it vector illustration, icons, lines, paths or shape morphs?
    └─ Yes → inline SVG (decorative → aria-hidden). Lottie only if the asset already exists and its runtime is approved.
A3. Is depth or parallax made of a few flat pieces (product cut-out, shadow, background, ingredients)?
    └─ Yes → layered images (+ CSS 3D transforms/perspective).
A4. Must the product show angles or states that no single image contains (rotation, assembly, liquid pour)?
    ├─ Few frames, small frame size, decoded size within budget → sprite sheet (compute decoded memory first).
    ├─ Many frames or large frames → image sequence (drawn on <canvas>, or swapped <img>) — memory measured, not assumed.
    └─ Continuous footage, many frames, photographic → video (scrubbed or played).
       Choose between sequence and video by measurement on target devices (seek precision, decode cost, transfer size).
A5. Must the user freely orbit/zoom, or is the exact geometry needed from any angle?
    └─ Yes → real-time 3D: Shopify product 3D media (model_viewer_tag) first; WebGL/Three.js only with documented need + approval.
```

`<canvas>` is a drawing surface for A4/A5, not a rendering *choice* that makes something cheaper: decoded frames, canvas backing store and GPU textures all cost memory (advanced-motion-and-3d.md).

### B. Motion controller — "what drives change, and when?"

```
B1. Native theme behavior already drives it (slideshow, accordion, drawer, view transition)? → keep it; animate inside it.
B2. State change (hover, focus, open/close, selected) or a fixed entrance? → CSS transitions / @keyframes.
B3. Starts when visible, once or toggling, no progress mapping? → IntersectionObserver toggling a class + CSS.
B4. Progress linked to scroll:
    ├─ Section stays on screen while content changes ("chapters")
    │    → first evaluate CSS position: sticky + IntersectionObserver (or a scroll-driven animation) — no pin spacer, no refresh.
    ├─ Simple property range on one element, static fallback acceptable
    │    → CSS scroll-driven animation inside @supports (animation-timeline: view()); fallback = final state.
    └─ Scrubbed multi-step sequence, eased/snapped progress, precise pin distance, horizontal conversion, JS callbacks
         → GSAP + ScrollTrigger (approval if GSAP is new to the theme; pinning needs its own approval).
B5. One element, imperative, needs play/reverse/finished promise? → Web Animations API.
B6. Several elements, sequencing, interruptible/reversible interactions, dynamic values → GSAP Core / Timeline.
B7. Layout change animation (Flip), path motion, text line/word reveals → GSAP plugin, only the one needed.
```

### Combine and check

| A (render) \ B (controller) | Typical valid pairings | Check |
|---|---|---|
| HTML/CSS, SVG, layered images | CSS, IO, scroll-driven CSS, WAAPI, GSAP, ScrollTrigger | Transform ownership, LCP element visible |
| Sprite sheet | CSS `steps()` (time-based), IO, ScrollTrigger scrub mapping progress → frame | Decoded memory, texture limits |
| Image sequence on canvas | rAF loop (time-based) or ScrollTrigger scrub / IO + scroll mapping | Bounded loading and cache, fallback frame |
| Video | Native playback (`autoplay muted playsinline`), IO play/pause, scroll-scrub via `currentTime` | Seek behavior, keyframe interval, poster |
| Real-time 3D | The 3D viewer's own controls; scroll binding only with approval | Not driven by GSAP alone |

The frame-based requirement from A (assets, memory budget, fallback frame) still applies when B is ScrollTrigger; ScrollTrigger only maps scroll to a frame index or `currentTime`.

Never pick GSAP just because it is familiar; never assume `<canvas>` makes a sequence light; never assume a sprite sheet beats separate images.

## 2. Matrix

Legend — Net: network cost · Mem: decode/GPU memory · CPU/GPU: runtime cost · Cx: implementation complexity · Mx: maintenance complexity.

### Native CSS and browser APIs

**CSS transitions**
- Use: hover/focus/open state changes, color/opacity/transform changes between two states.
- Avoid: multi-step sequences, scroll-linked progress, values computed at runtime.
- Inputs: none beyond markup. Support: universal.
- Net 0 · Mem low · CPU/GPU low if transform/opacity · Mobile: hover does not exist on touch — gate hover styles with `@media (hover: hover)` and provide a tap/focus equivalent.
- A11y: pair `:hover` with `:focus-visible`; reduced-motion media query.
- Cx low · Mx low. Fallback: instant state change.

**CSS @keyframes**
- Use: looping ambient motion (subtle float), entrance with fixed values, loaders.
- Avoid: anything that must be reversed mid-way, synced with JS state, or scrubbed.
- Net 0 · CPU/GPU low (transform/opacity) · Infinite loops still cost battery: pause offscreen (`animation-play-state` toggled by IntersectionObserver).
- A11y: reduced-motion off-switch; loops >5 s may need a pause control (see accessibility.md).
- Cx low · Mx low. Fallback: static frame.

**CSS transforms / 3D transforms + perspective**
- Use: tilt, card flip, depth parallax of layered images, pseudo-3D rotations of flat layers.
- Avoid: pretending to show sides of an object that have no image; large `preserve-3d` trees.
- Inputs: separate layers (transparent PNG/WebP/AVIF) if depth is layered.
- Mem: every promoted layer costs GPU memory proportional to its pixel size. Mobile: keep layer count small.
- Gotchas: `transform` on an ancestor breaks `position: fixed/sticky` descendants and creates stacking contexts; check the theme's sticky header and drawers.
- Cx low–medium. Fallback: flat composition.

**CSS scroll-driven animations (`animation-timeline: scroll()/view()`)**
- Use: simple scroll-progress effects (progress bar, fade/translate on view) with no JS.
- Avoid: pinning, multi-step sequencing, logic in callbacks, anything requiring identical behavior in every browser.
- Support: **not universal** — verify current support; wrap in `@supports (animation-timeline: view())` and design the unsupported state as the final, readable state.
- Net 0 · CPU low (can run off main thread) · Mx low. Fallback: static final state.

**IntersectionObserver**
- Use: trigger reveals, lazy-start continuous animations, pause offscreen work, lazy-init heavy controllers.
- Avoid: scroll-linked progress (gives thresholds, not continuous progress).
- Support: universal in current browsers. Net 0 · CPU very low.
- Rules: one observer per controller (or shared per section), `unobserve` after one-shot, `disconnect` on teardown.
- Fallback: content visible by default; the class only enhances.

**Web Animations API (WAAPI)**
- Use: single-element JS-controlled animations needing `play/pause/reverse/finished` without a library.
- Avoid: complex multi-element choreography, scroll-linked timelines needing broad support.
- Net 0 · CPU low (compositor-friendly for transform/opacity) · Cx medium.
- Cleanup: `animation.cancel()`; respect reduced motion manually.

**Existing theme animation utilities**
- Inspect first: e.g. Horizon ships `view-transitions.js`, `scrolling.js`, `marquee.js`, `jumbo-text.js`, IntersectionObserver-based components and a `prefers-reduced-motion` handling in `utilities.js`; Focal exposes `window.themeVariables.breakpoints` and its own custom elements. Names differ per theme — verify.
- Reuse when they meet the spec; extending them beats adding a parallel system.

### GSAP (only after the gate)

Runtime cost reference (GSAP 3.15.1 npm `dist`, measured 2026-12-30, gzip -9 of minified file; Shopify CDN compression may differ — measure in the network panel):

| File | Minified | gzip |
|---|---|---|
| `gsap.min.js` (core) | 73.4 KB | ~28 KB |
| `ScrollTrigger.min.js` | 44.7 KB | ~18 KB |
| `Flip.min.js` | 25.6 KB | ~9.7 KB |
| `SplitText.min.js` | 8.0 KB | ~3.7 KB |
| `MotionPathPlugin.min.js` | 22.0 KB | — |

Shopify Theme Check's optional `AssetSizeJavaScript` check defaults to a 10,000-byte threshold; GSAP core exceeds it. That check is off unless the project enables it — if enabled, the exception must be approved and documented, or loading must be deferred (import on interaction/visibility).

| Capability | Use when | Avoid when | Cx / Mx |
|---|---|---|---|
| Simple tween (`to/from/fromTo/set`) | GSAP is already loaded for this page and consistency matters | It is the only use of GSAP on the page — use CSS/WAAPI | low / low |
| Timeline | 3+ coordinated steps, labels, overlap, reversible sequences | Two-state change | medium / medium |
| Stagger | Lists/cards revealing in order with grid-aware timing | A CSS `--i` index delay suffices | low |
| Interaction timelines | Hover/press sequences that must reverse smoothly from any point | Single property hover | medium |
| ScrollTrigger reveal / `batch` | Many items, coordinated reveal, refresh-aware | One-shot fade — IntersectionObserver | medium |
| ScrollTrigger scrub / pin | Scroll-linked stories, pinned chapters, horizontal sections | Content must remain normal reading flow on mobile with no approval | high / high |
| `gsap.matchMedia()` | Breakpoint-specific timelines, reduced motion branches | Pure CSS breakpoint differences | medium |
| Flip | Layout transitions (filters, grid↔list, expanding card) | Only transform/opacity changes | medium–high |
| SplitText | Line/word reveals in Latin scripts with `autoSplit` + revert | Arabic per-character splitting; long body copy | medium |
| MotionPath | Objects following a designed path | Straight lines | medium |
| Observer / Draggable / Inertia | Custom gestures (rotate a product by drag) | Native scroll/carousel already works | high |
| ScrollSmoother / smooth scroll | Never by default; only with explicit approval and a11y review | Almost always on storefronts | high |

Inputs: precise spec (durations, easing, triggers, scroll distances). Support: modern evergreen browsers. Mem low (unless animating huge layers). CPU: main-thread JS per tick — keep per-frame work trivial. A11y: matchMedia reduced-motion branch, no hidden content on failure. Fallback: server-rendered final state.

### Advanced visual techniques

**Layered 2.5D images (parallax of 2–6 layers)**
- Use: depth on hero/product scenes. Inputs: separately exported transparent layers at consistent scale, background plate, design of max offsets.
- Net: N layer images (each responsive). Mem: sum of decoded layers + composited layers. CPU/GPU low if transform-only.
- Mobile: reduce layers/offsets or disable; no pointer-tilt on touch (use scroll or nothing).
- Tech: CSS (scroll-driven or pointer vars) or GSAP if sequenced/scrubbed. Fallback: flattened composite image.

**CSS product rotation / perspective tricks**
- Use: implying tilt of flat packshots. Limit: cannot reveal unseen sides — that needs frames or a model.

**Sprite sheets**
- Use: short frame loops/rotations with small frames (icons, small product spins).
- Cost model: one request, but decoded memory = sheet width × height × 4 bytes regardless of what is visible. A 36-frame 800×800 spin in one sheet ≈ 4800×4800 → ~92 MB decoded — and it may exceed GPU texture limits on mobile. Split into several sheets or use per-frame images/canvas.
- Inputs: frames from consistent camera, fixed grid, metadata (frame size, columns, count).
- Fallback: first frame as `<img>` with real alt text.

**Image sequences (separate frames)**
- Use: scroll-scrubbed product stories with many frames.
- Cost: N requests (HTTP/2 helps but is not free), N decodes; memory grows with frames kept decoded.
- Strategy: progressive loading (key frames first, e.g. every 4th, then fill), cap resolution by rendered size × DPR (often cap DPR at 2), choose frame count from scroll distance (more frames than distinct scroll positions is waste).

**Canvas-rendered sequences**
- `<canvas>` only changes **how** frames are drawn (no layout/reflow, one composited surface). It does **not** reduce download size or decode cost; `ImageBitmap`s held in memory still cost W×H×4 each. Measure.
- Needs: resize handling, DPR scaling, frame cache policy, error/blank-frame handling, static `<img>` fallback outside the canvas.

**Scroll-scrubbed video**
- Use: long smooth sequences where image sequences would be too heavy.
- Requirements: encoded for seeking (short keyframe interval, e.g. every frame or every few frames), muted, `playsinline`, preload policy, poster image. Seeking smoothness varies by browser/device — test on real mobile; may need image-sequence fallback on devices where scrubbing stutters.
- Shopify: video files uploaded to Shopify (`video_tag`) are transcoded by Shopify — verify the delivered encoding supports smooth seeking; self-encoded files hosted as theme assets or via Files need size/approval.

**Lottie or similar vector players**
- Use: existing designer-produced vector animations. Cost: player runtime (tens of KB) + JSON; CPU on complex files. Needs approval as a dependency. Fallback: static SVG.

**SVG animation**
- Use: icons, line drawing, morphing, logo motion. CSS for simple stroke/transform; GSAP plugins (DrawSVG/MorphSVG/MotionPath) when sequenced. Keep `aria-hidden` on decorative SVG; meaningful SVG needs `<title>`/label.

**WebGL / Three.js**
- Use only when the spec requires real-time lighting, free orbit with custom shading, or effects impossible otherwise, and Shopify 3D media cannot do it.
- Cost: large runtime, GPU memory, battery, context-loss handling, accessibility work. **Requires written justification + explicit approval.**

**Shopify-native 3D product media (GLB)**
- Use: real interactive 3D of a product. Liquid `model_viewer_tag` outputs Google's `<model-viewer>` with `alt`, `poster`, `camera-controls`; Shopify-XR supports AR Quick Look (iOS) and Scene Viewer (Android). Merchant uploads the model as product media.
- Cost: model + textures download; loaded on demand per theme pattern. A11y: complex gestures must have a single tap/click alternative (Shopify accessibility guidance).
- GSAP can choreograph the **container** (entrance, layout); it should not fight `<model-viewer>`'s own camera controls.

## 3. Quick verdicts for recurring requests

| Request | Default verdict |
|---|---|
| Button/card hover lift | CSS |
| Fade-up on scroll, single section | IntersectionObserver + CSS (or theme utility) |
| Staggered product cards | CSS `--index` delay + IO; GSAP `batch` only if GSAP already loaded/approved |
| Hero headline line reveal | CSS clip/translate per line; SplitText only for Latin with approval |
| Pinned product story with chapters | GSAP ScrollTrigger (approval) |
| Horizontal scroll gallery | Native horizontal scroll container (CSS scroll-snap) first; GSAP pinned horizontal only with approval |
| 360° spin | Sprite or canvas sequence by measured memory; 3D media if model exists |
| Floating bottle loop | CSS keyframes, paused offscreen and under reduced motion |
| Layout change on filter | Theme's existing view transitions / morph first; Flip if needed |
