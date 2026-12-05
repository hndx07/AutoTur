/* Hero beranda "tirai turun" — slide brand + sorotan artikel, digerakkan oleh scroll.
   Hero menempel (sticky) di layar selama pengunjung menggulir; setiap gulir ke bawah menurunkan slide berikutnya
   seperti tirai yang menutupi slide lama (wipe atas→bawah) dengan paralaks gambar, garis cahaya di tepi tirai, dan teks bertahap.
   Scroll tetap NATIVE (roda, trackpad, sentuh, scrollbar, keyboard) — tidak ada pembajakan scroll, jadi di mobile halaman tak pernah "terkunci".
   Setelah gulir berhenti, posisi menempel magnetik ke slide terdekat. Slide terakhir melepas hero ke konten di bawahnya.
   Kontrol tambahan: rel nomor, tombol naik/turun, kartu "Berikutnya", panah/Home/End saat fokus di hero.
   Hormati prefers-reduced-motion (pergantian langsung tanpa animasi). Tanpa JS, hero tetap bisa digeser (scroll-snap horizontal). */
(function () {
  var root = document.querySelector('.hs'); if (!root) return;
  var track = root.querySelector('.hs-track'), slides = track ? [].slice.call(track.children) : [], n = slides.length; if (n < 2) return;
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var header = document.querySelector('.top');
  var K = 7.5; // % tinggi media: jarak paralaks gambar (media diperbesar 20% sehingga tak ada celah)
  var hdr = 72, H = 0, step = 0, P = 0, dir = 1, cur = -1, ticking = false, touching = false, idleT = 0, annT = 0, cache = [];
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var pad = function (i) { return (i < 9 ? '0' : '') + (i + 1); };
  var ico = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var UP = ico('<path d="m6 15 6-6 6 6"/>'), DOWN = ico('<path d="m6 9 6 6 6-6"/>');
  var titleOf = function (s) { var a = s.querySelector('.hs-title a'); return a ? a.textContent : (s.getAttribute('data-title') || ''); };
  function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function btn(label, html, fn, cls) { var b = mk('button', cls, html); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; }

  /* ---------- Struktur: stage sticky membungkus track + kontrol ---------- */
  root.classList.remove('hs-pre'); root.classList.add('hs-v');
  var stage = mk('div', 'hs-stage');
  root.insertBefore(stage, track); stage.appendChild(track);
  [].forEach.call(track.querySelectorAll('a,img'), function (el) { el.draggable = false; });
  slides.forEach(function (s, i) {
    s.style.zIndex = String(i + 1); s.setAttribute('inert', '');
    if (!s.classList.contains('hs-brand')) s.appendChild(mk('span', 'hs-no', pad(i))).setAttribute('aria-hidden', 'true');
    cache.push({});
  });
  track.setAttribute('aria-live', 'off');

  stage.classList.add('is-light');
  var edge = mk('i', 'hs-edge'); edge.setAttribute('aria-hidden', 'true');
  var cue = mk('span', 'hs-cue', '<i></i><b>Gulir</b>'); cue.setAttribute('aria-hidden', 'true');

  // Rel nomor (kanan): isian tiap tanda mengikuti posisi gulir
  var rail = mk('div', 'hs-rail'); rail.setAttribute('role', 'group'); rail.setAttribute('aria-label', 'Sorotan');
  var ticks = slides.map(function (s, i) {
    var t = btn('Sorotan ' + (i + 1) + ': ' + titleOf(s), '<b>' + pad(i) + '</b><i></i>', function () { goTo(i, true); }, 'hs-tick');
    rail.appendChild(t); return t;
  });
  // Kontrol bawah + kartu berikutnya
  var cnt = mk('span', 'hs-cnt', '<b></b><span>/' + pad(n - 1) + '</span>'); cnt.setAttribute('aria-hidden', 'true');
  var up = btn('Pilihan sebelumnya', UP, function () { goTo(cur - 1, true); });
  var down = btn('Pilihan berikutnya', DOWN, function () { next(); });
  var ui = mk('div', 'hs-ui'); ui.appendChild(cnt); ui.appendChild(up); ui.appendChild(down);
  var nx = btn('Berikutnya', '<img alt="" width="64" height="64"><span><span class="hs-nx-l">Berikutnya</span><span class="hs-nx-t"></span></span>', function () { next(); }, 'hs-next');
  var nxImg = nx.querySelector('img'), nxL = nx.querySelector('.hs-nx-l'), nxT = nx.querySelector('.hs-nx-t');
  var live = mk('p', 'sr'); live.setAttribute('aria-live', 'polite');
  [edge, rail, nx, ui, cue, live].forEach(function (e) { stage.appendChild(e); });

  /* ---------- Geometri & navigasi ---------- */
  function measure() {
    hdr = header ? Math.round(header.getBoundingClientRect().height) : 0;
    root.style.setProperty('--hdr', hdr + 'px');
    H = stage.offsetHeight; step = Math.max(320, Math.round(H * 0.6));
    root.style.height = (H + (n - 1) * step) + 'px';
    render();
  }
  function topOf(i) { return Math.round(window.scrollY + root.getBoundingClientRect().top - hdr + i * step); }
  function scrollToY(y) { window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); }
  function goTo(i, byUser) { i = clamp(i, 0, n - 1); if (byUser) announce(0); scrollToY(topOf(i)); }
  function next() { if (cur < n - 1) goTo(cur + 1, true); else scrollToY(Math.round(window.scrollY + root.getBoundingClientRect().bottom - hdr)); }

  /* ---------- Render per frame (dari posisi scroll) ---------- */
  function render() {
    var raw = (hdr - root.getBoundingClientRect().top) / step, p = clamp(raw, 0, n - 1);
    if (reduce) p = Math.round(p);
    if (p > P) dir = 1; else if (p < P) dir = -1;
    P = p;
    for (var i = 0; i < n; i++) {
      var r = i === 0 ? 1 : clamp(p - (i - 1), 0, 1),   // seberapa jauh tirai slide ini sudah turun
          c = i < n - 1 ? clamp(p - i, 0, 1) : 0,          // seberapa jauh slide ini sudah tertutup slide berikutnya
          s = slides[i], k = cache[i],
          vis = r > 0 && c < 1 ? 'visible' : 'hidden';
      if (k.vis !== vis) { s.style.visibility = vis; k.vis = vis; }
      if (vis === 'hidden') continue;
      var clip = r < 1 ? 'inset(0 0 ' + ((1 - r) * 100).toFixed(2) + '% 0)' : 'none';
      if (k.clip !== clip) { s.style.clipPath = clip; s.style.webkitClipPath = clip; k.clip = clip; }
      var dim = (c * 0.6).toFixed(3); if (k.dim !== dim) { s.style.setProperty('--dim', dim); k.dim = dim; }
      var ty = ((c - (1 - r)) * K).toFixed(3); if (k.ty !== ty) { s.firstElementChild.style.transform = 'translate3d(0,' + ty + '%,0)'; k.ty = ty; }
    }
    var f = p - Math.floor(p), eo = !reduce && p < n - 1 && f > 0.002 ? Math.min(1, f * 12, (1 - f) * 12) : 0;
    edge.style.opacity = eo.toFixed(3); edge.style.transform = 'translate3d(0,' + (f * H).toFixed(1) + 'px,0)';
    for (var j = 0; j < n; j++) ticks[j].style.setProperty('--p', clamp(1 - Math.abs(p - j), 0, 1).toFixed(3));
    root.classList.toggle('is-scrolled', raw > 0.04);
    var a = Math.round(p); if (a !== cur) setActive(a);
  }
  function setActive(a) {
    var first = cur === -1; cur = a;
    slides.forEach(function (s, i) {
      s.classList.toggle('is-active', i === a);
      if (i === a) s.removeAttribute('inert'); else s.setAttribute('inert', '');
    });
    ticks.forEach(function (t, i) { t.setAttribute('aria-current', i === a ? 'true' : 'false'); });
    stage.classList.toggle('is-light', slides[a].classList.contains('hs-brand'));
    cnt.firstChild.textContent = pad(a);
    up.disabled = a === 0;
    var last = a === n - 1, j = last ? 0 : a + 1, im = slides[j].querySelector('.hs-media img'), src = im ? (im.currentSrc || im.getAttribute('src')) : '';
    down.setAttribute('aria-label', last ? 'Lanjut ke berita di bawah' : 'Pilihan berikutnya');
    nx.classList.add('is-sw');
    setTimeout(function () {
      if (last) { nxL.textContent = 'Lanjut'; nxT.textContent = 'Jelajahi kategori & berita terbaru'; nx.setAttribute('aria-label', 'Lanjut ke berita di bawah'); nx.classList.add('no-img'); }
      else {
        nxL.textContent = 'Berikutnya'; nxT.textContent = titleOf(slides[j]); nx.setAttribute('aria-label', 'Berikutnya: ' + titleOf(slides[j]));
        if (src) { nxImg.src = src.replace(/w=\d+/, 'w=320'); nx.classList.remove('no-img'); } else nx.classList.add('no-img');
      }
      nx.classList.remove('is-sw');
    }, reduce || first ? 0 : 160);
    if (!first) announce(700);
  }
  function announce(ms) {
    clearTimeout(annT); if (!ms) return;
    annT = setTimeout(function () { live.textContent = 'Sorotan ' + (cur + 1) + ' dari ' + n + ': ' + titleOf(slides[cur]); }, ms);
  }

  /* ---------- Scroll, snap magnetik, resize ---------- */
  function snap() {
    if (touching || P <= 0.001 || P >= n - 1 - 0.001) return;
    var f = Math.floor(P), a = dir >= 0 ? (P - f > 0.12 ? f + 1 : f) : (P - f < 0.88 ? f : f + 1);
    if (Math.abs(P - a) < 0.01) return;
    scrollToY(topOf(a)); // satu gulir kecil sudah cukup: tirai langsung turun penuh
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; render(); }); }
    clearTimeout(idleT); if (!reduce) idleT = setTimeout(snap, 90);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('touchstart', function () { touching = true; }, { passive: true });
  var rel = function () { touching = false; clearTimeout(idleT); if (!reduce) idleT = setTimeout(snap, 220); };
  window.addEventListener('touchend', rel, { passive: true }); window.addEventListener('touchcancel', rel, { passive: true });
  var rzT = 0; window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(measure, 80); });
  window.addEventListener('orientationchange', function () { setTimeout(measure, 250); });
  window.addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  root.addEventListener('keydown', function (e) {
    var k = e.key, t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if ((k === 'ArrowDown' || k === 'PageDown') && cur < n - 1) { e.preventDefault(); goTo(cur + 1, true); }
    else if ((k === 'ArrowUp' || k === 'PageUp') && cur > 0) { e.preventDefault(); goTo(cur - 1, true); }
    else if (k === 'Home') { e.preventDefault(); goTo(0, true); } else if (k === 'End') { e.preventDefault(); goTo(n - 1, true); }
  });

  // Muat semua gambar hero di muka agar tirai tak pernah membuka area kosong
  var eager = function () { [].forEach.call(track.querySelectorAll('img[loading=lazy]'), function (im) { im.loading = 'eager'; }); };
  if ('requestIdleCallback' in window) requestIdleCallback(eager, { timeout: 1500 }); else setTimeout(eager, 600);

  measure();
})();
