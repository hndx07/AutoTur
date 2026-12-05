/* Mengaktifkan setiap slot AdSense di halaman. Dimuat hanya pada halaman yang memuat slot iklan. */
(function () {
  try {
    var q = (window.adsbygoogle = window.adsbygoogle || []);
    document.querySelectorAll('ins.adsbygoogle').forEach(function () { try { q.push({}); } catch (e) { /* abaikan */ } });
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
