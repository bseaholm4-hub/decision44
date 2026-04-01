import { Utils } from './Utils.js';
export default class StarField {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} config
   * @param {number}   config.count         — Total star count
   * @param {number[]} config.layerWeights  — [far%, mid%] thresholds (e.g. [0.6, 0.82])
   * @param {number[][]} config.sizeRanges  — [[min,range], ...] per layer
   * @param {number[][]} config.alphaRanges — [[min,range], ...] per layer
   * @param {number[][]} config.driftRanges — [[dxBase,dxRange,dyBase,dyRange], ...] per layer
   * @param {boolean}  config.enableGlow    — Draw glow halos on mid+close stars
   * @param {boolean}  config.enableSpikes  — Draw cross-spikes on brightest stars
   * @param {boolean}  config.clearFull     — Use full clear vs. transparent (for overlays)
   */
  constructor(canvas, config) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.cfg = config;
    this.stars = [];
    this.W = 0;
    this.H = 0;
    this.running = false;
    this._rafId = 0;
    this._boundDraw = this._draw.bind(this);
    this._init();
    this.mode = 'ambient';
    this._constellationLines = [];
    this._chaosVelocities = [];
    Utils.onResize(() => this._init());
    Utils.observeVisibility(canvas, {
      onEnter: () => { this.running = true; this._draw(); },
      onLeave: () => { this.running = false; cancelAnimationFrame(this._rafId); }
    });
  }

  _init() {
    const oldW = this.W, oldH = this.H;
    const { width, height } = Utils.resizeCanvas(this.cv, this.ctx);
    this.W = width; this.H = height;
    if (this.stars.length && oldW > 0 && oldH > 0) {
      /* Scale existing positions to new dimensions — avoids pop on resize/rotate */
      const sx = width / oldW, sy = height / oldH;
      for (const s of this.stars) { s.x *= sx; s.y *= sy; }
    } else {
      this.stars = [];
      for (let i = 0; i < this.cfg.count; i++) this.stars.push(this._makeStar());
    }
  }

  _makeStar() {
    const rnd = Math.random();
    const [farThresh, midThresh] = this.cfg.layerWeights;
    const layer = rnd < farThresh ? 0 : rnd < midThresh ? 1 : 2;
    const [sMin, sRange] = this.cfg.sizeRanges[layer];
    const [aMin, aRange] = this.cfg.alphaRanges[layer];
    const [dxB, dxR, dyB, dyR] = this.cfg.driftRanges[layer];
    const colorOpts = this._starColor();
    const lum = colorOpts.hue ? (colorOpts.hue < 60 ? 75 + layer * 4 : 82 + layer * 4) : 0;
    const colCache = colorOpts.hue ? 'hsl(' + colorOpts.hue + ',' + colorOpts.sat + '%,' + lum + '%)' : '#ffffff';

    return {
      ...colorOpts,
      colCache,
      x: Math.random() * this.W,
      y: Math.random() * this.H,
      layer,
      size: sMin + Math.random() * sRange,
      baseAlpha: aMin + Math.random() * aRange,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.3 + Math.random() * 1.5,
      dx: dxB - Math.random() * dxR,
      dy: dyB - Math.random() * dyR,
      /* Star color temperature — mimics real stellar classification:
         ~60% neutral white, ~15% warm (orange/amber), ~25% cool (blue-white/blue) */
    };
  }

  _starColor() {
    const r = Math.random();
    if (r < 0.58) return { hue: 0, sat: 0 };                           // white
    if (r < 0.68) return { hue: 30 + Math.random() * 15, sat: 60 + Math.random() * 30 };  // warm amber/orange
    if (r < 0.74) return { hue: 15 + Math.random() * 10, sat: 40 + Math.random() * 20 };  // pale gold
    if (r < 0.82) return { hue: 200 + Math.random() * 20, sat: 30 + Math.random() * 25 }; // blue-white
    if (r < 0.90) return { hue: 210 + Math.random() * 15, sat: 45 + Math.random() * 25 }; // cool blue
    if (r < 0.96) return { hue: 230 + Math.random() * 20, sat: 35 + Math.random() * 20 }; // deep blue
    return { hue: 10 + Math.random() * 10, sat: 70 + Math.random() * 20 };                // rare red-orange
  }

  _draw() {
    if (!this.running) return;
    const { ctx, W, H, stars, cfg } = this;

    if (cfg.clearFull) {
      ctx.fillStyle = Utils.BG;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.clearRect(0, 0, W, H);
    }

    const t = performance.now() * 0.001;

    for (const s of stars) {
      /* Mode-dependent drift and jitter */
      let driftMult = 1;
      let jitterX = 0, jitterY = 0;
      let alphaMult = 1;
      let sizeMult = 1;
      if (this.mode === 'chaos') {
        /* Pure signal blinking — absolute physical lock, simulating thousands of LEDs */
        driftMult = 0.01;
        jitterX = 0;
        jitterY = 0;
        
        /* Intersecting sine waves create complex on/off burst cadences per star */
        const speed = 3 + (s.phase % 3); // varied blink speeds
        const signal = Math.sin(t * speed + s.phase * 15) * Math.sin(t * speed * 0.7 + s.phase * 5);
        
        /* Hard thresholds represent digital On/Dim/Off states rather than smooth analog fades */
        if (signal > 0.6) {
          alphaMult = 1.8;   // Bright flash
          sizeMult = 1.4;
        } else if (signal > -0.2) {
          alphaMult = 0.3;   // Dim idle
          sizeMult = 0.8;
        } else {
          alphaMult = 0.05;  // Mostly deactivated
          sizeMult = 0.5;
        }
      } else if (this.mode === 'constellations') {
        driftMult = 0.05;
        alphaMult = 1.2;
      }

      s.x += s.dx * driftMult;
      s.y += s.dy * driftMult;
      if (s.x < -5) s.x = W + 5;
      if (s.x > W + 5) s.x = -5;
      if (s.y < -5) s.y = H + 5;
      if (s.y > H + 5) s.y = -5;

      const twinkleRange = this.mode === 'constellations' ? 0.15 : 0.4;
      const twinkle = (1 - twinkleRange) + twinkleRange * Math.sin(t * s.twinkleSpeed + s.phase);
      const alpha = s.baseAlpha * twinkle * alphaMult;
      const drawX = s.x + jitterX;
      const drawY = s.y + jitterY;

      ctx.beginPath();
      ctx.arc(drawX, drawY, s.size * sizeMult, 0, Math.PI * 2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.colCache;
      ctx.fill();
      ctx.globalAlpha = 1;

      /* Subtle glow — only on the brightest close stars, very tight radius */
      if (cfg.enableGlow && s.layer === 2 && alpha > 0.35) {
        const glowR = s.size * 2.2;
        const glowA = alpha * 0.04;
        ctx.beginPath();
        ctx.arc(drawX, drawY, glowR, 0, Math.PI * 2);
        ctx.globalAlpha = glowA;
        ctx.fillStyle = s.hue
          ? `hsl(${s.hue},${Math.min(s.sat + 10, 80)}%,88%)`
          : '#ffffff';
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      /* Diffraction spikes — only on the brightest stars, 4-point cross */
      if (cfg.enableSpikes && s.layer === 2 && s.size > 1.5 && alpha > 0.4) {
        const spikeLen = s.size * 6;
        ctx.globalAlpha = alpha * 0.08;
        ctx.strokeStyle = s.hue
          ? `hsl(${s.hue},${Math.min(s.sat, 40)}%,90%)`
          : '#ffffff';
        ctx.lineWidth = 0.4;
        ctx.beginPath(); ctx.moveTo(drawX - spikeLen, drawY); ctx.lineTo(drawX + spikeLen, drawY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(drawX, drawY - spikeLen); ctx.lineTo(drawX, drawY + spikeLen); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    /* Constellation lines + cluster glow */
    if (this.mode === 'constellations' && this._constellationLines.length) {
      const threshold = Math.min(W, H) * 0.12;

      /* Subtle glow behind the cluster */
      if (this._clusterCenter) {
        const cc = this._clusterCenter;
        const grd = ctx.createRadialGradient(cc.x, cc.y, 0, cc.x, cc.y, cc.r * 1.8);
        grd.addColorStop(0, 'rgba(0,114,236,0.06)');
        grd.addColorStop(0.5, 'rgba(0,180,255,0.02)');
        grd.addColorStop(1, 'transparent');
        ctx.fillStyle = grd;
        ctx.fillRect(cc.x - cc.r * 2, cc.y - cc.r * 2, cc.r * 4, cc.r * 4);
      }

      for (const line of this._constellationLines) {
        const s1 = stars[line.i], s2 = stars[line.j];
        /* Cluster connections are brighter and thicker */
        const baseAlpha = line.cluster ? 0.35 : 0.12;
        const lineAlpha = baseAlpha * (1 - line.dist / threshold);
        if (lineAlpha < 0.01) continue;
        ctx.lineWidth = line.cluster ? 0.8 : 0.5;
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(s2.x, s2.y);
        ctx.strokeStyle = `rgba(${Utils.CYAN_RGB},${lineAlpha})`;
        ctx.stroke();
      }
    }

    this._rafId = requestAnimationFrame(this._boundDraw);
  }

  setMode(newMode) {
    const prevMode = this.mode;
    this.mode = newMode;
    if (newMode === 'chaos') {
      /* Hero array density is naturally sufficient for static — no array duplication needed */
    } else if (prevMode === 'chaos') {
      /* Clean return safely handled */
    }
    if (newMode === 'constellations') {
      /* Seed a prominent cluster in the upper-right (~75%, 45%) —
         this becomes the zoom target for the s1→s6 transition.
         Shaped like a network: 1 hub + peripheral nodes with connections. */
      const clusterCx = this.W * 0.75, clusterCy = this.H * 0.45;
      const clusterR = Math.min(this.W, this.H) * 0.14;
      this._clusterCenter = { x: clusterCx, y: clusterCy, r: clusterR };
      this._clusterIndices = [];

      /* Hub star at center — brightest */
      const hubIdx = Math.floor(Math.random() * this.stars.length);
      this.stars[hubIdx].x = clusterCx;
      this.stars[hubIdx].y = clusterCy;
      this.stars[hubIdx].baseAlpha = 0.95;
      this.stars[hubIdx].size = 2.8;
      this._clusterIndices.push(hubIdx);

      /* 22 peripheral stars in organic elliptical scatter */
      const clusterCount = 23;
      const usedIdx = new Set([hubIdx]);
      for (let k = 1; k < clusterCount; k++) {
        const angle = (Math.PI * 2 / (clusterCount - 1)) * k + (Math.random() - 0.5) * 0.6;
        const dist = clusterR * (0.3 + Math.random() * 0.7);
        const stretch = this.W > this.H ? 1.15 : 1;
        let idx;
        do { idx = Math.floor(Math.random() * this.stars.length); } while (usedIdx.has(idx));
        usedIdx.add(idx);
        this.stars[idx].x = clusterCx + Math.cos(angle) * dist * stretch;
        this.stars[idx].y = clusterCy + Math.sin(angle) * dist;
        this.stars[idx].baseAlpha = 0.5 + Math.random() * 0.4;
        this.stars[idx].size = 1.2 + Math.random() * 1.0;
        this._clusterIndices.push(idx);
      }

      this._constellationLines = [];
      /* Wider threshold for more connections — especially within the cluster */
      const threshold = Math.min(this.W, this.H) * 0.12;
      for (let i = 0; i < this.stars.length; i++) {
        for (let j = i + 1; j < this.stars.length; j++) {
          const dx = this.stars[i].x - this.stars[j].x;
          const dy = this.stars[i].y - this.stars[j].y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < threshold) {
            /* Boost alpha for cluster-to-cluster connections */
            const inCluster = usedIdx.has(i) && usedIdx.has(j);
            this._constellationLines.push({ i, j, dist: d, cluster: inCluster });
          }
        }
      }
    }
  }
}

/* Star field presets — tune per-slide without duplicating code */
export const STAR_PRESETS = {
  hero: {
    count: 1100, layerWeights: [0.72, 0.91],
    sizeRanges:  [[0.3,0.3],[0.5,0.5],[1.0,0.9]],
    alphaRanges: [[0.12,0.2],[0.28,0.3],[0.5,0.45]],
    driftRanges: [[-0.015,0.02,-0.01,0.015],[-0.02,0.03,-0.015,0.02],[-0.03,0.04,-0.02,0.03]],
    enableGlow: true, enableSpikes: true, clearFull: true
  },
  ambient: {
    count: 250, layerWeights: [0.65, 0.88],
    sizeRanges:  [[0.3,0.4],[0.6,0.6],[1.0,0.8]],
    alphaRanges: [[0.08,0.12],[0.15,0.2],[0.25,0.25]],
    driftRanges: [[-0.01,0.012,-0.006,0.008],[-0.015,0.018,-0.01,0.012],[-0.02,0.024,-0.014,0.016]],
    enableGlow: true, enableSpikes: false, clearFull: false
  }
};

/* Ultra-wide: scale star density for 4.5:1 screens */
if (window.matchMedia('(min-aspect-ratio: 3/1)').matches) {
  STAR_PRESETS.hero.count    = Math.round(STAR_PRESETS.hero.count * 2.5);
  STAR_PRESETS.ambient.count = Math.round(STAR_PRESETS.ambient.count * 2.5);
}
