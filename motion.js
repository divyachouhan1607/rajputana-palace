/* Premium motion for Hotel Rajputana Palace.
   Lenis (MIT) for smooth scrolling, GSAP 3.15 + ScrollTrigger + SplitText (GreenSock no-charge licence) for animations.
   Runs before app.js. If the guest prefers reduced motion, or a library failed to load,
   nothing here runs and the site keeps its simple fade-in (app.js). */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !window.gsap || !window.ScrollTrigger) return;
  window.__gsapReveal = true; // tells app.js to skip its own simple reveal
  document.documentElement.classList.add('motion-wait');
  setTimeout(() => document.documentElement.classList.remove('motion-wait'), 2500); // safety net

  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);

  /* ---------- Lenis smooth scroll, driven by GSAP's clock ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new Lenis({ autoRaf: false, anchors: { offset: -90 }, lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;
    // pause page scrolling while the photo lightbox is open
    const lb = document.getElementById('lightbox');
    if (lb) new MutationObserver(() => (lb.open ? lenis.stop() : lenis.start())).observe(lb, { attributes: true, attributeFilter: ['open'] });
  }

  const ready = () => {
    /* ---------- hero entrance (starts only once the hero photo is ready to show) ---------- */
    const startHero = () => {
    document.documentElement.classList.remove('motion-wait');
    const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    window.__heroTl = heroTl; // handy for replaying while testing
    heroTl
      .from('.hero h1 .kicker', { y: 18, opacity: 0, duration: 0.7 })
      // the arch opens from the bottom up, like a jharokha shutter rising.
      // Both ends are explicit: GSAP can't tween to clip-path "none", so the photo would just pop in.
      .fromTo('.hero-photo',
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.8, ease: 'power2.inOut', clearProps: 'clipPath' }, 0.3)
      .fromTo('.hero-photo .hero-img', { scale: 1.3 }, { scale: 1, duration: 2.4, ease: 'power3.out' }, 0.3)
      .from('.hero .lead', { y: 22, opacity: 0, duration: 0.8 }, 0.55)
      .from('.hero-photo figcaption', { y: 14, opacity: 0, duration: 0.6 }, 1.0)
      .from('#book', { y: 36, opacity: 0, duration: 0.9 }, 0.75);

    // the big heading arrives word by word
    const h1 = document.querySelector('.hero h1');
    if (h1 && window.SplitText) {
      const kicker = h1.querySelector('.kicker');
      // split only the title words, not the small kicker line
      const words = [];
      h1.childNodes.forEach(n => { if (n !== kicker && n.nodeType === 3 && n.textContent.trim()) words.push(n); });
      if (words.length) {
        const wrap = document.createElement('span');
        wrap.className = 'h1-words';
        [...h1.childNodes].filter(n => n !== kicker).forEach(n => wrap.appendChild(n));
        h1.appendChild(wrap);
        const split = SplitText.create(wrap, { type: 'words', mask: 'words' });
        heroTl.from(split.words, { yPercent: 110, duration: 0.9, stagger: 0.08, ease: 'power4.out' }, 0.25);
      }
    }

    };
    const heroImg = document.querySelector('.hero-photo .hero-img');
    const imgReady = heroImg
      ? (heroImg.complete ? (heroImg.decode ? heroImg.decode().catch(() => {}) : Promise.resolve())
                          : new Promise(r => { heroImg.addEventListener('load', r, { once: true }); heroImg.addEventListener('error', r, { once: true }); }))
      : Promise.resolve();
    // never make guests wait more than ~1.8 s for the hero
    Promise.race([imgReady, new Promise(r => setTimeout(r, 1800))]).then(startHero);

    /* ---------- hero photo drifts slower than the page (depth) ---------- */
    gsap.to('.hero-photo', {
      y: 70, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });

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
      if (window.SplitText) {
        const split = SplitText.create(h2, { type: 'words', mask: 'words' });
        gsap.from(split.words, {
          yPercent: 105, duration: 0.9, stagger: 0.06, ease: 'power4.out',
          scrollTrigger: { trigger: h2, start: 'top 85%', once: true },
        });
      } else {
        gsap.from(h2, { y: 30, opacity: 0, duration: 0.8, scrollTrigger: { trigger: h2, start: 'top 85%', once: true } });
      }
    });

    /* ---------- cards and photos arrive in a gentle wave ---------- */
    const groups = ['.room', '.ev', '.capacity', '.arch-pair', '.dine-imgs', '.timings', '.c-cards a', '.map'];
    groups.forEach(sel => {
      const els = document.querySelectorAll(sel);
      if (!els.length) return;
      gsap.set(els, { y: 46, opacity: 0 });
      ScrollTrigger.batch(els, {
        start: 'top 88%', once: true,
        onEnter: batch => gsap.to(batch, { y: 0, opacity: 1, duration: 0.9, stagger: 0.12, ease: 'power3.out', overwrite: true }),
      });
    });

    // fonts or lazy images can change heights: re-measure once everything has loaded
    window.addEventListener('load', () => ScrollTrigger.refresh());
  };

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ready);
  else window.addEventListener('DOMContentLoaded', ready);
})();
