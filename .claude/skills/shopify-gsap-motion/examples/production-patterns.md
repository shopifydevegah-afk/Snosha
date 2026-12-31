# Production Scenario Library

Illustrative guidance, not a mandated architecture. Each scenario: **Approach** (default) · **Alternatives** · **Risks** · **Fallback** · **Tests** (QA report rows to prioritise). All scenarios also inherit the mandatory lifecycle, accessibility and performance rules.

---

### 1. Animated hero section
- **Approach:** Static, complete hero in Liquid (heading, copy, CTAs, eager LCP image with `fetchpriority="high"`). Animate secondary elements (eyebrow, CTA, decorative layers) with CSS on load; GSAP timeline only if the approved spec has multi-step choreography.
- **Alternatives:** IntersectionObserver not needed above the fold; GSAP timeline when sequencing ≥3 elements with overlaps.
- **Risks:** LCP delay, CLS from late-loading layers, runtime on critical path.
- **Fallback:** Final composition, no motion.
- **Tests:** LCP lab vs baseline, CLS, JS-off, reduced motion, mobile layout.

### 2. Hero product entrance without delaying LCP
- **Approach:** The product image is visible from first paint (opacity 1). Entrance uses transform only (e.g. small `y` + `scale` from 0.96) starting after first paint, or animates a wrapper/shadow/background around it. Never `opacity: 0` → 1 on the LCP element.
- **Alternatives:** Animate a duplicate decorative layer while the real image stays static.
- **Risks:** Chrome excludes `opacity: 0` elements from LCP; JS-gated reveal adds seconds.
- **Fallback:** Static product image.
- **Tests:** LCP element identified in Performance panel; LCP lab before/after; throttled mobile run.

### 3. Scroll reveal
- **Approach:** Theme's reveal utility if present; otherwise IntersectionObserver adds a class once; CSS transition on transform/opacity; hidden state only under a JS-ready class.
- **Alternatives:** CSS `animation-timeline: view()` inside `@supports`; GSAP ScrollTrigger only when already loaded for the page.
- **Risks:** Content invisible on JS failure; too many observers.
- **Fallback:** Visible content.
- **Tests:** JS-off, fast scroll, reduced motion, CLS.

### 4. Staggered product cards
- **Approach:** CSS `--index` custom property (Liquid `forloop.index0`) → `transition-delay: calc(var(--index) * 60ms)` triggered by one observer on the grid; cap total stagger.
- **Alternatives:** `ScrollTrigger.batch()` for long infinite-scroll grids when GSAP is already loaded.
- **Risks:** Quick add/hover states owned by theme transforms; product cards re-rendered by filtering/pagination (no editor events).
- **Fallback:** Cards visible.
- **Tests:** Filtering/pagination re-render, quick add, hover/focus states, RTL order.

### 5. Animated typography
- **Approach:** Line-level reveal with pre-wrapped lines or mask + translate on whole heading lines; SplitText `lines` with `autoSplit` + `onSplit` (Latin scripts) when lines are dynamic.
- **Alternatives:** Word-level in Latin scripts; no character splits for Arabic.
- **Risks:** Screen reader double reading, font-load reflow, broken Arabic shaping, CLS from splitting.
- **Fallback:** Plain heading.
- **Tests:** Screen reader read-out, Arabic rendering, font loading, resize re-split.

### 6. Hover interactions with touch alternatives
- **Approach:** CSS transitions under `@media (hover: hover)`, mirrored on `:focus-visible`; touch gets visible content or tap-toggle with a real `<button aria-expanded>`.
- **Alternatives:** GSAP paused timeline with play/reverse for multi-step hovers.
- **Risks:** Hidden info on touch, sticky hover on iOS, conflicting theme hover transforms.
- **Fallback:** Content always visible.
- **Tests:** Touch device/emulation, keyboard, rapid hover in/out.

### 7. Floating product images
- **Approach:** CSS keyframes (translate few px, slight rotate) on a wrapper; IntersectionObserver pauses offscreen; disabled under reduced motion; pause control if long-running beside content.
- **Alternatives:** GSAP `yoyo` tween when choreographed with other motion.
- **Risks:** Battery/CPU on idle loops, LCP if applied to hero image opacity.
- **Fallback:** Static image.
- **Tests:** Offscreen pause (Performance panel idle), reduced motion, pause control.

