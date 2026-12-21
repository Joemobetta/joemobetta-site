/* JoeGetta MoBetta — Orbit Badges (home page).
   Based on the Orbit Badges effect on MoBetta Effects (effects/orbit-badges).
   Service badges circle the core promise in two slow orbits. Hover or focus
   pauses the orbit. The Pause orbit button stops and restarts it for touch
   and keyboard. Respects reduced motion and only runs while the section is on
   screen. Plain JavaScript, no libraries. */
(function () {
  'use strict';

  function init() {
    var roots = Array.prototype.slice.call(document.querySelectorAll('[data-fx-ob]'));
    if (!roots.length) return;

    var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    roots.forEach(function (root) {
      var outer = root.querySelector('.fx-ob__ring--outer');
      var inner = root.querySelector('.fx-ob__ring--inner');
      var system = root.querySelector('[data-fx-ob-system]');
      var button = root.querySelector('[data-fx-ob-pause]');
      var hint = root.querySelector('.fx-ob__hint');
      if (!outer || !inner) return;

      var outerDeg = 0;
      var innerDeg = 0;
      var last = 0;
      var rafId = 0;
      var running = false;
      var visible = false;
      var reduced = !!(motionQuery && motionQuery.matches);
      var pausedByHover = false;
      var pausedByFocus = false;
      var pausedByButton = false;

      function isPaused() {
        return pausedByHover || pausedByFocus || pausedByButton || reduced;
      }

      function updateButton() {
        if (button) {
          button.hidden = reduced;
          button.textContent = pausedByButton ? 'Resume orbit' : 'Pause orbit';
          button.setAttribute('aria-pressed', pausedByButton ? 'true' : 'false');
        }
        if (hint) hint.hidden = reduced;
      }

      function apply() {
        outer.style.setProperty('--rot', outerDeg.toFixed(2) + 'deg');
        inner.style.setProperty('--rot', innerDeg.toFixed(2) + 'deg');
      }

      function frame(now) {
        rafId = 0;
        if (!running) return;
        var dt = Math.min(48, Math.max(0, now - last));
        last = now;
        outerDeg = (outerDeg + dt * 0.007) % 360;
        innerDeg = (innerDeg - dt * 0.011) % 360;
        apply();
        if (running) rafId = window.requestAnimationFrame(frame);
      }

      function start() {
        if (running || reduced || !visible || isPaused()) return;
        running = true;
        last = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }

      function stop() {
        running = false;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }

      function sync() {
        if (!reduced && visible && !isPaused()) {
          start();
        } else {
          stop();
        }
      }

      root.addEventListener('pointerenter', function (event) {
        if (event.pointerType === 'touch') return;
        pausedByHover = true;
        sync();
      });

      root.addEventListener('pointerleave', function (event) {
        if (event.pointerType === 'touch') return;
        pausedByHover = false;
        sync();
      });

      if (system) {
        system.addEventListener('focusin', function () {
          pausedByFocus = true;
          sync();
        });
        system.addEventListener('focusout', function () {
          pausedByFocus = false;
          sync();
        });
      }

      if (button) {
        button.addEventListener('click', function () {
          pausedByButton = !pausedByButton;
          updateButton();
          sync();
        });
      }

      if ('IntersectionObserver' in window) {
        var observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) { visible = entry.isIntersecting; });
          sync();
        }, { threshold: 0.05 });
        observer.observe(root);
      } else {
        visible = true;
        sync();
      }

      function applyMotionPreference() {
        reduced = !!(motionQuery && motionQuery.matches);
        if (reduced) {
          stop();
          outerDeg = 0;
          innerDeg = 0;
          outer.style.removeProperty('--rot');
          inner.style.removeProperty('--rot');
          pausedByHover = false;
          pausedByFocus = false;
          pausedByButton = false;
        }
        updateButton();
        sync();
      }

      if (motionQuery) {
        if (motionQuery.addEventListener) {
          motionQuery.addEventListener('change', applyMotionPreference);
        } else if (motionQuery.addListener) {
          motionQuery.addListener(applyMotionPreference);
        }
      }

      updateButton();
      applyMotionPreference();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
