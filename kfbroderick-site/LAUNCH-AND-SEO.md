# Launch & SEO guide: kfbroderick.com

## 1. What was wrong with the old Wix site (audit, Nov 2026)

These are what Google and visitors were actually seeing.

| Problem | Why it matters | Fixed by |
| --- | --- | --- |
| The page title was **"Home \| Rei Hiromi"**, the Wix template's demo name. `og:site_name` was "Kfbroderick 1". | Google listed her site under a stranger's name. Shared links showed the same. | Unique, keyword-rich titles on every page: *"K.F. Broderick — Abstract Landscape Paintings · Half Moon Bay, California"*. |
| **12 Wix demo products were live and in the sitemap**: "Hydrating Eye Serum", "Knitted Golf Sweater", "Solid Wood Chair", "Baseball Cap"… | Search engines indexed an art site as a skincare and furniture shop. That hurts relevance and trust. | Those URLs now return **410 Gone**, which tells Google to drop them quickly. |
| Contact page showed **kfbroderick@example.com** and **123-456-7890**. | Placeholders, so nobody could reach her. | A working inquiry form. Messages arrive by email via Netlify. |
| The Facebook and Instagram icons linked to **Wix's own accounts** (facebook.com/wix, instagram.com/wix). | Sent her visitors to Wix. | Social links appear only once a real handle is set in `site.config.mjs`. |
| Visitors saw editor placeholder text: "Create Your First Project", "No Collections Here", "Start adding your projects…". The NUDES project was empty. | Looked unfinished. | Gone. Only real work is shown. |
| No meta description anywhere. | Google invented snippets. | Written descriptions for every page. |
| Image alt text was camera filenames: `IMG_9326`, `IMG_9367`… | Invisible to Google Images and screen readers. | Every painting has a real description of what it shows. |
| The home page had almost no indexable text ("kfbroderick", "press to zoom"). | Nothing for Google to rank. | Real headline, statement, and descriptions throughout. |
| ~600 KB of HTML plus heavy Wix JavaScript per page; Wix favicon. | Slow on phones. Generic in browser tabs. | Pages are about 13 KB compressed, with a custom icon. |
| No page per painting. | Individual works couldn't be found, shared or linked. | **Every painting has its own URL**, share image and structured data. |

## 2. What the new site does for search