### 8. Layered 2.5D parallax
- **Approach:** 2–6 transparent layers, transform-only, scrubbed ScrollTrigger (or CSS scroll-driven with `@supports`), offsets per layer from the spec; reduced/no effect on small screens.
- **Alternatives:** Pointer-based tilt on fine pointers only.
- **Risks:** GPU memory from large layers, edges revealed, motion sickness.
- **Fallback:** Flattened composite image.
- **Tests:** Memory, edge reveal at all breakpoints, reduced motion, low-end throttled run.

### 9. Sprite-sheet product rotation
- **Approach:** Compute decoded size (W×H×4) and texture dimensions first; frame count and size from the measured memory budget for target devices (no universal limit); `background-position` steps or canvas `drawImage` of cells; progress from drag/scroll with button alternatives.
- **Alternatives:** Canvas image sequence; Shopify 3D media if a model exists.
- **Risks:** Huge decoded memory, texture limits on mobile, blurry downscale.
- **Fallback:** First frame `<img>` with alt.
- **Tests:** Memory calc + heap, mobile device, keyboard alternative.

### 10. Canvas image-sequence animation
- **Approach:** Poster `<img>` first; progressive frame loading near viewport with bounded fetch concurrency; bounded sliding decode window with `ImageBitmap.close()` on eviction; DPR-capped canvas; ScrollTrigger scrub maps progress → frame; draw only on index change.
- **Alternatives:** Scroll-scrubbed video.
- **Risks:** Transfer size, decode jank, memory growth, missing frames.
- **Fallback:** Poster image.
- **Tests:** Transfer/request totals, long tasks during scroll, decoded/GPU memory after scroll cycles (not only JS heap), bounded concurrent requests, no decode after teardown, failed-frame handling (never blank), canvas context failure, reduced motion.

### 11. Scroll-controlled video
- **Approach:** Muted `playsinline` video with poster; seek-friendly encoding; map ScrollTrigger progress to `currentTime` only after metadata is ready; one pending target time while `seeking` (latest wins), ignore stale `seeked` after teardown/source change; load on approach; release decoder on destroy.
- **Alternatives:** Image sequence where seeking stutters; normal autoplay-muted loop with pause button.
- **Risks:** iOS seeking smoothness, Shopify transcoding changing keyframe interval, data usage.
- **Fallback:** Poster image + optional play button.
- **Tests:** Real iOS Safari, Android Chrome, slow network, metadata never loading (poster stays), rapid scrubbing both directions, reduced motion.

### 12. Pinned product storytelling
- **Approach:** Evaluate CSS `position: sticky` chapters first; if pinning is approved, pin an internal wrapper (never the custom-element root, never a nested pin); one scrubbed timeline with labels per chapter; chapter text is real HTML in reading order; purchase info available outside the story; mobile = non-pinned stacked chapters unless approved.
- **Alternatives:** Sticky CSS chapters with IntersectionObserver state (native-first, like a CSS `position: sticky` stack).
- **Risks:** Page length, sticky header overlap, editor usability, keyboard reach.
- **Fallback:** Stacked chapters.
- **Tests:** Editor block select → chapter, pin spacer cleanup, keyboard, header offset, RTL, late pinning layout stability (Q15), no refresh loop.

### 13. Horizontal scrolling section
- **Approach:** Native horizontal scroller (`overflow-x: auto` + `scroll-snap-type`) with buttons first; pinned GSAP horizontal (`ease: 'none'`, `containerAnimation` for inner triggers) only with approval.
- **Alternatives:** Theme carousel/slider component.
- **Risks:** Focus on offscreen cards, RTL direction, trapping scroll, mobile overflow.
- **Fallback:** Native scroller or vertical list.
- **Tests:** Focus scrolling into view, RTL start position, horizontal overflow, touch swipe.

