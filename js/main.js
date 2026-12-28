/* ── Surfacing Website: Shared JS ─────────────────────────────────────────── */

// ── Nav scroll effect ──────────────────────────────────────────────────────────
const nav = document.querySelector('nav');
window.addEventListener('scroll', () => {
  nav?.classList.toggle('scrolled', window.scrollY > 20);
}, { passive: true });

// ── Mobile menu ────────────────────────────────────────────────────────────────
const hamburger = document.querySelector('.hamburger');
const mobileMenu = document.querySelector('.mobile-menu');
hamburger?.addEventListener('click', () => {
  hamburger.classList.toggle('open');
  mobileMenu?.classList.toggle('open');
  document.body.style.overflow = mobileMenu?.classList.contains('open') ? 'hidden' : '';
});
mobileMenu?.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    hamburger?.classList.remove('open');
    mobileMenu.classList.remove('open');
    document.body.style.overflow = '';
  });
});

// ── Set active nav link ────────────────────────────────────────────────────────
document.querySelectorAll('.nav-links a, .mobile-menu a').forEach(a => {
  const href = a.getAttribute('href') || '';
  const page = window.location.pathname.split('/').pop() || 'index.html';
  if (href === page || (href === 'index.html' && (page === '' || page === '/'))) {
    a.classList.add('active');
  }
});

// ── Fade-up on scroll ──────────────────────────────────────────────────────────
const observer = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      observer.unobserve(e.target);
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));

// ── Accordion ──────────────────────────────────────────────────────────────────
document.querySelectorAll('.accordion-header').forEach(header => {
  header.addEventListener('click', () => {
    const item = header.closest('.accordion-item');
    const isOpen = item?.classList.contains('open');
    document.querySelectorAll('.accordion-item.open').forEach(i => i.classList.remove('open'));
    if (!isOpen) item?.classList.add('open');
  });
});

// ── Formspree contact form ─────────────────────────────────────────────────────
const contactForm = document.getElementById('contact-form');
// Preselects the phone type in the visible field (operator 12/02): the person sees it and can change it. Nothing hidden is sent.
(() => {
  const d = document.getElementById('device'), ua = navigator.userAgent;
  if (d && d.value === 'Not said') d.value = /iPhone/.test(ua) ? 'iPhone' : /Android.*Mobile/.test(ua) ? 'Android phone' : 'Not said';
})();
contactForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  // A message of only spaces passes "required"; it was how a blank one reached us 12/26.
  const msg = contactForm.querySelector('[name=message]');
  if (msg && !msg.value.trim()) { msg.value = ''; msg.reportValidity(); return; }
  const btn = contactForm.querySelector('button[type=submit]');
  const successEl = document.getElementById('form-success');
  const original = btn.textContent;
  btn.textContent = 'Sending…';
  btn.disabled = true;

  try {
    const data = new FormData(contactForm);
    const res = await fetch('https://formspree.io/f/mjgjdewa', {
      method: 'POST', body: data,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      contactForm.style.display = 'none';
      if (successEl) {
        successEl.style.display = 'block';
        // Hiding the tall form shrinks the page; without this the reader is left in the footer (operator 12/28).
        successEl.scrollIntoView({ block: 'center' });
      }
    } else {
      btn.textContent = 'Error, try again';
      btn.disabled = false;
    }
  } catch {
    btn.textContent = 'Error, try again';
    btn.disabled = false;
    setTimeout(() => { btn.textContent = original; }, 3000);
  }
});

// ── Smooth counter animation ───────────────────────────────────────────────────
function animateCounter(el) {
  const target = parseFloat(el.dataset.target || el.textContent);
  const suffix = el.dataset.suffix || '';
  const prefix = el.dataset.prefix || '';
  const isDecimal = el.dataset.decimal === 'true';
  const duration = 1800;
  const start = performance.now();
  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = target * eased;
    el.textContent = prefix + (isDecimal ? current.toFixed(1) : Math.round(current).toLocaleString()) + suffix;
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting && !e.target.dataset.animated) {
      e.target.dataset.animated = 'true';
      animateCounter(e.target);
      counterObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.5 });
