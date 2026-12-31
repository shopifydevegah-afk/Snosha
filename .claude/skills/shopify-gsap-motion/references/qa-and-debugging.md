# QA, Debugging and Reporting

Read in Stages E–G. Report with [templates/qa-report.md](../templates/qa-report.md).

## 1. Status vocabulary

| Status | Meaning | Evidence required |
|---|---|---|
| **PASS** | The check ran and met its criterion | What was run, where (URL/preview, browser, viewport/device, throttling), result (numbers, screenshot/video path, console output) |
| **FAIL** | The check ran and did not meet its criterion | Same, plus the observed difference and next action |
| **NOT_VERIFIED** | The check applies but could not be run or lacked adequate evidence | Why (no device, no editor access, no field data, blocked network…) and what would verify it |
| **NOT_APPLICABLE** | The check does not apply to this scope | One-line reason |

Rules: inspection or reasoning is never PASS for a runtime behavior. Emulation is not a physical device. A single lab run is not field CWV. Simulated editor events are not the Theme Editor.

**Project vocabulary mapping.** If the project workflow defines its own statuses (e.g. *Passed / Failed / Inspected / Not run / Requires manual verification*), use the project's words in project reports and keep this mapping: PASS→Passed · FAIL→Failed · NOT_VERIFIED→Not run, Inspected (code read only) or Requires manual verification (needs a human/device) — say which · NOT_APPLICABLE→state "not applicable" with reason.

## 2. Test environments

- Local preview through the project's approved command (e.g. `shopify theme dev` against the confirmed store) — starting/stopping preview servers follows the project's rules.
- Browser automation: Playwright/Chromium for viewport sweeps, screenshots, scroll recordings, reduced-motion emulation (`page.emulateMedia({ reducedMotion: 'reduce' })`), JS-disabled runs (`javaScriptEnabled: false`), request blocking (route the GSAP URL to abort), CPU throttling via CDP.
- Theme Editor checks need the real editor (Shopify admin). Dispatching synthetic `shopify:section:*` events in a plain preview can smoke-test handlers but must be reported as *simulated*, and the real editor items stay NOT_VERIFIED.
- Mobile Safari / Chrome on real devices: NOT_VERIFIED unless actually run (BrowserStack/devices); WebKit in Playwright is a useful signal but not iOS Safari.

## 3. Test procedures

**Visual and motion fidelity**
- Compare initial, key intermediate and final states against the spec/Figma frames at the theme's breakpoints; record scroll positions or timeline labels used.
- Timing/easing: record a video or use `tl.duration()`, labels, and GSDevTools only in a dev build (never shipped).
- Scroll both directions slowly and fast (`mouse.wheel` bursts / `window.scrollTo` jumps); check reverse states, no flicker, no stuck hidden content.
- Repeat interactions rapidly (hover in/out, toggle 20×).
- Horizontal overflow: `document.documentElement.scrollWidth > clientWidth` at each viewport.
- CLS: Performance panel / web-vitals in dev build; layout shift regions highlighted.

