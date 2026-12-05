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
