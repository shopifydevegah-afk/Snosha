# GSAP Controller Architecture in Shopify Sections

Read in Stage D whenever GSAP was selected. API details (vars, eases, position parameter syntax, plugin options) → official skills `gsap-core`, `gsap-timeline`, `gsap-plugins`, `gsap-utils`. This file covers how those APIs are **structured** inside a Shopify theme.

## 1. Ownership model

- **One controller instance per section instance**, bound to the section's own root element (custom element or `[data-motion-root]` inside `#shopify-section-{{ section.id }}`).
- Everything the controller creates (tweens, timelines, ScrollTriggers, SplitText instances, observers, listeners, timers, rAF loops) is registered so a single `destroy()` removes it.
- Prefer the theme's component model. If it uses custom elements (Horizon `Component`, Focal custom elements), make the controller a custom element: `connectedCallback` = init, `disconnectedCallback` = destroy. Otherwise use one event-based registry (see theme-editor-lifecycle.md). Never both for the same section.

## 2. Scoping

- Wrap creation in `gsap.context(fn, root)` — selector strings inside are scoped to `root`, and `ctx.revert()` reverts tweens, ScrollTriggers, SplitText and matchMedia created inside it.
- When breakpoints/reduced motion matter, use `gsap.matchMedia()` with the scope as the third argument (`mm.add(conditions, handler, root)`); the scope can also be set as the only argument of `gsap.matchMedia(root)` (both forms are documented on gsap.com); it creates its own context internally — do not nest a `gsap.context()` inside a matchMedia handler (official `gsap-core` guidance). Revert with `mm.revert()`.
- Never use document-wide selectors (`'.card'`) — always scoped strings or element refs (`root.querySelectorAll`, `gsap.utils.selector(root)`, theme `refs`).
- Never call `ScrollTrigger.getAll().forEach(t => t.kill())`, `gsap.globalTimeline.clear()`, `ScrollTrigger.killAll()` or `gsap.killTweensOf('*')` in a theme — they destroy other sections' animations. Kill only what this instance owns (context revert, or `ScrollTrigger.getById(id)` with a per-instance id such as `${sectionId}-story`; QA filters on the same prefix).
- No `gsap.defaults()` / `gsap.config()` changes unless an approved shared motion policy exists. Use timeline-level `defaults` instead.

## 3. Idempotent, race-safe initialisation

The example below is the exact file executed by the skill's isolated browser tests (sources-and-maintenance.md §5). Lines marked "tests only" are test hooks; remove them in production. Adapt the base class (e.g. Horizon `Component`), JSDoc typing, naming and import specifier to the theme.

