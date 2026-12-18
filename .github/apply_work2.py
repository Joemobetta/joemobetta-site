import io
import os
import sys
import urllib.request

from PIL import Image, ImageOps

ITEMS = [
    (
        "work-shrub-trimming-walkway-before.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/dfqh3yuhpktp.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T015657Z&X-Amz-Expires=3600&X-Amz-Signature=d040a878bdb276eb9e6c83aa45f6212f8033ac9eafc1772d8c927d302b273974&X-Amz-SignedHeaders=host&x-id=GetObject",
    ),
    (
        "work-shrub-trimming-walkway-after.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/240i3l48vg00.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T015657Z&X-Amz-Expires=3600&X-Amz-Signature=66de82933c8e1a657e5f9df05eb0e1c9924aa109cafa5a55c2fc3b370d62fc7f&X-Amz-SignedHeaders=host&x-id=GetObject",
    ),
    (
        "work-lawn-care-stripes.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/ckrwdrh64el8.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T015657Z&X-Amz-Expires=3600&X-Amz-Signature=63b0d1e2512d68f3dff3f72108a68e355eb9b4dfc49d99f86c15db668de3d85f&X-Amz-SignedHeaders=host&x-id=GetObject",
    ),
    (
        "work-landscaping-patio.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/uak0lb2ngvas.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T015657Z&X-Amz-Expires=3600&X-Amz-Signature=77f085b62da5b02748c9661687e95c452bb298895630ab8b04872231443781ef&X-Amz-SignedHeaders=host&x-id=GetObject",
    ),
    (
        "work-shrub-trimming-brick-home.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/alvenscx3rt8.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T015657Z&X-Amz-Expires=3600&X-Amz-Signature=39ec20cd5bd0b6859b9640db0084680aa61a67e4031580e9a6a9f24aad3e8fbd&X-Amz-SignedHeaders=host&x-id=GetObject",
    ),
    (
        "work-house-washing-clean-side.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/npgeq6dcgvi5.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T015657Z&X-Amz-Expires=3600&X-Amz-Signature=6c7f120523f73fcc06c781b5e22c55bf8db343c50b02b5b4bc65e75b88cc577a&X-Amz-SignedHeaders=host&x-id=GetObject",
    ),
]

for name, url in ITEMS:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    data = urllib.request.urlopen(req, timeout=180).read()
    im = Image.open(io.BytesIO(data))
    im = ImageOps.exif_transpose(im)
    w, h = im.size
    if w >= h:
        nw, nh = 1000, round(h * 1000 / w)
    else:
        nw, nh = round(w * 1000 / h), 1000
    im = im.resize((nw, nh), Image.LANCZOS)
    out = f"public/assets/img/work/{name}"
    im.save(out, "WEBP", quality=76, method=6)
    print(name, (nw, nh), os.path.getsize(out))

path = "public/index.html"
html = open(path, encoding="utf-8").read()
anchor = """            <h3>Hedge and shrub trimming</h3>
          </article>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="reviews-heading">"""
if html.count(anchor) != 1:
    sys.exit(f"anchor count {html.count(anchor)}")

new_cards = """          <article class="work-card">
            <button class="work-toggle" type="button" aria-pressed="false">
              <span class="work-photo work-photo--before">
                <img src="/assets/img/work/work-shrub-trimming-walkway-before.webp" width="750" height="1000" loading="lazy" decoding="async" alt="Overgrown tall shrubs along a front walkway before hedge and shrub trimming">
                <span class="work-label">Before</span>
              </span>
              <span class="work-photo work-photo--after">
                <img src="/assets/img/work/work-shrub-trimming-walkway-after.webp" width="750" height="1000" loading="lazy" decoding="async" alt="Trimmed rounded shrubs along a front walkway after hedge and shrub trimming">
                <span class="work-label">After</span>
              </span>
              <span class="work-hint" aria-hidden="true">Tap to see after</span>
            </button>
            <h3>Hedge and shrub trimming</h3>
          </article>
          <article class="work-card">
            <div class="work-photo">
              <img src="/assets/img/work/work-lawn-care-stripes.webp" width="1000" height="750" loading="lazy" decoding="async" alt="Freshly mowed lawn with clean mowing stripes in front of a two-story house">
            </div>
            <h3>Lawn care</h3>
          </article>
          <article class="work-card">
            <div class="work-photo">
              <img src="/assets/img/work/work-landscaping-patio.webp" width="1000" height="750" loading="lazy" decoding="async" alt="Back patio with blue chairs, a fire pit and a trimmed landscaped bed">
            </div>
            <h3>Landscaping</h3>
          </article>
          <article class="work-card">
            <div class="work-photo">
              <img src="/assets/img/work/work-shrub-trimming-brick-home.webp" width="750" height="1000" loading="lazy" decoding="async" alt="Trimmed round shrubs in a gravel bed in front of a brick home">
            </div>
            <h3>Hedge and shrub trimming</h3>
          </article>
          <article class="work-card">
            <div class="work-photo">
              <img src="/assets/img/work/work-house-washing-clean-side.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Clean cream siding on the long side of a mobile home after house washing">
            </div>
            <h3>House washing</h3>
          </article>
"""

replacement = """            <h3>Hedge and shrub trimming</h3>
          </article>
""" + new_cards + """        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="reviews-heading">"""
html = html.replace(anchor, replacement, 1)
open(path, "w", encoding="utf-8").write(html)
print("cards:", html.count('class="work-card"'), "toggles:", html.count('class="work-toggle"'))
