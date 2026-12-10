/**
 * acqi.tech interactive behaviours and restrained motion choreography.
 *
 * Design rules:
 *  - Respects prefers-reduced-motion.
 *  - Zero cursor-following card tilts, zero magnetic buttons, zero layout shift.
 *  - Works cleanly under strict CSP (self-hosted script, no eval, no inline handlers).
 */
(function () {
  'use strict';

  var prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
      fn();
    }
  }

  /* 1. Scroll progress hairline */
  function initScrollProgress() {
    var bar = document.querySelector('[data-scroll-progress]');
    if (!bar) return;
    var raf = 0;
    function update() {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      var pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      bar.style.transform = 'scaleX(' + (pct / 100).toFixed(4) + ')';
      raf = 0;
    }
    function schedule() {
      if (!raf) raf = window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    update();
  }

  /* 2. One-shot scroll reveal (progressive enhancement: visible by default without JS) */
  function initScrollReveal() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (!nodes.length) return;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      nodes.forEach(function (el) {
        el.classList.add('is-revealed');
      });
      return;
    }

    document.documentElement.classList.add('has-motion');

    function revealIfNear(el) {
      var rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 140) {
        el.classList.add('is-revealed');
        return true;
      }
      return false;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '120px 0px 140px 0px', threshold: 0.01 }
    );

    nodes.forEach(function (el) {
      if (!revealIfNear(el)) {
        observer.observe(el);
      }
    });

    var raf = 0;
    function scanVisible() {
      raf = 0;
      var maxScroll = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      var atBottom = window.innerHeight + window.scrollY >= maxScroll - 240;
      nodes.forEach(function (el) {
        if (el.classList.contains('is-revealed')) return;
        if (atBottom || revealIfNear(el)) {
          el.classList.add('is-revealed');
          observer.unobserve(el);
        }
      });
    }

    window.addEventListener(
      'scroll',
      function () {
        if (!raf) raf = window.requestAnimationFrame(scanVisible);
      },
      { passive: true }
    );
    scanVisible();
  }

  /* 3. Metric count-up triggered when visible */
  function animateCounter(el) {
    var target = parseInt(el.getAttribute('data-count') || '', 10);
    if (!Number.isFinite(target)) return;
    var suffix = el.getAttribute('data-suffix') || '';
    if (prefersReducedMotion) {
      el.textContent = target.toLocaleString('en-GB') + suffix;
      return;
    }
    var duration = 1100;
    var start = performance.now();
    function step(now) {
      var progress = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      var current = Math.round(target * eased);
      el.textContent = current.toLocaleString('en-GB') + suffix;
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        el.textContent = target.toLocaleString('en-GB') + suffix;
      }
    }
    window.requestAnimationFrame(step);
  }

  function initCounters() {
    var counters = document.querySelectorAll('[data-count]');
    if (!counters.length) return;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      counters.forEach(animateCounter);
      return;
    }
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.25 }
    );
    counters.forEach(function (el) {
      observer.observe(el);
    });
  }

  /* 4. Off-screen video auto-pause + user pause/play control */
  function initVideos() {
    var videos = document.querySelectorAll('video[data-pausable]');
    if (!videos.length) return;

    videos.forEach(function (video) {
      if (prefersReducedMotion) {
        video.removeAttribute('autoplay');
        video.pause();
      }
    });

    if (!prefersReducedMotion && 'IntersectionObserver' in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            var v = entry.target;
            if (v.getAttribute('data-user-paused') === 'true') return;
            if (entry.isIntersecting) {
              var p = v.play();
              if (p && typeof p.catch === 'function') p.catch(function () {});
            } else {
              v.pause();
            }
          });
        },
        { threshold: 0.05 }
      );
      videos.forEach(function (v) {
        observer.observe(v);
      });
    }

    document.querySelectorAll('[data-video-toggle]').forEach(function (btn) {
      var targetId = btn.getAttribute('data-video-toggle');
      var video = targetId ? document.getElementById(targetId) : null;
      if (!video) return;

      function syncLabel() {
        var paused = video.paused;
        btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
        btn.textContent = paused ? 'Play motion' : 'Pause motion';
      }

      btn.addEventListener('click', function () {
        if (video.paused) {
          video.setAttribute('data-user-paused', 'false');
          var p = video.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        } else {
          video.setAttribute('data-user-paused', 'true');
          video.pause();
        }
        syncLabel();
      });
      syncLabel();
    });
  }

  /* 5. Accessible tabs (Product Showcase & Lifecycle Explorer) */
  function initTabs() {
    document.querySelectorAll('[data-tab-group]').forEach(function (group) {
      var tabs = Array.prototype.slice.call(group.querySelectorAll('[role="tab"]'));
      var panels = Array.prototype.slice.call(group.querySelectorAll('[role="tabpanel"]'));
      if (!tabs.length || !panels.length) return;

      function activate(tab, moveFocus) {
        var panelId = tab.getAttribute('aria-controls');
        tabs.forEach(function (t) {
          var selected = t === tab;
          t.setAttribute('aria-selected', selected ? 'true' : 'false');
          t.setAttribute('tabindex', selected ? '0' : '-1');
          t.classList.toggle('is-active', selected);
        });
        panels.forEach(function (p) {
          var active = p.id === panelId;
          p.hidden = !active;
          p.classList.toggle('is-active', active);
        });
        if (moveFocus) tab.focus();
      }

      tabs.forEach(function (tab, index) {
        tab.addEventListener('click', function () {
          activate(tab, false);
        });
        tab.addEventListener('keydown', function (e) {
          var nextIdx = -1;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            nextIdx = (index + 1) % tabs.length;
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            nextIdx = (index - 1 + tabs.length) % tabs.length;
          } else if (e.key === 'Home') {
            nextIdx = 0;
          } else if (e.key === 'End') {
            nextIdx = tabs.length - 1;
          }
          if (nextIdx >= 0) {
            e.preventDefault();
            activate(tabs[nextIdx], true);
          }
        });
      });
    });
  }

  /* 6. Screenshot lightbox */
  function initLightbox() {
    var dialog = document.getElementById('acqi-lightbox');
    if (!dialog) return;
    var img = dialog.querySelector('[data-lightbox-img]');
    var caption = dialog.querySelector('[data-lightbox-caption]');
    var closeBtn = dialog.querySelector('[data-lightbox-close]');
    var opener = null;

    function open(src, alt, cap, trigger) {
      if (!img) return;
      opener = trigger || null;
      img.src = src;
      img.alt = alt || '';
      if (caption) caption.textContent = cap || '';
      dialog.hidden = false;
      document.body.classList.add('has-modal');
      if (closeBtn) closeBtn.focus();
    }

    function close() {
      dialog.hidden = true;
      document.body.classList.remove('has-modal');
      if (opener && typeof opener.focus === 'function') opener.focus();
    }

    document.querySelectorAll('[data-lightbox-src]').forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        open(
          trigger.getAttribute('data-lightbox-src') || '',
          trigger.getAttribute('data-lightbox-alt') || '',
          trigger.getAttribute('data-lightbox-cap') || '',
          trigger
        );
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', close);
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !dialog.hidden) close();
    });
  }

  /* 7. Interactive Deal-to-Estate Topology Graph inspector */
  function initTopology() {
    document.querySelectorAll('[data-topology]').forEach(function (wrap) {
      var nodes = Array.prototype.slice.call(wrap.querySelectorAll('[data-topo-node]'));
      var details = Array.prototype.slice.call(wrap.querySelectorAll('[data-topo-detail]'));
      if (!nodes.length || !details.length) return;

      function select(id) {
        nodes.forEach(function (n) {
          var active = n.getAttribute('data-topo-node') === id;
          n.classList.toggle('is-active', active);
          n.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        details.forEach(function (d) {
          d.hidden = d.getAttribute('data-topo-detail') !== id;
        });
      }

      nodes.forEach(function (n) {
        var id = n.getAttribute('data-topo-node');
        n.addEventListener('click', function () {
          select(id);
        });
        n.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            select(id);
          }
        });
      });
    });
  }

  /* 8. Discovery Coverage & Support Topic Filters */
  function initFilters() {
    document.querySelectorAll('[data-filter-root]').forEach(function (root) {
      var buttons = Array.prototype.slice.call(root.querySelectorAll('[data-filter-btn]'));
      var search = root.querySelector('[data-filter-search]');
      var items = Array.prototype.slice.call(root.querySelectorAll('[data-filter-item]'));
      var countEl = root.querySelector('[data-filter-count]');
      var emptyEl = root.querySelector('[data-filter-empty]');
      var activeCat = 'all';

      function apply() {
        var q = search ? String(search.value || '').trim().toLowerCase() : '';
        var visible = 0;
        var moduleTotal = 0;

        items.forEach(function (item) {
          var cat = (item.getAttribute('data-filter-cat') || '').toLowerCase();
          var hay = (item.getAttribute('data-filter-text') || item.textContent || '').toLowerCase();
          var matchCat = activeCat === 'all' || cat === activeCat;
          var matchQ = !q || hay.indexOf(q) >= 0;
          var show = matchCat && matchQ;
          item.hidden = !show;
          if (show) {
            visible += 1;
            var modCount = parseInt(item.getAttribute('data-module-count') || '0', 10);
            if (Number.isFinite(modCount)) moduleTotal += modCount;
          }
        });

        if (countEl) {
          var mode = countEl.getAttribute('data-count-mode') || 'items';
          if (mode === 'modules') {
            countEl.textContent =
              visible +
              (visible === 1 ? ' family' : ' families') +
              ' · ' +
              moduleTotal +
              ' modules shown';
          } else {
            countEl.textContent = visible + (visible === 1 ? ' note shown' : ' notes shown');
          }
        }
        if (emptyEl) emptyEl.hidden = visible > 0;
      }

      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeCat = (btn.getAttribute('data-filter-btn') || 'all').toLowerCase();
          buttons.forEach(function (b) {
            var active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          apply();
        });
      });

      if (search) {
        search.addEventListener('input', apply);
      }
      apply();
    });
  }

  /* 9. Mobile navigation toggle */
  function initMobileNav() {
    var toggle = document.querySelector('[data-nav-toggle]');
    var nav = document.getElementById('primary-nav');
    if (!toggle || !nav) return;

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      nav.classList.toggle('is-open', open);
    }

    toggle.addEventListener('click', function () {
      var isOpen = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!isOpen);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setOpen(false);
    });
  }

  /* 10. GSAP + ScrollTrigger 60fps choreography (hero 6-layer parallax, 4-plate boundary assembly, editorial glide) */
  var gsapMotionPaused = false;
  var gsapTimelines = [];
  var gsapTriggers = [];

  var gsapCinemaInitialized = false;

  function initGsapCinema() {
    if (gsapCinemaInitialized) return;
    var gsap = window.gsap;
    var ScrollTrigger = window.ScrollTrigger;
    if (!gsap || !ScrollTrigger || prefersReducedMotion) return;
    gsapCinemaInitialized = true;

    gsap.registerPlugin(ScrollTrigger);

    /* A. Hero 6-layer Nano Banana + sharp parallax entrance & scroll scrub */
    var heroStage = document.querySelector('[data-hero-stage]');
    if (heroStage) {
      var l1 = heroStage.querySelector('[data-parallax="1"]');
      var l2 = heroStage.querySelector('[data-parallax="2"]');
      var l3 = heroStage.querySelector('[data-parallax="3"]');
      var l4 = heroStage.querySelector('[data-parallax="4"]');
      var l5 = heroStage.querySelector('[data-parallax="5"]');
      var l6 = heroStage.querySelector('[data-parallax="6"]');
      var heroCopy = heroStage.querySelectorAll('[data-hero-stagger]');
      var heroFrame = heroStage.querySelector('[data-hero-frame]');

      /* Crisp orchestral load entrance (zero opacity:0 on LCP headline or workspace frame so LCP < 1.1s) */
      var intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
      if (l3) intro.from(l3, { xPercent: -2.6, yPercent: 2.0, duration: 1.05 }, 0);
      if (l5) intro.from(l5, { xPercent: 3.0, yPercent: 2.4, duration: 1.1 }, 0.04);
      if (l4) intro.from(l4, { opacity: 0.45, scale: 0.98, duration: 1.15 }, 0.12);
      if (heroCopy.length) {
        intro.from(heroCopy, { y: 12, duration: 0.62, stagger: 0.06, clearProps: 'transform' }, 0.04);
      }
      if (heroFrame) {
        intro.from(heroFrame, { y: 16, scale: 0.99, duration: 0.72, clearProps: 'transform' }, 0.1);
      }
      gsapTimelines.push(intro);

      /* Subtle continuous optical bridge shimmer */
      if (l4) {
        var bridgePulse = gsap.to(l4, {
          opacity: 0.96,
          duration: 3.2,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        gsapTimelines.push(bridgePulse);
      }

      /* 60fps scroll-linked depth separation across all 6 transparent layers */
      var parallaxTl = gsap.timeline({
        scrollTrigger: {
          trigger: heroStage,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.65,
        },
      });
      if (l1) parallaxTl.to(l1, { yPercent: -6, ease: 'none' }, 0);
      if (l2) parallaxTl.to(l2, { yPercent: -12, ease: 'none' }, 0);
      if (l3) parallaxTl.to(l3, { xPercent: -3.5, yPercent: -18, ease: 'none' }, 0);
      if (l4) parallaxTl.to(l4, { yPercent: -11, scale: 1.04, ease: 'none' }, 0);
      if (l5) parallaxTl.to(l5, { xPercent: 4.0, yPercent: -24, ease: 'none' }, 0);
      if (l6) parallaxTl.to(l6, { yPercent: -28, ease: 'none' }, 0);
      if (heroFrame) parallaxTl.to(heroFrame, { y: -22, ease: 'none' }, 0);
      if (parallaxTl.scrollTrigger) gsapTriggers.push(parallaxTl.scrollTrigger);
      gsapTimelines.push(parallaxTl);
    }

    /* B. Chapter 01: 4-Plate Titanium-Glass Sovereign Boundary Scroll Assembly */
    var boundarySection = document.querySelector('[data-boundary-section]');
    if (boundarySection) {
      var plates = Array.prototype.slice.call(boundarySection.querySelectorAll('[data-plate]'));
      var steps = Array.prototype.slice.call(boundarySection.querySelectorAll('[data-boundary-step]'));
      var readout = boundarySection.querySelector('[data-boundary-readout]');
      var labels = [
        '01 / 04 · Signed package',
        '02 / 04 · Your directory',
        '03 / 04 · Local evidence store',
        '04 / 04 · Open exit path',
      ];

      function activateStep(idx) {
        steps.forEach(function (el, i) {
          el.classList.toggle('is-active', i === idx);
        });
        if (readout && labels[idx]) readout.textContent = labels[idx];
      }

      if (plates.length === 4) {
        /* Start separated vertically in isometric space, then stack & lock cleanly as you scroll */
        var offsets = [-34, -12, 12, 34];
        var stackTl = gsap.timeline({
          scrollTrigger: {
            trigger: boundarySection,
            start: 'top 72%',
            end: 'bottom 68%',
            scrub: 0.7,
            onUpdate: function (self) {
              var idx = Math.min(3, Math.max(0, Math.floor(self.progress * 3.99)));
              activateStep(idx);
            },
          },
        });
        plates.forEach(function (plate, idx) {
          gsap.set(plate, { y: offsets[idx], opacity: 0.88 });
          stackTl.to(plate, { y: 0, opacity: 1, ease: 'none' }, 0);
        });
        if (stackTl.scrollTrigger) gsapTriggers.push(stackTl.scrollTrigger);
        gsapTimelines.push(stackTl);
      }

      /* Allow clicking any boundary step card to highlight and focus that ring */
      steps.forEach(function (step, idx) {
        step.addEventListener('click', function () {
          activateStep(idx);
        });
      });
    }

    /* C. Staggered proof metrics & chapter reveals (safe immediateRender:false so nothing ever stalls hidden) */
    document.querySelectorAll('[data-gsap-stagger]').forEach(function (group) {
      var items = group.querySelectorAll('[data-gsap-item]');
      if (!items.length) return;
      var tw = gsap.from(items, {
        y: 20,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: group,
          start: 'top 90%',
          once: true,
        },
      });
      if (tw.scrollTrigger) gsapTriggers.push(tw.scrollTrigger);
    });

    document.querySelectorAll('[data-gsap-reveal]').forEach(function (el) {
      var tw = gsap.from(el, {
        y: 22,
        opacity: 0,
        duration: 0.72,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: el,
          start: 'top 92%',
          once: true,
        },
      });
      if (tw.scrollTrigger) gsapTriggers.push(tw.scrollTrigger);
    });

    /* D. Gentle depth glide on editorial feature photography & London dawn CTA */
    document.querySelectorAll('[data-parallax-media]').forEach(function (media) {
      var tw = gsap.fromTo(
        media,
        { yPercent: -5, scale: 1.06 },
        {
          yPercent: 5,
          scale: 1.06,
          ease: 'none',
          scrollTrigger: {
            trigger: media.parentElement || media,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6,
          },
        }
      );
      if (tw.scrollTrigger) gsapTriggers.push(tw.scrollTrigger);
    });

    /* E. Global Pause motion toggle controlling GSAP, CSS animations, and all videos */
    document.querySelectorAll('[data-motion-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        gsapMotionPaused = !gsapMotionPaused;
        document.documentElement.classList.toggle('motion-paused', gsapMotionPaused);
        btn.setAttribute('aria-pressed', gsapMotionPaused ? 'true' : 'false');
        btn.textContent = gsapMotionPaused ? 'Play motion' : 'Pause motion';

        gsapTimelines.forEach(function (tl) {
          if (gsapMotionPaused) tl.pause();
          else tl.resume();
        });
        gsapTriggers.forEach(function (st) {
          if (gsapMotionPaused) st.disable(false);
          else st.enable(false);
        });
        document.querySelectorAll('video[data-pausable]').forEach(function (v) {
          if (gsapMotionPaused) {
            v.setAttribute('data-user-paused', 'true');
            v.pause();
          } else {
            v.setAttribute('data-user-paused', 'false');
            var p = v.play();
            if (p && typeof p.catch === 'function') p.catch(function () {});
          }
        });
      });
    });
  }

  ready(function () {
    initScrollProgress();
    initScrollReveal();
    initCounters();
    initVideos();
    initTabs();
    initLightbox();
    initTopology();
    initFilters();
    initMobileNav();
    initGsapCinema();
    window.addEventListener('acqi:gsap-ready', initGsapCinema, { once: true });
  });
})();
