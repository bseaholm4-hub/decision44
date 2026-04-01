import { Utils } from '../core/Utils.js';
/* ════════════════════════════════════════════════════════════
   WARP HYPERSPACE (s1 entry)
   Radial star field flying toward viewer + year counter.
   Uses delta-time (not frame count) so speed is consistent
   across 60Hz, 120Hz, and 144Hz displays.
   ════════════════════════════════════════════════════════════ */
(function() {
  const slide = document.getElementById('s1');
  const overlay = document.getElementById('warpOverlay');
  const cv = document.getElementById('warpCanvas');
  const yearEl = document.getElementById('stepYear');
  if (!slide || !overlay || !cv || Utils.prefersReducedMotion()) {
    /* If reduced motion, immediately reveal content */
    if (slide) {
      const sc = slide.querySelector('.sc');
      const ft = slide.querySelector('.foot');
      if (sc) sc.classList.add('revealed');
      if (ft) ft.classList.add('revealed');
      if (overlay) overlay.classList.add('done');
    }
    return;
  }

  const ctx = cv.getContext('2d');
  const warpSc = slide.querySelector('.sc');
  const warpFt = slide.querySelector('.foot');
  let W, H, cX, cY, stars = [], playing = false, hasPlayed = false, warpRafId = 0;

  const DURATION_MS = 5300;     // Total warp duration in real time
  const FADE_START = 0.7;       // Start dimming at 70% through
  const STAR_COUNT = window.matchMedia('(min-aspect-ratio: 3/1)').matches ? 750 : 300;
  const YEAR_INTERVAL = DURATION_MS / 78; // ~68ms per year step (78 total stops)

  const years = [
    2026,2025,2024,2023,2022,2021,2020,2019,2018,2017,2016,2015,2014,2012,
    2010,2008,2005,2002,2000,1998,1995,1992,1990,1985,1980,1975,1970,1965,
    1960,1955,1950,1945,1940,1935,1930,1920,1910,1900,1890,1879,1870,1860,
    1850,1830,1800,1780,1760,1740,1720,1700,1650,1600,1550,1500,1440,1400,
    1350,1300,1200,1100,1000,900,800,700,600,500,400,300,200,100,
    '0 AD','500 BC','1000 BC','2000 BC','3000 BC','5000 BC','7000 BC','~10,000 BC'
  ];

  let startTime = 0;

  function initStars() {
    ({ width: W, height: H } = Utils.resizeCanvas(cv, ctx));
    cX = W / 2; cY = H / 2;
    stars = [];
    for (let i = 0; i < STAR_COUNT; i++) {
      stars.push({
        angle: Math.random() * Math.PI * 2,
        dist: Math.random() * 0.01,
        speed: 0.002 + Math.random() * 0.006,
        size: 0.5 + Math.random() * 1.5,
        alpha: 0.3 + Math.random() * 0.7,
        hue: Math.random() > 0.8 ? 210 : 0
      });
    }
  }

  function revealContent() {
    if (warpSc) warpSc.classList.add('revealed');
    if (warpFt) warpFt.classList.add('revealed');
  }

  function resetContent() {
    if (warpSc) warpSc.classList.remove('revealed');
    if (warpFt) warpFt.classList.remove('revealed');
  }

  function draw(timestamp) {
    if (!playing) return;
    const elapsed = timestamp - startTime;
    const progress = Math.min(elapsed / DURATION_MS, 1); // 0→1 over DURATION_MS

    /* Fade phase calculations */
    const fadeProg = progress > FADE_START ? ((progress - FADE_START) / (1 - FADE_START)) : 0;
    const trailAlpha = 0.12 + fadeProg * 0.35;
    ctx.fillStyle = `rgba(${Utils.BG_RGB},${trailAlpha})`;
    ctx.fillRect(0, 0, W, H);

    const speedMult = 3 * (1 - progress * progress) + 0.1;
    const brightMult = 1 - fadeProg * fadeProg;

    for (const s of stars) {
      const prevDist = s.dist;
      s.dist += s.speed * speedMult;
      if (s.dist > 1.5) { s.dist = 0.01; s.angle = Math.random() * Math.PI * 2; }

      const maxR = Math.max(W, H) * 0.8;
      const r = s.dist * maxR;
      const prevR = prevDist * maxR;
      const px = cX + Math.cos(s.angle) * r;
      const py = cY + Math.sin(s.angle) * r;
      const ppx = cX + Math.cos(s.angle) * prevR;
      const ppy = cY + Math.sin(s.angle) * prevR;

      const a = Math.min(1, s.dist * 2) * s.alpha * brightMult;
      if (a < 0.01) continue;
      const col = s.hue ? `hsla(${s.hue},40%,80%,${a})` : `rgba(255,255,255,${a})`;

      const streakLen = Math.sqrt((px - ppx) ** 2 + (py - ppy) ** 2);
      if (streakLen > 1) {
        ctx.beginPath();
        ctx.strokeStyle = col;
        ctx.lineWidth = s.size * (0.5 + s.dist);
        ctx.moveTo(ppx, ppy);
        ctx.lineTo(px, py);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(px, py, s.size * (0.5 + s.dist * 0.8), 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    }

    /* Year counter — time-based index */
    const yi = Math.min(Math.floor(elapsed / YEAR_INTERVAL), years.length - 1);
    yearEl.textContent = years[yi];
    if (!yearEl.classList.contains('active')) yearEl.classList.add('active');

    /* Reveal "The Pattern" title early — starts CSS transition so it
       emerges through the fading warp streaks, not after them. */
    if (progress > 0.5) {
      revealContent();
    }

    /* Fade overlay canvas — start at 60% so title shows through */
    if (progress > 0.6 && !overlay.classList.contains('done')) {
      overlay.classList.add('done');
    }

    if (progress >= 1) {
      playing = false;
      /* Keep yearEl showing the final year — it stays as "~10,000 BC"
         until the auto-advance fires and the step system takes over */
      yearEl.style.opacity = '';
      if (!overlay.classList.contains('done')) overlay.classList.add('done');
      revealContent();
      return;
    }
    warpRafId = requestAnimationFrame(draw);
  }

  Utils.observeVisibility(slide, {
    onEnter: () => {
      if (hasPlayed) return;
      hasPlayed = true;
      playing = true;
      initStars();
      ctx.fillStyle = Utils.BG;
      ctx.fillRect(0, 0, W, H);
      startTime = performance.now();
      warpRafId = requestAnimationFrame(draw);
    },
    onLeave: () => {
      hasPlayed = false;
      playing = false;
      cancelAnimationFrame(warpRafId);
      overlay.classList.remove('done');
      yearEl.classList.remove('active');
      yearEl.textContent = '';
      yearEl.style.opacity = '';
      ctx.clearRect(0, 0, W, H);
      resetContent();
    }
  });
})();

