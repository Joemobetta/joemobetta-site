# joemobetta-site

Static website for **JoeGetta MoBetta LLC** — lawn care, landscaping, and home services in Greater Kansas City.

- Live domain (after cutover): https://joemobetta.com
- Cloudflare Pages project: `joemobetta-site`
- Stack: plain HTML and CSS, a small request-form JS file, a separate admin JS file, and one Cloudflare Pages Function (`/api/lead`). No build step and no external fonts. Public pages load only local files; the private `/admin` page loads the Supabase JS client from a pinned CDN file with an integrity hash.

## Structure

```
public/
  index.html        Home
  services.html     Services  (/services)
  reviews.html      Reviews   (/reviews)
  request.html      Contact / Request (/request — old URL kept)
  porchlight.html   Porchlight notice (/porchlight — links to https://porchlight.fun)
  projects.html     Projects (/projects — noindex, not in sitemap)
  404.html          Not found page
  admin.html        Private admin sign-in + chat + leads + tools (/admin — noindex, not in sitemap)
  _headers          Cloudflare Pages security + cache headers
  _redirects        Old ZenBusiness/Duda URLs -> closest new page (301)
  robots.txt
  sitemap.xml
  assets/css/styles.css
  assets/css/sticky-story.css Home sticky story styles
  assets/css/orbit-badges.css Home Orbit Badges styles (adapted from MoBetta Effects effects/orbit-badges)
  assets/css/leads.css        Request form styles (request page only)
  assets/css/admin.css        Admin-only styles
  assets/js/sticky-story.js   Home sticky story motion
  assets/js/orbit-badges.js   Home Orbit Badges motion (from MoBetta Effects effects/orbit-badges)
  assets/js/main.js   Old mailto form script (no longer loaded by /request)
  assets/js/request-form.js   Request form (posts to /api/lead, photo resizing)
  assets/js/admin.js          Admin UI (sign-in, live chat, leads, accounts panel, Tools tab)
  assets/js/admin-config.js   Public Supabase URL + public anon key
  tools/payroll/              Solo Paycheck files for the admin Tools tab (copied from mobetta-tools)
  tools/invoicing/            Invoice & estimate maker files for the admin Tools tab (copied from mobetta-tools)
  assets/img/mark.svg
  assets/img/og-cover.png
functions/
  api/lead.js       Cloudflare Pages Function: saves leads, uploads photos, emails Joseph
supabase/
  admin-chat.sql    Database tables, RLS, storage bucket, RPCs for the admin area
  leads.sql         Leads table, RLS, photo bucket, RPCs for /request
```

## Local preview

```bash
python3 -m http.server 8080 --directory public
```

Open http://localhost:8080. Cloudflare Pages features (`_redirects`, `_headers`, clean URLs like `/request`) work only on Cloudflare, not with the simple local server. Locally use `/request.html`, `/services.html`, and so on.

## Projects page (/projects)

A small public projects page for visitors, linked from the **Projects** link in the footer of every page. It lists **MoBetta Effects** (`https://mobetta-effects.pages.dev`) and **Porchlight** (`https://porchlight.fun`).

The page is kept out of Google search so it does not compete with the lawn care and home services pages: `public/projects.html` has `<meta name="robots" content="noindex, nofollow">`, `_headers` sends `X-Robots-Tag: noindex, nofollow` for `/projects*`, and `/projects` is not in `sitemap.xml`. External links on the page also use `rel="noopener nofollow"`.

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

## Admin area (/admin)

A private area for Joseph (`joseph@joemobetta.com`) and the agents he creates. Backend: **Supabase** (project `snkmrmjqdkwkqkexhuvf`) for password-hashed sign-in, Postgres + Row Level Security, Realtime and private Storage. No Cloudflare bindings are needed. The public site stays static.

- Footer has a small **Admin** link to `/admin` on every page.
- Before sign-in, `/admin` shows only the email + password form. The page is `noindex, nofollow` (meta tag plus `X-Robots-Tag`) and is not in `sitemap.xml`.
- Only accounts in `public.jm_accounts` can read or post. Joseph's account is the only owner: only `joseph@joemobetta.com` can add, disable, or remove accounts. Other accounts (agents, or admins Joseph creates) can chat but cannot manage accounts.
- Admin accounts (`role = admin`) also see a **Leads** tab in `/admin`. It lists every saved request from `/request`, newest first, with call, text, and email buttons and the visitor's photo. Agents (`role = agent`) do not see the tab, and Row Level Security blocks them from reading leads or lead photos.
- Every signed-in account also sees a **Tools** tab (`/admin#tools`): **Payroll** (Solo Paycheck), **Invoices**, and **Estimates**. The tool files are copied from the public repo `Joemobetta/mobetta-tools` (commit `99c71b5`) into `public/tools/payroll/` and `public/tools/invoicing/`; the calculation logic is unchanged. The payroll app's few inline `style` attributes were moved into classes in its `styles.css` so the admin CSP (`style-src 'self'`) works without `unsafe-inline`. No standalone `index.html`, manifest, or service worker files are copied, and the scripts load only after sign-in, so the tools can only be reached through the login-gated admin page. Tool data is saved on the device in `localStorage` under `jm_admin_payroll_v1`, `jm_admin_business`, `jm_admin_documents`, and `jm_admin_counters`, apart from the standalone apps. Print / Save as PDF uses each tool's own print sheet on `<body>` (`#printArea` for pay stubs, `#jm-print-root` for invoices and estimates). `/tools/*` sends `X-Robots-Tag: noindex, nofollow`, and the tools page stays under `/admin`, which is not listed in `robots.txt` (so crawlers can read its noindex tag).
- Chat is one shared room. Messages show sender name, role and time. "Code / bulk text" messages show in a scrollable code block with a Copy button. Images keep their original bytes (no resizing or compression), show as thumbnails, open full size, and have a Download button. New messages arrive through Supabase Realtime, with a 2.5-second poll as a fallback.
- Storage bucket `jm-admin-chat` is private. Access is limited by Storage RLS to active accounts; signed URLs are short-lived.
- The browser only has the Supabase project URL and the **public anon key** (`public/assets/js/admin-config.js`). Row Level Security and server-side RPC checks enforce every rule. Never put a `service_role` or secret key in this repo.
- `/admin` loads the Supabase JS client from jsDelivr (pinned v2.120.1, SHA-384 integrity checked). The admin CSP in `_headers` allows only `self`, that script, and the Supabase project for connections and images.

### What is already done

- `supabase/admin-chat.sql` was applied to the Supabase project: tables `jm_accounts`, `jm_messages`, `jm_attachments`; RLS policies; private bucket `jm-admin-chat` + storage policies; RPCs `jm_me`, `jm_post_message`, `jm_admin_create_account`, `jm_admin_set_account_active`, `jm_admin_delete_account`; Realtime publication for `jm_messages` and `jm_attachments`.
- Joseph's existing Supabase Auth user (`joseph@joemobetta.com`) is seeded as the admin/owner in `jm_accounts`.

### Leads (`/request`)

- The form on `/request` sends to the Cloudflare Pages Function `functions/api/lead.js` (`POST /api/lead`) on the same domain. No mailto step.
- Each lead is saved in Supabase table `public.jm_leads` through the `jm_submit_lead` RPC (validated on the server, basic spam trap in the function, simple limits per IP and duplicate guard per phone). An optional photo is resized in the browser, stored in the private bucket `jm-lead-photos`, and attached to the lead. Only active admins can read leads or view photos.
- Lead alerts by email use **Cloudflare Email Service** (free on the Workers Free plan for email to your own verified address). The function calls the Email Sending REST API and also attaches the visitor's photo when there is one.
- Until the email settings below are done, the form still saves every lead and the Leads tab shows them. The page never asks the visitor to email.

### Email alerts setup (one-time, Joseph)

1. **Verify the inbox:** Cloudflare dashboard -> **Compute** -> **Email Service** -> **Email Routing** -> **Destination Addresses** -> add `joseph@joemobetta.com` and click the link in the Cloudflare email to verify it.
2. **Onboard the sending domain:** **Email Service** -> **Email Sending** -> **Onboard Domain** -> `joemobetta.com`. Cloudflare adds the DNS records for sending (`cf-bounce.joemobetta.com`, DKIM, DMARC). This does not change the root mail records.
3. **Create the API token:** **My Profile** -> **API Tokens** -> **Create Token** -> custom token with one permission: **Account** -> **Email Sending** -> **Edit**, limited to the account that holds `joemobetta.com`.
4. **Add the token to Pages:** Cloudflare dashboard -> **Workers & Pages** -> **joemobetta-site** -> **Settings** -> **Variables and Secrets** -> add `CF_EMAIL_TOKEN` as a **Secret** for Production (and Preview if wanted). Optional variables: `LEAD_FROM_EMAIL` (default `leads@joemobetta.com`), `LEAD_TO_EMAIL` (default `joseph@joemobetta.com`), `CF_ACCOUNT_ID` (defaults to the joemobetta.com account).
5. **Redeploy** the Pages project (or push any commit) so the Function picks up the new variable. New leads then email Joseph and also appear in the Leads tab.

