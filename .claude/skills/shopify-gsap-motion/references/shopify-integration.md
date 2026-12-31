# Shopify Runtime Integration and Architecture

Read in Stage A (audit) and Stage C (plan). File names below are **illustrative**: use the theme's real naming, folders and loading conventions.

## 1. Audit checklist (record answers in the plan)

- Theme name/version: `config/settings_schema.json` → `theme_info`.
- How JS is loaded: `layout/theme.liquid`, script snippets (e.g. Horizon `snippets/scripts.liquid` import map of `@theme/*` modules; Focal `vendor.js` + `theme.js` + `custom.js` with `defer`). Native ES modules? Bundled output in `assets/` from a source folder (look for `package.json`, `src/`, `vite/webpack/rollup` configs, `.shopifyignore`)?
- Component model: custom elements (`customElements.define`), a base class (Horizon `Component` in `assets/component.js`), or event-based section scripts.
- Existing motion: reveal utilities, view transitions, marquee/slideshow code, `prefers-reduced-motion` handling, existing GSAP (`grep -ri gsap`), apps injecting animation libraries (check rendered page, not only theme files).
- Breakpoints: where they are defined (e.g. Horizon `mediaQueryLarge = matchMedia('(min-width: 750px)')` in `assets/utilities.js`; Focal `window.themeVariables.breakpoints.*`).
- Sticky header / sticky ATC / drawers / scroll lock utilities and how they expose height or state (CSS custom properties, events).
- Event bus: theme events for variant change, cart update, etc. (e.g. Horizon `ThemeEvents` in `assets/events.js`). Use these; never invent generic Shopify events.
- Dynamic updates: Section Rendering API usage and DOM patching (e.g. Horizon `section-renderer.js` + `morph.js`).
- CSS architecture: where custom CSS must live (project rule may mandate one file and a parent class), design tokens file.
- Project boundaries: authorized files, branch, deploy and approval rules.

## 2. Responsibilities

| Layer | Owns | Must not |
|---|---|---|
| **Shared GSAP runtime** (theme asset, pinned version) | The library code, license header | Be loaded on pages without motion; be loaded twice |
| **Plugin assets** (same version as core) | Individual plugins actually used | Be loaded "just in case" |
| **Motion loader** (one small shared utility) | Loading runtime + requested plugins once, returning a promise; registering plugins once; failure signal | Contain section logic; change `gsap.defaults()` globally without an approved policy |
| **Editor discovery bootstrap** (optional, editor-only) | Registering controllers of sections inserted by the Theme Editor (§6.1) | Load GSAP; render on the storefront; initialise instances itself |
| **Section controller** (custom element or section script) | Finding its root, reading settings, building animations inside a scoped context, cleanup | Query outside its root; touch other sections' animations; kill global ScrollTriggers |
| **Section styles** | Static design, initial/visible states, reduced-motion CSS, `js`-gated hidden states | Hide content without a JS-ready gate |
| **Liquid markup** | Complete content, semantics, `{{ block.shopify_attributes }}`, data attributes carrying settings | Render content only via JS |
| **Merchant settings** | Enable/disable motion, intensity presets, content, media pickers | Expose raw easing strings or ms values unless the merchant needs them |
| **Lifecycle** | Init on connect/load, teardown on disconnect/unload, refresh after layout changes | Use competing init mechanisms for one section |

## 3. Runtime source and versioning

- Source the runtime from the official `gsap` npm package (`dist/*.min.js`) or the official CDN build of the **same pinned version** (e.g. `https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js` — verified to serve the 3.15.1 build with its license header; use it only to obtain the file, then serve it as a theme asset). Verified current version at skill creation: **3.15.1** (npm registry, 2026-12-30). Re-verify at implementation time; record the version in the plan.
- Keep the license header comment at the top of every file (`@license … Subject to the terms at https://gsap.com/standard-license`). Do not strip it in minification.
- License (GSAP Standard License, Webflow; effective 2025-04-30, last modified 2025-05-30, read 2026-12-30): Permitted Uses cover use of GSAP on any website or web application, including commercial projects, at no charge, with all plugins (SplitText, MorphSVG, …) included. Prohibited: using GSAP in tools that let users build visual animations without code in a way that competes with Webflow's visual animation builder; reverse engineering for competitive products; **removing or altering proprietary notices**. A storefront theme is a Permitted Use; a merchant-facing visual animation *builder* (e.g. an app or theme feature that lets merchants compose arbitrary animations visually) needs a license check with the user. Webflow may revise the license — re-read it when upgrading GSAP.
- Prefer theme assets served by Shopify's CDN via `asset_url` over third-party CDNs: Shopify's Theme Check `RemoteAsset` warns about external domains and recommends self-hosting with `asset_url`. Adding files to `assets/` still needs approval when it is a new dependency.
- Core and every plugin must be the **same version**. Upgrading means replacing all files together and re-running QA.
- Name files so the version is discoverable (e.g. keep the header, optionally a `gsap-3.15.1` note in the loader) — follow the project naming rules.

