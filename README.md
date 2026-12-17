# joemobetta-site

Static website for **JoeGetta MoBetta LLC** — lawn care, landscaping, and home services in Greater Kansas City.

- Live domain (after cutover): https://joemobetta.com
- Cloudflare Pages project: `joemobetta-site`
- Stack: plain HTML and CSS, a small contact-form JS file, and a separate admin JS file. No build step and no external fonts. Public pages load only local files; the private `/admin` page loads the Supabase JS client from a pinned CDN file with an integrity hash.

## Structure

```
public/
  index.html        Home
  services.html     Services  (/services)
  reviews.html      Reviews   (/reviews)
  request.html      Contact / Request (/request — old URL kept)
  porchlight.html   Porchlight notice (/porchlight — links to https://porchlight.fun)
  404.html          Not found page
  admin.html        Private admin sign-in + chat (/admin — noindex, not in sitemap)
  _headers          Cloudflare Pages security + cache headers
  _redirects        Old ZenBusiness/Duda URLs -> closest new page (301)
  robots.txt
  sitemap.xml
  assets/css/styles.css
  assets/css/admin.css        Admin-only styles
  assets/js/main.js   Contact form (mailto fallback)
  assets/js/admin.js          Admin UI (sign-in, live chat, accounts panel)
  assets/js/admin-config.js   Public Supabase URL + public anon key
  assets/img/mark.svg
  assets/img/og-cover.png
supabase/
  admin-chat.sql    Database tables, RLS, storage bucket, RPCs for the admin area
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

## Admin area (/admin)

A private area for Joseph (`joseph@joemobetta.com`) and the agents he creates. Backend: **Supabase** (project `snkmrmjqdkwkqkexhuvf`) for password-hashed sign-in, Postgres + Row Level Security, Realtime and private Storage. No Cloudflare bindings are needed. The public site stays static.

- Footer has a small **Admin** link to `/admin` on every page.
- Before sign-in, `/admin` shows only the email + password form. The page is `noindex, nofollow` (meta tag plus `X-Robots-Tag`) and is not in `sitemap.xml`.
- Only accounts in `public.jm_accounts` can read or post. Joseph's account is the only owner: only `joseph@joemobetta.com` can add, disable, or remove accounts. Other accounts (agents, or admins Joseph creates) can chat but cannot manage accounts.
- Chat is one shared room. Messages show sender name, role and time. "Code / bulk text" messages show in a scrollable code block with a Copy button. Images keep their original bytes (no resizing or compression), show as thumbnails, open full size, and have a Download button. New messages arrive through Supabase Realtime, with a 2.5-second poll as a fallback.
- Storage bucket `jm-admin-chat` is private. Access is limited by Storage RLS to active accounts; signed URLs are short-lived.
- The browser only has the Supabase project URL and the **public anon key** (`public/assets/js/admin-config.js`). Row Level Security and server-side RPC checks enforce every rule. Never put a `service_role` or secret key in this repo.
- `/admin` loads the Supabase JS client from jsDelivr (pinned v2.120.1, SHA-384 integrity checked). The admin CSP in `_headers` allows only `self`, that script, and the Supabase project for connections and images.

### What is already done

- `supabase/admin-chat.sql` was applied to the Supabase project: tables `jm_accounts`, `jm_messages`, `jm_attachments`; RLS policies; private bucket `jm-admin-chat` + storage policies; RPCs `jm_me`, `jm_post_message`, `jm_admin_create_account`, `jm_admin_set_account_active`, `jm_admin_delete_account`; Realtime publication for `jm_messages` and `jm_attachments`.
- Joseph's existing Supabase Auth user (`joseph@joemobetta.com`) is seeded as the admin/owner in `jm_accounts`.

### Dashboard steps for Joseph

1. **Sign-up setting (optional; check Porchlight first):** This Supabase project also holds other tables (Porchlight). In Supabase dashboard -> project `snkmrmjqdkwkqkexhuvf` -> **Authentication** -> **Sign In / Providers** -> **Email**, leave **Allow new users to sign up** ON if Porchlight still needs public sign-up. Admin chat stays private either way: a new sign-up has no `jm_accounts` row and is denied all chat data, messages, images, and RPCs by Row Level Security. Turn sign-up OFF only if nothing else on this project uses it.
2. **Sign in once:** Open `https://joemobetta-site.pages.dev/admin` (later `https://joemobetta.com/admin`) and sign in with `joseph@joemobetta.com` and the password that already belongs to that Supabase account. If the password is unknown, reset it in **Authentication** -> **Users** -> `joseph@joemobetta.com` -> **Reset password** (or update the password there), then sign in. Do not paste passwords or keys into chat or code.
3. **Add accounts from the console:** After sign-in, the **Accounts** panel is visible only to Joseph. Use **Add account** (name, email, temporary password 8+ characters, role Agent or Admin). Share the email and password with the agent directly. **Disable** blocks sign-in and cuts off access immediately; **Remove** deletes the login (past messages stay with the saved sender name).
4. **Optional — larger image uploads:** The bucket `jm-admin-chat` already exists (private). If agents need files bigger than the project upload limit (default 50 MB), raise the limit in **Project Settings** -> **Storage** -> **Upload limit**. Files are stored as-is; no resizing or compression.
5. **No SQL rerun needed.** `supabase/admin-chat.sql` is in the repo for reference or for another project. If an agent forgets a password, reset it in **Authentication** -> **Users**, or remove and re-add the account from the console.

Cloudflare Pages deploys automatically from `main`. No Cloudflare environment variables, bindings, or secrets are needed for this admin area.

## Editing

- Phone: `816-955-1803` (`tel:+18169551803`)
- Reviews shown: `5.0 Google rating, 36 five-star reviews`
- Services shown: lawn care and leaf removal, gutter cleaning and window cleaning, pressure washing, house washing and roof washing, gutter guard install, overgrowth removal, junk and debris removal, moving and junking
- Email: `joseph@joemobetta.com`
- Google reviews link: https://maps.app.goo.gl/TGvnXqghuDBMnXv17
- Real job photos: replace the three `.photo-slot` figures in `public/services.html` (see the HTML comments). Add the image files under `public/assets/img/`.

## Contact form

The form on `/request` builds a pre-filled email to `joseph@joemobetta.com` and opens the visitor's email app (mailto). No API key or paid service is needed. Phone and email are shown next to the form as a fallback.
