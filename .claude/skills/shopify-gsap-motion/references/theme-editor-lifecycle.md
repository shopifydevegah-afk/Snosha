# Theme Editor Lifecycle (mandatory for every animated section)

## 1. What the editor does (Shopify docs, verified via Shopify docs search 2026-12-30)

- When merchants customise sections/blocks, their HTML is **added, removed or re-rendered directly in the existing DOM without reloading the page**. JavaScript that ran on page load does not run again.
- A selected section or block must **become and stay visible** while selected (e.g. a slideshow scrolls into view, goes to the selected slide and pauses).
- The editor emits events that **bubble** and are **not cancellable**. `event.target` is the section wrapper or the block element (identified by the data attributes from `{{ block.shopify_attributes }}`).

| Event | Target | `event.detail` | Expected action |
|---|---|---|---|
| `shopify:section:load` | section | `{ sectionId }` | Section added or re-rendered: initialise as if the page had just loaded |
| `shopify:section:unload` | section | `{ sectionId }` | Section deleted **or about to be re-rendered**: remove listeners, observers, animations; no leaks |
| `shopify:section:select` | section | `{ sectionId, load }` | Selected in sidebar; editor scrolls to it — keep it in view and visible |
| `shopify:section:deselect` | section | `{ sectionId }` | Deselected |
| `shopify:section:reorder` | section | `{ sectionId }` | Section moved |
| `shopify:block:select` | block | `{ blockId, sectionId, load }` | Show the block (slide to it, reveal it, pause autoplay) |
| `shopify:block:deselect` | block | `{ blockId, sectionId }` | Resume normal behavior |
| `shopify:inspector:activate` / `deactivate` | — | — | Preview inspector toggled |

`load` is `true` when the select event comes from a section re-render, `false` for a user selection.

Detection: Liquid `request.design_mode`; JS `Shopify.designMode` (`true` in editor, `undefined` otherwise); `Shopify.inspectMode`; visual preview: `request.visual_preview_mode` / `Shopify.visualPreviewMode`. Shopify cautions that these should not be used to make the editor preview differ from the live store in general — only for editor-specific needs. `block.shopify_attributes` returns nothing outside the editor; always render it on the block's root element so selection works.

## 2. Pick one ownership model per section

### A. Custom element (preferred when the theme uses custom elements)
- Re-render replaces the section's HTML → the old element's `disconnectedCallback` runs, the new element's `connectedCallback` runs. Lifecycle is automatic; do **not** additionally initialise the same element from `shopify:section:load`.
- Use editor events only for select/deselect/reorder behaviors, listening on `document` and filtering to this instance: render `data-section-id="{{ section.id }}"` on the element and ignore events where `e.detail.sectionId !== this.dataset.sectionId` (for block events, also check `this.contains(e.target)`).
- Register those document listeners with an `AbortController` signal created in `connectedCallback` and aborted in `disconnectedCallback`.
- Registration caveat: the custom element only upgrades if its definition has run. When the **first** instance on a page is added in the editor, the section's own `<script>` inside the inserted HTML does not execute — use the editor-only discovery bootstrap (shopify-integration.md §6.1) or a controller file that is already loaded. Once defined, every later insertion upgrades automatically.
- If the editor re-renders a section by **morphing** instead of replacing (theme-specific), `connectedCallback` may not fire; the model-A controller must then also react to `shopify:section:load` for its own `sectionId` by rebuilding — this is the one exception to "do not initialise from `shopify:section:load`", and it must go through the same idempotent `#start()`.

