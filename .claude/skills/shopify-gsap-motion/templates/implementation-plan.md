# Implementation Plan — <Section name>

> Stage C. Present this concisely and wait for approval where the project workflow or the skill requires it. Implement only the approved scope.

## 1. Summary
- Goal (one sentence):
- Approved motion spec: <link/path, date>
- Rendering technique (axis A): <HTML/CSS / SVG / layered images / sprite / sequence / canvas / video / 3D media> — justification:
- Motion controller (axis B): <native / CSS / CSS scroll-driven / IO / WAAPI / GSAP core / timeline / ScrollTrigger (+ plugins)> — justification:

## 2. Audit findings
| Item | Finding (file/line) |
|---|---|
| Theme + version | |
| Script loading model (import map / classic defer / bundler) | |
| Component/lifecycle model | |
| Existing motion utilities reused | |
| Breakpoints used (source) and the matchMedia condition set covering every width range × reduced motion | |
| Existing GSAP/animation libs on page (theme/apps), with versions — compatible / conflict (stop and report) | |
| How section scripts run after Theme Editor insertion (bootstrap needed?) | |
| Storefront update mechanism (replace vs morph) and its event | |
| Native components touched | |
| Theme events to listen to | |
| CSS location/scoping rule | |
| Authorized file boundary / branch rule | |

## 3. Files
| File | New/Edit | Purpose | Native file? (justify) |
|---|---|---|---|
| | | | |

## 4. Dependencies and loading
| Item | Value |
|---|---|
| GSAP version + files (core, plugins) | |
| Source (npm dist / official CDN build) and license header kept | |
| Where loaded / conditions (pages, sections, on approach) | |
| Loader / dedupe strategy (shared requests, version check, timeout value, max attempts) | |
| Editor-only bootstrap (yes/no, why) | |
| Failure behavior | |
| **Approval needed?** | yes/no — what exactly |

## 5. Lifecycle ownership
- Model: custom element / event registry (one only)
- Init: … · Teardown: … · Editor select/block behavior: … · First insertion in editor: … · Storefront AJAX/morph updates: … · Refresh triggers: …
- Trigger id prefix (used by QA filters): `<sectionId>-…`
- Later-created animations owned via: `context.add()` / prebuilt timelines
- Late initialisation policy (user already past the section; pinned layout reservation):

## 6. Merchant settings
| Setting id | Type | Default | Effect when blank/off |
|---|---|---|---|

## 7. Conflicts and risks
- Sticky header / sticky ATC / drawers:
- Sliders / galleries / apps:
- Transform ownership:
- RTL:

## 8. Performance budget (from baseline)
| Item | Baseline | Budget | How measured |
|---|---|---|---|
| JS added (compressed) | | | |
| GSAP requests introduced on pages without GSAP motion | | 0 | |
| Media added | | | |
| LCP lab median (run-to-run range) | | tolerance: | |
| CLS lab | | | |
| TBT | | | |
| Peak decoded memory of effect (calc) | | | |

## 9. Test plan
List the QA report rows that apply, the environments available (browsers, devices, editor access) and which items are expected to remain NOT_VERIFIED and why.

## 10. Approval
- [ ] Approved by user on <date> (scope: …)
- Out of scope / deferred:
