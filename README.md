# joemobetta-site

Static website for **JoeGetta MoBetta LLC** — lawn care, landscaping, and home services in Greater Kansas City.

- Live domain (after cutover): https://joemobetta.com
- Cloudflare Pages project: `joemobetta-site`
- Stack: plain HTML, CSS, and one small JS file. No build step, no external fonts, no libraries.

## Structure

```
public/
  index.html        Home
  services.html     Services  (/services)
  reviews.html      Reviews   (/reviews)
  request.html      Contact / Request (/request — old URL kept)
  porchlight.html   Porchlight notice (/porchlight — links to https://porchlight.fun)
  404.html          Not found page
  _headers          Cloudflare Pages security + cache headers
  _redirects        Old ZenBusiness/Duda URLs -> closest new page (301)
  robots.txt
  sitemap.xml
  assets/css/styles.css
  assets/js/main.js   Contact form (mailto fallback)
  assets/img/mark.svg
  assets/img/og-cover.png
```

## Local preview

```bash
python3 -m http.server 8080 --directory public
```

Open http://localhost:8080. Cloudflare Pages features (`_redirects`, `_headers`, clean URLs like `/request`) work only on Cloudflare, not with the simple local server. Locally use `/request.html`, `/services.html`, and so on.

## Deploy on Cloudflare Pages

1. Cloudflare dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Connect to Git**.
2. Pick `Joemobetta/joemobetta-site`, branch `main`.
3. Framework preset: **None**. Build command: leave empty. Build output directory: `public`.
4. Save and deploy. The Pages URL will be `https://joemobetta-site.pages.dev`.
5. Add custom domains `joemobetta.com` and `www.joemobetta.com` to the Pages project, after the domain is active on Cloudflare.

## Domain cutover (Joseph does this at ZenBusiness)

1. In Cloudflare, add the domain `joemobetta.com` (zone).
2. Cloudflare gives two nameservers.
3. At ZenBusiness, replace the current nameservers for `joemobetta.com` with the Cloudflare ones.
4. Wait for the zone to become active, then add `joemobetta.com` (and `www`) as custom domains on the Pages project.

DNS is not changed by this repo.

## Editing

- Phone: `816-955-1803` (`tel:+18169551803`)
- Reviews shown: `5.0 Google rating, 41 five-star reviews`
- Services shown: lawn care and leaf removal, gutter cleaning and window cleaning, pressure washing, house washing and roof washing, gutter guard install, overgrowth removal, junk and debris removal, moving and junking
- Email: `joseph@joemobetta.com`
- Google reviews link: https://maps.app.goo.gl/TGvnXqghuDBMnXv17
- Real job photos: replace the three `.photo-slot` figures in `public/services.html` (see the HTML comments). Add the image files under `public/assets/img/`.

## Contact form

The form on `/request` builds a pre-filled email to `joseph@joemobetta.com` and opens the visitor's email app (mailto). No API key or paid service is needed. Phone and email are shown next to the form as a fallback.