### B. Event-based registry (classic themes without custom elements)
```js
// Illustrative. One registry per controller type; instance map keyed by section id.
const instances = new Map();
function initIn(scope) {
  scope.querySelectorAll('[data-motion-story]').forEach((root) => {
    const id = root.dataset.sectionId;
    if (instances.has(id)) return;            // idempotent
    instances.set(id, createStory(root));     // returns { destroy, onBlockSelect?, onBlockDeselect? }
  });
}
function destroyIn(scope) {
  scope.querySelectorAll('[data-motion-story]').forEach((root) => {
    const id = root.dataset.sectionId;
    instances.get(id)?.destroy(); instances.delete(id);
  });
}
initIn(document);
// For the FIRST section added in the editor this file may not be loaded yet: the editor bootstrap
// (shopify-integration.md §6.1) loads it, and then initIn(document) above picks up the new section.
document.addEventListener('shopify:section:load', (e) => initIn(e.target));
document.addEventListener('shopify:section:unload', (e) => destroyIn(e.target));
document.addEventListener('shopify:section:reorder', requestRefresh);
document.addEventListener('shopify:block:select', (e) => instances.get(e.detail.sectionId)?.onBlockSelect?.(e.detail.blockId, e.target));
document.addEventListener('shopify:block:deselect', (e) => instances.get(e.detail.sectionId)?.onBlockDeselect?.(e.detail.blockId, e.target));
```
The file itself must be guarded against double execution (classic scripts repeated by multiple section instances — see shopify-integration.md §4.3).

**Never** combine A and B for one section, and never also run a global "init all on DOMContentLoaded" for elements that self-initialise.

## 3. Required behaviors

| Situation | Required behavior |
|---|---|
| First animated section added to a page that had none | Controller is registered without reload (editor bootstrap or pre-loaded controller), GSAP is loaded lazily at that moment, section initialises; no storefront request is added |
| Section added | Initialises; ScrollTriggers created after the section is in the DOM; global refresh requested so other sections' triggers recalculate |
| Section removed | `destroy()` reverts everything: tweens, ScrollTriggers **and their pin spacers**, SplitText, observers, listeners, timers, rAF, video/canvas resources |
| Setting changed (= unload + load of same section) | Net result is exactly one instance, no doubled listeners or triggers. Verify by repeating 10+ times and checking counts (qa-and-debugging.md) |
| Section duplicated | Two independent instances with distinct ids; no shared mutable module state |
| Section reordered | Positions refreshed; `refreshPriority` respected if used |
| Section selected | Visible and stable: for pinned/scrubbed sections, make content readable (e.g. jump to a sensible progress) rather than leaving a mid-animation or hidden state |
| Block selected | Jump/scroll the animation to that block's state (slide, chapter label, hotspot open) and pause autoplay/scrub as needed; content of the block fully visible |
| Block deselected | Resume normal state |
| Inspector active | No hover-only states that hide content; clickable overlays must not cover block areas |

## 4. `Shopify.designMode` — use deliberately

Allowed uses:
- Skip one-time intro sequences or entrance animations that would hide content every time a setting changes (show final state in editor).
- Disable autoplay loops while a block is selected.
- Avoid analytics/tracking side effects.
- Make pinned stories inspectable (e.g. allow block select to jump to chapters).

Not allowed:
- Disabling all motion so the merchant can never preview it. The merchant must be able to see representative motion (e.g. motion runs; only re-entrance-on-every-edit is suppressed). Document the editor behavior in the plan.

## 4a. Merchant motion setting and preferences in the editor

- Toggling an `enable_motion` setting re-renders the section: the result must be one instance in the new state (`data-motion="disabled"` → zero GSAP work for it).
- Reduced motion set in the OS is honoured in the editor preview as well; document this so merchants understand why motion may not show.

## 5. Theme Editor ≠ storefront AJAX

- Editor events are **not** emitted for storefront updates (cart, variant change, filtering, pagination, recommendations, quick add). Those come from the theme's own mechanisms (e.g. Section Rendering API + DOM morphing, custom events like Horizon `ThemeEvents`).
- DOM morphing (e.g. Horizon `morph.js`) may **keep** existing elements and patch their children — `connectedCallback` may not fire. Controllers that depend on child elements must react to the theme's update event (or a scoped `MutationObserver`) to rebind or refresh.
- Replaced nodes: never keep references to elements that a theme update can replace; re-query from the root on update.

## 6. Editor QA (also in templates/qa-report.md)

Add the **first** animated section to a page with none (no reload) and confirm it initialises; add, remove, duplicate, reorder, change each setting, select section, select each block, deselect, repeat load/unload 10+ times, toggle inspector; check console errors, listener/trigger counts, leftover pin spacers, scroll position correctness, and that the preview still represents the live store.
