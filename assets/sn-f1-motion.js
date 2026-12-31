/**
 * Snosha: "Dynamic Product Reveal" for the homepage F1 Banner (blocks/sn-f1-motion.liquid, S06).
 * One scrubbed timeline; at 100% every value is neutral, so the banner equals its static design. No pin, no snap.
 * Reduced motion, a failure or removal leaves the static banner. Notes: project plan, S06 motion.
 */
import { getScrollContainer, getIntersectionRoot, scrollContainerMediaQuery } from '@theme/scroll-container';

const BANNER = '.sn-home-f1-banner';
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Horizon breakpoints; together they cover every width. */
const SCREENS = {
  desktop: '(min-width: 990px)',
  tablet: '(min-width: 750px) and (max-width: 989px)',
  mobile: '(max-width: 749px)',
};

/** Where the banner top is when the motion starts, as a share of the screen height. */
const START = { desktop: 0.75, tablet: 0.78, mobile: 0.78 };

const ease = 'sine.inOut';
const NEUTRAL = { y: 0, xPercent: 0, rotation: 0, scale: 1, opacity: 1 };

/** Physical movement, so the same in RTL and LTR. Each entry: start state, begin, end (0 to 1). */
const DESKTOP = {
  product: [{ y: 80, rotation: 10, scale: 0.86 }, 0, 0.85],
  arc: [{ rotation: -60 }, 0, 1],
  waveFront: [{ y: 55 }, 0, 1],
  waveBack: [{ y: 40 }, 0, 1],
  tint: [{ y: 90, xPercent: -4 }, 0, 0.9],
  watermark: [{ y: 30 }, 0, 1],
};

/** Below 990px the stage sits above the copy: shorter travel, settled before the copy takes over. */
const COMPACT = {
  product: [{ y: 28, rotation: 8, scale: 0.86 }, 0, 0.75],
  arc: [{ rotation: -45 }, 0, 0.85],
  waveBack: [{ y: 30 }, 0, 1],
  tint: [{ y: 45, xPercent: -4 }, 0, 0.8],
  watermark: [{ y: 16 }, 0, 1],
};

/** The tablet stage is about 1.4 times as tall as the phone stage. */
const TABLET_TRAVEL = 1.4;

/** Fills a timeline of length 1. `bubbles` and `sparkles` are lists of { element, size }. */
export function addMotion(timeline, targets, screen) {
  const desktop = screen === 'desktop';
  const travel = screen === 'tablet' ? TABLET_TRAVEL : 1;
  const reveal = (target, from, begin = 0, end = 1, curve = ease) => {
    if (!target) return;
    const to = Object.fromEntries(Object.keys(from).map((key) => [key, NEUTRAL[key]]));
    timeline.fromTo(target, from, { ...to, duration: end - begin, ease: curve }, begin);
  };

  for (const [name, [from, begin, end]] of Object.entries(desktop ? DESKTOP : COMPACT)) {
    reveal(targets[name], { ...from, ...(from.y ? { y: from.y * travel } : {}) }, begin, end);
  }

  // Temporary water: gone at 100%
  if (targets.tint) timeline.fromTo(targets.tint, { opacity: 0.45 }, { opacity: 0, duration: 0.8, ease }, 0.2);

  // Larger bubbles look closer, so they rise further. One after another.
  const [near, far, spread] = desktop ? [30, 80, 0.3] : [18, 30, 0.2];
  targets.bubbles.forEach(({ element, size }, index) => {
    const depth = Math.min(1, Math.max(0, (size - 6) / 12));
    const begin = (spread * index) / Math.max(1, targets.bubbles.length - 1);
    reveal(element, { y: (near + (far - near) * depth) * travel, scale: 0.6 }, begin, begin + 0.6);
  });

  // Sparkles come last, with a slight overshoot; together on small screens.
  targets.sparkles.forEach(({ element }, index) => {
    const begin = desktop ? 0.4 + index * 0.08 : 0.5;
    reveal(element, { scale: 0, rotation: -45, opacity: 0 }, begin, begin + 0.3, 'back.out(2.5)');
  });
}

class SnF1Motion extends HTMLElement {
  /** Lets late async work see that it is outdated. */
  #generation = 0;
  #life = null;
  #banner = null;
  #layers = [];
  #media = null;
  #ScrollTrigger = null;
  #watermark = null;
  #refreshTimer = 0;

  connectedCallback() {
    this.#start();
  }

  disconnectedCallback() {
    this.#stop();
  }

  async #start() {
    this.#stop();
    const banner = this.closest(BANNER);
    if (!banner || this.dataset.enabled !== 'true') return;