`supabase/leads.sql` was applied to the Supabase project as migration `jm_leads_request_form` (table `jm_leads`, private bucket `jm-lead-photos`, RPCs `jm_submit_lead`, `jm_attach_lead_photo`, `jm_set_lead_notify`, Storage policies, RLS select for active admins).

### Dashboard steps for Joseph

1. **Sign-up setting (optional; check Porchlight first):** This Supabase project also holds other tables (Porchlight). In Supabase dashboard -> project `snkmrmjqdkwkqkexhuvf` -> **Authentication** -> **Sign In / Providers** -> **Email**, leave **Allow new users to sign up** ON if Porchlight still needs public sign-up. Admin chat stays private either way: a new sign-up has no `jm_accounts` row and is denied all chat data, messages, images, and RPCs by Row Level Security. Turn sign-up OFF only if nothing else on this project uses it.
2. **Sign in once:** Open `https://joemobetta-site.pages.dev/admin` (later `https://joemobetta.com/admin`) and sign in with `joseph@joemobetta.com` and the password that already belongs to that Supabase account. If the password is unknown, reset it in **Authentication** -> **Users** -> `joseph@joemobetta.com` -> **Reset password** (or update the password there), then sign in. Do not paste passwords or keys into chat or code.
3. **Add accounts from the console:** After sign-in, the **Accounts** panel is visible only to Joseph. Use **Add account** (name, email, temporary password 8+ characters, role Agent or Admin). Share the email and password with the agent directly. **Disable** blocks sign-in and cuts off access immediately; **Remove** deletes the login (past messages stay with the saved sender name).
4. **Optional — larger image uploads:** The bucket `jm-admin-chat` already exists (private). If agents need files bigger than the project upload limit (default 50 MB), raise the limit in **Project Settings** -> **Storage** -> **Upload limit**. Files are stored as-is; no resizing or compression.
5. **No SQL rerun needed.** `supabase/admin-chat.sql` is in the repo for reference or for another project. If an agent forgets a password, reset it in **Authentication** -> **Users**, or remove and re-add the account from the console.

Cloudflare Pages deploys automatically from `main`. No Cloudflare environment variables, bindings, or secrets are needed for this admin area. The only optional secret is `CF_EMAIL_TOKEN`, which turns on lead alert emails for `/request`.

## Editing

- Phone: `816-955-1803` (`tel:+18169551803`)
- Reviews shown: `5.0 Google rating, 36 five-star reviews`
- Services shown: lawn care and leaf removal, gutter cleaning and window cleaning, pressure washing, house washing and roof washing, gutter guard install, overgrowth removal, junk and debris removal, moving and junking
- Email: `joseph@joemobetta.com`
- Google reviews link: https://maps.app.goo.gl/TGvnXqghuDBMnXv17
- Real job photos: replace the three `.photo-slot` figures in `public/services.html` (see the HTML comments). Add the image files under `public/assets/img/`.

## Contact form

The form on `/request` sends in the page to `/api/lead` (Cloudflare Pages Function). It asks for name, phone, optional email, address or neighborhood, details, one or more services (lawn care, leaf removal, overgrowth removal, gutter cleaning, gutter guard installation, pressure washing, house washing, roof washing, window cleaning, hedge and shrub trimming, moving, junking, painting, Mobetta Digital, or not sure yet), timing, and an optional photo. Every valid request is saved in Supabase first, then Joseph is emailed. The visitor sees a clear success message and the call or text option (`816-955-1803`) stays visible. `assets/js/main.js` is the old mailto script and is no longer loaded by `/request`.

## SEO and conversion audit batch (local branch, not pushed or deployed)