document.querySelectorAll('.stat-num[data-target]').forEach(el => counterObserver.observe(el));

// ── Condition pill filter (if on clinicians page) ──────────────────────────────
document.querySelectorAll('.filter-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    const category = pill.dataset.filter;
    document.querySelectorAll('.condition-card').forEach(card => {
      const show = category === 'all' || card.dataset.category === category;
      card.style.display = show ? '' : 'none';
    });
  });
});

// ── Support the dev modal ──────────────────────────────────────────────────────
// One tip link (Stripe payment link, Knight Developers LLC, set up 2026-11-05;
// the tipper picks the amount, $2 to $500). The markup is built here so each
// page only carries the nav button.
(function () {
  const openers = document.querySelectorAll('[data-support-open]');
  if (!openers.length || typeof HTMLDialogElement !== 'function') return;

  const heart = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>';
  const TIP_URL = 'https://buy.stripe.com/bJe7sL1uQa8L6Mg1bifAc01';
  // Review buttons, same as thanks.html (where Stripe sends tippers): white Apple logo, full-color Play logo. The share
  // buttons are the stores' official badges (12/22, scripts/badges.mjs), English like the rest of this dialog.
  const APPLE_LOGO = '<svg viewBox="0 0 814 1000" aria-hidden="true"><path fill="#fff" d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76 0-103.7 40.8-165.9 40.8s-105-37.8-155.5-127.4C46 790.9 0 663.8 0 541.3c0-207.8 136-317.3 271.6-317.3 100.8 0 184.3 64.2 244.3 64.2 56 0 152.5-67.6 265.7-67.6zm-147.4-86.7c-40.5 47.1-106.4 83.5-165.9 83.5-7.7 0-15.4-.6-21.7-1.9-1.9-7.7-3.2-16.4-3.2-25.7 0-44.5 21.1-91.5 58.3-127.4 37.2-35.9 100.8-64.2 158.1-64.2 2.6 0 5.1 0 7.7.6-.6 45.1-19.2 91.5-33.3 135.1z"/></svg>';
  const PLAY_LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#00d7fe" d="M3.6 1.8 13.4 12l-9.8 10.2c-.4-.2-.6-.7-.6-1.2V3c0-.5.2-1 .6-1.2z"/><path fill="#ffce00" d="M17 8.5 13.4 12l3.6 3.5 4-2.3c.9-.5.9-1.9 0-2.4z"/><path fill="#00f076" d="M3.6 1.8 13.4 12 17 8.5 5.2 1.8c-.6-.3-1.2-.3-1.6 0z"/><path fill="#ff3a44" d="M3.6 22.2c.4.3 1 .3 1.6 0L17 15.5 13.4 12z"/></svg>';

  const dlg = document.createElement('dialog');
  dlg.className = 'support-modal';
  dlg.setAttribute('aria-labelledby', 'sm-title');
  dlg.setAttribute('aria-describedby', 'sm-desc');
  dlg.innerHTML = `
    <div class="sm-body">
      <button type="button" class="sm-close" data-support-close aria-label="Close">&times;</button>
      <div class="sm-mark">${heart}</div>
      <h2 id="sm-title">Support the developer</h2>
      <div id="sm-desc">
        <p>Surfacing has no ads, no accounts, and no paywall, and every feature is free for everyone.</p>
        <p>If the app has been useful to you and you want to chip in, it helps keep it maintained. If not, that is completely fine. Nothing in the app changes either way.</p>
      </div>
      <p class="sm-note" style="margin-top:12px;">This is a tip jar, not a price. A tip does not unlock anything, and it never touches your app data.</p>

      <a class="btn btn-primary sm-tip" href="${TIP_URL}" target="_blank" rel="noopener noreferrer">Leave a tip<span class="sr-only"> (opens a secure Stripe page in a new tab)</span></a>
      <p class="sm-note sm-tip-note">You pick the amount on a secure Stripe page. Card statements show KNIGHT DEVELOPERS.</p>

      <div class="sm-other">
        <p>Other ways to help, no money involved: leave a review, or tell your therapist about it.</p>
        <div class="sm-reviews">
          <a class="sm-review" href="https://apps.apple.com/app/id6764362634?action=write-review" target="_blank" rel="noopener noreferrer">${APPLE_LOGO}<span><small>Review on the</small>App Store</span><span class="sr-only"> (opens in a new tab)</span></a>
          <a class="sm-review" href="https://play.google.com/store/apps/details?id=com.surfacing.app&amp;showAllReviews=true" target="_blank" rel="noopener noreferrer">${PLAY_LOGO}<span><small>Review on</small>Google Play</span><span class="sr-only"> (opens in a new tab)</span></a>
        </div>
        <div class="sm-share">
          <p class="sm-share-title">Share the app</p>
          <p>Know someone who could use a pause? Send them Surfacing.</p>
          <div class="sm-reviews">
            <a class="store-badge-official" href="https://apps.apple.com/app/id6764362634" target="_blank" rel="noopener noreferrer"><img class="sb-img sb-apple" src="/assets/badges/apple-en.svg" alt="Download on the App Store" width="120" height="40"><span class="sr-only"> (opens in a new tab)</span></a>
            <a class="store-badge-official" href="https://play.google.com/store/apps/details?id=com.surfacing.app" target="_blank" rel="noopener noreferrer"><img class="sb-img sb-google" src="/assets/badges/google-play-en.png" alt="Get it on Google Play" width="154" height="60" style="--s:1.4881;--t:0.244;--r:0.244;--b:0.244;--l:0.244"><span class="sr-only"> (opens in a new tab)</span></a>
          </div>
          <p class="sm-share-links"><a href="sms:?&amp;body=Surfacing%3A%20a%20private%20mental%20health%20tracker.%20Log%20what%20happened%20and%20how%20you%20felt%2C%20and%20bring%20a%20report%20to%20therapy.%20https%3A%2F%2Fsurfacingapp.com">Text a friend</a><a href="mailto:?subject=Surfacing&amp;body=Surfacing%3A%20a%20private%20mental%20health%20tracker.%20Log%20what%20happened%20and%20how%20you%20felt%2C%20and%20bring%20a%20report%20to%20therapy.%20https%3A%2F%2Fsurfacingapp.com">Email a friend</a></p>
        </div>
      </div>
    </div>`;
  document.body.appendChild(dlg);

  let lastFocus = null;
  const close = () => { if (dlg.open) dlg.close(); };
  openers.forEach(btn => btn.addEventListener('click', () => {
    lastFocus = document.activeElement;
    // Close the phone menu first if it is open, so the two overlays never stack.
    hamburger?.classList.remove('open');
    mobileMenu?.classList.remove('open');
    dlg.showModal();
    document.documentElement.style.overflow = 'hidden';
    dlg.querySelector('.sm-close')?.focus();
  }));
  dlg.addEventListener('close', () => {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  });
  dlg.querySelector('[data-support-close]')?.addEventListener('click', close);
  // A click on the dialog element itself (not its content) is a backdrop click.
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
})();

