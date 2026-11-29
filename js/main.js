// Global error handling
window.addEventListener('error', function(e) {
  console.error('Global error:', e.message, 'at', e.filename, ':', e.lineno);
});
window.addEventListener('unhandledrejection', function(e) {
  console.error('Unhandled promise rejection:', e.reason);
});

// Performance marks
if (window.performance && performance.mark) {
  performance.mark('page_start');
  window.addEventListener('load', function() {
    performance.mark('page_loaded');
    performance.measure('page_load', 'page_start', 'page_loaded');
  });
}

// Async-load Google Fonts stylesheet (replaces inline onload, which a strict CSP blocks)
document.querySelectorAll('link[data-async-css]').forEach(function(l) {
  if (l.sheet) { l.media = 'all'; } else { l.addEventListener('load', function() { l.media = 'all'; }); }
});

// Register Service Worker for offline support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('/sw.js').then(function(registration) {
      console.log('SW registered: ', registration.scope);
    }, function(err) {
      console.log('SW registration failed: ', err);
    });
  });
}

// ── MAGNETIC HOVER (buttons only, fine pointers, subtle) ──
// Uses the CSS `translate` property via custom properties, so it never fights the
// hover lift or the press scale that live in `transform` / `scale`.
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('.btn-primary, .btn-secondary, .nav-cta').forEach(el => {
  el.addEventListener('mousemove', function(e) {
    if (!finePointer.matches || reduceMotion.matches) return;
    const r = this.getBoundingClientRect();
    const clamp = v => Math.max(-6, Math.min(6, v));
    this.style.setProperty('--mag-x', clamp((e.clientX - (r.left + r.width / 2)) * 0.12) + 'px');
    this.style.setProperty('--mag-y', clamp((e.clientY - (r.top + r.height / 2)) * 0.12) + 'px');
  });
  el.addEventListener('mouseleave', function() {
    this.style.removeProperty('--mag-x');
    this.style.removeProperty('--mag-y');
  });
});

// ── NEURAL CANVAS (performance-optimised) ──
const canvas = document.getElementById('neural-canvas');
const ctx = canvas.getContext('2d');
let W, H, nodes = [];
let canvasPaused = false;
let lastFrame = 0;
const TARGET_FPS = 30; // cap at 30 fps — invisible to users, halves CPU use
const FRAME_MS  = 1000 / TARGET_FPS;
// Fewer nodes on mobile/low-res screens
const NODE_COUNT = window.innerWidth < 768 ? 30 : 45;
const LINK_DIST  = 120;
const LINK_DIST2 = LINK_DIST * LINK_DIST; // avoid sqrt in hot loop

function resize() {
  W = canvas.width  = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
resize();

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { resize(); initNodes(); }, 200);
});

// Pause when tab is hidden — saves battery
document.addEventListener('visibilitychange', () => {
  canvasPaused = document.hidden;
  if (!canvasPaused) { lastFrame = 0; requestAnimationFrame(draw); }
});

class Node {
  constructor() { this.reset(); }
  reset() {
    this.x  = Math.random() * W;
    this.y  = Math.random() * H;
    this.vx = (Math.random() - 0.5) * 0.35;
    this.vy = (Math.random() - 0.5) * 0.35;
    this.r  = Math.random() * 1.5 + 0.5;
    this.opacity = Math.random() * 0.45 + 0.15;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    if (this.x < 0 || this.x > W) this.vx *= -1;
    if (this.y < 0 || this.y > H) this.vy *= -1;
  }
}

function initNodes() {
  nodes = Array.from({ length: NODE_COUNT }, () => new Node());
}
initNodes();

// Determine node colour based on current theme
function nodeColor() {
  return document.body.classList.contains('light') ? '0,153,170' : '0,245,255';
}

function draw(ts) {
  if (canvasPaused) return;
  requestAnimationFrame(draw);

  // FPS throttle
  if (ts - lastFrame < FRAME_MS) return;
  lastFrame = ts;

  ctx.clearRect(0, 0, W, H);
  nodes.forEach(n => n.update());

  const col = nodeColor();

  // Batch lines by alpha bucket to minimise strokeStyle changes
  ctx.lineWidth = 0.5;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx   = nodes[i].x - nodes[j].x;
      const dy   = nodes[i].y - nodes[j].y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 < LINK_DIST2) {
        const alpha = (1 - Math.sqrt(dist2) / LINK_DIST) * 0.28;
        ctx.strokeStyle = `rgba(${col},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(nodes[i].x, nodes[i].y);
        ctx.lineTo(nodes[j].x, nodes[j].y);
        ctx.stroke();
      }
    }
  }

  // Draw dots — shadow only once per frame
  ctx.shadowBlur  = 5;
  ctx.shadowColor = `rgba(${col},0.8)`;
  nodes.forEach(n => {
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${col},${n.opacity})`;
    ctx.fill();
  });
  ctx.shadowBlur = 0;
}
requestAnimationFrame(draw);

// ── SCROLL REVEALS ──
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .stat-card, .track-card, .feature-card, .milestone, .path-node').forEach(el => {
  observer.observe(el);
});

