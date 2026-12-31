/**
 * Snosha: the N2 toothbrush lifts, turns once and returns while scrolling (blocks/sn-n2-rotation.liquid, S10).
 * All values depend on scroll progress only. At 0 and 1, or with any other photo, the native card shows.
 */
import { getScrollContainer, getIntersectionRoot, scrollContainerMediaQuery } from '@theme/scroll-container';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

// Artwork px (asset manifest): the stage is the whole photo, the sheet has 12 x 3 frames of 96 x 752.
const FRAMES = 36;
const REST = { x: 130.715, y: 220.434, scale: 0.52458 };
const CLOSE = { x: 384, y: 255.5, scale: 1.07233 };

const clamp = (value) => Math.min(1, Math.max(0, value));
/** Soft 0 to 1 between a and b. */
const ramp = (p, a, b) => {
  const t = clamp((p - a) / (b - a));
  return t * t * t * (t * (6 * t - 15) + 10);
};
/** Up between a and b, down between c and d. */
const pulse = (p, a, b, c, d) => ramp(p, a, b) * (1 - ramp(p, c, d));
const mix = (from, to, share) => from + (to - from) * share;

/** Lift and close-up size that keep the brush 8px (top) and 10px (sides) inside a box of this size. */
export function fitTo(width, height, cover) {
  const zoom = Math[cover ? 'max' : 'min'](width / 768, height / 511);
  return {
    zoom,
    lift: Math.max(0, Math.min(20.99, 28.96 + (height / zoom - 511) / 2 - 8 / zoom)),
    close: Math.min(CLOSE.scale, (width / 2 - 10) / zoom / 334.3),
  };
}

export function pose(p, { lift, close }) {
  const move = pulse(p, 0.1, 0.32, 0.74, 0.92);
  const fade = pulse(p, 0.1, 0.31, 0.75, 0.93);
  return {
    stage: pulse(p, 0, 0.035, 0.965, 1),
    brush: {
      x: mix(REST.x, CLOSE.x, move),
      y: mix(REST.y - lift * pulse(p, 0.03, 0.14, 0.89, 0.97), CLOSE.y, move),
      scale: mix(REST.scale, close, move ** 2.4),
      rotation: -59 * move,
    },
    // Constant speed: every frame gets the same scroll distance.
    frame: Math.round(clamp((p - 0.12) / 0.78) * FRAMES) % FRAMES,
    extras: 1 - 0.8 * fade,
    dock: 1 - 0.72 * fade,
    clips: 1 - pulse(p, 0.105, 0.141, 0.88, 0.912),
  };
}

class SnN2Rotation extends HTMLElement {
  #life = null;
  #gallery = null;
  #stage = null;
  #tween = null;

  connectedCallback() {
    this.#start();
  }

  disconnectedCallback() {
    this.#stop();
  }

