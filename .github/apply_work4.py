import sys

# ---------- public/index.html ----------
h = open("public/index.html", encoding="utf-8").read()

if h.count("styles.css?v=4") != 1:
    sys.exit(f"css link count {h.count('styles.css?v=4')}")
h = h.replace("styles.css?v=4", "styles.css?v=5", 1)

old_script = '<script src="/assets/js/work-gallery.js"></script>'
new_script = '<script src="/assets/js/work-gallery.js?v=2"></script>'
if h.count(old_script) != 1:
    sys.exit(f"script count {h.count(old_script)}")
h = h.replace(old_script, new_script, 1)

anchor = '    </section>\n\n    <section class="section" aria-labelledby="services-heading">'
if h.count(anchor) != 1:
    sys.exit(f"services anchor count {h.count(anchor)}")
worklist_html = open(".github/new-worklist.html", encoding="utf-8").read().rstrip("\n")
h = h.replace(
    anchor,
    "    </section>\n\n" + worklist_html + '\n\n    <section class="section" aria-labelledby="services-heading">',
    1,
)

old_intro = '<p class="lead">Real photos from recent jobs in Gladstone and the Northland. Tap a photo to see the after.</p>'
new_intro = '<p class="lead">Real photos from recent jobs in Gladstone and the Northland. Drag a slider to see before and after.</p>'
if h.count(old_intro) != 1:
    sys.exit(f"intro count {h.count(old_intro)}")
h = h.replace(old_intro, new_intro, 1)

start = h.index('        <div class="work-grid">')
end_marker = '        </div>\n      </div>\n    </section>\n\n    <section class="section" aria-labelledby="reviews-heading">'
end = h.index(end_marker, start)
new_work = open(".github/new-work.html", encoding="utf-8").read().rstrip("\n")
h = h[:start] + new_work + "\n" + end_marker + h[end + len(end_marker):]
open("public/index.html", "w", encoding="utf-8").write(h)

# ---------- public/assets/css/styles.css ----------
css = open("public/assets/css/styles.css", encoding="utf-8").read()

anchor = '.facts-grid span {\n  display: block;\n  font-size: 0.88rem;\n  color: #c9dbce;\n}\n\n/* ---------- Cards ---------- */'
if css.count(anchor) != 1:
    sys.exit(f"facts anchor count {css.count(anchor)}")
worklist_css = open(".github/new-worklist.css", encoding="utf-8").read().rstrip("\n")
css = css.replace(
    anchor,
    '.facts-grid span {\n  display: block;\n  font-size: 0.88rem;\n  color: #c9dbce;\n}\n\n'
    + worklist_css
    + "\n\n/* ---------- Cards ---------- */",
    1,
)

anchor = "/* ---------- Recent work (before/after gallery) ---------- */\n\n.work-grid {"
if css.count(anchor) != 1:
    sys.exit(f"work grid anchor count {css.count(anchor)}")
css = css.replace(
    anchor,
    "/* ---------- Recent work (before/after gallery) ---------- */\n\n"
    ".comparison-grid {\n"
    "  display: grid;\n"
    "  grid-template-columns: repeat(2, 1fr);\n"
    "  gap: 1.25rem;\n"
    "  margin-bottom: 1.25rem;\n"
    "}\n\n"
    ".work-grid {",
    1,
)

old_blocks = [
    """.work-toggle {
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

""",
    """.work-label {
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

""",
    """.work-hint {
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

""",
]
for old in old_blocks:
    if css.count(old) != 1:
        sys.exit(f"old css block count {css.count(old)}")
    css = css.replace(old, "", 1)

old_js_block = """/* With JavaScript: stack both photos and crossfade between them. */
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
}"""
if css.count(old_js_block) != 1:
    sys.exit(f"old js css block count {css.count(old_js_block)}")
gallery_css = open(".github/new-gallery.css", encoding="utf-8").read().rstrip("\n")
css = css.replace(old_js_block, gallery_css, 1)

old_media = "  .grid-3, .grid-2, .photo-grid, .quote-grid, .steps, .work-grid, .field-row { grid-template-columns: 1fr; }"
new_media = (
    "  .grid-3, .grid-2, .photo-grid, .quote-grid, .steps, .work-grid, .comparison-grid, .field-row { grid-template-columns: 1fr; }\n"
    "  .work-list { display: grid; grid-template-columns: 1fr; gap: 0.7rem; max-width: 420px; }\n"
    "  .work-list li { border-radius: 14px; padding: 0.95rem 1rem; }"
)
if css.count(old_media) != 1:
    sys.exit(f"media count {css.count(old_media)}")
css = css.replace(old_media, new_media, 1)

old_rm = """@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
}"""
new_rm = """@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
  html.js .comparison-slider .comparison-handle,
  html.js .comparison-slider .comparison-layer.before { transition: none !important; }
}"""
if css.count(old_rm) != 1:
    sys.exit(f"reduced motion count {css.count(old_rm)}")
css = css.replace(old_rm, new_rm, 1)
open("public/assets/css/styles.css", "w", encoding="utf-8").write(css)

# ---------- public/assets/js/work-gallery.js ----------
js = open(".github/new-work-gallery.js", encoding="utf-8").read()
open("public/assets/js/work-gallery.js", "w", encoding="utf-8").write(js)

print(
    "work list:",
    h.count('id="work-list-heading"'),
    "sliders:",
    h.count('class="comparison-slider"'),
    "cards:",
    h.count('class="work-card"'),
    "work-toggle:",
    h.count("work-toggle"),
    "css v5:",
    "styles.css?v=5" in h,
    "js v2:",
    "work-gallery.js?v=2" in h,
    "about h2:",
    "Built on relationships, not just a quick sale" in h,
)
