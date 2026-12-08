/* Mengaktifkan slot AdSense di halaman. Dimuat hanya pada halaman yang memuat slot iklan.
   Lazy: slot baru diminta ke AdSense ketika mendekati layar (±400 px), bukan semuanya saat halaman dibuka → permintaan iklan di bawah lipatan tidak
   bersaing dengan konten, dan slot yang tak pernah terlihat tidak dihitung sebagai tayangan tak terlihat. push({}) mengisi <ins> pertama yang belum
   diproses (urutan DOM), jadi saat sebuah slot terlihat, semua slot di atasnya yang belum diminta ikut diminta (mis. lompat lewat Daftar isi). */
(function () {
  try {
    var q = (window.adsbygoogle = window.adsbygoogle || []);
    var slots = [].slice.call(document.querySelectorAll('ins.adsbygoogle'));
    if (!slots.length) return;
    var fire = function (upTo) {
      for (var i = 0; i < slots.length && i <= upTo; i++) {
        if (slots[i].getAttribute('data-ads-req')) continue;
        slots[i].setAttribute('data-ads-req', '1');
        try { q.push({}); } catch (e) { /* abaikan */ }
      }
    };
    if (!('IntersectionObserver' in window)) { fire(slots.length); return; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target); fire(slots.indexOf(e.target));
      });
    }, { rootMargin: '400px 0px' });
    slots.forEach(function (el) { io.observe(el); });
  } catch (e) { /* iklan tidak boleh mengganggu halaman */ }
})();

/* Google Funding Choices (CMP): sinyal keberadaan + tautan "Cookie & Iklan" membuka kembali pilihan persetujuan bila pesan tersedia. */
(function () {
  try {
    if (!window.frames['googlefcPresent']) {
      var f = document.createElement('iframe'); f.name = 'googlefcPresent'; f.style.cssText = 'width:0;height:0;border:none;display:none';
      (document.body || document.documentElement).appendChild(f);
    }
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest && e.target.closest('[data-fc-revoke]');
      if (!a || !window.googlefc || typeof window.googlefc.showRevocationMessage !== 'function') return;
      e.preventDefault(); window.googlefc.showRevocationMessage();
    });
  } catch (e) { /* abaikan */ }
})();
