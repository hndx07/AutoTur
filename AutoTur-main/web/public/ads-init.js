/* Mengaktifkan setiap slot AdSense di halaman. Dimuat hanya pada halaman yang memuat slot iklan. */
(function () {
  try {
    var q = (window.adsbygoogle = window.adsbygoogle || []);
    document.querySelectorAll('ins.adsbygoogle').forEach(function () { try { q.push({}); } catch (e) { /* abaikan */ } });
  } catch (e) { /* iklan tidak boleh mengganggu halaman */ }
})();
