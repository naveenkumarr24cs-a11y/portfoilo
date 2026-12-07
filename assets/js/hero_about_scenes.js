/**
 * Interactive 2D Scenes & Read Mode Roaming Butterflies:
 * 1) Hero (#heroPetCanvas): Larger Boy Explorer gently petting his Black Cat Mui
 * 2) About (#aboutPortraitCanvas): Deepali-inspired scroll/hover/click animated Boy & Cat coastal portrait
 * 3) Projects Perch (#projectsWorkCanvas): Boy Explorer coding at Laptop with Cat Mui (Colleagues style)
 * 4) Games Perch (#gamesPlayCanvas): Boy Explorer playing Gamepad with Cat Mui (Notes on design style)
 * 5) Global Read Overlay (#readButterflyCanvas): 13 Real-world PNG Monarch & Blue Morpho butterflies
 * Zero SVG!
 */
(function () {
  'use strict';

  const heroCanvas = document.getElementById('heroPetCanvas');
  const aboutCanvas = document.getElementById('aboutPortraitCanvas');
  const projWorkCanvas = document.getElementById('projectsWorkCanvas');
  const gamesPlayCanvas = document.getElementById('gamesPlayCanvas');
  const butterflyCanvas = document.getElementById('readButterflyCanvas');

  const hCtx = heroCanvas ? heroCanvas.getContext('2d') : null;
  const aCtx = aboutCanvas ? aboutCanvas.getContext('2d') : null;
  const pwCtx = projWorkCanvas ? projWorkCanvas.getContext('2d') : null;
  const gpCtx = gamesPlayCanvas ? gamesPlayCanvas.getContext('2d') : null;
  const bCtx = butterflyCanvas ? butterflyCanvas.getContext('2d') : null;

  const FONT_PIXEL = '"GeistPixelSquare", "Courier New", ui-monospace, monospace';
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isLowEndDevice =
    (typeof navigator !== 'undefined' &&
      ((typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2) ||
       (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4))) ||
    false;

  function getAdaptiveDpr() {
    const raw = window.devicePixelRatio || 1;
    return Math.min(raw, isLowEndDevice ? 1.25 : 2);
  }

  const imgs = {};
  const srcs = {
    petSheet: 'assets/images/hero_petting_sheet.png',
    aboutBg: 'assets/images/about_meadow_bg.png',
    aboutBoy: 'assets/images/about_boy_speak_sheet.png',
    clouds: 'assets/images/clouds_parallax.png',
    laptopSheet: 'assets/images/boy_laptop_cat_sheet.png',
    gamingSheet: 'assets/images/boy_gaming_cat_sheet.png',
    butterflies: 'assets/images/butterfly_sheet.png',
  };

  Object.keys(srcs).forEach((k) => {
    const im = new Image();
    im.decoding = 'async';
    im.src = srcs[k];
    imgs[k] = im;
  });

  const state = {
    active: !document.body.classList.contains('is-picker-mode'),
    isReadMode: document.body.classList.contains('is-read-mode') || !document.body.classList.contains('is-world-mode'),
    lastTs: 0,
    // Hero Petting
    heroInView: true,
    petTimer: 0,
    petBoost: 0,
    petSparks: [],
    // About Interactive Portrait (scroll-triggered + hover/click responsive like Deepali)
    aboutInView: true,
    aboutHover: false,
    aboutTimer: 0,
    aboutReactTimer: 0,
    aboutSparks: [],
    // Projects & Games Perched Animations
    projInView: true,
    gameInView: true,
    perchTimer: 0,
    projBoost: 0,
    gameBoost: 0,
    projSparks: [],
    gameSparks: [],
    // Read Mode Butterflies
    mouseX: -9999,
    mouseY: -9999,
    bw: window.innerWidth,
    bh: window.innerHeight,
    bdpr: getAdaptiveDpr(),
  };

  // Pause off-screen Read Mode canvases cleanly for low-end mobile devices
  function watchVisibility(el, key, onEnter) {
    if (!el || !('IntersectionObserver' in window)) return;
    state[key] = false;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const nowVis = entry.isIntersecting;
          if (nowVis && !state[key] && onEnter) onEnter();
          state[key] = nowVis;
        });
      },
      { rootMargin: '160px' }
    );
    obs.observe(el);
  }

  watchVisibility(heroCanvas, 'heroInView');
  watchVisibility(aboutCanvas, 'aboutInView', () => { state.aboutReactTimer = 1.6; });
  watchVisibility(projWorkCanvas, 'projInView');
  watchVisibility(gamesPlayCanvas, 'gameInView');

  // 13 Naturalistic Monarch Orange & Blue Morpho PNG Butterflies roaming across all Read Mode pages
  const roamers = Array.from({ length: 13 }, (_, i) => ({
    species: i % 2, // 0 Monarch, 1 Blue Morpho
    x: (window.innerWidth || 1200) * (0.06 + ((i * 0.13) % 0.88)),
    y: (window.innerHeight || 800) * (0.08 + ((i * 0.19) % 0.84)),
    angle: (i * 0.95) - 1.1,
    turnVel: (Math.random() - 0.5) * 0.85,
    speed: 40 + (i % 4) * 14,
    scale: 0.48 + (i % 4) * 0.11,
    flapTimer: Math.random() * 5,
    flapRate: 8.2 + (i % 4) * 1.3,
    flutterBoost: 0,
    phase: Math.random() * Math.PI * 2,
  }));

  function resizeButterflyCanvas() {
    if (!butterflyCanvas || !bCtx) return;
    state.bw = window.innerWidth;
    state.bh = window.innerHeight;
    state.bdpr = getAdaptiveDpr();
    butterflyCanvas.width = Math.floor(state.bw * state.bdpr);
    butterflyCanvas.height = Math.floor(state.bh * state.bdpr);
    bCtx.setTransform(state.bdpr, 0, 0, state.bdpr, 0, 0);
  }

  resizeButterflyCanvas();
  window.addEventListener('resize', resizeButterflyCanvas);

  window.addEventListener('pointermove', (e) => {
    state.mouseX = e.clientX;
    state.mouseY = e.clientY;
  }, { passive: true });

  function spawnSpark(list, x, y, cyanChance = 0.5) {
    if (list.length > 20) return;
    list.push({
      x: x + (Math.random() - 0.5) * 38,
      y: y + (Math.random() - 0.5) * 14,
      vy: -24 - Math.random() * 22,
      vx: (Math.random() - 0.5) * 18,
      life: 1.0,
      size: 4.5 + Math.random() * 3.5,
      color: Math.random() < cyanChance ? '#47C9D1' : '#E86A33',
    });
  }

  function stepSparks(ctx, list, dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const sp = list[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt * 0.9;
      if (sp.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color;
      const s = Math.round(sp.size);
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), s, s);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(Math.round(sp.x + 1), Math.round(sp.y + 1), Math.max(1, s - 3), Math.max(1, s - 3));
      ctx.restore();
    }
  }

  function drawPixelPill(ctx, x, y, text) {
    ctx.save();
    ctx.font = `700 12px ${FONT_PIXEL}`;
    const w = Math.max(54, Math.ceil(ctx.measureText(text).width + 18));
    const h = 22;
    const px = Math.round(x - w / 2);
    const py = Math.round(y - h / 2);
    ctx.fillStyle = '#2B1C12';
    ctx.fillRect(px + 2, py + 2, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px, py, w, h);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, w, h);
    ctx.fillStyle = '#141414';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // Click / Hover Handlers
  if (heroCanvas) {
    heroCanvas.addEventListener('click', () => {
      state.petBoost = 1.6;
      for (let i = 0; i < 7; i++) spawnSpark(state.petSparks, 170, 232);
    });
  }

  if (aboutCanvas) {
    aboutCanvas.addEventListener('pointerenter', () => {
      state.aboutHover = true;
      state.aboutReactTimer = Math.max(state.aboutReactTimer, 1.3);
    });
    aboutCanvas.addEventListener('pointerleave', () => {
      state.aboutHover = false;
    });
    aboutCanvas.addEventListener('click', () => {
      state.aboutReactTimer = 2.0;
      for (let i = 0; i < 6; i++) spawnSpark(state.aboutSparks, 140, 250, 0.7);
      for (let i = 0; i < 5; i++) spawnSpark(state.aboutSparks, 240, 118, 0.25);
    });
  }

  if (projWorkCanvas) {
    projWorkCanvas.addEventListener('click', () => {
      state.projBoost = 1.6;
      for (let i = 0; i < 6; i++) spawnSpark(state.projSparks, 175, 110, 0.72);
    });
  }

  if (gamesPlayCanvas) {
    gamesPlayCanvas.addEventListener('click', () => {
      state.gameBoost = 1.6;
      for (let i = 0; i < 6; i++) spawnSpark(state.gameSparks, 200, 105, 0.35);
    });
  }

  // 1. HERO SCENE: Larger Boy Explorer Kneeling & Petting Black Cat Mui
  function drawHeroPet(dt) {
    if (!hCtx || !heroCanvas) return;
    const w = heroCanvas.width;
    const h = heroCanvas.height;
    hCtx.clearRect(0, 0, w, h);

    const groundY = h - 28;
    hCtx.save();
    const gGrad = hCtx.createRadialGradient(w * 0.50, groundY + 4, 24, w * 0.50, groundY + 4, 200);
    gGrad.addColorStop(0, 'rgba(30, 62, 86, 0.16)');
    gGrad.addColorStop(0.65, 'rgba(130, 188, 222, 0.08)');
    gGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    hCtx.fillStyle = gGrad;
    hCtx.beginPath();
    hCtx.ellipse(w * 0.50, groundY + 4, 198, 19, 0, 0, Math.PI * 2);
    hCtx.fill();

    hCtx.fillStyle = 'rgba(20, 42, 34, 0.22)';
    hCtx.beginPath();
    hCtx.ellipse(w * 0.34, groundY + 2, 52, 8, 0, 0, Math.PI * 2);
    hCtx.ellipse(w * 0.62, groundY + 3, 86, 11, 0, 0, Math.PI * 2);
    hCtx.fill();
    hCtx.restore();

    state.petTimer += dt * (state.petBoost > 0 ? 1.85 : 1.0);
    if (state.petBoost > 0) state.petBoost = Math.max(0, state.petBoost - dt);

    const cycle = state.petTimer % 2.5;
    const isPetting = cycle >= 0.88 || state.petBoost > 0;
    const frame = isPetting ? 1 : 0;

    const patWave = isPetting ? Math.sin((cycle - 0.88) * Math.PI * 3.8) * 0.011 : Math.sin(state.petTimer * 2.2) * 0.008;
    if (isPetting && Math.random() < dt * 2.8 && state.petSparks.length < 16) {
      spawnSpark(state.petSparks, w * 0.34, groundY - 145);
    }

    const sheet = imgs.petSheet;
    if (sheet && sheet.complete && sheet.naturalWidth > 0) {
      const cellW = sheet.naturalWidth / 2;
      const cellH = sheet.naturalHeight;
      const drawH = Math.round(356 * (1 + patWave));
      const drawW = Math.round(356 * (cellW / cellH));
      const dx = Math.round((w - drawW) / 2);
      const dy = Math.round(groundY - drawH + 3);
      hCtx.drawImage(sheet, frame * cellW, 0, cellW, cellH, dx, dy, drawW, drawH);
      if (isPetting) {
        drawPixelPill(hCtx, Math.max(54, dx + 46), dy + 152, '*purr*');
      }
    }
    stepSparks(hCtx, state.petSparks, dt);
  }

  // 2. ABOUT PORTRAIT SCENE: Boy Explorer ONLY — Deepali-Style Speaking, Gesturing & Winking in Sunlit Meadow
  function drawAboutPortrait(dt) {
    if (!aCtx || !aboutCanvas) return;
    const w = aboutCanvas.width;
    const h = aboutCanvas.height;
    aCtx.clearRect(0, 0, w, h);

    if (imgs.aboutBg && imgs.aboutBg.complete && imgs.aboutBg.naturalWidth > 0) {
      aCtx.drawImage(imgs.aboutBg, 0, 0, w, h);
    }

    if (!reducedMotion && (state.aboutInView || state.aboutHover || state.aboutReactTimer > 0)) {
      state.aboutTimer += dt * (state.aboutReactTimer > 0 ? 1.25 : 1.0);
      if (state.aboutReactTimer > 0) state.aboutReactTimer = Math.max(0, state.aboutReactTimer - dt);
    }

    const t = state.aboutTimer;

    // A) Soft sunlit clouds drifting gently across upper ocean sky
    if (imgs.clouds && imgs.clouds.complete && imgs.clouds.naturalWidth > 0) {
      aCtx.save();
      aCtx.beginPath();
      aCtx.rect(0, 0, w, h * 0.44);
      aCtx.clip();
      aCtx.globalAlpha = 0.24;
      const cw = 860;
      const shift = (t * 14) % cw;
      aCtx.drawImage(imgs.clouds, -shift, -12, cw, 165);
      aCtx.drawImage(imgs.clouds, cw - shift, -12, cw, 165);
      aCtx.restore();
    }

    // B) Shimmering sunlit bay glints across coastal ocean water (y: 270..332)
    aCtx.save();
    for (let i = 0; i < 7; i++) {
      const rx = 120 + i * 68 + Math.sin(t * 1.3 + i) * 7;
      const ry = 278 + (i % 3) * 14;
      const al = Math.max(0, Math.sin(t * 2.0 + i * 1.1)) * 0.44;
      aCtx.fillStyle = `rgba(255, 250, 224, ${al.toFixed(2)})`;
      aCtx.fillRect(Math.round(rx), Math.round(ry), 20, 3);
    }
    aCtx.restore();

    // C) Deepali-inspired Portrait Cadence: Rest (arms crossed) -> Speak & Point -> Open-Palm Talk -> Playful Wink
    const cycle = t % 6.8;
    let frame = 0;
    if (state.aboutReactTimer > 0.25) {
      const rPhase = (2.0 - state.aboutReactTimer) * 2.4;
      const seq = [1, 2, 1, 2, 3];
      frame = seq[Math.max(0, Math.min(seq.length - 1, Math.floor(rPhase)))];
    } else if (cycle < 3.4) {
      frame = 0; // Calm arms-crossed listen/rest
    } else if (cycle < 4.15) {
      frame = 1; // Pointing to self speaking
    } else if (cycle < 4.95) {
      frame = 2; // Open-palm welcoming explanation
    } else if (cycle < 5.55) {
      frame = 1; // Rhythmic second speaking beat
    } else if (cycle < 6.45) {
      frame = 3; // Warm playful Deepali-style wink & wave!
    } else {
      frame = 0;
    }

    const boySheet = imgs.aboutBoy;
    if (boySheet && boySheet.complete && boySheet.naturalWidth > 0) {
      const cw = boySheet.naturalWidth / 4;
      const ch = boySheet.naturalHeight;
      const breath = 1 + Math.sin(t * 2.1) * 0.006;
      const drawH = Math.round(388 * breath);
      const drawW = Math.round(388 * (cw / ch));
      const dx = Math.round((w - drawW) * 0.46);
      const dy = h - drawH;
      aCtx.drawImage(boySheet, frame * cw, 0, cw, ch, dx, dy, drawW, drawH);

      // Gentle natural eye blink during long rest phase (calibrated on cell 0 eyes)
      const blinkBeat = t % 4.3;
      if (frame === 0 && blinkBeat > 4.02 && blinkBeat < 4.22) {
        aCtx.save();
        aCtx.fillStyle = '#cf844d';
        const lex = dx + drawW * 0.468;
        const rex = dx + drawW * 0.542;
        const ey = dy + drawH * 0.278;
        aCtx.beginPath();
        aCtx.ellipse(lex, ey, 7.5, 5.2, 0, 0, Math.PI * 2);
        aCtx.ellipse(rex, ey, 7.5, 5.2, 0, 0, Math.PI * 2);
        aCtx.fill();
        aCtx.strokeStyle = '#2b1c12';
        aCtx.lineWidth = 2;
        aCtx.beginPath();
        aCtx.arc(lex, ey + 1.5, 5.2, Math.PI * 1.12, Math.PI * 1.88);
        aCtx.stroke();
        aCtx.beginPath();
        aCtx.arc(rex, ey + 1.5, 5.2, Math.PI * 1.12, Math.PI * 1.88);
        aCtx.stroke();
        aCtx.restore();
      }
    }

    stepSparks(aCtx, state.aboutSparks, dt);
  }

  // 3 & 4. REAL 4-FRAME PERCHED BOY + CAT ANIMATIONS (#projects Laptop & #games Gamepad)
  function drawPerchScene(ctx, canvas, sheet, sparks, dt, seq, baseFps, isGaming) {
    if (!ctx || !canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
    const cw = sheet.naturalWidth / 4;
    const ch = sheet.naturalHeight;
    const boosted = isGaming ? state.gameBoost > 0 : state.projBoost > 0;
    const step = Math.floor(state.perchTimer * baseFps * (boosted ? 1.7 : 1.0)) % seq.length;
    const fIdx = seq[step];
    const bobWave = 1 + Math.sin(state.perchTimer * (isGaming ? 3.2 : 2.2)) * 0.005;
    const drawH = Math.round(h * bobWave);

    ctx.drawImage(sheet, fIdx * cw, 0, cw, ch, 0, h - drawH, w, drawH);

    // Subtle celebration sparks ONLY during hover/click/paging interactions (keeps silhouette crisp at rest)
    if (boosted && !reducedMotion && Math.random() < dt * 4.0 && sparks.length < 10) {
      spawnSpark(sparks, w * 0.56, h * 0.24, isGaming ? 0.35 : 0.72);
    }
    stepSparks(ctx, sparks, dt);
  }

  // 5. READ MODE GLOBAL BUTTERFLY OVERLAY (13 PNG Butterflies roaming cleanly across pages)
  function drawReadButterflies(dt) {
    if (!bCtx || !butterflyCanvas || !state.isReadMode) return;
    const w = state.bw;
    const h = state.bh;
    bCtx.clearRect(0, 0, w, h);

    const sheet = imgs.butterflies;
    if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
    const fw = sheet.naturalWidth / 4;
    const fh = sheet.naturalHeight / 2;
    const flapSeq = [0, 1, 2, 1, 3, 1];
    const aboutRect = aboutCanvas ? aboutCanvas.getBoundingClientRect() : null;
    const activeButterflyCount = (w < 640 || isLowEndDevice) ? Math.min(8, roamers.length) : roamers.length;

    for (let i = 0; i < activeButterflyCount; i++) {
      const bf = roamers[i];
      if (!reducedMotion) {
        bf.phase += dt * 1.4;
        bf.turnVel += (Math.random() - 0.5) * 2.4 * dt;
        bf.turnVel = Math.max(-1.45, Math.min(1.45, bf.turnVel * (1 - 1.2 * dt)));
        bf.angle += (bf.turnVel + Math.sin(bf.phase) * 0.48) * dt;

        // Gently keep butterflies outside the About speaking portrait so Boy's face stays unobstructed
        if (aboutRect && aboutRect.width > 0 && aboutRect.bottom > 0 && aboutRect.top < h) {
          const padR = 24;
          if (bf.x > aboutRect.left - padR && bf.x < aboutRect.right + padR && bf.y > aboutRect.top - padR && bf.y < aboutRect.bottom + padR) {
            const acx = (aboutRect.left + aboutRect.right) * 0.5;
            const acy = (aboutRect.top + aboutRect.bottom) * 0.5;
            const away = Math.atan2(bf.y - acy, bf.x - acx);
            const diffA = Math.atan2(Math.sin(away - bf.angle), Math.cos(away - bf.angle));
            bf.angle += diffA * Math.min(1, dt * 6.5);
            bf.x += Math.cos(away) * 58 * dt;
            bf.y += Math.sin(away) * 58 * dt;
          }
        }

        const dxM = bf.x - state.mouseX;
        const dyM = bf.y - state.mouseY;
        const distM = Math.hypot(dxM, dyM);
        if (distM < 115 && distM > 1) {
          const fleeAngle = Math.atan2(dyM, dxM);
          const diff = Math.atan2(Math.sin(fleeAngle - bf.angle), Math.cos(fleeAngle - bf.angle));
          bf.angle += diff * Math.min(1, dt * 5.2);
          bf.flutterBoost = 0.75;
        }
        if (bf.flutterBoost > 0) bf.flutterBoost = Math.max(0, bf.flutterBoost - dt);

        const spd = bf.speed * (bf.flutterBoost > 0 ? 1.75 : 1.0);
        bf.x += Math.cos(bf.angle) * spd * dt;
        bf.y += Math.sin(bf.angle) * spd * dt + Math.sin(bf.phase * 2.6) * 14 * dt;

        const pad = 54;
        if (bf.x < -pad) bf.x = w + pad;
        if (bf.x > w + pad) bf.x = -pad;
        if (bf.y < -pad) bf.y = h + pad;
        if (bf.y > h + pad) bf.y = -pad;

        bf.flapTimer += dt * bf.flapRate * (bf.flutterBoost > 0 ? 1.55 : 1.0);
      }

      const frameCol = flapSeq[Math.floor(bf.flapTimer) % flapSeq.length];
      const drawSize = Math.round(fw * bf.scale);

      bCtx.save();
      bCtx.translate(Math.round(bf.x + 6), Math.round(bf.y + 11));
      bCtx.rotate(bf.angle + Math.PI / 2);
      bCtx.fillStyle = 'rgba(14, 23, 38, 0.12)';
      bCtx.beginPath();
      bCtx.ellipse(0, 0, drawSize * 0.28, drawSize * 0.18, 0, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.restore();

      bCtx.save();
      bCtx.translate(Math.round(bf.x), Math.round(bf.y));
      bCtx.rotate(bf.angle + Math.PI / 2);
      bCtx.drawImage(sheet, frameCol * fw, bf.species * fh, fw, fh, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      bCtx.restore();
    }
  }

  function renderAll(dt, forceAll = false) {
    if (!reducedMotion) state.perchTimer += dt;
    if (state.projBoost > 0) state.projBoost = Math.max(0, state.projBoost - dt);
    if (state.gameBoost > 0) state.gameBoost = Math.max(0, state.gameBoost - dt);

    if (state.active) {
      if (forceAll || state.heroInView) drawHeroPet(dt);
      if (forceAll || state.aboutInView || state.aboutHover || state.aboutReactTimer > 0) drawAboutPortrait(dt);
    }
    if (state.isReadMode) {
      if (forceAll || state.projInView) {
        drawPerchScene(pwCtx, projWorkCanvas, imgs.laptopSheet, state.projSparks, dt, [0, 1, 1, 2, 1, 3, 2, 0], 1.55, false);
      }
      if (forceAll || state.gameInView) {
        drawPerchScene(gpCtx, gamesPlayCanvas, imgs.gamingSheet, state.gameSparks, dt, [0, 1, 1, 2, 3, 1, 0, 1], 1.85, true);
      }
      drawReadButterflies(dt);
    }
  }

  function loop(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.06, Math.max(0.001, (ts - state.lastTs) / 1000));
    state.lastTs = ts;
    renderAll(dt);
    requestAnimationFrame(loop);
  }

  window.lanaScenes = {
    setMode: (mode) => {
      state.active = mode === 'read' || mode === 'world';
      state.isReadMode = mode === 'read';
      if (state.isReadMode) {
        resizeButterflyCanvas();
      } else if (bCtx && butterflyCanvas) {
        bCtx.clearRect(0, 0, state.bw, state.bh);
      }
      renderAll(0.016, true);
    },
    triggerProjectSpark: () => {
      state.projBoost = 1.4;
      for (let i = 0; i < 4; i++) spawnSpark(state.projSparks, 175, 110, 0.75);
    },
    triggerGameSpark: () => {
      state.gameBoost = 1.4;
      for (let i = 0; i < 4; i++) spawnSpark(state.gameSparks, 200, 105, 0.35);
    },
  };

  // 6. LET'S TALK BOOKSHELF: Scroll-triggered staggered wave + touch/mobile spring peek animation
  const bookshelfStage = document.querySelector('.contact-bookshelf-stage');
  const shelfBooks = Array.from(document.querySelectorAll('.shelf-book'));
  if (shelfBooks.length > 0 && !reducedMotion) {
    let shelfVisible = false;
    let waveTimer = null;

    function runBookWave() {
      shelfBooks.forEach((bk, idx) => {
        window.setTimeout(() => {
          if (!document.body.classList.contains('is-read-mode')) return;
          bk.classList.add('is-peeking');
          window.setTimeout(() => bk.classList.remove('is-peeking'), 640);
        }, idx * 140);
      });
    }

    if (bookshelfStage && 'IntersectionObserver' in window) {
      const shelfObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const nowVis = entry.isIntersecting;
            if (nowVis && !shelfVisible) {
              runBookWave();
              if (!waveTimer) {
                waveTimer = window.setInterval(() => {
                  if (shelfVisible && document.body.classList.contains('is-read-mode')) runBookWave();
                }, 3600);
              }
            }
            shelfVisible = nowVis;
          });
        },
        { threshold: 0.2 }
      );
      shelfObs.observe(bookshelfStage);
    }

    shelfBooks.forEach((bk) => {
      const tapLift = () => {
        bk.classList.add('is-tapped');
        window.setTimeout(() => bk.classList.remove('is-tapped'), 520);
      };
      bk.addEventListener('pointerdown', tapLift, { passive: true });
      bk.addEventListener('click', tapLift);
    });
  }

  if (reducedMotion) {
    renderAll(0.016, true);
  } else {
    renderAll(0.016, true);
    requestAnimationFrame(loop);
  }
})();
