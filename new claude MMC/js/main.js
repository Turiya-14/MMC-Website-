/* =============================================================
   MakeMyCampaign — main.js
   ============================================================= */
(function(){
  "use strict";

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  var hasGSAP = typeof window.gsap !== 'undefined';

  if (hasGSAP && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }

  /* ---------------------------------------------------------
     Keep ScrollTrigger's pin/scrub math in sync with real page
     height. Lazy-loaded images (the 40 client logos, manifesto
     photos, filmstrip tiles — anything with loading="lazy") finish
     loading AFTER GSAP's initial measurements and quietly shift
     everything below them; the same thing happens the moment a new
     section is added to the page. Without this, every pinned/scrub
     section below the shift (the manifesto orbit, the showpiece
     filmstrip) drifts out of sync with the scrollbar — scroll feels
     "stuck" or snaps — until the next manual resize/refresh. A
     single debounced ResizeObserver on <body> catches all of these
     causes at once, generically, instead of patching each one. */
  if (hasGSAP && window.ScrollTrigger && typeof ResizeObserver !== 'undefined'){
    var stRefreshTimer = null;
    var scheduleSTRefresh = function(){
      clearTimeout(stRefreshTimer);
      stRefreshTimer = setTimeout(function(){ ScrollTrigger.refresh(); }, 120);
    };
    new ResizeObserver(scheduleSTRefresh).observe(document.body);
  }

  /* ---------------------------------------------------------
     Lazy-load below-the-fold video
     The "Latest work" brand video (and any other video shipped as
     data-src + preload="none") is several MB and sits well below the
     first screen, so the browser requests nothing until it is about to
     scroll into view. A single IntersectionObserver (rootMargin gives
     it a head start) swaps data-src -> src, loads, plays, and then
     unobserves so each clip only loads once.
     The "We build brands" filmstrip reels are skipped here — they have
     their own loader further down (play only while on screen, one reel
     with sound at a time). Under prefers-reduced-motion the clip still
     loads so its tile shows a still first frame, but it never autoplays.
     --------------------------------------------------------- */
  var lazyVideos = Array.prototype.filter.call(
    document.querySelectorAll('video[data-src]'),
    function(v){ return !v.closest('.filmstrip-tile'); }
  );
  var revealLazyVideo = function(v){
    v.src = v.dataset.src;
    v.removeAttribute('data-src');
    if (prefersReduced) v.preload = 'metadata';
    v.load();
    if (!prefersReduced) v.play().catch(function(){ /* autoplay can be refused before user interaction; harmless */ });
  };
  if (lazyVideos.length){
    if (typeof IntersectionObserver !== 'undefined'){
      var videoObserver = new IntersectionObserver(function(entries, observer){
        entries.forEach(function(entry){
          if (!entry.isIntersecting) return;
          revealLazyVideo(entry.target);
          observer.unobserve(entry.target);
        });
      }, { rootMargin: '600px 0px' });
      lazyVideos.forEach(function(v){ videoObserver.observe(v); });
    } else {
      // no IntersectionObserver support: fail open rather than never loading
      lazyVideos.forEach(revealLazyVideo);
    }
  }

  /* ---------------------------------------------------------
     Lenis smooth scroll (skip on touch / reduced motion)
     --------------------------------------------------------- */
  var lenis = null;
  if (!isTouch && !prefersReduced && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on('scroll', hasGSAP && window.ScrollTrigger ? ScrollTrigger.update : function(){});
    if (hasGSAP) {
      gsap.ticker.add(function(time){ lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      requestAnimationFrame(function raf(time){ lenis.raf(time); requestAnimationFrame(raf); });
    }
  }

  /* ---------------------------------------------------------
     Preloader
     --------------------------------------------------------- */
  var preloader = document.getElementById('preloader');
  var pct = document.getElementById('preloader-pct');
  var fill = document.getElementById('preloader-fill');
  var words = document.querySelectorAll('.preloader-word');

  function litWords(p){
    var steps = words.length;
    var lit = Math.floor((p/100) * steps);
    words.forEach(function(w, i){ w.classList.toggle('is-lit', i < lit || p >= 100); });
  }

  var progress = 0;
  var target = 0;
  var loaded = false;

  if (preloader && pct && fill){
    window.addEventListener('load', function(){ loaded = true; target = 100; });
    // simulated ramp so it never feels stuck, but waits for real load to finish
    var rampInterval = setInterval(function(){
      if (!loaded) target = Math.min(target + Math.random()*9 + 2, 92);
    }, 220);

    var tickPreloader = function(){
      progress += (target - progress) * 0.12;
      if (target - progress < 0.3) progress = target;
      var shown = Math.round(progress);
      pct.textContent = shown;
      fill.style.width = shown + '%';
      litWords(shown);

      if (progress >= 100){
        clearInterval(rampInterval);
        finishPreloader();
        return;
      }
      requestAnimationFrame(tickPreloader);
    };
    requestAnimationFrame(tickPreloader);

    // hard fallback: never block the site for more than ~4.5s
    setTimeout(function(){ loaded = true; target = 100; }, 4500);
  } else {
    // pages with no preloader markup (e.g. work.html) skip straight to the
    // hero/intro reveal once the DOM is ready
    playHeroIntro();
  }

  function finishPreloader(){
    preloader.classList.add('is-done');
    document.body.classList.add('is-ready');
    setTimeout(function(){
      preloader.style.display = 'none';
      playHeroIntro();
    }, 700);
  }

  /* ---------------------------------------------------------
     Hero intro (headline lines rise in)
     --------------------------------------------------------- */
  function playHeroIntro(){
    var showcase = document.querySelector('.showcase');
    if (showcase) {
      if (!hasGSAP || prefersReduced) return;
      gsap.from(showcase.querySelectorAll('.showcase-mask > span'), {yPercent:110,duration:.7,stagger:.09,ease:'power3.out'});
      gsap.from(showcase.querySelectorAll('.showcase-image'), {y:35,scale:.96,opacity:0,duration:.9,stagger:.12,ease:'power3.out'});
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', function(){
        gsap.to(showcase.querySelector('.showcase-art'), {scale:1.08,y:-24,ease:'none',scrollTrigger:{trigger:showcase,start:'top top',end:'bottom top',scrub:true}});
        gsap.to(showcase.querySelector('.showcase-copy'), {y:-45,ease:'none',scrollTrigger:{trigger:showcase,start:'top top',end:'bottom top',scrub:true}});
      });
      return;
    }

    /* "The Broadcast" hero: headline lines rise in, the megaphone pops.
       Only in live (scroll-driven) mode — otherwise the hero is already
       showing its finished static frame. */
    var bcIntro = document.getElementById('hero');
    if (!hasGSAP || !bcIntro || !bcIntro.classList.contains('bc--live')) return;
    gsap.to(bcIntro.querySelectorAll('.bc-h1 .bc-line > span'), { '--in':1, duration:1.2, ease:'power4.out', stagger:.1 });
    gsap.fromTo(bcIntro.querySelector('.bc-pop'), { scale:.55, rotate:-25, opacity:0 },
      { scale:1, rotate:0, opacity:1, duration:1.3, ease:'back.out(1.6)', delay:.15 });
    gsap.to(bcIntro.querySelectorAll('.bc-brand, .bc-eyebrow, .bc-vol'),
      { opacity:1, duration:.8, delay:.45, stagger:.1, clearProps:'opacity' });
  }

  /* ---------------------------------------------------------
     Scroll progress rails
     --------------------------------------------------------- */
  var railTop = document.getElementById('railTop');
  var railBottom = document.getElementById('railBottom');
  var toTopBtn = document.getElementById('toTop');

  function updateRails(){
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.min(window.scrollY / h, 1) : 0;
    railTop.style.transform = 'scaleX(' + p + ')';
    railBottom.style.transform = 'scaleX(' + p + ')';
    toTopBtn.classList.toggle('is-visible', window.scrollY > window.innerHeight * 0.6);
  }
  window.addEventListener('scroll', updateRails, { passive:true });
  updateRails();

  toTopBtn.addEventListener('click', function(){
    if (lenis) lenis.scrollTo(0, { duration: 1.2 });
    else window.scrollTo({ top:0, behavior:'smooth' });
  });

  /* ---------------------------------------------------------
     Quick nav — full-screen overlay menu (the old header's
     "+" opened this same overlay; only the sticky bar around
     it is gone). Big stacked links, Jio-style.
     --------------------------------------------------------- */
  var quickNav = document.getElementById('quickNav');
  var quickNavToggle = document.getElementById('quickNavToggle');
  var navOverlay = document.getElementById('quickNavOverlay');
  if (quickNav && quickNavToggle && navOverlay){
    var setNavOpen = function(open){
      quickNav.classList.toggle('is-open', open);
      navOverlay.classList.toggle('is-open', open);
      navOverlay.setAttribute('aria-hidden', open ? 'false' : 'true');
      quickNavToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.documentElement.classList.toggle('nav-open', open);
      if (lenis){ if (open) lenis.stop(); else lenis.start(); }
    };
    quickNavToggle.addEventListener('click', function(e){
      e.stopPropagation();
      setNavOpen(!quickNav.classList.contains('is-open'));
    });
    navOverlay.addEventListener('click', function(e){
      if (e.target === navOverlay) setNavOpen(false);
    });
    navOverlay.querySelectorAll('a').forEach(function(a){
      a.addEventListener('click', function(){ setNavOpen(false); });
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && quickNav.classList.contains('is-open')) setNavOpen(false);
    });
  }

  /* ---------------------------------------------------------
     Internal anchor links (footer nav, hero CTA) use Lenis
     --------------------------------------------------------- */
  document.querySelectorAll('a[href^="#"]').forEach(function(link){
    link.addEventListener('click', function(e){
      var id = link.getAttribute('href');
      if (id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { duration: 1.2, offset: 0 });
      else target.scrollIntoView({ behavior:'smooth' });
    });
  });

  /* ---------------------------------------------------------
     Custom cursor + magnetic buttons (desktop only)
     --------------------------------------------------------- */
  if (!isTouch){
    document.documentElement.classList.add('has-cursor');
    var cursor = document.getElementById('cursor');
    var cx = window.innerWidth/2, cy = window.innerHeight/2, curX = cx, curY = cy;
    window.addEventListener('mousemove', function(e){ cx = e.clientX; cy = e.clientY; });
    (function animCursor(){
      curX += (cx - curX) * 0.18;
      curY += (cy - curY) * 0.18;
      cursor.style.transform = 'translate(' + curX + 'px,' + curY + 'px) translate(-50%,-50%)';
      requestAnimationFrame(animCursor);
    })();

    document.querySelectorAll('a, button, .service-row, .youtube-selector > summary').forEach(function(el){
      el.addEventListener('mouseenter', function(){ cursor.classList.add('is-active'); });
      el.addEventListener('mouseleave', function(){ cursor.classList.remove('is-active'); });
    });

    document.querySelectorAll('.magnetic').forEach(function(el){
      el.addEventListener('mousemove', function(e){
        var r = el.getBoundingClientRect();
        var mx = e.clientX - r.left - r.width/2;
        var my = e.clientY - r.top - r.height/2;
        el.style.transform = 'translate(' + mx*0.28 + 'px,' + my*0.35 + 'px)';
      });
      el.addEventListener('mouseleave', function(){ el.style.transform = ''; });
    });

    /* Hero channel cards lean with the mouse (CSS reads --mx/--my) */
    var bcHero = document.getElementById('hero');
    if (bcHero && bcHero.classList.contains('bc') && !prefersReduced){
      bcHero.addEventListener('mousemove', function(e){
        bcHero.style.setProperty('--mx', (e.clientX / window.innerWidth * 2 - 1).toFixed(3));
        bcHero.style.setProperty('--my', (e.clientY / window.innerHeight * 2 - 1).toFixed(3));
      });
    }

    /* Footer spheres lean gently with the mouse (CSS reads --mx/--my) */
    var contactEl = document.getElementById('contact');
    if (contactEl && !prefersReduced){
      contactEl.addEventListener('mousemove', function(e){
        var r = contactEl.getBoundingClientRect();
        contactEl.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
        contactEl.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
      });
      contactEl.addEventListener('mouseleave', function(){
        contactEl.style.setProperty('--mx', '0');
        contactEl.style.setProperty('--my', '0');
      });
    }
  }

  /* ---------------------------------------------------------
     Scroll-triggered reveals (only if GSAP present)
     --------------------------------------------------------- */
  if (hasGSAP && window.ScrollTrigger && !prefersReduced){

    /* Hero — "The Broadcast". The section becomes a tall pinned stage
       (.bc--live) and one scrubbed timeline tweens the CSS progress
       variables that style.css turns into the three scenes. Starting
       values are set here; the stylesheet defaults are the final frame. */
    var bcEl = document.getElementById('hero');
    if (bcEl && bcEl.classList.contains('bc')){
      bcEl.classList.add('bc--live');
      bcEl.classList.remove('bc-final');
      var bcCards = gsap.utils.toArray(bcEl.querySelectorAll('.bc-card'));
      gsap.set(bcEl, { '--h1':0, '--m':0, '--f':0, '--mq':0, '--spread':1, '--cs':1, '--out':0, '--h3':0, '--vol':0 });
      gsap.set(bcCards, { '--p':0 });
      gsap.set(bcEl.querySelectorAll('.bc-h1 .bc-line > span'), { '--in':0 });
      gsap.set(bcEl.querySelectorAll('.bc-pop, .bc-brand, .bc-eyebrow, .bc-vol'), { opacity:0 });

      gsap.timeline({
        defaults:{ ease:'none' },
        scrollTrigger:{
          trigger:bcEl, start:'top top', end:'bottom bottom', scrub:0.8,
          onUpdate:function(st){ bcEl.classList.toggle('bc-final', st.progress > 0.78); }
        }
      })
        .to(bcEl, { '--vol':1, duration:10 }, 0)
        .to(bcEl, { '--h1':1, duration:1.4, ease:'power2.in' }, 0.3)        // "We don't run ads." leaves
        .to(bcEl, { '--m':1, duration:2.2, ease:'power2.inOut' }, 0.5)      // megaphone to centre
        .to(bcEl, { '--f':1, duration:2.6, ease:'power2.inOut' }, 0.8)      // blue floods out of it
        .to(bcCards, { '--p':1, duration:2, ease:'back.out(1.6)', stagger:0.2 }, 1.9) // channels burst out
        .to(bcEl, { '--mq':1, duration:1, ease:'power1.out' }, 2.1)
        .fromTo(bcEl.querySelector('.bc-marquee-track'), { xPercent:0 }, { xPercent:-30, duration:5 }, 1.8)
        .to(bcEl, { '--mq':0, duration:1 }, 5.3)
        .to(bcEl, { '--spread':1.18, '--cs':.86, duration:2.2, ease:'power1.inOut' }, 5.1) // channels open into an orbit
        .to(bcEl, { '--out':1, duration:1.5, ease:'power2.in' }, 5.1)       // megaphone bows out
        .to(bcEl, { '--h3':1, duration:2.2, ease:'power3.out' }, 6.1);      // "We build brands."
    }

    /* Manifesto: pinned 3D orbit. Panels are arranged in a circle in 3D
       space (base transform set once below); scrolling spins the shared
       .manifesto-stage so each panel sweeps through "front and center" in
       turn, Jio-Creative-Labs style. A single scrubbed tween drives a proxy
       angle; onUpdate recomputes every panel's scale/opacity/brightness from
       its angular distance to the camera, so depth stays in sync with the
       rotation (no separate per-panel scroll triggers to desync). Skipped
       on narrow screens — see the matching CSS fallback for why. */
    var manifestoStage = document.getElementById('manifestoStage');
    var manifestoPanels = gsap.utils.toArray('.manifesto-panel');
    var manifestoFinal = document.getElementById('manifestoFinal');
    var manifestoScene = document.querySelector('.manifesto-scene');

    /* Set up only while the desktop layout applies (the ≤680px CSS shows a
       static stack instead). gsap.matchMedia builds the orbit when the
       viewport enters this range and tears it down — tweens, ScrollTrigger
       and every inline style it wrote — when it leaves, so resizing across
       the breakpoint can never leave a half-rotated ring behind. */
    if (manifestoStage && manifestoPanels.length) gsap.matchMedia().add('(min-width: 681px)', function(){
      var panelCount = manifestoPanels.length;
      var angleStep = 360 / panelCount;
      var ringRadius = 0;
      var currentAngle = 0;

      /* Ring radius comes from the stage's LAYOUT width (offsetWidth ignores
         transforms) — never from a panel's on-screen box. Mid-spin a panel is
         rotated, scaled and perspective-projected, so measuring it then
         (which any ScrollTrigger refresh did: a lazy image loading, a resize)
         returned a tiny width, collapsed the ring and made the panels slice
         through each other. 2.35x the inscribed radius keeps the spacing the
         design was tuned to (~1.17x the panel width for 4 panels); the floor
         is the hard no-overlap minimum for the largest panel scale (1.08)
         with 30% headroom, so no measurement can ever bring them together. */
      function layoutRing(){
        var w = manifestoStage.offsetWidth || 380;
        var t = Math.tan(Math.PI / Math.max(panelCount, 3));
        var designed = (w / 2) / t * 2.35;
        var noOverlap = (w / 2) * 1.08 / t * 1.3;
        ringRadius = Math.round(Math.max(designed, noOverlap, w * 0.9));
        paintPanels(currentAngle);
      }
      function paintPanels(stageAngle){
        currentAngle = stageAngle;
        // Spin the whole ring: the stage's own rotateY composes (via
        // transform-style:preserve-3d) with each panel's fixed base
        // rotateY+translateZ, which is what actually sweeps panels past
        // the front-center camera position.
        manifestoStage.style.transform = 'rotateY(' + stageAngle + 'deg)';
        manifestoPanels.forEach(function(panel, i){
          var base = i * angleStep;
          var world = ((base + stageAngle) % 360 + 540) % 360 - 180; // normalize -180..180
          var focus = Math.cos(world * Math.PI / 180); // 1 = facing camera, -1 = facing away
          var norm = (focus + 1) / 2; // 0..1
          // Sharpen the falloff (norm^1.6) so off-angle panels shrink/dim
          // faster — they're smaller and fainter sooner, which reads as
          // separation instead of a collision during the crossfade.
          var sharp = Math.pow(norm, 1.6);
          var scale = 0.62 + sharp * 0.46;
          panel.style.transform = 'rotateY(' + base + 'deg) translateZ(' + ringRadius + 'px) scale(' + scale + ')';
          panel.style.opacity = 0.1 + sharp * 0.9;
          panel.style.filter = 'brightness(' + (0.38 + sharp * 0.82) + ')';
          panel.style.zIndex = Math.round(sharp * 100);
        });
      }

      layoutRing();

      // keep the radius in step with the stage's real size (rAF-batched)
      var ringRO = null, ringRaf = 0;
      if (typeof ResizeObserver !== 'undefined'){
        ringRO = new ResizeObserver(function(){
          cancelAnimationFrame(ringRaf);
          ringRaf = requestAnimationFrame(layoutRing);
        });
        ringRO.observe(manifestoStage);
      }

      var per = 1 / (panelCount + 1);
      var proxy = { angle: 0 };
      var manifestoTl = gsap.timeline({
        scrollTrigger: {
          trigger: '.manifesto',
          start: 'top top',
          end: 'bottom bottom',
          // scrub:true (not a number) — Lenis already smooths the scroll
          // position itself; stacking a scrub delay (e.g. 0.6) on top of
          // that added a second, independent lag, so the orbit kept
          // drifting/rotating for a beat after the wheel stopped instead
          // of tracking the scrollbar directly. That's what read as the
          // panels ("We run the broadcasts." / "We book the outdoor.") feeling
          // laggy/unsmooth.
          scrub: true,
          onRefresh: layoutRing,
        }
      });
      manifestoTl
        .to(proxy, {
          angle: -(panelCount - 1) * angleStep,
          duration: panelCount * per,
          ease: 'none',
          onUpdate: function(){ paintPanels(proxy.angle); },
        }, 0)
        .to(manifestoScene, { opacity: 0, duration: per * 0.6, ease: 'power2.in' }, panelCount * per + per * 0.1)
        .fromTo(manifestoFinal, { opacity: 0 }, { opacity: 1, duration: per * 0.6, ease: 'power2.out' }, panelCount * per + per * 0.25);

      // leaving the desktop range: matchMedia reverts the GSAP tweens and
      // ScrollTrigger; clear the styles paintPanels wrote by hand
      return function(){
        if (ringRO) ringRO.disconnect();
        cancelAnimationFrame(ringRaf);
        manifestoStage.style.transform = '';
        manifestoPanels.forEach(function(panel){
          panel.style.transform = '';
          panel.style.opacity = '';
          panel.style.filter = '';
          panel.style.zIndex = '';
        });
      };
    });

    /* Showpiece: pinned horizontal filmstrip — ONE shared scroll-linked
       transform on the track (not six independently-animated badges), so
       there's nothing to desync or flicker as the user scrolls. */
    var filmstripTrack = document.getElementById('filmstripTrack');
    if (filmstripTrack){
      gsap.to(filmstripTrack, {
        x: function(){ return -(filmstripTrack.scrollWidth - window.innerWidth); },
        ease: 'none',
        scrollTrigger: {
          trigger:'.showpiece', start:'top top', end:'bottom bottom',
          scrub:true, invalidateOnRefresh:true
        }
      });
    }

    /* "What's going on" center video: when the tile's center reaches the
       middle of the viewport the section pins, the tile scales up until it
       covers the screen and the eight side tiles slide out and fade; after a
       short hold the pin releases and the page scrolls on (the footer then
       slides over the still-zoomed tile — see .contact's z-index).
       Everything is transform/opacity only. The tile scales to COVER the
       viewport (its blurred backdrop fills the screen) while the media slot
       inside is counter-scaled so the clip itself ends up CONTAINED, never
       cropped — so the clip's shape, or swapping the <video> for an
       <iframe>, needs no change here. */
    var zoomTile = document.getElementById('latestVideoTile');
    var zoomSection = zoomTile ? zoomTile.closest('.latest') : null;
    var zoomMedia = zoomTile ? zoomTile.querySelector('.latest-media') : null;
    if (zoomTile && zoomSection && zoomMedia){
      var zoomToggle = zoomMedia.querySelector('.sound-toggle');
      var zoomGrid = Array.prototype.slice.call(zoomTile.parentNode.children);
      var zoomSides = zoomGrid.filter(function(el){ return el !== zoomTile; });
      var zoomCenter = zoomGrid.indexOf(zoomTile);
      var zoomFit = { cover: 1, contain: 1 };
      var zoomState = { p: 0 };
      // quickSetter ignores the "scale" shorthand, so drive scaleX + scaleY
      function scaleSetter(el){
        var sx = gsap.quickSetter(el, 'scaleX'), sy = gsap.quickSetter(el, 'scaleY');
        return function(v){ sx(v); sy(v); };
      }
      var setTileScale = scaleSetter(zoomTile);
      var setMediaScale = scaleSetter(zoomMedia);

      // offset* are layout sizes, unaffected by the zoom's own transforms,
      // so this is safe to re-run mid-animation on resize/refresh
      function measureZoom(){
        var vw = document.documentElement.clientWidth, vh = window.innerHeight;
        zoomFit.cover = Math.max(vw / zoomTile.offsetWidth, vh / zoomTile.offsetHeight) * 1.02;
        zoomFit.contain = Math.min(vw / zoomMedia.offsetWidth, vh / zoomMedia.offsetHeight);
      }
      function paintZoom(){
        // tile and clip each grow linearly to their own target; the media
        // slot's own scale is just the ratio between the two
        var tile = 1 + (zoomFit.cover - 1) * zoomState.p;
        var clip = 1 + (zoomFit.contain - 1) * zoomState.p;
        setTileScale(tile);
        setMediaScale(clip / tile);
        if (zoomToggle) zoomToggle.style.setProperty('--zoom-counter', 1 / clip);
      }
      // grid step (-1/0/1) from the center cell — side tiles exit away from it
      function gridStep(el, axis){
        var i = zoomGrid.indexOf(el);
        return axis === 'x' ? (i % 3) - (zoomCenter % 3) : Math.floor(i / 3) - Math.floor(zoomCenter / 3);
      }

      measureZoom();
      gsap.timeline({
        scrollTrigger: {
          trigger: zoomTile,
          start: 'center center',
          end: function(){ return '+=' + Math.round(window.innerHeight * 1.6); },
          pin: zoomSection,
          scrub: 0.6,
          onRefresh: function(){ measureZoom(); paintZoom(); },
        }
      })
        .to(zoomState, { p: 1, duration: 1, ease: 'power2.inOut', onUpdate: paintZoom }, 0)
        .to(zoomSides, {
          xPercent: function(i, el){ return gridStep(el, 'x') * 45; },
          yPercent: function(i, el){ return gridStep(el, 'y') * 45; },
          scale: 0.82, opacity: 0, duration: 0.7, ease: 'power2.in'
        }, 0)
        .to({}, { duration: 0.6 }); // hold full-screen before the pin releases
    }

    /* Generic fade-up reveal for section heads, cards, rows */
    gsap.utils.toArray('.section-head, .service-row, .why-card, .featured-case, .logo-tile, .elections-inner, .channel-card').forEach(function(el){
      gsap.fromTo(el, { opacity:0, y:36 }, {
        opacity:1, y:0, duration:0.9, ease:'power3.out',
        scrollTrigger: { trigger:el, start:'top 88%' }
      });
    });

    /* Contact headline pop */
    gsap.fromTo('.contact-headline', { opacity:0, y:50 }, {
      opacity:1, y:0, duration:1, ease:'power3.out',
      scrollTrigger:{ trigger:'.contact', start:'top 70%' }
    });

    /* Footer spheres drift into place as the footer scrolls in: the blue
       one settles down from above, the orange one rises from below.
       Tweens the --drift variable (read by the spheres' CSS transform)
       rather than `y`, because a GSAP transform tween writes an inline
       `translate:none` that would kill the CSS mouse-follow. */
    var footerDrift = { trigger:'.contact', start:'top bottom', end:'bottom bottom', scrub:0.6 };
    gsap.fromTo('.contact-blob--a', { '--drift':'-90px' }, { '--drift':'0px', ease:'none', scrollTrigger:footerDrift });
    gsap.fromTo('.contact-blob--b', { '--drift':'140px' }, { '--drift':'0px', ease:'none', scrollTrigger:Object.assign({}, footerDrift) });

  } else {
    // no-JS-animation fallback: manifesto's static stacked layout is handled
    // entirely by the prefers-reduced-motion CSS fallback (see style.css)
  }

  /* ---------------------------------------------------------
     Elections lightbox — pillar buttons open a per-track gallery
     --------------------------------------------------------- */
  var galleries = {
    political: {
      title: 'Political Campaigns',
      note: 'Goa Assembly Elections — creative &amp; on-ground campaign work.',
      images: [
        { src:'assets/goa1.jpg', alt:'MMC Goa Assembly Elections campaign creative' },
        { src:'assets/goa2.jpg', alt:'MMC Goa Elections campaign creative' }
      ]
    },
    corporate: {
      title: 'Corporate Elections',
      note: 'Case studies from this track are being added.',
      images: []
    },
    institutional: {
      title: 'Institutional Elections',
      note: 'Case studies from this track are being added.',
      images: []
    }
  };

  var lightbox = document.getElementById('electionsLightbox');
  if (lightbox){
    var lightboxTitle = document.getElementById('lightboxTitle');
    var lightboxNote = document.getElementById('lightboxNote');
    var lightboxGallery = document.getElementById('lightboxGallery');
    var lightboxClose = document.getElementById('lightboxClose');
    var lastFocused = null;

    function openLightbox(key){
      var data = galleries[key];
      if (!data) return;
      lightboxTitle.textContent = data.title;
      lightboxNote.innerHTML = data.note;
      lightboxGallery.innerHTML = '';
      if (data.images.length){
        data.images.forEach(function(img){
          var el = document.createElement('img');
          el.src = img.src; el.alt = img.alt; el.loading = 'lazy';
          lightboxGallery.appendChild(el);
        });
        lightboxGallery.style.display = '';
      } else {
        lightboxGallery.style.display = 'none';
        var empty = document.createElement('div');
        empty.className = 'lightbox-empty';
        empty.textContent = 'Coming soon';
        lightboxGallery.parentNode.insertBefore(empty, lightboxGallery.nextSibling);
      }
      lastFocused = document.activeElement;
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      lightboxClose.focus();
    }
    function closeLightbox(){
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      var stray = lightbox.querySelector('.lightbox-empty');
      if (stray) stray.remove();
      if (lastFocused) lastFocused.focus();
    }

    document.querySelectorAll('.pillar[data-gallery]').forEach(function(btn){
      btn.addEventListener('click', function(){ openLightbox(btn.dataset.gallery); });
    });
    lightboxClose.addEventListener('click', closeLightbox);
    lightbox.querySelectorAll('[data-lightbox-close]').forEach(function(el){
      el.addEventListener('click', closeLightbox);
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && lightbox.classList.contains('is-open')) closeLightbox();
    });
  }

  /* ---------------------------------------------------------
     Contact modal — compiles the form into a WhatsApp deep link
     --------------------------------------------------------- */
  var modal = document.getElementById('contactModal');
  if (modal){
    var modalClose = document.getElementById('modalClose');
    var contactForm = document.getElementById('contactForm');
    var modalLastFocused = null;

    function openModal(){
      modalLastFocused = document.activeElement;
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      var firstField = contactForm.querySelector('input');
      if (firstField) firstField.focus();
    }
    function closeModal(){
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (modalLastFocused) modalLastFocused.focus();
    }

    document.querySelectorAll('.js-open-contact').forEach(function(btn){
      btn.addEventListener('click', openModal);
    });
    modalClose.addEventListener('click', closeModal);
    modal.querySelectorAll('[data-modal-close]').forEach(function(el){
      el.addEventListener('click', closeModal);
    });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
    });

    contactForm.addEventListener('submit', function(e){
      e.preventDefault();
      var fd = new FormData(contactForm);
      var lines = [
        'Hi MakeMyCampaign, I\'d like to talk about a project.',
        'Name: ' + (fd.get('name') || '-'),
        'Phone: ' + (fd.get('phone') || '-')
      ];
      if (fd.get('email')) lines.push('Email: ' + fd.get('email'));
      if (fd.get('company')) lines.push('Company/Brand: ' + fd.get('company'));
      if (fd.get('service')) lines.push('Interested in: ' + fd.get('service'));
      if (fd.get('message')) lines.push('Message: ' + fd.get('message'));
      var text = encodeURIComponent(lines.join('\n'));
      window.open('https://wa.me/919766533422?text=' + text, '_blank', 'noopener');
      closeModal();
      contactForm.reset();
    });
  }

  /* ---------------------------------------------------------
     Showpiece reels ("We build brands." filmstrip): once the section
     is within ~1.5 screens every reel gets its poster (a real frame,
     so a card is never an empty box) and its src with
     preload="metadata" (a few KB each). A reel only buffers fully when
     its tile is actually on screen, so the visible reels get the
     bandwidth instead of all four clips downloading at once (on a slow
     connection that left the visible cards blank for many seconds).
     Each plays only while on screen and pauses when it leaves.
     Reduced-motion visitors see the poster until they press the
     speaker. Only one reel has sound at a time.
     --------------------------------------------------------- */
  var reelVideos = Array.prototype.slice.call(document.querySelectorAll('.filmstrip-tile video[data-src]'));
  if (reelVideos.length){
    // poster + metadata only
    var primeReel = function(v){
      var poster = v.getAttribute('data-poster');
      if (poster && !v.getAttribute('poster')) v.poster = poster;
      if (v.getAttribute('src')) return;
      v.preload = 'metadata';
      v.src = v.getAttribute('data-src');
    };
    // full buffering, for a reel that is on screen (or unmuted)
    var loadReel = function(v){
      primeReel(v);
      if (v.preload !== 'auto') v.preload = 'auto';
    };
    var setReelSound = function(v, on){
      v.muted = !on;
      var b = v.parentElement.querySelector('.filmstrip-sound');
      if (b){
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.setAttribute('aria-label', on ? 'Mute video' : 'Unmute video');
      }
    };

    if ('IntersectionObserver' in window){
      var reelLoadObs = new IntersectionObserver(function(entries){
        if (entries.some(function(en){ return en.isIntersecting; })){
          reelVideos.forEach(primeReel);
          reelLoadObs.disconnect();
        }
      }, { rootMargin:'150% 0px' });
      reelLoadObs.observe(document.getElementById('showpiece') || reelVideos[0]);

      var reelPlayObs = new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          var v = en.target;
          if (en.isIntersecting){
            if (!prefersReduced || !v.muted){
              loadReel(v);
              v.play().catch(function(){});
            } else {
              primeReel(v);
            }
          } else {
            v.pause();
          }
        });
      }, { threshold:0.25 });
      reelVideos.forEach(function(v){ reelPlayObs.observe(v); });
    } else {
      reelVideos.forEach(function(v){ loadReel(v); if (!prefersReduced) v.play().catch(function(){}); });
    }

    document.querySelectorAll('.filmstrip-sound').forEach(function(btn){
      var v = btn.parentElement.querySelector('video');
      if (!v) return;
      btn.addEventListener('click', function(e){
        e.preventDefault();
        e.stopPropagation();
        var turnOn = v.muted;
        reelVideos.forEach(function(o){ if (o !== v && !o.muted) setReelSound(o, false); });
        setReelSound(v, turnOn);
        if (turnOn){ loadReel(v); v.play().catch(function(){}); }
      });
    });
  }

  /* Footer YouTube disclosure: native toggle, plus outside-click/Escape dismissal.
     On open, nudge the card sideways (--yt-shift) so it never runs off-screen;
     the pointer stays aimed at the icon. */
  var youtubeSelectors = document.querySelectorAll('.youtube-selector');
  if (youtubeSelectors.length){
    var fitYoutubeMenu = function(selector){
      var menu = selector.querySelector('.yt-menu');
      if (!menu) return;
      /* measure from the icon, not the card: the card's pop-in scale would skew it */
      var s = selector.querySelector('summary').getBoundingClientRect();
      var w = menu.offsetWidth, left = s.left + s.width / 2 - w / 2, right = left + w;
      var pad = 12, vw = document.documentElement.clientWidth, shift = 0;
      if (left < pad) shift = pad - left;
      else if (right > vw - pad) shift = (vw - pad) - right;
      menu.style.setProperty('--yt-shift', Math.round(shift) + 'px');
    };
    youtubeSelectors.forEach(function(selector){
      selector.addEventListener('toggle', function(){
        if (selector.open) fitYoutubeMenu(selector);
        var anyOpen = Array.prototype.some.call(youtubeSelectors, function(s){ return s.open; });
        document.documentElement.classList.toggle('yt-open', anyOpen);
      });
      selector.querySelectorAll('.yt-channel').forEach(function(link){
        link.addEventListener('click', function(){ selector.open = false; });
      });
    });
    window.addEventListener('resize', function(){
      youtubeSelectors.forEach(function(selector){ if (selector.open) fitYoutubeMenu(selector); });
    });
    document.addEventListener('click', function(e){
      youtubeSelectors.forEach(function(selector){
        if (selector.open && !selector.contains(e.target)) selector.open = false;
      });
    });
    document.addEventListener('keydown', function(e){
      if (e.key !== 'Escape') return;
      youtubeSelectors.forEach(function(selector){
        if (!selector.open) return;
        selector.open = false;
        selector.querySelector('summary').focus();
      });
    });
  }

  /* footer year */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* pause autoplaying brand-video tile (and workfolio card clips) under
     reduced motion, show first frame */
  if (prefersReduced) {
    document.querySelectorAll('.latest-tile.has-video video, .wf-card video').forEach(function(v){
      v.removeAttribute('autoplay');
      v.pause();
      v.currentTime = 0;
    });
  }

  /* sound toggle for the brand-video tile */
  document.querySelectorAll('.latest-tile.has-video .sound-toggle').forEach(function(btn){
    var tile = btn.closest('.latest-tile.has-video');
    var fg = tile ? tile.querySelector('.video-fg') : null;
    if (!fg) return;
    btn.addEventListener('click', function(e){
      e.preventDefault();
      e.stopPropagation();
      fg.muted = !fg.muted;
      if (!fg.muted) { fg.play().catch(function(){}); }
      btn.setAttribute('aria-pressed', fg.muted ? 'false' : 'true');
      btn.setAttribute('aria-label', fg.muted ? 'Unmute video' : 'Mute video');
    });
  });

})();