## 4. Loading patterns

Choose based on the audit. Never introduce a bundler into a plain Liquid theme without approval.

### 4.1 Theme with an existing build system
Install through the project's package manager **only with approval**, import `gsap` and plugins in the section entry the build already produces, let the bundler dedupe. Confirm the build output is code-split so pages without motion do not download GSAP.

### 4.2 Native ES-module theme (import map, no bundler — e.g. Horizon)
- Add a small loader module (e.g. `assets/motion-runtime.js`) and, if other modules import it as `@theme/motion-runtime`, register it in the import map per the theme's rule. Module scripts with the same URL evaluate once per page, which makes the loader naturally singleton.
- The loader injects the UMD `dist` files as classic scripts in order (core → plugins) and resolves with `window.gsap`. This is the default because the npm ESM build is a graph of relative imports that does not map cleanly onto Shopify's flat, versioned asset URLs — an ESM approach must be verified in the target theme before being proposed.
- Section scripts load with `<script type="module" src="{{ 'section-x.js' | asset_url }}">` from the section that needs them.

### 4.3 Classic script theme (e.g. Focal: deferred `vendor.js`/`theme.js`)
- A section renders `<script src="{{ 'section-x.js' | asset_url }}" defer></script>`. **Classic scripts with the same `src` execute every time they appear in parsed HTML** (e.g. two instances of the section) — but not when inserted later via HTML insertion (§6.1). Guard every shared file: `if (window.ThemeMotion) return;` style singletons.
- Liquid variables do not reliably dedupe across separately rendered sections; dedupe in JS.

### 4.4 Loader contract (illustrative; executed by the skill's isolated tests L1–L10)

Version policy: **exact pinned version** for core and every plugin (GSAP ships core and plugins with one version number; each exposes `.version`, verified in the 3.15.1 dist files). A copy with any other version is a conflict, not something to reuse "if it works".

```js
// motion-runtime.js — ILLUSTRATIVE shared GSAP loader (native ES module).
// Adapt names, typing (JSDoc) and URL source to the theme. One copy per page:
// module scripts with the same URL evaluate once, so this state is page-wide.

const EXPECTED_VERSION = '3.15.1'; // the pinned, approved version (core and every plugin)
const DEFAULT_TIMEOUT_MS = 10000;
const MAX_ATTEMPTS = 2;            // per URL per page view; no automatic retry loops

export class MotionLoadError extends Error {
  /** @param {string} code @param {string} detail */
  constructor(code, detail) {
    super(`${code}: ${detail}`);
    this.code = code; // MISSING_URL | LOAD_FAILED | TIMEOUT | GLOBAL_MISSING | VERSION_CONFLICT | FOREIGN_RUNTIME_UNSETTLED | ATTEMPTS_EXHAUSTED
  }
}

/** @type {Map<string, { promise: Promise<void>, state: 'pending'|'loaded'|'failed', attempts: number }>} */
const requests = new Map();

/** URLs are rendered once by Liquid with asset_url, e.g. window.themeMotion = { urls: { gsap: '…', ScrollTrigger: '…' } } */
function urlFor(name) {
  const url = window.themeMotion?.urls?.[name];
  if (!url) throw new MotionLoadError('MISSING_URL', name);
  return url;
}

/** One shared in-flight request per URL. A failed request may be retried by a later caller, at most MAX_ATTEMPTS times. */
function requestScript(url) {
  const previous = requests.get(url);
  if (previous && previous.state !== 'failed') return previous.promise; // pending or loaded: share it
  const attempts = (previous?.attempts ?? 0) + 1;
  if (attempts > MAX_ATTEMPTS) return Promise.reject(new MotionLoadError('ATTEMPTS_EXHAUSTED', url));

  const entry = { state: /** @type {'pending'|'loaded'|'failed'} */ ('pending'), attempts, promise: Promise.resolve() };
  entry.promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = false;
    script.dataset.themeMotion = ''; // marks scripts owned by this loader
    script.onload = () => { entry.state = 'loaded'; resolve(); };
    script.onerror = () => { entry.state = 'failed'; script.remove(); reject(new MotionLoadError('LOAD_FAILED', url)); };
    document.head.append(script);
  });
  requests.set(url, entry);
  return entry.promise;
}

/** Per-caller timeout. The underlying request keeps running; if it completes late, later callers reuse it. */
function withTimeout(promise, ms, label) {
  let timer = 0;
  const timeout = new Promise((_, reject) => {
    timer = window.setTimeout(() => reject(new MotionLoadError('TIMEOUT', label)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function checkVersion(obj, name) {
  const version = obj?.version;
  if (version !== EXPECTED_VERSION) {
    throw new MotionLoadError('VERSION_CONFLICT', `${name} ${version ?? 'unknown'} != ${EXPECTED_VERSION}`);
  }
}

/** A GSAP script that is not ours and has not defined window.gsap yet cannot be inspected reliably. */
function foreignRuntimePending() {
  return !window.gsap && Array.from(document.scripts).some(
    (s) => !s.hasAttribute('data-theme-motion') && /(^|\/)gsap(\.min)?\.js(\?|$)/.test(s.src)
  );
}

async function ensureGlobal(name, timeoutMs) {
  const existing = window[name];
  if (existing) { checkVersion(existing, name); return existing; } // reuse only a verified-compatible copy
  if (name === 'gsap' && foreignRuntimePending()) throw new MotionLoadError('FOREIGN_RUNTIME_UNSETTLED', 'gsap');
  await withTimeout(requestScript(urlFor(name)), timeoutMs, name);
  const loaded = window[name];
  if (!loaded) throw new MotionLoadError('GLOBAL_MISSING', name);
  checkVersion(loaded, name);
  return loaded;
}

/**
 * Loads (or reuses) GSAP core, then the requested plugins, and registers them.
 * @param {string[]} plugins global names, e.g. ['ScrollTrigger']
 * @param {{ timeoutMs?: number }} [options]
 */
export async function loadMotion(plugins = [], { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const gsap = await ensureGlobal('gsap', timeoutMs);                                   // core first
  const loaded = await Promise.all(plugins.map((name) => ensureGlobal(name, timeoutMs))); // then plugins
  gsap.registerPlugin(...loaded);                                                       // idempotent
  return gsap;
}

/** Test/diagnostic helper only. */
export function _requestStates() {
  return Array.from(requests, ([url, e]) => ({ url, state: e.state, attempts: e.attempts }));
}
```

