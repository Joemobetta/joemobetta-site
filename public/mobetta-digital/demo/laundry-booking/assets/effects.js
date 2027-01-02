/* ==========================================================================
   FreshFold — MoBetta Effects behavior (customer side only)
   Adapted from the MoBetta Effects library: https://mobetta-effects.pages.dev

   1. Aurora Mesh ........ pointer parallax for the hero backdrop
   2. Staggered Headline .. splits the hero title into rising words
   3. Reveal on Scroll .... IntersectionObserver reveal for the three steps
   4. Spotlight Cards ..... pointer position + glow state for service cards

   No libraries, no external requests. Motion is skipped when the visitor
   prefers reduced motion.
   ========================================================================== */

/* --------------------------------------------------------------------------
   1. Aurora Mesh — one small pointer listener, updated on animation frames
   -------------------------------------------------------------------------- */
(function () {
  'use strict';

  var roots = Array.prototype.slice.call(document.querySelectorAll('[data-fx-am]'));
  if (!roots.length) return;

  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var pointerFine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : true;
  if ((motionQuery && motionQuery.matches) || !pointerFine) return;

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
})();

/* --------------------------------------------------------------------------
   2. Staggered Headline — splits one heading into rising words.
   A pipe ( | ) in data-fx-headline starts a new line. Without JavaScript,
   the heading stays as plain readable text.
   -------------------------------------------------------------------------- */
(function () {
  'use strict';

  var headings = Array.prototype.slice.call(document.querySelectorAll('[data-fx-headline]'));

  headings.forEach(function (heading) {
    if (heading.getAttribute('data-fx-split') === 'true') return;

    var text = (heading.getAttribute('data-fx-headline') || heading.textContent || '').trim();
    if (!text) return;

    var marks = (heading.getAttribute('data-mark') || '')
      .split(',')
      .map(function (item) { return item.trim().toLowerCase().replace(/[^a-z0-9]/g, ''); })
      .filter(Boolean);

    var lines = text.split('|').map(function (line) { return line.trim(); }).filter(Boolean);
    if (!lines.length) return;

    heading.setAttribute('aria-label', lines.join(' ').replace(/\s+/g, ' '));
    heading.setAttribute('data-fx-split', 'true');
    heading.textContent = '';

    var wordIndex = 0;

    lines.forEach(function (line, lineIndex) {
      var words = line.split(/\s+/);

      words.forEach(function (word, index) {
        var mask = document.createElement('span');
        mask.className = 'fx-hl__mask';
        mask.setAttribute('aria-hidden', 'true');

        var inner = document.createElement('span');
        inner.className = 'fx-hl__word';
        inner.style.setProperty('--i', String(wordIndex));
        inner.textContent = word;

        var bare = word.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (marks.indexOf(bare) !== -1) {
          inner.classList.add('fx-hl__word--mark');
        }

        mask.appendChild(inner);
        heading.appendChild(mask);
        wordIndex += 1;

        if (index < words.length - 1) {
          heading.appendChild(document.createTextNode(' '));
        }
      });

      if (lineIndex < lines.length - 1) {
        heading.appendChild(document.createElement('br'));
      }
    });
  });
})();

/* --------------------------------------------------------------------------
   3. Reveal on Scroll — IntersectionObserver. Shows everything when motion
   is reduced or IntersectionObserver is not available.
   -------------------------------------------------------------------------- */
(function () {
  'use strict';

  var roots = Array.prototype.slice.call(document.querySelectorAll('[data-fx-reveal]'));
  if (!roots.length) return;
  if (!('IntersectionObserver' in window)) return;

  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  roots.forEach(function (root) {
    var items = Array.prototype.slice.call(root.querySelectorAll('[data-reveal-item]'));
    if (!items.length) return;

    var observer = null;

    function disable() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      root.classList.remove('is-ready');
      items.forEach(function (item) {
        item.classList.remove('is-visible');
      });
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

      items.forEach(function (item) {
        observer.observe(item);
      });
    }

    function applyMotionPreference() {
      if (motionQuery && motionQuery.matches) {
        disable();
      } else {
        enable();
      }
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

/* --------------------------------------------------------------------------
   4. Spotlight Cards — follows the pointer over the two service cards.
   -------------------------------------------------------------------------- */
(function () {
  'use strict';

  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-fx-spc] .fx-spc__card'));

  cards.forEach(function (card) {
    function light(event) {
      var rect = card.getBoundingClientRect();
      var x = ((event.clientX - rect.left) / rect.width) * 100;
      var y = ((event.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty('--x', Math.max(0, Math.min(100, x)).toFixed(1) + '%');
      card.style.setProperty('--y', Math.max(0, Math.min(100, y)).toFixed(1) + '%');
      card.style.setProperty('--spot', '1');
    }

    function off() {
      card.style.setProperty('--spot', '0');
    }

    card.addEventListener('pointermove', light);
    card.addEventListener('pointerenter', light);
    card.addEventListener('pointerleave', off);
  });
})();
