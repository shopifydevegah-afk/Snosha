// See blocks/sn-hero-assembly.liquid
import { SlideshowSelectEvent } from '@theme/events';

const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
const DESKTOP = matchMedia('(min-width: 990px)');
const MOUSE = matchMedia('(hover: hover) and (pointer: fine)');

const slowDown = (p) => 1 - (1 - p) ** 3;
const smooth = (p) => (1 - Math.cos(Math.PI * p)) / 2;
const overshoot = (by) => (p) => 1 + (p - 1) ** 2 * ((by + 1) * (p - 1) + by);

export const MODES = {
  desktop: {
    size: [749, 500],
    perspective: 1200,
    photo: [44.2, 31.7, 707.6],
    depth: { shadow: -110, box: -80, case: 10, cable: 80, brush: 60, heads: 110 },
    steps: [
      ['rings', 0, 0.9, slowDown, { scale: 0.45 }, 0.5],
      ['box', 0, 0.9, smooth, { x: 80, y: 6, z: -560, rotationX: 5, rotationY: -17 }, 0.16],
      ['brush', 0.3, 1, smooth, { x: -78, y: 30, z: -480, rotationY: 6, rotationZ: -5 }, 0.18],
      ['case', 0.7, 1, smooth, { x: 120, y: -44, z: -300, rotationY: -8, rotationZ: 4 }, 0.18],
      ['cable', 0.95, 0.75, slowDown, { x: 50, y: -46, scale: 0.55 }, 0.25],
      ['heads', 1, 0.55, slowDown, { y: -165, z: 320, rotationX: -6, rotationY: 8 }, 0.14, 0.09],
      ['shadow', 1.1, 0, slowDown, {}, 1.1],
      ['chips', 1.6, 0.5, overshoot(1.5), { y: 16, scale: 0 }, 0, 0.1],
    ],
  },
  mobile: {
    size: [342, 330],
    perspective: 900,
    photo: [22.4, 76.4, 338.3],
    depth: {},
    steps: [
      ['rings', 0, 0.6, slowDown, { scale: 0.6 }, 0.35],
      ['box', 0, 0.65, smooth, { x: 26, z: -330, rotationY: -10 }, 0.14],
      ['brush', 0.2, 0.65, smooth, { x: -22, y: 12, z: -260, rotationY: 4, rotationZ: -3 }, 0.14],
      ['case', 0.45, 0.65, smooth, { x: 26, y: -16, z: -190, rotationY: -5 }, 0.14],
      ['cable', 0.62, 0.48, slowDown, { x: 14, y: -18, scale: 0.65 }, 0.2],
      ['heads', 0.7, 0.6, slowDown, { y: -62, z: 170, rotationY: 4 }, 0.18],
      ['shadow', 0.75, 0, slowDown, {}, 0.6],
      ['chips', 1, 0.42, overshoot(1.4), { y: 8, scale: 0 }, 0, 0.055],
    ],
  },
};

export function tilt(x, y) {
  const lift = 2.7 * Math.max(0, y) + 4.3 * Math.max(0, -x) + 0.85 * Math.max(0, x);
  return { rotationX: -3 * y, rotationY: 5.2 * x, y: -lift, rings: -9 * x };
}

function keyframes({ x = 0, y = 0, z = 0, rotationX = 0, rotationY = 0, rotationZ = 0, scale = 1 }, ease) {
  return Array.from({ length: 31 }, (_, i) => {
    const k = 1 - ease(i / 30);
    return {
      transform: `translate3d(${x * k}px,${y * k}px,${z * k}px) rotate(${rotationZ * k}deg) rotateY(${rotationY * k}deg) rotateX(${rotationX * k}deg) scale(${1 + (scale - 1) * k})`,
    };
  });
}

const loaded = (signal) =>
  document.readyState === 'complete' ||
  new Promise((resolve) => window.addEventListener('load', resolve, { signal }));

let played = false;

class SnHeroAssembly extends HTMLElement {
  #life;
  #gsap;
  #stage;
  #photo;
  #scene;
  #pieces;
  #timeline;
  #pose;
  #opening;
  #active;
  #mode;

