# kfbroderick.com

The portfolio site for the painter **K.F. Broderick**: abstract landscapes of the coast around Half Moon Bay, California.

It's a fast, hand-built static site, with no Wix, no page builder and no monthly plugin fees. Every page is pre-rendered HTML that search engines can read in full. The `dist/` folder is the finished website and can be uploaded anywhere.

**For launching the site, moving the domain off Wix, and the SEO checklist, see [LAUNCH-AND-SEO.md](LAUNCH-AND-SEO.md).**

---

## What it does

### For visitors

| Page | What it does |
| --- | --- |
| **Home** `/` | The whole series hung on one shared centre line, the way a gallery hangs a show. Drag, scroll, swipe or use the arrow keys. Below it: a statement, a selected spread, the artist, and inquiries. |
| **Work** `/work/` | All the paintings, in two views: **Gallery** (catalogue plates) and **Index** (a list with the colour palette sampled from each painting, and a floating preview on hover). **Filter by colour** (Greens, Blues, Warm, Greys & neutrals, sorted automatically from each painting's actual colours) and by **format**. Filtered views have shareable links, e.g. `/work/?colour=blues`. |
| **Each work** `/work/abstract-landscape-no-4/` | Its own page, with large view and zoom, wall-label details and sampled palette. A **wall-colour viewer** shows the painting on the tint, gallery white, warm plaster or charcoal. When a size is entered, a **true-scale "View in a room"** appears (hung at 57″ above an 84″ sofa, gallery standard). There's also **Save to shortlist**, **Share**, and a printable one-page **tear sheet**. |
| **Shortlist** | Collectors save works from any page; a counter appears in the header. On Contact, the saved works are listed and sent with the message, so one inquiry can cover several paintings. |
| **Buying** | Add a price and a checkout link (e.g. a Stripe Payment Link) to an available work, and a "Buy now" button appears. Otherwise, visitors inquire. |
| **About** `/about/` | Portrait, bio, the artist in her own words, a link to the portfolio, and an optional CV (exhibitions / education / press). |
| **Contact** `/contact/` | A working inquiry form. Arriving from a painting pre-selects it with its thumbnail. |
| **Portfolio** `/catalogue/` | The complete series as a designed 19-page document. You can read it online, it reflows into a single column on phones, and there's a **PDF download** (Letter landscape, about 2 MB) for galleries, curators and advisors. |
| **Studio list** | A footer sign-up for occasional news of new work: her own collector mailing list. |

### Behind the scenes

- **Speed:** each page is about 13 KB compressed, with inlined CSS, 9 KB of JavaScript and no libraries. Images are responsive WebP, and nothing shifts while loading.
- **Lighthouse** (throttled mobile): **Accessibility 100 · Best Practices 100 · SEO 100** on every public page; Performance 89–100.
- **SEO:**
  - unique titles and descriptions on every page
  - structured data (`Person`, `VisualArtwork`, and `Product` + `Offer` once a work is priced)
  - an image sitemap, share cards for every page, an Atom feed (`/feed.xml`) and `llms.txt` for AI search
  - redirects from the old Wix URLs, and "gone for good" (410) responses for the Wix demo products
- **Accessibility:** keyboard access throughout, screen-reader labels, and "reduce motion" respected. Without JavaScript, everything still reads and links.
- **Privacy:** no tracking, no cookies, no third-party requests.

## Editing

Everything you'd change lives in three small files. Edit, then run `npm run build`.

| File | What's in it |
| --- | --- |
| `site.config.mjs` | Name, address, **email**, **Instagram**, studio list on/off, CV entries. Empty values are simply hidden. |
| `content/artworks.mjs` | The catalogue: title, subtitle, description and alt text, plus **year, medium, size, status, price and buy link** for each painting. The order here is the order on the site. |
| `content/copy.mjs` | Headline, statement, About text, Contact and studio-list wording. |

### Add or replace a painting

1. Put the photo in `assets/originals/`, named after the work's slug, e.g. `abstract-landscape-no-17.jpg`. Use the largest, sharpest photo you have; the build makes all the sizes.
2. Add an entry to `content/artworks.mjs` (copy an existing one).
3. Run `npm run build`.

The new work automatically gets its own page, share image, palette, colour family, sitemap and feed entries, structured data, and a page in the portfolio PDF.

### Sizes, prices, selling

In `content/artworks.mjs`:

```js
size: { w: 18, h: 24, unit: 'in' },   // turns on "View in a room" and fills the wall label
status: 'available',                  // or 'reserved', 'sold', 'nfs' (not for sale)
price: 1800,                          // shown only while available
buyUrl: 'https://buy.stripe.com/…',  // optional: adds a "Buy now" button
```

## Running it

Requires Node 18 or newer.

```bash
npm install
```

```bash
npm run build
```

```bash
npm run preview
```

The preview server runs at http://localhost:4321. It mirrors the live host, including the old-Wix redirects and the 404 page.

```bash
npm run check
```

`npm run check` builds, then verifies every page: links, images, srcsets and anchors resolve; every image has alt text; one `<h1>` per page; titles and descriptions are present and unique; structured data parses; the sitemap matches; and the HTML is valid. Run it before each deploy.

### The portfolio PDF

The PDF is printed from `/catalogue/` by a headless browser during the build. That happens only where [Playwright](https://playwright.dev) is installed. Everywhere else, including Netlify, the build reuses the copy committed in `assets/downloads/`. After changing the works, refresh it once on your computer:

```bash
npm install --no-save playwright
```

```bash
npx playwright install chromium
```

```bash
npm run build
```

Then commit the updated `assets/downloads/` file.

## How it's built

- `build.mjs` renders the pages from `src/templates.mjs`. It also:
  - resizes every image into responsive WebP sets with [sharp](https://sharp.pixelplumbing.com)
  - samples each painting's palette and colour family
  - generates the share cards, icons, portfolio PDF, `sitemap.xml`, `feed.xml`, `llms.txt`, `robots.txt`, `_redirects` and `_headers`
- `src/styles.css` holds the design and is inlined into every page; `src/catalogue.css` styles the portfolio. `src/main.js` is the interaction layer.
- `scripts/check.mjs` is the quality gate; `scripts/serve.mjs` is the local preview server.
- Fonts: [Newsreader](https://fonts.google.com/specimen/Newsreader) (Production Type) and [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk), both under the SIL Open Font License. They're self-hosted and trimmed to the weights and characters the site uses.
