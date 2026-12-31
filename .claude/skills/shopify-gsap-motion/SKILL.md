---
name: shopify-gsap-motion
description: Shopify theme motion engineering — plan, choose technology for, implement, review, debug and QA animations and interactive motion in Shopify Online Store 2.0 themes (Liquid sections, blocks, snippets, theme assets). Use for animated or scroll-driven sections, GSAP or ScrollTrigger in a Shopify theme, hover/reveal/stagger effects, pinned or horizontal storytelling, pseudo-3D product motion (sprite sheets, image sequences, canvas, scroll video, layered parallax, 3D product media), Theme Editor lifecycle of animated sections, RTL motion, reduced motion, and animation performance work. Not for Shopify tasks without a motion component (catalog, admin, checkout, app, SEO or plain layout work), and not for Figma-only design work.
metadata:
  version: "1.0.1"
  updated: "2026-12-30"
  gsap_runtime_verified: "3.15.1 (npm registry, 2026-12-30)"
  companion_skills: "greensock/gsap-skills: gsap-core, gsap-timeline, gsap-scrolltrigger, gsap-plugins, gsap-utils, gsap-performance, gsap-frameworks, gsap-react"
---

# Shopify GSAP Motion Engineering

This skill decides **whether**, **how** and **where** motion is built in a Shopify theme, and how it is proven to work. It does not teach GSAP's API: the official GSAP skills do that (see the routing table). It does not replace the project's own workflow: it runs inside it.

## 0. Precedence (read first)

1. The user's latest explicit instruction.
2. The project's own workflow: its `CLAUDE.md`, project skills (for example a `*-workflow` skill), `AGENTS.md`, `.ai-workflow/` — approvals, branch, deploy, file-location, CSS-scoping, asset and reporting rules there **win over this skill**. Read them before anything else. If this skill and the project workflow genuinely conflict, stop and report the conflict; do not override either.
3. This skill — Shopify-specific motion decisions, architecture, lifecycle, performance, accessibility, QA.
4. Official GSAP skills — GSAP API correctness, only **after** this skill's technology gate has selected GSAP. Their default "recommend GSAP" guidance does not apply to Shopify storefront motion until the gate is passed.
5. General engineering practice.

The theme repository is the source of truth. Never assume Dawn, Horizon, Focal, Kalles or any other theme: inspect.

## 1. Non-negotiable rules

1. Native Shopify/theme functionality first (existing settings, components, animation utilities).
2. CSS first when CSS achieves the result reliably.
3. GSAP only when it brings a documented technical or experience benefit.
4. Progressive enhancement: the server-rendered Liquid/HTML is the complete, usable page.
5. Product info, navigation, variant selection, add to cart and every essential action never depend on animation, JS or a dependency loading.
6. No unnecessary dependencies; no Three.js/WebGL, smooth-scroll library, bundler or framework without a documented need and explicit approval.
7. No unnecessary global JavaScript; load only on pages/sections that use it.
8. Preserve the theme architecture, its loaders, build conventions and native files.
9. Use the theme's real design tokens, breakpoints and conventions — never invented values.
10. Scope motion to its owning section/component (one root element per instance).
11. Avoid edits to native theme files; prefer additive, isolated files.
12. Merchant content stays configurable in Shopify (settings, blocks, dynamic sources) — never hardcoded.
13. Respect `prefers-reduced-motion` and accessibility requirements.
14. Performance is measured against a baseline, never assumed.
15. Never claim success without evidence from tests that actually ran. No publishing, pushing, deploying or committing without explicit authorization.

## 2. Workflow (stages A–G)

Follow the project's planning/approval stages; these stages slot into them, they do not add a competing process.