### New pages
- Nine service pages live under `public/services/`: `lawn-mowing`, `leaf-removal`, `gutter-cleaning`, `gutter-guards`, `window-cleaning`, `pressure-washing`, `overgrowth-removal`, `junk-removal`, and `moving`. `/services` is the overview.
- Three draft area pages are under `public/areas/`: `gladstone`, `north-kansas-city`, and `liberty`. They are `noindex, nofollow`, are not linked from public pages, and are not in the sitemap. Publish an area page only after Joseph confirms real jobs and photos there.
- No blog, booking tool, chat widget, stock hero, or painting service page was added.

### Phone
- The public site and schema use **816-955-1803** as the only number.
- The number `(660) 620-4877` was reported in an Instagram post. A public web check on 2026-12-31 also found it on: the old Webador site `joegettamobetta.com` (phone link `tel:+1660-620-4877`), a DLM Property Management directory listing, a LocalProBook gutter listing, and the Yelp listing for "Joseph Goree's 0neshop". None of these are in this repository and none were edited. Joseph must update each profile he controls.

### Review count and dates
- The visible copy and schema show **36** Google reviews. Review dates come from the existing review schema.
- When the Google count changes, update all visible counts, the homepage `reviewCount`, the reviews page `reviewCount`, and the README together.
- The reviews page has a direct Google write-review link built from the existing Google Business Profile place ID.
- Donna Weese's review mentions painting. Joseph confirmed that painting is offered for the right price, and he takes all estimates seriously. No painting service page was added. The homepage FAQ and the request form include painting.

### Insurance wording
- Joseph confirmed: "Insured for lawn care and overgrowth removal."
- The sentence "JoeGetta MoBetta is insured for lawn care and overgrowth removal, including commercial lawn care." appears only on `public/services/lawn-mowing.html` and `public/services/overgrowth-removal.html`.
- No other service page makes an insurance or licence claim. The old insurance/licence placeholder was removed from the pressure-washing page.

### Joseph's confirmed facts
- Lawn mowing starts at $80, and smaller yards may cost less. Every quote is free. Shown on `public/services/lawn-mowing.html` and in the homepage FAQ.
- Lawn care includes mowing, edging, and blowing clippings off the walkway, road, and driveway. Used on the lawn mowing page, the home FAQ, and service cards.
- Moving: nothing is off the table for the right place, and Joseph takes all jobs for estimates.
- Junk removal and property cleanouts: nothing is off the table, and Joseph takes all jobs for estimates.
- Painting: offered for the right price, and Joseph takes all estimates seriously.
- Soft washing is not offered. Pressure washing, house washing, and roof washing are listed; no soft washing claim appears.
- Every job photo is in the Kansas City metro. Used in the photo captions and section intros.

### Placeholders Joseph must fill before launch
- A real photo of Joseph: homepage `.photo-slot--joseph` block.
- Real jobs, photos, and one local sentence for each area page.
- Matched same-angle photos where a placeholder appears.

### Before and after photo slots
Each service page has a Before and after section. The overgrowth removal page uses the three existing matched pairs. The gutter cleaning page uses the existing gutter slider with Before and After labels. The other seven pages show a photo slot. Add the pair to `public/assets/img/work/` and replace the slot with a `.comparison-slider` like the home page:
- Lawn mowing: `work-lawn-mowing-before.webp`, `work-lawn-mowing-after.webp`
- Leaf removal: `work-leaf-removal-before.webp`, `work-leaf-removal-after.webp`
- Gutter guards: `work-gutter-guards-before.webp`, `work-gutter-guards-after.webp`
- Window cleaning: `work-window-cleaning-before.webp`, `work-window-cleaning-after.webp`
- Pressure washing: `work-pressure-washing-before.webp`, `work-pressure-washing-after.webp`
- Junk removal: `work-junk-removal-before.webp`, `work-junk-removal-after.webp`
- Moving: `work-moving-before.webp`, `work-moving-after.webp`
- Mobetta Digital: `work-mobetta-digital-before.webp`, `work-mobetta-digital-after.webp`

Use the same spot and angle for each before and after photo, in the Kansas City metro. Landscape or square, at least 1000 px on the long side, same size for both photos.

### Form and lead handling
- Address or neighborhood is now required in the page, `request-form-v2.js`, and `/api/lead`.
- Preferred contact (Call or Text) is saved at the top of the lead's details, so it appears in the Leads tab and the email alert. No database change is needed for that field.
- `supabase/leads.sql` also contains the required-location check, but that SQL was **not applied**.
- The phone-only sticky call bar appears on public pages. Admin and tools pages are unchanged.

