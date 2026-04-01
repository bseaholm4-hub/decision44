import { Utils } from '../core/Utils.js';
/* ════════════════════════════════════════════════════════════
   TIMELINE — STEP-BY-STEP PROGRESSIVE REVEAL (s1)
   Each click warps in the next breakthrough. Previous nodes
   push further back into space. Navigation is intercepted:
   advances within s1 step through nodes before moving to s2.
   ════════════════════════════════════════════════════════════ */
(function() {
  const slide = document.getElementById('s1');
  const nodes = [...document.querySelectorAll('#timeline .tl-node')];
  const flash = document.getElementById('warpFlash');
  if (!slide || !nodes.length) return;

  const TOTAL_STEPS = nodes.length + 2; // 6 nodes + 2% + AI
  let step = -1; // -1 = no nodes revealed yet (warp is playing)

  const twoPercentOverlay = document.getElementById('twoPercentOverlay');
  const aiOverlay = document.getElementById('aiOverlay');
  const timelineEl = document.getElementById('timeline');
  const titleEl = slide.querySelector('.hero');
  const subEl = slide.querySelector('.sub');

  /* Depth config: scale and opacity per depth level (0=hero, 6=furthest) */
  const DEPTH = [
    { scale: 1.25, opacity: 1,    flex: 2.5 },   // hero — large, dominant, centered
    { scale: 0.82, opacity: 0.7,  flex: 0.8 },   // 1 back
    { scale: 0.65, opacity: 0.45, flex: 0.55 },   // 2 back
    { scale: 0.52, opacity: 0.3,  flex: 0.38 },   // 3 back
    { scale: 0.42, opacity: 0.2,  flex: 0.25 },   // 4 back
    { scale: 0.35, opacity: 0.12, flex: 0.18 },   // 5 back (furthest)
  ];

  const stepYearEl = document.getElementById('stepYear');
  const nodesContainer = document.querySelector('#timeline .tl-nodes');

  function updateNodes() {
    /* Build flex values and apply styles */
    const flexes = [];
    nodes.forEach((node, i) => {
      if (i > step) {
        node.classList.remove('visible', 'lit', 'deep', 'hero-active');
        node.style.transform = 'scale(0.3)';
        node.style.opacity = '0';
        node.style.flex = '0';
        flexes.push(0);
        return;
      }
      const depth = step - i;
      const d = DEPTH[Math.min(depth, DEPTH.length - 1)];
      node.classList.add('visible', 'lit');
      node.classList.toggle('deep', depth >= 2);
      node.classList.toggle('hero-active', depth === 0);
      node.style.transform = `scale(${d.scale})`;
      node.style.opacity = String(d.opacity);
      node.style.flex = String(d.flex);
      flexes.push(d.flex);
    });

    /* Center the hero node by shifting the container.
       Calculate where the hero's midpoint falls as a fraction of total flex,
       then translate so that point sits at 50% of the container width. */
    if (nodesContainer && step >= 0) {
      const totalFlex = flexes.reduce((a, b) => a + b, 0);
      if (totalFlex > 0) {
        const heroFlex = flexes[step] || 0;
        const flexBefore = flexes.slice(0, step).reduce((a, b) => a + b, 0);
        const heroCenter = (flexBefore + heroFlex / 2) / totalFlex; // 0–1
        const shiftPct = (0.5 - heroCenter) * 100;
        nodesContainer.style.transform = `translateX(${shiftPct}%)`;
      }
    } else if (nodesContainer) {
      nodesContainer.style.transform = '';
    }

    /* Update the dynamic year above "The Pattern" */
    if (stepYearEl) {
      if (step >= 0 && step < nodes.length) {
        const heroYear = nodes[step].querySelector('.tl-year');
        stepYearEl.textContent = heroYear ? heroYear.textContent : '';
        stepYearEl.classList.add('active');
      } else {
        stepYearEl.classList.remove('active');
        stepYearEl.textContent = '';
      }
    }

    /* Overlay steps (2% at step 6, AI at step 7) */
    const isOverlayStep = step >= nodes.length;

    if (isOverlayStep) {
      /* Fade out timeline, title, subtitle */
      if (timelineEl) timelineEl.style.cssText = 'opacity:0;transform:scale(0.8);pointer-events:none;';
      if (titleEl) titleEl.style.cssText = 'opacity:0;transform:translateY(-20px);transition:opacity .4s ease,transform .4s ease;';
      if (subEl) subEl.style.cssText = 'opacity:0;transform:translateY(-10px);transition:opacity .4s ease,transform .4s ease;';
      if (stepYearEl) { stepYearEl.classList.remove('active'); stepYearEl.textContent = ''; }
    } else {
      /* Restore timeline visibility */
      if (timelineEl) timelineEl.style.cssText = '';
      if (titleEl) titleEl.style.cssText = '';
      if (subEl) subEl.style.cssText = '';
    }

    /* 2% overlay (step 6 = nodes.length) */
    if (twoPercentOverlay) {
      twoPercentOverlay.classList.toggle('active', step === nodes.length);
    }
    /* AI overlay (step 7 = nodes.length + 1) */
    if (aiOverlay) {
      aiOverlay.classList.toggle('active', step === nodes.length + 1);
    }

    /* Star field modes */
    if (window._s1StarField) {
      if (step === nodes.length) {
        window._s1StarField.setMode('chaos');
      } else if (step === nodes.length + 1) {
        window._s1StarField.setMode('constellations');
      } else {
        window._s1StarField.setMode('ambient');
      }
    }

  }

  function flashWarp() {
    if (!flash) return;
    flash.classList.add('active');
    setTimeout(() => flash.classList.remove('active'), 250);
  }

  /** Advance one step. Returns true if handled, false if all steps done. */
  function advance() {
    if (step >= TOTAL_STEPS - 1) return false; // all done
    step++;
    flashWarp();
    updateNodes();
    return true;
  }

  /** Go back one step. Returns true if handled, false if at beginning. */
  function retreat() {
    if (step < 0) return false;
    step--;
    if (step < 0) {
      /* Reset all nodes to hidden */
      nodes.forEach(n => {
        n.classList.remove('visible', 'lit', 'deep', 'hero-active');
        n.style.transform = 'scale(0.3)';
        n.style.opacity = '0';
        n.style.flex = '0';
      });
      if (stepYearEl) { stepYearEl.classList.remove('active'); stepYearEl.textContent = ''; }
    } else {
      updateNodes();
    }
    return true;
  }

  function reset() {
    step = -1;
    nodes.forEach(n => {
      n.classList.remove('visible', 'lit', 'deep', 'hero-active');
      n.style.transform = '';
      n.style.opacity = '';
      n.style.flex = '';
    });
    if (nodesContainer) nodesContainer.style.transform = '';
    if (stepYearEl) { stepYearEl.classList.remove('active'); stepYearEl.textContent = ''; }
    /* Reset overlays and restore timeline/title/sub visibility */
    if (twoPercentOverlay) twoPercentOverlay.classList.remove('active');
    if (aiOverlay) aiOverlay.classList.remove('active');
    if (timelineEl) timelineEl.style.cssText = '';
    if (titleEl) titleEl.style.cssText = '';
    if (subEl) subEl.style.cssText = '';
    if (window._s1StarField) window._s1StarField.setMode('ambient');
  }

  /* Expose to navigation system */
  window._timelineSteps = { advance, retreat, reset, isActive: () => step >= 0 && step < TOTAL_STEPS - 1, isDone: () => step >= TOTAL_STEPS - 1, slideId: 's1' };

  /* After warp completes, auto-advance to first node (Agriculture).
     Any click/key/tap during the wait cancels the timer and jumps immediately. */
  let autoAdvanceTimer = 0;

  function cancelAutoAdvance() {
    if (!autoAdvanceTimer) return;
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = 0;
    if (step === -1) advance();
  }
  /* One-shot listeners — removed after first trigger or when leaving slide */
  const earlyTriggerEvents = ['click', 'keydown', 'touchend'];
  function addEarlyTrigger() {
    earlyTriggerEvents.forEach(evt => document.addEventListener(evt, cancelAutoAdvance, { once: true }));
  }
  function removeEarlyTrigger() {
    earlyTriggerEvents.forEach(evt => document.removeEventListener(evt, cancelAutoAdvance));
  }

  Utils.observeVisibility(slide, {
    onEnter: () => {
      if (step === -1) {
        autoAdvanceTimer = setTimeout(() => { autoAdvanceTimer = 0; if (step === -1) advance(); }, 3500);
        addEarlyTrigger();
      }
    },
    onLeave: () => { clearTimeout(autoAdvanceTimer); autoAdvanceTimer = 0; removeEarlyTrigger(); reset(); }
  });
})();

