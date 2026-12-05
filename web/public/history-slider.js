/* Slider 10 artikel sejarah terpopuler (beranda): geser dengan scroll-snap/sentuhan; tombol sebelumnya/berikutnya ditambahkan di sini. Tanpa JS tetap bisa digeser. */
(function () {
  var root = document.querySelector('.hsl'); if (!root) return;
  var track = root.querySelector('.hsl-track'); if (!track) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mk(label, d, dir) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
    b.addEventListener('click', function () { track.scrollBy({ left: dir * Math.max(240, track.clientWidth * 0.85), behavior: reduce ? 'auto' : 'smooth' }); });
    return b;
  }
  var ctl = document.createElement('div'); ctl.className = 'hsl-btns';
  var prev = mk('Artikel sebelumnya', 'm15 6-6 6 6 6', -1), next = mk('Artikel berikutnya', 'm9 6 6 6-6 6', 1);
  ctl.appendChild(prev); ctl.appendChild(next); root.appendChild(ctl);
  function sync() {
    var max = track.scrollWidth - track.clientWidth - 2;
    ctl.hidden = max <= 0; prev.disabled = track.scrollLeft <= 2; next.disabled = track.scrollLeft >= max;
  }
  var raf = 0;
  track.addEventListener('scroll', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); }, { passive: true });
  window.addEventListener('resize', sync);
  track.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') next.click(); else if (e.key === 'ArrowLeft') prev.click(); });
  sync();
})();