### 14. Exploded product view
- **Approach:** Component renders aligned to the assembled composite; position map; scrubbed or click-driven timeline; callouts as HTML.
- **Alternatives:** Static exploded diagram + hover/focus callouts.
- **Risks:** Missing component renders (report), many layers on mobile.
- **Fallback:** Assembled image + parts list.
- **Tests:** Asset completeness, mobile simplification, reduced motion.

### 15. Product ingredient storytelling
- **Approach:** Ingredient elements stagger around a static product; names/benefits in HTML; IntersectionObserver or one ScrollTrigger timeline; merchant-editable ingredient blocks.
- **Alternatives:** Pinned chapters per ingredient (scenario 12).
- **Risks:** Text baked into images, RTL physical vs logical directions.
- **Fallback:** Ingredient list/grid.
- **Tests:** Block add/remove in editor, RTL, screen reader.

### 16. Interactive hotspots
- **Approach:** Hotspots are `<button aria-expanded aria-controls>` positioned over the image (percent coordinates from block settings); popover content in HTML; open/close with CSS transitions; Esc closes; focus management.
- **Alternatives:** List of features beside the image on mobile.
- **Risks:** Tiny touch targets, overlap at small sizes, hover-only.
- **Fallback:** Visible feature list.
- **Tests:** Keyboard/Esc, touch target size, block select opens hotspot.

### 17. Morning/night routine transitions
- **Approach:** Tabs (`role="tablist"` per theme pattern) switching panels; CSS crossfade/transform between states; background/color via CSS custom properties.
- **Alternatives:** GSAP timeline when multiple elements morph in sequence; Flip when layout changes.
- **Risks:** Panels hidden from SR incorrectly, color contrast during transition, rapid toggling.
- **Fallback:** Both routines stacked or tabs without animation.
- **Tests:** Keyboard arrows per tab pattern, rapid switching, reduced motion, contrast.

### 18. Animated tabs and accordions
- **Approach:** Theme's native accordion/`<details>`/tabs; height animation via CSS (`interpolate-size`/grid-rows technique where supported) or transform/opacity on content; refresh ScrollTriggers after expand.
- **Alternatives:** GSAP height tween only if necessary (layout cost).
- **Risks:** Layout thrash, triggers below shifting.
- **Fallback:** Instant open/close.
- **Tests:** Keyboard, SR state, triggers below still correct.

### 19. Before/after visual interactions
- **Approach:** Theme's comparison slider if present (e.g. Horizon ships one); otherwise native `<input type="range">` controlling `clip-path`/width via CSS variable.
- **Alternatives:** Draggable (approval) with buttons.
- **Risks:** Touch scroll conflict, keyboard operation.
- **Fallback:** Side-by-side images with labels.
- **Tests:** Keyboard arrows, touch drag vs page scroll, RTL direction.

### 20. Variant-dependent animated media
- **Approach:** Listen to the theme's variant event (never invent one); let the native gallery switch media; animate only the transition of the presentational layer after the theme updates; no blocking of price/availability updates.
- **Alternatives:** Theme view transitions if supported.
- **Risks:** Race with Section Rendering API morph, stale node references, INP.
- **Fallback:** Native instant switch.
- **Tests:** Rapid variant changes, INP-like latency, SR announcement of price, deep-link variant URL.

### 21. Multiple animated sections on one page
- **Approach:** Shared loader (one runtime), per-section contexts, triggers created top→bottom or with `refreshPriority`, single debounced refresh.
- **Risks:** Wrong pin spacing, duplicate runtime, cumulative cost.
- **Tests:** One request per runtime/plugin URL with simultaneous loaders (Q8), trigger positions after all load, total long tasks.

### 22. Multiple instances of the same section
- **Approach:** Instance state on the element/registry keyed by section id; no module-level mutable state; trigger ids `${sectionId}-…` (the QA filter uses the same prefix); classic script guarded.
- **Risks:** Shared timelines, selectors hitting both instances.
- **Tests:** Two instances animate independently; remove one, other unaffected.

### 23. Dynamic section replacement
- **Approach:** Custom element lifecycle or theme update events; re-query from root after Section Rendering API/morph updates; refresh after.
- **Risks:** Morph keeps elements (no reconnect), references to replaced nodes; reconnect before an older runtime request settles.
- **Tests:** Trigger the actual theme update path (cart, filters, recommendations), check counts and visuals (Q16); remove/re-insert during a slow runtime load (Q9, Q10).

