/* ═══════════════════════════════════════════════════════
   VESNA WELLNESS — main.js
═══════════════════════════════════════════════════════ */

'use strict';

/* ─ Footer year ─────────────────────────────────────── */
document.getElementById('year').textContent = new Date().getFullYear();

/* ─ Utils ───────────────────────────────────────────── */
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

/* ════════════════════════════════════════════════════
   CANVAS PARTICLE SYSTEM
════════════════════════════════════════════════════ */
(function initCanvas() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let W, H, particles = [];
  const MOUSE       = { x: null, y: null };
  const COUNT       = window.innerWidth < 768 ? 26 : 58;
  const CONNECT_DIST = 128;
  const MOUSE_REPEL  = 100;
  const FOV          = 420;
  const ZDEPTH       = 320;

  /* slow global rotation per frame (radians) */
  let ry = 0, rx = 0;
  const SPD_Y = 0.00016;
  const SPD_X = 0.000058;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function createParticle() {
    const isBright = Math.random() < .13;
    const isGold   = Math.random() < .30;
    return {
      /* 3D coords centred at origin */
      x:  (Math.random() - .5) * W,
      y:  (Math.random() - .5) * H,
      z:  (Math.random() - .5) * ZDEPTH * 2,
      vx: (Math.random() - .5) * .20,
      vy: (Math.random() - .5) * .20,
      vz: (Math.random() - .5) * .14,
      r:   isBright ? Math.random() * .95 + .70 : Math.random() * .55 + .22,
      op:  isBright ? Math.random() * .32 + .42 : Math.random() * .22 + .16,
      phase:  Math.random() * Math.PI * 2,
      gold:   isGold,
      bright: isBright,
    };
  }

  /* project one particle: apply Y then X global rotation, then perspective */
  function projOne(p) {
    let x = p.x, y = p.y, z = p.z;

    const cy = Math.cos(ry), sy = Math.sin(ry);
    const x1 =  x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    x = x1; z = z1;

    const cx = Math.cos(rx), sx = Math.sin(rx);
    const y2 =  y * cx - z * sx;
    const z2 =  y * sx + z * cx;
    y = y2; z = z2;

    const sc = FOV / (FOV + z);
    return { sx: W / 2 + x * sc, sy: H / 2 + y * sc, sc };
  }

  function init() {
    resize();
    particles = Array.from({ length: COUNT }, createParticle);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const cache = particles.map(projOne);

    /* connections — depth-aware opacity and width */
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = cache[i], b = cache[j];
        const dx = a.sx - b.sx, dy = a.sy - b.sy;
        const d2 = dx * dx + dy * dy;
        if (d2 < CONNECT_DIST * CONNECT_DIST) {
          const t  = 1 - Math.sqrt(d2) / CONNECT_DIST;
          const sc = Math.min(1.2, (a.sc + b.sc) * .5);
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.strokeStyle = `rgba(120,88,16,${t * .80 * sc})`;
          ctx.lineWidth   = .85 * sc;
          ctx.stroke();
        }
      }
    }

    /* particles — size and brightness vary with depth */
    particles.forEach((p, i) => {
      const pr = cache[i];
      p.phase += .018;
      const pulse = Math.sin(p.phase) * .38 + 1;
      const sc    = Math.min(1.18, Math.max(.32, pr.sc));
      const alpha = p.op * pulse * (.42 + sc * .82);
      const ga    = Math.min(.92, alpha * 1.40);
      const na    = Math.min(.72, alpha);

      /* glow halo for bright stars */
      if (p.bright) {
        const glowR = p.r * pulse * Math.min(1.1, sc) * 4.2;
        const grd = ctx.createRadialGradient(pr.sx, pr.sy, 0, pr.sx, pr.sy, glowR);
        grd.addColorStop(0, `rgba(120,88,16,${alpha * .38})`);
        grd.addColorStop(1, 'rgba(120,88,16,0)');
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, glowR, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, Math.max(.18, p.r * pulse * Math.min(1.12, sc)), 0, Math.PI * 2);
      ctx.fillStyle = p.gold ? `rgba(120,88,16,${ga})` : `rgba(90,68,14,${na})`;
      ctx.fill();
    });
  }

  function update() {
    ry += SPD_Y;
    rx += SPD_X;

    for (const p of particles) {
      /* mouse repulsion in screen space */
      if (MOUSE.x !== null) {
        const pr = projOne(p);
        const dx = pr.sx - MOUSE.x, dy = pr.sy - MOUSE.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < MOUSE_REPEL && dist > 0) {
          const force = ((MOUSE_REPEL - dist) / MOUSE_REPEL) * .06;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }
      p.vx *= .98; p.vy *= .98; p.vz *= .98;
      const spd = Math.sqrt(p.vx*p.vx + p.vy*p.vy + p.vz*p.vz);
      if (spd > .6) { const f = .6 / spd; p.vx *= f; p.vy *= f; p.vz *= f; }
      p.x += p.vx; p.y += p.vy; p.z += p.vz;

      /* wrap in 3D centred space */
      const hw = W * .62, hh = H * .62, hd = ZDEPTH + 25;
      if (p.x < -hw) p.x =  hw;  if (p.x >  hw) p.x = -hw;
      if (p.y < -hh) p.y =  hh;  if (p.y >  hh) p.y = -hh;
      if (p.z < -hd) p.z =  hd;  if (p.z >  hd) p.z = -hd;
    }
  }

  let raf;
  let lastFrame = 0;
  const FRAME_GAP = 1000 / 38;

  function loop(ts) {
    if (ts - lastFrame >= FRAME_GAP) {
      lastFrame = ts;
      update();
      draw();
    }
    raf = requestAnimationFrame(loop);
  }

  const heroObs = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) {
      if (!raf) raf = requestAnimationFrame(loop);
    } else {
      cancelAnimationFrame(raf);
      raf = null;
    }
  });
  heroObs.observe(canvas);

  window.addEventListener('resize', () => { resize(); }, { passive: true });
  window.addEventListener('mousemove', e => { MOUSE.x = e.clientX; MOUSE.y = e.clientY; }, { passive: true });
  window.addEventListener('mouseout',  () => { MOUSE.x = MOUSE.y = null; });

  init();
  loop();
}());

