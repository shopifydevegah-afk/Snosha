# Sources, Verification Status and Maintenance

## 1. Version

- Skill: **shopify-gsap-motion 1.0.1** (2026-12-30; 1.0.0 released the same day). Version is kept in `SKILL.md` frontmatter `metadata.version` (Claude Code has no dedicated version field; `metadata` is a free-form map it does not act on).
- GSAP runtime verified current at creation: **3.15.1** (npm registry `gsap@latest`, license field "Standard 'no charge' license: https://gsap.com/standard-license"). The `dist/*.min.js` files carry an `@license` header referencing that URL.

## 2. Sources and how they were verified at creation

| Topic | Source | Verification |
|---|---|---|
| Skill format, frontmatter, 500-line guidance, project skill location, `/name` invocation | https://code.claude.com/docs/en/skills | Fetched directly |
| GSAP Agent Skills names/scope | https://github.com/greensock/gsap-skills | Repository cloned and read (8 skills; plugin.json v1.0.0) |
| GSAP version, file list, sizes, license header, UMD globals | npm `gsap@3.15.1` package | Tarball inspected |
| Theme editor events, `designMode`, `inspectMode`, `visualPreviewMode`, `shopify_attributes` | shopify.dev "Integrate sections and blocks with the theme editor", Liquid `block` object | Via Shopify's official docs search tool (returns shopify.dev page content) |
| Performance: LCP lazy-load, LCP behind animations, defer, transform/opacity, Theme Check asset size & RemoteAsset, INP thresholds, 75th percentile, Lighthouse ≥ 60 Theme Store | shopify.dev performance best-practice pages | Via Shopify docs search |
| Accessibility | shopify.dev theme accessibility best practices | Via Shopify docs search |
| 3D media (`model_viewer_tag`, Shopify-XR) | shopify.dev product media pages, Liquid `model` object/filter | Via Shopify docs search |
| Checkout boundary | shopify.dev checkout technologies | Via Shopify docs search |
| CWV thresholds LCP 2.5 s/4 s, INP 200/500 ms, CLS 0.1/0.25 | Google `web-vitals` 6.2.3 package README constants | npm registry + https://web.dev/articles/vitals |
| Theme conventions examples (Horizon 4.5.0, Focal) | Real theme repositories inspected | Read directly |