  connectedCallback() {
    if (!this.#life) this.#start();
  }

  disconnectedCallback() {
    queueMicrotask(() => this.isConnected || this.#stop());
  }

  get #approved() {
    return this.#photo?.src.includes(`/${this.dataset.photoFile}`);
  }

  #start() {
    this.#stop();
    const slideshow = this.closest('slideshow-component');
    this.#mode = DESKTOP.matches ? 'desktop' : 'mobile';
    this.#stage = this.closest('.sn-home-hero-stage');
    this.#photo = this.#stage?.querySelector('.image-block__image');
    if (this.dataset.enabled !== 'true' || !slideshow || !this.#approved || !CSS.supports('scale: 1')) return;

    this.#life = new AbortController();
    const { signal } = this.#life;
    const restart = () => this.#start();
    REDUCED_MOTION.addEventListener('change', restart, { signal });
    if (REDUCED_MOTION.matches) return;
    DESKTOP.addEventListener('change', restart, { signal });
    const prepare = () => this.#prepare(signal);
    this.#opening = 'snWait' in this.#stage.dataset;
    if (this.#opening) prepare();
    else slideshow.addEventListener(SlideshowSelectEvent.eventName, prepare, { signal, once: true });
  }

  async #prepare(signal) {
    try {
      if (!this.#opening) await loaded(signal);
      const layers = await Promise.all(
        this.dataset[this.#mode].split(',').map(async (entry) => {
          const layer = entry.split('|');
          const image = Object.assign(new Image(), { decoding: 'sync', fetchPriority: 'low', src: layer.pop() });
          await image.decode();
          const [name, , , width, height] = layer;
          const shape = (image.naturalWidth * height) / image.naturalHeight / width;
          if (!image.src.includes(`-${name}.webp`) || Math.round(shape * 9) !== 9) throw name;
          return [image, ...layer];
        })
      );
      if (layers.length !== 11) throw 'layers';
      if (signal.aborted) return;
      this.#build(layers);
      this.#watch(signal);
    } catch (error) {
      if (!signal.aborted) {
        this.#stop();
        console.warn('[sn-hero-assembly] Hero photo kept:', error);
      }
    }
  }

  #build(layers) {
    const { size, perspective, photo, depth } = MODES[this.#mode];
    const scale = photo[2] / 1537;
    const start = (chip) => /float--\w+-start/.test(chip.className);
    const pieces = {
      rings: this.#stage,
      heads: [],
      chips: [...this.#stage.querySelectorAll('.sn-home-hero-chip')].sort((a, b) => start(b) - start(a)),
    };
    const [scene, world, ...holders] = [0, 0, ...layers].map(() => document.createElement('div'));
    scene.className = 'sn-assembly';
    scene.ariaHidden = 'true';
    scene.style.cssText = `width:${size[0]}px;height:${size[1]}px;perspective:${perspective}px`;
    layers.forEach(([image, name, x, y, width, height], i) => {
      const group = name.startsWith('head') ? 'heads' : name;
      image.style.cssText = `left:${photo[0] + x * scale}px;top:${photo[1] + y * scale}px;width:${width * scale}px;height:${height * scale}px`;
      const z = depth[group] ?? 0;
      holders[i].style.transform = `translateZ(${z}px) scale(${1 - z / perspective})`;
      holders[i].append(image);
      if (group === 'heads') pieces.heads.push(image);
      else pieces[name] = image;
    });
    world.append(...holders);
    scene.append(world);
    this.#photo.closest('.image-block').after(scene);
    this.#scene = scene;
    this.#pieces = pieces;
    this.#pose = tilt(0, 0);
  }

  #place() {
    const [x, y, width] = MODES[this.#mode].photo;
    const box = this.#photo.getBoundingClientRect();
    const origin = this.#scene.parentElement.getBoundingClientRect();
    const scale = box.width / width;
    const align = parseFloat(getComputedStyle(this.#photo).objectPosition.split(' ')[1]) / 100;
    const top = box.top - origin.top + (box.height - (box.width * 1023) / 1537) * align;
    Object.assign(this.#scene.style, {
      left: `${box.left - origin.left - x * scale}px`,
      top: `${top - y * scale}px`,
      scale,
    });
  }

  #watch(signal) {
    const resize = new ResizeObserver(() => this.#place());
    resize.observe(this.#photo);
    const view = new IntersectionObserver(
      (entries) => {
        const { boundingClientRect: all, intersectionRect: seen } = entries.at(-1);
        this.#seen(seen.width / all.width, seen.height / all.height);
      },
      { threshold: Array.from({ length: 21 }, (_, step) => step / 20) }
    );
    view.observe(this.#stage);
    signal.addEventListener('abort', () => [resize, view].forEach((observer) => observer.disconnect()));
    if (DESKTOP.matches && MOUSE.matches) this.#followMouse(signal).catch(console.warn);
  }

  #seen(across, down) {
    const opening = this.#opening && getComputedStyle(this.parentElement).opacity === '0';
    this.#opening = false;
    if (opening) this.#arm();
    delete this.#stage.dataset.snWait;
    const timeline = this.#timeline;
    this.#active = across >= 0.5 && down > 0;
    if (!across || !down) {
      this.#rest();
      this.#arm();
    } else if (!this.#active) {
      timeline ? this.#all('pause') : this.#lean(0, 0);
    } else if ((timeline && played) || down >= 0.5) {
      if (timeline) played = true;
      this.#all('play');
      if (opening) this.closest('slideshow-component').resume?.();
    } else if (timeline) {
      this.#rest();
    }
  }

  #arm() {
    if (played || !this.#approved) return;
    this.#place();
    this.#timeline = MODES[this.#mode].steps.flatMap(([name, start, duration, ease, from, fade, stagger = 0]) =>
      [this.#pieces[name]].flat().flatMap((piece, i) => {
        const run = (frames, seconds) =>
          piece.animate(frames, {
            delay: (start + i * stagger) * 1000,
            duration: seconds * 1000,
            fill: 'both',
            pseudoElement: name === 'rings' ? '::after' : null,
          });
        return [run(keyframes(from, ease), duration), ...(fade ? [run({ opacity: [0, 1] }, fade)] : [])];
      })
    );
    this.#all('pause');
    const end = () => this.#rest();
    Promise.all(this.#timeline.map(({ finished }) => finished)).then(
      () => this.#photo.decode().then(end, end),
      () => {}
    );
    this.#stage.dataset.snAssembly = '';
  }

  #all(method) {
    this.#timeline?.forEach((animation) => animation[method]());
  }

  #turn(transform, x) {
    this.#scene.firstChild.style.transform = transform;
    this.#stage.style.setProperty('--sn-ring-x', x);
  }

