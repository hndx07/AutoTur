/* Ototechpedia analytics beacon (first-party, tanpa cookie). Menghormati Do Not Track & Global Privacy Control. */
(function () {
  try {
    var n = navigator;
    if (n.doNotTrack === '1' || window.doNotTrack === '1' || n.globalPrivacyControl) return;
    if (document.visibilityState === 'prerender') return;
    var robots = document.querySelector('meta[name=robots]');
    if (robots && /noindex/i.test(robots.content)) return; // 404, pencarian, pratinjau
    var d = JSON.stringify({ p: location.pathname, r: document.referrer });
    if (n.sendBeacon) n.sendBeacon('/api/analytics/collect', new Blob([d], { type: 'text/plain' }));
    else fetch('/api/analytics/collect', { method: 'POST', body: d, headers: { 'Content-Type': 'text/plain' }, keepalive: true, credentials: 'omit' });
  } catch (e) { /* analytics tidak boleh mengganggu halaman */ }
})();