| Requirement | How the example meets it | Test |
|---|---|---|
| One shared in-flight request per resource | `requests` map keyed by URL; pending/loaded entries are shared | L1: 3 simultaneous callers → 1 core + 1 plugin request |
| Core before plugins | `ensureGlobal('gsap')` is awaited before plugins; injected scripts use `async = false` | L1 |
| Verify expected globals after execution | `GLOBAL_MISSING` if the script ran but did not define the global | L8 |
| Verified version compatibility (core and plugins) | `checkVersion()` on existing and newly loaded copies | L6, L10 |
| Reuse compatible existing core/plugin (theme or app) | `window[name]` with matching version is reused, nothing requested | L5, L7 |
| Never load a second core | An incompatible `window.gsap` → `VERSION_CONFLICT`, no request; a foreign GSAP `<script>` still loading → `FOREIGN_RUNTIME_UNSETTLED`, no request | L6, L9 |
| Missing URL configuration | `MISSING_URL`, no request | L2 |
| Failed load | `LOAD_FAILED`; the failed `<script>` is removed | L3 |
| Controlled timeout | Per-caller `TIMEOUT`; the request is not duplicated | L4 |
| Late completion after timeout | The request keeps running; when it completes, later callers reuse it | L4 |
| Safe, bounded retry | A later caller may retry a **failed** request; at most `MAX_ATTEMPTS` per URL per page view, then `ATTEMPTS_EXHAUSTED`; the loader never retries by itself | L3 |

Notes:
- The UMD globals (`window.ScrollTrigger`, `window.Flip`, `window.SplitText`, `window.MotionPathPlugin`, …) were verified in the 3.15.1 dist files; some plugins (e.g. ScrollTrigger) self-register when `window.gsap` exists. `registerPlugin` is idempotent and keeps the dependency explicit.
- A timed-out caller must not assume the runtime will never arrive: if a late load succeeds while the controller is still connected, the controller may retry once on its next natural trigger (e.g. re-entering the viewport) — never in a timer loop.
- **Stop and report** instead of working around it when: an existing GSAP copy has a different version; a theme/app script loads GSAP in a way that cannot be inspected (injected late, inside an iframe, minified bundle that includes GSAP without exposing `version`); or plugins on the page belong to another core. Options to present: align versions (with the owner of the other copy), use CSS/WAAPI for this section, or approval for a documented exception. Never overwrite `window.gsap`.

