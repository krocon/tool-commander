/*
 * Motion & Interactive Screenshot Controller for Tool Commander
 * - Clickable 10-app screenshot hotspots with live inspector card
 * - Guided spotlight tour with WCAG 2.2.2 Pause/Play + 4-step workflow rail
 * - Scroll-driven progress fallback, sticky header nav pill, scroll reveals
 * - Category filter chips + Light/Dark theme switcher
 */
(() => {
  'use strict';

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reducedMotion) root.classList.add('tc-anim');

  /* ---- 1. Theme toggle (respects system unless toggled) ---- */
  function initTheme() {
    const KEY = 'tool-commander-site-theme';
    const btn = document.getElementById('theme-toggle');
    try {
      const saved = window.localStorage.getItem(KEY);
      if (saved === 'light' || saved === 'dark') {
        root.setAttribute('data-theme', saved);
      }
    } catch {
      // ignore storage errors
    }
    if (!btn) return;
    btn.addEventListener('click', () => {
      const current =
        root.getAttribute('data-theme') ||
        (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
      const next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try {
        window.localStorage.setItem(KEY, next);
      } catch {
        // ignore storage errors
      }
    });
  }

  /* ---- 2. Sticky header + sliding active-section pill + scroll progress fallback ---- */
  function initHeaderAndScroll() {
    const header = document.getElementById('site-header');
    const nav = header && header.querySelector('nav');
    const pill = nav && nav.querySelector('.nav-pill');
    const links = nav ? [...nav.querySelectorAll('a[href^="#"]')] : [];
    const sections = links.map((a) => document.getElementById(a.hash.slice(1)));
    const progressEl = document.querySelector('.scroll-progress');
    const nativeScrollBar = CSS.supports('animation-timeline', 'scroll()');

    let activeLink = null;
    const placePill = () => {
      if (!pill || !activeLink) {
        if (pill) pill.style.opacity = '0';
        return;
      }
      pill.style.opacity = '1';
      pill.style.width = `${activeLink.offsetWidth}px`;
      pill.style.transform = `translateX(${activeLink.offsetLeft}px)`;
    };

    let raf = 0;
    const onScroll = () => {
      raf = 0;
      const y = window.scrollY;
      if (header) header.classList.toggle('is-stuck', y > 8);

      if (progressEl && !nativeScrollBar) {
        const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progressEl.style.transform = `scaleX(${Math.min(1, Math.max(0, y / scrollable))})`;
      }

      const threshold = window.innerHeight * 0.34;
      let hit = null;
      sections.forEach((sec, idx) => {
        if (sec && sec.getBoundingClientRect().top <= threshold) hit = links[idx];
      });
      if (hit !== activeLink) {
        if (activeLink) activeLink.removeAttribute('aria-current');
        activeLink = hit;
        if (activeLink) activeLink.setAttribute('aria-current', 'location');
        placePill();
      }
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(onScroll);
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', () => {
      placePill();
      schedule();
    });
    if (nav && 'ResizeObserver' in window) {
      new ResizeObserver(placePill).observe(nav);
    }
    onScroll();
  }

  /* ---- 3. Interactive Screenshot Stage, Clickable Hotspots & 4-Step Guided Tour ---- */
  function initInteractiveStage() {
    const stage = document.getElementById('hero-stage');
    if (!stage) return;

    const tabs = [...document.querySelectorAll('.view-tab')];
    const panes = [...stage.querySelectorAll('.stage-pane')];
    const hotspots = [...stage.querySelectorAll('.shot-hotspot')];
    const railSteps = [...document.querySelectorAll('#workflow-rail .rail-step')];
    const tourBtn = document.getElementById('tour-toggle');
    const iconPause = tourBtn && tourBtn.querySelector('.icon-pause');
    const iconPlay = tourBtn && tourBtn.querySelector('.icon-play');
    const tourLabel = tourBtn && tourBtn.querySelector('.tour-btn-label');

    const inspector = document.getElementById('shot-inspector');
    const inspectorIcon = document.getElementById('inspector-icon');
    const inspectorName = document.getElementById('inspector-name');
    const inspectorVer = document.getElementById('inspector-ver');
    const inspectorUrl = document.getElementById('inspector-url');
    const inspectorDesc = document.getElementById('inspector-desc');
    const inspectorLink = document.getElementById('inspector-link');
    const hudBadge = document.getElementById('stage-hud-badge');
    const hudText = document.getElementById('stage-hud-text');
    const chromeStatus = document.getElementById('chrome-status');

    function setView(viewName) {
      stage.dataset.activeView = viewName;
      tabs.forEach((tab) => {
        const active = tab.dataset.stageView === viewName;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      panes.forEach((pane) => {
        const active = pane.dataset.pane === viewName;
        pane.hidden = !active;
        pane.classList.toggle('is-active', active);
      });
    }

    function updateInspectorFromHotspot(spot) {
      if (!spot || !inspector) return;
      hotspots.forEach((el) => el.classList.toggle('is-spotlight', el === spot));

      const title = spot.dataset.title || '';
      const ver = spot.dataset.version || '';
      const icon = spot.dataset.icon || '';
      const href = spot.getAttribute('href') || '#';
      const descKey = spot.dataset.i18nDesc || '';

      if (inspectorIcon && icon) inspectorIcon.src = icon;
      if (inspectorName) inspectorName.textContent = title;
      if (inspectorVer) inspectorVer.textContent = ver;
      if (inspectorUrl) inspectorUrl.textContent = href;
      if (inspectorLink) inspectorLink.setAttribute('href', href);
      if (chromeStatus) chromeStatus.textContent = `${title} → ${href}`;

      if (inspectorDesc) {
        if (descKey && window.__TC_I18N_GET__) {
          inspectorDesc.textContent = window
            .__TC_I18N_GET__(descKey)
            .replace(/\{\{code:([^}]+)\}\}/g, '$1');
        }
        inspectorDesc.setAttribute('data-i18n', descKey);
      }

      inspector.classList.add('is-updating');
      window.setTimeout(() => inspector.classList.remove('is-updating'), 180);
    }

    // Hover & focus on any of the 10 clickable app hotspots pauses tour and updates preview
    let userHovering = false;
    hotspots.forEach((spot, index) => {
      const activate = () => {
        userHovering = true;
        spotIndex = index;
        updateInspectorFromHotspot(spot);
      };
      spot.addEventListener('pointerenter', activate);
      spot.addEventListener('focus', activate);
      spot.addEventListener('pointerleave', () => {
        userHovering = false;
      });
      spot.addEventListener('blur', () => {
        userHovering = false;
      });
    });

    if (inspector) {
      inspector.addEventListener('pointerenter', () => {
        userHovering = true;
      });
      inspector.addEventListener('pointerleave', () => {
        userHovering = false;
      });
    }

    // Tour state machine (4 workflow steps, each 5.5s, gentle & purposeful)
    const STEP_MS = 5500;
    let playing = !reducedMotion;
    let activeStep = 0;
    let stepElapsed = 0;
    let spotIndex = 0;
    let spotTick = 0;
    let lastTs = 0;
    let inView = true;

    function applyStepVisuals(step) {
      railSteps.forEach((li, i) => {
        li.classList.toggle('is-active', i === step);
        if (i < step) li.style.setProperty('--p', '1');
        else if (i > step) li.style.setProperty('--p', '0');
      });

      if (step === 0) {
        setView('tools');
        if (hudBadge) hudBadge.classList.remove('is-visible');
        updateInspectorFromHotspot(hotspots[spotIndex % hotspots.length]);
      } else if (step === 1) {
        setView('tools');
        updateInspectorFromHotspot(hotspots[3] || hotspots[0]); // Editlicious update row
        if (hudBadge && hudText) {
          hudText.textContent = 'SHA256SUMS.txt ✓ Verified · 1-Click Update';
          hudBadge.classList.add('is-visible');
        }
      } else if (step === 2) {
        setView('tools');
        updateInspectorFromHotspot(hotspots[0]); // Dev Commander with v1.0.0 + v0.9.5 rollback
        if (hudBadge && hudText) {
          hudText.textContent = 'Rollback Ready · v1.0.0 ⇄ v0.9.5';
          hudBadge.classList.add('is-visible');
        }
      } else if (step === 3) {
        setView('projects');
        if (hudBadge) hudBadge.classList.remove('is-visible');
      }
    }

    function syncTourButton() {
      stage.classList.toggle(
        'is-touring',
        playing && !userHovering && stage.dataset.activeView === 'tools',
      );
      if (!tourBtn) return;
      if (iconPause) iconPause.hidden = !playing;
      if (iconPlay) iconPlay.hidden = playing;
      if (tourLabel) {
        const key = playing ? 'tourPause' : 'tourPlay';
        tourLabel.setAttribute('data-i18n', key);
        if (window.__TC_I18N_GET__) {
          tourLabel.textContent = window.__TC_I18N_GET__(key);
        } else {
          tourLabel.textContent = playing ? 'Pause' : 'Play';
        }
      }
      const ariaKey = playing ? 'tourPauseAria' : 'tourPlayAria';
      tourBtn.setAttribute('data-i18n-aria-label', ariaKey);
      if (window.__TC_I18N_GET__) {
        tourBtn.setAttribute('aria-label', window.__TC_I18N_GET__(ariaKey));
      }
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        playing = false;
        setView(tab.dataset.stageView);
        if (hudBadge) hudBadge.classList.remove('is-visible');
        syncTourButton();
      });
    });

    railSteps.forEach((li, index) => {
      const btn = li.querySelector('button');
      if (!btn) return;
      btn.addEventListener('click', () => {
        activeStep = index;
        stepElapsed = 0;
        applyStepVisuals(activeStep);
        if (reducedMotion) {
          railSteps[activeStep].style.setProperty('--p', '1');
        } else {
          playing = true;
          lastTs = performance.now();
          syncTourButton();
        }
      });
    });

    if (tourBtn) {
      tourBtn.addEventListener('click', () => {
        playing = !playing;
        lastTs = performance.now();
        syncTourButton();
      });
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        (entries) => {
          inView = entries[entries.length - 1].isIntersecting;
        },
        { threshold: 0.1 },
      ).observe(stage);
    }

    const tick = (now) => {
      if (lastTs === 0) lastTs = now;
      const dt = Math.min(80, now - lastTs);
      lastTs = now;

      if (playing && inView && !document.hidden && !userHovering) {
        stepElapsed += dt;
        const p = Math.min(1, stepElapsed / STEP_MS);
        if (railSteps[activeStep]) {
          railSteps[activeStep].style.setProperty('--p', p.toFixed(4));
        }

        // During step 0, gently step the spotlight across the 10 clickable apps every 1.4s
        if (activeStep === 0 && stage.dataset.activeView === 'tools') {
          spotTick += dt;
          if (spotTick >= 1350) {
            spotTick = 0;
            spotIndex = (spotIndex + 1) % hotspots.length;
            updateInspectorFromHotspot(hotspots[spotIndex]);
          }
        }

        if (stepElapsed >= STEP_MS) {
          stepElapsed = 0;
          activeStep = (activeStep + 1) % railSteps.length;
          applyStepVisuals(activeStep);
        }
      }

      stage.classList.toggle(
        'is-touring',
        playing && !userHovering && stage.dataset.activeView === 'tools',
      );
      window.requestAnimationFrame(tick);
    };

    applyStepVisuals(0);
    if (reducedMotion) {
      railSteps[0].style.setProperty('--p', '1');
    }
    syncTourButton();
    window.requestAnimationFrame(tick);
  }

  /* ---- 4. Category filter chips on the 10-App Grid ---- */
  function initCategoryFilter() {
    const chips = [...document.querySelectorAll('.cat-chip')];
    const cards = [...document.querySelectorAll('#app-grid .app-card')];
    if (!chips.length || !cards.length) return;

    const applyFilter = (cat) => {
      chips.forEach((c) => c.classList.toggle('is-active', c.dataset.cat === cat));
      cards.forEach((card) => {
        const show = cat === 'all' || card.dataset.cat === cat;
        card.hidden = !show;
      });
    };

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const cat = chip.dataset.cat || 'all';
        if (!reducedMotion && document.startViewTransition) {
          document.startViewTransition(() => applyFilter(cat));
        } else {
          applyFilter(cat);
        }
      });
    });
  }

  /* ---- 5. Scroll reveals + Security Pipeline Cascade ---- */
  function initReveals() {
    if (reducedMotion || !('IntersectionObserver' in window)) {
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-in'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );

    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

    // Sequential light-up pulse on the 5-step SHA-256 pipeline when it scrolls in
    const pipeline = document.getElementById('security-pipeline');
    if (pipeline) {
      const nodes = [...pipeline.querySelectorAll('.pipe-node')];
      const pipeObs = new IntersectionObserver(
        (entries) => {
          if (!entries[0].isIntersecting) return;
          pipeObs.disconnect();
          nodes.forEach((node, idx) => {
            window.setTimeout(() => {
              node.classList.add('is-lit');
              window.setTimeout(() => node.classList.remove('is-lit'), 950);
            }, idx * 240);
          });
        },
        { threshold: 0.35 },
      );
      pipeObs.observe(pipeline);
    }
  }

  initTheme();
  initHeaderAndScroll();
  initInteractiveStage();
  initCategoryFilter();
  initReveals();
})();