    const generation = this.#generation;
    const isCurrent = () => generation === this.#generation && this.isConnected;
    this.#banner = banner;
    this.#life = new AbortController();
    const { signal } = this.#life;

    REDUCED_MOTION.addEventListener('change', () => this.#start(), { signal });
    if (window.Shopify?.designMode) this.#watchEditor(signal);
    if (REDUCED_MOTION.matches) return; // static banner, nothing is downloaded

    try {
      if (!(await this.#waitFor(true, '100% 0px', signal)) || !isCurrent()) return;
      const { loadMotion } = await import(this.dataset.runtimeUrl ?? '');
      const { gsap, ScrollTrigger } = await loadMotion({
        gsap: this.dataset.gsapUrl ?? '',
        scrollTrigger: this.dataset.scrollTriggerUrl ?? '',
      });
      if (!isCurrent()) return;
      // If GSAP arrives while the banner is on screen, stay static until it leaves: no visible jump.
      if (!(await this.#waitFor(false, '0px', signal)) || !isCurrent()) return;
      this.#build(gsap, ScrollTrigger, signal);
    } catch (error) {
      if (!isCurrent()) return; // an outdated failure never touches a newer start
      this.#fail(error);
    }
  }

  /**
   * True once the banner is (or is not) within the margin around the screen; false when stopped.
   * @param {boolean} inside @param {string} rootMargin @param {AbortSignal} signal
   */
  #waitFor(inside, rootMargin, signal) {
    return new Promise((resolve) => {
      if (signal.aborted) return resolve(false);
      const done = new AbortController();
      let observer;
      const finish = (result) => {
        observer?.disconnect();
        done.abort();
        resolve(result);
      };
      const observe = () => {
        observer?.disconnect();
        observer = new IntersectionObserver(
          (entries) => {
            if (entries[entries.length - 1]?.isIntersecting === inside) finish(true);
          },
          { root: getIntersectionRoot(), rootMargin }
        );
        if (this.#banner) observer.observe(this.#banner);
      };
      signal.addEventListener('abort', () => finish(false), { signal: done.signal });
      scrollContainerMediaQuery.addEventListener('change', observe, { signal: done.signal });
      observe();
    });
  }

  #build(gsap, ScrollTrigger, signal) {
    const banner = this.#banner;
    if (!banner) return;
    this.#ScrollTrigger = ScrollTrigger;
    this.#media = gsap.matchMedia();
    this.#media.add(SCREENS, (context) => {
      const { desktop, tablet } = context.conditions;
      const screen = desktop ? 'desktop' : tablet ? 'tablet' : 'mobile';
      const targets = this.#createLayers(banner); // the artwork differs per breakpoint
      // ScrollTrigger restores the scroll-restoration mode it saw at load; Horizon changes it at 990px.
      ScrollTrigger.clearScrollMemory(desktop ? 'manual' : 'auto');
      const timeline = gsap.timeline({
        scrollTrigger: {
          id: `${this.dataset.sectionId}-f1-motion`,
          trigger: banner,
          scroller: desktop ? getScrollContainer() : window,
          start: () => `top ${this.#startOffset(START[screen])}px`,
          end: () => `top ${this.#endOffset()}px`,
          scrub: 0.5,
        },
      });
      addMotion(timeline, targets, screen);
      return () => this.#removeLayers();
    });
    this.#watchLayout(signal);
  }

  /** Never before half the stage is on screen, or short laptops would miss much of the reveal. */
  #startOffset(share) {
    const height = window.innerHeight;
    const banner = this.#banner?.getBoundingClientRect();
    const stage = this.#banner?.querySelector('.sn-home-f1-stage')?.getBoundingClientRect();
    if (!banner || !stage) return Math.round(height * share);
    const halfVisible = height - (stage.top - banner.top + stage.height / 2);
    return Math.round(Math.max(this.#endOffset() + 200, Math.min(height * share, halfVisible)));
  }

  /** End of the range: 12% from the top of the screen, or 16px under the header if that is lower. */
  #endOffset() {
    const header = parseFloat(getComputedStyle(document.body).getPropertyValue('--header-height')) || 0;
    return Math.round(Math.min(Math.max(window.innerHeight * 0.12, header + 16), window.innerHeight * 0.6));
  }

  /** Recorded at once, so an error halfway is cleaned up too. */
  #addLayer(name, parent) {
    if (!parent) return null;
    const layer = document.createElement('div');
    layer.className = `sn-f1-motion-layer sn-f1-motion-layer--${name}`;
    layer.setAttribute('aria-hidden', 'true');
    this.#layers.push(layer);
    parent.append(layer);
    return layer;
  }