### 24. Theme Editor section and block selection
- **Approach:** On section select ensure visible; on block select jump to the block's state and pause autoplay/scrub; restore on deselect; `designMode` suppresses only re-entrance-on-every-edit.
- **Tests:** Full editor matrix (theme-editor-lifecycle.md §6), including the first animated section added to a page that had none (Q1; inserted scripts do not run — shopify-integration.md §6.1).

### 25. Animation initialization after lazy loading
- **Approach:** IntersectionObserver with `rootMargin` starts `loadMotion()` and controller build; if images inside load later, reserve space or debounce refresh.
- **Risks:** Trigger positions wrong; user scrolls past before ready (must still see final state).
- **Tests:** Fast scroll on throttled network; late runtime (Q14); late pinning (Q15).

### 26. Reduced-motion alternatives
- **Approach:** Spec defines per-section alternative (instant, crossfade, static frame, stacked content); implemented in CSS media query and matchMedia branch; live preference change handled.
- **Tests:** Emulated reduced motion at load and toggled mid-session.

### 27. Low-performance mobile devices
- **Approach:** Simplified mobile variant by breakpoint/capability (fewer layers, no pin, lower frame resolution); measure with CPU throttling; optional soft hints (`deviceMemory`) documented.
- **Risks:** Dropped frames, crashes from memory.
- **Tests:** 4×–6× CPU throttle, heap peak, real mid/low-end device (or NOT_VERIFIED).

### 28. RTL and LTR storefronts
- **Approach:** Direction from DOM; each movement labelled logical/physical; horizontal distances signed; Arabic line-level text motion.
- **Tests:** Both locales, horizontal story start, stagger order, Arabic shaping.

### 29. Missing, slow or failed assets
- **Approach:** Poster/static fallback always rendered; progressive loading; errors → keep last good state; editor shows placeholder guidance if merchant hasn't added media.
- **Tests:** 404 frames/video, Slow 3G, blank settings.

### 30. GSAP dependency loading failure
- **Approach:** Loader rejects (missing URL, load error, timeout, missing global, version conflict) → `data-motion="failed"`, static content, one warning, no hidden content, no retry loop; an incompatible existing GSAP is reported, never replaced.
- **Tests:** Block GSAP URL; delay beyond timeout; JS-off; existing compatible/incompatible runtime (Q4–Q7).

### 31. Sticky header and pinned-section conflicts
- **Approach:** Offsets from the theme's header-height variable in function-based `start/end` + `invalidateOnRefresh`; refresh after header section changes; check header hide-on-scroll behavior.
- **Risks:** Content under header, jumps when header shows/hides, sticky ATC overlap.
- **Tests:** Scroll up/down with header states; sticky ATC on PDP.

### 32. Continuous animation outside the viewport
- **Approach:** IntersectionObserver pause/resume; `visibilitychange` pause for own rAF/canvas/video; reduced motion stops; separate pause flags so auto-resume never overrides a user pause or reduced motion.
- **Tests:** Performance panel shows no work while offscreen/hidden tab; user pause persists (Q17).

### 33. Animations inside native sliders
- **Approach:** Animate slide **content**, not the slider track; start on the theme's slide-change event; respect slider autoplay pause rules.
- **Risks:** Transform conflicts, animations on cloned slides, focus on hidden slides.
- **Tests:** Slider controls, keyboard, autoplay pause, block select → slide.

### 34. Rapid user interactions and reverse scrolling
- **Approach:** Reusable paused timelines with play/reverse; `overwrite: 'auto'`; scrubbed timelines are naturally reversible; toggleActions defined for leaveBack.
- **Tests:** 20× rapid toggles, fast scroll up/down, no stuck states.

### 35. Pages that do not require GSAP
- **Approach:** No runtime, no loader, no plugin requests added by this implementation; CSS/native only. The editor-only bootstrap (if used) is not rendered on the storefront. GSAP loaded by an existing app is recorded in the baseline, not counted as a failure.
- **Tests:** Network filter shows zero GSAP requests introduced by the implementation; no motion JS executed.
