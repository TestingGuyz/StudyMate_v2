// StudyMate AI — Landing Page Script

(function() {
  // Theme toggle
  const toggle = document.getElementById('theme-toggle');
  const sunIcon = document.getElementById('sun-icon');
  const moonIcon = document.getElementById('moon-icon');

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('studymate-theme', theme);
    const navLogo = document.getElementById('nav-logo');
    const footerLogo = document.getElementById('footer-logo');
    const favicon = document.getElementById('favicon');

    if (theme === 'dark') {
      sunIcon.style.display = 'none';
      moonIcon.style.display = 'block';
      if (navLogo) navLogo.src = 'logo_dark.png';
      if (footerLogo) footerLogo.src = 'logo_dark.png';
      if (favicon) favicon.href = 'favicon_dark.ico';
    } else {
      sunIcon.style.display = 'block';
      moonIcon.style.display = 'none';
      if (navLogo) navLogo.src = 'logo_light.png';
      if (footerLogo) footerLogo.src = 'logo_light.png';
      if (favicon) favicon.href = 'favicon_light.ico';
    }
  }

  // Init theme
  const saved = localStorage.getItem('studymate-theme');
  if (saved) {
    setTheme(saved);
  } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    setTheme('dark');
  }

  toggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    setTheme(current === 'dark' ? 'light' : 'dark');
  });

  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // Intersection Observer for animations
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.animationPlayState = 'running';
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.feature-card, .step-card, .testimonial-card').forEach(el => {
    el.style.animationPlayState = 'paused';
    observer.observe(el);
  });

  // Nav background on scroll
  const nav = document.getElementById('main-nav');
  window.addEventListener('scroll', () => {
    if (window.scrollY > 10) {
      nav.style.borderBottomColor = 'var(--border)';
    } else {
      nav.style.borderBottomColor = 'transparent';
    }
  });
})();