- **One page per painting** (`/work/abstract-landscape-no-4/`). Each has its own title, description, canonical URL, share card and `VisualArtwork` structured data (artist, series, place, image credit and copyright, plus medium, size, year and price once filled in).
- **Structured data (JSON-LD)** on every page: `Person` (the artist), `WebSite`, `CreativeWorkSeries`, `CollectionPage` with an `ItemList`, `ProfilePage`, `ContactPage`, and breadcrumbs. This helps Google understand that *K.F. Broderick is an artist* and that *these are her artworks*.
- **Image SEO**: descriptive alt text, keyword filenames (`abstract-landscape-no-4-….webp`), an **image sitemap** (50 images), and `max-image-preview:large`.
- **Share cards**: every page has a designed 1200×630 preview (the work hung on the site's centre line) for iMessage, Instagram DMs, Facebook, LinkedIn, Pinterest and X.
- **Speed and quality**: Lighthouse scores **SEO 100, Accessibility 100, Best Practices 100** on every public page, and **Performance 89–100** on a throttled mobile connection. Zero layout shift. Page speed is a ranking signal.
- **Products once priced**: when a work is marked available with a price, its structured data also becomes a `Product` with an `Offer`, so it can appear in shopping results.
- **Feed and AI search**: `/feed.xml` (an Atom feed of the works) and `/llms.txt` (a plain-language map of the site for AI assistants and answer engines).
- **Colour browsing**: `/work/?colour=blues`-style links are shareable, and people really do search for art by colour to suit a room.
- **301 redirects** from the old addresses (`/selected-work`, `/portfolio-collections/…`, `/shop`) to their new homes, so existing links and rankings carry over.
- `robots.txt`, `sitemap.xml`, canonical tags, security headers, and long-term caching for images and fonts.

**Searches the site is built to win:** "K.F. Broderick", "KF Broderick artist", "Half Moon Bay artist", "Half Moon Bay abstract painter", "abstract landscape paintings California coast", "abstract coastal paintings".

## 3. Launch checklist

### A. Put the site online (Netlify, free tier)

Easiest route, with no Git needed:
1. Create a free account at netlify.com.
2. Go to **Add new site → Deploy manually**, then drag the `dist` folder onto the page. The site is live at a `*.netlify.app` address within seconds.

Or connect the GitHub repo so it rebuilds automatically on every change:
- **Base directory:** `kfbroderick-site`
- **Build command:** `npm run build`
- **Publish directory:** `dist`

These are also set in `netlify.toml`.

### B. Turn on the contact form

1. In Netlify, open **Site configuration → Forms** and click **Enable form detection**. Then redeploy once (drag `dist` again, or trigger a deploy).
2. Go to **Forms → Form notifications → Add notification → Email notification** and enter her real email address.
3. Send a test message from `/contact/`.

Spam protection is built in with a hidden honeypot field.

The same switch also turns on the **studio list** (the footer sign-up). Sign-ups collect under **Forms → studio-list**, and you can export them as a CSV at any time to import into Mailchimp, Buttondown or similar when she sends her first update. To hide the sign-up, set `studioList: false` in `site.config.mjs`.

### B2. Optional: let people buy directly

1. Create a free [Stripe](https://stripe.com) account, then go to **Payment Links → New**. Add the painting with its price, require a shipping address, and limit the quantity to 1.
2. Copy the link (`https://buy.stripe.com/…`) into that work's `buyUrl` in `content/artworks.mjs`, and set `status: 'available'` and `price`.
3. Rebuild and redeploy. The work now shows **Buy now** (with "Ask a question" beneath), and its structured data becomes a priced product.
4. When it sells, set `status: 'sold'`. The button disappears and the page offers "Ask about similar work".

### C. Move the domain from Wix

1. In Netlify, open **Domain management → Add a domain** and enter `www.kfbroderick.com`. Set it as the primary domain; Netlify will also redirect `kfbroderick.com` to it.
2. Netlify then shows the exact DNS records to add. At the time of writing these are an **A record** for `kfbroderick.com` pointing to Netlify's load balancer, and a **CNAME** for `www` pointing to the site's `*.netlify.app` address. Alternatively, you can switch the domain's nameservers to Netlify DNS.
3. Make the change wherever the domain is registered. If it was bought through Wix, that's **Wix → Domains → Manage DNS records**. You can also transfer the domain out of Wix.
4. Netlify issues the HTTPS certificate automatically once DNS resolves (minutes to a few hours).
5. **Only after** the new site is live on the domain, cancel the Wix premium plan.

### D. Tell Google (about 15 minutes, very worthwhile)

1. Go to [Google Search Console](https://search.google.com/search-console) → **Add property → Domain** → `kfbroderick.com`, and verify with the DNS TXT record it gives you.
2. Under **Sitemaps**, submit `https://www.kfbroderick.com/sitemap.xml`.
3. Under **URL inspection**, enter the home page and click **Request indexing**. Do the same for `/work/` and `/about/`.
4. After 2–4 weeks, check **Pages**: the old demo-product URLs should show as removed (410), and the 20 new pages as indexed.
5. Optional: [Bing Webmaster Tools](https://www.bing.com/webmasters) lets you import the property from Search Console in one click. Bing also powers DuckDuckGo and many AI search answers.

### E. Check the share cards

Paste the URL into a message to yourself (iMessage, WhatsApp, Slack). You should see the painting card, not a blank preview.

### F. Before every deploy

```bash
npm run check
```

It builds the site and fails loudly on any broken link, missing alt text, invalid HTML, duplicate title or malformed structured data.

## 4. What to get from her (each item makes the site meaningfully better)

1. **High-resolution photos of each painting.** This is the biggest single upgrade. The originals on Wix were only **640 px** wide, so the site currently shows them at modest "on the wall" sizes, deliberately, to keep them sharp. Shoot each one straight-on, in daylight, filling the frame, at **2400 px or more** on the long edge. Drop each into `assets/originals/` with the same filename and rebuild; everything scales up automatically.
2. **Real titles** (if she has them). The site uses *"Abstract Landscape No. 1–16"*, from the series name she used on Wix, with short descriptive subtitles. Rename them freely in `content/artworks.mjs`. Keep each `slug` so the links don't break.
3. **Medium, size and year for each work**, plus **availability and prices** if she wants them shown. These fill the wall labels and the structured data, and help long-tail searches like "abstract landscape acrylic 24 x 36". Sizes also switch on the true-scale **"View in a room"** for each work.
4. **Her real email and Instagram handle**, for `site.config.mjs`.
5. **Bio facts**: where she's based, background, exhibitions, education, press. The About page and CV sections appear automatically once filled in. Only verified facts are on the site now; nothing was invented.
6. **A proper portrait**, ideally in the studio or with the work. The current one is a phone selfie from the old site.
7. **Her photography.** Her old About page mentions it, but no photographs were on the site. It could become a second series.
8. **Approve the wording** in `content/copy.mjs`. The statement and About intro were written for the new site from what her old site said. The "in her own words" quote is her original text, lightly edited.

Also confirm her name styling. The site uses **"K.F. Broderick"** (the old site used "kfbroderick" / "KFB"). It's a single setting in `site.config.mjs`.

## 5. Ongoing: how she climbs the rankings

- **Add new work regularly.** Each painting is a new indexed page and image.
- **Get links from local art bodies.** Ask for a listing on the Coastside and San Mateo County arts organisations, any galleries or open studios she takes part in, and local press. A handful of real local links is worth more than anything else.
- **Put `kfbroderick.com` in her Instagram bio**, and link to individual work pages when posting a painting.
- **Same name everywhere.** Use "K.F. Broderick" consistently on Instagram, in show listings and on the site, so Google connects them.
