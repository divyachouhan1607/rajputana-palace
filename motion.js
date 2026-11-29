/* Premium motion for Hotel Rajputana Palace, kind to slow internet and low-memory phones.

   A tiny check in <head> picks a mode before anything is drawn:
   - "motion-lite": reduced motion, Data Saver, 2G/3G, <= 2 GB RAM or <= 2 CPU cores.
     No animation libraries are downloaded at all; app.js keeps its simple CSS fade.
   - "motion-full": everyone else. The libraries load AFTER the page is shown (async),
     so they never block the first paint.
       GSAP 3.15 + ScrollTrigger + SplitText (GreenSock no-charge licence) for animations,
       Lenis 1.3.27 (MIT) for smooth scrolling, on desktop mouse/trackpad only.
   If anything fails to load, the page simply stays visible with no animation. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('motion-full')) return; // lite mode (or old browser): nothing to do

  window.__gsapReveal = true; // tells app.js to skip its own simple reveal; we do a richer one
  const desktop = window.matchMedia('(pointer: fine) and (min-width: 901px)').matches;
  const libs = [
    ...(desktop ? ['vendor/lenis/lenis.min.js'] : []), // phones scroll natively; Lenis adds nothing there
    'vendor/gsap/gsap.min.js',
    'vendor/gsap/ScrollTrigger.min.js',
    'vendor/gsap/SplitText.min.js',
  ];
  const load = src => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = false; // keep order (gsap before its plugins)
    s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
  const unhide = () => root.classList.remove('motion-wait');

  // the <head> check already started downloading these early; fall back to loading them here
  (window.__motionLibs || Promise.all(libs.map(load)))
    // wait for the web fonts a little (so split words measure right), but never more than 0.4 s
    .then(() => Promise.race([document.fonts && document.fonts.ready ? document.fonts.ready : null, new Promise(r => setTimeout(r, 400))]))
    .then(start)
    .catch(() => { unhide(); window.__gsapReveal = false; }); // libraries failed: just show everything

  function start() {
    if (!window.gsap || !window.ScrollTrigger) { unhide(); return; }
    gsap.registerPlugin(ScrollTrigger);
    const hasSplit = !!window.SplitText;
    if (hasSplit) gsap.registerPlugin(SplitText);

    /* ---------- Lenis smooth scroll (desktop), driven by GSAP's clock ---------- */
    if (window.Lenis) {
      const lenis = new Lenis({ autoRaf: false, anchors: { offset: -90 }, lerp: 0.1 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      window.__lenis = lenis;
      const lb = document.getElementById('lightbox'); // pause page scrolling while a photo is open
      if (lb) new MutationObserver(() => (lb.open ? lenis.stop() : lenis.start())).observe(lb, { attributes: true, attributeFilter: ['open'] });
    }

    /* ---------- hero entrance ---------- */
    // If the libraries arrived late (slow line) the hero is already on screen: don't hide it again.
    const heroStillHidden = root.classList.contains('motion-wait');
    if (heroStillHidden) heroEntrance();

    /* ---------- hero photo drifts slower than the page (desktop only) ---------- */
    if (desktop) {
      gsap.to('.hero-photo', {
        y: 70, ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
      });
    }

    /* ---------- facts: numbers count up ---------- */
    document.querySelectorAll('.facts b').forEach(b => {
      const txt = b.textContent.trim();
      if (!/^\d+$/.test(txt) || +txt >= 1000) return; // skip "1992", "24 hrs" etc.
      const end = +txt, obj = { v: 0 };
      b.textContent = '0';
      gsap.to(obj, {
        v: end, duration: 1.6, ease: 'power2.out', snap: { v: 1 },
        onUpdate: () => { b.textContent = obj.v; },
        scrollTrigger: { trigger: '.facts', start: 'top 85%', once: true },
      });
    });
    gsap.from('.facts-in > div', {
      y: 24, opacity: 0, duration: 0.7, stagger: 0.09, ease: 'power3.out',
      scrollTrigger: { trigger: '.facts', start: 'top 88%', once: true },
    });

    /* ---------- section headings: words rise out of a mask ---------- */
    document.querySelectorAll('.section h2').forEach(h2 => {
      const targets = hasSplit ? SplitText.create(h2, { type: 'words', mask: 'words' }).words : h2;
      gsap.from(targets, {
        yPercent: hasSplit ? 105 : 0, y: hasSplit ? 0 : 30, opacity: hasSplit ? 1 : 0,
        duration: 0.9, stagger: 0.06, ease: 'power4.out',
        scrollTrigger: { trigger: h2, start: 'top 85%', once: true },
      });
    });

    /* ---------- cards and photos arrive in a gentle wave ---------- */
    /* ---------- photos open like palace doors: from the middle outwards ---------- */
    // Welcome, dining and events photos. Not the gallery strip (it already moves), not the rooms (curtains, below).
    // Each photo opens once; the ones in a row open one after another.
    const below = el => el.getBoundingClientRect().top > window.innerHeight;
    const doors = [...document.querySelectorAll('.arch-pair .arch, .dine-imgs img, .ev')]
      .filter(el => below(el) && (el.tagName === 'IMG' || el.querySelector('img')));
    if (doors.length) {
      const inner = el => (el.tagName === 'IMG' ? null : el.querySelector('img'));
      gsap.set(doors, { clipPath: 'inset(0% 50% 0% 50%)' });
      ScrollTrigger.batch(doors, {
        start: 'top 85%', once: true,
        onEnter: batch => batch.forEach((el, i) => {
          // both ends explicit: GSAP can't tween clip-path to "none"
          gsap.fromTo(el, { clipPath: 'inset(0% 50% 0% 50%)' },
            { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, delay: i * 0.15, ease: 'power3.inOut', clearProps: 'clipPath' });
          const img = inner(el);
          if (img) gsap.fromTo(img, { scale: 1.2 }, { scale: 1, duration: 2, delay: i * 0.15, ease: 'power3.out', clearProps: 'transform' });
        }),
      });
    }

    /* ---------- room photos: ivory silk curtains, tied back, draw away as you scroll ---------- */
    // Added here (not in the HTML) so phones in lite mode never get curtains that can't open.
    // Linked to scrolling and deliberately slow: from the photo entering the screen until its middle is near the top.
    document.querySelectorAll('.room-img').forEach((ri, i) => {
      if (!ri.querySelector('img') || !below(ri)) return;
      ri.insertAdjacentHTML('beforeend',
        '<span class="side l" aria-hidden="true"><img class="drape" src="assets/new/curtain-silk.webp" alt="" loading="lazy" decoding="async"></span>' +
        '<span class="side r" aria-hidden="true"><img class="drape" src="assets/new/curtain-silk.webp" alt="" loading="lazy" decoding="async"></span>');
      const k = i % 3; // the three cards in a row open a little one after another
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
        trigger: ri, start: `top ${100 - k * 4}%`, end: `center ${22 - k * 4}%`, scrub: 2.6 } })
        .to(ri.querySelectorAll('.drape'), { scaleX: 0.8, xPercent: -25, duration: 0.6, ease: 'sine.inOut' }, 0) // the cloth gathers to the side
        .to(ri.querySelectorAll('.drape'), { xPercent: -140, duration: 0.4, ease: 'sine.inOut' }, 0.6);       // then slides out of sight
    });

    // cards and boxes still rise gently (photo blocks now use the doors above instead)
    ['.room', '.capacity', '.timings', '.c-cards a', '.mapcard', '.near li'].forEach(sel => {
      const els = [...document.querySelectorAll(sel)].filter(el => el.getBoundingClientRect().top > window.innerHeight);
      if (!els.length) return; // anything already on screen stays as it is
      gsap.set(els, { y: 46, opacity: 0 });
      ScrollTrigger.batch(els, {
        start: 'top 88%', once: true,
        onEnter: batch => gsap.to(batch, { y: 0, opacity: 1, duration: 0.9, stagger: 0.12, ease: 'power3.out', overwrite: true }),
      });
    });

    // lazy images and fonts can change heights: re-measure once everything has loaded
    if (document.readyState === 'complete') ScrollTrigger.refresh();
    else window.addEventListener('load', () => ScrollTrigger.refresh());
  }

  function heroEntrance() {
    const heroImg = document.querySelector('.hero-photo .hero-img');
    const imgReady = !heroImg ? Promise.resolve(true)
      : heroImg.complete && heroImg.naturalWidth ? (heroImg.decode ? heroImg.decode().then(() => true, () => true) : Promise.resolve(true))
      : new Promise(r => { heroImg.addEventListener('load', () => r(true), { once: true }); heroImg.addEventListener('error', () => r(false), { once: true }); });
    // Text never waits long for the photo: give the photo 0.6 s to be ready for the arch reveal.
    Promise.race([imgReady, new Promise(r => setTimeout(() => r(false), 600))]).then(photoReady => {
      unhide();
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      window.__heroTl = tl; // handy for replaying while testing
      tl.from('.hero h1 .kicker', { y: 18, opacity: 0, duration: 0.7 })
        .from('.hero .lead', { y: 22, opacity: 0, duration: 0.8 }, 0.55)
        .from('#book', { y: 36, opacity: 0, duration: 0.9 }, 0.75);

      if (photoReady) {
        // the arch opens from the bottom up, like a jharokha shutter rising.
        // Both ends are explicit: GSAP can't tween clip-path to "none" (the photo would just pop in).
        tl.fromTo('.hero-photo', { clipPath: 'inset(100% 0% 0% 0%)' },
            { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.8, ease: 'power2.inOut', clearProps: 'clipPath' }, 0.3)
          .fromTo('.hero-photo .hero-img', { scale: 1.3 }, { scale: 1, duration: 2.4, ease: 'power3.out', clearProps: 'transform' }, 0.3)
          .from('.hero-photo figcaption', { y: 14, opacity: 0, duration: 0.6 }, 1.0);
      }
      // photo not ready yet (slow line): it simply appears as it loads, no reveal to wait for

      // the big heading arrives word by word
      const h1 = document.querySelector('.hero h1');
      if (h1 && window.SplitText) {
        const kicker = h1.querySelector('.kicker');
        const wrap = document.createElement('span');
        wrap.className = 'h1-words';
        [...h1.childNodes].filter(n => n !== kicker).forEach(n => wrap.appendChild(n));
        h1.appendChild(wrap);
        const split = SplitText.create(wrap, { type: 'words', mask: 'words' });
        tl.from(split.words, { yPercent: 110, duration: 0.9, stagger: 0.08, ease: 'power4.out' }, 0.25);
      }
    });
  }
})();
