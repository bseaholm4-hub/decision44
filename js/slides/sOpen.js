import { Utils } from '../core/Utils.js';
/* ════════════════════════════════════════════════════════════
   OPENING TYPING (sOpen)
   Simple 2-step system: step 0 = show cursor, step 1 = type text.
   Nav is blocked while typing is in progress.
   ════════════════════════════════════════════════════════════ */
(() => {
  const line1El = document.getElementById('openTyped1');
  const line2El = document.getElementById('openTyped2');
  const line2Wrap = document.getElementById('openLine2');
  const cursor1 = document.getElementById('openCursor1');
  const cursor2 = document.getElementById('openCursor2');
  if (!line1El || !cursor1) return;

  const LINE1 = "The constraint was never the people. They\u2019re the smartest operators in the world.";
  const LINE2 = "What if their systems moved at the speed of thought?";
  const CHAR_MS = 45;
  const PAUSE_CHARS = new Set(['.', ',']);
  const PAUSE_MS = 200;

  let step = 0;   /* 0=cursor visible, 1=typing/typed */
  let typing = false;
  
  // Initialize with blinking cursor
  cursor1.classList.add('waiting');
  cursor2.classList.remove('waiting');
  cursor2.style.visibility = 'hidden';

  window._openTyping = () => typing;

  async function typeText(el, text) {
    for (let i = 0; i < text.length; i++) {
      if (step !== 1) return; // Abort if we retreated
      el.textContent += text[i];
      const delay = PAUSE_CHARS.has(text[i]) ? CHAR_MS + PAUSE_MS : CHAR_MS;
      await new Promise(r => setTimeout(r, delay));
    }
  }

  async function startTyping() {
    typing = true;
    cursor1.classList.remove('waiting'); // Stop blinking while typing
    cursor1.style.visibility = 'visible';
    
    await typeText(line1El, LINE1);
    
    if (step !== 1) return; // Abort check
    await new Promise(r => setTimeout(r, 1200));
    
    if (step !== 1) return; // Abort check
    line2Wrap.style.transition = 'opacity 0.5s ease';
    line2Wrap.style.opacity = '1';
    
    cursor1.style.visibility = 'hidden';
    cursor2.style.visibility = 'visible';
    cursor2.classList.remove('waiting');
    
    if (step !== 1) return; // Abort check
    await new Promise(r => setTimeout(r, 800));
    
    if (step !== 1) return; // Abort check
    await typeText(line2El, LINE2);
    
    if (step === 1) {
      typing = false;
      cursor2.classList.add('waiting'); // resume blinking at end
    }
  }

  function advance() {
    if (typing) return true; /* block nav while typing */
    if (step === 0) {
      step = 1;
      startTyping();
      return true;
    }
    /* step 1 + typing done → allow nav to next slide */
    return false;
  }

  function retreat() {
    if (step === 1) {
      step = 0;
      typing = false;
      line1El.textContent = '';
      line2El.textContent = '';
      line2Wrap.style.opacity = '0';
      line2Wrap.style.transition = '';
      cursor1.style.visibility = 'visible';
      cursor2.style.visibility = 'hidden';
      cursor1.classList.add('waiting');
      cursor2.classList.remove('waiting');
      return true;
    }
    return false;
  }

  function reset() {
    step = -1;
    typing = false;
    line1El.textContent = '';
    line2El.textContent = '';
    line2Wrap.style.opacity = '0';
    line2Wrap.style.transition = '';
    cursor1.style.visibility = 'hidden';
    cursor2.style.visibility = 'hidden';
  }

  window._openSteps = {
    advance,
    retreat,
    reset,
    isActive: () => step >= 0 && step < 1,
    isDone: () => step >= 1 && !typing,
    slideId: 'sOpen'
  };
})();

