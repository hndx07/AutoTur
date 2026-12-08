/* Hero beranda — slide brand + 5 pilihan editor.
   Responsif seketika: tanpa tunda, tanpa pembajakan scroll (halaman tetap scroll biasa).
   Gerak dihitung per frame (rAF) dari satu nilai posisi `pos`, jadi geser jari/mouse, tombol, nomor, dan autoplay memakai jalur yang sama dan selalu mulus.
   Slide berganti dengan tirai turun atas→bawah dan berputar tanpa putus (loop). Autoplay dengan indikator progres; berhenti saat kursor di atas hero, fokus keyboard, tab tersembunyi, hero di luar layar, atau tombol jeda ditekan.
   Hormati prefers-reduced-motion (pindah langsung, tanpa autoplay). Tanpa JS, hero tetap bisa digeser (scroll-snap horizontal). */
(function () {
  var root = document.querySelector('.hs'); if (!root) return;
  var track = root.querySelector('.hs-track'), slides = track ? [].slice.call(track.children) : [], n = slides.length; if (n < 2) return;
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var header = document.querySelector('.top');
  var MOVE = 800, K = 7.5;              // durasi pindah (ms); jarak paralaks gambar (% tinggi media)
  var HOLD = 6500, HOLD_BRAND = 6000;   // lama tiap slide saat autoplay (ms)
  var H = 1, pos = 0, cur = -1, anim = 0, drag = null, lastDrag = 0, annT = 0, cache = [], hold = {}, elapsed = 0, lastT = 0;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var mod = function (v) { return ((v % n) + n) % n; };
  var pad = function (i) { return (i < 9 ? '0' : '') + (i + 1); };
  var ease = function (t) { return 1 - Math.pow(1 - t, 4); };
  var ico = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var PREV = ico('<path d="m15 6-6 6 6 6"/>'), NEXT = ico('<path d="m9 6 6 6-6 6"/>'), PAUSE = ico('<path d="M9 6v12M15 6v12"/>'), PLAY = ico('<path d="m8 5 11 7-11 7z"/>');
  var titleOf = function (s) { var a = s.querySelector('.hs-title a'); return a ? a.textContent : (s.getAttribute('data-title') || ''); };
  function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function btn(label, html, fn, cls) { var b = mk('button', cls, html); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; }

  /* ---------- Struktur ---------- */
  root.classList.remove('hs-pre'); root.classList.add('hs-v');
  var stage = mk('div', 'hs-stage');
  root.insertBefore(stage, track); stage.appendChild(track);
  [].forEach.call(track.querySelectorAll('a,img'), function (el) { el.draggable = false; });
  slides.forEach(function (s, i) { s.style.zIndex = String(i + 1); s.setAttribute('inert', ''); cache.push({}); if (i) s.classList.add('hs-cold'); });
  track.setAttribute('aria-live', 'off');
  stage.classList.add('is-light');

  var segs = slides.map(function (s, i) {
    return btn('Sorotan ' + (i + 1) + ': ' + titleOf(s), '<i></i>', function () { goTo(i, true); }, 'hs-seg');
  });
  var segBox = mk('div', 'hs-segs'); segBox.setAttribute('role', 'group'); segBox.setAttribute('aria-label', 'Sorotan');
  segs.forEach(function (b) { segBox.appendChild(b); });
  var cnt = mk('span', 'hs-cnt', '<b></b><span>/' + pad(n - 1) + '</span>'); cnt.setAttribute('aria-hidden', 'true');
  var pp = btn('Jeda otomatis geser', PAUSE, function () {
    hold.user = !hold.user; kick(); pp.innerHTML = hold.user ? PLAY : PAUSE; pp.setAttribute('aria-label', hold.user ? 'Putar otomatis geser' : 'Jeda otomatis geser');
  }, 'hs-pp');
  var prev = btn('Sebelumnya', PREV, function () { step(-1, true); }, 'hs-prev');
  var nextB = btn('Berikutnya', NEXT, function () { step(1, true); }, 'hs-nextb');
  var ctrl = mk('div', 'hs-ctrl'); [cnt, pp, prev, nextB].forEach(function (e) { ctrl.appendChild(e); });
  var barIn = mk('div', 'wrap hs-bar-in'); barIn.appendChild(segBox); barIn.appendChild(ctrl);
  var bar = mk('div', 'hs-bar'); bar.appendChild(barIn);
  var edge = mk('i', 'hs-edge'); edge.setAttribute('aria-hidden', 'true');
  var live = mk('p', 'sr'); live.setAttribute('aria-live', 'polite');
  stage.appendChild(edge); stage.appendChild(bar); stage.appendChild(live);

  /* ---------- Ukuran ---------- */
  function measure() {
    var hdr = header ? Math.round(header.getBoundingClientRect().height) : 0;
    root.style.setProperty('--hdr', hdr + 'px');
    H = stage.offsetHeight || 1;
    render();
  }

  /* ---------- Render (satu-satunya tempat gaya per frame ditulis) ---------- */
  function render() {
    // tirai turun: slide berikutnya (b) menutupi slide sekarang (a) dari atas ke bawah; gerak mundur membalik arah yang sama
    var fl = Math.floor(pos), f = pos - fl, a = mod(fl), b = mod(fl + 1);
    if (f < 0.0005) f = 0;
    for (var i = 0; i < n; i++) {
      var s = slides[i], k = cache[i], on = i === a || (i === b && f > 0), vis = on ? 'visible' : 'hidden';
      if (k.vis !== vis) { s.style.visibility = vis; k.vis = vis; }
      if (!on) continue;
      var top = i === b && i !== a, r = top ? f : 1, c = top ? 0 : f;
      var clip = top ? 'inset(0 0 ' + ((1 - r) * 100).toFixed(2) + '% 0)' : 'none';
      if (k.clip !== clip) { s.style.clipPath = clip; s.style.webkitClipPath = clip; k.clip = clip; }
      s.style.zIndex = top ? '2' : '1';
      s.style.setProperty('--dim', (c * 0.6).toFixed(3));
      s.firstElementChild.style.transform = 'translate3d(0,' + ((c - (1 - r)) * K).toFixed(3) + '%,0)';
    }
    var eo = f > 0 ? Math.min(1, f * 10, (1 - f) * 10) : 0;
    edge.style.opacity = eo.toFixed(3); edge.style.transform = 'translate3d(0,' + (f * H).toFixed(1) + 'px,0)';
  }
  function setActive(a, user) {
    if (a === cur) return;
    var first = cur === -1; cur = a; elapsed = 0;
    warm(a); if (!first) { warm(a + 1); warm(a - 1); if (user) warmAll(); }
    slides.forEach(function (s, i) {
      s.classList.toggle('is-active', i === a);
      if (i === a) s.removeAttribute('inert'); else s.setAttribute('inert', '');
    });
    segs.forEach(function (b, i) {
      b.setAttribute('aria-current', i === a ? 'true' : 'false');
      b.style.setProperty('--pg', i < a || (reduce && i === a) ? '1' : '0');
    });
    stage.classList.toggle('is-light', slides[a].classList.contains('hs-brand'));
    cnt.firstChild.textContent = pad(a);
    if (!first && user) { clearTimeout(annT); annT = setTimeout(function () { live.textContent = 'Sorotan ' + (cur + 1) + ' dari ' + n + ': ' + titleOf(slides[cur]); }, 400); }
  }

  /* ---------- Gerak ---------- */
  function animateTo(target, ms) {
    if (anim) cancelAnimationFrame(anim); anim = 0;
    var from = pos, t0 = 0;
    if (reduce || from === target) { pos = mod(target); render(); return; }
    function frame(now) {
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / ms);
      pos = from + (target - from) * ease(t); render();
      if (t < 1) anim = requestAnimationFrame(frame); else { anim = 0; pos = mod(target); render(); kick(); }
    }
    anim = requestAnimationFrame(frame);
  }
  function step(d, user) { var t = Math.round(pos) + d; setActive(mod(t), user); animateTo(t, MOVE); }
  function goTo(i, user) {
    var base = Math.round(pos), delta = mod(i - base); if (delta > n / 2) delta -= n;
    if (!delta) return;
    setActive(i, user); animateTo(base + delta, MOVE + 60 * (Math.abs(delta) - 1));
  }

  /* ---------- Geser kiri/kanan (jari atau mouse): pindah satu slide. Gerak vertikal tetap scroll halaman biasa ---------- */
  stage.addEventListener('pointerdown', function (e) {
    if ((e.pointerType === 'mouse' && e.button !== 0) || (e.target.closest && e.target.closest('.hs-bar'))) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  });
  stage.addEventListener('pointermove', function (e) {
    var d = drag; if (!d || e.pointerId !== d.id) return;
    d.dx = e.clientX - d.x; d.dy = e.clientY - d.y;
  });
  function release(e) {
    var d = drag; if (!d || (e && e.pointerId !== d.id)) return; drag = null; kick();
    if (e && e.type === 'pointerup' && Math.abs(d.dx) > 40 && Math.abs(d.dx) > Math.abs(d.dy) * 1.2) { lastDrag = Date.now(); step(d.dx < 0 ? 1 : -1, true); }
  }
  stage.addEventListener('pointerup', release); stage.addEventListener('pointercancel', release);
  stage.addEventListener('click', function (e) { if (Date.now() - lastDrag < 80) { e.preventDefault(); e.stopPropagation(); } }, true);

  /* ---------- Autoplay ----------
     Loop rAF hanya hidup saat autoplay benar-benar berjalan. Saat animasi/geser/jeda/tab tersembunyi/hero di luar layar, loop berhenti total (hemat CPU & baterai di HP)
     dan dibangunkan lagi oleh kick() ketika kondisi penahan hilang. */
  var paused = function () { return hold.hover || hold.focus || hold.hide || hold.off || hold.drag || hold.user; };
  var ticking = false;
  function kick() { if (reduce || ticking) return; ticking = true; lastT = 0; requestAnimationFrame(tick); }
  function tick(now) {
    ticking = false;
    if (!lastT) lastT = now;
    var dt = now - lastT; lastT = now; if (dt > 100 || dt < 0) dt = 16;
    if (anim || drag || paused()) { lastT = 0; return; }
    elapsed += dt;
    var life = slides[cur].classList.contains('hs-brand') ? HOLD_BRAND : HOLD, p = Math.min(1, elapsed / life);
    segs[cur].style.setProperty('--pg', p.toFixed(4));
    if (p >= 1) step(1, false);
    ticking = true; requestAnimationFrame(tick);
  }
  if (!reduce) {
    root.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hold.hover = true; });
    root.addEventListener('pointerleave', function () { hold.hover = false; kick(); });
    root.addEventListener('focusin', function (e) { var ok = false; try { ok = e.target.matches(':focus-visible'); } catch (_) { } hold.focus = ok; });
    root.addEventListener('focusout', function () { hold.focus = false; kick(); });
    document.addEventListener('visibilitychange', function () { hold.hide = document.hidden; kick(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { hold.off = !en[en.length - 1].isIntersecting; kick(); }, { threshold: 0.25 }).observe(root);
    kick();
  } else { pp.hidden = true; }

  /* ---------- Keyboard, ukuran, gambar ---------- */
  root.addEventListener('keydown', function (e) {
    var k = e.key, t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (k === 'ArrowRight') { e.preventDefault(); step(1, true); }
    else if (k === 'ArrowLeft') { e.preventDefault(); step(-1, true); }
    else if (k === 'Home') { e.preventDefault(); goTo(0, true); }
    else if (k === 'End') { e.preventDefault(); goTo(n - 1, true); }
  });
  var rzT = 0; window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(measure, 80); });
  window.addEventListener('orientationchange', function () { setTimeout(measure, 250); });
  window.addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  // Gambar slide dimuat BERTAHAP: slide berikutnya (dan sebelumnya) hangat saat slide aktif berganti; interaksi pengguna (nomor/panah/geser) memuat sisanya.
  // Dulu semua gambar hero dipaksa eager serentak saat idle → bersaing dengan CSS/font/gambar konten di jaringan HP.
  var warmed = {};
  function warm(i) {
    i = mod(i); if (warmed[i]) return; warmed[i] = 1;
    slides[i].classList.remove('hs-cold');
    [].forEach.call(slides[i].querySelectorAll('img[loading=lazy]'), function (im) { im.loading = 'eager'; });
  }
  function warmAll() { for (var i = 0; i < n; i++) warm(i); }
  var idle = function (fn) { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 1500 }); else setTimeout(fn, 600); };
  idle(function () { warm(1); });

  setActive(0, false);
  measure();
})();
