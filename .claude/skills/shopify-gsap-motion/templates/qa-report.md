# Motion QA Report — <Section name>

> Statuses: PASS · FAIL · NOT_VERIFIED · NOT_APPLICABLE (map to the project's vocabulary if it defines one — see references/qa-and-debugging.md §1). Every PASS/FAIL needs evidence. Never PASS without it.

## Scope and environment
- Theme / preview URL or command:
- Commit/diff reference:
- Browsers + versions: · Devices (real/emulated): · Viewports: · Throttling:
- Theme Editor access: yes/no · Field data available: yes/no

## Visual and functional
| Check | Status | Evidence |
|---|---|---|
| Design fidelity vs references (states listed in spec) | | |
| Correct initial and final states | | |
| Timing and easing as specified | | |
| Scroll progress mapping correct | | |
| Reverse behavior | | |
| Repeated / rapid interactions | | |
| Fast scrolling both directions | | |
| No unwanted flicker | | |
| No unintended layout shift | | |
| No horizontal overflow | | |
| No conflict with theme components (header, drawers, sliders, apps) | | |

## Responsive
| Check | Status | Evidence |
|---|---|---|
| Theme breakpoints (list) | | |
| Small mobile (≈320–375px) | | |
| Representative tablet and desktop widths | | |
| All media-query combinations: each width range × reduced motion on/off, boundary crossings, live preference change (Q2) | | |
| Resize and orientation change | | |
| Touch behavior | | |
| Desktop browsers (Chrome/Safari/Firefox/Edge as available) | | |
| Mobile Safari (real device) | | |
| Mobile Chrome (real device) | | |
| LTR | | |
| RTL | | |

## Shopify Theme Editor
| Check | Status | Evidence |
|---|---|---|
| First animated section added to a page that had none, without reload (Q1) | | |
| Add section | | |
| Remove section | | |
| Duplicate section | | |
| Reorder section | | |
| Change settings | | |
| Merchant disables motion (Q3) | | |
| Select section | | |
| Select / deselect block | | |
| 10+ load/unload cycles | | |
| Cleanup complete (triggers, pin spacers, observers) | | |
| No duplicated event listeners | | |

## Loader, lifecycle and race conditions (procedures: references/qa-and-debugging.md)
| Check | Status | Evidence |
|---|---|---|
| Existing compatible GSAP runtime reused (Q4) | | |
| Existing incompatible GSAP runtime → no second core, conflict reported (Q5) | | |
| Already-loaded compatible plugin reused (Q6) | | |
| Runtime script fails or times out (Q7) | | |
| Multiple simultaneous loader requests → one request per URL (Q8) | | |
| Controller removed before runtime finishes loading (Q9) | | |
| Reconnect before old request resolves/rejects (Q10) | | |
| Partial initialisation failure → full revert, content visible (Q11) | | |
| Interaction-created animations followed by teardown (Q12) | | |
| Responsive rebuild cleanup (Q13) | | |
| Late initialisation after the user scrolled past (Q14) | | |
| Late pinning and layout stability (Q15) | | |
| Morph-based update with retained controller root (Q16) | | |
| Trigger id prefix used in QA filter matches the implementation (`<prefix>`) | | |

## Native functionality
| Check | Status | Evidence |
|---|---|---|
| Variant selection (price, availability, media) | | |
| Product form | | |
| Add to cart / quick add | | |
| Cart drawer | | |
| Navigation / menus | | |
| Filtering and search (where relevant) | | |
| Slider controls | | |
| Product media (zoom, video, 3D) | | |
| App blocks within tested scope | | |

## Performance (baseline vs animated, same conditions, median and range of N ≥ 5 runs)
| Metric | Baseline | Animated | Budget / tolerance | Status |
|---|---|---|---|---|
| JS transfer (compressed) | | | | |
| Media transfer | | | | |
| Requests: introduced GSAP runtime/plugins | | | | |
| Requests: controller/bootstrap modules | | | | |
| Requests: Theme-Editor-only | | | n/a on storefront | |
| Requests: pre-existing theme/app (reference only) | | | unchanged | |
| GSAP/plugin duplicate loads | | | 0 | |
| Unneeded plugins loaded | | | 0 | |
| GSAP requests introduced on pages without GSAP-powered motion | | | 0 | |
| LCP (lab) | | | baseline + tolerance | |
| CLS (lab) | | | ≤ 0.1 and baseline + tolerance | |
| TBT (lab — not INP) | | | baseline + tolerance | |
| Long tasks (load / scroll story) | | | | |
| Memory after cycles | | | stable | |
| Throttled CPU + network run | | | | |
| Field CWV (p75) | | | LCP ≤2.5s · INP ≤200ms · CLS ≤0.1 | |

Differences within the approved tolerance are reported as "within tolerance" (references/performance-and-assets.md §7).

## Accessibility and failure scenarios
| Check | Status | Evidence |
|---|---|---|
| Reduced motion (and live preference change) | | |
| Keyboard navigation through and out | | |
| Visible focus; focus never on hidden element | | |
| Screen reader reads content once, in order | | |
| JavaScript disabled | | |
| GSAP failed to load | | |
| Missing media | | |
| Slow asset loading | | |
| Content available without animation | | |
| No new JS dependency for essential actions; native behavior unchanged from baseline | | |
| Pause control for ongoing motion (if applicable) | | |
| User-paused animation stays paused after viewport/visibility changes and rebuilds (Q17) | | |
| Focused elements not hidden by sticky/pinned layers | | |

## Code quality
| Check | Status | Evidence |
|---|---|---|
| No unintended global changes (`gsap.defaults`, global kills, global CSS) | | |
| Section scoping | | |
| Idempotent initialisation | | |
| Complete teardown | | |
| No debugging markers / GSDevTools / console logs | | |
| No new console errors | | |
| No new theme-check errors attributable to the change | | |
| Only authorized files changed | | |

## NOT_VERIFIED items and how to verify
1.

## Open risks / limitations

## Files changed