```js
// motion-story.js — ILLUSTRATIVE section controller (custom element).
// Replace the breakpoint queries with the theme's VERIFIED values and ranges.
import { loadMotion } from './motion-runtime.js'; // in a theme: the import-map specifier or asset URL

const QUERIES = {
  mobile: '(max-width: 749px)',                       // e.g. theme "small"
  tablet: '(min-width: 750px) and (max-width: 989px)', // only if the theme really has this range
  desktop: '(min-width: 990px)',
  reduce: '(prefers-reduced-motion: reduce)',
};

class MotionStory extends HTMLElement {
  #generation = 0;              // increments on every start/teardown; stale async work compares against it
  /** @type {any} */ #mm = null; // gsap.matchMedia() instance
  #userPaused = false;          // explicit user choice, survives responsive rebuilds
  /** @type {AbortController | null} */ #life = null; // listeners that live while connected

  connectedCallback() { this.#start(); }
  disconnectedCallback() { this.#teardown(); }

  #setState(state) { this.dataset.motion = state; } // CSS may only hide/animate under [data-motion="ready"]

  async #start() {
    this.#teardown();                               // idempotent; also invalidates older generations
    const generation = this.#generation;
    if (this.dataset.motionEnabled === 'false') return this.#setState('disabled'); // merchant setting
    this.#life = new AbortController();
    this.querySelector('[data-motion-pause]')?.addEventListener('click', () => this.#togglePause(), { signal: this.#life.signal });
    this.#setState('loading');

    let gsap;
    try {
      gsap = await loadMotion(['ScrollTrigger']);
    } catch (error) {
      if (generation === this.#generation) this.#fail(error); // a stale rejection never touches a newer start
      return;
    }
    if (generation !== this.#generation || !this.isConnected) return; // disconnected or restarted meanwhile

    try {
      this.#mm = gsap.matchMedia();
      // The handler runs when ANY condition matches. mobile/tablet/desktop together cover every width,
      // so it always runs; reduce is a flag inside it. It reverts and re-runs whenever any condition toggles.
      this.#mm.add(QUERIES, (context) => this.#buildBranch(gsap, context, generation), this);
      if (generation === this.#generation && this.dataset.motion === 'loading') this.#setState('ready');
    } catch (error) {
      this.#fail(error);
    }
  }

  #buildBranch(gsap, context, generation) {
    const { mobile, tablet, desktop, reduce } = context.conditions;
    const branch = new AbortController(); // listeners/observers owned by THIS branch only
    let observer = null;
    try {
      if (reduce) {
        this.dataset.motionBranch = 'reduced'; // static or crossfade-only variant defined in the spec
        return () => branch.abort();
      }
      this.dataset.motionBranch = desktop ? 'desktop' : tablet ? 'tablet' : 'mobile';
      const id = `${this.dataset.sectionId}-story`; // QA filters on this exact prefix
      const tl = gsap.timeline({
        paused: this.#userPaused,
        scrollTrigger: desktop ? { id, trigger: this, start: 'top 80%', end: 'bottom 20%', scrub: 0.5, invalidateOnRefresh: true } : undefined,
      });
      tl.from(this.querySelectorAll('[data-motion-item]'), { y: mobile ? 16 : 40, autoAlpha: 0, stagger: 0.08, ease: 'power2.out' });
      if (this.hasAttribute('data-test-throw')) throw new Error('build failed (test)'); // tests only

      // Animations created LATER (events) are only reverted if added to the context explicitly.
      // (Shown to illustrate context.add(); for a fixed hover effect prefer one prebuilt paused timeline, §6.)
      const onHover = (event) => context.add(() => {
        gsap.to(event.currentTarget, { scale: 1.03, duration: 0.2, overwrite: 'auto' });
      });
      this.querySelectorAll('[data-motion-item]').forEach((item) =>
        item.addEventListener('pointerenter', onHover, { signal: branch.signal }));

      // Offscreen pause without overriding an explicit user pause.
      if (!desktop) {
        observer = new IntersectionObserver(([entry]) => {
          if (this.#userPaused) return;
          entry.isIntersecting ? tl.play() : tl.pause();
        });
        observer.observe(this);
      }
      this._timeline = tl; // exposed for tests only
      return () => { branch.abort(); observer?.disconnect(); this._timeline = null; }; // context.revert() handles GSAP objects
    } catch (error) {
      branch.abort(); observer?.disconnect();
      // Errors thrown here on a later breakpoint change are not caught by #start(): fail asynchronously.
      queueMicrotask(() => { if (generation === this.#generation) this.#fail(error); });
      return undefined;
    }
  }

  #togglePause() {
    this.#userPaused = !this.#userPaused;
    const tl = this._timeline;
    if (tl) this.#userPaused ? tl.pause() : tl.play();
    this.querySelector('[data-motion-pause]')?.setAttribute('aria-pressed', String(this.#userPaused));
  }

  #fail(error) {
    this.#revert();
    this.#setState('failed'); // static content remains; nothing is left hidden
    console.warn('[motion-story]', error?.message ?? error);
  }

  #revert() {
    try { this.#mm?.revert(); } finally { this.#mm = null; }
  }

  #teardown() {
    this.#generation++;
    this.#revert();
    this.#life?.abort(); this.#life = null;
    delete this.dataset.motion; delete this.dataset.motionBranch;
  }
}

if (!customElements.get('motion-story')) customElements.define('motion-story', MotionStory);
```

### 3.1 What the example guarantees

