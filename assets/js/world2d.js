/**
 * Unified 2D Storybook + Planet of Lana Side-Scrolling Companion Puzzle Engine
 * Features:
 * - Home Picker Alien Spider Mech Patrol & Laser Attack Encounter (dodge + cyan cat leap)
 * - Tai-inspired Coastal Stilt Home in World Mode with glowing warm lanterns
 * - Calibrated worn dirt-path grounding (0px bottom pad, eased locomotion, zero dot/patch artifacts)
 */
(function () {
  'use strict';

  const canvas = document.getElementById('lanaWorldCanvas');
  const walkLeftBtn = document.getElementById('hudWalkLeft');
  const walkRightBtn = document.getElementById('hudWalkRight');
  const commandBtn = document.getElementById('hudCompanionCmd');
  const shrinePromptEl = document.getElementById('shrineActionPrompt');
  const unlockedBadgeEl = document.getElementById('shrineProgressPill');

  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isLowEndDevice =
    (typeof navigator !== 'undefined' &&
      ((typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2) ||
       (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4))) ||
    false;
  const FONT_PIXEL = '"GeistPixelSquare", "Courier New", ui-monospace, monospace';

  // Tunable locomotion, camera, and companion follow parameters (px, px/s, px/s^2)
  const ANIM_CONFIG = {
    worldMinX: 80,
    worldMaxX: 4400,
    playerWalkSpeed: 210,                 // manual walk top speed (px/s)
    playerAutoSpeed: 235,                 // checkpoint/click auto-walk top speed (px/s)
    playerAccel: 1450,                    // manual/auto start acceleration (px/s^2)
    playerDecel: 1850,                    // crisp stop/braking deceleration (px/s^2)
    playerStopSpeed: 10,                  // speed below which stopping player settles to idle (px/s)
    playerAutoStopDist: 2,                // arrival settle threshold for click/checkpoint walk (px)
    playerWalkFrames: [1, 2, 3, 4, 5, 6], // Contact -> Down/Recoil -> Rising Pass per stride
    playerStepRatio: 0.092,               // px per player frame / drawn height (calibrated to 65.5/240 stride)
    playerStepMinPx: 11,                  // floor px per player walk frame
    catMaxSpeed: 300,                     // companion max follow speed (px/s)
    catDashSpeed: 285,                    // companion rune unlock dash speed (px/s)
    catAccel: 980,                        // companion acceleration (px/s^2)
    catDecel: 1200,                       // companion braking deceleration (px/s^2)
    catRestDist: 84,                      // nominal rest distance beside player (px)
    catStartDist: 16,                     // distance from rest to start following (px)
    catStopDist: 3,                       // distance from rest to finish settling (px)
    catStopSpeed: 14,                     // speed below which settling cat sits cleanly (px/s)
    catSideFlipDist: 48,                  // opposite walk distance before cat changes side (px)
    catWalkFrames: [1, 3, 2, 4],          // Lift -> Reach -> Plant -> Pull (avoids C5~C1 duplicate hitch)
    catStepRatio: 0.155,                  // px per cat trot frame / drawn height
    catStepMinPx: 10,                     // floor px per cat trot frame
    cameraFollowRate: 6.5,                // frame-rate-independent camera chase rate (1/s)
    wheelDistScale: 0.45,                 // world displacement per mouse wheel delta px
    wheelMaxLead: 360,                    // max queued wheel walk ahead of player (px)
    maxSimSubstep: 1 / 90,                // max simulation substep (s) for 30/60/120fps consistency
  };

  // 6 Checkpoints along continuous coastal world (0 = Origin Home Cove, 1..5 = Village Houses)
  const ZONES = [
    { id: 'hero', label: 'Coastal Home', signText: 'HOME', worldX: 390, unlocked: true, runeX: null, houseKey: 'home' },
    { id: 'about', label: 'About Me', signText: 'ABOUT ME', worldX: 900, unlocked: false, runeX: 980, houseKey: 'houseAbout' },
    { id: 'skills', label: 'Skills', signText: 'SKILLS', worldX: 1680, unlocked: false, runeX: 1760, houseKey: 'houseSkills' },
    { id: 'projects', label: 'Projects & Games', signText: 'PROJECTS', worldX: 2500, unlocked: false, runeX: 2580, houseKey: 'houseProjects' },
    { id: 'competitions', label: 'Competitions', signText: 'AWARDS', worldX: 3340, unlocked: false, runeX: 3420, houseKey: 'houseCompetitions' },
    { id: 'contact', label: 'Contact', signText: 'CONTACT', worldX: 4120, unlocked: false, runeX: 4200, houseKey: 'houseContact' },
  ];

  const ASSET_PATHS = {
    sky: 'assets/images/sky_horizon.png',
    clouds: 'assets/images/clouds_parallax.png',
    far: 'assets/images/far_monoliths.png',
    ledge: 'assets/images/fg_cliff_ledge.png',
    traveler: 'assets/images/traveler_sheet.png',
    companion: 'assets/images/companion_sheet.png',
    butterflies: 'assets/images/butterfly_sheet.png',
    signpost: 'assets/images/trail_signpost.png',
    home: 'assets/images/lana_home.png',
    houseAbout: 'assets/images/lana_house_about.png',
    houseSkills: 'assets/images/lana_house_skills.png',
    houseProjects: 'assets/images/lana_house_projects.png',
    houseCompetitions: 'assets/images/lana_house_competitions.png',
    houseContact: 'assets/images/lana_house_contact.png',
  };

  const images = {};
  let loadedCount = 0;
  const totalAssets = Object.keys(ASSET_PATHS).length;

  Object.keys(ASSET_PATHS).forEach((key) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loadedCount += 1;
      if (loadedCount === totalAssets || key === 'sky' || key === 'ledge' || key === 'traveler' || key === 'home' || key === 'butterflies') {
        renderFrame();
      }
    };
    img.src = ASSET_PATHS[key];
    images[key] = img;
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => renderFrame());
  }

  // Smooth worn dirt trail elevation curve (assets/js/ground_profile.js)
  function sampleGroundRatio(u) {
    const prof = window.LANA_GROUND_PROFILE;
    if (!Array.isArray(prof) || prof.length === 0) return 0.252;
    const normU = ((u % 1) + 1) % 1;
    const f = normU * prof.length;
    const i0 = Math.floor(f) % prof.length;
    const i1 = (i0 + 1) % prof.length;
    const frac = f - Math.floor(f);
    return prof[i0] * (1 - frac) + prof[i1] * frac;
  }

  const state = {
    mode: 'read',   // 'read' | 'world'
    theme: 'day',   // 'day' | 'night'
    soundEnabled: true,
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    pointerX: 0,
    worldMaxX: ANIM_CONFIG.worldMaxX,
    playerWorldX: 390,
    playerVelX: 0,
    playerWalking: false,
    walkFrame: 0,
    cameraX: 0,
    autoWalkTargetX: null,
    wheelTargetX: null,
    autoUnlockAfterWalk: false,
    facing: 1,
    walkDist: 0,
    activeZoneIdx: 0,
    nearbyZoneIdx: null,
    idleTime: 0,
    compWorldX: 306,
    compVelX: 0,
    compWalking: false,
    compFrame: 0,
    compSideDir: 1,
    oppWalkAccum: 0,
    compJumpY: 0,
    compFacing: 1,
    compWalkDist: 0,
    compState: 'follow', // 'follow' | 'dash_to_rune' | 'leap_to_rune' | 'sit_on_rune' | 'return_to_player' | 'hop'
    compStateTimer: 0,
    compTargetZoneIdx: null,
    compRuneX: 0,
    compStartX: 0,
    pickerPlayTime: 0,
    pickerPounce: 0,
    worldTime: 0,
    keys: { left: false, right: false },
    holdDir: 0,
    lastTs: 0,
    effects: [],
    dust: [],
    smoke: [],
    pickerSparks: [],
  };

  // Home Picker Meadow Butterflies (6 naturalistic PNG Monarch & Blue Morpho interacting richly with Boy & Cat)
  const pickerButterflies = [
    { species: 0, homeRatio: 0.50, ampX: 64, ampY: 32, freq: 1.00, phase: 0.2, baseHeight: 82, scale: 1.08, flapRate: 9.8, scatter: 0 },
    { species: 1, homeRatio: 0.56, ampX: 52, ampY: 36, freq: 1.24, phase: 1.8, baseHeight: 98, scale: 1.02, flapRate: 11.4, scatter: 0 },
    { species: 0, homeRatio: 0.66, ampX: 68, ampY: 28, freq: 0.92, phase: 3.4, baseHeight: 86, scale: 0.96, flapRate: 10.6, scatter: 0 },
    { species: 1, homeRatio: 0.30, ampX: 48, ampY: 24, freq: 1.15, phase: 4.8, baseHeight: 118, scale: 0.92, flapRate: 11.8, scatter: 0 },
    { species: 0, homeRatio: 0.23, ampX: 44, ampY: 22, freq: 0.86, phase: 2.6, baseHeight: 104, scale: 0.90, flapRate: 9.4, scatter: 0 },
    { species: 1, homeRatio: 0.75, ampX: 56, ampY: 30, freq: 1.08, phase: 5.5, baseHeight: 94, scale: 0.94, flapRate: 10.9, scatter: 0 },
  ];

  // World Mode Coastal Trail & Cottage Garden Butterflies (10 world-anchored PNG butterflies)
  const worldButterflies = [
    { species: 0, baseWorldX: 285, ampX: 46, ampY: 24, freq: 0.95, phase: 0.4, baseHeight: 74, scale: 0.86, flapRate: 10.0, scatter: 0 },
    { species: 1, baseWorldX: 615, ampX: 54, ampY: 28, freq: 1.12, phase: 1.7, baseHeight: 88, scale: 0.82, flapRate: 11.2, scatter: 0 },
    { species: 0, baseWorldX: 930, ampX: 48, ampY: 22, freq: 1.02, phase: 2.9, baseHeight: 78, scale: 0.88, flapRate: 9.6, scatter: 0 },
    { species: 1, baseWorldX: 1320, ampX: 58, ampY: 26, freq: 0.88, phase: 4.1, baseHeight: 92, scale: 0.84, flapRate: 10.8, scatter: 0 },
    { species: 0, baseWorldX: 1735, ampX: 50, ampY: 25, freq: 1.18, phase: 0.9, baseHeight: 80, scale: 0.90, flapRate: 10.2, scatter: 0 },
    { species: 1, baseWorldX: 2140, ampX: 60, ampY: 30, freq: 0.96, phase: 3.3, baseHeight: 96, scale: 0.80, flapRate: 11.6, scatter: 0 },
    { species: 0, baseWorldX: 2560, ampX: 52, ampY: 24, freq: 1.06, phase: 5.2, baseHeight: 76, scale: 0.88, flapRate: 9.8, scatter: 0 },
    { species: 1, baseWorldX: 3020, ampX: 56, ampY: 28, freq: 1.22, phase: 2.2, baseHeight: 88, scale: 0.84, flapRate: 11.0, scatter: 0 },
    { species: 0, baseWorldX: 3440, ampX: 48, ampY: 24, freq: 0.92, phase: 4.6, baseHeight: 82, scale: 0.86, flapRate: 10.4, scatter: 0 },
    { species: 1, baseWorldX: 4160, ampX: 54, ampY: 26, freq: 1.10, phase: 1.1, baseHeight: 86, scale: 0.90, flapRate: 11.4, scatter: 0 },
  ];

  let audioCtx = null;
  function playRuneChime(freqBase) {
    if (!state.soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      [freqBase, freqBase * 1.25, freqBase * 1.5].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.075);
        gain.gain.setValueAtTime(0.001, now + idx * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.075 + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.075 + 0.5);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.075);
        osc.stop(now + idx * 0.075 + 0.55);
      });
    } catch (_) {
      /* ignore autoplay restrictions */
    }
  }

  const spores = Array.from({ length: 34 }, (_, i) => ({
    x: Math.random(),
    y: 0.14 + Math.random() * 0.78,
    radius: 1.4 + (i % 3) * 0.85,
    speedY: -0.008 - Math.random() * 0.015,
    driftAmp: 0.004 + Math.random() * 0.007,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.3 + Math.random() * 0.45,
    warm: i % 4 === 0,
  }));

  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: (i * 0.6180339) % 1,
    y: 0.05 + ((i * 0.371) % 0.42),
    r: 1 + (i % 2),
    phase: i * 0.9,
  }));

  function getPlayerScreenAnchorRatio() {
    if (state.height < 500) return 0.56;
    return state.width < 780 ? 0.44 : 0.64;
  }

  function getAdaptiveDpr() {
    const rawDpr = window.devicePixelRatio || 1;
    const cap = isLowEndDevice ? 1.25 : 2;
    return Math.min(rawDpr, cap);
  }

  function updateDimensions() {
    const isRot = document.documentElement.classList.contains('is-mobile-world-landscape') && state.mode === 'world';
    const w = canvas.clientWidth || (isRot ? window.innerHeight : window.innerWidth);
    const h = canvas.clientHeight || (isRot ? window.innerWidth : window.innerHeight);
    state.width = Math.max(280, Math.round(w));
    state.height = Math.max(240, Math.round(h));
    state.dpr = getAdaptiveDpr();
    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function getCanvasLogicalPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (document.documentElement.classList.contains('is-mobile-world-landscape') && state.mode === 'world') {
      return {
        x: ((clientY - rect.top) / Math.max(1, rect.height)) * state.width,
        y: ((rect.right - clientX) / Math.max(1, rect.width)) * state.height,
      };
    }
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * state.width,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * state.height,
    };
  }

  function emitZoneEvent(eventName, detail) {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
  }

  function updateUnlockedHUD() {
    const unlockedCount = ZONES.filter((z, idx) => idx > 0 && z.unlocked).length;
    const trailPct = Math.round(Math.max(0, state.playerWorldX - 390) / (state.worldMaxX - 390) * 100);
    if (unlockedBadgeEl) {
      unlockedBadgeEl.textContent = `${trailPct}% · Houses: ${unlockedCount} / 5`;
    }

    if (state.mode !== 'world') {
      if (shrinePromptEl) shrinePromptEl.hidden = true;
      return;
    }

    let foundIdx = null;
    for (let i = 1; i < ZONES.length; i++) {
      const z = ZONES[i];
      if (Math.abs(state.playerWorldX - z.worldX) <= 230) {
        foundIdx = i;
        break;
      }
    }
    state.nearbyZoneIdx = foundIdx;

    if (foundIdx !== null) {
      const target = ZONES[foundIdx];
      if (!target.unlocked) {
        if (shrinePromptEl) {
          shrinePromptEl.hidden = false;
          shrinePromptEl.textContent = `Press [E] or tap "Companion" to visit ${target.label}`;
        }
        if (commandBtn) {
          commandBtn.classList.add('is-pulsing');
          commandBtn.textContent = `Companion (${target.label})`;
        }
        return;
      }
      if (state.activeZoneIdx !== foundIdx) {
        if (shrinePromptEl) {
          shrinePromptEl.hidden = false;
          shrinePromptEl.textContent = `Press [E] or tap "Companion" to view ${target.label}`;
        }
        if (commandBtn) {
          commandBtn.classList.remove('is-pulsing');
          commandBtn.textContent = `Companion (${target.label})`;
        }
        return;
      }
    } else if (state.playerWorldX < 420 && state.activeZoneIdx !== 0) {
      state.activeZoneIdx = 0;
      emitZoneEvent('lana:zone-change', { index: 0, zone: ZONES[0] });
    }

    if (shrinePromptEl) shrinePromptEl.hidden = true;
    if (commandBtn) {
      commandBtn.classList.remove('is-pulsing');
      commandBtn.textContent = 'Companion [E]';
    }
  }

  function unlockZoneNow(zoneIdx) {
    if (zoneIdx < 0 || zoneIdx >= ZONES.length) return;
    const zone = ZONES[zoneIdx];
    const wasLocked = !zone.unlocked;
    zone.unlocked = true;
    state.activeZoneIdx = zoneIdx;

    if (wasLocked && zone.runeX !== null) {
      state.effects.push({ worldX: zone.runeX, radius: 14, alpha: 0.95 });
      playRuneChime(392 + zoneIdx * 55);
    }

    emitZoneEvent('lana:zone-unlocked', { index: zoneIdx, zone, zones: ZONES });
    emitZoneEvent('lana:zone-change', { index: zoneIdx, zone });
    updateUnlockedHUD();
  }

  function startCompanionUnlock(zoneIdx) {
    if (zoneIdx === null || zoneIdx === undefined || zoneIdx <= 0) {
      if (state.compState === 'follow') {
        state.compState = 'hop';
        state.compStateTimer = 0.56;
        playRuneChime(523.25);
      }
      return;
    }

    const z = ZONES[zoneIdx];
    if (!z || z.runeX === null) return;
    if (z.unlocked) {
      state.activeZoneIdx = zoneIdx;
      emitZoneEvent('lana:zone-change', { index: zoneIdx, zone: z });
      state.compState = 'hop';
      state.compStateTimer = 0.5;
      return;
    }

    state.compTargetZoneIdx = zoneIdx;
    state.compRuneX = z.runeX;
    state.compState = 'dash_to_rune';
    state.compStateTimer = 0;
  }

  function clampWorldX(worldX) {
    return Math.max(ANIM_CONFIG.worldMinX, Math.min(state.worldMaxX, worldX));
  }

  function walkToZone(zoneIdx, autoUnlock = true) {
    if (zoneIdx < 0 || zoneIdx >= ZONES.length) return;
    const z = ZONES[zoneIdx];
    state.wheelTargetX = null;
    state.autoWalkTargetX = clampWorldX(z.worldX);
    state.autoUnlockAfterWalk = autoUnlock;
    if (z.unlocked) {
      state.activeZoneIdx = zoneIdx;
      emitZoneEvent('lana:zone-change', { index: zoneIdx, zone: z });
    }
  }

  function walkToWorldX(worldX) {
    state.wheelTargetX = null;
    state.autoUnlockAfterWalk = false;
    state.autoWalkTargetX = clampWorldX(worldX);
  }

  function clearActivePanel() {
    state.activeZoneIdx = 0;
    emitZoneEvent('lana:zone-change', { index: 0, zone: ZONES[0] });
  }

  function setMode(mode) {
    if (mode === 'world' || mode === 'read') {
      state.mode = mode;
    } else if (mode === 'picker') {
      state.mode = 'read';
    }
    updateDimensions();
    if (mode === 'world') {
      state.autoWalkTargetX = null;
      state.wheelTargetX = null;
      state.cameraX = Math.max(0, state.playerWorldX - state.width * getPlayerScreenAnchorRatio());
      updateUnlockedHUD();
    }
    renderFrame();
  }

  function setTheme(theme) {
    state.theme = theme === 'night' ? 'night' : 'day';
    renderFrame();
  }

  function setSoundEnabled(enabled) {
    state.soundEnabled = Boolean(enabled);
  }

  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea') return;
    if (state.mode !== 'world') return;

    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      state.keys.left = true;
      state.autoWalkTargetX = null;
      state.wheelTargetX = null;
      emitZoneEvent('lana:player-move');
    }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      state.keys.right = true;
      state.autoWalkTargetX = null;
      state.wheelTargetX = null;
      emitZoneEvent('lana:player-move');
    }
    if (e.key === 'e' || e.key === 'E' || e.key === ' ') {
      if (e.key === ' ' && tag === 'button') return;
      if (e.key === ' ') e.preventDefault();
      startCompanionUnlock(state.nearbyZoneIdx);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = false;
  });

  window.addEventListener('blur', () => {
    state.keys.left = false;
    state.keys.right = false;
    state.holdDir = 0;
  });

  window.addEventListener(
    'wheel',
    (e) => {
      if (state.mode !== 'world') return;
      // Strictly never move World character while any house chapter drawer or UI panel is open/scrolled
      if (state.activeZoneIdx > 0 || document.querySelector('.zone-panel.is-active-zone')) return;
      const onOverlay =
        e.target &&
        e.target.closest &&
        e.target.closest('.zone-panel, .zone-drawer-scroll, .world-welcome-bubble, .world-topbar, .world-game-hud');
      if (onOverlay) return;

      state.autoWalkTargetX = null;
      state.autoUnlockAfterWalk = false;
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) > 2) {
        const baseTarget = state.wheelTargetX !== null ? state.wheelTargetX : state.playerWorldX;
        const unclamped = baseTarget + delta * ANIM_CONFIG.wheelDistScale;
        const maxMin = Math.max(ANIM_CONFIG.worldMinX, state.playerWorldX - ANIM_CONFIG.wheelMaxLead);
        const maxMax = Math.min(state.worldMaxX, state.playerWorldX + ANIM_CONFIG.wheelMaxLead);
        state.wheelTargetX = Math.max(maxMin, Math.min(maxMax, clampWorldX(unclamped)));
        emitZoneEvent('lana:player-move');
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'pointermove',
    (e) => {
      const pt = getCanvasLogicalPoint(e.clientX, e.clientY);
      state.pointerX = (pt.x / Math.max(1, state.width) - 0.5) * 2;
    },
    { passive: true }
  );

  // Clicking Home Picker meadow triggers playful cat pounce & butterfly scatter!
  // Clicking in World Mode walks smoothly to clicked Home / Signpost / Village House or open trail point!
  canvas.addEventListener('click', (e) => {
    const pt = getCanvasLogicalPoint(e.clientX, e.clientY);
    const clickScreenX = pt.x;
    const clickScreenY = pt.y;

    if (state.mode === 'picker') {
      if (clickScreenY > state.height * 0.42) {
        state.pickerPounce = 0.72;
        pickerButterflies.forEach((bf) => { bf.scatter = 0.9; });
        for (let i = 0; i < 6; i++) {
          state.pickerSparks.push({
            x: clickScreenX + (Math.random() - 0.5) * 44,
            y: clickScreenY - 20 + (Math.random() - 0.5) * 24,
            vy: -28 - Math.random() * 24,
            vx: (Math.random() - 0.5) * 28,
            life: 0.9,
            s: 4 + Math.random() * 4,
          });
        }
      }
      return;
    }

    if (state.mode !== 'world' || clickScreenY < state.height * 0.36) return;
    const clickWorldX = clickScreenX + Math.round(state.cameraX);
    if (clickWorldX < 360) {
      walkToZone(0, false);
      startCompanionUnlock(null);
      return;
    }
    for (let i = 1; i < ZONES.length; i++) {
      const z = ZONES[i];
      const houseGroundY = getGroundYAtWorldX(z.runeX, 1.0);
      if (Math.abs(clickWorldX - z.runeX) <= 135 && clickScreenY <= houseGroundY + 12) {
        walkToZone(i, true);
        emitZoneEvent('lana:player-move');
        return;
      }
    }
    walkToWorldX(clickWorldX);
    emitZoneEvent('lana:player-move');
  });

  function suppressTouchSelection(el) {
    if (!el) return;
    const prevent = (e) => {
      if (e && e.cancelable) e.preventDefault();
    };
    el.addEventListener('contextmenu', prevent);
    el.addEventListener('selectstart', prevent);
  }

  function clearActiveTextSelection() {
    if (window.getSelection) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.removeAllRanges) {
        sel.removeAllRanges();
      }
    }
  }

  function bindHoldButton(btn, dir) {
    if (!btn) return;
    suppressTouchSelection(btn);
    const start = (e) => {
      if (e && e.cancelable) e.preventDefault();
      clearActiveTextSelection();
      state.autoWalkTargetX = null;
      state.wheelTargetX = null;
      state.holdDir = dir;
      emitZoneEvent('lana:player-move');
    };
    const end = () => {
      if (state.holdDir === dir) state.holdDir = 0;
    };
    btn.addEventListener('touchstart', start, { passive: false });
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    btn.addEventListener('pointerdown', start);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  bindHoldButton(walkLeftBtn, -1);
  bindHoldButton(walkRightBtn, 1);

  suppressTouchSelection(canvas);
  suppressTouchSelection(document.getElementById('worldGameHud'));
  suppressTouchSelection(document.getElementById('soundBtn'));
  suppressTouchSelection(document.querySelector('.world-topbar'));

  if (commandBtn) {
    suppressTouchSelection(commandBtn);
    commandBtn.addEventListener('click', () => {
      clearActiveTextSelection();
      startCompanionUnlock(state.nearbyZoneIdx);
      if (reducedMotion) renderFrame();
    });
  }

  function getLedgeDrawParams() {
    const h = state.height;
    let ledgeH;
    if (h < 500) {
      ledgeH = Math.max(96, Math.round(h * 0.32));
    } else if (state.mode === 'picker' && state.width < 780) {
      ledgeH = Math.max(132, Math.min(200, Math.round(h * 0.235)));
    } else {
      ledgeH = Math.max(200, Math.min(280, Math.round(h * 0.31)));
    }
    const ledgeY = h - ledgeH + (h < 500 ? 4 : 10);
    const img = images.ledge;
    const aspect = img && img.complete && img.naturalWidth > 0 ? img.naturalWidth / img.naturalHeight : 2400 / 361;
    const drawW = Math.max(state.width + 80, Math.round(ledgeH * aspect));
    return { ledgeH, ledgeY, drawW };
  }

  function getGroundYAtWorldX(worldX, speedFactor) {
    const { ledgeH, ledgeY, drawW } = getLedgeDrawParams();
    // Locked steady environment: zero cursor-move jitter
    const sampleU = (worldX * speedFactor) / drawW;
    const ratio = sampleGroundRatio(sampleU);
    return Math.round(ledgeY) + ledgeH * ratio;
  }

  function dampFactor(rate, dt) {
    return 1 - Math.exp(-rate * dt);
  }

  function approachValue(current, target, maxDelta) {
    const diff = target - current;
    if (Math.abs(diff) <= maxDelta) return target;
    return current + Math.sign(diff) * maxDelta;
  }

  function getSpriteHeights() {
    const compactLandscape = state.height < 500;
    const travH = compactLandscape
      ? Math.max(68, Math.min(108, Math.round(state.height * 0.235)))
      : Math.max(118, Math.min(168, Math.round(state.height * 0.185)));
    const compH = Math.round(travH * 0.46);
    return { compactLandscape, travH, compH };
  }

  function getPlayerStepPx(travH) {
    return Math.max(ANIM_CONFIG.playerStepMinPx, travH * ANIM_CONFIG.playerStepRatio);
  }

  function getCatStepPx(compH) {
    return Math.max(ANIM_CONFIG.catStepMinPx, compH * ANIM_CONFIG.catStepRatio);
  }

  function getCatRestWorldX() {
    const raw = state.playerWorldX - state.compSideDir * ANIM_CONFIG.catRestDist;
    return Math.max(36, Math.min(state.worldMaxX - 36, raw));
  }

  function drawTiledLayer(img, speedFactor, topY, drawH, camX) {
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const aspect = img.naturalWidth / img.naturalHeight;
    const drawW = Math.max(state.width + 80, Math.round(drawH * aspect));
    const roundedTopY = Math.round(topY);
    // Align tile origin onto the same integer pixel grid as grounded sprites
    const shift = Math.round(((camX * speedFactor) % drawW + drawW) % drawW);

    for (let x = -shift - drawW; x < state.width + drawW; x += drawW) {
      ctx.drawImage(img, x, roundedTopY, drawW + 1, drawH);
    }
  }

  function drawGroundShadow(cx, gy, radiusX, alpha) {
    ctx.save();
    ctx.fillStyle = `rgba(11, 27, 22, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), Math.round(gy + 1), radiusX, Math.max(4, radiusX * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Stabilizes head/neck alignment across 7 cells (240x240) of traveler_sheet.png while keeping bot_gap === 0
  const TRAV_ANCHOR_X = [0, 0.7, 1.4, -0.2, 0.7, 1.4, -0.2];
  function drawGroundedSprite(sheet, cols, frameIdx, cx, footY, targetH, dir = 1, scaleY = 1) {
    if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
    const cellW = sheet.naturalWidth / cols;
    const cellH = sheet.naturalHeight;
    const aspect = cellW / cellH;
    const drawH = Math.round(targetH * scaleY);
    const drawW = Math.round(targetH * aspect);
    const ox = (TRAV_ANCHOR_X[frameIdx] || 0) * (targetH / cellH);
    const sx = frameIdx * cellW;

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    if (dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx, 0, cellW, cellH, Math.round(-drawW / 2 + ox), -drawH, drawW, drawH);
    ctx.restore();
  }

  // Stabilizes torso/spine center & bottom paw contact across 8 cells (240x180) of companion_sheet.png
  const COMP_ANCHOR_X = [3.5, -0.6, 0.8, -0.6, 0.8, -0.5, 0.8, 0.2];
  const COMP_ANCHOR_Y = [1, 0, 0, 0, 1, 1, 0, 1];
  function drawCompanionSprite(frameIdx, cx, footY, targetH, dir = 1, scaleY = 1) {
    const sheet = images.companion;
    if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return;
    const cellW = sheet.naturalWidth / 8;
    const cellH = sheet.naturalHeight;
    const aspect = cellW / cellH;
    const drawH = Math.round(targetH * scaleY);
    const drawW = Math.round(targetH * aspect);
    const s = targetH / cellH;
    const ox = (COMP_ANCHOR_X[frameIdx] || 0) * s;
    const oy = (COMP_ANCHOR_Y[frameIdx] || 0) * s;

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY));
    if (dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(sheet, frameIdx * cellW, 0, cellW, cellH, Math.round(-drawW / 2 + ox), Math.round(-drawH + oy), drawW, drawH);
    ctx.restore();
  }

  function spawnWorldDust(worldX, gy) {
    if (state.dust.length > 18) return;
    state.dust.push({
      worldX: worldX + (Math.random() - 0.5) * 14,
      y: gy - 1 - Math.random() * 4,
      vx: -state.facing * (25 + Math.random() * 30),
      vy: -12 - Math.random() * 14,
      alpha: 0.45,
      r: 2.4 + Math.random() * 2.4,
    });
  }

  function updateWorldAnimationFrames() {
    const { travH, compH } = getSpriteHeights();
    if (state.playerWalking) {
      const travStepPx = getPlayerStepPx(travH);
      const walkIdx = Math.floor(state.walkDist / travStepPx) % ANIM_CONFIG.playerWalkFrames.length;
      state.walkFrame = ANIM_CONFIG.playerWalkFrames[walkIdx];
    } else {
      state.walkFrame = 0;
    }

    if (state.compState === 'leap_to_rune' || state.compState === 'return_to_player' || state.compState === 'hop') {
      state.compFrame = state.compJumpY > 6 ? 7 : 6;
    } else if (state.compState === 'dash_to_rune' || (state.compState === 'follow' && state.compWalking)) {
      const catStepPx = getCatStepPx(compH);
      const catIdx = Math.floor(state.compWalkDist / catStepPx) % ANIM_CONFIG.catWalkFrames.length;
      state.compFrame = ANIM_CONFIG.catWalkFrames[catIdx];
    } else {
      state.compFrame = 0;
    }
  }

  function stepWorldSubstep(dt) {
    state.worldTime += dt;
    const manualDir = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0) + state.holdDir;
    let clampedDir = Math.max(-1, Math.min(1, manualDir));
    let targetWorldX = null;
    let maxSpeed = ANIM_CONFIG.playerWalkSpeed;
    let isAutoTarget = false;

    if (clampedDir === 0) {
      if (state.autoWalkTargetX !== null) {
        targetWorldX = state.autoWalkTargetX;
        maxSpeed = ANIM_CONFIG.playerAutoSpeed;
        isAutoTarget = true;
      } else if (state.wheelTargetX !== null) {
        targetWorldX = state.wheelTargetX;
        maxSpeed = ANIM_CONFIG.playerWalkSpeed;
      }
    }

    let desiredVel = clampedDir * maxSpeed;
    if (targetWorldX !== null) {
      const dxTarget = targetWorldX - state.playerWorldX;
      const distTarget = Math.abs(dxTarget);
      if (distTarget <= ANIM_CONFIG.playerAutoStopDist && Math.abs(state.playerVelX) <= ANIM_CONFIG.playerStopSpeed + 12) {
        desiredVel = 0;
        if (distTarget <= 0.05) {
          state.playerWorldX = targetWorldX;
          state.playerVelX = 0;
          if (isAutoTarget) {
            state.autoWalkTargetX = null;
            if (state.autoUnlockAfterWalk) {
              state.autoUnlockAfterWalk = false;
              updateUnlockedHUD();
              if (state.nearbyZoneIdx !== null && !ZONES[state.nearbyZoneIdx].unlocked) {
                startCompanionUnlock(state.nearbyZoneIdx);
              }
            }
          } else {
            state.wheelTargetX = null;
          }
        } else {
          clampedDir = dxTarget > 0 ? 1 : -1;
          desiredVel = clampedDir * Math.min(maxSpeed, Math.max(ANIM_CONFIG.playerStopSpeed + 4, distTarget / Math.max(0.001, dt)));
        }
      } else {
        clampedDir = dxTarget > 0 ? 1 : -1;
        const safeSpeed = Math.sqrt(2 * ANIM_CONFIG.playerDecel * distTarget);
        desiredVel = clampedDir * Math.min(maxSpeed, safeSpeed);
      }
    }

    // Stop wall-flicker when pressing directly against left or right world boundaries
    if (
      (state.playerWorldX <= ANIM_CONFIG.worldMinX + 0.05 && desiredVel < 0) ||
      (state.playerWorldX >= state.worldMaxX - 0.05 && desiredVel > 0)
    ) {
      desiredVel = 0;
      if (Math.sign(state.playerVelX) !== Math.sign(desiredVel) || desiredVel === 0) {
        state.playerVelX = 0;
      }
    }

    if (clampedDir !== 0) {
      state.facing = clampedDir;
      state.idleTime = 0;
    } else {
      state.idleTime += dt;
    }

    const accelerating =
      Math.abs(desiredVel) > Math.abs(state.playerVelX) &&
      (state.playerVelX === 0 || Math.sign(desiredVel) === Math.sign(state.playerVelX));
    const accelRate = accelerating ? ANIM_CONFIG.playerAccel : ANIM_CONFIG.playerDecel;
    state.playerVelX = approachValue(state.playerVelX, desiredVel, accelRate * dt);

    if (desiredVel === 0 && Math.abs(state.playerVelX) <= ANIM_CONFIG.playerStopSpeed) {
      state.playerVelX = 0;
    }

    const prevX = state.playerWorldX;
    if (Math.abs(state.playerVelX) > 0) {
      let nextX = clampWorldX(prevX + state.playerVelX * dt);
      if (targetWorldX !== null && Math.sign(nextX - targetWorldX) !== Math.sign(prevX - targetWorldX)) {
        nextX = targetWorldX;
        state.playerVelX = 0;
      }
      state.playerWorldX = nextX;
    }

    const signedMove = state.playerWorldX - prevX;
    const moved = Math.abs(signedMove);
    const shouldWalk =
      moved > 0.01 &&
      (state.playerWalking || Math.abs(state.playerVelX) >= ANIM_CONFIG.playerStopSpeed || desiredVel !== 0);

    if (shouldWalk) {
      state.playerWalking = true;
      state.walkDist += moved;
      const moveDir = Math.sign(signedMove);
      if (moveDir === state.compSideDir) {
        state.oppWalkAccum = 0;
      } else if (moveDir === -state.compSideDir) {
        state.oppWalkAccum += moved;
        if (state.oppWalkAccum >= ANIM_CONFIG.catSideFlipDist) {
          state.compSideDir = moveDir;
          state.oppWalkAccum = 0;
        }
      }
      if (Math.random() < dt * 7) {
        spawnWorldDust(state.playerWorldX - state.facing * 12, getGroundYAtWorldX(state.playerWorldX, 1.0));
      }
      updateUnlockedHUD();
    } else {
      if (state.playerWalking) {
        state.playerWalking = false;
        state.walkDist = 0;
      }
      state.playerVelX = 0;
    }

    // Gently excite nearby World Mode butterflies as Boy & Cat stroll by
    worldButterflies.forEach((bf) => {
      if (bf.scatter > 0) bf.scatter = Math.max(0, bf.scatter - dt);
      const bx = bf.baseWorldX + Math.sin(state.worldTime * bf.freq + bf.phase) * bf.ampX;
      if (Math.abs(state.playerWorldX - bx) < 110 && bf.scatter <= 0) {
        bf.scatter = 0.85;
      }
    });

    const anchorRatio = getPlayerScreenAnchorRatio();
    const targetCam = Math.max(0, state.playerWorldX - state.width * anchorRatio);
    state.cameraX += (targetCam - state.cameraX) * dampFactor(ANIM_CONFIG.cameraFollowRate, dt);

    // Periodic subtle hearth smoke over Coastal Home
    if (state.cameraX < 520 && Math.random() < dt * 2.2 && state.smoke.length < 12) {
      state.smoke.push({ worldX: 250 + (Math.random() - 0.5) * 10, offsetY: 0, alpha: 0.48, r: 4 + Math.random() * 4 });
    }

    // Companion Cat State Machine (kinematic acceleration/braking, start/stop hysteresis, no snap sliding)
    const restWorldX = getCatRestWorldX();
    if (state.compState === 'follow') {
      const dx = restWorldX - state.compWorldX;
      const dist = Math.abs(dx);
      const dir = dx >= 0 ? 1 : -1;

      if (!state.compWalking && dist >= ANIM_CONFIG.catStartDist) {
        state.compWalking = true;
        state.compWalkDist = 0;
      }

      if (state.compWalking) {
        const stopBrakeSpeed = Math.sqrt(2 * ANIM_CONFIG.catDecel * Math.max(0, dist - ANIM_CONFIG.catStopDist * 0.5));
        const restFollowVel = state.playerWalking ? state.playerVelX : 0;
        const desiredCatVel = dist <= ANIM_CONFIG.catStopDist
          ? restFollowVel
          : Math.max(-ANIM_CONFIG.catMaxSpeed, Math.min(ANIM_CONFIG.catMaxSpeed, restFollowVel + dir * stopBrakeSpeed));
        const catAccelStep =
          Math.abs(desiredCatVel) > Math.abs(state.compVelX) &&
          (state.compVelX === 0 || Math.sign(desiredCatVel) === Math.sign(state.compVelX))
            ? ANIM_CONFIG.catAccel
            : ANIM_CONFIG.catDecel;
        state.compVelX = approachValue(state.compVelX, desiredCatVel, catAccelStep * dt);
        state.compVelX = Math.max(-ANIM_CONFIG.catMaxSpeed, Math.min(ANIM_CONFIG.catMaxSpeed, state.compVelX));

        const prevCatX = state.compWorldX;
        let nextCatX = prevCatX + state.compVelX * dt;
        // Match target speed without snapping to zero if the player is still moving
        if (Math.abs(state.compVelX - restFollowVel) > 0 && Math.sign(restWorldX - nextCatX) !== Math.sign(restWorldX - prevCatX)) {
          nextCatX = restWorldX;
          state.compVelX = restFollowVel;
        }
        state.compWorldX = nextCatX;
        const catMoved = Math.abs(nextCatX - prevCatX);
        state.compWalkDist += catMoved;

        const remaining = Math.abs(restWorldX - state.compWorldX);
        if (Math.abs(state.compVelX) > 4) {
          state.compFacing = state.compVelX > 0 ? 1 : -1;
        }
        if (
          catMoved < 0.05 &&
          !state.playerWalking &&
          remaining <= ANIM_CONFIG.catStopDist &&
          Math.abs(state.compVelX) <= ANIM_CONFIG.catStopSpeed
        ) {
          state.compVelX = 0;
          state.compWalking = false;
          state.compWalkDist = 0;
        }
      } else {
        state.compVelX = 0;
        const lookToPlayer = state.playerWorldX - state.compWorldX;
        state.compFacing = state.compSideDir === state.facing || Math.abs(lookToPlayer) < 12
          ? state.facing
          : (lookToPlayer >= 0 ? 1 : -1);
      }
      state.compJumpY = 0;
    } else if (state.compState === 'hop') {
      state.compVelX = 0;
      state.compWalking = false;
      state.compWalkDist = 0;
      state.compStateTimer -= dt;
      const p = 1 - Math.max(0, state.compStateTimer / 0.56);
      state.compJumpY = Math.sin(p * Math.PI) * 32;
      if (state.compStateTimer <= 0) {
        state.compState = 'follow';
        state.compJumpY = 0;
      }
    } else if (state.compState === 'dash_to_rune') {
      const targetX = state.compRuneX - 68;
      const dx = targetX - state.compWorldX;
      state.compFacing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) <= 18) {
        state.compWorldX = targetX;
        state.compVelX = 0;
        state.compWalking = false;
        state.compWalkDist = 0;
        state.compState = 'leap_to_rune';
        state.compStateTimer = 0.44;
        state.compStartX = targetX;
      } else {
        state.compWalking = true;
        const step = Math.sign(dx) * Math.min(Math.abs(dx), ANIM_CONFIG.catDashSpeed * dt);
        state.compWorldX += step;
        state.compVelX = Math.sign(dx) * ANIM_CONFIG.catDashSpeed;
        state.compWalkDist += Math.abs(step);
      }
    } else if (state.compState === 'leap_to_rune') {
      state.compVelX = 0;
      state.compWalking = false;
      state.compWalkDist = 0;
      state.compStateTimer -= dt;
      const t = 1 - Math.max(0, state.compStateTimer / 0.44);
      state.compWorldX = state.compStartX + (state.compRuneX - state.compStartX) * t;
      const peakH = 68;
      const endH = 26;
      state.compJumpY = (1 - t) * 4 * peakH * t + t * endH;
      if (state.compStateTimer <= 0) {
        state.compWorldX = state.compRuneX;
        state.compJumpY = endH;
        state.compState = 'sit_on_rune';
        state.compStateTimer = 0.45;
        unlockZoneNow(state.compTargetZoneIdx);
      }
    } else if (state.compState === 'sit_on_rune') {
      state.compVelX = 0;
      state.compWalking = false;
      state.compStateTimer -= dt;
      if (state.compStateTimer <= 0) {
        state.compState = 'return_to_player';
        state.compStateTimer = 0.38;
        state.compStartX = state.compWorldX;
      }
    } else if (state.compState === 'return_to_player') {
      state.compVelX = 0;
      state.compWalking = false;
      state.compWalkDist = 0;
      state.compStateTimer -= dt;
      const t = 1 - Math.max(0, state.compStateTimer / 0.38);
      state.compFacing = restWorldX >= state.compStartX ? 1 : -1;
      state.compWorldX = state.compStartX + (restWorldX - state.compStartX) * t;
      state.compJumpY = (1 - t) * 26 + Math.sin(t * Math.PI) * 28;
      if (state.compStateTimer <= 0) {
        state.compJumpY = 0;
        state.compState = 'follow';
      }
    }

    for (let i = state.effects.length - 1; i >= 0; i--) {
      const fx = state.effects[i];
      fx.radius += 260 * dt;
      fx.alpha -= 1.25 * dt;
      if (fx.alpha <= 0) state.effects.splice(i, 1);
    }
  }

  function stepSimulation(dt) {
    const safeDt = Math.min(0.06, Math.max(0, dt));
    if (safeDt <= 0) return;

    if (state.mode === 'picker') {
      state.pickerPlayTime += safeDt;
      if (state.pickerPounce > 0) state.pickerPounce = Math.max(0, state.pickerPounce - safeDt);
      pickerButterflies.forEach((bf) => {
        if (bf.scatter > 0) bf.scatter = Math.max(0, bf.scatter - safeDt);
      });
      for (let i = state.pickerSparks.length - 1; i >= 0; i--) {
        const sp = state.pickerSparks[i];
        sp.x += sp.vx * safeDt;
        sp.y += sp.vy * safeDt;
        sp.life -= safeDt * 1.1;
        if (sp.life <= 0) state.pickerSparks.splice(i, 1);
      }
    } else if (state.mode === 'world') {
      const subSteps = Math.max(1, Math.ceil(safeDt / ANIM_CONFIG.maxSimSubstep));
      const subDt = safeDt / subSteps;
      for (let s = 0; s < subSteps; s += 1) {
        stepWorldSubstep(subDt);
      }
      updateWorldAnimationFrames();
    }

    for (let i = state.dust.length - 1; i >= 0; i--) {
      const d = state.dust[i];
      d.worldX += d.vx * safeDt;
      d.y += d.vy * safeDt;
      d.alpha -= safeDt * 0.9;
      if (d.alpha <= 0) state.dust.splice(i, 1);
    }

    for (let i = state.smoke.length - 1; i >= 0; i--) {
      const sm = state.smoke[i];
      sm.offsetY += 26 * safeDt;
      sm.worldX += 8 * safeDt;
      sm.r += 4 * safeDt;
      sm.alpha -= safeDt * 0.14;
      if (sm.alpha <= 0) state.smoke.splice(i, 1);
    }

    for (let i = 0; i < spores.length; i++) {
      const s = spores[i];
      s.y += s.speedY * safeDt;
      s.phase += safeDt * 1.35;
      if (s.y < -0.05) {
        s.y = 0.96;
        s.x = Math.random();
      }
    }
  }

  function getPickerSceneState(w, h, now) {
    // Calm unhurried full-screen meadow walk (~86 px/s -> turn -> walk backward) with continuous 60fps skeletal walk + U-turn!
    const t = state.pickerPlayTime;
    const sidePad = w < 500 ? Math.max(74, Math.round(w * 0.20)) : Math.max(96, w * 0.12);
    const leftX = sidePad;
    const rightX = Math.max(leftX + 80, w - sidePad);
    const span = Math.max(80, rightX - leftX);
    const trailGap = Math.min(70, Math.round(w * 0.145));
    const legDur = Math.max(4.6, span / 86);
    const pauseDur = 1.6;
    const halfCycle = legDur + pauseDur;
    const fullCycle = halfCycle * 2;
    const cyc = t % fullCycle;

    // Gentle trapezoid walk curve + smooth speed derivative for seamless ease-in / ease-out stride blend
    const walkCurve = (u) => {
      const c = Math.max(0, Math.min(1, u));
      if (c < 0.1) return (c * c) / 0.18;
      if (c > 0.9) {
        const d = 1 - c;
        return 1 - (d * d) / 0.18;
      }
      return (c - 0.05) / 0.90;
    };
    const walkBlendEnvelope = (u) => {
      const ramp = 0.09;
      if (u < ramp) return Math.max(0, u / ramp);
      if (u > 1 - ramp) return Math.max(0, (1 - u) / ramp);
      return 1;
    };

    let heroX = leftX;
    let heroFacing = 1;
    let heroFrame = 0;
    let heroBobY = 0;
    let heroWalkPhase = 0;
    let heroWalkBlend = 0;
    const heroScaleY = 1 + Math.sin(now * 0.0028) * 0.011;

    let catX = leftX - trailGap;
    let catFacing = 1;
    let catFrame = 0;
    let catLeapY = 0;
    let catTrotPhase = 0;
    let catWalkBlend = 0;
    let catScaleY = 1 + Math.sin(now * 0.0038) * 0.016;
    let catIsSitting = true;
    let catIsAirborne = false;
    let catIsCrouching = false;
    let orbitWonder = false;

    const walkSeq = ANIM_CONFIG.playerWalkFrames;
    const catTrotSeq = ANIM_CONFIG.catWalkFrames;
    const travStepPx = 15;
    const catStepPx = 12;

    if (cyc < legDur) {
      const u = cyc / legDur;
      const dist = span * walkCurve(u);
      heroX = leftX + dist;
      heroFacing = 1;
      heroWalkBlend = walkBlendEnvelope(u);
      heroWalkPhase = (dist / 50) * Math.PI;
      const moving = u > 0.02 && u < 0.98;
      if (moving) {
        heroFrame = walkSeq[Math.floor(dist / travStepPx) % walkSeq.length];
      }
      catFacing = 1;
      catX = heroX - trailGap + Math.sin(t * 1.7) * 5;
      catIsSitting = heroWalkBlend < 0.12;
      catWalkBlend = heroWalkBlend;
      catTrotPhase = (dist / 24) * Math.PI;
      if (u > 0.56 && u < 0.65) {
        const lp = (u - 0.56) / 0.09;
        catLeapY = Math.sin(lp * Math.PI) * 34;
        catFrame = 7;
        catIsAirborne = true;
        catIsSitting = false;
        catX += Math.sin(lp * Math.PI) * 18;
      } else if (moving) {
        catFrame = catTrotSeq[Math.floor(dist / catStepPx) % catTrotSeq.length];
      }
    } else if (cyc < halfCycle) {
      const p = cyc - legDur;
      heroX = rightX;
      heroFacing = p < 1.15 ? 1 : -1;
      catFacing = p < 1.05 ? 1 : -1;
      catX = p < 1.15 ? rightX - trailGap : rightX + trailGap;
      catIsSitting = true;
      orbitWonder = p < 1.1;
    } else if (cyc < halfCycle + legDur) {
      const u = (cyc - halfCycle) / legDur;
      const dist = span * walkCurve(u);
      heroX = rightX - dist;
      heroFacing = -1;
      heroWalkBlend = walkBlendEnvelope(u);
      heroWalkPhase = (dist / 50) * Math.PI;
      const moving = u > 0.02 && u < 0.98;
      if (moving) {
        heroFrame = walkSeq[Math.floor(dist / travStepPx) % walkSeq.length];
      }
      catFacing = -1;
      catX = heroX + trailGap - Math.sin(t * 1.7) * 5;
      catIsSitting = heroWalkBlend < 0.12;
      catWalkBlend = heroWalkBlend;
      catTrotPhase = (dist / 24) * Math.PI;
      if (u > 0.44 && u < 0.53) {
        const lp = (u - 0.44) / 0.09;
        catLeapY = Math.sin(lp * Math.PI) * 34;
        catFrame = 7;
        catIsAirborne = true;
        catIsSitting = false;
        catX -= Math.sin(lp * Math.PI) * 18;
      } else if (moving) {
        catFrame = catTrotSeq[Math.floor(dist / catStepPx) % catTrotSeq.length];
      }
    } else {
      const p = cyc - (halfCycle + legDur);
      heroX = leftX;
      heroFacing = p < 1.15 ? -1 : 1;
      catFacing = p < 1.05 ? -1 : 1;
      catX = p < 1.15 ? leftX + trailGap : leftX - trailGap;
      if (p >= 0.30 && p < 1.05) {
        const lp = (p - 0.30) / 0.75;
        catLeapY = Math.sin(lp * Math.PI) * 40;
        catFrame = 7;
        catIsAirborne = true;
        catIsSitting = false;
      } else if (p < 0.30) {
        catFrame = 6;
        catScaleY = 0.92;
        catIsCrouching = true;
        catIsSitting = false;
      } else {
        catIsSitting = true;
      }
      orbitWonder = p < 0.9;
    }

    if (state.pickerPounce > 0) {
      const p = 1 - state.pickerPounce / 0.72;
      catLeapY = Math.max(catLeapY, Math.sin(p * Math.PI) * 52);
      catFrame = 7;
      catScaleY = 1.04;
      catIsAirborne = true;
      catIsSitting = false;
    }

    // Smooth camera parallax tied calmly to Boy's stroll + ambient coastal drift
    const camX = (heroX - w * 0.5) * 0.42 + t * 10;
    const ledgeCamX = (heroX - w * 0.5) * 0.24;

    return {
      t,
      heroX,
      heroFacing,
      heroFrame,
      heroBobY,
      heroWalkPhase,
      heroWalkBlend,
      heroScaleY,
      catX,
      catFacing,
      catFrame,
      catLeapY,
      catTrotPhase,
      catWalkBlend,
      catScaleY,
      catIsSitting,
      catIsAirborne,
      catIsCrouching,
      orbitWonder,
      camX,
      ledgeCamX,
    };
  }

  function renderPickerButterflies(w, h, now, travH, compH, picker) {
    const t = picker.t;
    const heroX = picker.heroX;
    const catX = picker.catX;
    const heroGroundY = getGroundYAtWorldX(heroX + picker.ledgeCamX, 1.0);
    const catGroundY = getGroundYAtWorldX(catX + picker.ledgeCamX, 1.0);

    // Compute 6 live Monarch & Blue Morpho Butterfly paths spread across full meadow width
    const bfStates = pickerButterflies.map((bf, idx) => {
      let cx = w * bf.homeRatio + Math.sin(t * bf.freq + bf.phase) * bf.ampX + Math.sin(t * 0.45 + idx) * 18;
      let vx = Math.cos(t * bf.freq + bf.phase) * bf.ampX * bf.freq;
      let groundY = getGroundYAtWorldX(cx + picker.ledgeCamX, 1.0);
      const nearDuo = Math.min(Math.abs(cx - heroX), Math.abs(cx - catX)) < 110 ? 28 : 0;
      let lift = (bf.scatter > 0 ? Math.sin(bf.scatter * Math.PI) * 48 : 0) + nearDuo;
      let by = groundY - bf.baseHeight - Math.sin(t * bf.freq * 1.9 + bf.phase) * bf.ampY - lift;
      let vy = -Math.cos(t * bf.freq * 1.9 + bf.phase) * bf.ampY * bf.freq * 1.9;

      if (idx === 0 && picker.orbitWonder) {
        const orbitX = heroX + picker.heroFacing * 44 + Math.cos(t * 3.1) * 24;
        const orbitY = heroGroundY - travH * 0.56 + Math.sin(t * 3.8) * 14;
        cx = cx * 0.25 + orbitX * 0.75;
        by = by * 0.25 + orbitY * 0.75;
        groundY = getGroundYAtWorldX(cx + picker.ledgeCamX, 1.0);
      }

      if (idx === 1 && Math.abs(state.pointerX) > 0.05) {
        cx += state.pointerX * 36;
      }

      return {
        species: bf.species,
        x: cx,
        y: by,
        groundY,
        vx,
        vy,
        scale: bf.scale,
        flapRate: bf.flapRate * (bf.scatter > 0 || lift > 16 ? 1.5 : 1.0),
        phase: bf.phase,
      };
    });

    // Contact shadows along cliff ledge ground
    drawGroundShadow(heroX, heroGroundY, Math.round(travH * 0.19), 0.44);
    drawGroundShadow(catX, catGroundY, Math.round(compH * 0.34 * Math.max(0.5, 1 - picker.catLeapY / 140)), 0.40);

    // Draw real painted traveler_sheet.png & stabilized companion_sheet.png sprites
    if (images.traveler && images.traveler.complete && images.traveler.naturalWidth > 0) {
      drawGroundedSprite(images.traveler, 7, picker.heroFrame, heroX, heroGroundY + 1 - picker.heroBobY, travH, picker.heroFacing, picker.heroScaleY);
    }
    if (images.companion && images.companion.complete && images.companion.naturalWidth > 0) {
      drawCompanionSprite(picker.catFrame, catX, catGroundY + 1 - picker.catLeapY, compH, picker.catFacing, picker.catScaleY);
    }

    // Draw 6 Real-World PNG Butterflies
    const bfSheet = images.butterflies;
    const flapSeq = [0, 1, 2, 1, 3, 1];
    if (bfSheet && bfSheet.complete && bfSheet.naturalWidth > 0) {
      const fw = bfSheet.naturalWidth / 4;
      const fh = bfSheet.naturalHeight / 2;
      bfStates.forEach((bf) => {
        drawGroundShadow(bf.x, bf.groundY, 12, 0.22);
        const fIdx = flapSeq[Math.floor(t * bf.flapRate + bf.phase) % flapSeq.length];
        const drawSize = Math.round(fw * bf.scale);
        const angle = Math.atan2(bf.vy, bf.vx) + Math.PI / 2;
        ctx.save();
        ctx.translate(Math.round(bf.x), Math.round(bf.y));
        ctx.rotate(angle);
        ctx.drawImage(bfSheet, fIdx * fw, bf.species * fh, fw, fh, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        ctx.restore();
      });
    }

    // Layer 7 Foreground Silhouette Framing Grass Reeds at extreme outer bottom corners (fast 1.45x parallax, leaves central path clean)
    const fgShift = ((picker.ledgeCamX * 1.45) % 180 + 180) % 180;
    ctx.save();
    ctx.fillStyle = 'rgba(14, 34, 29, 0.85)';
    const edgeZones = [0, 1, 2, 3];
    edgeZones.forEach((k) => {
      const lx = -16 + ((k * 38 - fgShift * 0.25 + 160) % Math.max(68, w * 0.085));
      const rx = w - lx;
      [lx, rx].forEach((bx, sideIdx) => {
        const lean = Math.sin(now * 0.002 + k + sideIdx * 1.4) * 7;
        const bh = 36 + (k % 3) * 18;
        ctx.beginPath();
        ctx.moveTo(bx - 5, h + 2);
        ctx.quadraticCurveTo(bx + lean * 0.5, h - bh * 0.6, bx + lean, h - bh);
        ctx.quadraticCurveTo(bx + 6 + lean * 0.4, h - bh * 0.45, bx + 5, h + 2);
        ctx.fill();
      });
    });
    ctx.restore();

    if (picker.orbitWonder || picker.catLeapY > 16 || state.pickerSparks.length > 0) {
      ctx.save();
      if (picker.orbitWonder) {
        const pulse = 0.45 + Math.sin(t * 5) * 0.25;
        ctx.fillStyle = `rgba(242, 195, 90, ${pulse.toFixed(2)})`;
        ctx.fillRect(Math.round(bfStates[0].x - 12), Math.round(bfStates[0].y - 16), 5, 5);
        ctx.fillRect(Math.round(bfStates[0].x + 10), Math.round(bfStates[0].y + 8), 4, 4);
      }
      if (picker.catLeapY > 16) {
        ctx.strokeStyle = 'rgba(140, 234, 230, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(catX, catGroundY - compH * 0.45 - picker.catLeapY, 26, 0, Math.PI * 2);
        ctx.stroke();
      }
      state.pickerSparks.forEach((sp) => {
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = '#F2C35A';
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.s, sp.s);
      });
      ctx.restore();
    }
  }

  function renderFrame() {
    if (state.mode === 'read') return;

    const w = state.width;
    const h = state.height;
    const isNight = state.theme === 'night' && state.mode === 'world';
    const isPicker = state.mode === 'picker';
    const worldCamX = Math.round(state.cameraX);
    const now = performance.now();
    const picker = isPicker ? getPickerSceneState(w, h, now) : null;
    ctx.clearRect(0, 0, w, h);

    // 1. Atmospheric Sky Backdrop + Diagonal Warm Sunbeams (Home Mode)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (isNight) {
      skyGrad.addColorStop(0, '#131b31');
      skyGrad.addColorStop(0.6, '#1b2440');
      skyGrad.addColorStop(1, '#101a28');
    } else {
      skyGrad.addColorStop(0, '#7cb8c8');
      skyGrad.addColorStop(0.55, '#a8d5ee');
      skyGrad.addColorStop(1, '#265361');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    if (images.sky && images.sky.complete && images.sky.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = isNight ? 0.34 : 0.94;
      drawTiledLayer(images.sky, 0.08, 0, Math.max(h * 1.06, 680), isPicker ? picker.camX + now * 0.008 : worldCamX);
      ctx.restore();
    }

    if (isPicker) {
      // Soft diagonal Planet-of-Lana morning valley sunbeams
      ctx.save();
      const beamAlpha = 0.09 + Math.sin(now * 0.0008) * 0.025;
      const beamShift = Math.sin(now * 0.0003) * 28;
      [0.18, 0.46, 0.72].forEach((bxFrac, bi) => {
        const bx = w * bxFrac + beamShift * (bi + 1) * 0.4;
        const grad = ctx.createLinearGradient(bx - 120, 0, bx + 180, h * 0.76);
        grad.addColorStop(0, `rgba(255, 246, 212, ${(beamAlpha * (1 - bi * 0.14)).toFixed(3)})`);
        grad.addColorStop(0.7, 'rgba(255, 240, 195, 0.025)');
        grad.addColorStop(1, 'rgba(255, 240, 195, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(bx - 65, 0);
        ctx.lineTo(bx + 85, 0);
        ctx.lineTo(bx + 310, h * 0.78);
        ctx.lineTo(bx + 85, h * 0.78);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }

    // 2. Dual-Speed Drifting Fluffy Cloud Ribbons (clouds_parallax.png)
    if (!isNight && images.clouds && images.clouds.complete && images.clouds.naturalWidth > 0) {
      const camC = isPicker ? picker.camX : worldCamX;
      ctx.save();
      ctx.globalAlpha = isPicker ? 0.56 : 0.42;
      drawTiledLayer(images.clouds, 0.15, h * 0.04, Math.max(120, h * 0.24), camC + now * 0.015);
      ctx.globalAlpha = isPicker ? 0.36 : 0.22;
      drawTiledLayer(images.clouds, 0.24, h * 0.21, Math.max(100, h * 0.18), camC * 1.2 + now * 0.008);
      ctx.restore();
    }

    if (isNight) {
      ctx.save();
      stars.forEach((st) => {
        const tw = 0.45 + Math.sin(now * 0.002 + st.phase) * 0.35;
        ctx.fillStyle = `rgba(251, 243, 220, ${tw.toFixed(2)})`;
        ctx.fillRect(Math.round(st.x * w), Math.round(st.y * h), st.r * 2, st.r * 2);
      });
      ctx.restore();
    }

    // 3. Distant Misty Alpine Ridge & Coastal Seabirds (Home Mode)
    if (isPicker) {
      const ridgeShift = ((picker.camX * 0.22) % 900 + 900) % 900;
      ctx.save();
      ctx.fillStyle = 'rgba(38, 86, 94, 0.34)';
      ctx.beginPath();
      ctx.moveTo(-40, h * 0.85);
      for (let rx = -ridgeShift - 200; rx <= w + 240; rx += 150) {
        const peak = h * 0.57 + Math.sin((rx + ridgeShift) * 0.007) * (h * 0.045) + Math.cos((rx + ridgeShift) * 0.017) * (h * 0.022);
        ctx.lineTo(rx, peak);
      }
      ctx.lineTo(w + 240, h * 0.85);
      ctx.closePath();
      ctx.fill();

      // 3 Tiny distant gliding coastal seabirds
      ctx.strokeStyle = 'rgba(28, 62, 70, 0.55)';
      ctx.lineWidth = 1.6;
      [0, 1, 2].forEach((bIdx) => {
        const bx = ((w * 0.15 + now * (0.018 + bIdx * 0.004) + bIdx * 240) % (w + 140)) - 70;
        const by = h * (0.19 + bIdx * 0.055) + Math.sin(now * 0.0022 + bIdx * 2) * 8;
        const wing = Math.sin(now * 0.008 + bIdx * 1.7) * 4.5;
        ctx.beginPath();
        ctx.moveTo(bx - 9, by + wing);
        ctx.quadraticCurveTo(bx - 4, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 4, by - 3, bx + 9, by + wing);
        ctx.stroke();
      });
      ctx.restore();
    }

    // 4. Far Monoliths + Pulsing Ancient Cyan Runes (Home Mode)
    if (images.far && images.far.complete && images.far.naturalWidth > 0) {
      const farH = Math.max(h * 0.9, 520);
      const farY = h - farH + 38;
      ctx.save();
      ctx.globalAlpha = isNight ? 0.65 : 1;
      drawTiledLayer(images.far, 0.36, farY, farH, isPicker ? picker.camX : worldCamX);
      if (isPicker) {
        const aspect = images.far.naturalWidth / images.far.naturalHeight;
        const drawW = Math.max(w + 80, Math.round(farH * aspect));
        const shift = ((picker.camX * 0.36) % drawW + drawW) % drawW;
        const runePulse = 0.28 + Math.sin(now * 0.0032) * 0.18;
        ctx.strokeStyle = `rgba(110, 242, 255, ${runePulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        for (let tx = -shift; tx < w + drawW; tx += drawW) {
          [0.24, 0.68].forEach((rxRatio, ri) => {
            const gx = tx + drawW * rxRatio;
            const gy = farY + farH * (0.48 + ri * 0.06);
            if (gx > -40 && gx < w + 40) {
              ctx.beginPath();
              ctx.arc(gx, gy, 4.5, 0, Math.PI * 2);
              ctx.moveTo(gx, gy + 7);
              ctx.lineTo(gx, gy + 19);
              ctx.stroke();
            }
          });
        }
      }
      ctx.restore();
    }

    // 5. Atmospheric Spores / Pollen Bokeh (reduced density on low-end mobile devices)
    const sporeStep = isLowEndDevice ? 2 : 1;
    for (let i = 0; i < spores.length; i += sporeStep) {
      const s = spores[i];
      const sx = ((s.x + Math.sin(s.phase) * s.driftAmp) * w + w) % w;
      const sy = s.y * h;
      ctx.save();
      ctx.globalAlpha = s.alpha * (isNight ? 0.95 : 0.85);
      ctx.fillStyle = isNight || s.warm ? '#F2C35A' : '#FBF3DC';
      ctx.beginPath();
      ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Foreground Repaired Grass Cliff Ledge + Gentle Wind-Swaying Meadow Wildflowers
    const { ledgeH, ledgeY } = getLedgeDrawParams();
    if (images.ledge && images.ledge.complete && images.ledge.naturalWidth > 0) {
      drawTiledLayer(images.ledge, 1.0, ledgeY, ledgeH, isPicker ? picker.ledgeCamX : worldCamX);
    }

    if (isPicker) {
      ctx.save();
      const strideTuft = 96;
      const firstIdx = Math.floor((picker.ledgeCamX - 80) / strideTuft);
      const count = Math.ceil((w + 180) / strideTuft);
      for (let ti = 0; ti <= count; ti += 1) {
        const idx = firstIdx + ti;
        const sx = idx * strideTuft + ((Math.abs(idx * 37) % 34) - 17) - picker.ledgeCamX;
        if (sx < -40 || sx > w + 40) continue;
        const gy = getGroundYAtWorldX(sx + picker.ledgeCamX, 1.0) + 1;
        const sway = Math.sin(now * 0.0024 + idx * 0.9) * 3.8;
        ctx.strokeStyle = 'rgba(44, 88, 38, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, gy + 2);
        ctx.quadraticCurveTo(sx + sway * 0.5, gy - 5, sx + sway, gy - 10);
        ctx.moveTo(sx + 5, gy + 2);
        ctx.quadraticCurveTo(sx + 6 + sway * 0.6, gy - 4, sx + 8 + sway, gy - 8);
        ctx.stroke();
        if (Math.abs(idx) % 2 === 0) {
          ctx.fillStyle = Math.abs(idx) % 4 === 0 ? 'rgba(244, 206, 98, 0.85)' : 'rgba(130, 212, 240, 0.82)';
          ctx.beginPath();
          ctx.arc(sx + sway, gy - 10.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    if (isNight) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 47, 88, 0.38)';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    const { compactLandscape, travH, compH } = getSpriteHeights();

    if (isPicker) {
      let pickerTravH;
      if (h < 500) {
        pickerTravH = Math.max(70, Math.round(h * 0.245));
      } else if (w < 780) {
        pickerTravH = Math.max(82, Math.min(126, Math.round(Math.min(h * 0.16, w * 0.28))));
      } else {
        pickerTravH = Math.max(150, Math.min(208, Math.round(h * 0.225)));
      }
      const pickerCompH = Math.round(pickerTravH * 0.46);
      renderPickerButterflies(w, h, now, pickerTravH, pickerCompH, picker);
      return;
    }

    // 5. WORLD MODE: Planet of Lana Tai Coastal Stilt Home cleanly framed at Origin Cove!
    const homeScreenX = 175 - worldCamX;
    if (images.home && images.home.complete && images.home.naturalWidth > 0 && homeScreenX > -420 && homeScreenX < w + 420) {
      const homeH = compactLandscape
        ? Math.max(118, Math.round(h * 0.36))
        : Math.max(210, Math.min(285, Math.round(h * 0.32)));
      const homeW = Math.round(homeH * (images.home.naturalWidth / images.home.naturalHeight));
      const homeGroundY = Math.round(getGroundYAtWorldX(175, 1.0));

      // Soft dusk/night warm lantern aura behind & around round porthole window
      if (isNight) {
        const lx = homeScreenX;
        const ly = homeGroundY - homeH * 0.56;
        const hg = ctx.createRadialGradient(lx, ly, 12, lx, ly, homeH * 0.72);
        hg.addColorStop(0, 'rgba(252, 212, 116, 0.46)');
        hg.addColorStop(0.55, 'rgba(242, 183, 75, 0.16)');
        hg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(lx, ly, homeH * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      drawGroundShadow(homeScreenX, homeGroundY, Math.round(homeW * 0.46), 0.38);
      ctx.drawImage(
        images.home,
        Math.round(homeScreenX - homeW / 2),
        Math.round(homeGroundY + 3 - homeH),
        homeW,
        homeH
      );

      // Subtle rising hearth chimney wisps above home roof
      state.smoke.forEach((sm) => {
        const sx = Math.round(sm.worldX) - worldCamX;
        const sy = homeGroundY - homeH - 4 - sm.offsetY;
        ctx.save();
        ctx.globalAlpha = Math.max(0, sm.alpha);
        ctx.fillStyle = isNight ? '#DCE7ED' : '#FBF3DC';
        ctx.beginPath();
        ctx.arc(sx, sy, sm.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // 6. WORLD MODE: Wooden Signposts & Painted Coastal Village Houses (Zones 1..5)
    for (let i = 1; i < ZONES.length; i++) {
      const z = ZONES[i];
      const signWorldX = z.runeX - 205;
      const signScreenX = signWorldX - worldCamX;
      if (signScreenX > -180 && signScreenX < w + 180) {
        const signGroundY = Math.round(getGroundYAtWorldX(signWorldX, 1.0));
        const signW = compactLandscape ? 106 : 148;
        const signH = compactLandscape ? 78 : 108;
        if (isNight) {
          const lGrad = ctx.createRadialGradient(signScreenX, signGroundY - 64, 8, signScreenX, signGroundY - 64, 110);
          lGrad.addColorStop(0, 'rgba(242, 195, 90, 0.34)');
          lGrad.addColorStop(1, 'rgba(242, 195, 90, 0)');
          ctx.fillStyle = lGrad;
          ctx.beginPath();
          ctx.arc(signScreenX, signGroundY - 64, 110, 0, Math.PI * 2);
          ctx.fill();
        }
        drawGroundShadow(signScreenX, signGroundY, compactLandscape ? 26 : 34, 0.38);
        if (images.signpost && images.signpost.complete && images.signpost.naturalWidth > 0) {
          ctx.drawImage(images.signpost, Math.round(signScreenX - signW / 2), Math.round(signGroundY - signH + 2), signW, signH);
        }
        ctx.save();
        ctx.font = compactLandscape ? `700 10px ${FONT_PIXEL}` : `700 13px ${FONT_PIXEL}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#26292F';
        ctx.fillText(z.signText, Math.round(signScreenX - (compactLandscape ? 4 : 6)), Math.round(signGroundY - signH + (compactLandscape ? 32 : 44)));
        ctx.restore();
      }

      const screenX = z.runeX - worldCamX;
      if (screenX < -320 || screenX > w + 320) continue;
      const groundY = Math.round(getGroundYAtWorldX(z.runeX, 1.0));
      const houseImg = images[z.houseKey];
      const baseH = z.houseKey === 'houseContact' ? Math.round(h * 0.31) : Math.round(h * 0.275);
      const houseH = compactLandscape
        ? Math.max(106, Math.round(h * (z.houseKey === 'houseContact' ? 0.35 : 0.32)))
        : Math.max(180, Math.min(z.houseKey === 'houseContact' ? 286 : 246, baseH));
      const houseAspect = houseImg && houseImg.complete && houseImg.naturalHeight > 0
        ? houseImg.naturalWidth / houseImg.naturalHeight
        : 1.3;
      const houseW = Math.round(houseH * houseAspect);

      if (isNight || z.unlocked) {
        const gY = groundY - houseH * 0.45;
        const rGrad = ctx.createRadialGradient(screenX, gY, 12, screenX, gY, houseH * 0.68);
        rGrad.addColorStop(0, z.unlocked ? 'rgba(255, 214, 118, 0.46)' : 'rgba(242, 188, 86, 0.30)');
        rGrad.addColorStop(0.55, z.unlocked ? 'rgba(140, 234, 230, 0.16)' : 'rgba(224, 164, 58, 0.12)');
        rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rGrad;
        ctx.beginPath();
        ctx.arc(screenX, gY, houseH * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }

      drawGroundShadow(screenX, groundY, Math.round(houseW * 0.48), 0.42);
      if (houseImg && houseImg.complete && houseImg.naturalWidth > 0) {
        ctx.drawImage(
          houseImg,
          Math.round(screenX - houseW / 2),
          Math.round(groundY + 4 - houseH),
          houseW,
          houseH
        );
      }

      ctx.save();
      ctx.font = `700 12px ${FONT_PIXEL}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pillText = z.unlocked ? `VISITED` : `[E] VISIT HOUSE`;
      const tw = ctx.measureText(pillText).width + 18;
      const px = Math.round(screenX - tw / 2);
      const py = Math.round(Math.max(58, groundY - houseH - 18));
      ctx.fillStyle = '#2B1C12';
      ctx.fillRect(px + 2, py + 2, tw, 22);
      ctx.fillStyle = z.unlocked ? '#3F7D3A' : '#FBF3DC';
      ctx.fillRect(px, py, tw, 22);
      ctx.strokeStyle = '#2B1C12';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, tw, 22);
      ctx.fillStyle = z.unlocked ? '#FBF3DC' : '#2B1C12';
      ctx.fillText(pillText, screenX, py + 11);
      ctx.restore();
    }

    // Running Footstep Dust + Unlock Light Rings
    state.dust.forEach((d) => {
      const sx = Math.round(d.worldX) - worldCamX;
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.alpha);
      ctx.fillStyle = '#E8DFC5';
      ctx.beginPath();
      ctx.arc(sx, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    state.effects.forEach((fx) => {
      const sx = Math.round(fx.worldX) - worldCamX;
      const gy = Math.round(getGroundYAtWorldX(fx.worldX, 1.0)) - 48;
      ctx.save();
      ctx.strokeStyle = `rgba(140, 234, 230, ${Math.max(0, fx.alpha)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, gy, fx.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 6.5 WORLD MODE: 10 Real-World PNG Butterflies fluttering along the village gardens
    if (images.butterflies && images.butterflies.complete && images.butterflies.naturalWidth > 0) {
      const bfSheet = images.butterflies;
      const fw = bfSheet.naturalWidth / 4;
      const fh = bfSheet.naturalHeight / 2;
      const flapSeq = [0, 1, 2, 1, 3, 1];
      const wt = state.worldTime;

      worldButterflies.forEach((bf) => {
        const bWorldX = bf.baseWorldX + Math.sin(wt * bf.freq + bf.phase) * bf.ampX;
        const bScreenX = Math.round(bWorldX) - worldCamX;
        if (bScreenX < -80 || bScreenX > w + 80) return;

        const vx = Math.cos(wt * bf.freq + bf.phase) * bf.ampX * bf.freq;
        const groundY = Math.round(getGroundYAtWorldX(bWorldX, 1.0));
        const lift = bf.scatter > 0 ? Math.sin(bf.scatter * Math.PI) * 34 : 0;
        const by = groundY - bf.baseHeight - Math.sin(wt * bf.freq * 1.9 + bf.phase) * bf.ampY - lift;
        const vy = -Math.cos(wt * bf.freq * 1.9 + bf.phase) * bf.ampY * bf.freq * 1.9;
        const fIdx = flapSeq[Math.floor(wt * bf.flapRate + bf.phase) % flapSeq.length];
        const drawSize = Math.round(fw * bf.scale);

        drawGroundShadow(bScreenX, groundY, 9, 0.22);
        ctx.save();
        ctx.translate(bScreenX, Math.round(by));
        ctx.rotate(Math.atan2(vy, vx) + Math.PI / 2);
        if (isNight && !isLowEndDevice) {
          ctx.shadowColor = 'rgba(242, 212, 118, 0.65)';
          ctx.shadowBlur = 10;
        }
        ctx.drawImage(bfSheet, fIdx * fw, bf.species * fh, fw, fh, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        ctx.restore();
      });
    }

    // 7. Ground-Locked Real Painted traveler_sheet & Stabilized companion_sheet Sprites
    const travScreenX = Math.round(state.playerWorldX) - worldCamX;
    const travGroundY = Math.round(getGroundYAtWorldX(state.playerWorldX, 1.0));
    updateWorldAnimationFrames();
    const travFrame = state.walkFrame;
    const travBreath = state.playerWalking ? 1 : 1 + Math.sin(now * 0.0028) * 0.011;

    const compScreenX = Math.round(state.compWorldX) - worldCamX;
    const compGroundY = Math.round(getGroundYAtWorldX(state.compWorldX, 1.0));
    const compFrame = state.compFrame;
    let compScaleY = 1;
    if (state.compState === 'sit_on_rune') {
      compScaleY = 1 + Math.sin(now * 0.0052) * 0.018;
    } else if (state.compState === 'follow' && !state.compWalking) {
      compScaleY = 1 + Math.sin(now * 0.0038) * 0.016;
    }

    const totalCatLift = Math.round(state.compJumpY);
    const compShadowScale = Math.max(0.45, 1 - totalCatLift / 160);
    const hasSprites =
      images.traveler && images.traveler.complete && images.traveler.naturalWidth > 0 &&
      images.companion && images.companion.complete && images.companion.naturalWidth > 0;

    if (hasSprites) {
      drawGroundShadow(compScreenX, compGroundY, Math.round(compH * 0.34 * compShadowScale), (0.42 * compShadowScale).toFixed(2));
      drawGroundShadow(travScreenX, travGroundY, Math.round(travH * 0.2), 0.44);

      drawCompanionSprite(compFrame, compScreenX, compGroundY + 1 - totalCatLift, compH, state.compFacing, compScaleY);
      drawGroundedSprite(images.traveler, 7, travFrame, travScreenX, travGroundY + 1, travH, state.facing, travBreath);
    }
  }

  function loop(ts) {
    if (!state.lastTs) state.lastTs = ts;
    const dt = Math.min(0.06, Math.max(0.001, (ts - state.lastTs) / 1000));
    state.lastTs = ts;

    if (state.mode !== 'read') {
      stepSimulation(dt);
      renderFrame();
    }
    requestAnimationFrame(loop);
  }

  window.lanaWorld = {
    getZones: () => ZONES,
    walkToZone,
    clearActivePanel,
    commandCompanionUnlock: () => startCompanionUnlock(state.nearbyZoneIdx),
    setMode,
    setTheme,
    setSoundEnabled,
    updateLayout: () => {
      updateDimensions();
      if (state.mode === 'world') {
        state.cameraX = Math.max(0, state.playerWorldX - state.width * getPlayerScreenAnchorRatio());
      }
      renderFrame();
    },
    getMode: () => state.mode,
    unlockAllShrines: () => {
      ZONES.forEach((z) => { z.unlocked = true; });
      updateUnlockedHUD();
      emitZoneEvent('lana:zone-unlocked', { index: state.activeZoneIdx, zone: ZONES[state.activeZoneIdx], zones: ZONES });
    },
    getStateSnapshot: () => ({
      mode: state.mode,
      theme: state.theme,
      width: state.width,
      height: state.height,
      playerWorldX: Math.round(state.playerWorldX),
      playerVelX: Math.round(state.playerVelX),
      playerWalking: state.playerWalking,
      walkFrame: state.walkFrame,
      walkDist: Math.round(state.walkDist),
      facing: state.facing,
      compWorldX: Math.round(state.compWorldX),
      compVelX: Math.round(state.compVelX),
      compWalking: state.compWalking,
      compFrame: state.compFrame,
      compWalkDist: Math.round(state.compWalkDist),
      compSideDir: state.compSideDir,
      compJumpY: Math.round(state.compJumpY),
      compState: state.compState,
      cameraX: Math.round(state.cameraX),
      activeZoneIdx: state.activeZoneIdx,
      unlockedCount: ZONES.filter((z, i) => i > 0 && z.unlocked).length,
    }),
  };

  updateDimensions();
  updateUnlockedHUD();

  window.addEventListener('resize', () => {
    updateDimensions();
    if (reducedMotion) renderFrame();
  });

  if (reducedMotion) {
    renderFrame();
  } else {
    requestAnimationFrame(loop);
  }
})();
