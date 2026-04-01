import { Utils } from '../core/Utils.js';
/* ════════════════════════════════════════════════════════════
   THREE DISTANCES — STEP SYSTEM (s6)
   Step 0: Overview — all rows equal, lines animate in, footer visible
   Step 1: Truth highlighted + annotation, others dimmed
   Step 2: Decision highlighted + annotation, others dimmed
   Step 3: Action highlighted + enhanced + annotation, others dimmed
   Step 4: AI collapses all three — canvas collapses, statement shown
   Step 5: Lines merge — labels fade, three lines converge into one
   Step 6: Ratio — merged line morphs to ratio bar, 2%→80% count-up
   ════════════════════════════════════════════════════════════ */
(function() {
  const slide = document.getElementById('s6');
  const container = document.getElementById('distancesContainer');
  if (!slide || !container) return;

  const rows = [...container.querySelectorAll('.dist-row')];
  const annotations = [...container.querySelectorAll('.dist-annotation')];
  const lineGroup = container.querySelector('.dist-line-group');
  const header = container.querySelector('.dist-header');
  const footer = container.querySelector('.dist-footer');
  const mergeBeam = document.getElementById('distMergeBeam');
  const ratioCounter = document.getElementById('distRatioCounter');
  const distCanvas = document.getElementById('distCanvas');
  const TOTAL = 6; // 0=overview, 1=truth, 2=decision, 3=action, 4=collapse+merge, 5=ratio+trust
  let step = -1;
  let convergeTimer = 0;
  let ratioRafId = 0;
  let ratioRunning = false;
  let ratioStartTime = 0;

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  const trustDot = document.getElementById('distTrustDot');

  function startRatioCount() {
    if (!ratioCounter) return;
    ratioCounter.textContent = '2%';
    ratioCounter.classList.remove('counting', 'done');
    ratioCounter.style.left = '0%';
    /* Reset trust dot to left */
    if (trustDot) { trustDot.style.transition = 'none'; trustDot.style.left = '0%'; }
    ratioRunning = true;
    ratioStartTime = performance.now() + 600;
    /* Kick off trust dot + counter slide after brief settle */
    setTimeout(() => {
      if (trustDot) { trustDot.style.transition = 'left 3s cubic-bezier(.4,0,.2,1)'; trustDot.style.left = '80%'; }
      if (ratioCounter) { ratioCounter.style.transition = 'left 3s cubic-bezier(.4,0,.2,1),opacity .6s ease,color .6s ease,filter .6s ease'; ratioCounter.style.left = '80%'; }
    }, 700);
    ratioRafId = requestAnimationFrame(animateRatio);
  }

  function animateRatio() {
    if (!ratioRunning) return;
    const elapsed = performance.now() - ratioStartTime;
    const progress = Math.min(elapsed / 3000, 1);
    const eased = easeInOutCubic(progress);
    const value = Math.round(2 + 78 * eased);

    ratioCounter.textContent = value + '%';

    if (progress > 0.02 && !ratioCounter.classList.contains('counting')) {
      ratioCounter.classList.add('counting');
    }
    if (progress >= 1) {
      ratioRunning = false;
      ratioCounter.classList.remove('counting');
      ratioCounter.classList.add('done');
      return;
    }
    ratioRafId = requestAnimationFrame(animateRatio);
  }

  function stopRatioCount() {
    ratioRunning = false;
    cancelAnimationFrame(ratioRafId);
    if (ratioCounter) {
      ratioCounter.textContent = '2%';
      ratioCounter.classList.remove('counting', 'done');
      ratioCounter.style.left = '0%';
      ratioCounter.style.transition = 'none';
    }
    if (trustDot) { trustDot.style.transition = 'none'; trustDot.style.left = '0%'; }
  }

  function updateDist() {
    /* Reset trust mode for non-ratio steps */
    if (step !== 5) {
      if (mergeBeam) mergeBeam.classList.remove('trust-mode');
      stopRatioCount();
    }

    if (step === 0) {
      /* Overview: all rows visible, no annotations, footer visible */
      rows.forEach(row => {
        row.classList.remove('dim', 'enhanced', 'converge', 'merged');
        const ann = row.querySelector('.dist-annotation');
        if (ann) ann.classList.remove('show');
      });
      if (lineGroup) lineGroup.classList.remove('converge');
      if (header) header.classList.remove('converge');
      if (footer) footer.classList.remove('hide');
      if (mergeBeam) mergeBeam.classList.remove('active');
      const mapFooter = document.getElementById('distMapFooter');
      if (mapFooter) mapFooter.classList.remove('show');
      if (distCanvas) { distCanvas.classList.remove('fadeout'); distCanvas.classList.add('active'); }
    } else if (step >= 1 && step <= 3) {
      /* Highlight one row, dim others */
      const heroIdx = step - 1;
      rows.forEach((row, i) => {
        row.classList.remove('converge', 'merged');
        const isHero = i === heroIdx;
        row.classList.toggle('dim', !isHero);
        row.classList.toggle('enhanced', isHero && i === 2);
        const ann = row.querySelector('.dist-annotation');
        if (ann) ann.classList.toggle('show', isHero);
      });
      if (lineGroup) lineGroup.classList.remove('converge');
      if (header) header.classList.remove('converge');
      if (footer) footer.classList.toggle('hide', true);
      if (mergeBeam) mergeBeam.classList.remove('active');
      const mf = document.getElementById('distMapFooter');
      if (mf) mf.classList.remove('show');
      if (distCanvas) { distCanvas.classList.remove('fadeout'); distCanvas.classList.add('active'); }
    }
  }

  const s6Aurora = document.getElementById('s6Aurora');

  function startCollapse() {
    /* Step 4: AI collapses all three — lines merge, canvas collapses to dot, aurora absorbed */
    /* Show statement */
    const mapFooter = document.getElementById('distMapFooter');
    if (mapFooter) mapFooter.classList.add('show');

    /* Converge lines into one beam */
    rows.forEach(row => {
      row.classList.remove('dim', 'enhanced');
      row.classList.add('converge');
      const ann = row.querySelector('.dist-annotation');
      if (ann) ann.classList.remove('show');
    });
    if (lineGroup) lineGroup.classList.add('converge');
    if (header) header.classList.add('converge');
    if (footer) footer.classList.add('hide');

    /* Absorb aurora clouds into the collapsing dot */
    if (s6Aurora) s6Aurora.classList.add('absorb');

    /* After lines converge, fade them and show merge beam */
    convergeTimer = setTimeout(() => {
      rows.forEach(row => row.classList.add('merged'));
      if (mergeBeam) mergeBeam.classList.add('active');
    }, 700);
  }

  function undoCollapse() {
    clearTimeout(convergeTimer);
    convergeTimer = 0;
    rows.forEach(row => row.classList.remove('converge', 'merged'));
    if (lineGroup) lineGroup.classList.remove('converge');
    if (header) header.classList.remove('converge');
    if (mergeBeam) mergeBeam.classList.remove('active');
    if (distCanvas) { distCanvas.classList.remove('fadeout'); distCanvas.classList.add('active'); }
    if (s6Aurora) s6Aurora.classList.remove('absorb');
    const mapFooter = document.getElementById('distMapFooter');
    if (mapFooter) mapFooter.classList.remove('show');
  }

  function startRatio() {
    /* Step 5: Merge beam morphs into trust dial */
    rows.forEach(row => row.classList.add('merged'));
    if (lineGroup) lineGroup.classList.add('converge');
    if (header) header.classList.add('converge');
    if (footer) footer.classList.add('hide');
    if (distCanvas) { distCanvas.classList.add('fadeout'); }
    if (s6Aurora) s6Aurora.classList.add('absorb');
    const mapFooter = document.getElementById('distMapFooter');
    if (mapFooter) mapFooter.classList.remove('show');

    /* Beam stays active and transitions to trust dial mode */
    if (mergeBeam) {
      mergeBeam.classList.add('active');
      /* Small delay so the glow→track transition is visible */
      setTimeout(() => { mergeBeam.classList.add('trust-mode'); }, 100);
    }
    startRatioCount();
  }

  function undoRatio() {
    stopRatioCount();
    /* Remove trust mode, keep beam as glowing beam for step 4 */
    if (mergeBeam) {
      mergeBeam.classList.remove('trust-mode');
      mergeBeam.classList.add('active');
    }
  }

  function advance() {
    if (step >= TOTAL - 1) return false;
    step++;
    if (step === 4) {
      startCollapse();
    } else if (step === 5) {
      startRatio();
    } else {
      updateDist();
    }
    return true;
  }

  function retreat() {
    if (step <= 0) return false;
    if (step === 5) { undoRatio(); step--; return true; }
    if (step === 4) { undoCollapse(); }
    step--;
    updateDist();
    return true;
  }

  function reset() {
    clearTimeout(convergeTimer);
    convergeTimer = 0;
    stopRatioCount();
    step = -1;
    rows.forEach(r => r.classList.remove('dim', 'enhanced', 'converge', 'merged'));
    annotations.forEach(a => a.classList.remove('show'));
    if (lineGroup) lineGroup.classList.remove('converge');
    if (header) header.classList.remove('converge');
    if (footer) footer.classList.remove('hide');
    if (mergeBeam) { mergeBeam.classList.remove('active', 'trust-mode'); }
    const mapFooter = document.getElementById('distMapFooter');
    if (mapFooter) mapFooter.classList.remove('show');
    if (distCanvas) { distCanvas.classList.remove('fadeout'); distCanvas.classList.add('active'); }
    if (s6Aurora) s6Aurora.classList.remove('absorb');
  }

  window._distanceSteps = {
    advance, retreat, reset,
    getStep: () => step,
    isActive: () => step >= 0 && step < TOTAL - 1,
    isDone: () => step >= TOTAL - 1,
    slideId: 's6'
  };

  Utils.observeVisibility(slide, {
    onEnter: () => {
      if (step === -1) step = 0;
    },
    onLeave: () => { reset(); }
  });
})();

