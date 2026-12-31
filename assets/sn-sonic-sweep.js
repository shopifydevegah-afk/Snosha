/**
 * Snosha: scroll motion for Why SNOSHA (blocks/sn-sonic-sweep.liquid). At 100% only the original section shows.
 * How it works: project plan, S13 motion.
 */
import { getScrollContainer, getIntersectionRoot, scrollContainerMediaQuery } from '@theme/scroll-container';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
const COMPACT = window.matchMedia('(max-width: 749px)');

const RING = 240; // drawn radius of a wave, px (dev1.css)
const HEAD = 0.45; // brush head centre, as a share of the brush length from its middle

/** Fills a timeline of length 1. Tiles: { x, y, h, image, copy } in section px. */
export function addSweep(gsap, timeline, { word, far, brush, near, scene }, tiles, { width, height, dir, compact }) {
  const move = (target, from, to, begin, end, ease = 'none', first = false) =>
    timeline.fromTo(target, from, { ...to, duration: end - begin, ease, immediateRender: first }, begin);

  /** A hoop: its far half passes behind the brush, its near half in front. */
  let used = 0;
  const wave = (at, length, x, y, radius, rotation) => {
    const pair = [far[used % far.length], near[used % far.length]];
    const size = radius / RING;
    const spot = { x, y, rotation }; // needed at both ends to scroll back correctly
    used++;
    move(pair, { ...spot, scaleX: size * 0.08, scaleY: size * 0.032 }, { ...spot, scaleX: size, scaleY: size * 0.4 }, at, at + length, 'sine.out');
    move(pair, { opacity: 0 }, { opacity: 0.9 }, at, at + length * 0.18);
    move(pair, { opacity: 0.9 }, { opacity: 0 }, at + length * 0.4, at + length, 'sine.in');
  };

  /** Lines are drawn, filled shapes grow, then the original image takes over. */
  const reveal = ({ image, copy }, at, length) => {
    const paths = [...copy.querySelectorAll('path')];
    const step = (length * 0.45) / Math.max(1, paths.length - 1);
    move(image, { opacity: 0.18 }, { opacity: 0 }, at, at + length * 0.5, 'none', true);
    paths.forEach((path, index) => {
      const begin = at + step * index;
      const end = begin + length * 0.55;
      const fill = path.getAttribute('fill');
      if (path.getAttribute('stroke')) {
        path.setAttribute('pathLength', '1');
        path.setAttribute('stroke-dasharray', '1.02 2');
        move(path, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0 }, begin, end, 'sine.inOut', true);
        if (fill && fill !== 'none') {
          const fillOpacity = Number(path.getAttribute('fill-opacity') ?? 1);
          move(path, { fillOpacity: 0 }, { fillOpacity }, begin + length * 0.25, end, 'none', true);
        }
      } else {
        move(path, { opacity: 0, scale: 0.2, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1 }, begin, end, 'back.out(2)', true);
      }
    });
    timeline.set(image, { opacity: 1 }, at + length).set(copy, { opacity: 0 }, at + length);
  };

  const rows = [];
  for (const tile of [...tiles].sort((a, b) => a.y - b.y)) {
    const row = rows.find(([first]) => Math.abs(first.y - tile.y) < tile.h / 2);
    if (row) row.push(tile);
    else rows.push([tile]);
  }

  // The brush crosses each icon row head first, every second row in the other direction.
  const length = compact ? 420 : Math.min(Math.max(width * 0.6, 700), 880);
  const share = 0.94 / rows.length;
  gsap.set([...far, ...near], { opacity: 0 });
  gsap.set(brush, { xPercent: -50, yPercent: -50, height: length });
  rows.forEach((row, index) => {
    const d = index % 2 ? -dir : dir;
    const along = (s) => (d > 0 ? s : width - s); // from the side where it comes in
    const begin = share * index;
    const end = begin + share;
    const { y } = row[0];
    const from = (compact ? 0.24 : 0.075) * width - length / 2;
    const to = compact ? width + length * 0.42 : width * 1.05;
    const tilt = compact ? 2 : 1.5;
    move(brush, { x: along(from), y, rotation: d * 90 - tilt, scale: 1.06 }, { x: along(to), y, rotation: d * 90 + tilt, scale: 0.98 }, begin, end, 'none', !index);
    if (index) move(brush, { opacity: 0 }, { opacity: 1 }, begin, begin + 0.04);
    move(brush, { opacity: 1 }, { opacity: 0 }, end - (compact ? 0.05 : 0.14), end);

    const waves = compact ? 3 : 6;
    const gap = share / (waves + (compact ? 0 : 1.2));
    for (let i = 0; i < waves; i++) {
      const at = begin + gap * (i + 0.3);
      const head = from + ((at - begin) / share) * (to - from) + length * HEAD;
      wave(at, Math.min(gap * (far.length - 0.1), 0.98 - at), along(Math.min(head, width * 0.94)), y, compact ? 230 : 430, d * 90);
    }

    // Behind the tiles, an icon lights up as the head arrives; in front (phones), as the handle uncovers it.
    const span = compact ? 0.17 : 0.24;
    for (const tile of row) {
      const centre = along(tile.x) + (compact ? length * 0.18 : -length * HEAD);
      const at = begin + ((centre - from) / (to - from)) * share - (compact ? 0 : 0.01);
      reveal(tile, Math.min(Math.max(at, 0.02), 0.94 - span), span);
    }
  });

  if (word) {
    gsap.set(word, { xPercent: -50, yPercent: -50, y: height / 2 });
    move(word, { x: width / 2 + dir * 130 }, { x: width / 2 - dir * 130 }, 0, 1, 'none', true);
    move(word, { opacity: 1 }, { opacity: 0 }, 0.74, 0.97, 'sine.inOut');
  }
  timeline.set(scene, { visibility: 'hidden' }, 0.985).set({}, {}, 1);
}

