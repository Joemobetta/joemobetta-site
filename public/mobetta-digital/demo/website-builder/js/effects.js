/* MoBetta Effects — small ports of three free effects from https://mobetta-effects.pages.dev
   Copied into this project so nothing loads from that site at runtime.
     - Staggered Headline  (effects/headline-reveal/effect.js)
     - Reveal on Scroll    (effects/section-reveal/effect.js)
     - Count Up Stats      (effects/number-counter/effect.js)
   Each one keeps plain HTML as its fallback and respects prefers-reduced-motion. */
(function () {
  'use strict';

  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  /* ---------- Staggered Headline: split one heading into animated words ---------- */
  function splitHeadline(heading) {
    if (heading.getAttribute('data-fx-split') === 'true') return;

    var text = (heading.getAttribute('data-fx-headline') || heading.textContent || '').trim();
    if (!text) return;

    var marks = (heading.getAttribute('data-mark') || '')
      .split(',')
      .map(function (item) { return item.trim().toLowerCase().replace(/[^a-z0-9]/g, ''); })
      .filter(Boolean);

    var words = text.split(/\s+/);

    heading.setAttribute('aria-label', text);
    heading.setAttribute('data-fx-split', 'true');
    heading.textContent = '';

    words.forEach(function (word, index) {
      var mask = document.createElement('span');
      mask.className = 'fx-hl__mask';
      mask.setAttribute('aria-hidden', 'true');

      var inner = document.createElement('span');
      inner.className = 'fx-hl__word';
      inner.style.setProperty('--i', String(index));
      inner.textContent = word;

      var bare = word.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (marks.indexOf(bare) !== -1) {
        inner.classList.add('fx-hl__word--mark');
      }

      mask.appendChild(inner);
      heading.appendChild(mask);

      if (index < words.length - 1) {
        heading.appendChild(document.createTextNode(' '));
      }
    });
  }

  function initHeadlines() {
    Array.prototype.slice.call(document.querySelectorAll('[data-fx-headline]')).forEach(splitHeadline);
  }

  /* ---------- Reveal on Scroll: fade and lift blocks the first time they enter view ---------- */
  function initReveal() {
    var roots = Array.prototype.slice.call(document.querySelectorAll('[data-fx-reveal]'));
    if (!roots.length) return;
    if (!('IntersectionObserver' in window)) return;

    roots.forEach(function (root) {
      var items = Array.prototype.slice.call(root.querySelectorAll('[data-reveal-item]'));
      if (!items.length) return;

      var observer = null;

      function showAll() {
        items.forEach(function (item) { item.classList.add('is-visible'); });
      }

      function enable() {
        if (root.classList.contains('is-ready')) return;
        root.classList.add('is-ready');

        observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          });
        }, {
          rootMargin: '0px 0px -6% 0px',
          threshold: 0.12
        });

        items.forEach(function (item) { observer.observe(item); });
      }

      function disable() {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        root.classList.remove('is-ready');
        items.forEach(function (item) { item.classList.remove('is-visible'); });
      }

      function applyMotionPreference() {
        if (motionQuery && motionQuery.matches) disable();
        else enable();
      }

      if (motionQuery) {
        if (motionQuery.addEventListener) motionQuery.addEventListener('change', applyMotionPreference);
        else if (motionQuery.addListener) motionQuery.addListener(applyMotionPreference);
      }

      applyMotionPreference();
    });
  }

  /* ---------- Count Up Stats: count each number from zero when the row enters view ---------- */
  function initCount() {
    var roots = Array.prototype.slice.call(document.querySelectorAll('[data-fx-count]'));
    if (!roots.length) return;

    var reduceMotion = motionQuery ? motionQuery.matches : false;
    var easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };

    function formatNumber(value, decimals) {
      var rounded = decimals > 0 ? Number(value.toFixed(decimals)) : Math.round(value);
      return rounded.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
    }

    function animateNumber(element, orderIndex) {
      var target = parseFloat(element.getAttribute('data-count-to'));
      if (!isFinite(target)) return;

      var duration = parseFloat(element.getAttribute('data-count-duration')) || 1600;
      var decimals = parseInt(element.getAttribute('data-count-decimals') || '0', 10);
      if (!isFinite(decimals) || decimals < 0) decimals = 0;

      var startDelay = orderIndex * 120;
      var startTime = null;

      function frame(now) {
        if (startTime === null) startTime = now;
        var elapsed = now - startTime - startDelay;

        if (elapsed < 0) {
          element.textContent = formatNumber(0, decimals);
          window.requestAnimationFrame(frame);
          return;
        }

        var progress = Math.min(1, elapsed / duration);
        element.textContent = formatNumber(target * easeOutCubic(progress), decimals);

        if (progress < 1) {
          window.requestAnimationFrame(frame);
        } else {
          element.textContent = formatNumber(target, decimals);
        }
      }

      window.requestAnimationFrame(frame);
    }

    if (reduceMotion || !('IntersectionObserver' in window)) return;

    roots.forEach(function (root) {
      var numbers = Array.prototype.slice.call(root.querySelectorAll('[data-count-to]'));
      if (!numbers.length) return;
      var played = false;

      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting || played) return;
          played = true;
          observer.disconnect();
          numbers.forEach(function (element, index) { animateNumber(element, index); });
        });
      }, { threshold: 0.25 });

      observer.observe(root);
    });
  }

  function run() {
    initHeadlines();
    initReveal();
    initCount();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