/* ════════════════════════════════════════════════════
   CUSTOM CURSOR
════════════════════════════════════════════════════ */
(function initCursor() {
  if (window.matchMedia('(pointer: coarse)').matches) return;

  const dot  = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;

  let mx = -100, my = -100;
  let rx = -100, ry = -100;

  document.addEventListener('mousemove', e => {
    mx = e.clientX;
    my = e.clientY;
  }, { passive: true });

  (function tickCursor() {
    /* dot follows instantly */
    dot.style.transform  = `translate(calc(${mx}px - 50%), calc(${my}px - 50%))`;
    /* ring lerps behind */
    rx = lerp(rx, mx, .12);
    ry = lerp(ry, my, .12);
    ring.style.transform = `translate(calc(${rx}px - 50%), calc(${ry}px - 50%))`;
    requestAnimationFrame(tickCursor);
  }());

  /* hover state */
  document.querySelectorAll('a, button, .card, .magnetic').forEach(el => {
    el.addEventListener('mouseenter', () => ring.classList.add('cursor--hover'));
    el.addEventListener('mouseleave', () => ring.classList.remove('cursor--hover'));
  });

  document.addEventListener('mousedown', () => ring.classList.add('cursor--down'));
  document.addEventListener('mouseup',   () => ring.classList.remove('cursor--down'));

  document.addEventListener('mouseleave', () => {
    dot.style.opacity  = '0';
    ring.style.opacity = '0';
  });
  document.addEventListener('mouseenter', () => {
    dot.style.opacity  = '1';
    ring.style.opacity = '1';
  });
}());

/* ════════════════════════════════════════════════════
   MAGNETIC BUTTONS
════════════════════════════════════════════════════ */
document.querySelectorAll('.magnetic').forEach(el => {
  el.addEventListener('mousemove', e => {
    const r  = el.getBoundingClientRect();
    const cx = r.left + r.width  / 2;
    const cy = r.top  + r.height / 2;
    const dx = (e.clientX - cx) / (r.width  / 2);
    const dy = (e.clientY - cy) / (r.height / 2);
    el.style.transform = `translate(${dx * 8}px, ${dy * 6}px)`;
  });
  el.addEventListener('mouseleave', () => {
    el.style.transition = 'transform .5s cubic-bezier(0.16,1,0.3,1)';
    el.style.transform  = 'translate(0,0)';
    setTimeout(() => el.style.transition = '', 500);
  });
});

