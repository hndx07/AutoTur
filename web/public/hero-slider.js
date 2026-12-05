/* Hero beranda "tirai turun" — hanya Pilihan Editor.
   Slide berikutnya turun menutupi slide lama (wipe atas→bawah) dengan zoom halus & teks bertahap.
   Kontrol: rel nomor di kanan, tombol naik/turun, kartu "Berikutnya", panah keyboard, geser (mouse: seret vertikal; layar sentuh: geser horizontal
   agar scroll halaman tetap normal). Autoplay berhenti saat hover/fokus/tab tersembunyi/hero di luar layar; hormati prefers-reduced-motion.
   Tanpa JS, hero tetap bisa digeser (scroll-snap). */
(function () {
  var root = document.querySelector('.hs'); if (!root) return;
  var track = root.querySelector('.hs-track'), slides = [].slice.call(track.children), n = slides.length; if (n < 2) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DUR = 7000, MOVE = reduce ? 0 : 820;
  var cur = 0, busy = false, playing = !reduce, hover = false, vis = true, elapsed = 0, last = 0, raf = 0, announce = false, moved = false;
  var pad = function (i) { return (i < 9 ? '0' : '') + (i + 1); };
  var ico = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var UP = ico('<path d="m6 15 6-6 6 6"/>'), DOWN = ico('<path d="m6 9 6 6 6-6"/>'), PLAY = ico('<path d="M8 5v14l11-7z"/>'), PAUSE = ico('<path d="M9 5v14M15 5v14"/>');
  var titleOf = function (s) { var a = s.querySelector('.hs-title a'); return a ? a.textContent : ''; };
  function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function btn(label, html, fn, cls) { var b = mk('button', cls, html); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; }

  root.classList.add('hs-v'); root.setAttribute('data-dir', 'next');
  [].forEach.call(track.querySelectorAll('a,img'), function (el) { el.draggable = false; });
  slides.forEach(function (s, i) { s.appendChild(mk('span', 'hs-no', pad(i))).setAttribute('aria-hidden', 'true'); if (i) s.setAttribute('inert', ''); });
  slides[0].classList.add('is-active');
  track.setAttribute('aria-live', 'off');

  // Rel nomor (kanan)
  var rail = mk('div', 'hs-rail'); rail.setAttribute('role', 'group'); rail.setAttribute('aria-label', 'Pilihan editor');
  var ticks = slides.map(function (s, i) {
    var t = btn('Pilihan editor ' + (i + 1) + ': ' + titleOf(s), '<b>' + pad(i) + '</b><i></i>', function () { if (i !== cur) user(i, i > cur ? 'next' : 'prev'); }, 'hs-tick');
    rail.appendChild(t); return t;
  });
  // Kontrol bawah + kartu berikutnya
  var cnt = mk('span', 'hs-cnt', '<b></b><span>/' + pad(n - 1) + '</span>'); cnt.setAttribute('aria-hidden', 'true');
  var toggle = btn('Jeda otomatis', PAUSE, function () { playing = !playing; sync(); kick(); });
  var ui = mk('div', 'hs-ui');
  ui.appendChild(cnt); ui.appendChild(toggle);
  ui.appendChild(btn('Pilihan sebelumnya', UP, function () { user(cur - 1, 'prev'); }));
  ui.appendChild(btn('Pilihan berikutnya', DOWN, function () { user(cur + 1, 'next'); }));
  var nx = btn('Berikutnya', '<img alt="" width="64" height="64"><span><span class="hs-nx-l">Berikutnya</span><span class="hs-nx-t"></span></span>', function () { user(cur + 1, 'next'); }, 'hs-next');
  var nxImg = nx.querySelector('img'), nxT = nx.querySelector('.hs-nx-t');
  var live = mk('p', 'sr'); live.setAttribute('aria-live', 'polite');
  root.appendChild(rail); root.appendChild(nx); root.appendChild(ui); root.appendChild(live);

  function setP(p) { ticks[cur].style.setProperty('--p', String(Math.min(1, Math.max(0, p)))); }
  function sync() {
    ticks.forEach(function (t, i) { t.setAttribute('aria-current', i === cur ? 'true' : 'false'); t.style.setProperty('--p', i === cur && !playing ? '1' : '0'); });
    cnt.firstChild.textContent = pad(cur);
    var j = (cur + 1) % n, im = slides[j].querySelector('.hs-media img'), src = im ? im.getAttribute('src') : '';
    nx.classList.add('is-sw');
    setTimeout(function () {
      nxT.textContent = titleOf(slides[j]); nx.setAttribute('aria-label', 'Berikutnya: ' + titleOf(slides[j]));
      if (src) { nxImg.src = src.replace(/w=\d+/, 'w=320'); nxImg.style.display = ''; } else nxImg.style.display = 'none';
      nx.classList.remove('is-sw');
    }, reduce ? 0 : 160);
    toggle.innerHTML = playing ? PAUSE : PLAY; toggle.setAttribute('aria-label', playing ? 'Jeda otomatis' : 'Putar otomatis');
    root.toggleAttribute('data-paused', !playing);
    if (announce) { live.textContent = 'Pilihan editor ' + (cur + 1) + ' dari ' + n + ': ' + titleOf(slides[cur]); announce = false; }
  }
  function go(t, dir, byUser) {
    t = (t + n) % n; if (t === cur || busy) return;
    busy = true; setTimeout(function () { busy = false; }, MOVE);
    var from = slides[cur], to = slides[t];
    slides.forEach(function (s) { s.classList.remove('is-leaving'); });
    root.setAttribute('data-dir', dir);
    void track.offsetWidth; // kunci posisi awal (klip) sebelum animasi dimulai
    from.classList.remove('is-active'); from.classList.add('is-leaving'); from.setAttribute('inert', '');
    to.classList.add('is-active'); to.removeAttribute('inert');
    setTimeout(function () { from.classList.remove('is-leaving'); }, MOVE + 120);
    cur = t; elapsed = 0; last = 0; announce = byUser === true; sync(); setP(0); kick();
  }
  // Tombol & isyarat dianggap aksi pengguna (diumumkan ke pembaca layar); autoplay tidak.
  function user(t, d) { go(t, d, true); }

  // Autoplay (rAF): jeda mempertahankan sisa waktu, bukan mengulang
  function should() { return playing && !hover && vis && !document.hidden; }
  function loop(ts) {
    raf = 0; if (!should()) { last = 0; return; }
    if (last) elapsed += ts - last; last = ts; setP(elapsed / DUR);
    if (elapsed >= DUR) go(cur + 1, 'next', false);
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && should()) { last = 0; raf = requestAnimationFrame(loop); } }
  root.addEventListener('mouseenter', function () { hover = true; });
  root.addEventListener('mouseleave', function () { hover = false; kick(); });
  root.addEventListener('focusin', function (e) { try { if (e.target.matches(':focus-visible')) hover = true; } catch (x) { hover = true; } });
  root.addEventListener('focusout', function () { hover = false; kick(); });
  document.addEventListener('visibilitychange', kick);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { vis = es[0].intersectionRatio > 0.35; kick(); }, { threshold: [0, 0.35, 0.6] }).observe(root);

  // Isyarat: mouse = seret vertikal (turun = berikutnya); sentuh = geser horizontal (scroll halaman tetap bebas)
  var sx = 0, sy = 0, sid = null, holdT = 0;
  track.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sx = e.clientX; sy = e.clientY; sid = e.pointerId; moved = false;
    if (e.pointerType !== 'mouse') { hover = true; clearTimeout(holdT); }
  });
  function end(e) {
    if (sid !== e.pointerId) return; sid = null;
    var dx = e.clientX - sx, dy = e.clientY - sy, ax = Math.abs(dx), ay = Math.abs(dy);
    if (e.type === 'pointerup') {
      if (e.pointerType === 'mouse') { if (ay > 60 && ay > ax * 1.2) { moved = true; user(cur + (dy > 0 ? 1 : -1), dy > 0 ? 'next' : 'prev'); } }
      else if (ax > 48 && ax > ay * 1.3) { moved = true; user(cur + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'prev'); }
    }
    if (e.pointerType !== 'mouse') holdT = setTimeout(function () { hover = false; kick(); }, 3500);
  }
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
  track.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  root.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowRight') { if (k === 'ArrowDown') e.preventDefault(); user(cur + 1, 'next'); }
    else if (k === 'ArrowUp' || k === 'ArrowLeft') { if (k === 'ArrowUp') e.preventDefault(); user(cur - 1, 'prev'); }
    else if (k === 'Home') { e.preventDefault(); user(0, 'prev'); } else if (k === 'End') { e.preventDefault(); user(n - 1, 'next'); }
  });

  sync(); setP(0); kick();
})();
