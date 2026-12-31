# Performance and Resource Management Policy

Read in Stage A (baseline), C (budget), D (build) and F (performance QA). GSAP-specific rendering tips → official `gsap-performance`.

## 1. Principles

- Measure before and after under equivalent conditions. No claim of "lightweight", "no impact" or "60 fps" without evidence.
- Budgets are **per project and per section**, derived from the baseline, the intended experience, target devices and user approval. There is no universal acceptable size for an animation.
- Core content renders from Liquid/HTML; motion is an enhancement that must not delay it.

## 2. Core Web Vitals reference

Good thresholds (Google `web-vitals` library constants, verified from the npm package 2026-12-30; consistent with Shopify's performance docs):

| Metric | Good | Poor |
|---|---|---|
| LCP | ≤ 2.5 s | > 4.0 s |
| INP | ≤ 200 ms | > 500 ms |
| CLS | ≤ 0.1 | > 0.25 |

- Field CWV are assessed at the **75th percentile** of page visits (CrUX uses a 28-day rolling window). A single Lighthouse run cannot certify CWV.
- Lab tools (Lighthouse, DevTools Performance) give diagnostics: LCP (lab), CLS (lab), **TBT** — TBT is a lab proxy that correlates with INP but is **not** INP. Report TBT as TBT.
- Real INP needs interaction: use DevTools Performance panel with real interactions, the web-vitals library in a dev build, or field data (CrUX/PageSpeed Insights field section, Shopify admin web performance report) when it exists.
- Shopify Theme Store acceptance uses an average Lighthouse performance score of at least 60 across home, product and collection pages — relevant context, not a target for custom work.

## 3. JavaScript

- Shared runtime loaded once; plugins conditionally; no GSAP request added by this implementation on pages without GSAP-powered motion.
- Classify requests in baseline and result (shopify-integration.md §4.5): introduced GSAP runtime/plugins · pre-existing theme/app requests (including any GSAP an app already loads — recorded, not "fixed") · controller/bootstrap modules · Theme-Editor-only. Only the first and third are in this implementation's budget.
- Lazy initialisation: build controllers when the section approaches the viewport; heavy work (decoding frames, SplitText) not on the critical path.
- Duplicate prevention: one core, one copy of each plugin, one controller per instance (verify in Network and with instance counters).
- Main thread: keep per-frame callbacks O(1) with no layout reads; avoid long tasks (> 50 ms) during load and interactions — check the Performance panel.
- Event listeners: no raw `scroll` listeners per section when ScrollTrigger/IntersectionObserver suffice; `passive: true` for touch/wheel listeners that don't call `preventDefault`.
- Layout thrashing: read all measurements, then write; never alternate in loops.
- Memory: no growth across Theme Editor load/unload cycles or route of repeated interactions (heap snapshots compare).
- Theme Check `AssetSizeJavaScript` (optional, default threshold 10,000 bytes; Shopify notes it measures raw file size) — if the project enables it, GSAP core exceeds it; document/approve or load on interaction/visibility (Shopify's recommended "import on interaction" pattern).

## 4. Rendering

Prefer `transform` and `opacity` (compositor-friendly; Shopify docs: animating layout properties triggers layout every frame, causes CLS and hurts INP).

| Animated property | Risk |
|---|---|
| `width`, `height`, `top`, `left`, `margin`, `padding` | Layout every frame, CLS, jank → use transforms/scale, Flip for layout changes |
| Large/complex `box-shadow` | Repaint each frame → animate opacity of a pseudo-element shadow |
| `filter: blur()`, `backdrop-filter` | Expensive on large areas and mobile GPUs → small elements only, or pre-blurred images |
| Large `mask`/`clip-path` | Repaint/raster cost scales with area → test on mobile, prefer transform reveals |
| Frequent class toggles affecting layout | Style/layout recalculation → batch |
| Huge composited layers (full-viewport images × many layers) | GPU memory pressure, tab crashes on low-memory devices |

- `will-change`: only on elements about to animate, removed after (GSAP handles transforms well without permanent `will-change`). Never apply globally or to many elements.
- `content-visibility`/`contain` can help offscreen sections but changes measurement — test with ScrollTrigger.

## 5. Media and assets

- Use Shopify CDN images through `image_url` + `image_tag` (auto `srcset`, width/height attributes); provide explicit `sizes`. Shopify serves modern formats (e.g. WebP/AVIF) automatically when the browser supports them — verify delivered format in the Network panel rather than assuming.
- **Never lazy-load the LCP image** (Shopify docs): eager loading, `fetchpriority="high"` on the LCP candidate, no JS lazy-loaders that hide `src`, no CSS `background-image` for LCP content.
- **Don't hide the LCP element behind an animation** (Shopify docs: elements at `opacity: 0` are not LCP candidates; hero fade-ins have cost hundreds of ms to seconds of LCP). Hero motion animates secondary elements or uses transform from a visible state.
- Don't delay hero content behind a loader, intro sequence or asset preloading.
- Reserve space for media (aspect-ratio or width/height) → no CLS when it loads.
- Below-fold animation assets: `loading="lazy"` or load on approach.
- Video: `muted`, `playsinline`, `preload="none"` or `metadata` unless above the fold, poster image always, no autoplay with sound. Pause when offscreen.
- Sprite sheets and image sequences: compute **decoded memory** (W × H × 4 bytes per image or sheet) and frame count before choosing — details in advanced-motion-and-3d.md. Cap canvas resolution at rendered size × min(DPR, 2) unless approved.
- Release resources on destroy: `ImageBitmap.close()`, drop frame arrays, pause video, disconnect observers.

## 6. Continuous animation

- Avoid infinite loops unless the spec requires them.
- Pause when offscreen (IntersectionObserver → `tl.pause()/play()` or CSS `animation-play-state`).
- Pause on `document.visibilitychange` when hidden (GSAP's ticker throttles in background tabs, but canvas/video/rAF loops of your own must be paused explicitly).
- Respect reduced motion (stop entirely or provide static frame).
- **Precedence of pause reasons.** Keep separate flags — `userPaused` (explicit control), `reducedMotion`, `merchantDisabled`, `offscreen`, `hiddenTab`, `editorBlockSelected` — and play only when **none** is set. Automatic resume (entering the viewport, tab visible, block deselected, a responsive rebuild) clears only its own flag and must never override an explicit user pause or a reduced-motion preference (tested: C9 in the skill's isolated tests).
- Provide a pause control if motion lasts > 5 s and runs alongside other content (accessibility.md).

## 7. Measurement protocol (Stage A baseline and Stage F comparison)

1. Same page, same theme preview type, same viewport/device emulation, same network/CPU throttling (e.g. Lighthouse mobile defaults; DevTools 4× CPU + "Fast 4G"/"Slow 4G"), cache disabled for cold runs, **at least 5 runs each** for baseline and animated → report median and range (min–max).
2. Record: JS transfer (compressed) and count, media transfer, total requests by class (§3), GSAP/plugin requests introduced (must be 0 on pages without GSAP-powered motion), LCP (lab), CLS (lab), TBT, long tasks count/duration, scroll smoothness (Performance panel frames, dropped frames during the scroll story), INP-like interaction latency for key interactions (variant change, add to cart, drawer open), memory (after load and after 10 editor cycles or 10 interaction cycles).
3. **Tolerances instead of raw differences.** Deterministic metrics (bytes, request counts, number of GSAP cores) are compared exactly. Timing metrics vary between runs: first measure the baseline's own run-to-run range; a difference is a regression only if the animated median exceeds the baseline median by more than the **approved tolerance** (agreed in the plan, e.g. the larger of the baseline range and a fixed delta) **and** the result is reproducible in a second measurement set. Suggested starting points to propose for approval, not universal limits: LCP lab +100 ms, TBT +50 ms, CLS +0.01 (CLS must also stay ≤ 0.1), interaction latency +50 ms, long tasks: no new task > 50 ms attributable to the implementation.
4. Any regression beyond the approved budget/tolerance is FAIL until fixed or explicitly accepted by the user. Differences inside the tolerance are reported as "within tolerance", not as improvements or regressions.
5. Real-device and field data: if unavailable, mark NOT_VERIFIED (do not extrapolate from emulation).

## 8. Budget template (fill in the implementation plan)

| Item | Baseline | Budget (approved) | Measured | Status |
|---|---|---|---|---|
| JS transfer added on this page (compressed) | | | | |
| Media transfer added | | | | |
| Extra requests (by class: introduced GSAP · controller/bootstrap · editor-only) | | | | |
| GSAP requests introduced on pages without GSAP motion | | 0 | | |
| LCP lab (median, range) | | ≤ baseline median + approved tolerance | | |
| CLS lab | | ≤ 0.1 and ≤ baseline | | |
| TBT | | | | |
| Long tasks during scroll story | | | | |
| Peak decoded image memory of the effect (calculated) | | | | |
