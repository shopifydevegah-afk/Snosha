/**
 * Snosha — <sn-omnisend-teaser-slot> (blocks/sn-omnisend-teaser-slot.liquid).
 *
 * Moves Omnisend's ORIGINAL Back in Stock teaser wrapper
 * (.omnisend-form-<id>-rectangle-teaser, containing #omnisend-form-<id>-teaser-btn) from Omnisend's fixed
 * container into this slot under the product buy buttons.
 * - appendChild only: the same node (and Omnisend's listeners on it) moves; nothing is cloned or rewritten.
 * - Only the teaser wrapper moves; Omnisend's container, popup, overlay and scripts stay where they are.
 * - Late injection / re-creation by Omnisend: one body MutationObserver, batched per frame. It acts only when
 *   a teaser exists OUTSIDE the slot, so its own move does not re-trigger it (no loop).
 * - Section re-render / Theme Editor: on disconnect the wrapper is put back where Omnisend had it, so the
 *   next slot (or Omnisend) still finds it.
 * - Visibility: shown only when it holds the teaser AND the selected variant is unavailable. Variant changes
 *   come from the same product-select event the native product form listens to.
 */
import { StandardEvents } from '@shopify/events';

/** Where Omnisend had each teaser (shared by all slots, so a re-rendered slot keeps the real origin). */
/** @type {WeakMap<HTMLElement, { parent: Node | null, next: Node | null }>} */
const homes = new WeakMap();

class SnOmnisendTeaserSlot extends HTMLElement {
  /** @type {MutationObserver | null} */
  #observer = null;
  /** @type {AbortController | null} */
  #abort = null;
  #frame = 0;
  /** @type {HTMLElement | null} */
  #teaser = null;
  #available = false;

  connectedCallback() {
    this.#available = this.dataset.available === 'true';
    this.#abort = new AbortController();

    const section = this.closest('.shopify-section');
    section?.addEventListener(StandardEvents.productSelect, this.#onProductSelect, { signal: this.#abort.signal });

    this.#observer = new MutationObserver(() => this.#schedule());
    this.#observer.observe(document.body, { childList: true, subtree: true });

    this.#adopt();
  }

  disconnectedCallback() {
    this.#observer?.disconnect();
    this.#observer = null;
    this.#abort?.abort();
    this.#abort = null;
    cancelAnimationFrame(this.#frame);
    this.#returnHome();
  }

  get #wrapperSelector() {
    const id = this.dataset.formId;
    return id ? `.omnisend-form-${CSS.escape(id)}-rectangle-teaser` : '';
  }

  #schedule() {
    if (this.#frame) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      this.#adopt();
    });
  }

  /** Move the current Omnisend teaser wrapper into the slot (only when one exists outside it). */
  #adopt() {
    const selector = this.#wrapperSelector;
    if (!selector) return this.#sync();

    // The current teaser: the newest one Omnisend has outside this slot
    const outside = Array.from(document.querySelectorAll(selector)).filter((el) => !this.contains(el));
    const teaser = /** @type {HTMLElement | undefined} */ (outside.at(-1));

    if (teaser && teaser.querySelector(`#omnisend-form-${CSS.escape(this.dataset.formId ?? '')}-teaser-btn`)) {
      // Omnisend re-created its teaser: the old moved node is stale, drop it from the slot.
      if (this.#teaser && this.#teaser !== teaser) this.#teaser.remove();

      // Remember Omnisend's own place once (not another slot's, when a re-rendered slot takes it over)
      if (!teaser.parentElement?.closest('sn-omnisend-teaser-slot')) {
        homes.set(teaser, { parent: teaser.parentNode, next: teaser.nextSibling });
      }
      this.#teaser = teaser;
      this.appendChild(teaser);
    } else if (this.#teaser && !this.contains(this.#teaser)) {
      // Omnisend removed it (or moved it back): forget it
      this.#teaser = null;
    }

    this.#sync();
  }

  /** Put the teaser back where Omnisend had it (used when this slot is removed). */
  #returnHome() {
    const teaser = this.#teaser;
    this.#teaser = null;
    if (!teaser || !this.contains(teaser)) return;

    const home = homes.get(teaser);
    const parent = home?.parent;
    if (parent && parent.isConnected) {
      const next = home.next && home.next.parentNode === parent ? home.next : null;
      parent.insertBefore(teaser, next);
    } else {
      document.body.appendChild(teaser);
    }
  }

  /** @param {Event & { promise?: Promise<any> }} event */
  #onProductSelect = async (event) => {
    try {
      const result = await event.promise;
      const resource = result?.detail?.resource;
      this.#available = Boolean(resource && resource.available);
    } catch {
      return; // aborted selection: a newer one follows
    }
    this.#sync();
  };

  #sync() {
    const hasTeaser = Boolean(this.#teaser && this.contains(this.#teaser));
    this.hidden = !hasTeaser || this.#available;
  }
}

if (!customElements.get('sn-omnisend-teaser-slot')) {
  customElements.define('sn-omnisend-teaser-slot', SnOmnisendTeaserSlot);
}
