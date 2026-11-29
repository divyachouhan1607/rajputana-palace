(() => {
  // booking dates: today / tomorrow by default, check-out always after check-in
  const ci = document.getElementById('checkin');
  const co = document.getElementById('checkout');
  const iso = d => d.toISOString().slice(0, 10);
  const today = new Date();
  const tomorrow = new Date(Date.now() + 864e5);
  ci.min = iso(today); ci.value = iso(today);
  co.min = iso(tomorrow); co.value = iso(tomorrow);
  const ENGINE = 'https://reservations.hotel-spider.com/036655c560053c06';
  const nightsEl = document.getElementById('nights');
  const bookUrl = () => `${ENGINE}?checkIn=${ci.value}&checkOut=${co.value}&propertyId=420`;
  const refresh = () => {
    const n = Math.round((new Date(co.value) - new Date(ci.value)) / 864e5);
    nightsEl.textContent = n > 0 ? `${n} night${n > 1 ? 's' : ''}` : '';
    document.querySelectorAll('.book-link').forEach(a => {
      a.href = bookUrl(); a.target = '_blank'; a.rel = 'noopener';
    });
  };
  ci.addEventListener('change', () => {
    const next = new Date(new Date(ci.value).getTime() + 864e5);
    co.min = iso(next);
    if (!co.value || co.value <= ci.value) co.value = iso(next);
    refresh();
  });
  co.addEventListener('change', refresh);
  refresh();

  // mobile menu
  const burger = document.querySelector('.burger');
  const links = document.querySelector('.links');
  burger.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    burger.setAttribute('aria-expanded', String(open));
  });
  links.addEventListener('click', e => {
    if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
  });

  // logo / "back to top" links: #top is the sticky header, which is always "in view",
  // so the browser wouldn't scroll. Go to the very top of the page instead.
  document.querySelectorAll('a[href="#top"]').forEach(link => link.addEventListener('click', e => {
    e.preventDefault();
    e.stopImmediatePropagation(); e.stopPropagation(); // Lenis's own anchor handling would aim at the sticky header
    links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (window.__lenis) window.__lenis.scrollTo(0, { immediate: reduce });
    else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }));

  // 360 tour: load Google Street View only when the guest clicks
  const tf = document.getElementById('tourFrame');
  const startTour = () => {
    if (tf.querySelector('iframe')) return;
    tf.innerHTML = `<iframe src="${tf.dataset.src}" title="360 degree virtual tour of Hotel Rajputana Palace" allowfullscreen loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
    tf.closest('.tour-grid').classList.add('on');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => tf.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }), 60);
    if (window.ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 600);
  };
  tf.querySelector('.tour-start').addEventListener('click', startTour);
  document.querySelector('.tour-cta').addEventListener('click', startTour);

  // gallery lightbox
  const lb = document.getElementById('lightbox');
  const lbImg = lb.querySelector('img');
  document.getElementById('galleryStrip').addEventListener('click', e => {
    const img = e.target.closest('button')?.querySelector('img');
    if (!img) return;
    lbImg.src = img.src; lbImg.alt = img.alt;
    lb.showModal();
  });
  lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.lb-close')) lb.close(); });

  // garden + banquet hall photos open in the same lightbox
  const evSec = document.getElementById('events');
  if (evSec) {
    const openEv = fig => { const img = fig.querySelector('img'); if (!img) return; lbImg.src = img.src; lbImg.alt = img.alt; lb.showModal(); };
    evSec.querySelectorAll('.ev').forEach(fig => {
      fig.tabIndex = 0; fig.setAttribute('role', 'button');
      const cap = fig.querySelector('figcaption'); fig.setAttribute('aria-label', 'Open photo: ' + (cap ? cap.textContent : 'event photo'));
      fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEv(fig); } });
    });
    evSec.addEventListener('click', e => { const fig = e.target.closest('.ev'); if (fig) openEv(fig); });
  }

  // gallery strip: arrows + gentle auto-scroll (endless loop, pauses on interaction)
  (() => {
    const strip = document.getElementById('galleryStrip');
    const prev = document.getElementById('galPrev'), next = document.getElementById('galNext');
    if (!strip) return;
    const items = [...strip.children];
    const step = () => (items[0]?.getBoundingClientRect().width || 360) + 14;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let paused = false, visible = false, resumeAt = 0, last = 0, pos = 0;
    const holdFor = ms => { resumeAt = performance.now() + ms; };
    strip.classList.add('auto'); // JS controls scrolling: no snap fighting the auto-scroll
    const go = dir => {
      holdFor(5000);
      const base = strip.children[0].offsetLeft, cur = strip.scrollLeft;
      const offs = [...strip.children].map(el => el.offsetLeft - base);
      let target = dir > 0 ? offs.find(o => o > cur + 8) : [...offs].reverse().find(o => o < cur - 8);
      if (target === undefined) target = dir > 0 ? cur + step() : 0;
      strip.scrollTo({ left: target, behavior: 'smooth' });
    };
    prev && prev.addEventListener('click', () => go(-1));
    next && next.addEventListener('click', () => go(1));
    if (reduce) return;
    // clone once for a seamless loop, but only when the gallery comes near the screen:
    // cloning straight away made the browser download every gallery photo on page open
    let cloned = false;
    const cloneOnce = () => {
      if (cloned) return; cloned = true;
      items.forEach(el => { const c = el.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; strip.appendChild(c); });
    };
    const half = () => strip.children[items.length].offsetLeft - strip.children[0].offsetLeft;
    ['mouseenter', 'focusin', 'touchstart', 'pointerdown'].forEach(ev => strip.addEventListener(ev, () => { paused = true; }, { passive: true }));
    ['mouseleave', 'focusout', 'touchend', 'pointerup'].forEach(ev => strip.addEventListener(ev, () => { paused = false; holdFor(400); }, { passive: true }));
    strip.addEventListener('wheel', () => holdFor(3000), { passive: true });
    let running = false;
    const startLoop = () => { if (!running) { running = true; last = 0; requestAnimationFrame(tick); } };
    const hasIO = 'IntersectionObserver' in window;
    if (hasIO) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { cloneOnce(); startLoop(); } }, { threshold: 0, rootMargin: '200px 0px' }).observe(strip);
    else { cloneOnce(); visible = true; }
    const tick = t => {
      const dt = last ? Math.min(t - last, 50) : 0; last = t;
      const open = lb.open, hidden = document.hidden;
      if (!paused && visible && !open && !hidden && t > resumeAt) {
        pos += dt * 0.05; // ~50 px per second
        if (pos >= half()) pos -= half();
        strip.scrollLeft = pos;
      } else {
        pos = strip.scrollLeft;
        if (strip.scrollLeft >= half()) { strip.scrollLeft -= half(); pos = strip.scrollLeft; }
      }
      if (!visible) { running = false; return; } // off screen: stop until it scrolls back into view
      requestAnimationFrame(tick);
    };
    if (!hasIO) startLoop(); // otherwise the observer starts it when the gallery is near
  })();

  // reveal on scroll (motion.js does a richer version with GSAP when it can)
  if (!window.__gsapReveal && 'IntersectionObserver' in window) {
    const els = document.querySelectorAll('.section h2, .room, .ev, .capacity, .arch-pair, .dine-imgs, .timings, .c-cards a, .mapcard');
    els.forEach(el => el.classList.add('reveal'));
    const io = new IntersectionObserver(es => es.forEach(x => {
      if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); }
    }), { threshold: 0.12 });
    els.forEach(el => io.observe(el));
  }
})();


/* Location: the small drawn map turns into the real Google map only when tapped (keeps the page fast) */
(() => {
  const btn = document.getElementById('mapBtn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.title = 'Map showing Hotel Rajputana Palace, Jodhpur';
    f.src = 'https://www.google.com/maps?q=Hotel+Rajputana+Palace,+Panch+Batti+Circle,+Jodhpur&output=embed';
    f.referrerPolicy = 'no-referrer-when-downgrade';
    const box = document.createElement('div');
    box.className = 'm'; box.style.cursor = 'auto'; box.appendChild(f);
    btn.replaceWith(box);
  });
})();
