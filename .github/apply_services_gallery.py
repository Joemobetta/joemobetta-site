import sys

h = open("public/services.html", encoding="utf-8").read()

old_css = '  <link rel="stylesheet" href="/assets/css/styles.css">\n'
new_css = '  <link rel="stylesheet" href="/assets/css/styles.css?v=5">\n  <script src="/assets/js/work-gallery.js?v=2"></script>\n'
if h.count(old_css) != 1:
    sys.exit(f"css link count {h.count(old_css)}")
h = h.replace(old_css, new_css, 1)

old_intro = '<p class="lead">These are tidy spots for real job photos. Clean illustrations stand in until Joseph adds pictures of finished work.</p>'
new_intro = '<p class="lead">Real photos from recent jobs across Greater Kansas City. Drag a slider to see before and after.</p>'
if h.count(old_intro) != 1:
    sys.exit(f"intro count {h.count(old_intro)}")
h = h.replace(old_intro, new_intro, 1)

start = h.index('        <div class="photo-grid">')
end_marker = '      </div>\n    </section>\n\n    <section class="section section-tint" aria-labelledby="how-heading">'
end = h.index(end_marker, start)
new_gallery = open(".github/new-services-gallery.html", encoding="utf-8").read().rstrip("\n")
h = h[:start] + new_gallery + "\n" + end_marker + h[end + len(end_marker):]
open("public/services.html", "w", encoding="utf-8").write(h)

print(
    "sliders:", h.count('class="comparison-slider"'),
    "cards:", h.count('class="work-card"'),
    "photo-slot:", h.count("photo-slot"),
    "photo-art:", h.count("photo-art"),
    "old intro:", h.count("real job photo coming soon"),
    "service blocks:", h.count('class="service-block"'),
    "faq cards:", h.count('class="card"'),
    "css v5:", "styles.css?v=5" in h,
    "js v2:", "work-gallery.js?v=2" in h,
    "h2:", h.count('id="photos-heading"'),
    "jsonld:", h.count('application/ld+json'),
)