### Mobetta Digital pages and demo hub
- Service page: `public/mobetta-digital/index.html` (URLs `/mobetta-digital/` and `/mobetta-digital`). Moved from `/services/mobetta-digital` on 2027-01-02.
- Hub page: `public/mobetta-digital/demo/index.html` (URLs `/mobetta-digital/demo/` and `/mobetta-digital/demo`). It has a demo menu (select plus Open demo button), five cards, and links back to `/mobetta-digital/` and `/request`. It is listed in `sitemap.xml` and linked from the service page.
- Old URLs redirect with 301 in `public/_redirects`: `/services/mobetta-digital` to `/mobetta-digital/`, and `/services/mobetta-digital/*` to `/mobetta-digital/:splat`.
- Menu script: `public/assets/js/demo-menu.js`. Hub styles: `public/assets/css/demo-hub.css`.
- Each demo folder holds a real build and its `index.html` has `noindex, nofollow`. No demo page is in `sitemap.xml`:
  - `public/mobetta-digital/demo/home-booking/` — Home service booking (Mobetta Home). A built React app: `index.html`, `favicon.svg`, `images/`, and `assets/` (one JS bundle, one CSS file, fonts). The demo location is the neutral "Springfield" (no state), edited in `index.html` and the JS bundle at Joseph's request. Sample-order phone numbers still use the 816 area code.
  - `public/mobetta-digital/demo/laundry-booking/` — Laundry pickup and delivery booking (FreshFold), updated build. `index.html` plus `assets/` (scripts, styles, fonts, image). Location is the neutral "Springfield" (no state). No inline styles or scripts, so the site CSP blocks nothing; the three "How it works" cards reveal one by one (staggered with CSS classes).
  - `public/mobetta-digital/demo/website-builder/` — Small-business website builder (Mobetta Site Builder). `index.html`, `css/` (`builder.css`, `mobetta-effects.css`, `site.css`), `js/` (`renderer.js`, `builder.js`, `effects.js`, `preview.js`, `site-today.js`), `examples/` (four example sites), and `preview.html`. No inline styles or scripts: the live preview is a same-origin `preview.html` frame that loads `css/site.css` and receives the generated page markup from `builder.js`; the four example pages link `../css/site.css` and `../js/site-today.js`. The site CSP names `frame-src 'self'` (same-origin frames only), and only the preview path itself allows same-origin framing (`frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`); the rest of the site stays `frame-ancestors 'none'`. Demo files send `Cache-Control: max-age=0, must-revalidate`, and changed scripts and styles carry a `?v=2` query, so updates show at once. The Download HTML button still produces a single standalone file with its CSS inside, which runs on the visitor's device, not under the site CSP.
  - `public/mobetta-digital/demo/ai-visibility/` — AI visibility check (Mobetta AI Visibility Check). `index.html`, `app.js`, `styles.css`, `mobetta-effects.js`, `mobetta-effects.css`. Location is the neutral "Springfield" (no state) in the footer, the city placeholder, and the sample-business button; no inline styles or scripts.
  - `public/mobetta-digital/demo/puzzle-game/` — Sorting puzzle mobile game (Posy Pegs). `index.html`, `src/`, `styles.css`, `sw.js`, `manifest.webmanifest`, `icons/`, `fonts/`, `assets/`, `screenshots/`. Styles are set from script, so the site CSP blocks nothing. Service worker cache version is `posy-pegs-v3`.
- To wire in a real demo build: replace that folder's `index.html` with the build's main HTML file, and copy the build's other files (scripts, CSS, images) into the same folder. Do not put demo files in `public/assets/`. Inside a demo, use relative paths (for example `./app.js`). The site CSP allows only local scripts and styles, so a demo must not load CDN files or use inline scripts or inline styles. Keep `<meta name="robots" content="noindex, nofollow">` in a demo page unless Joseph wants that demo indexed; demo pages are not in `sitemap.xml`.

### Local checks
- The site still uses plain HTML and CSS, system fonts, and the existing forest/cream/gold colours.
- A new share image, `public/assets/img/og-cover-job.jpg`, is 1200 × 630 and uses a real job photo.