  #createLayers(banner) {
    this.#removeLayers();
    const stage = banner.querySelector('.sn-home-f1-stage');
    const watermark = stage?.querySelector('.sn-home-f1-watermark') ?? null;
    const decorations = this.#splitDecorations(stage?.querySelector('.sn-home-f1-sparkles') ?? null);
    const backdrop = this.#addLayer('backdrop', banner.querySelector(':scope > .hero__container')); // static glow + waves
    const water = banner.querySelector('.sn-home-f1-waves') ? backdrop : null;

    const targets = {
      ...decorations,
      product: stage?.querySelector('.image-block__image') ?? null,
      arc: this.#addLayer('arc', stage?.querySelector('.sn-home-f1-arc') ?? null),
      waveBack: this.#addLayer('wave-back', water),
      waveFront: this.#addLayer('wave-front', water),
      tint: this.#addLayer('tint', water),
      watermark: watermark?.querySelector(':scope > .group-block-content') ?? null,
    };

    if (watermark && !watermark.hasAttribute('aria-hidden')) {
      watermark.setAttribute('aria-hidden', 'true'); // decorative "F1"
      this.#watermark = watermark;
    }
    banner.dataset.snMotion = 'ready';
    return targets;
  }

  /**
   * One small element per sparkle and bubble, where the static CSS paints it.
   * Read before the ready marker hides the originals.
   */
  #splitDecorations(parent) {
    const result = { bubbles: [], sparkles: [] };
    if (!parent) return result;
    const style = getComputedStyle(parent);
    const images = style.backgroundImage.split('url("').slice(1);
    const sizes = style.backgroundSize.split(',').map(parseFloat);
    const positions = style.backgroundPosition.split(',').map((pair) => pair.trim().split(' ').map(parseFloat));
    if (sizes.length !== images.length || positions.length !== images.length) throw new Error('decorations changed');

    images.forEach((image, index) => {
      const element = this.#addLayer('item', parent);
      const size = sizes[index];
      const [x, y] = positions[index].map((share) => `calc(${share}% - ${(share / 100) * size}px)`);
      Object.assign(element.style, {
        inset: `${y} auto auto ${x}`,
        width: `${size}px`,
        height: `${size}px`,
        backgroundSize: images.map((_, other) => (other === index ? '100% 100%' : '0 0')).join(),
      });
      result[/path/.test(image) ? 'sparkles' : 'bubbles'].push({ element, size });
    });
    return result;
  }

  #removeLayers() {
    this.#layers.forEach((layer) => layer.remove());
    this.#layers = [];
    this.#watermark?.removeAttribute('aria-hidden');
    this.#watermark = null;
    if (this.#banner) delete this.#banner.dataset.snMotion;
  }

  /** Late images or the side drawer can move the banner: recalculate, never while scrolling. */
  #watchLayout(signal) {
    const content = document.getElementById('MainContent');
    if (!content) return;
    let size = '';
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const next = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
      if (size && size !== next) this.#requestRefresh();
      size = next;
    });
    observer.observe(content);
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }

  #requestRefresh() {
    clearTimeout(this.#refreshTimer);
    this.#refreshTimer = window.setTimeout(() => this.#ScrollTrigger?.refresh(true), 250);
  }

  /** Theme Editor: recalculate, or rebuild if this banner was updated in place. */
  #watchEditor(signal) {
    const update = () => {
      if (!this.#media) return;
      const intact = this.#banner?.dataset.snMotion === 'ready' && this.#layers.every((layer) => layer.isConnected);
      if (intact) this.#requestRefresh();
      else this.#start();
    };
    for (const name of ['shopify:section:load', 'shopify:section:unload', 'shopify:section:reorder']) {
      document.addEventListener(name, () => requestAnimationFrame(() => !signal.aborted && update()), { signal });
    }
  }

  #fail(error) {
    this.#stop();
    console.warn('[sn-f1-motion] Static banner kept:', error instanceof Error ? error.message : error);
  }

  /** Safe to call at any time; returns the banner to its server-rendered state. */
  #stop() {
    this.#generation++;
    this.#life?.abort();
    this.#life = null;
    clearTimeout(this.#refreshTimer);
    try {
      this.#media?.revert(); // this banner's timeline and ScrollTrigger only
    } finally {
      this.#media = null;
      this.#ScrollTrigger = null;
      this.#removeLayers();
      this.#banner = null;
    }
  }
}

if (!customElements.get('sn-f1-motion')) customElements.define('sn-f1-motion', SnF1Motion);