// ── COUNTER ANIMATION ──
function animateCounter(el, target, suffix = '') {
  let start = 0;
  const duration = 1800;
  const step = timestamp => {
    if (!start) start = timestamp;
    const progress = Math.min((timestamp - start) / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(ease * target) + suffix;
    if (progress < 1) requestAnimationFrame(step);
    else el.textContent = target + suffix;
  };
  requestAnimationFrame(step);
}

const statsObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const nums = entry.target.querySelectorAll('.stat-num');
      nums.forEach(num => {
        if (num.dataset.static) return; // skip static values like "9–18"
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const target = parseInt(num.dataset.target || '98');
        const suffix = num.dataset.suffix || '';
        animateCounter(num, target, suffix);
      });
      statsObserver.disconnect();
    }
  });
}, { threshold: 0.3 });

document.querySelector('#stats') && statsObserver.observe(document.querySelector('#stats'));


// ── NAV SCROLL STYLE ──
window.addEventListener('scroll', () => {
  const nav = document.querySelector('nav');
  if (window.scrollY > 50) {
    nav.style.borderBottomColor = 'rgba(0,245,255,0.15)';
  } else {
    nav.style.borderBottomColor = 'rgba(0,245,255,0.08)';
  }
});

// ── TRACK CARDS TILT ──
// ── ENROLLMENT MODAL ──
const modal = document.getElementById('enrollModal');
const modalClose = document.getElementById('modalClose');
const formSubmit = document.getElementById('formSubmit');
const modalForm = document.getElementById('modalForm');
const modalSuccess = document.getElementById('modalSuccess');

function openModal() {
  if (!modal) return;
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  if (!modal) return;
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

// All "Enroll" triggers
document.querySelectorAll('[data-enroll]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); openModal(); }));
modalClose && modalClose.addEventListener('click', closeModal);
modal && modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// ── CONTACT FORM ──
// Sends to Formspree. If that fails (network, blocked, service down), the visitor gets a
// pre-filled email to hello@cmind.tech instead, so no request is ever lost silently.
const FORM_ENDPOINT = 'https://formspree.io/f/mjgllnob';
const CONTACT_EMAIL = 'hello@cmind.tech';
const IS_AR = document.documentElement.lang === 'ar';
const T = IS_AR ? {
  required: 'هذا الحقل مطلوب',
  badEmail: 'اكتب بريدًا إلكترونيًا صحيحًا يحتوي على @',
  sending: 'جارٍ الإرسال…',
  failed: 'تعذّر الإرسال، سنفتح لك رسالة بريد جاهزة',
  subject: { partner: 'طلب مشروع', student: 'طلب انضمام طالب', school: 'استفسار عن الأكاديمية' }
} : {
  required: 'This field is required',
  badEmail: 'Write an email address with an @',
  sending: 'Sending…',
  failed: 'Could not send. Opening an email with your message instead',
  subject: { partner: 'Project request', student: 'Student application', school: 'Academy enquiry' }
};

function showFieldError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.setAttribute('aria-invalid', 'true');
  let errMsg = el.parentNode.querySelector('.field-error');
  if (!errMsg) {
    errMsg = document.createElement('span');
    errMsg.className = 'field-error';
    errMsg.id = id + '-err';
    errMsg.setAttribute('role', 'alert');
    el.setAttribute('aria-describedby', errMsg.id);
    el.parentNode.appendChild(errMsg);
  }
  errMsg.textContent = msg || T.required;
}
function clearFieldErrors() {
  if (!modalForm) return;
  modalForm.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  modalForm.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
}

// Buttons can preselect the request type: data-enroll="student"
document.querySelectorAll('[data-enroll]').forEach(el => el.addEventListener('click', () => {
  const type = el.getAttribute('data-enroll');
  const select = document.getElementById('f-type');
  if (type && select) { select.value = type; select.dispatchEvent(new Event('change')); }
}));
const typeSelect = document.getElementById('f-type');
const orgGroup = document.getElementById('f-org-group');
function syncType() {
  if (!typeSelect || !orgGroup) return;
  orgGroup.hidden = typeSelect.value === 'student';
}
typeSelect && typeSelect.addEventListener('change', syncType);
syncType();

const val = id => (document.getElementById(id) || { value: '' }).value.trim();

formSubmit && formSubmit.addEventListener('click', async () => {
  // Honeypot: real users never see this field. Pretend success for bots, send nothing.
  if (val('f-website')) {
    modalForm.style.display = 'none';
    modalSuccess.classList.add('show');
    return;
  }
  clearFieldErrors();
  const data = {
    type: val('f-type') || 'partner', name: val('f-name'), organization: val('f-org'),
    email: val('f-email'), phone: val('f-phone'), message: val('f-message')
  };
  let firstBad = null;
  const bad = (id, msg) => { showFieldError(id, msg); firstBad = firstBad || id; };
  if (!data.name) bad('f-name');
  if (!data.email) bad('f-email'); else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)) bad('f-email', T.badEmail);
  if (!data.message) bad('f-message');
  if (firstBad) { document.getElementById(firstBad).focus(); return; }

  const btnText = formSubmit.querySelector('span');
  const originalText = btnText.textContent;
  formSubmit.disabled = true;
  btnText.textContent = T.sending;
  const subject = `CMind · ${T.subject[data.type] || data.type} · ${data.organization || data.name}`;
  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ ...data, language: IS_AR ? 'ar' : 'en', _subject: subject, _replyto: data.email })
    });
    if (!res.ok) throw new Error('status ' + res.status);
    modalForm.style.display = 'none';
    modalSuccess.classList.add('show');
    setTimeout(() => {
      closeModal();
      setTimeout(() => {
        modalForm.style.display = '';
        modalSuccess.classList.remove('show');
        ['f-name', 'f-org', 'f-email', 'f-phone', 'f-message'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      }, 500);
    }, 3500);
  } catch (err) {
    // Fallback: the visitor's own email app, with everything they typed.
    btnText.textContent = T.failed;
    const body = Object.entries(data).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
    setTimeout(() => {
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      btnText.textContent = originalText;
    }, 1200);
  } finally {
    formSubmit.disabled = false;
  }
});

