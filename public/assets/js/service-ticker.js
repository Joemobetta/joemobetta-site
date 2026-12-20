/* JoeGetta MoBetta — Service Ticker (home page).
   Based on the Service Ticker effect on MoBetta Effects (effects/marquee-ticker).
   Duplicates the service list for a seamless loop and respects reduced motion.
   The Pause / Resume button stops and restarts the scroll for touch and keyboard. */
(function () {
  'use strict';

  var roots = Array.prototype.slice.call(document.querySelectorAll('[data-fx-marquee]'));
  if (!roots.length) return;

  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  roots.forEach(function (root) {
    var viewport = root.querySelector('.fx-marquee__viewport');
    var list = root.querySelector('.fx-marquee__list');
    var button = root.querySelector('[data-fx-marquee-pause]');
    if (!viewport || !list) return;

    var pausedByButton = false;

    function updateButton() {
      if (!button) return;
      button.hidden = !root.classList.contains('is-ready');
      button.textContent = pausedByButton ? 'Resume ticker' : 'Pause ticker';
    }

    function setPaused(paused) {
      pausedByButton = paused;
      root.classList.toggle('is-paused', paused);
      updateButton();
    }

    function enable() {
      if (root.classList.contains('is-ready')) return;

      var track = document.createElement('div');
      track.className = 'fx-marquee__track';

      var clone = list.cloneNode(true);
      clone.classList.add('fx-marquee__list--clone');
      clone.setAttribute('aria-hidden', 'true');

      viewport.textContent = '';
      track.appendChild(list);
      track.appendChild(clone);
      viewport.appendChild(track);
      root.classList.add('is-ready');
      updateButton();
    }

    function disable() {
      pausedByButton = false;
      root.classList.remove('is-paused');

      if (root.classList.contains('is-ready')) {
        var track = root.querySelector('.fx-marquee__track');
        root.classList.remove('is-ready');

        if (track) {
          var clone = track.querySelector('.fx-marquee__list--clone');
          if (clone) clone.remove();
          viewport.textContent = '';
          viewport.appendChild(list);
        }
      }

      updateButton();
    }

    function applyMotionPreference() {
      if (motionQuery && motionQuery.matches) {
        disable();
      } else {
        enable();
      }
    }

    if (button) {
      button.addEventListener('click', function () {
        setPaused(!pausedByButton);
      });
    }

    if (motionQuery) {
      if (motionQuery.addEventListener) {
        motionQuery.addEventListener('change', applyMotionPreference);
      } else if (motionQuery.addListener) {
        motionQuery.addListener(applyMotionPreference);
      }
    }

    applyMotionPreference();
  });
})();
