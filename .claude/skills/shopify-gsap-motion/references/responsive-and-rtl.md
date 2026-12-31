# Responsive Motion and RTL

Read in Stage B (spec) and D (build) for every animated section, and always for multilingual or Arabic storefronts.

## 1. Breakpoints come from the theme

- Find the theme's real breakpoints and reuse them in JS and CSS. Examples found in real themes (verify per project):
  - Horizon: `mediaQueryLarge = matchMedia('(min-width: 750px)')` in `assets/utilities.js` (mobile < 750px), CSS uses matching media queries.
  - Focal: `window.themeVariables.breakpoints` (`phone`, `pocket`, `tabletAndUp`, `lapAndUp`, …).
- Import or read those values instead of typing new numbers. If the theme exposes a `MediaQueryList`, reuse its query string in `gsap.matchMedia()` conditions.
- Mobile-first vs desktop-first: follow the theme's CSS direction; the motion spec states behavior per theme breakpoint, plus any tablet/intermediate range the theme actually has (don't invent tablet ranges from another theme).

## 2. Responsive motion system

- `gsap.matchMedia()` with named conditions builds a different timeline per state and reverts/re-runs automatically when a condition toggles (orientation, resize, OS reduced-motion toggle). The width conditions must together cover **every** width range of the theme (e.g. mobile, tablet if the theme has one, desktop), with `reduceMotion` in the same object — a handler with only `{ desktop, reduce }` never runs on mobile without reduced motion. See gsap-architecture.md §3.2.
- Distances scale with layout: use `xPercent/yPercent`, function-based values from measured sizes, or CSS custom properties per breakpoint read at build time — not fixed pixels tuned for 1440px.
- Scroll distances: shorter on mobile; pinned sequences often become non-pinned stacks on small screens.
- Desktop-only effects (pointer tilt, cursor followers, magnetic buttons) run only under `(hover: hover) and (pointer: fine)` — capability queries, not user-agent sniffing.
- Touch: replace hover reveals with visible content or tap-to-toggle with proper button semantics; drag interactions need button alternatives.
- Low-end devices: no reliable detection — design the simplified variant for all small screens or behind reduced motion; optionally `navigator.hardwareConcurrency`/`deviceMemory` only as soft hints, never as the sole gate, and document it.
- Orientation change / resize: let matchMedia rebuild; ensure no stale inline styles remain (revert does this for GSAP-owned properties).

## 3. RTL fundamentals

- Detect direction from the DOM, not from the locale string: `getComputedStyle(root).direction` or `root.closest('[dir]')?.dir || document.documentElement.dir`. Themes typically set `<html dir>` from the active locale (e.g. a project rule may require `dir` from the locale, not a fixed global flag).
- Separate **logical** motion (follows reading direction: "content enters from the inline-start side", "cards reveal in reading order", "progress advances toward inline-end") from **physical/artistic** motion (a bottle rotates clockwise, light sweeps left→right in the artwork, gravity). The spec labels each movement as logical or physical.
- Logical horizontal values: `const dir = isRTL ? -1 : 1; x: 40 * dir`. Physical motion: never mirrored.
- Reversing `x` is not enough:
  - Horizontal scroll stories: in RTL the track starts at the right; the scroll distance sign and the `containerAnimation` mapping change; test that the first chapter is the one nearest the inline start.
  - `transform-origin: left` → use the logical equivalent or flip explicitly.
  - Stagger order: `from: 'start'` follows DOM order, which in a RTL grid is visually right→left — usually correct; verify against the design.
  - Native horizontal scrollers in RTL report `scrollLeft` as 0 → negative values in current browsers; avoid manual `scrollLeft` math or test both directions.
  - Clip-path/inset reveals: swap the side.
  - SVG artwork is physical by default — don't mirror logos, product images or text in images.
- Arabic and English may need independent specs if compositions differ (mirrored layouts, different crops). Don't create an Arabic design by mirroring — use approved Arabic references (project rules may require this explicitly).

## 4. Arabic text and text animation

- Arabic letters connect; splitting into characters wraps each letter in its own element and **breaks contextual shaping and ligatures**. Never split Arabic (or other connected scripts) into characters.
- Prefer whole-line or whole-block reveals (mask + translate of the entire line container). Word-level splitting may be acceptable only if verified visually in the actual font (diacritics, kashida, ligatures across spaces are fine but check punctuation and mixed LTR runs such as numbers and brand names).
- SplitText: `type: 'lines'` with `autoSplit` can be used for line reveals; verify rendering in Arabic fonts after fonts load; otherwise animate pre-defined line wrappers rendered in Liquid.
- Letter-spacing, outline-only text, all-caps, slanted type effects do not transfer to Arabic; use weight/size/opacity/position instead.
- Bidirectional content: numbers, prices and Latin brand names inside Arabic lines must keep correct bidi order after any DOM change — avoid re-wrapping text nodes when not needed.
- Screen readers must read the original text once (SplitText `aria: 'auto'` behavior, or `aria-hidden` on visual duplicates with a single accessible copy).

## 5. Checklist per animated section

- [ ] Theme breakpoints used (cite file/variable).
- [ ] Behavior defined per breakpoint, including small mobile (e.g. 320–375px) and wide desktop.
- [ ] Touch alternative for every hover effect.
- [ ] Rebuild on resize/orientation without leftovers.
- [ ] Direction detected from DOM; each movement labelled logical/physical; RTL tested in a real RTL locale.
- [ ] No character splitting of Arabic; text readable at every animation frame.
