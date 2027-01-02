/* Mobetta Site Builder — preview frame.
   Receives the generated page markup from the builder (same origin) and fills
   this document. The page styles come from css/site.css, so the site policy
   needs no inline styles or scripts. */
(function () {
  'use strict';

  function markToday() {
    try {
      var d = (new Date().getDay() + 6) % 7;
      var r = document.querySelector('.hrow[data-day="' + d + '"]');
      if (r) r.classList.add('today');
    } catch (e) { /* ignore */ }
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin) return;
    var data = e.data;
    if (!data || data.type !== 'mobetta-site-preview') return;
    document.body.className = data.template ? 't-' + data.template : '';
    document.body.innerHTML = data.bodyHtml || '';
    markToday();
    window.scrollTo(0, 0);
  });

  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'mobetta-site-preview-ready' }, window.location.origin);
  }
})();
