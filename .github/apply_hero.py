import re
import sys

idx = "public/index.html"
h = open(idx, encoding="utf-8").read()

old_lead = '<p class="lead">Putting your property in place. JoeGetta MoBetta LLC is an owner-operated lawn care, landscaping, and home services business based in Gladstone, MO. Joseph Goree takes care of lawns and homes in Gladstone, the Northland, North Kansas City, and nearby Greater Kansas City communities.</p>'
new_lead = '<p class="lead">JoeGetta MoBetta LLC is Joseph Goree. He cares about his customers and believes a good business is built on strong relationships. He takes care of lawns and homes across Gladstone, the Northland, North Kansas City, and nearby Greater Kansas City communities.</p>'
if h.count(old_lead) != 1:
    sys.exit(f"lead count {h.count(old_lead)}")
h = h.replace(old_lead, new_lead, 1)

pat = re.compile(r'\n        <div class="hero-art">.*?\n        </div>', re.S)
if len(pat.findall(h)) != 1:
    sys.exit(f"hero-art count {len(pat.findall(h))}")
h = pat.sub('', h, count=1)

if h.count('styles.css?v=3') != 1:
    sys.exit(f"css link count {h.count('styles.css?v=3')}")
h = h.replace('styles.css?v=3', 'styles.css?v=4', 1)
open(idx, "w", encoding="utf-8").write(h)

css_path = "public/assets/css/styles.css"
css = open(css_path, encoding="utf-8").read()

old_grid = """.hero-grid {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: clamp(1.75rem, 4vw, 3.5rem);
  align-items: center;
}

.hero h1 { margin-bottom: 0.5rem; }
.hero .lead { margin-bottom: 1.5rem; }

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.6rem;
}"""
new_grid = """.hero-grid {
  display: grid;
  grid-template-columns: 1fr;
  max-width: 760px;
  margin: 0 auto;
  text-align: center;
}

.hero h1 { margin-bottom: 0.5rem; }
.hero .lead {
  margin-bottom: 1.5rem;
  margin-left: auto;
  margin-right: auto;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
  margin-bottom: 1.6rem;
}"""
if css.count(old_grid) != 1:
    sys.exit(f"hero grid count {css.count(old_grid)}")
css = css.replace(old_grid, new_grid, 1)

old_points = """.hero-points {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.45rem;
  font-size: 0.98rem;
  color: var(--muted);
}"""
new_points = """.hero-points {
  list-style: none;
  margin: 0 auto;
  padding: 0;
  display: grid;
  gap: 0.45rem;
  width: fit-content;
  max-width: 100%;
  text-align: left;
  font-size: 0.98rem;
  color: var(--muted);
}"""
if css.count(old_points) != 1:
    sys.exit(f"hero points count {css.count(old_points)}")
css = css.replace(old_points, new_points, 1)

old_art = """.hero-art {
  border-radius: 24px;
  overflow: hidden;
  box-shadow: 0 24px 50px -24px rgba(18, 56, 42, 0.45);
  border: 1px solid rgba(18, 56, 42, 0.12);
  background: #e6efe3;
}
.hero-art svg { width: 100%; height: auto; }

"""
if css.count(old_art) != 1:
    sys.exit(f"hero art count {css.count(old_art)}")
css = css.replace(old_art, "", 1)

old_media = """  .hero-grid, .split { grid-template-columns: 1fr; }
  .hero-art { max-width: 560px; }
"""
new_media = """  .split { grid-template-columns: 1fr; }
"""
if css.count(old_media) != 1:
    sys.exit(f"media count {css.count(old_media)}")
css = css.replace(old_media, new_media, 1)

open(css_path, "w", encoding="utf-8").write(css)
print("hero art html:", "hero-art" in h, "svg 520:", "520 420" in h, "css v4:", "styles.css?v=4" in h, "hero art css:", ".hero-art" in css, "about h2:", "Built on relationships, not just a quick sale" in h)