/* ════════════════════════════════════════════════════
   3D CARD TILT
════════════════════════════════════════════════════ */
document.querySelectorAll('.card').forEach(card => {
  if (window.matchMedia('(pointer: coarse)').matches) return;

  card.addEventListener('mousemove', e => {
    const r  = card.getBoundingClientRect();
    const cx = r.left + r.width  / 2;
    const cy = r.top  + r.height / 2;
    const dx = (e.clientX - cx) / (r.width  / 2);
    const dy = (e.clientY - cy) / (r.height / 2);
    card.style.transform = `perspective(900px) rotateY(${dx * 5}deg) rotateX(${-dy * 4}deg) translateY(-6px)`;
  });

  card.addEventListener('mouseleave', () => {
    card.style.transition = 'transform .6s cubic-bezier(0.16,1,0.3,1), border-color .4s, box-shadow .4s';
    card.style.transform  = '';
    setTimeout(() => card.style.transition = '', 600);
  });
});

/* ════════════════════════════════════════════════════
   HERO — animate in immediately on load (not via IO,
   since elements are already in viewport)
════════════════════════════════════════════════════ */
(function animateHero() {
  const heroSection = document.querySelector('.hero');
  if (!heroSection) return;

  const heroEls = heroSection.querySelectorAll(
    '.split-line, .reveal, .reveal-up, .hero__stats'
  );

  // Small rAF delay so CSS transitions have time to initialise
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      heroEls.forEach((el, i) => {
        setTimeout(() => el.classList.add('is-visible'), i * 90);
      });
    });
  });
}());

/* ════════════════════════════════════════════════════
   SCROLL-REVEAL  (Intersection Observer — below hero)
════════════════════════════════════════════════════ */
const revealIO = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    revealIO.unobserve(entry.target);
  });
}, { threshold: .1, rootMargin: '0px 0px -50px 0px' });

document.querySelectorAll('.reveal, .reveal-up, .reveal-card, .reveal-right, .split-line')
        .forEach(el => {
          if (!el.closest('.hero')) revealIO.observe(el);
        });

/* ════════════════════════════════════════════════════
   BOTANICAL SVG  — draw-on-scroll
════════════════════════════════════════════════════ */
const botanical = document.getElementById('botanical-svg');
if (botanical) {
  const botIO = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) {
      botanical.classList.add('is-drawn');
      botIO.disconnect();
    }
  }, { threshold: .25 });
  botIO.observe(botanical);
}

/* ════════════════════════════════════════════════════
   COUNTER ANIMATION
════════════════════════════════════════════════════ */
function animateCounter(el) {
  const target = +el.dataset.target;
  const suffix = el.dataset.suffix || '';
  if (!target) { el.textContent = el.dataset.target + suffix; return; }

  const dur   = 1800;
  const start = performance.now();

  function tick(now) {
    const t = clamp((now - start) / dur, 0, 1);
    const e = 1 - Math.pow(1 - t, 4); // ease-out-quart
    el.textContent = Math.round(e * target) + suffix;
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

const counterIO = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    animateCounter(entry.target);
    counterIO.unobserve(entry.target);
  });
}, { threshold: .5 });

document.querySelectorAll('.stat__num[data-target]').forEach(el => counterIO.observe(el));

/* ════════════════════════════════════════════════════
   NAV — scroll state + active link
════════════════════════════════════════════════════ */
const nav = document.getElementById('nav');

window.addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', window.scrollY > 50);
}, { passive: true });

/* ── Mobile menu ── */
const burger   = document.getElementById('burger');
const navLinks = document.getElementById('nav-links');

burger.addEventListener('click', () => {
  const open = navLinks.classList.toggle('is-open');
  burger.classList.toggle('is-open', open);
  burger.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
});

navLinks.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    navLinks.classList.remove('is-open');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  });
});

/* ── Active state via IO ── */
const navAnchors = document.querySelectorAll('.nav__link[href^="#"]');
const sectionIO  = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    navAnchors.forEach(a => {
      a.style.color = a.getAttribute('href') === `#${e.target.id}`
        ? 'var(--cream)' : '';
    });
  });
}, { threshold: .35 });

document.querySelectorAll('section[id]').forEach(s => sectionIO.observe(s));

/* ════════════════════════════════════════════════════
   SMOOTH ANCHOR SCROLL
════════════════════════════════════════════════════ */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const id = a.getAttribute('href').slice(1);
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const y = target.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top: y, behavior: 'smooth' });
  });
});

/* ════════════════════════════════════════════════════
   PARALLAX  (CSS custom prop, GPU-friendly)
════════════════════════════════════════════════════ */
window.addEventListener('scroll', () => {
  document.documentElement.style.setProperty('--scroll-y', `${window.scrollY}px`);
}, { passive: true });
