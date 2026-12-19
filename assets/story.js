/* Tương tác cuộn – không phụ thuộc three.js.
   Phần 3D (scene3d.js) đọc window.__sceneBridge; nếu 3D lỗi, bài vẫn đọc được đầy đủ. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Cầu nối sang cảnh 3D ---------- */
  const bridge = { scene: 'city', active: true, flash: 0 };
  window.__sceneBridge = bridge;
  const flash = (v) => { bridge.flash = Math.max(bridge.flash, v); };

  /* ---------- Tác giả, ngày đăng (điền trong config.js) ---------- */
  const cfg = window.TQKC_CONFIG || {}, by = $('#heroBy');
  if (cfg.tacGia || cfg.ngayDang) {
    const ngay = cfg.ngayDang ? cfg.ngayDang.split('-').reverse().join('/') : '';
    by.textContent = [cfg.tacGia, ngay].filter(Boolean).join(' · '); by.hidden = false;
  }
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: document.title, inLanguage: 'vi', description: $('meta[name=description]').content, image: new URL($('meta[property="og:image"]').content, location.href).href };
  if (cfg.tacGia) ld.author = { '@type': 'Person', name: cfg.tacGia };
  if (cfg.ngayDang) ld.datePublished = cfg.ngayDang;
  const ldEl = document.createElement('script'); ldEl.type = 'application/ld+json'; ldEl.textContent = JSON.stringify(ld); document.head.appendChild(ldEl);

  /* ---------- 1. Ảnh có điểm chú thích ---------- */
  $$('.hot-fig').forEach(fig => {
    const btns = $$('.hs', fig), items = $$('.hot-legend li', fig);
    // đường chỉ từ số tới chi tiết trên ảnh
    const wrap = $('.hot-wrap', fig), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), marks = [];
    svg.setAttribute('class', 'hs-lines'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    btns.forEach((b, i) => {
      const [tx, ty] = b.dataset.t.split(',').map(Number), x = parseFloat(b.style.getPropertyValue('--x')), y = parseFloat(b.style.getPropertyValue('--y'));
      const l = document.createElementNS(NS, 'line'); Object.entries({ x1: x, y1: y, x2: tx, y2: ty }).forEach(([k, v]) => l.setAttribute(k, v)); svg.appendChild(l);
      const d = document.createElement('i'); d.className = 'hs-dot'; d.style.left = tx + '%'; d.style.top = ty + '%'; wrap.appendChild(d);
      marks[i] = [l, d];
      if (x < 30) b.dataset.side = 'left'; if (x > 70) b.dataset.side = 'right'; if (y < 18) b.dataset.top = '';
    });
    wrap.appendChild(svg);
    const set = (i) => {
      marks.forEach((m, k) => m.forEach(e => e.classList.toggle('on', k === i)));
      btns.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
      items.forEach((li, k) => li.classList.toggle('on', k === i));
    };
    btns.forEach((b, i) => {
      const tip = document.createElement('span'); tip.className = 'hs-tip'; tip.setAttribute('aria-hidden', 'true');
      tip.textContent = items[i] ? items[i].textContent : ''; b.appendChild(tip);
      b.setAttribute('aria-label', 'Chú thích ' + (i + 1) + ': ' + tip.textContent);
      b.addEventListener('click', e => { e.stopPropagation(); set(b.classList.contains('on') ? -1 : i); });
      b.addEventListener('pointerenter', () => items.forEach((li, k) => li.classList.toggle('on', k === i)));
      b.addEventListener('pointerleave', () => { const on = btns.findIndex(x => x.classList.contains('on')); items.forEach((li, k) => li.classList.toggle('on', k === on)); });
    });
    items.forEach((li, i) => li.addEventListener('click', () => set(i)));
  });

  /* ---------- 2. Phù hiệu theo cấp bậc ---------- */
  const ranks = $$('.rank');
  const pickRank = (r) => ranks.forEach(b => { const on = b === r; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  ranks.forEach((r, i) => {
    r.addEventListener('click', () => pickRank(r));
    r.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      const n = ranks[(i + d + ranks.length) % ranks.length]; pickRank(n); n.focus(); e.preventDefault();
    });
  });
  pickRank(ranks[0]);

  /* ---------- 3. Áo trấn thủ: tách hai mảnh ---------- */
  const vest = $('#vest'), vestBtn = $('#vestBtn');
  const setVest = (on) => { vest.classList.toggle('split', on); vestBtn.setAttribute('aria-pressed', on); vestBtn.textContent = on ? 'Ghép lại thành áo' : 'Tách hai mảnh áo'; };
  vestBtn.addEventListener('click', () => setVest(!vest.classList.contains('split')));

  /* ---------- 4. Phóng to ảnh (dùng được bằng bàn phím) ---------- */
  const lb = $('#lightbox'), lbImg = lb.querySelector('img'), lbCap = lb.querySelector('p'), lbClose = lb.querySelector('button');
  let lastFocus = null;
  function openLb(img) {
    const cap = img.closest('figure') && img.closest('figure').querySelector('figcaption');
    lbImg.src = img.currentSrc || img.src; lbImg.alt = img.alt;
    lbCap.textContent = cap ? cap.textContent.replace('Bấm vào các số trên ảnh để xem chú thích.', '') : img.alt;
    lastFocus = document.activeElement; lb.hidden = false; lbClose.focus();
  }
  function closeLb() { lb.hidden = true; if (lastFocus) lastFocus.focus(); }
  $$('figure img').forEach(img => {
    if (img.closest('.art-stage')) return;
    img.classList.add('zoomable'); img.tabIndex = 0; img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'Phóng to ảnh: ' + img.alt);
    img.addEventListener('click', () => openLb(img));
    img.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLb(img); } });
  });
  lb.addEventListener('click', e => { if (e.target !== lbImg) closeLb(); });
  addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'Tab') { e.preventDefault(); lbClose.focus(); }
  });

  /* ---------- 5. Biểu đồ 93 – 47 – 35 – 1 ---------- */
  const grid = $('#tallyGrid'), people = $('#tallyPeople'), tally = $('#tally');
  const cells = Array.from({ length: 93 }, () => { const i = document.createElement('i'); grid.appendChild(i); return i; });
  for (let k = 0; k < 35; k++) people.appendChild(document.createElement('i'));
  const TSTEPS = [
    ['93', 'cây bom ba càng được công binh xưởng Chiến khu XI sản xuất'],
    ['47', 'cây đã được quân ta sử dụng'],
    ['35', 'chiến sĩ cảm tử đã hy sinh khi đánh bom'],
    ['1', 'cây bom ba càng còn sót lại, đang được Bảo tàng Lịch sử Quân sự Việt Nam lưu giữ'],
  ];
  let tState = -1;
  function setTally(s) {
    if (s === tState) return; tState = s;
    tally.classList.remove('s0', 's1', 's2', 's3'); tally.classList.add('s' + s);
    $('#tallyNum').textContent = TSTEPS[s][0]; $('#tallyLab').textContent = TSTEPS[s][1];
    cells.forEach((c, i) => {
      c.classList.toggle('used', s >= 1 && i < 47);
      c.classList.toggle('dim', s === 3 && i !== 92);
      c.classList.toggle('left', s === 3 && i === 92);
    });
    $$('i', people).forEach((p, i) => { p.style.transitionDelay = (s === 2 ? i * 25 : 0) + 'ms'; });
  }
  setTally(0);

  /* ---------- Không có GSAP: dừng ở đây, chữ vẫn hiện đủ ---------- */
  if (!window.gsap || !window.ScrollTrigger) { document.documentElement.className = 'no-js'; setTally(1); return; }
  window.__storyReady = true;
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- 6. Một bộ xử lý cuộn duy nhất (gộp theo khung hình) ---------- */
  const sceneEls = $$('[data-scene]');
  const dots = $$('#chapters a'), dotSecs = dots.map(a => $(a.getAttribute('href')));
  const covers = $$('.paper, .appendix, .wide-photo');
  const openers = $$('.opener');
  const kit = $('#kit');
  const tsteps = $$('.tstep');
  const bar = $('#progress span');
  let ticking = false;
  function onScroll() {
    ticking = false;
    const vh = innerHeight;
    let cur = sceneEls[0];
    for (const el of sceneEls) if (el.getBoundingClientRect().top <= vh * .55) cur = el;
    bridge.scene = cur.dataset.scene;
    bridge.active = !covers.some(p => { const r = p.getBoundingClientRect(); return r.top <= 0 && r.bottom >= vh; });
    // hình chiến sĩ: hiện khi trang mở chương chiếm phần lớn màn hình
    let part = null;
    for (const o of openers) { const r = o.getBoundingClientRect(); if (r.top < vh * .45 && r.bottom > vh * .55) part = o.dataset.part; }
    kit.classList.toggle('show', !!part);
    if (part) kit.dataset.on = part;
    // biểu đồ
    let s = 0; tsteps.forEach((t, i) => { if (t.getBoundingClientRect().top <= vh * .5) s = i; });
    setTally(s);
    // chấm mục lục
    let idx = -1; dotSecs.forEach((sec, i) => { if (sec.getBoundingClientRect().top <= vh * .5) idx = i; });
    dots.forEach((d, i) => { d.classList.toggle('on', i === idx); if (i === idx) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    const max = document.documentElement.scrollHeight - vh;
    bar.style.width = (max > 0 ? scrollY / max * 100 : 0).toFixed(2) + '%';
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', () => requestAnimationFrame(onScroll));
  dots.forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); const t = $(a.getAttribute('href'));
    t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); history.replaceState(null, '', a.getAttribute('href'));
  }));

  /* ---------- 7. Mở đầu ---------- */
  if (!reduce) {
    gsap.from('.hero-inner', { y: 40, opacity: 0, duration: 1.3, ease: 'power3.out', delay: .15 });
    $$('.hero [data-depth]').forEach(el => {
      const d = +el.dataset.depth;
      gsap.fromTo(el, { yPercent: 0, opacity: 1 }, { yPercent: d * 160, opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    });
    const fig = $('.hero-fig');
    gsap.from(fig, { x: -50, opacity: 0, duration: 1.5, ease: 'power3.out' });
    gsap.to(fig, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    const glow = $('.hero-glow');
    if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { if (scrollY < innerHeight) gsap.to(glow, { x: (e.clientX / innerWidth - .5) * 60, duration: 1.2, ease: 'power2.out', overwrite: 'auto' }); });
  }

  /* ---------- 8. Hiện dần, đếm số, parallax ---------- */
  $$('.reveal').forEach(el => gsap.to(el, { opacity: 1, y: 0, duration: reduce ? 0 : .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
  if (!reduce) {
    const fmt = (v, sep) => sep ? Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(Math.round(v));
    $$('[data-count]').forEach(el => {
      const to = +el.dataset.count, sep = el.dataset.sep, o = { v: 0 };
      ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => gsap.fromTo(o, { v: 0 }, { v: to, duration: 1.6, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(o.v, sep); } }) });
    });
    $$('[data-parallax]').forEach(img => {
      const amt = +img.dataset.parallax * 100, trig = img.closest('figure');
      gsap.fromTo(img, { yPercent: -amt / 2 }, { yPercent: amt / 2, ease: 'none', scrollTrigger: { trigger: trig, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    $$('.wide-photo:not(.framed) img').forEach(img => gsap.fromTo(img, { yPercent: -6, scale: 1.08 }, { yPercent: 6, scale: 1, ease: 'none', scrollTrigger: { trigger: img.closest('figure'), start: 'top bottom', end: 'bottom top', scrub: true } }));
  }

  /* ---------- 9. Mở chương ---------- */
  openers.forEach(o => {
    if (reduce) return;
    gsap.from(o.querySelector('.op-num'), { x: -30, opacity: 0, duration: .8, ease: 'power3.out', scrollTrigger: { trigger: o, start: 'top 55%', toggleActions: 'play none none reverse' } });
    gsap.from(o.querySelector('h2'), { y: 60, opacity: 0, duration: 1, ease: 'power3.out', delay: .1, scrollTrigger: { trigger: o, start: 'top 55%', toggleActions: 'play none none reverse' } });
  });

  /* ---------- 10. Áo trấn thủ tự tách khi cuộn tới ---------- */
  ScrollTrigger.create({ trigger: vest, start: 'top 45%', once: true, onEnter: () => setVest(true) });

  /* ---------- 11. Bản vẽ bom ba càng: vẽ dần theo cuộn ---------- */
  const bp = $$('#blueprint svg').find(s => s.getClientRects().length) || $('#blueprint svg');
  const bpPaths = $$('.bp-draw path, .bp-dims path, .bp-notes path', bp);
  bpPaths.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = reduce ? 0 : L; });
  if (!reduce) {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '#blueprint', start: 'top 75%', end: 'center 45%', scrub: .6 } });
    tl.to($$('.bp-draw path', bp), { strokeDashoffset: 0, duration: 1, stagger: .15, ease: 'none' })
      .from($$('.bp-draw path', bp), { fillOpacity: 0, duration: .4 }, '<.6')
      .to($$('.bp-dims path', bp), { strokeDashoffset: 0, duration: .6, stagger: .1 })
      .from($$('.bp-dims text', bp), { opacity: 0, duration: .3, stagger: .1 }, '<.2')
      .to($$('.bp-notes path', bp), { strokeDashoffset: 0, duration: .5, stagger: .15 })
      .from($$('.bp-notes text', bp), { opacity: 0, x: -10, duration: .3, stagger: .15 }, '<.2');
    gsap.from('#tank .tk-arrow', { strokeDashoffset: 300, opacity: 0, duration: 1.2, scrollTrigger: { trigger: '#tank', start: 'top 70%' } });
  }

  /* ---------- 12. Khoảnh khắc hy sinh ---------- */
  const mb = $('.mb-text');
  if (!reduce) {
    gsap.fromTo(mb, { opacity: 0, scale: .94 }, { opacity: 1, scale: 1, ease: 'none', scrollTrigger: { trigger: '#sacrifice', start: 'top 60%', end: 'top 10%', scrub: true } });
    ScrollTrigger.create({ trigger: '#sacrifice', start: 'top 35%', onEnter: () => flash(.9) });
  }

  /* ---------- Hoàn tất ---------- */
  addEventListener('load', () => { ScrollTrigger.refresh(); onScroll(); });
  onScroll();
})();
