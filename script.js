(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');
  document.body.classList.add('is-loaded');

  const nav = document.getElementById('nav');
  const navToggle = document.getElementById('nav-toggle');
  const navMenu = document.getElementById('nav-menu');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function closeMenu() {
    navMenu?.classList.remove('is-open');
    navToggle?.classList.remove('is-open');
    navToggle?.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
  }

  function openMenu() {
    navMenu?.classList.add('is-open');
    navToggle?.classList.add('is-open');
    navToggle?.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
  }

  navToggle?.addEventListener('click', () => {
    navMenu?.classList.contains('is-open') ? closeMenu() : openMenu();
  });

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      event.preventDefault();
      closeMenu();
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      if (target.matches('main, section')) target.setAttribute('tabindex', '-1');
      target.focus?.({ preventScroll: true });
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });

  document.addEventListener('click', (event) => {
    if (document.body.classList.contains('menu-open') &&
        !navMenu?.contains(event.target) && !navToggle?.contains(event.target)) closeMenu();
  });

  let scrollTicking = false;
  window.addEventListener('scroll', () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      nav?.classList.toggle('scrolled', window.scrollY > 32);
      scrollTicking = false;
    });
  }, { passive: true });

  // Keep static content visible when IntersectionObserver is unavailable.
  const revealEls = document.querySelectorAll('.reveal, .hero-stats');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        entry.target.querySelectorAll('.meter-bar[data-width]').forEach((bar) => {
          bar.style.setProperty('--w', `${bar.dataset.width}%`);
        });
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // Count-up display; the underlying values remain available in the HTML.
  function animateCounters(container) {
    container.querySelectorAll('[data-count]').forEach((el) => {
      if (el.dataset.animated) return;
      el.dataset.animated = 'true';
      const target = Number.parseInt(el.dataset.count, 10);
      if (!Number.isFinite(target)) return;
      if (reduceMotion) {
        el.textContent = target >= 9999 ? '∞' : target.toLocaleString();
        return;
      }
      const duration = 1400;
      const start = performance.now();
      function tick(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = target >= 9999 && progress >= 1
          ? '∞'
          : Math.floor(eased * target).toLocaleString();
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }
  const stats = document.querySelector('.hero-stats');
  if (stats) {
    if ('IntersectionObserver' in window && !reduceMotion) {
      const statsObserver = new IntersectionObserver((entries, observer) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          animateCounters(stats);
          observer.disconnect();
        }
      }, { threshold: 0.15 });
      statsObserver.observe(stats);
    } else animateCounters(stats);
  }

  // Animate the signal console without interpreting any dynamic HTML.
  const terminalEl = document.getElementById('terminal-typing');
  const terminalLines = [
    '[ORACLE] dr_foss: folk warmth meets machine logic. floor is ready.',
    '[ELF] basswitch: a new filter is moving through the tunnel.',
    '[SYS] signal encrypted. next transmission incoming...',
    '[ELF] neonknave: the low end is holding steady.',
    '[ORACLE] dr_foss: voice of a poet. mind of a system. make it dance.',
    '[SYS] connection stable. the night is still young.'
  ];
  if (terminalEl && !reduceMotion) {
    let line = 0;
    let char = 0;
    let deleting = false;
    const type = () => {
      if (!terminalEl.isConnected) return;
      const current = terminalLines[line];
      terminalEl.textContent = current.slice(0, char);
      if (!deleting) {
        char += 1;
        if (char > current.length) {
          deleting = true;
          window.setTimeout(type, 2200);
          return;
        }
      } else {
        char -= 1;
        if (char <= 0) {
          char = 0;
          deleting = false;
          line = (line + 1) % terminalLines.length;
        }
      }
      window.setTimeout(type, deleting ? 22 : 42);
    };
    window.setTimeout(type, 900);
  } else if (terminalEl) {
    terminalEl.textContent = terminalLines[0];
  }

  // Ambient particles and pointer effects are deliberately disabled for reduced motion.
  const particles = document.getElementById('particles');
  if (particles && !reduceMotion) {
    const colors = ['var(--highlight)', 'var(--accent)', 'var(--secondary)'];
    for (let i = 0; i < 24; i += 1) {
      const particle = document.createElement('span');
      particle.className = 'particle';
      particle.style.left = `${Math.random() * 100}%`;
      particle.style.animationDuration = `${10 + Math.random() * 14}s`;
      particle.style.animationDelay = `${Math.random() * 12}s`;
      particle.style.setProperty('--particle-color', colors[i % colors.length]);
      particles.appendChild(particle);
    }
  }

  const pointerFine = window.matchMedia('(pointer: fine)').matches;
  const cursorGlow = document.getElementById('cursor-glow');
  const heroFrame = document.getElementById('hero-frame');
  if (pointerFine && !reduceMotion) {
    if (cursorGlow) {
      document.body.classList.add('has-cursor');
      window.addEventListener('pointermove', (event) => {
        cursorGlow.style.left = `${event.clientX}px`;
        cursorGlow.style.top = `${event.clientY}px`;
      }, { passive: true });
    }
    if (heroFrame) {
      window.addEventListener('pointermove', (event) => {
        const x = (event.clientX / window.innerWidth - 0.5) * 8;
        const y = (event.clientY / window.innerHeight - 0.5) * 8;
        heroFrame.style.transform = `perspective(900px) rotateY(${x * 0.22}deg) rotateX(${-y * 0.22}deg) translate(${x}px, ${y}px)`;
      }, { passive: true });
      heroFrame.addEventListener('pointerleave', () => { heroFrame.style.transform = ''; });
    }
    document.querySelectorAll('.gallery-item').forEach((item) => {
      item.addEventListener('pointermove', (event) => {
        const rect = item.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        item.style.transform = `perspective(700px) rotateY(${x * 4}deg) rotateX(${-y * 4}deg)`;
      });
      item.addEventListener('pointerleave', () => { item.style.transform = ''; });
    });
  }

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());
})();
