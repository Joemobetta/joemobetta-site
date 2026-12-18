import sys

idx_path = "public/index.html"
html = open(idx_path, encoding="utf-8").read()

old_about = """    <section class="section section-tint" aria-labelledby="about-heading">
      <div class="wrap split">
        <div>
          <p class="eyebrow">About JoeGetta MoBetta</p>
          <h2 id="about-heading">Local, hands-on, and easy to work with</h2>
          <p>JoeGetta MoBetta LLC is based in Gladstone, MO and serves homeowners and property managers across the Northland, North Kansas City, and Greater Kansas City. Owner Joseph Goree does the work himself, so you know who is coming to your property and who to call with a question.</p>
          <p>From lawn care and leaf removal to gutter cleaning, pressure washing, overgrowth removal, and hauling, the goal is simple: show up when promised, communicate clearly, and leave the property looking sharp.</p>
          <ul class="checklist">
            <li>Owner-operated by Joseph Goree</li>
            <li>Residential and commercial outdoor upkeep</li>
            <li>Flexible scheduling and free estimates</li>
            <li>Serving Gladstone, MO, the Northland, North Kansas City, and nearby communities</li>
          </ul>
        </div>
        <div class="panel">
          <h3>Serving Gladstone, MO &amp; the Northland</h3>
          <p>Gladstone, MO, the Northland, North Kansas City, and nearby communities in the metro.</p>
          <h3>Hours</h3>
          <p>
            Mon, Tue, Thu, Fri: 9 AM–5 PM<br>
            Wed: 8 AM–9 PM<br>
            Sat: 10 AM–8:30 PM<br>
            Sun: Closed
          </p>
          <h3>Talk to Joseph</h3>
          <p>
            <a href="tel:+18169551803">816-955-1803</a> (call or text)<br>
            <a href="mailto:joseph@joemobetta.com">joseph@joemobetta.com</a>
          </p>
          <p><a class="btn btn-outline" href="/request">Send a service request</a></p>
        </div>
      </div>
    </section>"""

new_about = """    <section class="section section-tint" aria-labelledby="about-heading">
      <div class="wrap">
        <div class="about-inner">
          <div class="section-head center">
            <p class="eyebrow">About JoeGetta MoBetta</p>
            <h2 id="about-heading">Built on relationships, not just a quick sale</h2>
          </div>
          <div class="about-copy">
            <p>JoeGetta MoBetta LLC is Joseph Goree. He is based in Gladstone, MO and takes care of lawns and homes for customers across the Northland, North Kansas City, and Greater Kansas City.</p>
            <p>To Joseph, a good business is built on strong relationships. He cares about his customers, learns what they want for their property, and works to earn their trust. That means he answers the phone himself, shows up when he says he will, and leaves the place looking sharp.</p>
            <p>You talk to Joseph. Joseph does the work. If you have a question or want a free estimate, call or text <a href="tel:+18169551803">816-955-1803</a>.</p>
          </div>
          <div class="panel about-info">
            <h3>Serving Gladstone, MO &amp; the Northland</h3>
            <p>Gladstone, MO, the Northland, North Kansas City, and nearby communities in the metro.</p>
            <h3>Hours</h3>
            <p>
              Mon, Tue, Thu, Fri: 9 AM–5 PM<br>
              Wed: 8 AM–9 PM<br>
              Sat: 10 AM–8:30 PM<br>
              Sun: Closed
            </p>
            <h3>Talk to Joseph</h3>
            <p>
              <a href="tel:+18169551803">816-955-1803</a> (call or text)<br>
              <a href="mailto:joseph@joemobetta.com">joseph@joemobetta.com</a>
            </p>
            <p><a class="btn btn-outline" href="/request">Send a service request</a></p>
          </div>
        </div>
      </div>
    </section>"""

if html.count(old_about) != 1:
    sys.exit(f"about anchor count {html.count(old_about)}")
html = html.replace(old_about, new_about, 1)

old_css_link = '<link rel="stylesheet" href="/assets/css/styles.css?v=2">'
new_css_link = '<link rel="stylesheet" href="/assets/css/styles.css?v=3">'
if html.count(old_css_link) != 1:
    sys.exit(f"css link count {html.count(old_css_link)}")
html = html.replace(old_css_link, new_css_link, 1)
open(idx_path, "w", encoding="utf-8").write(html)

css_path = "public/assets/css/styles.css"
css = open(css_path, encoding="utf-8").read()
anchor = ".panel h3 { margin-bottom: 0.7rem; }\n"
rules = """
/* About (home page) */

.about-inner {
  max-width: 840px;
  margin: 0 auto;
  text-align: center;
}
.about-copy {
  max-width: 64ch;
  margin: 0 auto 2rem;
}
.about-copy p:last-child { margin-bottom: 0; }
.about-info {
  max-width: 34rem;
  margin: 0 auto;
  text-align: center;
}
"""
if ".about-inner" in css:
    sys.exit("about css already present")
if css.count(anchor) != 1:
    sys.exit(f"css anchor count {css.count(anchor)}")
css = css.replace(anchor, anchor + rules, 1)
open(css_path, "w", encoding="utf-8").write(css)
print("about h2 present:", "Built on relationships, not just a quick sale" in html, "css v3:", "styles.css?v=3" in html, "about rules:", ".about-inner" in css)
