/* Demo hub menu: pick a demo and go to it. */
(function () {
  'use strict';

  var select = document.getElementById('demo-menu');
  var open = document.getElementById('demo-open');
  if (!select) return;

  function go() {
    if (select.value) window.location.href = select.value;
  }

  select.addEventListener('change', go);
  if (open) {
    open.addEventListener('click', function () {
      if (select.value) go();
      else select.focus();
    });
  }
})();