URLs: render them with `asset_url` (never hardcode CDN paths). Emit the URL map once, e.g. from the layout or a snippet included by each motion section with a JS guard, e.g. `window.themeMotion ??= { urls: { gsap: {{ 'gsap.min.js' | asset_url | json }}, ScrollTrigger: {{ 'ScrollTrigger.min.js' | asset_url | json }} } };`.

### 4.5 When to load
- Only on templates/sections that contain motion. Render the script tag from the section itself (or gate in layout by `template.name`/section presence) — never site-wide by default. A section that is first added in the Theme Editor needs the editor path in §6.1, because its inserted `<script>` does not run.
- `defer` or `type="module"`; never parser-blocking.
- Below-the-fold motion: start loading when the section nears the viewport (IntersectionObserver with `rootMargin`) or on first interaction. Hero motion: load early but **never** delay rendering of the hero content itself.
- Request accounting (QA): distinguish (1) GSAP runtime/plugin requests **introduced by this implementation**, (2) pre-existing GSAP or other requests from apps or the theme, (3) the lightweight controller/bootstrap module requests, (4) Theme-Editor-only requests (`request.design_mode`). Requirement: on storefront pages without GSAP-powered motion, **zero additional GSAP requests** caused by this implementation; requests of type (2) are recorded in the baseline, not "fixed". Controller modules on pages that contain the section are expected and are budgeted in the plan.

### 4.6 Existing copies (theme or app)
Inspect the rendered page (not only theme files): `window.gsap?.version`, plugin globals and their `.version`, and every `<script>` whose URL or content includes GSAP. Exact pinned version → reuse (the loader does this). Any other version, or a copy that cannot be inspected → stop and report (§4.4); never load a second core (two cores = two tickers, broken plugin registration) and never replace the existing global. Plugins must match the core that registers them.

## 5. Failure handling

- Content is fully visible in server HTML. Any "hidden until animated" state applies only under a class the controller adds **after** the runtime resolved (e.g. root gets `data-motion="ready"`), or under `.js`/`no-js` conventions already in the theme.
- `loadMotion()` rejection → leave static content, add `data-motion="failed"` for debugging, no thrown errors in the console beyond one warning, no retries in a loop.
- Timeout: if a hero depends on the runtime, cap the wait (e.g. visibility guaranteed by CSS regardless), never keep content hidden waiting for a script.
- Every stage can fail (URL config, load, version check, timeline construction, a later breakpoint rebuild); each failure path ends with the instance reverted and `data-motion="failed"` (gsap-architecture.md §3.1). Partial initialisation is never left in place.
- The animation must not add a new JavaScript dependency to essential storefront actions (variant selection, add to cart, navigation, filtering). Those keep exactly their baseline behavior, including whatever JS the theme itself already required for them.

## 6. Sections inserted after load

Separate five concerns; do not let one mechanism silently do another's job:

| Concern | Where it lives | Loaded when |
|---|---|---|
| **Controller registration** (`customElements.define` / registry file) | Section script rendered by the section (`<script type="module" src>` or guarded classic script) | Page load, on pages whose HTML contains the section |
| **Editor discovery bootstrap** | Tiny editor-only module, rendered only when `request.design_mode` | Theme Editor only |
| **GSAP core** | Shared runtime asset via the loader | Lazily, by the first controller that needs it (§4.5) |
| **Plugins** | Separate assets, same version | Lazily, only the ones a controller requests |
| **Storefront dynamic updates** | The theme's own update mechanism (Section Rendering API + morph/replace, theme events) | Whenever the theme patches DOM |

