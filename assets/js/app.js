/**
 * Unified 3-Mode Controller (Mode Picker <-> Read Mode <-> World Mode):
 * - Matches deepalipathe.com (pin.it/4741iBS5d) interactions
 * - Syncs World Checkpoints, Topbar Plates, Parchment Close, Day/Night & Audio toggles
 * - Read Mode Scroll Spy & Projects Filter + Contact Mailto
 */
(function () {
  'use strict';

  const html = document.documentElement;
  const body = document.body;

  // Picker controls
  const pickReadBtn = document.getElementById('pickReadBtn');
  const pickWorldBtn = document.getElementById('pickWorldBtn');
  const enterWorldFromHeroBtn = document.getElementById('enterWorldFromHeroBtn');
  const footerPlayWorldBtn = document.getElementById('footerPlayWorldBtn');
  const brandPickerBtn = document.querySelector('.brand-picker-btn');
  const worldBrandBtn = document.getElementById('worldBrandBtn');

  // Mode toggles & navigation
  const modeToggleBtn = document.getElementById('modeToggleBtn');
  const worldToReadBtn = document.getElementById('worldToReadBtn');
  const startJourneyBtn = document.getElementById('startJourneyBtn');
  const dismissWelcomeBtn = document.getElementById('dismissWelcomeBtn');
  const worldWelcomeBubble = document.getElementById('worldWelcomeBubble');

  const menuToggle = document.getElementById('menuToggle');
  const navMenu = document.getElementById('navMenu');
  const progressBar = document.getElementById('scrollProgress');
  const navLinks = Array.from(document.querySelectorAll('.lp-nav .nav-link[data-zone-idx]'));
  const worldNavBtns = Array.from(document.querySelectorAll('.world-nav-btn[data-world-zone]'));
  const cpDots = Array.from(document.querySelectorAll('.cp-dot[data-cp]'));
  const zonePanels = Array.from(document.querySelectorAll('.zone-panel[data-zone-idx]'));
  const zoneCloseBtns = Array.from(document.querySelectorAll('.zone-close-btn'));

  // Day/Night & Audio buttons
  const themeBtn = document.getElementById('themeBtn');
  const themeBtnIcon = document.getElementById('themeBtnIcon');
  const soundBtn = document.getElementById('soundBtn');
  const soundBtnIcon = document.getElementById('soundBtnIcon');

  let soundEnabled = true;
  let worldZone3Sub = 'projects';
  const worldSubtabs = Array.from(document.querySelectorAll('.world-subtab[data-world-sub]'));

  function syncWorldZone3Tabs() {
    const projPanel = document.getElementById('projects');
    const gamePanel = document.getElementById('games');
    const isWorld = body.classList.contains('is-world-mode');
    if (projPanel) projPanel.classList.toggle('is-world-subview-hidden', isWorld && worldZone3Sub !== 'projects');
    if (gamePanel) gamePanel.classList.toggle('is-world-subview-hidden', isWorld && worldZone3Sub !== 'games');
    worldSubtabs.forEach((btn) => {
      const active = btn.getAttribute('data-world-sub') === worldZone3Sub;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }

  worldSubtabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      worldZone3Sub = btn.getAttribute('data-world-sub') || 'projects';
      syncWorldZone3Tabs();
    });
  });

  function closeMobileMenu() {
    if (menuToggle && navMenu) {
      menuToggle.setAttribute('aria-expanded', 'false');
      navMenu.classList.remove('is-open');
    }
  }

  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', () => {
      const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', String(!expanded));
      navMenu.classList.toggle('is-open', !expanded);
    });
  }

  function showWorldZone(zoneIdx) {
    zonePanels.forEach((panel) => {
      const idx = Number(panel.getAttribute('data-zone-idx'));
      panel.classList.toggle('is-active-zone', idx === zoneIdx && zoneIdx > 0);
    });
    syncWorldZone3Tabs();
    worldNavBtns.forEach((btn) => {
      const idx = Number(btn.getAttribute('data-world-zone'));
      btn.classList.toggle('is-active', idx === zoneIdx);
    });
    cpDots.forEach((dot) => {
      const idx = Number(dot.getAttribute('data-cp'));
      dot.classList.toggle('is-current', idx === zoneIdx);
    });
    if (progressBar && body.classList.contains('is-world-mode')) {
      progressBar.style.width = `${Math.round((zoneIdx / 5) * 100)}%`;
    }
  }

  function refreshCheckpointDots(zones) {
    if (!Array.isArray(zones)) return;
    cpDots.forEach((dot) => {
      const idx = Number(dot.getAttribute('data-cp'));
      if (zones[idx]) {
        dot.classList.toggle('is-unlocked', Boolean(zones[idx].unlocked));
      }
    });
  }

  function hideWelcomeBubble() {
    if (worldWelcomeBubble) worldWelcomeBubble.hidden = true;
  }

  // World Mode engine events
  window.addEventListener('lana:zone-change', (e) => {
    if (!body.classList.contains('is-world-mode')) return;
    const { index } = e.detail || {};
    if (typeof index === 'number') {
      if (index > 0) hideWelcomeBubble();
      showWorldZone(index);
    }
  });

  window.addEventListener('lana:zone-unlocked', (e) => {
    const { index, zones } = e.detail || {};
    refreshCheckpointDots(zones);
    if (body.classList.contains('is-world-mode') && typeof index === 'number') {
      if (index > 0) hideWelcomeBubble();
      showWorldZone(index);
    }
  });

  window.addEventListener('lana:player-move', hideWelcomeBubble);

  function syncMobileWorldOrientation() {
    const isWorld = body.classList.contains('is-world-mode');
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isPortrait = vh > vw;
    const isMobileViewport = Math.min(vw, vh) <= 920;
    const forceLandscape = isWorld && isPortrait && isMobileViewport;

    html.classList.toggle('is-mobile-world-landscape', forceLandscape);
    if (forceLandscape) {
      html.style.setProperty('--world-rot-w', `${vh}px`);
      html.style.setProperty('--world-rot-h', `${vw}px`);
    } else {
      html.style.removeProperty('--world-rot-w');
      html.style.removeProperty('--world-rot-h');
    }

    if (window.screen && window.screen.orientation) {
      try {
        if (isWorld && isMobileViewport && typeof window.screen.orientation.lock === 'function') {
          const lockPromise = window.screen.orientation.lock('landscape');
          if (lockPromise && typeof lockPromise.catch === 'function') {
            lockPromise.catch(() => {});
          }
        } else if (!isWorld && typeof window.screen.orientation.unlock === 'function') {
          window.screen.orientation.unlock();
        }
      } catch (_) {
        /* ignore browsers that restrict orientation lock outside fullscreen */
      }
    }

    if (window.lanaWorld && window.lanaWorld.updateLayout) {
      window.lanaWorld.updateLayout();
      window.requestAnimationFrame(() => window.lanaWorld.updateLayout());
    }
  }

  function setPageMode(mode) {
    closeMobileMenu();
    const target = mode === 'read' || mode === 'world' ? mode : 'picker';
    body.classList.remove('is-picker-mode', 'is-read-mode', 'is-world-mode');
    body.classList.add(`is-${target}-mode`);
    syncMobileWorldOrientation();

    if (window.lanaWorld) {
      window.lanaWorld.setMode(target);
      refreshCheckpointDots(window.lanaWorld.getZones());
    }
    if (window.lanaScenes) {
      window.lanaScenes.setMode(target);
    }

    if (target === 'world') {
      window.scrollTo({ top: 0, behavior: 'auto' });
      const snap = window.lanaWorld ? window.lanaWorld.getStateSnapshot() : { activeZoneIdx: 0, playerWorldX: 390 };
      showWorldZone(snap.activeZoneIdx || 0);
      if (worldWelcomeBubble && (snap.activeZoneIdx || 0) === 0 && snap.playerWorldX <= 460) {
        worldWelcomeBubble.hidden = false;
      }
    } else if (target === 'read') {
      if (worldWelcomeBubble) worldWelcomeBubble.hidden = true;
      closeContactModal();
      syncWorldZone3Tabs();
      window.scrollTo({ top: 0, behavior: 'auto' });
      onReadScroll();
      if (projectsCarousel) projectsCarousel.update();
      if (gamesCarousel) gamesCarousel.update();
    } else {
      if (worldWelcomeBubble) worldWelcomeBubble.hidden = true;
      closeContactModal();
      syncWorldZone3Tabs();
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (progressBar) progressBar.style.width = '0%';
    }
  }

  // Picker & Switch bindings
  if (pickReadBtn) pickReadBtn.addEventListener('click', () => setPageMode('read'));
  if (pickWorldBtn) pickWorldBtn.addEventListener('click', () => setPageMode('world'));
  if (modeToggleBtn) modeToggleBtn.addEventListener('click', () => setPageMode('world'));
  if (enterWorldFromHeroBtn) enterWorldFromHeroBtn.addEventListener('click', () => setPageMode('world'));
  if (footerPlayWorldBtn) footerPlayWorldBtn.addEventListener('click', () => setPageMode('world'));
  if (worldToReadBtn) worldToReadBtn.addEventListener('click', () => setPageMode('read'));
  if (brandPickerBtn) {
    brandPickerBtn.addEventListener('click', (e) => {
      e.preventDefault();
      setPageMode('picker');
    });
  }
  if (worldBrandBtn) {
    worldBrandBtn.addEventListener('click', () => setPageMode('picker'));
  }

  // Day/Night Toggle inside World Mode
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const current = html.getAttribute('data-theme') === 'night' ? 'night' : 'day';
      const next = current === 'day' ? 'night' : 'day';
      html.setAttribute('data-theme', next);
      if (themeBtnIcon) {
        themeBtnIcon.src = next === 'night' ? 'assets/images/icon_sun.png' : 'assets/images/icon_moon.png';
      }
      if (window.lanaWorld) window.lanaWorld.setTheme(next);
    });
  }

  // Sound Toggle inside World Mode
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      soundBtn.setAttribute('aria-pressed', String(soundEnabled));
      if (soundBtnIcon) {
        soundBtnIcon.src = soundEnabled ? 'assets/images/icon_sound_on.png' : 'assets/images/icon_sound_off.png';
        soundBtnIcon.alt = soundEnabled ? 'Audio on' : 'Audio muted';
      }
      if (window.lanaWorld) window.lanaWorld.setSoundEnabled(soundEnabled);
    });
  }

  // World Navigation Helper
  function navigateToZone(zoneIdx) {
    closeMobileMenu();
    hideWelcomeBubble();
    if (!body.classList.contains('is-world-mode')) return;
    if (window.lanaWorld) {
      window.lanaWorld.walkToZone(zoneIdx, zoneIdx > 0);
    }
  }

  worldNavBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      navigateToZone(Number(btn.getAttribute('data-world-zone')));
    });
  });

  cpDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      navigateToZone(Number(dot.getAttribute('data-cp')));
    });
  });

  if (startJourneyBtn) {
    startJourneyBtn.addEventListener('click', () => navigateToZone(1));
  }

  if (dismissWelcomeBtn) {
    dismissWelcomeBtn.addEventListener('click', hideWelcomeBubble);
  }

  zoneCloseBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (window.lanaWorld && window.lanaWorld.clearActivePanel) {
        window.lanaWorld.clearActivePanel();
      } else {
        showWorldZone(0);
      }
    });
  });

  // Read Mode Nav Smooth Close & Scroll Spy (About -> Projects -> Games -> Skills -> Competitions -> Contact)
  const readSectionIds = ['about', 'projects', 'games', 'skills', 'competitions', 'contact'];
  const readSections = readSectionIds.map((id) => document.getElementById(id)).filter(Boolean);

  navLinks.forEach((link) => {
    link.addEventListener('click', () => closeMobileMenu());
  });

  function onReadScroll() {
    if (!body.classList.contains('is-read-mode')) return;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const pct = maxScroll > 0 ? Math.min(100, (window.scrollY / maxScroll) * 100) : 0;
    if (progressBar) progressBar.style.width = pct.toFixed(2) + '%';

    const probe = window.scrollY + window.innerHeight * 0.34;
    let activeId = readSectionIds[0];
    for (let i = 0; i < readSections.length; i++) {
      if (readSections[i].offsetTop <= probe) activeId = readSections[i].id;
    }
    navLinks.forEach((link) => {
      link.classList.toggle('is-active', link.getAttribute('href').slice(1) === activeId);
    });
  }

  window.addEventListener('scroll', onReadScroll, { passive: true });

  // Reusable Deepali-style 3-Column Horizontal Carousel Factory
  function createCarousel({ track, prevBtn, nextBtn, counterEl, cards, onPage }) {
    if (!track || !counterEl) return null;

    function getMetrics() {
      const visible = cards.filter((c) => !c.classList.contains('is-hidden'));
      const perView = window.innerWidth > 1020 ? 3 : window.innerWidth > 780 ? 2 : 1;
      const totalPages = Math.max(1, Math.ceil(visible.length / perView));
      const cardW = visible.length > 0 ? visible[0].getBoundingClientRect().width + 22 : 340;
      const pageStep = cardW * perView;
      const scrollLeft = track.scrollLeft;
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      let currentPage = pageStep > 0 ? Math.round(scrollLeft / pageStep) + 1 : 1;
      if (maxScroll > 8 && scrollLeft >= maxScroll - 14) {
        currentPage = totalPages;
      }
      currentPage = Math.max(1, Math.min(totalPages, currentPage));
      return { totalPages, pageStep, maxScroll, currentPage };
    }

    function update() {
      const m = getMetrics();
      counterEl.textContent = `${m.currentPage} / ${m.totalPages}`;
      if (prevBtn) prevBtn.disabled = m.currentPage <= 1;
      if (nextBtn) nextBtn.disabled = m.currentPage >= m.totalPages;
    }

    function scrollByDir(dir) {
      const m = getMetrics();
      const targetPage = Math.max(1, Math.min(m.totalPages, m.currentPage + dir));
      const nextLeft = targetPage === m.totalPages ? m.maxScroll : (targetPage - 1) * m.pageStep;
      track.scrollTo({ left: nextLeft, behavior: 'smooth' });
      if (onPage) onPage();
    }

    if (prevBtn) prevBtn.addEventListener('click', () => scrollByDir(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => scrollByDir(1));

    let scrollTick = null;
    track.addEventListener('scroll', () => {
      if (scrollTick) window.clearTimeout(scrollTick);
      scrollTick = window.setTimeout(update, 45);
    }, { passive: true });

    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scrollByDir(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollByDir(1);
      }
    });

    function resetScroll() {
      track.style.scrollBehavior = 'auto';
      track.scrollLeft = 0;
      window.requestAnimationFrame(() => {
        track.style.scrollBehavior = '';
      });
      update();
    }

    update();
    return { update, resetScroll };
  }

  // Projects Filter Tabs + Carousel
  const filterButtons = Array.from(document.querySelectorAll('.filter-btn[data-filter]'));
  const projectCards = Array.from(document.querySelectorAll('#projects .project-card[data-category]'));
  const visibleCountEl = document.getElementById('visibleRepoCount');

  const projectsCarousel = createCarousel({
    track: document.getElementById('projectsCarouselTrack'),
    prevBtn: document.getElementById('projPrevBtn'),
    nextBtn: document.getElementById('projNextBtn'),
    counterEl: document.getElementById('projPageCounter'),
    cards: projectCards,
    onPage: () => window.lanaScenes && window.lanaScenes.triggerProjectSpark(),
  });

  // Games Notes-Style Carousel
  const gameCards = Array.from(document.querySelectorAll('#games .note-card'));
  const gamesCarousel = createCarousel({
    track: document.getElementById('gamesCarouselTrack'),
    prevBtn: document.getElementById('gamesPrevBtn'),
    nextBtn: document.getElementById('gamesNextBtn'),
    counterEl: document.getElementById('gamesPageCounter'),
    cards: gameCards,
    onPage: () => window.lanaScenes && window.lanaScenes.triggerGameSpark(),
  });

  window.addEventListener('resize', () => {
    syncMobileWorldOrientation();
    if (projectsCarousel) projectsCarousel.update();
    if (gamesCarousel) gamesCarousel.update();
  }, { passive: true });
  window.addEventListener('orientationchange', syncMobileWorldOrientation, { passive: true });

  function applyFilter(filterKey) {
    let shown = 0;
    projectCards.forEach((card) => {
      const cats = (card.getAttribute('data-category') || '').split(/\s+/);
      const match = filterKey === 'all' || cats.includes(filterKey);
      card.classList.toggle('is-hidden', !match);
      if (match) shown += 1;
    });

    filterButtons.forEach((btn) => {
      const isSelected = btn.getAttribute('data-filter') === filterKey;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    if (visibleCountEl) {
      visibleCountEl.textContent = `Showing ${shown} of ${projectCards.length} projects`;
    }
    if (projectsCarousel) projectsCarousel.resetScroll();
    if (window.lanaScenes) window.lanaScenes.triggerProjectSpark();
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.getAttribute('data-filter')));
  });

  // Contact Bookshelf Dialog (Read Mode modal) + Form -> Mailto Draft Builder
  const contactModalWrap = document.getElementById('contactModalWrap');
  const emailBookBtn = document.getElementById('emailBookBtn');
  const openContactModalBtn = document.getElementById('openContactModalBtn');
  const closeContactModalBtn = document.getElementById('closeContactModalBtn');

  function openContactModal() {
    if (!contactModalWrap || !body.classList.contains('is-read-mode')) return;
    contactModalWrap.classList.add('is-open');
    const nameInput = document.getElementById('cfName');
    if (nameInput) nameInput.focus();
  }

  function closeContactModal() {
    if (!contactModalWrap) return;
    contactModalWrap.classList.remove('is-open');
  }

  if (emailBookBtn) emailBookBtn.addEventListener('click', openContactModal);
  if (openContactModalBtn) openContactModalBtn.addEventListener('click', openContactModal);
  if (closeContactModalBtn) closeContactModalBtn.addEventListener('click', closeContactModal);
  if (contactModalWrap) {
    contactModalWrap.addEventListener('click', (e) => {
      if (e.target === contactModalWrap) closeContactModal();
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && contactModalWrap && contactModalWrap.classList.contains('is-open')) {
      closeContactModal();
    }
  });

  // Contact Form -> Mailto Draft Builder
  const contactForm = document.getElementById('contactForm');
  const formStatus = document.getElementById('formStatus');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (document.getElementById('cfName')?.value || '').trim();
      const email = (document.getElementById('cfEmail')?.value || '').trim();
      const msg = (document.getElementById('cfMessage')?.value || '').trim();

      if (!name || !email || !msg) {
        if (formStatus) formStatus.textContent = 'Please fill in your name, email, and message first.';
        return;
      }

      const subject = encodeURIComponent(`Portfolio Inquiry from ${name}`);
      const bodyText = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\nMessage:\n${msg}`);
      if (formStatus) {
        formStatus.textContent = 'Opening your email client with a pre-filled draft to Naveen Kumar...';
      }
      window.location.href = `mailto:naveenkumarnaveenkumar5277@gmail.com?subject=${subject}&body=${bodyText}`;
    });
  }

  // Initialize from ?mode=read|world or default landing Mode Picker
  const urlMode = new URLSearchParams(window.location.search).get('mode');
  if (urlMode === 'read' || urlMode === 'world') {
    setPageMode(urlMode);
  } else {
    setPageMode('picker');
  }
})();
