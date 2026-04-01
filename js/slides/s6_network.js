import { Utils } from '../core/Utils.js';
/* ════════════════════════════════════════════════════════════
   PLATFORM NETWORK (s6 right side) — Visual story companion
   to the Three Distances. Shows how data flows through the
   platform at each step: inward (Truth), synthesis (Decision),
   outward execution (Action). Fades on convergence.
   ════════════════════════════════════════════════════════════ */
(function() {
  const cv = document.getElementById('distCanvas');
  const slide = document.getElementById('s6');
  if (!cv || !slide || Utils.prefersReducedMotion()) return;
  const ctx = cv.getContext('2d');
  let W, H, running = false, rafId = 0, lastTime = 0;
  const UW_NET = window.matchMedia('(min-aspect-ratio: 3/1)').matches ? 1.4 : 1;

  /* ── Node graph ── */
  const PERIPHERAL = 22;
  let hub, nodes = [], connections = [];

  function buildGraph() {
    const cx = W / 2, cy = H / 2;
    const radius = Math.min(W, H) * 0.38;

    hub = { x: cx, y: cy, size: 5 * UW_NET, phase: 0 };
    nodes = [hub];
    connections = [];

    /* Peripheral nodes — organic elliptical scatter */
    for (let i = 0; i < PERIPHERAL; i++) {
      const baseAngle = (Math.PI * 2 / PERIPHERAL) * i;
      const angle = baseAngle + (Math.random() - 0.5) * 0.45;
      const dist = radius * (0.55 + Math.random() * 0.45);
      /* Slight horizontal stretch for widescreen feel */
      const stretch = W > H ? 1.15 : 1;
      const node = {
        x: cx + Math.cos(angle) * dist * stretch,
        y: cy + Math.sin(angle) * dist,
        size: (1.8 + Math.random() * 1.8) * UW_NET,
        phase: Math.random() * Math.PI * 2,
      };
      /* Keep in bounds */
      node.x = Math.max(8, Math.min(W - 8, node.x));
      node.y = Math.max(8, Math.min(H - 8, node.y));
      nodes.push(node);
      /* Hub connection */
      const dx = node.x - cx, dy = node.y - cy;
      connections.push({ a: 0, b: nodes.length - 1, dist: Math.sqrt(dx * dx + dy * dy), hub: true });
    }

    /* Inter-node connections — ~6 nearest-neighbor links for richness */
    for (let i = 1; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < radius * 0.45 && Math.random() < 0.25) {
          connections.push({ a: i, b: j, dist: d, hub: false });
        }
      }
    }

    /* Store original positions for collapse animation */
    origPositions = nodes.map(n => ({ x: n.x, y: n.y }));
  }

  /* ── Smooth render state — lerps toward targets each frame ── */
  const state = {
    connAlpha: 0.06, connWidth: 0.5, hubGlow: 0.03,
    showRings: 0, spawnRate: 0, pulseDir: 0,
    fadeAlpha: 1, energy: 0, collapse: 0,
  };

  /* Target values per step */
  const TARGETS = {
    /* step -1 / 0: neutral — visible enough for big screens */
    0: { connAlpha: 0.14, connWidth: 0.8, hubGlow: 0.08, showRings: 0, spawnRate: 0, pulseDir: 0, fadeAlpha: 1, energy: 0.15, collapse: 0 },
    /* step 1 — Truth: data flows inward */
    1: { connAlpha: 0.20, connWidth: 1.0, hubGlow: 0.12, showRings: 0, spawnRate: 0.003, pulseDir: -1, fadeAlpha: 1, energy: 0.4, collapse: 0 },
    /* step 2 — Decision: connections brighten, hub synthesis rings */
    2: { connAlpha: 0.30, connWidth: 1.4, hubGlow: 0.25, showRings: 1, spawnRate: 0.002, pulseDir: -1, fadeAlpha: 1, energy: 0.7, collapse: 0 },
    /* step 3 — Action: pulses reverse outward, more energy */
    3: { connAlpha: 0.22, connWidth: 1.2, hubGlow: 0.16, showRings: 0, spawnRate: 0.005, pulseDir: 1, fadeAlpha: 1, energy: 1, collapse: 0 },
    /* step 4 — AI collapses all three: nodes collapse into hub, intense glow */
    4: { connAlpha: 0.02, connWidth: 0.3, hubGlow: 0.45, showRings: 1, spawnRate: 0, pulseDir: 0, fadeAlpha: 1, energy: 1, collapse: 1 },
    /* step 5 — Ratio dial: canvas stays faded */
    5: { connAlpha: 0, connWidth: 0, hubGlow: 0, showRings: 0, spawnRate: 0, pulseDir: 0, fadeAlpha: 0, energy: 0, collapse: 1 },
  };

  /* Store original node positions for collapse animation */
  let origPositions = [];

  function lerpState(dt) {
    const step = window._distanceSteps ? window._distanceSteps.getStep() : 0;
    const tgt = TARGETS[Math.max(0, Math.min(step, 5))];
    /* Exponential smoothing — settles in ~0.6s */
    const factor = 1 - Math.exp(-4.5 * dt);
    for (const key in tgt) {
      state[key] += (tgt[key] - state[key]) * factor;
    }
  }

  /* ── Pulse system ── */
  let pulses = [];
  const MAX_PULSES = 50;
  let prevStep = -1;

  function spawnPulses(dt) {
    const step = window._distanceSteps ? window._distanceSteps.getStep() : 0;

    /* On direction change, let existing pulses drain — don't clear */
    if (step !== prevStep) {
      prevStep = step;
    }

    if (state.spawnRate < 0.0005) return;

    for (const conn of connections) {
      if (!conn.hub) continue; /* Only spawn on hub connections */
      if (pulses.length >= MAX_PULSES) break;
      if (Math.random() < state.spawnRate) {
        const dir = step === 4 ? (Math.random() < 0.5 ? 1 : -1) : state.pulseDir;
        /* Step 3 variety: some pulses are "autonomous" (fast+bright), some "assisted" (slower with mid-pause) */
        const autonomous = step === 3 && Math.random() < 0.45;
        const assisted = step === 3 && !autonomous && Math.random() < 0.5;
        const baseSpeed = step === 2 ? 0.12 : step === 3 ? 0.22 : 0.18;
        pulses.push({
          conn,
          progress: dir > 0 ? 0.05 : 0.95,
          speed: (autonomous ? baseSpeed * 1.6 : baseSpeed) * dir,
          bright: autonomous,
          assisted,
          pauseUsed: false,
        });
      }
    }
  }

  function updatePulses(dt) {
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      /* Assisted pulses pause briefly near midpoint */
      let speed = p.speed;
      if (p.assisted && !p.pauseUsed && Math.abs(p.progress - 0.45) < 0.06) {
        speed *= 0.08; /* Near-stop */
        if (p.progress > 0.50) p.pauseUsed = true;
      }
      p.progress += speed * dt;
      if (p.progress < -0.02 || p.progress > 1.02) {
        pulses.splice(i, 1);
      }
    }
  }

  /* ── Drawing ── */
  function draw(timestamp) {
    if (!running) return;
    const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.1) : 0.016;
    lastTime = timestamp;
    const t = timestamp * 0.001;

    lerpState(dt);

    /* Collapse animation — lerp all nodes toward hub center */
    if (origPositions.length === nodes.length) {
      const c = state.collapse;
      const hubX = origPositions[0].x, hubY = origPositions[0].y;
      for (let i = 1; i < nodes.length; i++) {
        nodes[i].x = origPositions[i].x + (hubX - origPositions[i].x) * c;
        nodes[i].y = origPositions[i].y + (hubY - origPositions[i].y) * c;
      }
    }

    spawnPulses(dt);
    updatePulses(dt);

    ctx.clearRect(0, 0, W, H);

    /* Apply overall fade (convergence) */
    ctx.globalAlpha = Math.max(0, state.fadeAlpha);
    if (ctx.globalAlpha < 0.01) { rafId = requestAnimationFrame(draw); return; }

    /* ── Connections ── */
    for (const conn of connections) {
      const n0 = nodes[conn.a], n1 = nodes[conn.b];
      const alpha = conn.hub ? state.connAlpha : state.connAlpha * 0.5;
      if (alpha < 0.003) continue;
      ctx.beginPath();
      ctx.moveTo(n0.x, n0.y);
      ctx.lineTo(n1.x, n1.y);
      ctx.strokeStyle = `rgba(${Utils.BLUE_RGB},${alpha})`;
      ctx.lineWidth = (conn.hub ? state.connWidth : state.connWidth * 0.6) * UW_NET;
      ctx.stroke();
    }

    /* ── Hub glow ── */
    if (state.hubGlow > 0.005) {
      const glowR = 50 + state.energy * 15;
      const grad = ctx.createRadialGradient(hub.x, hub.y, 0, hub.x, hub.y, glowR);
      grad.addColorStop(0, `rgba(${Utils.CYAN_RGB},${state.hubGlow})`);
      grad.addColorStop(0.5, `rgba(${Utils.BLUE_RGB},${state.hubGlow * 0.3})`);
      grad.addColorStop(1, `rgba(${Utils.CYAN_RGB},0)`);
      ctx.beginPath();
      ctx.arc(hub.x, hub.y, glowR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    /* ── Decision synthesis rings ── */
    if (state.showRings > 0.05) {
      for (let r = 0; r < 3; r++) {
        const phase = (t * 0.35 + r * 0.33) % 1;
        const ringR = 8 + phase * 70;
        const ringA = 0.10 * state.showRings * (1 - phase);
        if (ringA < 0.003) continue;
        ctx.beginPath();
        ctx.arc(hub.x, hub.y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${Utils.CYAN_RGB},${ringA})`;
        ctx.lineWidth = 1.2 - phase * 0.6;
        ctx.stroke();
      }
    }

    /* ── Pulses ── */
    for (const p of pulses) {
      const n0 = nodes[p.conn.a], n1 = nodes[p.conn.b];
      const prog = Math.max(0, Math.min(1, p.progress));
      const px = n0.x + (n1.x - n0.x) * prog;
      const py = n0.y + (n1.y - n0.y) * prog;

      /* Fade at endpoints */
      const edgeFade = Math.min(prog * 8, (1 - prog) * 8, 1);
      const pa = (p.bright ? 0.6 : 0.35) * edgeFade;

      /* Core */
      ctx.beginPath();
      ctx.arc(px, py, p.bright ? 1.6 : 1.0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${Utils.CYAN_RGB},${pa})`;
      ctx.fill();
      /* Glow */
      ctx.beginPath();
      ctx.arc(px, py, p.bright ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${Utils.CYAN_RGB},${pa * 0.10})`;
      ctx.fill();
    }

    /* ── Nodes ── */
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const isHub = i === 0;
      const pulse = 0.65 + 0.35 * Math.sin(t * 0.8 + n.phase);

      /* Glow halo */
      const glowR = n.size * (isHub ? 6 : 4.5);
      const glowA = (isHub ? 0.10 + state.energy * 0.06 : 0.05) * pulse;
      if (glowA > 0.003) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${isHub ? Utils.CYAN_RGB : Utils.BLUE_RGB},${glowA})`;
        ctx.fill();
      }

      /* Core dot */
      const coreA = isHub ? (0.85 + 0.15 * pulse) : (0.6 + 0.25 * pulse);
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${isHub ? Utils.CYAN_RGB : Utils.BLUE_RGB},${coreA})`;
      ctx.fill();

      /* Bright inner core on hub */
      if (isHub && state.hubGlow > 0.03) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.size * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${0.3 * pulse * Math.min(state.hubGlow * 5, 1)})`;
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(draw);
  }

  function init() {
    ({ width: W, height: H } = Utils.resizeCanvas(cv, ctx));
    buildGraph();
  }

  Utils.observeVisibility(slide, {
    onEnter: () => {
      running = true;
      lastTime = 0;
      init();
      cv.classList.add('active');
      cv.classList.remove('fadeout');
      draw(performance.now());
    },
    onLeave: () => {
      running = false;
      cancelAnimationFrame(rafId);
      cv.classList.remove('active');
      cv.classList.remove('fadeout');
      pulses = [];
      /* Reset smooth state + restore node positions */
      Object.assign(state, TARGETS[0]);
      if (origPositions.length === nodes.length) {
        for (let i = 0; i < nodes.length; i++) {
          nodes[i].x = origPositions[i].x;
          nodes[i].y = origPositions[i].y;
        }
      }
      prevStep = -1;
      ctx.clearRect(0, 0, W, H);
    }
  });

  Utils.onResize(() => {
    const oldW = W, oldH = H;
    ({ width: W, height: H } = Utils.resizeCanvas(cv, ctx));
    if (oldW > 0 && oldH > 0) {
      const sx = W / oldW, sy = H / oldH;
      for (const n of nodes) { n.x *= sx; n.y *= sy; }
      for (const o of origPositions) { o.x *= sx; o.y *= sy; }
    }
  });
})();