// Store link tracking (11/15). Tags every download link with where it was clicked, so the stores can name the
// source. Apple: campaign link (pt = Knight Developers provider id, ct = campaign), shown in App Store Connect >
// Analytics > Campaigns once a campaign passes Apple's privacy threshold, so ct stays coarse (site, site-feelings,
// share). Play: utm_ referrer, utm_campaign = the page. Review links (?action=write-review, showAllReviews) are left
// alone. Runs on click-ready links only; crawlers and no-JS visitors keep the plain store URLs.
(function () {
  const APPLE = 'https://apps.apple.com/app/apple-store/id6764362634';
  // Apple custom product pages (12/22): an English condition page sends App Store taps to that condition's own store
  // page (ppid), with its own screenshots and text. English only: the custom pages have English text, and a reader of
  // a translated page is better served by the default page in their language. A page Apple has not approved yet
  // shows the default page, so nothing breaks while the rest are in review.
  const CPP = {
    'acute-stress': '303bfec4-314d-4fd6-865d-f582b2dcb25a',
    'adhd': '5f24ba85-8972-470a-ae67-78b49cef6401',
    'adjustment': '179d3643-8ea1-4c3e-a274-d379eab20e08',
    'agoraphobia': '949e8cf9-27d2-45b2-8022-6001d22b6b22',
    'anorexia': '1e2b62a4-d190-457a-b343-951340f04506',
    'arfid': '8d71a418-71d6-4613-98e6-862d59fb4732',
    'autism': '307aa438-97ae-4e08-bb46-9e924fd4883f',
    'bdd': '1a24b005-ac1b-4142-9641-a31bb4fbb614',
    'bed': '2142ee08-2906-4282-9722-eea9be8603f1',
    'bipolar': 'd3715c6e-5da7-41f6-85fe-8aaac71504ee',
    'bulimia': '9ddf6ac3-76df-4045-99f3-32bd68ef8b3a',
    'chronic-pain': '3458711a-db90-4484-a58d-a33163656b1f',
    'contamination-ocd': '10826044-092f-43d0-b729-f5a411273ea2',
    'cyclothymia': '34a870df-c05c-49ea-b192-6033c4447796',
    'dissociative': '4f5a58af-898e-4189-bd00-7b945a500555',
    'dysthymia': 'a82b9b10-dd74-4a8a-a64f-e8a19645a272',
    'excoriation': 'f58e107e-7808-4026-8f27-962670e1c0c1',
    'gad': '142108dc-9d55-4b74-801e-f2fc98502bdd',
    'gambling': 'afe4fc06-7fb7-424c-9d9f-27d05db6585b',
    'grief': 'c8804e45-47ba-4f07-b410-5bba2dec80fb',
    'harm-ocd': '1fbc71b4-cb84-4f7a-814f-69c83ae751ca',
    'health-anxiety': '333506ad-6802-4e63-9f69-baf1f2cb0039',
    'ied': 'a68a51ac-4a7b-4a8c-b96b-f407f6049d38',
    'insomnia': '0ddea1aa-bbe7-4385-8fdf-ca62c43a8a8e',
    'mdd': '3238c0ad-496f-4e1e-9f32-a221cc62d383',
    'migraine': 'e820ea41-f6e8-474e-a146-3a14e984f998',
    'nail-biting': '1a735942-3e78-4481-a5c5-e4c0c6585e20',
    'ocd': '6e0ba72d-257f-44e3-b29e-d01a47dfaea0',
    'odd': '235d493a-4b15-4d80-84fc-d66b8d579a0f',
    'panic': 'bd31bc1f-c784-4dde-a663-7b22a1f1f266',
    'panic-attack': 'd0ec62e8-eca4-4f93-9723-46c0255e459c',
    'pmdd': 'c1ed5253-2f56-40e6-9d61-36a55bb850d1',
    'ptsd': '3e504c11-0a6d-4fef-be24-12e4c66c1523',
    'relationship-ocd': '2f8a20e7-59b6-4985-a3d2-244b2d047100',
    'rsd': 'e1dd593a-865d-4a41-8070-6920f45ca6aa',
    'sad': '51a1bfb5-78ef-4d79-a060-9dd2b6e2b31a',
    'scrupulosity': 'df6bcc54-27bb-48ec-b181-04a9fa991c74',
    'social-anxiety': '0a9ccb29-ca4d-479e-a678-bbabd9ac0911',
    'specific-phobia': '4e4f7a5f-cf94-4d97-9db2-d762abe10705',
    'substance-use': '75c643ec-867d-41cc-95aa-ea87344c1b86',
    'symmetry-ocd': '2248de09-1919-44d9-bce6-a17894651f5f',
    'tourette': 'a0a0f9f4-69de-4dea-a711-07f3c0ed2585',
    'trich': '068f69e9-58f6-4209-95b7-7136dfcd92b6',
    'type-1-diabetes': '7b5efee1-0fad-46b8-b5c2-4804b2e9c44d',
    'type-2-diabetes': 'd8cfaaf9-35f3-4a31-b139-9543108c4d00'
  };
  const PLAY = 'https://play.google.com/store/apps/details?id=com.surfacing.app';
  const path = location.pathname.replace(/\.html$/, '').replace(/^\/+|\/+$/g, '');
  const page = (path || 'home').replace(/\//g, '-');
  const feelings = /^([a-z]{2,3}(-hans|-hant)?-)?feelings/i.test(page);
  // A visitor who arrived from a tagged link (surfacingapp.com/?src=reddit) keeps that source for the visit, so a
  // social profile can carry ONE link that works for both phones and still names where people came from.
  let src = null;
  try {
    const q = new URLSearchParams(location.search).get('src');
    if (q && /^[a-z0-9-]{1,24}$/.test(q)) sessionStorage.setItem('surf_src', q);
    src = sessionStorage.getItem('surf_src');
  } catch (e) { /* storage blocked: no source */ }
  // Tap counter (12/16, operator: "build the counter"). The stores hide sources at our volume, so the site counts
  // its own store-button taps: one beacon per tap to surfacing-count.knightdevelopers.com (repo surfacing-counter),
  // which adds 1 to that day's total for (store, page, the site the visit started from, ?src= tag). No cookie, no id:
  // the start-of-visit host sits in sessionStorage for this tab only. 'none' = typed, bookmarked, or no referrer sent.
  let from = 'none';
  try {
    from = sessionStorage.getItem('surf_ref') || '';
    if (!from) {
      let h = '';
      try { h = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { /* no referrer */ }
      from = h && !/(^|\.)surfacingapp\.com$/.test(h) ? h : 'none';
      sessionStorage.setItem('surf_ref', from);
    }
  } catch (e) { from = 'none'; }
  const COUNTER = 'https://surfacing-count.knightdevelopers.com/t';
  const slug = page.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80);
  const count = e => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || !navigator.sendBeacon) return;
    const h = a.href;
    if (/action=write-review|showAllReviews/.test(h)) return;
    const store = /apps\.apple\.com\/.*id6764362634/.test(h) ? 'ios'
      : /play\.google\.com\/store\/apps\/details\?id=com\.surfacing\.app/.test(h) ? 'android' : '';
    if (!store) return;
    const body = new URLSearchParams({ s: store, p: slug, r: from.slice(0, 80) });
    if (src) body.set('c', src);
    try { navigator.sendBeacon(COUNTER, body.toString()); } catch (e) { /* never block the link */ }
  };
  document.addEventListener('click', count, true);
  document.addEventListener('auxclick', e => { if (e.button === 1) count(e); }, true);
  const tag = (a, share) => {
    const h = a.getAttribute('href') || '';
    if (/action=write-review|showAllReviews/.test(h)) return;
    if (/apps\.apple\.com\/(us\/)?app\/(surfacing\/)?id6764362634/.test(h)) {
      const ct = share ? 'share' : src || (feelings ? 'site-feelings' : 'site');
      const pp = !share && CPP[page.replace(/^conditions-/, '')] && /^conditions-/.test(page) ? `&ppid=${CPP[page.replace(/^conditions-/, '')]}` : '';
      a.href = `${APPLE}?pt=128839716&ct=${ct}&mt=8${pp}`;
    } else if (/play\.google\.com\/store\/apps\/details\?id=com\.surfacing\.app/.test(h)) {
      const ref = share ? `utm_source=share&utm_medium=website&utm_campaign=${page}`
        : src ? `utm_source=${src}&utm_medium=social&utm_campaign=${page}`
        : `utm_source=surfacingapp&utm_medium=website&utm_campaign=${page}`;
      // Play custom store listings (12/22): same 45 English condition pages, listing = the page slug
      const ls = !share && /^conditions-/.test(page) && CPP[page.replace(/^conditions-/, '')] ? `&listing=${page.replace(/^conditions-/, '')}` : '';
      a.href = `${PLAY}${ls}&referrer=${encodeURIComponent(ref)}`;
    }
  };
  const run = root => root.querySelectorAll('a[href*="6764362634"], a[href*="com.surfacing.app"]')
    .forEach(a => tag(a, !!a.closest('.sm-share')));
  run(document);
  // The support dialog is built later; tag its links as it appears.
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && run(n))))
    .observe(document.body, { childList: true });
})();

