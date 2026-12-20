import os
import sys

from PIL import Image

ROOT = os.getcwd()
WORK = os.path.join(ROOT, "public", "assets", "img", "work")
STORY = os.path.join(ROOT, "public", "assets", "img", "story")
os.makedirs(STORY, exist_ok=True)

# 1. Lawn stripes: source is already 4:3 (1000x750).
im = Image.open(os.path.join(WORK, "work-lawn-care-stripes.webp")).convert("RGB")
im.save(os.path.join(STORY, "story-1.webp"), "WEBP", quality=78, method=6)

# 2. Gutter cleaning: crop the clean gutter and porch to 4:3, then size to 1000x750.
im = Image.open(os.path.join(WORK, "work-gutter-cleaning-clean.webp")).convert("RGB")
im = im.crop((0, 160, 750, 722)).resize((1000, 750), Image.LANCZOS)
im.save(os.path.join(STORY, "story-2.webp"), "WEBP", quality=76, method=6)

# 3. House washing: clean siding photo cropped to 4:3 (1000x750).
im = Image.open(os.path.join(WORK, "work-house-washing-clean-side.webp")).convert("RGB")
im = im.crop((0, 125, 1000, 875))
im.save(os.path.join(STORY, "story-3.webp"), "WEBP", quality=76, method=6)

for name in ("story-1.webp", "story-2.webp", "story-3.webp"):
    p = os.path.join(STORY, name)
    print(name, Image.open(p).size, os.path.getsize(p))

path = os.path.join(ROOT, "public", "index.html")
html = open(path, encoding="utf-8").read()


def sub(old, new):
    global html
    count = html.count(old)
    if count != 1:
        sys.exit("anchor count %d for %r" % (count, old[:70]))
    html = html.replace(old, new, 1)


sub(
    '  <link rel="stylesheet" href="/assets/css/styles.css?v=7">\n'
    '  <script src="/assets/js/work-gallery.js?v=2"></script>',
    '  <link rel="stylesheet" href="/assets/css/styles.css?v=7">\n'
    '  <link rel="stylesheet" href="/assets/css/sticky-story.css?v=1">\n'
    '  <script src="/assets/js/work-gallery.js?v=2"></script>\n'
    '  <script src="/assets/js/sticky-story.js?v=1" defer></script>',
)

STORY_HTML = '''    <section class="fx-story" data-fx-story aria-label="How a JoeGetta MoBetta visit works">
      <div class="fx-story__inner">
        <div class="fx-story__text">
          <p class="fx-story__kicker">How a visit works.</p>

          <ol class="fx-story__steps">
            <li class="fx-story__step is-active" data-story-step>
              <span class="fx-story__num" aria-hidden="true">01</span>
              <div class="fx-story__copy">
                <h3>We walk it together.</h3>
                <p>You tell us what bugs you. We check the grass, the beds, and the edges, then write a simple plan.</p>
              </div>
            </li>
            <li class="fx-story__step" data-story-step>
              <span class="fx-story__num" aria-hidden="true">02</span>
              <div class="fx-story__copy">
                <h3>We show up ready.</h3>
                <p>Mowers, trimmers, and a clear plan for the beds and edges. You get a tidy yard without giving up your Saturday.</p>
              </div>
            </li>
            <li class="fx-story__step" data-story-step>
              <span class="fx-story__num" aria-hidden="true">03</span>
              <div class="fx-story__copy">
                <h3>You come home to better.</h3>
                <p>We clean every edge, blow off the walkway, and leave the curb looking like the best one on the block.</p>
              </div>
            </li>
          </ol>

          <p class="fx-story__foot">Show up. Handle it. Leave it better.</p>
        </div>

        <div class="fx-story__media">
          <figure class="fx-story__figure" data-story-figure>
            <div class="fx-story__frame">
              <img src="/assets/img/story/story-1.webp" width="1000" height="750" loading="lazy" decoding="async" alt="Freshly mowed backyard lawn with clean mowing stripes in front of a dark gray two-story house">
              <figcaption><span aria-hidden="true">01 / 03</span> A clean cut, every pass</figcaption>
            </div>
          </figure>
          <figure class="fx-story__figure" data-story-figure>
            <div class="fx-story__frame">
              <img src="/assets/img/story/story-2.webp" width="1000" height="750" loading="lazy" decoding="async" alt="Clean white gutter along a red shingle roof above a screened porch after gutter cleaning">
              <figcaption><span aria-hidden="true">02 / 03</span> Clean gutters, ready for rain</figcaption>
            </div>
          </figure>
          <figure class="fx-story__figure" data-story-figure>
            <div class="fx-story__frame">
              <img src="/assets/img/story/story-3.webp" width="1000" height="750" loading="lazy" decoding="async" alt="Clean cream vinyl siding on the long side of a mobile home after house washing">
              <figcaption><span aria-hidden="true">03 / 03</span> Siding washed clean</figcaption>
            </div>
          </figure>
        </div>
      </div>
    </section>

'''

sub(
    '          <li>Junking</li>\n'
    '        </ul>\n'
    '      </div>\n'
    '    </section>\n'
    '\n'
    '    <section class="section home-services" aria-labelledby="services-heading">',
    '          <li>Junking</li>\n'
    '        </ul>\n'
    '      </div>\n'
    '    </section>\n'
    '\n'
    + STORY_HTML +
    '    <section class="section home-services" aria-labelledby="services-heading">',
)

# Flip the overgrown photo back to BEFORE and the cleared photo back to AFTER.
sub(
    '              <div class="comparison-layer after">\n'
    '                <img src="/assets/img/work/work-overgrowth-after.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Cleared bed with fresh mulch and a retaining wall after overgrowth removal">',
    '              <div class="comparison-layer after">\n'
    '                <img src="/assets/img/work/work-overgrowth-before.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Cleared bed with fresh mulch and a retaining wall after overgrowth removal">',
)
sub(
    '              <div class="comparison-layer before">\n'
    '                <img src="/assets/img/work/work-overgrowth-before.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Overgrown bed with tall weeds beside a house before overgrowth removal">',
    '              <div class="comparison-layer before">\n'
    '                <img src="/assets/img/work/work-overgrowth-after.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Overgrown bed with tall weeds beside a house before overgrowth removal">',
)

open(path, "w", encoding="utf-8", newline="").write(html)
print("index.html updated:", len(html), "bytes")