Verified directly after network access was granted (2026-12-30):
- https://gsap.com/standard-license — Permitted/Prohibited Uses, notice-retention restriction, effective 2025-04-30, modified 2025-05-30.
- gsap.com docs: `gsap.matchMedia()` (conditions object, scope as 3rd argument or constructor argument, auto-revert), `gsap.context()` (collects animations/ScrollTriggers; `revert()`; cleanup function), ScrollTrigger (don't animate the pinned element; `pinnedContainer`), `ScrollTrigger.config()` (`ignoreMobileResize` behaviour, since 3.10.0), Installation page (npm `gsap`, all plugins listed).
- jsDelivr serves `gsap@3.15.1/dist/gsap.min.js` with the license header.
- https://web.dev/articles/vitals — LCP within 2.5 s; 75th percentile of page loads, segmented across mobile and desktop.

Verified for 1.0.1 (2026-12-30):
- gsap.com ScrollTrigger docs: "nested pinning is not supported"; `pinnedContainer` is only for non-pinning ScrollTriggers whose trigger/endTrigger is inside a pinned element ("very rarely needed"); `pinSpacing` defaults to `false` when the parent is `display: flex`, padding may not push siblings in flex/`position: absolute` parents, `pinSpacing: "margin"`; `pinReparent` reparents to `<body>`, is expensive and breaks nesting-dependent CSS.
- gsap.com `ScrollTrigger.batch()` page: creates "a coordinated group of ScrollTriggers (one for each target element) that batch their callbacks".
- gsap.com `gsap.matchMedia()`: handler runs when ANY condition matches and reverts/re-runs when any condition toggles; it does not run when none match.
- gsap.com `gsap.context()` "Adding to a Context": animations created later by event handlers must be added via `context.add()` (named methods supported); `.add()` functions can return cleanup.
- shopify.dev "Integrate sections and blocks with the theme editor" (fetched directly): associated JavaScript that runs on page load won't run again; `shopify:section:load` → re-execute what the section needs.
- `.version` property present in the 3.15.1 dist files of gsap, ScrollTrigger, Flip, SplitText, MotionPathPlugin, Observer (npm tarball).
- WCAG numbers, levels and wording (1.3.2, 1.4.13, 2.1.1, 2.1.2, 2.2.2, 2.3.1, 2.3.3, 2.4.3, 2.4.7, 2.4.11, 2.5.7, 2.5.8): W3C's official WCAG source repository `github.com/w3c/wcag` (commit d319a6c, 2026-12-20), numbering computed from `guidelines/index.html`. www.w3.org was blocked by the authoring environment's network policy, so the published pages were not read directly.
- Behavior of the illustrative code: isolated browser tests (§5).

Still not independently verified:
- WCAG text was read from the W3C source repository rather than the published w3.org pages (normally identical; re-check on w3.org when reachable).
- Browser canvas size/memory limits and GPU texture limits vary by device and version — no numbers are asserted beyond "device-dependent"; measure on target devices.
- The editor bootstrap and morph findings were reproduced with **simulated** editor events and a simulated morph in a plain page, not in the real Theme Editor or a real Horizon storefront.
- Defaults not stated on the pages read (e.g. the default value of `ignoreMobileResize`) — the skill avoids asserting them.
- Browser support for CSS scroll-driven animations and GPU texture limits — check MDN/caniuse at implementation time.

## 3. Official GSAP skills — install options (do not install without approval)

They are markdown-only guidance, MIT-licensed, and separate from the GSAP runtime.
- Claude Code plugin marketplace: `/plugin marketplace add greensock/gsap-skills`, then install the `gsap-skills` plugin.
- skills CLI: `npx skills add https://github.com/greensock/gsap-skills`.
- Manual: copy the repository's `skills/` folders into `.claude/skills/` (project) or `~/.claude/skills/` (personal).
- Cloud sessions and claude.ai don't read `~/.claude/skills` on a local machine: for those, commit to the repo's `.claude/skills/` or upload via claude.ai skills settings.

Installing these skills does **not** add GSAP to any theme; the runtime is a separate, approval-gated dependency.

## 4. Maintenance

Review this skill when: a new GSAP major/minor version ships; the official gsap-skills change names or scope; Shopify changes theme editor events, Theme Check rules, or performance guidance; Core Web Vitals thresholds change; a project reveals a recurring failure.

Rules:
- Keep `SKILL.md` under 500 lines; put detail in references.
- Don't copy GSAP API documentation here — link the official skill instead.
- Don't add project-specific values (store names, Figma ids, breakpoints, file names) — those belong in the project's own workflow skill.
- Every factual change records its source and date in §2; bump `metadata.version` (patch: wording/fixes; minor: new guidance/scenarios; major: changed rules or workflow).
- Re-run the self-validation checks (links resolve, frontmatter parses, scenarios covered) after edits.

## 5. Isolated tests of the illustrative code (1.0.1)

Not shipped with the skill (no executable files in the package). Environment: Node + Playwright with headless Chromium, the official `gsap@3.15.1` npm dist files, a fake origin served through `page.route()`; no theme, store, CDN or network access involved. The controller, loader and bootstrap code in `gsap-architecture.md` §3 and `shopify-integration.md` §4.4/§6.1 is byte-identical to the tested files.

| ID | Test | Result |
|---|---|---|
| B0 | 1.0.0 conditions `{desktop, reduce}` at 375 px, no reduced motion | Handler ran 0 times (defect reproduced) |
| L1 | 3 simultaneous `loadMotion` calls | 1 core + 1 plugin request, plugin registered |
| L2 | Missing plugin URL | `MISSING_URL`, 0 requests |
| L3 | Failing core URL, 3 calls | `LOAD_FAILED`, `LOAD_FAILED`, `ATTEMPTS_EXHAUSTED`; 2 requests |
| L4 | Core delayed 1200 ms, timeout 300 ms | `TIMEOUT`, `TIMEOUT`, then late load reused; 1 request |
| L5 | Compatible core already loaded | Reused, no new request |
| L6 | Core 3.12.5 already present | `VERSION_CONFLICT`, no core request, existing global untouched |
| L7 | Compatible ScrollTrigger already loaded | Reused |
| L8 | Script defines no global | `GLOBAL_MISSING` |
| L9 | Foreign GSAP script still loading | `FOREIGN_RUNTIME_UNSETTLED`, no competing request |
| L10 | ScrollTrigger 3.11.0 already present | `VERSION_CONFLICT` |
| C1 | 375 → 800 → 1280 px → reduce → reduce+375 → no-preference | mobile/0 · tablet/0 · desktop/1 · reduced/0 · reduced/0 · mobile/0 (branch/triggers) |
| C2 | 5 responsive rebuilds | 3 live item listeners (one branch) |
| C3 | Removed while core loads (800 ms) | No state, 0 triggers |
| C4 | Remove + reinsert while loading | `ready`, exactly 1 trigger |
| C5 | Old load fails after reinsert with motion disabled | State stays `disabled` |
| C6 | Error during timeline construction | `failed`, all items opacity 1 and visible, 0 triggers |
| C7 | 10 connect/disconnect cycles (double remove) | 1 trigger, 3 + 1 listeners while connected; 0/0 after removal; no page errors |
| C8 | Hover tween via `context.add()`, then teardown | 2 tweens → 0 |
| C9 | User pause, offscreen/onscreen, tablet rebuild | Remains paused |
| C10 | Merchant motion disabled | `disabled`, 0 GSAP requests |
| C11 | Late init after scrolling past | Items opacity 1 |
| E1 | First section inserted into a page without motion | GSAP requests 0 before; inserted `<script>` did not define the element; `ready` after simulated `shopify:section:load` via the editor bootstrap |
| E2 | Page without motion sections or bootstrap | 0 GSAP/controller requests |
| E3 | Morph-style child replacement with root retained | No lifecycle callback; timeline targets detached → rebind needed |
| P1 | Late pin created at scrollY 1500 | Page height 3448 → 4248 px, scrollY unchanged; context revert removed the spacer and restored height and parent |
| P2 | `ScrollTrigger.batch()` on 12 items | 12 ScrollTriggers |
| P3 | Pinning a custom element directly | 11 connect/disconnect callbacks during creation and refresh |

Result: 25/25 harness tests passed, plus P1–P3 measurements. What these tests do **not** cover: the real Theme Editor, a real Shopify theme or storefront, WebKit/iOS Safari, Firefox, real devices, performance, and the media/canvas/video guidance (reviewed statically).

## 6. Changelog

- 1.0.1 (2026-12-30): technical review corrections.
  - matchMedia example covers mobile/tablet/desktop × reduced motion (the 1.0.0 example never ran on mobile without reduced motion).
  - Race-safe controller: generation guard, stale success/failure handlers, disconnect during loading, reconnect, construction errors, branch-scoped cleanup, user pause state.
  - Loader with exact version policy, shared in-flight requests, global verification, missing URL, timeout with late completion, bounded retry, existing-copy reuse/conflict, foreign script detection.
  - First animated section added in the Theme Editor: inserted scripts don't run; editor-only discovery bootstrap; separation of registration, bootstrap, core, plugins and storefront updates.
  - ScrollTrigger: nested pinning not supported, correct `pinnedContainer` and `batch()` explanations, pinSpacing in flex and other layouts, late pin layout shifts, ResizeObserver refresh loops, pin an internal wrapper rather than the custom element, safe refresh timing, CSS sticky first.
  - Context ownership of later-created animations (`context.add()`).
  - Two-axis technology decision (rendering technique × motion controller).
  - Media: three memory pools, bounded fetch concurrency and decode cache, canvas limits and release, teardown of async decoding, video metadata/seek handling, never a blank frame; removed fixed frame-count thresholds.
  - Performance: request classes, zero *introduced* GSAP requests on non-motion pages, tolerances; pause-reason precedence.
  - Accessibility: WCAG verified against W3C's source; progressive-enhancement scope versus pre-existing native JS; 2.4.11, 2.5.7, 2.5.8 added.
  - QA: procedures Q1–Q17 and matching report rows; trigger-id prefix aligned with the controller.
- 1.0.0 (2026-12-30): initial release.