// ── Language globe (upper right, desktop nav only) ─────────────────────────────
// Lists the languages this page exists in (js/languages.js, written by scripts/build-lang.mjs). A page that exists only in
// English offers the home page in the others. Nothing redirects: the visitor chooses, and the browser's language is listed first.
(() => {
  const L = window.SURFACING_LANGS, bar = document.querySelector('.nav-inner');
  if (!L || !bar) return;
  const parts = location.pathname.split('/').filter(Boolean);
  const here = L.names[parts[0]] && parts[0] !== 'en' ? parts.shift() : 'en';
  const page = (parts.join('/') + (parts.length && location.pathname.endsWith('/') ? '/' : '')).replace(/(^|\/)$/, '$1index.html'); // /conditions/ = conditions/index.html
  const url = (l, p) => `/${l === 'en' ? '' : l + '/'}${p.replace(/(^|\/)index\.html$/, '$1')}`;

  // A page that exists only in English must not lose the visitor's language: remember it for this tab (sessionStorage,
  // never sent anywhere) and point the links back into it. Choosing English in the globe forgets it.
  let keep = '';
  try { if (here !== 'en') sessionStorage.setItem('lang', here); keep = here !== 'en' ? here : sessionStorage.getItem('lang') || ''; } catch { /* storage off: links stay as written */ }
  if (here === 'en' && L.names[keep] && !(L.pages[page] || []).includes(keep)) {
    for (const a of document.querySelectorAll('a[href]')) {
      const u = new URL(a.getAttribute('href'), location.href); // the wheel's links are SVG, where a.href is an object if (u.origin !== location.origin) continue;
      const p = u.pathname.replace(/^\//, '').replace(/(^|\/)$/, '$1index.html');
      if (p !== page && L.pages[p]?.includes(keep)) a.setAttribute('href', url(keep, p) + u.search + u.hash);
    }
  } else keep = here;
  const own = L.pages[page] || ['en'], home = L.pages['index.html'] || ['en'];
  const codes = Object.keys(L.names).filter(l => own.includes(l) || home.includes(l));
  const wants = (navigator.languages || []).map(x => x.toLowerCase());
  const rank = l => { const i = wants.findIndex(w => w === l.toLowerCase() || w.split('-')[0] === l.toLowerCase()); return i < 0 ? 99 : i; };
  codes.sort((a, b) => (b === here) - (a === here) || rank(a) - rank(b) || L.names[a].localeCompare(L.names[b]));

  const wrap = document.createElement('div');
  wrap.className = 'lang-globe';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'lang-btn';
  btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'lang-menu');
  btn.setAttribute('aria-label', `Language: ${L.names[here]}`); btn.title = L.names[here];
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.8 2.7 4 5.9 4 9.5s-1.2 6.8-4 9.5c-2.8-2.7-4-5.9-4-9.5s1.2-6.8 4-9.5z"/></svg>';
  const menu = document.createElement('ul');
  menu.id = 'lang-menu'; menu.className = 'lang-menu'; menu.hidden = true;
  for (const l of codes) {
    const a = document.createElement('a');
    a.href = url(l, own.includes(l) ? page : 'index.html'); a.lang = l; a.hreflang = l; a.textContent = L.names[l];
    if (l === here) a.setAttribute('aria-current', 'true');
    if (l === 'en') a.addEventListener('click', () => { try { sessionStorage.removeItem('lang'); } catch { /* nothing stored */ } });
    const li = document.createElement('li'); li.append(a); menu.append(li);
  }
  const set = open => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => set(menu.hidden));
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) set(false); });
  wrap.addEventListener('focusout', e => { if (e.relatedTarget && !wrap.contains(e.relatedTarget)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
  wrap.append(btn, menu); bar.insertBefore(wrap, bar.querySelector('.hamburger')); // before the hamburger, so phones show it too
})();

// Screenshot viewer (12/22): tap any app screenshot to see it full screen and read it. Arrows, swipe or the
// keyboard step through the screenshots in the same strip; Escape, the X or a tap outside closes it.
// A strip image can carry data-full with a sharper copy; otherwise the shown image is reused.
(() => {
  const sel = '.cp-shots img, .shots .shot img';
  if (!document.querySelector(sel)) return;
  const css = document.createElement('style');
  css.textContent = `${sel}{cursor:zoom-in}
.lb{position:fixed;inset:0;z-index:1000;background:rgba(2,6,16,.94);display:flex;align-items:center;justify-content:center;touch-action:pan-y}
.lb[hidden]{display:none}
.lb img{max-width:min(96vw,720px);max-height:92vh;width:auto;height:auto;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.6)}
.lb button{position:absolute;background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:999px;width:44px;height:44px;font-size:22px;line-height:1;cursor:pointer}
.lb button:hover{background:rgba(255,255,255,.2)}
.lb .lb-x{top:14px;right:14px}.lb .lb-p{left:14px;top:50%;transform:translateY(-50%)}.lb .lb-n{right:14px;top:50%;transform:translateY(-50%)}
.lb .lb-c{position:absolute;bottom:10px;left:0;right:0;text-align:center;color:#c9d6e8;font-size:14px;padding:0 60px}
@media (max-width:640px){.lb .lb-p,.lb .lb-n{top:auto;bottom:40px;transform:none}}`;
  document.head.append(css);
  const box = document.createElement('div');
  box.className = 'lb'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = '<img alt=""><button class="lb-x" aria-label="Close">&times;</button><button class="lb-p" aria-label="Previous">&#8249;</button><button class="lb-n" aria-label="Next">&#8250;</button><div class="lb-c"></div>';
  document.body.append(box);
  const big = box.querySelector('img'), cap = box.querySelector('.lb-c');
  let set = [], i = 0, back = null;
  const show = n => {
    i = (n + set.length) % set.length;
    const im = set[i];
    big.src = im.dataset.full || im.currentSrc || im.src; big.alt = im.alt; cap.textContent = set.length > 1 ? `${i + 1} / ${set.length}` : '';
    box.querySelector('.lb-p').hidden = box.querySelector('.lb-n').hidden = set.length < 2;
  };
  const open = im => {
    const group = im.closest('.cp-shots, .shots');
    set = [...group.querySelectorAll('img')]; back = im;
    show(set.indexOf(im)); box.hidden = false; document.documentElement.style.overflow = 'hidden'; box.querySelector('.lb-x').focus();
  };
  const close = () => { box.hidden = true; big.removeAttribute('src'); document.documentElement.style.overflow = ''; back?.focus?.(); };
  document.querySelectorAll(sel).forEach(im => {
    im.tabIndex = 0; im.setAttribute('role', 'button');
    im.addEventListener('click', () => open(im));
    im.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(im); } });
  });
  box.addEventListener('click', e => { if (e.target === box || e.target.classList.contains('lb-x')) close(); });
  box.querySelector('.lb-p').addEventListener('click', () => show(i - 1));
  box.querySelector('.lb-n').addEventListener('click', () => show(i + 1));
  document.addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'ArrowRight') show(i + 1);
  });
  let x0 = null;
  box.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', e => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40 && set.length > 1) show(dx < 0 ? i + 1 : i - 1);
  });
})();
