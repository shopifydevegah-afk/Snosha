# ScrollTrigger in Shopify Themes

Read for any scroll-triggered or scroll-linked GSAP work. ScrollTrigger API and config options → official `gsap-scrolltrigger` (and `gsap-plugins` for ScrollTo/Observer/ScrollSmoother). This file adds the Shopify-storefront rules.

## 1. Choose the right mode

| Need | Mode | Notes |
|---|---|---|
| Play once when visible | `once: true` or `toggleActions: 'play none none none'` | Often IntersectionObserver + CSS is enough |
| Play/reverse on enter/leave | `toggleActions` | Define reverse behavior in the spec; avoid distracting replays |
| Progress follows scroll | `scrub: true` or a number (smoothing seconds) | Never with `toggleActions` on the same trigger (scrub wins) |
| Many similar items | `ScrollTrigger.batch()` | Creates **one ScrollTrigger per target** (gsap.com; 12 items → 12 triggers in the skill's test) and batches their *callbacks* within an interval so one staggered tween can animate all items that entered together. It reduces tween count, not trigger count; for very large grids, IntersectionObserver + CSS may be cheaper |
| Chapters held on screen | `pin` (+ scrub timeline) | Needs approval when it substantially lengthens the page; evaluate CSS `position: sticky` first (§3.0) |
| Horizontal story | pinned container + horizontal tween with `ease: 'none'` + `containerAnimation` for inner triggers | Mobile fallback = native horizontal scroller or vertical stack |
| Snapping | `snap` (to labels or progress) | Only with approval; never fight momentum scrolling on mobile |

## 2. Trigger, start, end

- `trigger` = an element inside the section root (or the root). Never a global selector.
- `start`/`end` from the spec. Account for the theme's sticky header: compute offsets from the theme's header-height custom property or element, in a function, with `invalidateOnRefresh: true`:
  `start: () => \`top ${headerOffset()}px\`` — where `headerOffset()` reads the theme's own variable (Horizon updates header CSS custom properties on header section load/unload; other themes differ — inspect).
- Scroll distance for scrubbed stories: tie it to content (`end: () => '+=' + track.scrollWidth`) or to a spec value in viewport units — not to a magic pixel number that breaks on mobile.

## 3. Pinning rules

### 3.0 Consider native sticky first
Many "chapters held on screen" designs are a tall section with a `position: sticky` inner panel whose content changes by IntersectionObserver or a CSS scroll-driven animation. That needs no pin spacer, no reparenting and no refresh, and keeps native scrolling. Use ScrollTrigger pinning only when the spec needs scrubbed progress across the pinned duration, precise pin distances or horizontal conversion, and record why sticky was insufficient (technology-selection.md, axis B).

### 3.1 Structure
- **Don't animate the pinned element itself** — gsap.com: it "will throw off the measurements"; animate elements inside it. Only one pinned element per ScrollTrigger.
- **Nested pinning is not supported** (gsap.com ScrollTrigger docs). One pinned wrapper per story; animate its children with one timeline.
- `pinnedContainer` is **not** a nested-pinning feature. It is only for *non-pinning* ScrollTriggers whose `trigger`/`endTrigger` sits inside an element pinned by another ScrollTrigger, so their start/end are offset by the pin duration (gsap.com: "very rarely needed"). Example: a reveal on a caption inside a pinned panel.
- **Pin an internal wrapper, not the controller's lifecycle root.** ScrollTrigger wraps the pinned element in a `.pin-spacer` (and `pinReparent: true` moves it to `<body>` while pinned). Moving a custom element in the DOM fires its `disconnectedCallback`/`connectedCallback`: in the skill's test, pinning a custom element directly produced 11 connect/disconnect callbacks during creation and refresh. A controller that tears down on disconnect would destroy itself. Render `<motion-story><div data-pin>…</div></motion-story>` and pin `[data-pin]`.
- `pinReparent` breaks descendant CSS selectors that depend on nesting (gsap.com) and is expensive; avoid it — fix the transformed/`will-change` ancestor instead, or use a non-pinned variant.

### 3.2 pinSpacing and layout contexts
- `pinSpacing: true` (default) adds padding so following content waits; `false` only for deliberate overlaps (stacked panels), verifying nothing overlaps unintentionally. `pinSpacing: "margin"` uses margin instead.
- gsap.com: if the pinned element's parent is `display: flex`, **`pinSpacing` defaults to `false`**, and in flex or `position: absolute` parents the added padding may not push siblings — space them manually or pin a block-level wrapper. Theme section wrappers are often flex/grid: inspect computed styles.
- Grid parents, `contain: layout/paint`, `overflow: hidden/clip` and transformed ancestors also change pin behavior — inspect the real ancestors in the theme.

### 3.3 Late initialisation and layout stability
- A pin adds its spacing height when it is created. If the runtime loads late (lazy loading, slow network) while the reader is **below** the section, the document grows above them: in the skill's test, a late pin at `scrollY` 1500 grew the page from 3448 to 4248 px with `scrollY` unchanged, so content visibly jumps and CLS can be recorded.
- Mitigations, in order: reserve the pinned distance in CSS before JS (e.g. a min-height on the section matching the spec's scroll distance, under a class that is removed on failure); load the runtime for pinned stories early enough (before the section nears the viewport, `rootMargin` sized generously); if the user is already past the section when it initialises, initialise without the pin (static/final state) or defer creation until the section is above the viewport again — record the choice in the spec.
- Never call `scrollTo()` to "compensate" silently unless approved and tested with keyboard and in-page links.

### 3.4 Multiple pins, sticky UI, ancestors
- Multiple pinned sections on one page: create triggers in page order top→bottom; if sections initialise asynchronously (lazy-loaded runtime, Theme Editor inserts), set `refreshPriority` so refresh order matches DOM order (official guidance), then a single debounced `ScrollTrigger.refresh()`.
- Pinned content must fit the viewport at every supported size; if it cannot on small screens, use a non-pinned mobile variant via `matchMedia`.
- Pinning inside a transformed/`overflow` ancestor misbehaves; theme wrappers sometimes add `transform` or `contain` — inspect computed styles of ancestors.
- `anticipatePin` can reduce the visible jump on fast scroll; test before adding.
- Sticky ATC bars, chat widgets and cookie banners overlay pinned content — include them in QA, never change their z-index without approval.

## 4. Refresh discipline

ScrollTrigger auto-refreshes on viewport resize (debounced). It does **not** know about:

| Event | Action |
|---|---|
| Images in or above the section load (lazy images change height if not reserved) | Reserve space with width/height (Shopify `image_tag` adds them) so refresh is unnecessary; otherwise debounce a refresh on load |
| Web fonts change text metrics | `document.fonts.ready.then(debouncedRefresh)` once |
| Theme Editor inserts/removes/reorders sections | Refresh after load/unload/reorder (theme-editor-lifecycle.md) |
| Section Rendering API patches (filters, variant media, recommendations) | Refresh after the theme's update event |
| Apps/widgets inject content (reviews, upsells) | A `ResizeObserver` on the **app/widget container or a content wrapper outside any pin spacer** → debounced refresh (see loop rule below) |
| Accordions/tabs above the trigger expand | Refresh after the transition ends |

- Debounce/batch: one shared `requestRefresh()` (e.g. rAF or 150–250 ms debounce) per page — never call `refresh()` per image or per frame.
- `ScrollTrigger.refresh()` is global (recomputes all triggers); calling it from one section is acceptable, but don't call it in loops or on scroll.
- **Refresh loops:** a refresh re-creates pin spacers and changes heights. A `ResizeObserver` on `document.body`, on the pinned element or on an ancestor whose size includes the pin spacer therefore fires again after every refresh → refresh → resize → refresh. Observe only elements whose size is not affected by pin spacing, compare the new size with the last refreshed size and ignore changes under a threshold (e.g. 1 px), and ignore observer callbacks while a refresh is in progress (`ScrollTrigger.addEventListener('refreshInit'/'refresh')`).
- **Safe timing:** refresh after layout is final for the frame — after late images without reserved dimensions have loaded, after `document.fonts.ready`, after the theme's DOM update has completed (next animation frame after the update event), after Theme Editor load/unload/reorder. Never during scroll handlers, inside `onUpdate`, or synchronously within a ResizeObserver callback chain without the guard above.

## 5. Mobile and viewport behavior

- Mobile browser toolbars resize the viewport while scrolling. `ScrollTrigger.config({ ignoreMobileResize: true })` (since 3.10.0) skips the `refresh()` for vertical resizes of about 25% of the viewport height on touch-only devices, avoiding jumps at the cost of possibly slightly inaccurate start/end positions (gsap.com ScrollTrigger.config docs). It is a page-global setting: set it once in the shared loader policy with approval, not per section.
- Prefer `svh/lvh/dvh` awareness in CSS for pinned panels; test with toolbars shown and hidden on iOS Safari.
- `ScrollTrigger.normalizeScroll()` changes native touch scrolling — not by default; only with approval and real-device testing.
- Orientation change = resize → refresh; ensure matchMedia branches swap cleanly (revert + rebuild).
- Avoid scroll hijacking: no wheel/touch `preventDefault`, no forced scroll positions, no smooth-scroll libraries by default. Users must be able to scroll past any section at their own speed, with keyboard (Space/PageDown/arrow keys), and via in-page links.

## 6. Theme Editor specifics

- Pinned/scrubbed sections must stay editable: when `shopify:section:select` targets this section, ensure it is visible (the editor scrolls to it); when `shopify:block:select` targets a block, jump the timeline to that block's state (e.g. `tl.tweenTo(label)` or `progress()` set) and pause scrubbing if needed; restore on deselect.
- Pin spacers created by ScrollTrigger are inserted around the pinned element; on `shopify:section:unload` the context revert must remove them, otherwise the page keeps ghost spacing (verified in the skill's test: reverting the context removed the spacer and restored the page height and the wrapper's original parent).
- After `shopify:section:reorder` positions change → refresh.

## 7. Production hygiene

- `markers: true` only during development; QA must confirm none ship (search the diff for `markers`).
- Give each trigger an `id` that **starts with the section id** (e.g. `` `${sectionId}-story` ``) for debugging and targeted kills; QA filters triggers with exactly that prefix (qa-and-debugging.md).
- No triggers on pages/sections where the element doesn't exist (guard `if (!trigger) return`).
- Prefer one timeline with one ScrollTrigger per story over many small triggers.
- ScrollTrigger lives on the top-level timeline or tween, never on child tweens inside a timeline (official guidance).

## 8. Fallbacks

- Reduced motion: no scrub/pin; content laid out as a normal vertical sequence with final states (accessibility.md).
- Runtime failure: the same static layout. Design the static layout first — the scroll story is an enhancement of it.
- Small/low-end devices: simplified variant per spec (no pin, fewer layers, fade-only).
