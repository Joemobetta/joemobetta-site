import base64
import gzip
from pathlib import Path

CSS_PART_GZ_B64 = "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"

css_path = Path('public/assets/css/styles.css')
css = css_path.read_text(encoding='utf-8')
part = gzip.decompress(base64.b64decode(CSS_PART_GZ_B64)).decode('utf-8').rstrip('\n')
anchor = '/* ---------- Responsive ---------- */'
assert css.count(anchor) == 1, 'responsive anchor'
assert 'Home page enhancements' not in css, 'home CSS already applied'
css = css.replace(anchor, part + '\n\n' + anchor, 1)
css_path.write_text(css, encoding='utf-8')

page_path = Path('public/index.html')
page = page_path.read_text(encoding='utf-8')
repls = [
    ('<link rel="stylesheet" href="/assets/css/styles.css?v=6">', '<link rel="stylesheet" href="/assets/css/styles.css?v=7">'),
    ('<body>\n  <a class="skip-link" href="#main">Skip to content</a>', '<body class="page-home">\n  <a class="skip-link" href="#main">Skip to content</a>'),
    ('<section class="section" aria-labelledby="services-heading">', '<section class="section home-services" aria-labelledby="services-heading">'),
    ('<section class="section section-tint" aria-labelledby="about-heading">', '<section class="section section-tint home-about" aria-labelledby="about-heading">'),
    ('<section class="section" aria-labelledby="service-area-heading">', '<section class="section home-area" aria-labelledby="service-area-heading">'),
    ('<section class="section section-tint" aria-labelledby="work-heading">', '<section class="section section-tint home-work" aria-labelledby="work-heading">'),
    ('          </article>\n        </div>\n        </div>\n      </div>\n    </section>\n\n    <section class="section" aria-labelledby="reviews-heading">', '          </article>\n        </div>\n      </div>\n    </section>\n\n    <section class="section home-reviews" aria-labelledby="reviews-heading">'),
    ('<section class="section section-tint" aria-labelledby="faq-heading">', '<section class="section section-tint home-faq" aria-labelledby="faq-heading">'),
    ('<section class="section-tight">\n      <div class="wrap">\n        <div class="cta-band">', '<section class="section-tight home-cta">\n      <div class="wrap">\n        <div class="cta-band">'),
]
for old, new in repls:
    assert page.count(old) == 1, 'anchor not unique: ' + old[:60]
    page = page.replace(old, new, 1)
assert '.page-home .hero' in css and 'home-cta' in page
page_path.write_text(page, encoding='utf-8')
print('Home redesign applied')
