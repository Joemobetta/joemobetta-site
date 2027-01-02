/* ==========================================================================
   MoBetta Effects — local copy for the Mobetta AI Visibility Check demo
   Source: https://mobetta-effects.pages.dev
   Copied into this project so the page has no runtime dependency on that site.

   Effects used:
     1. Aurora Mesh        — tiny pointer listener, drifts the hero backdrop
     2. Staggered Headline — splits the hero title into rising words
     3. Reveal on Scroll   — IntersectionObserver reveals cards once
     4. Count Up Stats     — counts [data-count-to] numbers when they enter view

   The library runs once at page load. Here the reveal and count effects can be
   run again after a new report is rendered: MobettaFX.reveal(scope) and
   MobettaFX.count(scope).
   ========================================================================== */
(function () {
  'use strict';

  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduceMotion = motionQuery ? motionQuery.matches : false;
  var pointerFine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : true;
  var easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };

  /* ------------------------------------------------------------------------
     1. Aurora Mesh — pointer drift (same logic as the library effect)
     ------------------------------------------------------------------------ */
  function initAurora() {
    var roots = Array.prototype.slice.call(document.querySelectorAll('[data-fx-am]'));
    if (!roots.length) return;
    if (reduceMotion || !pointerFine) return;

    roots.forEach(function (root) {
      var ticking = false;
      var targetX = 0;
      var targetY = 0;

      function apply() {
        ticking = false;
        root.style.setProperty('--mx', targetX.toFixed(3));
        root.style.setProperty('--my', targetY.toFixed(3));
      }

      root.addEventListener('pointermove', function (event) {
        if (event.pointerType === 'touch') return;
        var rect = root.getBoundingClientRect();
        targetX = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        targetY = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        targetX = Math.max(-1, Math.min(1, targetX));
        targetY = Math.max(-1, Math.min(1, targetY));
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(apply);
        }
      });

      root.addEventListener('pointerleave', function () {
        targetX = 0;
        targetY = 0;
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(apply);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     2. Staggered Headline — splits one heading into animated words.
        Without JavaScript, the heading stays as plain readable text.
     ------------------------------------------------------------------------ */
  function initHeadlines() {
    var headings = Array.prototype.slice.call(document.querySelectorAll('[data-fx-headline]'));

    headings.forEach(function (heading) {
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
    });
  }

  function collectRoots(scope, selector) {
    var searchRoot = scope || document;
    var roots = Array.prototype.slice.call(searchRoot.querySelectorAll(selector));
    // scope itself may be the effect root (for example #overview passed to count).
    if (searchRoot.nodeType === 1 && searchRoot.matches && searchRoot.matches(selector)) {
      roots.unshift(searchRoot);
    }
    return roots;
  }

  /* ------------------------------------------------------------------------
     3. Reveal on Scroll — fades and lifts each [data-reveal-item] once.
        Shows everything when motion is reduced or IO is missing.
     ------------------------------------------------------------------------ */
  function initReveal(scope) {
    var roots = collectRoots(scope, '[data-fx-reveal]');

    roots.forEach(function (root) {
      if (root._fxRevealObserver) {
        root._fxRevealObserver.disconnect();
        root._fxRevealObserver = null;
      }

      var items = Array.prototype.slice.call(root.querySelectorAll('[data-reveal-item]'));
      if (!items.length) return;

      function showAll() {
        root.classList.remove('is-ready');
        items.forEach(function (item) {
          item.classList.add('is-visible');
        });
      }

      if (reduceMotion || !('IntersectionObserver' in window)) {
        showAll();
        return;
      }

      root.classList.add('is-ready');
      items.forEach(function (item) {
        item.classList.remove('is-visible');
      });

      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      }, {
        rootMargin: '0px 0px -6% 0px',
        threshold: 0.12
      });

      items.forEach(function (item) {
        observer.observe(item);
      });
      root._fxRevealObserver = observer;
    });
  }

  /* ------------------------------------------------------------------------
     4. Count Up Stats — animates each [data-count-to] when its root enters view.
     ------------------------------------------------------------------------ */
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

    if (reduceMotion) {
      element.textContent = formatNumber(target, decimals);
      return;
    }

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

  function initCount(scope) {
    var roots = collectRoots(scope, '[data-fx-count]');

    roots.forEach(function (root) {
      if (root._fxCountObserver) {
        root._fxCountObserver.disconnect();
        root._fxCountObserver = null;
      }

      var numbers = Array.prototype.slice.call(root.querySelectorAll('[data-count-to]'));
      if (!numbers.length) return;

      numbers.forEach(function (element) {
        var decimals = parseInt(element.getAttribute('data-count-decimals') || '0', 10) || 0;
        element.textContent = formatNumber(0, decimals);
      });

      if (reduceMotion || !('IntersectionObserver' in window)) {
        numbers.forEach(function (element) {
          animateNumber(element, 0);
        });
        return;
      }

      var played = false;
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting || played) return;
          played = true;
          observer.disconnect();
          root._fxCountObserver = null;
          numbers.forEach(function (element, index) {
            animateNumber(element, index);
          });
        });
      }, {
        threshold: 0.25
      });

      observer.observe(root);
      root._fxCountObserver = observer;
    });
  }

  /* ------------------------------------------------------------------------
     Start the effects that live on the page itself.
     ------------------------------------------------------------------------ */
  function start() {
    initAurora();
    initHeadlines();
    initReveal(document);
    initCount(document);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  window.MobettaFX = {
    reveal: initReveal,
    count: initCount
  };
})();
