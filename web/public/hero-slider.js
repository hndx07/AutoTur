/* Hero slider beranda: tombol, titik, autoplay (jeda saat hover/fokus/tab tersembunyi; ada tombol jeda). Tanpa JS, slider tetap bisa digeser. */
(function () {
  var root = document.querySelector('.hs'); if (!root) return;
  var track = root.querySelector('.hs-track'), slides = [].slice.call(track.children), n = slides.length; if (n < 2) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, cur = 0, timer = null, paused = reduce, hover = false;
  var ico = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var ctl = document.createElement('div'); ctl.className = 'hs-ctl wrap';
  var dots = document.createElement('div'); dots.className = 'hs-dots';
  var btns = document.createElement('div'); btns.className = 'hs-btns';
  function mk(label, html, fn) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = html; b.addEventListener('click', fn); return b; }
  var PLAY = ico('<path d="M8 5v14l11-7z"/>'), PAUSE = ico('<path d="M9 5v14M15 5v14"/>');
  var toggle = mk(reduce ? 'Putar otomatis' : 'Jeda otomatis', reduce ? PLAY : PAUSE, function () { paused = !paused; sync(); schedule(); });
  btns.appendChild(toggle);
  btns.appendChild(mk('Slide sebelumnya', ico('<path d="m15 6-6 6 6 6"/>'), function () { go(cur - 1, true); }));
  btns.appendChild(mk('Slide berikutnya', ico('<path d="m9 6 6 6-6 6"/>'), function () { go(cur + 1, true); }));
  var dotEls = slides.map(function (_, i) { var b = mk('Ke slide ' + (i + 1), '', function () { go(i, true); }); dots.appendChild(b); return b; });
  ctl.appendChild(dots); ctl.appendChild(btns); root.appendChild(ctl);
  track.setAttribute('aria-live', 'off');

  function sync() {
    slides.forEach(function (s, i) { if (i === cur) s.removeAttribute('inert'); else s.setAttribute('inert', ''); });
    dotEls.forEach(function (d, i) { d.setAttribute('aria-current', i === cur ? 'true' : 'false'); });
    toggle.innerHTML = paused ? PLAY : PAUSE; toggle.setAttribute('aria-label', paused ? 'Putar otomatis' : 'Jeda otomatis');
    track.setAttribute('aria-live', paused ? 'polite' : 'off');
  }
  function go(i, user) {
    cur = (i + n) % n; if (user) { /* interaksi manual tidak mematikan autoplay, hanya menunda */ }
    track.scrollTo({ left: cur * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' }); sync(); schedule();
  }
  var raf = 0;
  track.addEventListener('scroll', function () {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () { var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== cur && i >= 0 && i < n) { cur = i; sync(); } });
  }, { passive: true });
  window.addEventListener('resize', function () { track.scrollTo({ left: cur * track.clientWidth, behavior: 'auto' }); });
  track.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') go(cur + 1, true); else if (e.key === 'ArrowLeft') go(cur - 1, true); });

  function schedule() {
    clearTimeout(timer);
    if (paused || hover || document.hidden) return;
    timer = setTimeout(function () { go(cur + 1); }, 6000);
  }
  root.addEventListener('mouseenter', function () { hover = true; schedule(); });
  root.addEventListener('mouseleave', function () { hover = false; schedule(); });
  root.addEventListener('focusin', function () { hover = true; schedule(); });
  root.addEventListener('focusout', function () { hover = false; schedule(); });
  root.addEventListener('touchstart', function () { hover = true; schedule(); }, { passive: true });
  root.addEventListener('touchend', function () { hover = false; setTimeout(schedule, 4000); }, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  sync(); schedule();
})();
