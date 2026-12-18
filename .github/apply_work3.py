import io
import os
import sys
import urllib.request

from PIL import Image, ImageOps

ITEMS = [
    (
        "work-house-washing-clean-corner.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/h5hckg5n8x0s.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T020324Z&X-Amz-Expires=3600&X-Amz-Signature=8ca0f67e49f62ef90dec3aa25435bea9e80fa96fb952b32b7a25208d76589514&X-Amz-SignedHeaders=host&x-id=GetObject",
    ),
    (
        "work-gutter-cleaning-leaves.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/pm3yb6378ug3.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T020324Z&X-Amz-Expires=3600&X-Amz-Signature=8451a7267a2c6c77ed5b3b0213bf27e11d4de5cf4fb9c063df3265cf154c109d&X-Amz-SignedHeaders=host&x-id=GetObject",
    ),
    (
        "work-gutter-cleaning-clean.webp",
        "https://temp.4d4f16c61d89ec64e760039c4ec50717.r2.cloudflarestorage.com/project_scope/ok_bkBnOA7zWt4E/pr_HH0KLGeox_X0/files/45ficwgpv7f2.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Content-Sha256=UNSIGNED-PAYLOAD&X-Amz-Credential=7685aa30fee07632b83ea58979a398d0%2F20261218%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261218T020324Z&X-Amz-Expires=3600&X-Amz-Signature=410d90b8ba5bd62acb8ca0fc4da78358cc0d5570fc8e3eedbf771f7665b442c5&X-Amz-SignedHeaders=host&x-id=GetObject",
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
anchor = """            <h3>House washing</h3>
          </article>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="reviews-heading">"""
if html.count(anchor) != 1:
    sys.exit(f"anchor count {html.count(anchor)}")

new_cards = """          <article class="work-card">
            <div class="work-photo">
              <img src="/assets/img/work/work-house-washing-clean-corner.webp" width="1000" height="1000" loading="lazy" decoding="async" alt="Clean cream end wall of a mobile home after house washing">
            </div>
            <h3>House washing</h3>
          </article>
          <article class="work-card">
            <div class="work-photo">
              <img src="/assets/img/work/work-gutter-cleaning-leaves.webp" width="750" height="1000" loading="lazy" decoding="async" alt="Roof gutter full of leaves under a tree before gutter cleaning">
            </div>
            <h3>Gutter cleaning</h3>
          </article>
          <article class="work-card">
            <div class="work-photo">
              <img src="/assets/img/work/work-gutter-cleaning-clean.webp" width="750" height="1000" loading="lazy" decoding="async" alt="Clean white gutter above a porch after gutter cleaning">
            </div>
            <h3>Gutter cleaning</h3>
          </article>
"""

replacement = """            <h3>House washing</h3>
          </article>
""" + new_cards + """        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="reviews-heading">"""
html = html.replace(anchor, replacement, 1)
open(path, "w", encoding="utf-8").write(html)
print("cards:", html.count('class="work-card"'), "toggles:", html.count('class="work-toggle"'))
