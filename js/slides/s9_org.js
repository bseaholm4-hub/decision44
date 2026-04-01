import { Utils } from '../core/Utils.js';
/* ════════════════════════════════════════════════════════════
   ORG CHART (s9) — Hierarchical tree of human + AI agent nodes.
   Same visual language as the platform network: dots, lines,
   subtle glow. Humans are warm white, AI agents are blue/cyan.
   ════════════════════════════════════════════════════════════ */
(function() {
  const cv = document.getElementById('orgCanvas');
  const slide = document.getElementById('s9');
  if (!cv || !slide || Utils.prefersReducedMotion()) return;
  const ctx = cv.getContext('2d');
  let W, H, running = false, rafId = 0;
  const UW_ORG = window.matchMedia('(min-aspect-ratio: 3/1)').matches ? 1.5 : 1;

  /* Node types */
  const HUMAN = 'human';
  const AI = 'ai';

  /* Tree structure: [type, children[]] */
  const TREE = {
    type: HUMAN, children: [
      { type: HUMAN, children: [
        { type: HUMAN, children: [
          { type: HUMAN, children: [] },
          { type: AI, children: [] },
          { type: HUMAN, children: [] },
        ]},
        { type: AI, children: [
          { type: AI, children: [] },
          { type: AI, children: [] },
        ]},
      ]},
      { type: HUMAN, children: [
        { type: AI, children: [
          { type: AI, children: [] },
          { type: HUMAN, children: [] },
        ]},
        { type: HUMAN, children: [
          { type: HUMAN, children: [] },
          { type: AI, children: [] },
          { type: AI, children: [] },
        ]},
      ]},
      { type: AI, children: [
        { type: AI, children: [
          { type: AI, children: [] },
          { type: AI, children: [] },
        ]},
        { type: HUMAN, children: [
          { type: HUMAN, children: [] },
          { type: AI, children: [] },
        ]},
      ]},
    ]
  };

  let nodes = []; /* { x, y, type, depth, phase, parent } */
  let edges = []; /* { from, to } */

  function layoutTree() {
    nodes = [];
    edges = [];
    const levelGap = H / 5.2;
    const startY = H * 0.1;

    function measure(node) {
      if (!node.children || node.children.length === 0) return 1;
      let w = 0;
      for (const c of node.children) w += measure(c);
      node._width = w;
      return w;
    }
    measure(TREE);

    let idCounter = 0;
    function place(node, depth, leftX, rightX, parentIdx) {
      const cx = (leftX + rightX) / 2;
      const cy = startY + depth * levelGap;
      const idx = idCounter++;
      nodes.push({
        x: cx, y: cy, type: node.type, depth,
        phase: Math.random() * Math.PI * 2,
        baseSize: (depth === 0 ? 7 : (depth === 1 ? 5 : (depth === 2 ? 4 : 3))) * UW_ORG,
      });
      if (parentIdx !== null) edges.push({ from: parentIdx, to: idx });

      if (node.children && node.children.length > 0) {
        const totalW = node._width || node.children.length;
        let curX = leftX;
        for (const child of node.children) {
          const childW = child._width || 1;
          const childRight = curX + (rightX - leftX) * (childW / totalW);
          place(child, depth + 1, curX, childRight, idx);
          curX = childRight;
        }
      }
    }
    place(TREE, 0, W * 0.05, W * 0.95, null);
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = cv.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layoutTree();
  }

  /* Colors */
  const ORANGE_RGB = '255,106,0';   /* var(--orange) */
  const BLUE_RGB = '0,114,236';     /* var(--blue) */
  const BLUE_LT_RGB = '77,163,255'; /* var(--blue-lt) */

  /* Signal pulses — travel down edges from parent to child */
  let signals = [];
  const MAX_SIGNALS = 30;

  function spawnSignal(edgeIdx) {
    const e = edges[edgeIdx];
    const child = nodes[e.to];
    signals.push({
      edge: edgeIdx,
      progress: 0, /* 0 = at parent, 1 = at child */
      speed: 0.4 + Math.random() * 0.4,
      isAI: child.type === AI,
    });
  }

  let lastDrawTime = 0;
  function draw(now) {
    if (!running) return;
    if (!now) now = performance.now();
    const dt = lastDrawTime ? Math.min((now - lastDrawTime) / 1000, 0.05) : 0.016;
    lastDrawTime = now;
    ctx.clearRect(0, 0, W, H);
    const t = now * 0.001;

    /* Spawn new signals randomly */
    if (signals.length < MAX_SIGNALS && Math.random() < 0.06) {
      spawnSignal(Math.floor(Math.random() * edges.length));
    }

    /* Draw edges */
    for (const e of edges) {
      const a = nodes[e.from], b = nodes[e.to];
      const midY = (a.y + b.y) / 2;
      const isAI = b.type === AI;
      const lineAlpha = 0.2 + Math.sin(t * 1.5 + a.phase) * 0.05;
      ctx.strokeStyle = isAI
        ? `rgba(${BLUE_RGB},${lineAlpha})`
        : `rgba(${ORANGE_RGB},${lineAlpha * 0.8})`;
      ctx.lineWidth = 1.2 * UW_ORG;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x, midY);
      ctx.lineTo(b.x, midY);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    /* Update and draw signal pulses */
    for (let i = signals.length - 1; i >= 0; i--) {
      const sig = signals[i];
      sig.progress += sig.speed * dt;
      if (sig.progress > 1) { signals.splice(i, 1); continue; }

      const e = edges[sig.edge];
      const a = nodes[e.from], b = nodes[e.to];
      const midY = (a.y + b.y) / 2;

      /* Trace the stepped path: parent→midY (vert), midY across (horiz), midY→child (vert) */
      /* Total path = |a.y - midY| + |b.x - a.x| + |midY - b.y| */
      const seg1 = Math.abs(midY - a.y);
      const seg2 = Math.abs(b.x - a.x);
      const seg3 = Math.abs(b.y - midY);
      const totalLen = seg1 + seg2 + seg3;
      const traveled = sig.progress * totalLen;

      let px, py;
      if (traveled <= seg1) {
        /* Segment 1: vertical down from parent */
        px = a.x;
        py = a.y + (midY - a.y) * (traveled / seg1);
      } else if (traveled <= seg1 + seg2) {
        /* Segment 2: horizontal to child column */
        px = a.x + (b.x - a.x) * ((traveled - seg1) / seg2);
        py = midY;
      } else {
        /* Segment 3: vertical down to child */
        px = b.x;
        py = midY + (b.y - midY) * ((traveled - seg1 - seg2) / seg3);
      }

      /* Draw signal glow */
      const sigAlpha = 0.7 * Math.sin(sig.progress * Math.PI); /* fade in/out */
      const sigR = 4 * UW_ORG;
      const rgb = sig.isAI ? BLUE_LT_RGB : ORANGE_RGB;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, sigR * 3);
      grad.addColorStop(0, `rgba(${rgb},${sigAlpha * 0.5})`);
      grad.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.arc(px, py, sigR * 3, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, sigR * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb},${sigAlpha})`;
      ctx.fill();
    }

    /* Draw nodes */
    for (const n of nodes) {
      const pulse = 1 + Math.sin(t * 2 + n.phase) * 0.08;
      const size = n.baseSize * pulse;
      const isAI = n.type === AI;
      const rgb = isAI ? BLUE_RGB : ORANGE_RGB;
      const rgbLt = isAI ? BLUE_LT_RGB : '255,160,60';

      /* Glow */
      if (size > 1.5) {
        const glowR = size * 5;
        const glowA = isAI ? 0.14 : 0.10;
        const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, glowR);
        grad.addColorStop(0, `rgba(${rgbLt},${glowA})`);
        grad.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }

      /* Node shape */
      ctx.beginPath();
      if (isAI) {
        const half = size * 0.85;
        const r = half * 0.35;
        ctx.moveTo(n.x - half + r, n.y - half);
        ctx.arcTo(n.x + half, n.y - half, n.x + half, n.y + half, r);
        ctx.arcTo(n.x + half, n.y + half, n.x - half, n.y + half, r);
        ctx.arcTo(n.x - half, n.y + half, n.x - half, n.y - half, r);
        ctx.arcTo(n.x - half, n.y - half, n.x + half, n.y - half, r);
        ctx.closePath();
      } else {
        ctx.arc(n.x, n.y, size, 0, Math.PI * 2);
      }

      const alpha = 0.75 + Math.sin(t * 1.8 + n.phase) * 0.15;
      ctx.fillStyle = `rgba(${rgb},${alpha})`;
      ctx.fill();

      /* Bright center dot for larger nodes */
      if (n.depth <= 1) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, size * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgbLt},${alpha * 0.6})`;
        ctx.fill();
      }
    }

    rafId = requestAnimationFrame(draw);
  }

  function start() { if (running) return; running = true; lastDrawTime = 0; resize(); rafId = requestAnimationFrame(draw); }
  function stop() { running = false; cancelAnimationFrame(rafId); }

  Utils.observeVisibility(slide, { onEnter: start, onLeave: stop });
  Utils.onResize(() => { if (running) resize(); });

/* Ultra-wide: widen depth glow radials on s0 and s10 */
if (window.matchMedia('(min-aspect-ratio: 3/1)').matches) {
  document.querySelectorAll('#s0 > div[style*="radial-gradient"], #s10 > div[style*="radial-gradient"]').forEach(el => {
    el.style.background = 'radial-gradient(ellipse 100% 70% at 50% 55%, rgba(0,114,236,.05) 0%, rgba(0,40,80,.025) 40%, transparent 70%)';
  });
}

/* Smart Cursor Hiding */
document.documentElement.style.cursor = '';
document.body.style.cursor = '';
let cursorTimer = setTimeout(() => { document.body.classList.add('hide-cursor'); }, 2000);
document.addEventListener('mousemove', () => {
  document.body.classList.remove('hide-cursor');
  clearTimeout(cursorTimer);
  cursorTimer = setTimeout(() => { document.body.classList.add('hide-cursor'); }, 2000);
});

})();