### 6.1 First animated section added in the Theme Editor (page had none)
- The editor inserts the new section's HTML into the existing DOM. Shopify: "any associated JavaScript that runs when the page loads won't run again"; `shopify:section:load` asks you to re-execute what the section needs. `<script>` elements inserted via `innerHTML`-style insertion are **not executed** by browsers (HTML spec), so the section's own `<script src>` may never run. Test E1 reproduces this: after insertion the custom element stays undefined.
- Do not assume the editor executes those scripts. Use one of:
  1. **Editor-only bootstrap** (recommended when controllers are per-section files): render it from the layout inside `{% if request.design_mode %}`. On `shopify:section:load` it finds `[data-motion-module]` inside the event target and `import()`s the controller URL (the same `asset_url` the section renders, so the browser's module map prevents double evaluation). It never loads GSAP. Illustrative, executed in test E1:

```js
// motion-editor-bootstrap.js — ILLUSTRATIVE, loaded ONLY in the Theme Editor:
//   {% if request.design_mode %}<script type="module" src="{{ 'motion-editor-bootstrap.js' | asset_url }}"></script>{% endif %}
// Why: <script> elements inside section HTML that the editor inserts later are not executed by the browser,
// so the first animated section added to a page would never register its controller.
// It loads controller modules only. GSAP itself is still loaded lazily by the controller.

const requested = new Set();

function discover(scope) {
  const roots = scope.matches?.('[data-motion-module]') ? [scope] : [];
  roots.push(...scope.querySelectorAll('[data-motion-module]'));
  for (const root of roots) {
    const url = root.getAttribute('data-motion-module'); // rendered with asset_url, identical to the section's own <script src>
    if (!url || requested.has(url)) continue;
    requested.add(url);
    // Module themes: import() shares the module map with <script type="module">, so a controller already loaded is not re-run.
    // Classic themes: create a <script src> element instead (guarded singleton file), never re-run an existing one.
    import(url).catch((error) => { requested.delete(url); console.warn('[motion-editor-bootstrap]', error); });
  }
}

document.addEventListener('shopify:section:load', (event) => {
  if (event.target instanceof Element) discover(event.target);
});
```
  2. **Theme already loads controllers globally** (e.g. a bundled `theme.js`, or a registry that is present on every page): no bootstrap needed; still verify with the E1 procedure.
  3. **Controller registration in the layout on every page**: only if its size is negligible and approved — it costs a request on every storefront page; it must still not load GSAP.
- Classic-script themes: the bootstrap creates a `<script src>` element (a dynamically created script element *does* execute) for a guarded singleton file, after checking it has not been loaded.
- Storefront pages: the bootstrap is not rendered (`request.design_mode` is false), so it adds **no** storefront request (test E2: 0 requests on a page without motion sections).

### 6.2 Storefront dynamic updates
Section Rendering API updates, quick add, filtering, recommendations and app AJAX do **not** emit Theme Editor events. Custom elements whose element is replaced initialise through `connectedCallback`; but a morphing updater (e.g. Horizon `morph.js`) may **keep** the controller root and replace its children (test E3: timeline targets become detached, no lifecycle callback fires). Controllers must therefore subscribe to the theme's own update event (or a scoped `MutationObserver`) and rebind: revert, re-query from the root, rebuild. Event-based controllers must listen to the same theme events. See theme-editor-lifecycle.md.

## 7. Merchant settings

- Typical: `enable_motion` (checkbox, default per design), `motion_intensity` (select: subtle/standard), media pickers for frames/video/poster, text/content blocks. Use translation keys for labels if the theme does (`t:` keys).
- Keep blank/off values inert: the section must render correctly with motion off.
- Don't expose technical knobs (easing strings, ms) unless requested; presets map to spec values in code.
- Pass settings to JS through data attributes on the section root, not inline global variables.

## 8. Native Shopify functionality protection

Motion must never break or replace working native behavior. Before touching any of these, read the theme's implementation and events:

| Area | Rule |
|---|---|
| Product form, variant selectors, price/availability | Never animate in a way that delays updates; listen to the theme's variant event; animate only presentational clones/wrappers; prices and availability remain live-region announced per theme |
| Product media gallery / media | Do not replace the theme's gallery to make motion easier; variant-media switching must keep the native selection logic |
| Add to cart, quick add, cart drawer | No interception of submit; animation of feedback (e.g. fly-to-cart) only if theme supports it or as a non-blocking addition; drawer focus trap and scroll lock untouched |
| AJAX-rendered components (Section Rendering API, morph) | Re-initialise or refresh after the theme patches DOM; don't hold references to replaced nodes |
| Collection filtering, predictive search | No animations that block input or results rendering; refresh ScrollTriggers after results change height |
| Native sliders/carousels | Don't animate the transform the slider owns; animate inner content; respect slider events for active slide |
| Sticky header / sticky ATC | Account for their height in `start/end` offsets (read theme CSS variables); never pin under them blindly |
| Modals and drawers | Pause or kill section scroll animations while the theme's scroll lock is active if they misbehave; never change `overflow` on `html/body` |
| App blocks / third-party scripts | Never animate app-block internals; leave space and order intact; refresh triggers when apps change height |
| Product recommendations | Content arrives async — init after insertion |
| Localization / currency changes | Typically a full page navigation; ensure RTL/LTR re-init is correct on load |

**Checkout boundary:** theme animations apply to the Online Store theme only. Shopify Checkout is customised through Checkout UI extensions, branding via the Admin API, Shopify Functions and pixels — not through theme JS/CSS. This skill does not cover checkout.