  /** The approved photo, if this card shows it now. */
  #findPhoto() {
    const { productId, mediaId, mediaFile } = this.dataset;
    const photo = this.#gallery?.querySelector(`.product-media[data-media-id="${mediaId}"] > img`);
    const valid =
      this.#gallery?.dataset.productId === productId &&
      photo?.src.includes(mediaFile) &&
      !photo.closest('slideshow-slide:is([hidden], [aria-hidden="true"])');
    return valid ? photo : null;
  }

  async #start() {
    this.#stop();
    if (this.dataset.enabled !== 'true') return;
    this.#life = new AbortController();
    const { signal } = this.#life;
    const restart = () => this.#start();

    if (window.Shopify?.designMode) {
      const update = ({ type, detail }) => {
        if (type.endsWith('reorder') || detail?.sectionId === this.dataset.sectionId) restart();
      };
      document.addEventListener('shopify:section:load', update, { signal });
      document.addEventListener('shopify:section:reorder', update, { signal });
    }

    this.#gallery = this.closest('[data-carousel-card]')?.querySelector('.card-gallery') ?? null;
    if (!this.#gallery) return;
    const photo = this.#findPhoto();
    this.#watchCard(photo, signal);
    REDUCED_MOTION.addEventListener('change', restart, { signal });
    if (!photo || REDUCED_MOTION.matches) return; // nothing is downloaded
    scrollContainerMediaQuery.addEventListener('change', restart, { signal }); // another element scrolls

    try {
      // The carousel clips the card, so "near the screen" is measured on the section.
      await this.#seen(this.closest('.shopify-section') ?? this.#gallery, true, '100%', signal);
      const { dataset } = this;
      const [{ gsap, ScrollTrigger }, ...urls] = await Promise.all([
        import(dataset.runtimeUrl).then(({ loadMotion }) =>
          loadMotion({ gsap: dataset.gsapUrl, scrollTrigger: dataset.scrollTriggerUrl })
        ),
        ...['dock', 'extras', 'brush', 'clips'].map(async (name) => {
          const image = new Image();
          image.src = dataset[`${name}Url`];
          await image.decode();
          return [name, image.src];
        }),
      ]);
      if (signal.aborted) return;
      // Keep the photo until the card is off screen, so nothing jumps.
      await this.#seen(this.#gallery, false, '0px', signal);
      if (!signal.aborted) this.#build(gsap, ScrollTrigger, photo, urls, signal);
    } catch (error) {
      if (signal.aborted) return;
      this.#stop();
      console.warn('[sn-n2-rotation] Product photo kept:', error);
    }
  }

  /** Another image or product: native card at once. The approved photo is back: start again. */
  #watchCard(photo, signal) {
    const observer = new MutationObserver(() => {
      if (this.#findPhoto() !== photo || this.#stage?.isConnected === false) this.#start();
    });
    observer.observe(this.#gallery, {
      subtree: true,
      childList: true,
      attributeFilter: ['src', 'hidden', 'aria-hidden', 'data-media-id', 'data-product-id'],
    });
    signal.addEventListener('abort', () => observer.disconnect());

    // Opening the product: the theme's page transition uses the native photo.
    const open = (event) => {
      if (this.#stage && !(event.ctrlKey || event.metaKey || event.shiftKey)) this.#start();
    };
    this.#gallery.closest('product-card')?.addEventListener('click', open, { capture: true, signal });
  }

  /** Resolves once the target is (or is not) on screen; never after an abort. */
  #seen(target, inside, rootMargin, signal) {
    return new Promise((resolve) => {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.at(-1)?.isIntersecting !== inside) return;
          observer.disconnect();
          resolve();
        },
        { root: getIntersectionRoot(), rootMargin }
      );
      observer.observe(target);
      signal.addEventListener('abort', () => observer.disconnect());
    });
  }

  #build(gsap, ScrollTrigger, photo, urls, signal) {
    const gallery = this.#gallery;
    const holder = photo.parentElement;
    const stage = document.createElement('div');
    stage.className = 'sn-n2-stage';
    stage.setAttribute('aria-hidden', 'true');
    const layers = {};
    for (const [name, url] of urls) {
      const layer = document.createElement('div');
      layer.className = `sn-n2-layer sn-n2-layer--${name}`;
      layer.style.backgroundImage = `url("${url}")`;
      layers[name] = layer;
      stage.append(layer);
    }
    this.#stage = stage;
    holder.append(stage);

    const state = { progress: 0 };
    let fit = fitTo(1, 1);
    let onScreen = false;
    let shown = -1;

    const render = () => {
      const p = state.progress;
      const moving = p > 0 && p < 1;
      if (moving && !onScreen) return;
      const next = pose(p, fit);
      gsap.set(stage, { autoAlpha: next.stage });
      holder.toggleAttribute('data-sn-n2-moving', next.stage === 1); // hides the photo under the stage
      gsap.set(layers.brush, next.brush);
      for (const name of ['dock', 'extras', 'clips']) gsap.set(layers[name], { opacity: next[name] });
      if (next.frame === shown) return;
      shown = next.frame;
      layers.brush.style.backgroundPosition = `${(shown % 12) * -96}px ${Math.floor(shown / 12) * -752}px`;
    };
    render();

    const visibility = new IntersectionObserver((entries) => {
      onScreen = Boolean(entries.at(-1)?.isIntersecting);
      render();
    });
    visibility.observe(gallery);

    // Runs on size changes only, never on scroll. A new page height can move the card: recalculate.
    const content = document.getElementById('MainContent') ?? gallery;
    let height = 0;
    let timer = 0;
    const resize = new ResizeObserver(() => {
      fit = fitTo(holder.clientWidth, holder.clientHeight, getComputedStyle(photo).objectFit === 'cover');
      stage.style.scale = fit.zoom;
      render();
      if (height && height !== content.offsetHeight) {
        clearTimeout(timer);
        timer = setTimeout(() => ScrollTrigger.refresh(true), 250);
      }
      height = content.offsetHeight;
    });
    resize.observe(holder);
    resize.observe(content);
    signal.addEventListener('abort', () => {
      visibility.disconnect();
      resize.disconnect();
      clearTimeout(timer);
    });

    // Uses the whole time the image is on screen: from its centre entering at the bottom
    // until the sticky header covers about 30% of it.
    const end = () => {
      const header = parseFloat(getComputedStyle(document.body).getPropertyValue('--header-height')) || 0;
      return Math.round(header + gallery.offsetHeight * 0.2);
    };
    const desktop = scrollContainerMediaQuery.matches;
    // ScrollTrigger restores the scroll-restoration mode it saw at load; Horizon changes it at 990px.
    ScrollTrigger.clearScrollMemory(desktop ? 'manual' : 'auto');
    this.#tween = gsap.to(state, {
      progress: 1,
      ease: 'none',
      onUpdate: render,
      scrollTrigger: {
        trigger: gallery,
        scroller: desktop ? getScrollContainer() : window,
        start: 'center bottom',
        end: () => `center ${end()}px`,
        scrub: desktop ? 0.8 : 0.6, // wheel steps need more smoothing than touch
      },
    });
  }

  /** Safe to call at any time; returns the card to its server-rendered state. */
  #stop() {
    this.#life?.abort();
    this.#stage?.parentElement?.removeAttribute('data-sn-n2-moving');
    this.#stage?.remove();
    this.#tween?.scrollTrigger?.kill();
    this.#tween?.kill();
    this.#life = this.#gallery = this.#stage = this.#tween = null;
  }
}

if (!customElements.get('sn-n2-rotation')) customElements.define('sn-n2-rotation', SnN2Rotation);
