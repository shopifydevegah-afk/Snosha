# Advanced Product Motion and Pseudo-3D

Read when the spec involves floating/rotating products, layered parallax, exploded views, ingredients, sprites, image sequences, canvas, scroll video or 3D.

## 1. Simulated 3D vs real 3D

- **Simulated (2D/2.5D):** pre-rendered images, layers or video frames that look three-dimensional. The viewer can only see what was rendered. Cheap to run, deterministic, accessible fallbacks are easy. GSAP can drive progress (which frame, which layer offset).
- **Real-time 3D:** a model (GLB/glTF) rendered by the browser (WebGL), user can orbit freely. Needs model assets, runtime, GPU, fallbacks.
- GSAP animates values over time or scroll; it **does not create models, angles, frames, layers or missing artwork**. If the design shows the back of a bottle and no such render exists, that is a missing asset — report it.
- Project rules may forbid the agent from exporting, generating or uploading assets; then list the required assets with exact specs and wait for the user to supply them.

## 2. Asset requirements by technique

| Technique | Required inputs | Preparation notes |
|---|---|---|
| Floating product | One transparent cut-out (PNG/WebP/AVIF), optional shadow layer | Shadow as separate element so it can scale/fade independently |
| Layered 2.5D parallax | 2–6 transparent layers at one shared scale + background plate | Each layer padded so movement never reveals edges; max offset per layer in the spec |
| CSS perspective rotation | Front image (+ optional back image for flips) | Only small angles look plausible on flat images |
| Exploded view / assembly | Separate component renders aligned to the assembled composite (same canvas size, origin) | A position map per part (assembled → exploded coordinates) |
| Ingredient storytelling | Transparent ingredient images or SVG, product cut-out | Decide logical vs physical directions (RTL) |
| Sprite-sheet rotation | Frames from a locked camera, same lighting, same crop; grid layout; metadata (frame w/h, columns, rows, count, loop) | Multiple sheets if total dimensions or memory exceed limits |
| Image sequence | Numbered frames (e.g. `frame_001.webp`) at final resolution(s), consistent framing | Multiple resolutions for mobile/desktop; first and last frames as posters |
| Scroll-scrubbed video | Video encoded with frequent keyframes for smooth seeking, muted, + poster | Verify the delivered encoding if Shopify transcodes the upload |
| Real 3D | GLB with compressed textures, sensible polycount, poster image, alt text | Uploaded as product media for Shopify 3D; real-scale for AR |

## 3. Frame-based experiences (sprites, sequences, canvas, video)

**Frame mapping**
- `frameIndex = Math.round(progress * (frameCount - 1))` with clamping; for loops use wrap. Scrubbed via ScrollTrigger `onUpdate` or a tween on a `{ frame: 0 }` proxy with `snap: 'frame'`, drawing only when the index changes.
- Frame count ≈ distinct positions the user perceives over the scroll distance; extra frames waste bandwidth.

**Three different memory pools (do the math in the plan, measure in QA)**
- **Transfer/compressed bytes** (network, HTTP cache): what DevTools Network shows. A 60 KB WebP is still a full bitmap once decoded.
- **Decoded image memory** ≈ width × height × 4 bytes per frame, held by the browser's image cache or an `ImageBitmap` — mostly *outside* the JS heap, so `performance.memory`/heap snapshots under-report it. Use the browser task manager / Memory panel "native" sizes, or Chrome `about:tracing`-style tools where available, and label what was measured.
- **GPU memory**: textures uploaded for drawing (`<canvas>` backing stores, composited layers, sprite sheets as layer textures). A canvas of W×H at DPR d costs ≈ (W·d)×(H·d)×4 bytes itself, plus any layers.
- **JS heap**: arrays of `Image` objects, closures, caches — small per frame, but retaining references keeps decoded memory alive.
- Example: one 1000×1000 frame ≈ 4 MB decoded; 120 kept decoded ≈ 480 MB. There is **no frame count that is safe on every device**: derive the budget from target devices, frame size and cache window, then measure.
- Sprite sheets count the whole sheet even if one cell is visible; sheet dimensions may exceed GPU texture limits (device-dependent, often cited in the 4096–8192 px per side range — verify on target devices) and get downscaled or fail.
- **Canvas constraints:** browsers cap canvas dimensions/area, and iOS Safari also enforces a total canvas memory budget across the page; exceeding them can make allocation fail or the canvas draw nothing without an exception. Cap backing size (rendered CSS size × min(DPR, 2)), detect a failed context (`getContext` returning `null`) and treat it as a fallback case. Release a canvas on destroy by setting `width = height = 0` and dropping references. Canvas does **not** reduce memory by itself: it adds its own backing store on top of the frames it draws.