document.querySelectorAll('.founder-flip').forEach(card => {
  const name = (card.querySelector('.founder-role-name') || {}).textContent || 'founder';
  const front = card.querySelector('.founder-front');
  const back = card.querySelector('.founder-back');
  card.setAttribute('tabindex', '0');
  card.setAttribute('role', 'button');
  const sync = () => {
    const flipped = card.classList.contains('flipped');
    card.setAttribute('aria-pressed', String(flipped));
    card.setAttribute('aria-label', (document.documentElement.lang === 'ar' ? (flipped ? 'إخفاء نبذة ' : 'عرض نبذة ') : (flipped ? 'Hide bio of ' : 'Show bio of ')) + name.trim());
    front.querySelectorAll('a').forEach(a => a.tabIndex = flipped ? -1 : 0);
    back.querySelectorAll('a').forEach(a => a.tabIndex = flipped ? 0 : -1);
    back.setAttribute('aria-hidden', String(!flipped));
    front.setAttribute('aria-hidden', String(flipped));
  };
  const toggle = () => { card.classList.toggle('flipped'); sync(); };
  card.addEventListener('click', e => {
    if (e.target.closest('.founder-li')) return; // LinkedIn opens, card stays
    toggle();
  });
  card.addEventListener('keydown', e => {
    if (e.target !== card) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
  });
  sync();
});

document.querySelectorAll('.track-card').forEach((card, i) => {
  card.style.transitionDelay = (i % 3) * 0.1 + 's';
});
document.querySelectorAll('.feature-card').forEach((card, i) => {
  card.style.transitionDelay = (i % 3) * 0.1 + 's';
});

// ── MOBILE NAV TOGGLE ──
const hamburger  = document.getElementById('nav-hamburger');
const mobileNav  = document.getElementById('mobile-nav');

function openMobileNav() {
  hamburger.classList.add('open');
  hamburger.setAttribute('aria-expanded', 'true');
  mobileNav.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeMobileNav() {
  hamburger.classList.remove('open');
  hamburger.setAttribute('aria-expanded', 'false');
  mobileNav.classList.remove('open');
  document.body.style.overflow = '';
}

hamburger.addEventListener('click', () => {
  hamburger.classList.contains('open') ? closeMobileNav() : openMobileNav();
});

// Close on link click
document.querySelectorAll('[data-mobile-link]').forEach(link => {
  link.addEventListener('click', () => closeMobileNav());
});

// Close button handler
const mobileNavClose = document.getElementById('mobile-nav-close');
if (mobileNavClose) {
  mobileNavClose.addEventListener('click', () => closeMobileNav());
}

// Close on Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && mobileNav.classList.contains('open')) closeMobileNav();
});

// ── THEME TOGGLE ──
const themeBtn = document.getElementById('theme-toggle');
const STORAGE_KEY = 'cmind-theme';

function applyTheme(mode) {
  if (mode === 'light') {
    document.body.classList.add('light');
    themeBtn.textContent = '☀️';
    themeBtn.setAttribute('title', IS_AR ? 'التبديل إلى الوضع الداكن' : 'Switch to dark mode');
  } else {
    document.body.classList.remove('light');
    themeBtn.textContent = '🌙';
    themeBtn.setAttribute('title', IS_AR ? 'التبديل إلى الوضع الفاتح' : 'Switch to light mode');
  }
}

// Respect stored preference, then OS preference
let stored = null;
try { stored = localStorage.getItem(STORAGE_KEY); } catch (_) {}
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
applyTheme(stored ? stored : (prefersDark ? 'dark' : 'light'));

themeBtn.addEventListener('click', () => {
  const isLight = document.body.classList.contains('light');
  const next = isLight ? 'dark' : 'light';
  applyTheme(next);
  localStorage.setItem(STORAGE_KEY, next);
});

// Listen for OS-level preference changes
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
  if (!localStorage.getItem(STORAGE_KEY)) applyTheme(e.matches ? 'dark' : 'light');
});
