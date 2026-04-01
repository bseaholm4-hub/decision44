/* ════════════════════════════════════════════════════════════
   SHARED UTILITIES
   Reusable helpers to eliminate duplication across animations.
   ════════════════════════════════════════════════════════════ */
export const Utils = {
  /** Read --bg once from CSS custom properties */
  BG: '#030306',
  BG_RGB: '3,3,6',
  BLUE_RGB: '0,114,236',
  CYAN_RGB: '0,212,255',

  /** Shared IntersectionObserver threshold for slide visibility */
  THRESHOLD: 0.45,

  /** Check prefers-reduced-motion */
  prefersReducedMotion() {
    return false; // Force stars to render regardless of OS motion settings
  },

  resizeCanvas(cv, ctx) {
    const r = cv.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    cv.width = r.width * dpr;
    cv.height = r.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width: r.width, height: r.height };
  },

  /** Debounced window resize binder */
  onResize(callback) {
    if (!this._resizeCallbacks) {
      this._resizeCallbacks = [];
      let timer;
      window.addEventListener('resize', () => {
        clearTimeout(timer);
        timer = setTimeout(() => this._resizeCallbacks.forEach(cb => cb()), 150);
      });
    }
    this._resizeCallbacks.push(callback);
  },

  /** Create an IntersectionObserver with standard slide threshold.
   *  Callbacks: onEnter(el), onLeave(el) */
  observeVisibility(el, { onEnter, onLeave, root, threshold } = {}) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting && e.intersectionRatio >= (threshold || Utils.THRESHOLD)) {
          if (onEnter) onEnter(e.target);
        } else {
          if (onLeave) onLeave(e.target);
        }
      });
    }, { root: root || null, threshold: threshold || Utils.THRESHOLD });
    obs.observe(el);
    return obs;
  }
};