| Stage | Do | Read |
|---|---|---|
| **A. Discovery & audit** | Inspect theme name/version, layout script loading, existing animation utilities, breakpoints, editor lifecycle pattern, native components the section touches, existing dependencies (is GSAP already present?), design reference, available assets. Record a performance baseline. Decide if motion needs JS at all. | `technology-selection.md`, `shopify-integration.md` |
| **B. Motion spec** | Fill `templates/motion-specification.md`. Never infer complex motion (trigger, timing, easing, scroll distance, pinning) from a static frame — list it as a missing input. Split decisions into *agent may decide* vs *needs approval*. | `technology-selection.md`, `responsive-and-rtl.md`, `accessibility.md` |
| **C. Technical plan** | Fill `templates/implementation-plan.md`: exact files, dependency and loading plan, lifecycle owner, merchant settings, conflicts, budget, tests. Present it and **wait for approval** where the project workflow or this skill requires it. | topic references as needed |
| **D. Implement** | Only the approved scope. Consult the routed official GSAP skill for API details. Follow repository conventions. | `gsap-architecture.md`, `scrolltrigger-patterns.md`, `theme-editor-lifecycle.md`, `performance-and-assets.md`, `advanced-motion-and-3d.md` |
| **E. Functional & visual QA** | Animation, layout, native functionality, responsive, editor lifecycle, RTL, accessibility, failure modes. | `qa-and-debugging.md` |
| **F. Performance QA** | Compare against the baseline under equivalent conditions; fix regressions. | `performance-and-assets.md`, `qa-and-debugging.md` |
| **G. Report** | Fill `templates/qa-report.md`. Report real results, NOT_VERIFIED items and limitations. Then stop. | `qa-and-debugging.md` |

**Always requires explicit approval:** adding GSAP or any plugin to a theme that lacks it; any new dependency; WebGL/Three.js; smooth scrolling or scroll snapping that changes native scroll; pinning that changes page length substantially; edits to native/shared theme files; new global scripts; changes to merchant data; anything the project workflow lists as approval-gated.

**The agent may decide (and must document):** CSS vs WAAPI vs IntersectionObserver for simple effects; easing/duration within an approved spec's tolerance; cleanup and lifecycle details; scoping selectors; reduced-motion fallback form when the spec allows it.

## 3. Technology gate (summary)

Pick the simplest option that meets the approved spec, as two separate decisions: **A. rendering technique** (HTML/CSS, SVG, layered images, sprite, image sequence, canvas, video, real-time 3D) and **B. motion controller** (native theme, CSS, CSS scroll-driven, IntersectionObserver, WAAPI, GSAP Core/Timeline, ScrollTrigger). A frame-based requirement from A is never bypassed by a scroll decision in B. Full process and matrix: [references/technology-selection.md](references/technology-selection.md).

