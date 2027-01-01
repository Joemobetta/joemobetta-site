/* Site menu: mobile menu button and Services dropdown behavior. */
(function () {
  'use strict';

  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-menu');
  if (!toggle || !nav) return;

  var services = nav.querySelector('.nav-services');
  var mobile = window.matchMedia('(max-width: 860px)');

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && services) services.open = true;
  }

  toggle.addEventListener('click', function () {
    setMenu(!nav.classList.contains('is-open'));
  });

  nav.addEventListener('click', function (event) {
    var link = event.target.closest ? event.target.closest('a') : null;
    if (link && mobile.matches) setMenu(false);
  });

  document.addEventListener('click', function (event) {
    if (toggle.contains(event.target)) return;
    if (services && services.open && !services.contains(event.target)) {
      services.open = false;
    }
    if (nav.classList.contains('is-open') && mobile.matches && !nav.contains(event.target)) {
      setMenu(false);
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (services && services.open) {
      services.open = false;
      var summary = services.querySelector('summary');
      if (summary) summary.focus();
    }
    if (nav.classList.contains('is-open')) {
      setMenu(false);
      toggle.focus();
    }
  });

  function onChange() {
    if (!mobile.matches) {
      setMenu(false);
      if (services) services.open = false;
    }
  }
  if (mobile.addEventListener) mobile.addEventListener('change', onChange);
  else if (mobile.addListener) mobile.addListener(onChange);
})();
