/* ════════════════════════════════════════════════════════════
   FULLSCREEN (with Safari vendor prefix support)
   ════════════════════════════════════════════════════════════ */
(function() {
  const fsPrompt = document.getElementById('fsPrompt');
  const docEl = document.documentElement;

  function requestFS() {
    const fn = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.msRequestFullscreen;
    if (fn) fn.call(docEl).catch(() => {});
  }
  function exitFS() {
    try {
      const fn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (fn) fn.call(document);
    } catch (_) { /* Safari vendor prefix may throw */ }
  }
  function isFS() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
  }

  function toggleFullscreen() {
    isFS() ? exitFS() : requestFS();
  }

  fsPrompt.addEventListener('click', requestFS);

  ['fullscreenchange','webkitfullscreenchange','MSFullscreenChange'].forEach(evt => {
    document.addEventListener(evt, () => {
      fsPrompt.classList.toggle('hidden', isFS());
    });
  });

  document.addEventListener('keydown', e => {
    if ((e.key === 'f' || e.key === 'F') && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      toggleFullscreen();
    }
  });
})();