  #rest() {
    if (this.#stage?.dataset.snAssembly == null) return;
    this.#gsap?.killTweensOf(this.#pose);
    this.#all('cancel');
    this.#timeline = null;
    this.#pose = tilt(0, 0);
    this.#turn('', 0);
    delete this.#stage.dataset.snAssembly;
  }

  async #followMouse(signal) {
    await loaded(signal);
    const { runtimeUrl, gsapUrl, scrollTriggerUrl } = this.dataset;
    const { loadMotion } = await import(runtimeUrl);
    this.#gsap = (await loadMotion({ gsap: gsapUrl, scrollTrigger: scrollTriggerUrl })).gsap;
    if (signal.aborted) return;
    const slide = this.closest('slideshow-slide');
    let area;
    let frame;
    let mouse;
    const forget = () => (area = null);
    const leave = () => {
      mouse = null;
      this.#lean(0, 0);
    };
    const move = (event) => {
      if (!played || event.pointerType !== 'mouse' || event.buttons) return;
      mouse = event;
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        if (!mouse || !this.#active) return;
        area ??= slide.getBoundingClientRect();
        this.#lean(
          ((mouse.clientX - area.left) / area.width) * 2 - 1,
          ((mouse.clientY - area.top) / area.height) * 2 - 1
        );
      });
    };
    slide.addEventListener('pointermove', move, { signal });
    slide.addEventListener('pointerleave', leave, { signal });
    slide.addEventListener('pointerdown', leave, { signal });
    window.addEventListener('resize', forget, { signal });
    document.addEventListener('scroll', forget, { signal, capture: true, passive: true });
  }

  #lean(x, y) {
    const neutral = !x && !y;
    const { dataset } = this.#stage;
    if (!this.#gsap || this.#timeline || !this.#approved || (neutral && dataset.snAssembly == null)) return;
    dataset.snAssembly = '';
    const pose = this.#pose;
    this.#gsap.to(pose, {
      ...tilt(x, y),
      duration: 0.7,
      ease: 'power3',
      overwrite: true,
      onUpdate: () => {
        this.#turn(
          `translateY(${pose.y}px) rotateY(${pose.rotationY}deg) rotateX(${pose.rotationX}deg)`,
          pose.rings
        );
      },
      onComplete: () => neutral && this.#rest(),
    });
  }

  #stop() {
    this.#life?.abort();
    delete this.#stage?.dataset.snWait;
    this.#rest();
    this.#scene?.remove();
    this.#life = this.#stage = this.#photo = this.#scene = this.#active = null;
  }
}

if (!customElements.get('sn-hero-assembly')) customElements.define('sn-hero-assembly', SnHeroAssembly);