- State change on hover/focus/open, simple entrance → **CSS transitions/keyframes**.
- Reveal when in view, one-shot → **IntersectionObserver + CSS class** (or the theme's existing reveal utility).
- Progress tied to scroll, simple, with acceptable support/fallback → **CSS scroll-driven animations** behind `@supports`.
- Section held on screen while content changes → evaluate **CSS `position: sticky`** + IntersectionObserver before ScrollTrigger pinning.
- Coordinated multi-step sequences, interruptible/reversible interaction timelines, scrubbed or pinned scroll stories, layout transitions (Flip), path motion, line/word text reveals → **GSAP** (+ only the needed plugins).
- Frame-accurate product rotation/scroll stories → **sprite sheet / image sequence / canvas / scrubbed video**, chosen by measured memory and transfer cost.
- Real, user-controlled 3D → **Shopify product 3D media (`model_viewer_tag`)** first; WebGL/Three.js only with written justification + approval.

## 4. Reference routing — read before acting

| When the task involves… | Read |
|---|---|
| Choosing CSS vs WAAPI vs GSAP vs frames vs 3D | [references/technology-selection.md](references/technology-selection.md) |
| Loading GSAP/plugins in a theme, file layout, loader (version policy, timeouts, existing copies), failure handling, first section added in the Theme Editor, storefront updates | [references/shopify-integration.md](references/shopify-integration.md) |
| Writing the controller: race-safe init/teardown, matchMedia covering every state, context ownership of later animations, instances, initial states, cleanup | [references/gsap-architecture.md](references/gsap-architecture.md) |
| Any ScrollTrigger, pinning, scrub, horizontal, refresh | [references/scrolltrigger-patterns.md](references/scrolltrigger-patterns.md) |
| **Every** animated section (mandatory) | [references/theme-editor-lifecycle.md](references/theme-editor-lifecycle.md) |
| Breakpoints, touch, orientation, low-end devices, Arabic/RTL | [references/responsive-and-rtl.md](references/responsive-and-rtl.md) |
| Bundle/media weight, LCP/INP/CLS, memory, continuous loops, budgets | [references/performance-and-assets.md](references/performance-and-assets.md) |
| **Every** animated section (mandatory) | [references/accessibility.md](references/accessibility.md) |
| Floating/rotating products, sprites, sequences, canvas, scroll video, 3D | [references/advanced-motion-and-3d.md](references/advanced-motion-and-3d.md) |
| Testing, debugging, reporting statuses | [references/qa-and-debugging.md](references/qa-and-debugging.md) |
| A concrete scenario (hero, cards, hotspots, variant media…) | [examples/production-patterns.md](examples/production-patterns.md) |
| Native product/cart/search/slider interplay, checkout boundary | [references/shopify-integration.md](references/shopify-integration.md) §8 |
| Sources, verification status, updating this skill | [references/sources-and-maintenance.md](references/sources-and-maintenance.md) |

Templates: [templates/motion-specification.md](templates/motion-specification.md), [templates/implementation-plan.md](templates/implementation-plan.md), [templates/qa-report.md](templates/qa-report.md).

## 5. Official GSAP skills routing

Consult these for API detail; do not copy their content into theme code reviews or into this skill.

| Need | Official skill |
|---|---|
| `to/from/fromTo/set`, easing, stagger, defaults, `gsap.matchMedia()` API, function-based values | `gsap-core` |
| Timelines, position parameter, labels, nesting, playback control | `gsap-timeline` |
| ScrollTrigger config, scrub, pin, batch, containerAnimation, refresh/cleanup API | `gsap-scrolltrigger` |
| Plugin registration and API: Flip, SplitText, MotionPath, Observer, Draggable, ScrollTo, DrawSVG, MorphSVG, CustomEase, ScrollSmoother | `gsap-plugins` |
| `gsap.utils` (toArray, selector, mapRange, clamp, snap, wrap…) | `gsap-utils` |
| Transform/opacity, will-change, batching, jank | `gsap-performance` |
| Vue/Svelte/Nuxt (headless storefronts only) | `gsap-frameworks` |
| React/Hydrogen (headless storefronts only) | `gsap-react` |

Check availability with the skill list. If they are missing, say so and give install options without installing (see `references/sources-and-maintenance.md`). **Installing the Agent Skills ≠ installing the GSAP runtime**: the skills are markdown guidance for the agent; the runtime is JavaScript shipped in the theme and needs its own approval.

## 6. Minimum deliverables per animated section

- Motion spec (template) with missing inputs listed, approved before build.
- Implementation plan (template) with approval recorded per the project workflow.
- Static, accessible, complete Liquid output that works with JS disabled and with the dependency failing.
- Reduced-motion behavior that is defined, not just "disabled".
- Idempotent, instance-scoped init + full teardown, verified through Theme Editor load/unload cycles.
- QA report (template) with evidence per item and an explicit NOT_VERIFIED list.

## 7. Hard stops

Stop and report instead of proceeding when: the project workflow conflicts with this skill; a GSAP copy already on the page has a different version or cannot be inspected (never load a second core); required motion details or assets are missing for a complex effect; the change needs files outside the authorized boundary; a dependency or deployment step lacks approval; a test that gates success cannot be run (report NOT_VERIFIED — do not substitute reasoning for evidence).
