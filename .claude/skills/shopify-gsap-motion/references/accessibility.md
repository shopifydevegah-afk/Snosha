# Accessibility and Progressive Enhancement (mandatory for every animated section)

Shopify's theme accessibility best practices are written with WCAG in mind (they reference WCAG principles; following them alone doesn't guarantee full accessibility). Check the project for a stated conformance target (commonly WCAG 2.1/2.2 AA) and apply it.

WCAG criteria referenced below, with numbers, levels and wording **verified against W3C's official WCAG source repository** (`github.com/w3c/wcag`, commit d319a6c, 2026-12-20; www.w3.org itself was not reachable from the authoring environment): 1.3.2 Meaningful Sequence (A); 1.4.13 Content on Hover or Focus (AA); 2.1.1 Keyboard (A); 2.1.2 No Keyboard Trap (A); 2.2.2 Pause, Stop, Hide (A); 2.3.1 Three Flashes or Below Threshold (A); 2.3.3 Animation from Interactions (AAA — applied here as good practice via reduced motion); 2.4.3 Focus Order (A); 2.4.7 Focus Visible (AA); 2.4.11 Focus Not Obscured (Minimum) (AA, new in 2.2); 2.5.7 Dragging Movements (AA, new in 2.2); 2.5.8 Target Size (Minimum) (AA, new in 2.2).

## 1. Progressive enhancement contract

- Server-rendered HTML is complete, semantic and in a meaningful reading order that matches the visual order of the **final** state.
- With JavaScript disabled, GSAP blocked, or assets failing: all content visible, all links/buttons/forms usable, no empty boxes (posters/fallback images present).
- Hidden-until-animated states are applied only after the controller is ready (see gsap-architecture.md §4).
- **Scope of the contract.** The requirement applies to what the animation adds: the animated section's content and controls must not depend on the animation's JavaScript. Pre-existing native functionality that the theme already implements with JavaScript (e.g. a JS variant picker, cart drawer) is not re-engineered to work without JS; it must simply **not regress from its baseline** and must not gain a new dependency on the animation code, GSAP, or animation progress.

## 2. Reduced motion

- Honour `prefers-reduced-motion: reduce` in CSS (`@media`) and JS (`gsap.matchMedia()` condition or `matchMedia().addEventListener('change')`) — handle the preference changing while the page is open (matchMedia reverts/rebuilds).
- Reduced does not always mean "nothing": define the alternative in the spec — e.g. instant state changes, short opacity crossfades without movement, static final frame, pinned stories rendered as normal stacked content, autoplay disabled.
- Parallax, scroll-linked zoom/rotation, large-distance movement, spinning and continuous loops are removed under reduced motion.
- Functional motion that conveys state (e.g. a drawer opening) may remain as a short, non-spatial transition.
- A reduced-motion preference is never overridden by automatic resume logic (viewport re-entry, tab visibility, responsive rebuild) — see performance-and-assets.md §6.
- Shopify's guidance also asks that media controls respect the reduced-motion setting and that media doesn't autoplay (autoplaying video only muted, pausable).

## 3. Keyboard and focus

- Every interactive element in an animated section is reachable with Tab/Shift+Tab in DOM order, operable with Enter/Space, and has a visible focus indicator.
- Focus must never land on an element that is invisible (`autoAlpha: 0`, offscreen in a horizontal track, clipped by a mask). Either keep focusable elements visible, make them `inert` while hidden, or move the visual state to the focused item (e.g. scroll the horizontal story to the focused card on `focusin`).
- Pinned/horizontal sections: keyboard users must reach all content and also leave the section; PageDown/Space/arrow keys scroll normally.
- No keyboard traps; drawers/modals keep the theme's own focus management.
- Sticky headers, sticky ATC bars and pinned panels must not entirely hide the focused element (WCAG 2.4.11): test tabbing through content that passes under a pinned/sticky layer.
- Hover-revealed content must also show on focus, be dismissible (Esc) and persistent while hovered (WCAG 1.4.13).

## 4. Screen readers and semantics

- Don't hide important text from assistive tech. Decorative duplicates (watermarks, split-letter visuals, outline text) get `aria-hidden="true"` with exactly one accessible copy remaining.
- Text splitting must keep the accessible name intact (SplitText `aria: 'auto'` or a visually hidden full copy).
- Reading order follows DOM; animation order may differ visually but content must make sense when read linearly.
- Dynamic changes driven by user actions (variant price, availability) stay announced via the theme's existing live regions — animation must not replace or delay them.
- Canvas/video product animations: the meaningful information they show is also present as text or as an `<img>` with real alt text; decorative canvases `aria-hidden="true"`; scroll videos have no meaningful audio.

## 5. Ongoing motion and flashing

- WCAG 2.2.2 (A): for moving, blinking or scrolling information that (1) starts automatically, (2) lasts more than five seconds and (3) is presented in parallel with other content, there is a mechanism for the user to pause, stop or hide it, unless the movement is part of an activity where it is essential. Provide a visible, labelled button (with `aria-pressed` or changing label), plus reduced-motion handling. Marquees, floating loops and auto-advancing carousels are typical cases.
- The user's pause is authoritative: viewport re-entry, tab visibility, block deselection or a responsive rebuild must not restart paused motion (performance-and-assets.md §6; tested C9).
- WCAG 2.3.1 (A): web pages do not contain anything that flashes more than three times in any one-second period, unless the flash is below the general flash and red flash thresholds. Practical rule for motion work: avoid strobe-like opacity/color loops, rapid frame flicker in sequences and high-contrast flicker during scrubbing, rather than relying on threshold calculations.

## 6. Pinned and scroll experiences

- No scroll hijacking, no forced snapping without approval, no blocking of wheel/touch defaults.
- Product information and purchase actions (price, variant selector, add to cart) are accessible independently of scroll progress — never only at a specific progress point of a story.
- Provide a skip link or keep the story short enough; consider a "Skip animation" link for long pinned stories when the spec is long.
- Zoom/pinch remains available; no `user-scalable=no`.
- Dragging interactions (drag to rotate, before/after sliders, carousels) need a single-pointer alternative without dragging (WCAG 2.5.7; Shopify guidance for 3D models) — e.g. previous/next angle buttons or a keyboard-operable slider. Such controls meet the project's target-size rule (WCAG 2.5.8: at least 24×24 CSS px or the spacing exception).

## 7. Checklist

- [ ] Static/JS-off/dependency-failed content complete and usable.
- [ ] Reduced-motion variant defined, implemented, live preference change handled.
- [ ] Keyboard path through and out of the section; focus visible; focus never on hidden elements.
- [ ] Screen reader reads each text once, in sensible order.
- [ ] Pause control for qualifying ongoing motion; pause survives viewport changes and rebuilds.
- [ ] Focused elements not entirely hidden by sticky/pinned layers.
- [ ] Animation adds no JS dependency to essential storefront actions; native behavior unchanged from baseline.
- [ ] No flashing > 3/s.
- [ ] Purchase/product info independent of animation progress.
- [ ] Touch alternatives for hover/drag.
