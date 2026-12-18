from pathlib import Path

html_path = Path('public/index.html')
html = html_path.read_text(encoding='utf-8')

script_anchor = '  <link rel="stylesheet" href="/assets/css/styles.css">'
assert html.count(script_anchor) == 1, 'stylesheet anchor'
html = html.replace(script_anchor, script_anchor + '\n  <script src="/assets/js/work-gallery.js"></script>')

reviews_anchor = '\n    <section class="section" aria-labelledby="reviews-heading">'
assert html.count(reviews_anchor) == 1, 'reviews anchor'

section = '''    <section class="section section-tint" aria-labelledby="work-heading">
      <div class="wrap">
        <div class="section-head">
          <p class="eyebrow">Recent work</p>
          <h2 id="work-heading">Recent work in Gladstone and the Northland</h2>
          <p class="lead">Real photos from recent jobs in Gladstone and the Northland. Tap a photo to see the after.</p>
        </div>
        <div class="work-grid">
          <article class="work-card">
            <button class="work-toggle" type="button" aria-pressed="false">
              <span class="work-photo work-photo--before">
                <img src="/assets/img/work/work-overgrowth-before.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Overgrown bed with tall weeds beside a house before overgrowth removal">
                <span class="work-label">Before</span>
              </span>
              <span class="work-photo work-photo--after">
                <img src="/assets/img/work/work-overgrowth-after.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Cleared bed with fresh mulch and a retaining wall after overgrowth removal">
                <span class="work-label">After</span>
              </span>
              <span class="work-hint" aria-hidden="true">Tap to see after</span>
            </button>
            <h3>Overgrowth removal</h3>
          </article>
          <article class="work-card">
            <button class="work-toggle" type="button" aria-pressed="false">
              <span class="work-photo work-photo--before">
                <img src="/assets/img/work/work-house-washing-before.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Mobile home siding with green algae streaks before house washing">
                <span class="work-label">Before</span>
              </span>
              <span class="work-photo work-photo--after">
                <img src="/assets/img/work/work-house-washing-after.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Clean cream vinyl siding on a mobile home after house washing">
                <span class="work-label">After</span>
              </span>
              <span class="work-hint" aria-hidden="true">Tap to see after</span>
            </button>
            <h3>House washing</h3>
          </article>
          <article class="work-card">
            <button class="work-toggle" type="button" aria-pressed="false">
              <span class="work-photo work-photo--before">
                <img src="/assets/img/work/work-shrub-trimming-entrance-before.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Overgrown shrubs beside front steps before hedge and shrub trimming">
                <span class="work-label">Before</span>
              </span>
              <span class="work-photo work-photo--after">
                <img src="/assets/img/work/work-shrub-trimming-entrance-after.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Trimmed rounded shrubs beside front steps after hedge and shrub trimming">
                <span class="work-label">After</span>
              </span>
              <span class="work-hint" aria-hidden="true">Tap to see after</span>
            </button>
            <h3>Hedge and shrub trimming</h3>
          </article>
        </div>
      </div>
    </section>
'''
html = html.replace(reviews_anchor, '\n' + section + '\n    <section class="section" aria-labelledby="reviews-heading">')
html_path.write_text(html, encoding='utf-8')

css_path = Path('public/assets/css/styles.css')
css = css_path.read_text(encoding='utf-8')
steps_anchor = '/* ---------- Steps ---------- */'
assert css.count(steps_anchor) == 1, 'steps anchor'
work_css = '''/* ---------- Recent work (before/after gallery) ---------- */

.work-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1.25rem;
}

.work-card {
  margin: 0;
  background: var(--white);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.work-toggle {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.work-photo {
  position: relative;
  display: block;
  background: var(--sand);
}

.work-photo img {
  width: 100%;
  height: auto;
  aspect-ratio: 1 / 1;
  object-fit: cover;
}

.work-label {
  position: absolute;
  left: 0.75rem;
  top: 0.75rem;
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  background: rgba(18, 56, 42, 0.88);
  color: var(--cream);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  line-height: 1.4;
}

.work-hint {
  display: none;
  position: absolute;
  left: 0.75rem;
  bottom: 0.75rem;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  background: rgba(250, 247, 239, 0.94);
  color: var(--forest);
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.35;
  box-shadow: 0 2px 10px rgba(18, 56, 42, 0.18);
}

.work-card h3 {
  margin: 0;
  padding: 0.95rem 1.1rem 1.05rem;
  font-size: 1.08rem;
}

/* With JavaScript: stack both photos and crossfade between them. */
html.js .work-toggle {
  display: grid;
}
html.js .work-photo {
  grid-area: 1 / 1;
  transition: opacity 0.35s ease, visibility 0.35s ease;
}
html.js .work-photo--after {
  opacity: 0;
  visibility: hidden;
}
html.js .work-toggle[aria-pressed="true"] .work-photo--before {
  opacity: 0;
  visibility: hidden;
}
html.js .work-toggle[aria-pressed="true"] .work-photo--after {
  opacity: 1;
  visibility: visible;
}
html.js .work-hint {
  display: inline-flex;
  align-items: center;
}'''
css = css.replace(steps_anchor, work_css + '\n\n' + steps_anchor)

old1 = '  .grid-3, .photo-grid, .quote-grid, .steps { grid-template-columns: repeat(2, 1fr); }'
new1 = '  .grid-3, .photo-grid, .quote-grid, .steps, .work-grid { grid-template-columns: repeat(2, 1fr); }'
assert css.count(old1) == 1, 'tablet media query'
css = css.replace(old1, new1)

old2 = '  .grid-3, .grid-2, .photo-grid, .quote-grid, .steps, .field-row { grid-template-columns: 1fr; }'
new2 = '  .grid-3, .grid-2, .photo-grid, .quote-grid, .steps, .work-grid, .field-row { grid-template-columns: 1fr; }'
assert css.count(old2) == 1, 'mobile media query'
css = css.replace(old2, new2)
css_path.write_text(css, encoding='utf-8')

js = '''// JoeGetta MoBetta — recent work before/after gallery.
// Adds the "js" class so CSS can stack the photos and crossfade between them.
// Without JavaScript, both photos stay visible, stacked with Before/After labels.
(function () {
  document.documentElement.classList.add("js");

  function init() {
    var buttons = document.querySelectorAll(".work-toggle");
    Array.prototype.forEach.call(buttons, function (button) {
      var hint = button.querySelector(".work-hint");
      button.addEventListener("click", function () {
        var pressed = button.getAttribute("aria-pressed") === "true";
        button.setAttribute("aria-pressed", pressed ? "false" : "true");
        if (hint) {
          hint.textContent = pressed ? "Tap to see after" : "Tap to see before";
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
'''
Path('public/assets/js/work-gallery.js').write_text(js, encoding='utf-8')
print('Applied gallery markup, styles and script.')