class SnSonicSweep extends HTMLElement {
  #generation = 0;
  #life = null;
  #section = null;
  #context = null;
  #assets = null;
  #added = [];
  #size = '';
  #timer = 0;

  connectedCallback() {
    this.#start();
  }

  disconnectedCallback() {
    this.#stop();
  }

  async #start() {
    this.#stop();
    const section = this.closest('.sn-home-why');
    if (!section || this.dataset.enabled !== 'true') return;

    const generation = this.#generation;
    const isCurrent = () => generation === this.#generation && this.isConnected;
    this.#section = section;
    this.#life = new AbortController();
    const { signal } = this.#life;
    for (const query of [REDUCED_MOTION, COMPACT, scrollContainerMediaQuery]) {
      query.addEventListener('change', () => this.#start(), { signal });
    }
    if (window.Shopify?.designMode) this.#watchEditor(signal);
    if (REDUCED_MOTION.matches) return;

    try {
      if (!(await this.#waitFor(true, '150% 0px', signal)) || !isCurrent()) return;
      const icons = [...section.querySelectorAll('.image-block--sn-fixed > img')];
      if (!icons.length) return;
      const { loadMotion } = await import(this.dataset.runtimeUrl ?? '');
      const brush = new Image();
      brush.alt = '';
      brush.src = (COMPACT.matches ? this.dataset.brushMobile : this.dataset.brushDesktop) ?? '';
      const [{ gsap, ScrollTrigger }, svgs] = await Promise.all([
        loadMotion({ gsap: this.dataset.gsapUrl ?? '', scrollTrigger: this.dataset.scrollTriggerUrl ?? '' }),
        Promise.all(icons.map((image) => this.#readIcon(image, signal))),
        brush.decode(),
      ]);
      if (!isCurrent()) return;
      // Loaded while on screen: stay static until it leaves, so nothing jumps.
      if (!(await this.#waitFor(false, '0px', signal)) || !isCurrent()) return;
      this.#assets = { gsap, ScrollTrigger, brush, icons, svgs };
      this.#build();
      this.#watchLayout(signal);
    } catch (error) {
      if (!isCurrent()) return; // outdated
      this.#stop();
      console.warn('[sn-sonic-sweep] Static section kept:', error instanceof Error ? error.message : error);
    }
  }

  /** The merchant's own icon file as markup, so its lines can be drawn. */
  async #readIcon(image, signal) {
    const response = await fetch(image.currentSrc || image.src, { signal });
    const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml').documentElement;
    if (!response.ok || svg.nodeName !== 'svg' || !svg.querySelector('path')) throw new Error('an icon is not a usable SVG');
    return svg;
  }

  /** True once the section is (or is not) near the screen; false when stopped. */
  #waitFor(inside, rootMargin, signal) {
    return new Promise((resolve) => {
      const observer = new IntersectionObserver(
        (entries) => entries[entries.length - 1]?.isIntersecting === inside && finish(true),
        { root: getIntersectionRoot(), rootMargin }
      );
      const finish = (result) => {
        observer.disconnect();
        resolve(result);
      };
      signal.addEventListener('abort', () => finish(false), { once: true });
      observer.observe(this.#section);
    });
  }

  #add(parent, name, element = document.createElement('div')) {
    element.className = `sn-sonic-${name}`;
    element.setAttribute('aria-hidden', 'true');
    parent.append(element);
    return element;
  }

  #build() {
    this.#clear();
    const section = this.#section;
    const { gsap, ScrollTrigger, brush, icons, svgs } = this.#assets;
    const compact = COMPACT.matches;
    const box = section.getBoundingClientRect();
    const wrapper = section.querySelector('.section-content-wrapper');
    const origin = wrapper.getBoundingClientRect();
    const tiles = icons.map((image, index) => {
      const block = image.parentElement;
      const { left, top, width, height } = (block.closest('.group-block') ?? block).getBoundingClientRect();
      const y = top + height / 2 - box.top;
      return { image, block, svg: svgs[index], h: height, x: left + width / 2 - box.left, y, bottom: y + height / 2 };
    });
    this.#size = this.#measure();

    // Inside the content layer, to pass between tiles and texts, but as large as the section.
    const scene = this.#add(wrapper, compact ? 'scene sn-sonic-scene--front' : 'scene');
    this.#added.push(scene);
    Object.assign(scene.style, { left: `${box.left - origin.left}px`, top: `${box.top - origin.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    const word = compact ? null : this.#add(scene, 'word');
    if (word) word.textContent = 'SNOSHA';
    const rings = (name) => Array.from({ length: compact ? 2 : 3 }, () => this.#add(scene, name));
    const parts = { scene, word, far: rings('ring'), brush: this.#add(scene, 'brush', brush), near: rings('ring sn-sonic-ring--near') };
    for (const tile of tiles) {
      tile.copy = this.#add(tile.block, 'icon');
      tile.copy.append(tile.svg.cloneNode(true));
      this.#added.push(tile.copy);
    }
    section.dataset.snSonic = 'ready';

    const header = () => parseFloat(getComputedStyle(document.body).getPropertyValue('--header-height')) || 0;
    // From the first icon row fully on screen to the heading under the header; longer on short screens.
    const start = () => Math.round(window.innerHeight - Math.min(...tiles.map(({ bottom }) => bottom)) - 12);
    const end = () => Math.round(Math.min(header() - 30, Math.max(start() - 400, header() - 150)));
    const wide = scrollContainerMediaQuery.matches;
    // As in sn-f1-motion.js: Horizon changes the scroll restoration at 990px.
    ScrollTrigger.clearScrollMemory(wide ? 'manual' : 'auto');
    this.#context = gsap.context(() => {
      const timeline = gsap.timeline({
        scrollTrigger: {
          id: `${this.dataset.sectionId}-sonic-sweep`,
          trigger: section,
          scroller: wide ? getScrollContainer() : window,
          start: () => `top ${start()}px`,
          end: () => `top ${end()}px`,
          scrub: 0.6,
          onToggle: ({ isActive }) => scene.classList.toggle('is-live', isActive),
        },
      });
      const dir = getComputedStyle(section).direction === 'rtl' ? -1 : 1;
      addSweep(gsap, timeline, parts, tiles, { width: box.width, height: box.height, dir, compact });
    });
  }

  #measure() {
    const { width, height } = this.#section.getBoundingClientRect();
    return `${Math.round(width)}x${Math.round(height)}`;
  }

  /** New section size: rebuild. Anything else: recalculate. */
  #watchLayout(signal) {
    const content = document.getElementById('MainContent');
    if (!content) return;
    const observer = new ResizeObserver(() => this.#update());
    observer.observe(content);
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }

  #update() {
    clearTimeout(this.#timer);
    this.#timer = window.setTimeout(() => {
      if (!this.#context) return;
      if (this.#size !== this.#measure()) this.#build();
      else this.#assets.ScrollTrigger.refresh(true);
    }, 250);
  }

  #watchEditor(signal) {
    const update = () => {
      if (signal.aborted || !this.#context) return;
      if (this.#added.every((element) => element.isConnected)) this.#update();
      else this.#start();
    };
    for (const name of ['shopify:section:load', 'shopify:section:unload', 'shopify:section:reorder']) {
      document.addEventListener(name, () => requestAnimationFrame(update), { signal });
    }
  }

  #clear() {
    this.#context?.revert(); // this section's timeline and ScrollTrigger only
    this.#context = null;
    this.#added.forEach((element) => element.remove());
    this.#added = [];
    this.#assets?.icons.forEach((image) => image.style.removeProperty('opacity')); // keeps the theme's own styles
    if (this.#section) delete this.#section.dataset.snSonic;
  }

  #stop() {
    this.#generation++;
    this.#life?.abort();
    this.#life = null;
    clearTimeout(this.#timer);
    this.#clear();
    this.#assets = null;
    this.#section = null;
  }
}

if (!customElements.get('sn-sonic-sweep')) customElements.define('sn-sonic-sweep', SnSonicSweep);