| Hazard | Mechanism |
|---|---|
| Disconnect while the runtime loads | `#teardown()` increments `#generation`; the awaiting `#start()` sees a different generation (or `!isConnected`) and returns without building |
| Disconnect → reconnect before the old request settles | The reconnect starts a new generation; the old success/failure handler is stale and ignored; exactly one initialisation results |
| Stale rejection | `#fail()` is only called when `generation === this.#generation`, so an old failure cannot overwrite a newer `disabled`/`ready` state |
| Error during timeline construction | The branch's own `try/catch` releases branch listeners/observers; `#fail()` reverts the matchMedia (which reverts everything GSAP created so far) and sets `data-motion="failed"`; content is left in its server-rendered state |
| Errors on a later breakpoint change | matchMedia re-runs the handler outside `#start()`'s `try`; the branch catches it itself and fails asynchronously (never throws from inside GSAP's media listener) |
| Partial initialisation | Nothing is marked `ready` until the handler completed; any failure path reverts the whole instance, never a half-built state |
| Responsive branch cleanup | Listeners/observers created in a branch use that branch's `AbortController`/`disconnect()` in the returned cleanup; matchMedia calls it when the branch stops matching |
| Per-instance ownership | All state is in private fields of the element; no module-level mutable state except the shared loader |
| Idempotent teardown | `#teardown()` can run any number of times; `#revert()` nulls the instance in `finally` |
| User pause | `#userPaused` lives on the instance, survives rebuilds and is checked before any automatic play |
| Merchant disables motion | `data-motion-enabled="false"` → no runtime request at all |

### 3.2 matchMedia conditions must cover every state

- The handler of `mm.add(conditions, handler)` runs when **any** condition matches and re-runs (after reverting) whenever any condition toggles (gsap.com `gsap.matchMedia()`). A condition set of only `{ desktop, reduce }` never runs on mobile without reduced motion — reproduced in test B0 of the skill's isolated tests.
- Define width conditions that **together cover every viewport width** with no gaps or overlaps, using the theme's verified breakpoints (e.g. a theme with 750/990 px boundaries → `(max-width: 749px)`, `(min-width: 750px) and (max-width: 989px)`, `(min-width: 990px)`). If the theme has no tablet range, use two width conditions. Fractional widths: if the theme uses `max-width: 749.98px` style queries, copy them exactly.
- Put `reduce` in the same condition object and branch on it inside the handler, so every combination is handled: mobile/tablet/desktop × reduce/no-preference.
- Alternatively, register separate `mm.add()` calls per state; then the reduced-motion state must exclude the others (`(prefers-reduced-motion: no-preference) and (min-width: 990px)` etc.) so only one branch runs.

Conceptual and tested matrix (C1 in the isolated tests): 375 px → `mobile`; 800 px → `tablet`; 1280 px → `desktop` (1 ScrollTrigger); reduce at 1280 px → `reduced` (0 triggers); reduce + 375 px → `reduced`; reduce turned off live → `mobile`. Each change reverts the previous branch (C2: no leftover listeners after five rebuilds).

## 4. Initial states and FOUC/FOIC

- Server HTML renders the **final, readable** state. Never ship CSS that hides content unconditionally.
- If an entrance needs a hidden start state before JS runs (to avoid a visible "jump"), gate it: `[data-motion="pending"] .x { opacity: 0 }` where `pending` is set by a tiny inline/early script **and** removed by a timeout or failure path; or accept that the first frame shows final state and animate only below-the-fold elements.
- Prefer `gsap.from()` / `fromTo()` for entrances: the final state remains the CSS state, so a revert restores readable content. Mind `immediateRender` when stacking `from()` tweens on one property (official `gsap-core`).
- Use `autoAlpha` for fades so elements at 0 are `visibility: hidden` and not focusable/clickable — but never leave important content at `autoAlpha: 0` after the animation or on failure.
- The LCP element (hero image/heading) must not start at `opacity: 0` (Shopify: Chrome excludes `opacity: 0` elements from LCP candidacy; fade-ins delay LCP). Animate secondary elements, or animate the LCP element with transform only from a visible state.

## 5. Transform ownership

