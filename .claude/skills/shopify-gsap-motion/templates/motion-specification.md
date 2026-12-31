# Motion Specification — <Section name>

> Fill before implementation (Stage B). Mark each unknown as **MISSING** and list it under "Missing inputs". Do not infer complex motion (trigger, timing, easing, scroll distance, pinning, reverse) from a static frame.
> Decision owner column: **A** = agent may decide (document it), **U** = needs user approval.

## 1. Context
| Field | Value | Owner |
|---|---|---|
| Section name / file | | |
| Theme + version | | |
| Page / template | | |
| Figma node(s) desktop / mobile / motion reference / video | | |
| Purpose of the motion (what it explains or guides) | | U |
| Static design (final state) reference | | |

## 2. Inputs
| Field | Value |
|---|---|
| Available assets (with sizes/format) | |
| Missing inputs (assets, timings, behaviors, copy, Arabic references) | |
| Merchant-editable content and settings required | |

## 3. Motion definition
| Field | Value | Owner |
|---|---|---|
| Animation targets (elements) | | |
| Initial visual state | | |
| Intermediate states / keyframes (labels) | | |
| Final visual state (= static/fallback state?) | | |
| Trigger (load / in view / scroll-linked / hover / tap / focus / event) | | U |
| Start and end conditions (positions incl. header offset) | | |
| Timeline sequence (steps, overlaps) | | |
| Duration(s) | | |
| Easing(s) | | |
| Delay / stagger | | |
| Scroll distance and behavior | | U |
| Scrub (none / true / smoothing s) | | |
| Pinning (none / element / distance) | | U |
| Snap | | U |
| Reverse behavior (scroll up, mouse out) | | |
| Re-entry behavior (replay? once?) | | |
| Interaction with native components (gallery, variant, sticky header, drawer, slider, apps) | | |

## 4. Per-context behavior
| Context | Behavior | Owner |
|---|---|---|
| Desktop (theme breakpoint: …) | | |
| Tablet / intermediate (only if theme defines it: …) | | |
| Mobile (theme breakpoint: …) | | |
| Touch alternative for hover/drag | | |
| RTL (each movement: logical or physical?) | | U |
| Media-query matrix: every width range × reduced motion on/off — the branch each combination runs | | |
| Reduced motion | | U |
| Theme Editor (select section/block, designMode behavior, first insertion on a page without motion) | | |
| Merchant motion off (setting) | | |
| Late initialisation (runtime arrives after the user scrolled past; pinned-section layout) | | |
| User pause and auto-resume precedence (continuous motion) | | |
| Loading state | | |
| Failure fallback (JS off, dependency failed, asset missing) | | |

## 5. Technology
| Field | Value |
|---|---|
| A. Visual rendering technique (HTML/CSS, SVG, layered images, sprite, image sequence, canvas, video, real-time 3D) | |
| B. Motion controller (CSS, CSS scroll-driven, IntersectionObserver, WAAPI, GSAP Core/Timeline, ScrollTrigger, native theme) | |
| Pinning: why CSS `position: sticky` is insufficient (if pinning) | |
| Frame/media budget: frame size × count, decoded memory, cache window (if frame-based) | |
| Why simpler options are insufficient | |
| Alternatives considered | |
| New dependency? (needs approval) | |

## 6. Risks
| Risk | Impact | Mitigation |
|---|---|---|
| Performance (LCP/CLS/INP, memory) | | |
| Accessibility | | |
| Native functionality conflicts | | |
| Editor lifecycle | | |

## 7. Measurable acceptance criteria
- [ ] Visual states match references at: …
- [ ] Timing/easing within: …
- [ ] Performance budget: … (from implementation plan)
- [ ] Reduced motion behaves as defined
- [ ] Works with JS disabled / dependency failure / timeout / incompatible existing GSAP
- [ ] Theme Editor: first insertion, add/remove/duplicate/reorder/settings/select stable
- [ ] RTL and LTR verified
- [ ] Native functionality unaffected: …

## 8. Questions for the user (U items still open)
1.
