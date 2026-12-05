/* Slider kartu geser (beranda): "Sajian Kami" (.sj-wrap) dan "Sejarah terpopuler" (.hsl). Memakai scroll-snap/sentuhan; tombol panah ditambahkan di sini. Tanpa JS tetap bisa digeser. */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function btn(label, d, cls, dir, track) {
    var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
    b.addEventListener('click', function () { track.scrollBy({ left: dir * Math.max(240, track.clientWidth * 0.85), behavior: reduce ? 'auto' : 'smooth' }); });
    return b;
  }
  [].forEach.call(document.querySelectorAll('.hsl, .sj-wrap'), function (root) {
    var track = root.querySelector('.hsl-track, .sj-track'); if (!track) return;
    var sj = root.classList.contains('sj-wrap'), host = root;
    if (!sj) { host = document.createElement('div'); host.className = 'hsl-btns'; root.appendChild(host); }
    var prev = btn('Sebelumnya', 'm15 6-6 6 6 6', sj ? 'sj-btn sj-prev' : '', -1, track), next = btn('Berikutnya', 'm9 6 6 6-6 6', sj ? 'sj-btn sj-next' : '', 1, track);
    host.appendChild(prev); host.appendChild(next);
    function sync() {
      var max = track.scrollWidth - track.clientWidth - 2, none = max <= 0;
      if (sj) { prev.hidden = none || track.scrollLeft <= 2; next.hidden = none || track.scrollLeft >= max; }
      else { host.hidden = none; prev.disabled = track.scrollLeft <= 2; next.disabled = track.scrollLeft >= max; }
    }
    var raf = 0;
    track.addEventListener('scroll', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); }, { passive: true });
    window.addEventListener('resize', sync);
    track.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') next.click(); else if (e.key === 'ArrowLeft') prev.click(); });
    sync();
  });
})();

/* Efek muncul perlahan dari bawah (beranda, setelah hero): judul, kartu "Sajian Kami", berita, grid artikel, dan kartu sejarah.
   Peningkatan progresif: tanpa JS atau dengan prefers-reduced-motion semuanya langsung tampil. Hanya memakai opacity + properti `translate`
   (terpisah dari `transform`, jadi efek hover kartu tidak terganggu). Kartu dalam satu kelompok muncul berurutan; kelas dilepas setelah selesai. */
(function () {
  if (!('IntersectionObserver' in window) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  var SINGLE = '.sj-h, .ln-h, .ln-feat, .ln-i, .sec-head, .band .h-sec, .band .sub, .hist-home .hist-intro, .grid > .card';
  var TRACKS = '.sj-track, .hsl-track';
  var STEP = 0.09, MAXI = 6;
  function show(el, d) {
    el.style.setProperty('--d', d.toFixed(2) + 's'); el.classList.add('in');
    setTimeout(function () { el.classList.remove('rv', 'in'); el.style.removeProperty('--d'); }, (d + 1.3) * 1000);
  }
  var single = [].slice.call(document.querySelectorAll(SINGLE)), tracks = [].slice.call(document.querySelectorAll(TRACKS));
  if (!single.length && !tracks.length) return;
  single.forEach(function (el) { el.classList.add('rv'); });
  tracks.forEach(function (t) { [].forEach.call(t.children, function (c) { c.classList.add('rv'); }); });
  var ioS = new IntersectionObserver(function (en) {
    var i = 0;
    en.forEach(function (e) { if (!e.isIntersecting) return; ioS.unobserve(e.target); show(e.target, Math.min(i++, MAXI) * STEP); });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  var ioT = new IntersectionObserver(function (en) {
    en.forEach(function (e) {
      if (!e.isIntersecting) return; ioT.unobserve(e.target);
      [].forEach.call(e.target.children, function (c, i) { show(c, Math.min(i, MAXI) * STEP); });
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
  single.forEach(function (el) { ioS.observe(el); });
  tracks.forEach(function (t) { ioT.observe(t); });
})();