- One owner per property per element. If the theme (slider, sticky, hover CSS, view transitions) already transforms an element, wrap it and animate the wrapper or an inner child.
- CSS `transition: transform` on an element GSAP animates causes lag/fighting — remove the transition for that property or animate a different element.
- `transform` on ancestors breaks `position: sticky/fixed` descendants and creates containing blocks; check pinned/sticky content.

## 6. Interaction timelines and rapid input

- Build hover/press timelines once (paused) and `play()`/`reverse()` them — never create a new tween per event.
- For toggles use `tl.reversed(!tl.reversed())` patterns or explicit state; ignore input while a non-interruptible step runs only if the spec requires it.
- Use `overwrite: 'auto'` (or explicit `killTweensOf(target)` scoped to the target) when ad-hoc tweens may stack.
- Touch: provide tap/focus equivalents; `@media (hover: hover)` / `matchMedia('(hover: hover)')` gates pointer-only effects.

## 6a. Ownership of animations created later

- `gsap.context()` / a matchMedia branch only collect animations created **while their function runs**. A tween created later by a click, hover, `setTimeout`, promise callback, observer or theme event is **not** owned by the context, and `revert()` will not touch it — unless it is added explicitly.
- Documented ways to own later work: call `context.add(() => { gsap.to(...) })` inside the handler (the matchMedia handler receives its context), or register a named method with `self.add('onClick', fn)` and call `ctx.onClick()` (gsap.com `gsap.context()` "Adding to a Context"). Functions passed to `.add()` may return a cleanup function, which runs on revert.
- Alternatively build interaction timelines once, paused, inside the branch (§6) — they are owned automatically and only `play()`/`reverse()` is called later.
- Non-GSAP resources (listeners, observers, timers, rAF) are never owned by a context: release them in the branch's returned cleanup (branch-scoped `AbortController`, `observer.disconnect()`), and instance-wide ones in `disconnectedCallback`.
- After a responsive rebuild, no listener, observer or timer of the obsolete branch may remain (test C2 counts live listeners; C8 shows a hover tween created via `context.add()` is reverted on teardown).
- An async callback that may resolve after teardown (image decode, fetch, `video.seeked`) must check the instance generation/`AbortSignal` before creating animations.

## 7. Dynamic values and refresh

- Function-based values (`x: () => -(track.scrollWidth - root.clientWidth)`) + `invalidateOnRefresh: true` for anything measured from layout.
- Measure once per refresh, not per frame. Batch DOM reads before writes.
- Stagger with grid awareness (`stagger: { grid: 'auto', from: 'start' }`) for card grids; in RTL, "start" visual order is mirrored — see responsive-and-rtl.md.

## 8. Plugins

- SplitText: split only the unit animated (`lines` or `words`), prefer `autoSplit: true` with `onSplit()` returning the animation; revert through context. Never split Arabic into characters (responsive-and-rtl.md). Keep `aria` default (`auto`) or provide an accessible equivalent.
- Flip: capture state before the theme's DOM update and animate after; coordinate with the theme's morph/patch timing; ensure the final layout is correct without the animation.
- MotionPath/DrawSVG/MorphSVG: decorative SVG gets `aria-hidden="true"`.
- Observer/Draggable: must not block native scroll on touch unless approved; provide buttons as alternative.

## 9. Callbacks

- Keep `onUpdate` work trivial (no layout reads, no DOM creation).
- Callbacks that touch DOM outside the context (classes on other elements, aria updates) need matching cleanup.
- Never use callbacks to drive essential state (e.g. enabling the add-to-cart button).

## 10. Cleanup inventory (must all be released in destroy)

GSAP: context/matchMedia revert (covers tweens, timelines, ScrollTriggers, SplitText and Flip created **inside** the context or added with `context.add()`; see §6a for later-created animations). Non-GSAP: IntersectionObserver/ResizeObserver/MutationObserver `disconnect()`, `removeEventListener` (or AbortController), `clearTimeout/clearInterval`, `cancelAnimationFrame`, `video.pause()` + detach heavy `src` if appropriate, `ImageBitmap.close()`, canvas context references nulled, media query listeners removed, theme event subscriptions removed.
