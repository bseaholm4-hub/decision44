import { Utils } from './core/Utils.js';
import StarField, { STAR_PRESETS } from './core/StarField.js';

import './core/Fullscreen.js';
import './slides/sOpen.js';
import './slides/s1_warp.js';
import './slides/s1_timeline.js';
import './slides/s6_distances.js';
import './slides/s6_network.js';
import './slides/s9_org.js';

/* ════════════════════════════════════════════════════════════
   NAVIGATION
   ════════════════════════════════════════════════════════════ */
(function() {
  const deck = document.getElementById('deck');
  const slides = [...document.querySelectorAll('.s')];
  const N = slides.length;
  const prog = document.getElementById('prog');
  const ctr = document.getElementById('ctr');
  const dotsEl = document.getElementById('dots');
  const LOCK_INSTANT_MS = 300;
  const LOCK_SMOOTH_MS = 700;
  const WHEEL_DEBOUNCE_MS = 450;
  const WHEEL_THRESHOLD = 10;
  const TOUCH_THRESHOLD = 50;

  slides.forEach((_, i) => {
    const b = document.createElement('button');
    b.className = 'dot' + (i === 0 ? ' on' : '');
    b.setAttribute('aria-label', `Go to slide ${i + 1}`);
    b.addEventListener('click', () => goTo(i));
    dotsEl.appendChild(b);
  });
  const dots = [...document.querySelectorAll('.dot')];
  let cur = 0, locked = false;

  function pad(n) { return String(n).padStart(2, '0'); }
  function update(i) {
    prog.style.width = ((i + 1) / N * 100) + '%';
    ctr.textContent = pad(i + 1) + ' / ' + pad(N);
    dots.forEach((d, j) => {
      d.classList.toggle('on', j === i);
      d.setAttribute('aria-current', j === i ? 'step' : 'false');
    });
  }

  /* Transitions that get a radial flash burst to bridge the cut */
  const flashPairs = new Set([]);
  const slideFlash = document.getElementById('slideFlash');

  function fireFlash() {
    if (!slideFlash) return;
    slideFlash.classList.remove('fade');
    slideFlash.classList.add('fire');
    /* Peak for one frame, then fade out */
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        slideFlash.classList.remove('fire');
        slideFlash.classList.add('fade');
      });
    });
  }

  function goTo(i, fromCur) {
    if (i < 0 || i >= N || locked) return;
    const from = fromCur !== undefined ? fromCur : cur;
    const key = from + '>' + i;
    const useInstant = false; // Legacy mode deprecated
    const transAttr = slides[from].dataset.transitionOut;
    const useCrunch = transAttr === 'crunch';
    const useZoom = transAttr === 'zoom';
    const useFlash = flashPairs.has(key);
    locked = true;
    cur = i;

    if (useCrunch) {
      /* Implode the text into a singularity, then burst into starfield */
      slides.forEach(s => io.unobserve(s));
      deck.style.scrollSnapType = 'none';

      slides[from].classList.add('crunch');

      setTimeout(() => {
        fireFlash();
        slides[from].classList.remove('vis', 'crunch');
        
        slides[i].scrollIntoView({ behavior: 'instant', block: 'start' });
        slides[i].classList.add('vis');
        
        setTimeout(() => {
          deck.style.scrollSnapType = '';
          slides.forEach(s => io.observe(s));
          update(i);
          locked = false;
        }, 800);
      }, 1200);

      return;

    } else if (useZoom) {
      /* Zoom-into-constellation transition: s1 zooms toward upper-right,
         s6 appears behind with delayed content reveal */

      /* Pause IntersectionObserver during zoom — Safari scroll-snap can
         trigger spurious intersection changes that steal focus from s6 */
      slides.forEach(s => io.unobserve(s));

      /* Temporarily disable scroll-snap so Safari doesn't fight us */
      deck.style.scrollSnapType = 'none';

      slides[i].classList.add('zoom-enter');
      slides[i].scrollIntoView({ behavior: 'instant', block: 'start' });
      setTimeout(() => slides[i].classList.add('vis'), 30);

      /* Hide overlays on s1 before zooming so only stars are visible */
      const zoomOverlays = slides[from].querySelectorAll('.step-overlay, .step-year, .sc, .foot');
      zoomOverlays.forEach(el => { el.style.transition = 'opacity 0.4s ease'; el.style.opacity = '0'; });

      /* Fix s1 in place and trigger the zoom dive */
      slides[from].style.position = 'fixed';
      slides[from].style.inset = '0';
      slides[from].style.zIndex = '999';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          slides[from].classList.add('zoom-dive');
        });
      });

      /* Clean up after zoom completes */
      setTimeout(() => {
        slides[from].classList.remove('vis', 'zoom-dive');
        slides[from].style.position = '';
        slides[from].style.inset = '';
        slides[from].style.zIndex = '';
        /* Restore overlay visibility for revisiting s1 */
        zoomOverlays.forEach(el => { el.style.transition = ''; el.style.opacity = ''; });
        slides[i].classList.remove('zoom-enter');
        /* Re-enable scroll-snap and IntersectionObserver */
        deck.style.scrollSnapType = '';
        slides.forEach(s => io.observe(s));
      }, 2000);

      update(i);
      setTimeout(() => { locked = false; }, 2000);
      return;

    } else if (useFlash) {
      /* Flash-bridged transition: fire flash first, swap slides at peak */
      fireFlash();
      setTimeout(() => {
        slides[from].classList.remove('vis');
        slides[i].scrollIntoView({ behavior: 'instant', block: 'start' });
        setTimeout(() => slides[i].classList.add('vis'), 30);
      }, 80);
    } else {
      slides[i].scrollIntoView({ behavior: useInstant ? 'instant' : 'smooth', block: 'start' });
      if (useInstant) {
        slides[from].classList.remove('vis');
        setTimeout(() => slides[i].classList.add('vis'), 50);
      }
    }

    update(i);
    setTimeout(() => { locked = false; }, useFlash ? 600 : useInstant ? LOCK_INSTANT_MS : LOCK_SMOOTH_MS);
  }

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting && e.intersectionRatio >= Utils.THRESHOLD) {
        e.target.classList.add('vis');
        e.target.removeAttribute('inert');
        cur = slides.indexOf(e.target);
        update(cur);
      } else {
        e.target.classList.remove('vis');
        e.target.setAttribute('inert', '');
      }
    });
  }, { root: deck, threshold: Utils.THRESHOLD });
  slides.forEach(s => io.observe(s));

  /**
   * Try to advance/retreat within a slide's internal steps first.
   * Returns true if the step was handled internally (no slide change needed).
   */
  /** Check all step systems — returns true if an internal step was consumed */
  function tryStepAdvance() {
    const systems = [window._openSteps, window._timelineSteps, window._distanceSteps];
    for (const sys of systems) {
      if (sys && cur === slides.indexOf(document.getElementById(sys.slideId))) {
        return sys.advance();
      }
    }
    return false;
  }
  function tryStepRetreat() {
    const systems = [window._openSteps, window._timelineSteps, window._distanceSteps];
    for (const sys of systems) {
      if (sys && cur === slides.indexOf(document.getElementById(sys.slideId))) {
        return sys.retreat();
      }
    }
    return false;
  }

  function navForward() {
    if (locked) return;
    if (!tryStepAdvance()) {
      goTo(cur + 1);
    }
  }
  function navBackward() {
    if (locked) return;
    if (!tryStepRetreat()) goTo(cur - 1);
  }

  /* Debounced wheel — reads deltaY immediately, debounces action */
  let isScrolling = false;
  deck.addEventListener('wheel', e => {
    e.preventDefault();
    if (locked || isScrolling) return;
    const dy = e.deltaY;
    isScrolling = true;
    setTimeout(() => { isScrolling = false; }, WHEEL_DEBOUNCE_MS);
    if (dy > WHEEL_THRESHOLD) navForward();
    else if (dy < -WHEEL_THRESHOLD) navBackward();
  }, { passive: false });

  /* Keyboard — only when not in a text input */
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (['ArrowDown','ArrowRight',' ','PageDown'].includes(e.key)) { e.preventDefault(); navForward(); }
    if (['ArrowUp','ArrowLeft','PageUp'].includes(e.key)) { e.preventDefault(); navBackward(); }
  });

  /* Touch — with touchmove prevention to avoid native elastic-bounce scroll fight */
  let ty = 0;
  deck.addEventListener('touchstart', e => { ty = e.changedTouches[0].screenY; }, { passive: true });
  deck.addEventListener('touchmove', e => { e.preventDefault(); }, { passive: false });
  deck.addEventListener('touchend', e => {
    const dy = e.changedTouches[0].screenY - ty;
    if (Math.abs(dy) > TOUCH_THRESHOLD) dy < 0 ? navForward() : navBackward();
  }, { passive: true });

  /* Expose navForward for subsystems that need to trigger slide advance (e.g. convergence auto-advance) */
  window._navForward = navForward;

  setTimeout(() => { slides[0].classList.add('vis'); update(0); }, 80);
})();


/* ════════════════════════════════════════════════════════════
   STAR FIELDS — Instantiate from shared StarField class
   ════════════════════════════════════════════════════════════ */
if (!Utils.prefersReducedMotion()) {
  /* s0: Hero deep-space star field */
  const heroCanvas = document.getElementById('starfield');
  if (heroCanvas) new StarField(heroCanvas, STAR_PRESETS.hero);

  /* s10 (CTA): Hero star field — bookends s0 */
  document.querySelectorAll('.cta-stars').forEach(cv => {
    new StarField(cv, STAR_PRESETS.hero);
  });

  document.querySelectorAll('#starfield2, .ambient-stars').forEach(cv => {
    const preset = cv.id === 'starfield2' ? STAR_PRESETS.hero : STAR_PRESETS.ambient;
    const sf = new StarField(cv, preset);
    if (cv.id === 'starfield2') window._s1StarField = sf;
  });
} else {
  /* Pause SMIL <animate> elements when reduced motion is preferred.
     CSS cannot control SMIL; we must remove them via JS. */
  document.querySelectorAll('animate').forEach(a => a.setAttribute('repeatCount', '0'));
}

