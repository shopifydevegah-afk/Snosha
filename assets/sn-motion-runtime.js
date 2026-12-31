/**
 * Snosha: loads GSAP and ScrollTrigger once, on demand (sn-f1-motion.js). A matching copy is reused; any other
 * version is a conflict and the caller stays static. To upgrade, replace both files and EXPECTED_VERSION together.
 */
const EXPECTED_VERSION = '3.15.1';
const TIMEOUT_MS = 10000;

/** One request per URL and page view; a failed one is not retried. */
const requests = new Map();

function requestScript(url) {
  let request = requests.get(url);
  if (!request) {
    request = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.async = false;
      script.dataset.snMotion = '';
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(new Error(`could not load ${url}`));
      };
      document.head.append(script);
    });
    requests.set(url, request);
  }
  return request;
}

function withTimeout(request, name) {
  let timer = 0;
  const timeout = new Promise((_, reject) => {
    timer = window.setTimeout(() => reject(new Error(`${name} timed out`)), TIMEOUT_MS);
  });
  return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
}

/** A GSAP file added by someone else that has not run yet: its version can't be checked. */
function foreignCorePending() {
  return Array.from(document.scripts).some(
    (script) => !('snMotion' in script.dataset) && /(^|\/)gsap(\.min)?\.js(\?|$)/i.test(script.src)
  );
}

async function ensureGlobal(name, url) {
  if (!window[name]) {
    if (!url) throw new Error(`${name} URL missing`);
    if (name === 'gsap' && foreignCorePending()) throw new Error('another GSAP copy is still loading');
    await withTimeout(requestScript(url), name);
  }
  const found = window[name];
  if (!found) throw new Error(`${name} did not initialise`);
  if (found.version !== EXPECTED_VERSION) {
    throw new Error(`${name} ${found.version ?? 'unknown version'} found, ${EXPECTED_VERSION} expected`);
  }
  return found;
}

export async function loadMotion(urls) {
  const gsap = await ensureGlobal('gsap', urls.gsap);
  const ScrollTrigger = await ensureGlobal('ScrollTrigger', urls.scrollTrigger);
  gsap.registerPlugin(ScrollTrigger);
  return { gsap, ScrollTrigger };
}