**Instance and lifecycle integrity**
- Triggers owned by section: `ScrollTrigger.getAll().filter(t => String(t.vars.id ?? '').startsWith(`${sectionId}-`)).length` before/after 10 unload/load cycles — must be stable. The prefix must be **exactly** the one the controller uses for `id` (the skill's example: `` `${sectionId}-story` ``); include the trailing `-` so section `abc` does not match `abc2`. Confirm the controller's id format in the diff before running the filter.
- Listeners: DevTools `getEventListeners(document)` counts for editor events before/after cycles.
- Pin spacers: `document.querySelectorAll('.pin-spacer').length` matches live pinned sections.
- Memory: heap snapshot after load and after cycles; detached DOM trees referencing removed sections = FAIL.
- Two instances on one page animate independently.

**Loader, lifecycle and responsive procedures (IDs Q1–Q17 are used in templates/qa-report.md)**

How: Playwright against the preview (or the isolated harness pattern in sources-and-maintenance.md §5); slow/fail the runtime with `page.route()` (delay, 404, abort); count requests by URL; read `data-motion`/`data-motion-branch`; count triggers with the prefix filter; count live listeners (DevTools `getEventListeners` or an instrumented build).

| ID | Procedure | Pass criterion |
|---|---|---|
| Q1 First section insertion | Page with no animated section; in the **real Theme Editor** add the section (no reload) | Initialises; no console error; storefront page without the section still shows 0 introduced GSAP requests |
| Q2 Media-query combinations | Every width range of the theme × reduced motion on/off; resize across each boundary both ways; toggle reduced motion live | Each state runs its defined branch; exactly one branch active; trigger/listener counts back to branch values after each change |
| Q3 Merchant disables motion | `enable_motion` off | No GSAP request for this section, content static and complete |
| Q4 Existing compatible runtime | Page where theme/app already loads the pinned version | Reused; no second core request |
| Q5 Existing incompatible runtime | Page with another GSAP version | Implementation does not load a second core, section stays static, conflict reported in the plan/report |
| Q6 Already-loaded compatible plugin | Plugin already present | Reused; no duplicate plugin request |
| Q7 Runtime fails / times out | Route runtime to 404, then to a delay beyond the timeout | `data-motion="failed"`, static content usable, one warning, no retry loop; late arrival does not create duplicate instances |
| Q8 Simultaneous loader requests | Two or more motion sections on one page | One request per runtime/plugin URL |
| Q9 Removed before runtime loads | Delay runtime; remove the section while loading | No init after removal, no errors, no triggers left |
| Q10 Reconnect before old request settles | Delay runtime; remove and re-insert (or editor re-render) | Exactly one initialisation; old rejection does not change the new state |
| Q11 Partial initialisation failure | Force an error in construction (dev-only hook or broken target) | Instance fully reverted, content visible, `data-motion="failed"` |
| Q12 Interaction animations then teardown | Trigger hover/click animations, then remove section mid-animation | No tweens left on removed targets, no errors |
| Q13 Responsive rebuild cleanup | Cross breakpoints 5+ times | Live listeners/observers/triggers equal one branch's count |
| Q14 Late init after scroll-past | Delay runtime; scroll past the section before it loads | Content ends in final, visible state; no backwards jump |
| Q15 Late pinning and layout stability | Delay runtime with the reader below a pinned section | No unplanned scroll jump/CLS (reserved height or non-pinned path per spec) |
| Q16 Morph update keeps root | Trigger the theme's section update that morphs children (e.g. variant/filters) | Controller rebinds; animations target live nodes; no duplicate triggers |
| Q17 User pause persists | Pause, scroll section off- and on-screen, switch tab, resize across a breakpoint | Remains paused until the user resumes |

**Native functionality** (smoke each that exists on the tested template): variant change updates price/media/availability; add to cart; quick add; cart drawer open/close + focus; header menus; search; filtering; slider controls; product media zoom/3D; app blocks render.

**Failure modes**: JS disabled; GSAP request blocked; frames/video 404; slow 3G for media; reduced motion; dependency loaded late (throttle only the runtime); canvas context unavailable; video metadata never loads.

**Performance**: protocol in performance-and-assets.md §7 (tolerances, request classes). Network panel filter `gsap|ScrollTrigger` (plus the actual plugin file names) on pages **without** GSAP-powered motion must show 0 requests **introduced by this implementation**; pre-existing app requests are listed separately from the baseline.

**Code quality**: diff review for global selectors, `gsap.defaults`, `killAll`/`getAll().kill`, `markers: true`, `console.log`, unscoped CSS; theme lint (`shopify theme check` or project equivalent) — no new errors attributable to the change; JSDoc/type checks if the project uses them; only authorized files changed.

## 4. Debugging recipes

| Symptom | Likely cause | Check / fix |
|---|---|---|
| Triggers fire too early/late | Layout changed after creation (images/fonts/apps), creation order | Reserve media space; debounced refresh after fonts/updates; `refreshPriority` |
| Content invisible after editor change | Hidden start state not reverted; init skipped because ready flag survived | Revert on unload; ready flag on the element that gets replaced |
| Double animations after settings change | Two init paths (custom element + section:load) or unguarded classic script | One ownership model; idempotency guard |
| Jump at pin start | Animating pinned element, transformed ancestor, missing `anticipatePin` | Pin wrapper; inspect ancestors |
| Controller re-initialises repeatedly while pinned | The custom element itself is pinned and gets moved into a pin spacer | Pin an internal wrapper |
| Endless refresh / page height oscillates | ResizeObserver watching an element whose size includes pin spacing | Observe elements outside the pin; threshold + refresh guard |
| First section added in editor never animates | Inserted `<script>` not executed; controller never defined | Editor-only bootstrap or pre-loaded controller (shopify-integration.md §6.1) |
| Animation stops after a variant/filter update | Morph kept the root, replaced children | Rebind on the theme's update event |
| Ghost spacing after removing section | Pin spacer left behind | Context/matchMedia revert on unload |
| Jank while scrolling | Layout properties animated, heavy filters, decoding frames on scroll | Transform/opacity; pre-decode; reduce layers |
| Works in preview, fails live | Asset URL hardcoded, Liquid setting blank, app script interference | `asset_url`; defaults; test with apps enabled |
| RTL story starts at wrong end | Sign/scroll mapping assumed LTR | Direction-aware distance and start positions |
| Arabic text broken during reveal | Character split | Line-level reveal |
| LCP regressed | Hero element starts at opacity 0 or waits for JS | Visible initial state; animate secondary elements |

## 5. Report

Fill the QA report template: scope, environment, every checklist row with status + evidence, measurements table vs baseline, NOT_VERIFIED list with how to verify, open risks, files changed, confirmation of no unauthorized changes. Never write "pixel-perfect", "fully tested" or "production-ready" unless the evidence supports exactly that.