**Loading strategy (bounded)**
- Show the poster (first frame `<img>` with alt) immediately; it is the static and reduced-motion fallback and the visible frame until the first canvas draw succeeds — never show an empty canvas.
- Start only when the section approaches the viewport. Load progressively: key frames (every Nth) → fill gaps nearest the current index first.
- **Bounded fetch concurrency:** a small queue (e.g. 3–6 concurrent requests, tuned by measurement) rather than issuing all frame requests at once; it protects other page requests (LCP, app scripts) and lets aborts take effect.
- **Bounded decoded cache:** keep a sliding window of decoded frames around the current index (size from the memory budget); when a frame leaves the window, `bitmap.close()` and drop the reference; keep compressed data to the HTTP cache rather than JS memory.
- Decode off the critical path: `createImageBitmap(blob)` or `img.decode()`.
- **Teardown:** one `AbortController` per instance: abort fetches, clear the queue, and in every async completion check `signal.aborted` (or the instance generation) **before** decoding or drawing; close any `ImageBitmap` that completes after teardown instead of storing it. No new decode starts after destroy.
- Don't block interaction while frames load; scrub draws the nearest loaded frame.

**Canvas sizing**
- Set `canvas.width/height` = CSS size × capped DPR, on resize via ResizeObserver (debounced to a frame); redraw the current frame after resize (resizing clears the canvas).
- Use `object-fit`-like math (cover/contain) consistent with the poster.

**Errors — never a blank frame**
- Missing/failed frame → keep the last drawn frame (or the nearest loaded one); a run of failures above a threshold → stop the effect, remove the canvas from view and keep the poster; log one warning.
- The poster stays in the DOM (or the canvas is drawn only after the first successful draw) so a failed load, a failed context or a teardown never leaves a blank area.

**Scrubbed video**
- Wait for metadata (`loadedmetadata` / `readyState >= 1`) before mapping progress to `currentTime`; until then show the poster and store only the latest requested time.
- **Rapid seeks:** keep a single "pending target time"; if a seek is in progress (`video.seeking`), overwrite the pending target instead of issuing another seek; on `seeked`, apply the latest pending target if it differs. Throttle to animation frames.
- **Stale completion:** ignore `seeked`/`loadeddata` events after teardown or after the source changed (compare instance generation or a source token).
- Test on iOS Safari and mid-range Android; seeking smoothness depends on encoding (keyframe interval). If seeking stutters, fall back to an image sequence or to normal playback.
- `muted playsinline preload="metadata"` + poster. On destroy: `pause()`, remove listeners, and if the video was heavy, `removeAttribute('src')` (and `<source>` children) then `load()` to release the decoder and buffers.

## 4. Pattern notes

- **Floating product:** CSS keyframes (`translateY` few px + slight rotation), paused offscreen and under reduced motion; not on the LCP image's opacity.
- **Layered parallax:** transform-only, different `yPercent` per layer, `scrub` with small smoothing; disable or reduce on touch/small screens.
- **Rotating product:** sprite sheet when its decoded size and dimensions fit the measured budget for the target devices, otherwise a bounded canvas sequence; drag rotation adds Draggable/Observer — needs approval and button alternatives.
- **Exploded view:** timeline from assembled to exploded positions using the position map; labels per part for block-select jumping; static fallback = assembled image + parts list in HTML.
- **Assembly/disassembly:** same as exploded with reverse; ensure each label/callout text is real HTML.
- **Ingredients:** staggered entrances around the product; ingredient names/benefits in HTML, not baked into images.

## 5. Real 3D

1. Shopify-native first: merchant uploads the GLB as product media; theme renders `{{ media | model_viewer_tag }}` (outputs `<model-viewer>` with `alt`, `poster`, `camera-controls`; attributes can be overridden through filter parameters; Shopify-XR supports AR on iOS/Android). The theme usually loads the viewer library on demand — reuse the theme's existing implementation.
2. Choreograph only around it (container entrance, layout); avoid tweening its camera unless using the component's own API.
3. WebGL/Three.js only with written justification (why 3D media + CSS/GSAP cannot meet the requirement), budget (runtime KB, model MB, GPU memory), device support plan, context-loss handling, accessibility plan, and explicit approval.

## 6. Fallback ladder (always define)

Real 3D → frame sequence → layered 2.5D → single static image with alt text. Reduced motion and dependency failure use the last rung that is fully static.
