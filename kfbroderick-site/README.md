# kfbroderick.com

The portfolio site for the painter **K.F. Broderick**: abstract landscapes of the coast around Half Moon Bay, California.

It is a fast, hand-built static site. There's no Wix, no page builder and no monthly plugin fees. Every page is pre-rendered HTML, so search engines read all of it. The `dist/` folder is the finished website and can be uploaded anywhere.

**Launching it, moving the domain off Wix, and the SEO checklist: see [LAUNCH-AND-SEO.md](LAUNCH-AND-SEO.md).**

---

## What's in it

| Page | What it does |
| --- | --- |
| **Home** `/` | The whole series hung on a single shared centre line, the way a gallery hangs a show (drag, scroll, swipe or use the arrow keys). Then a statement, a selected spread, the artist, and inquiries. |
| **Work** `/work/` | Every painting, in two views: **Gallery** (catalogue plates) and **Index** (a list with the colour palette sampled from each painting, and a floating preview on hover). The choice is remembered. |
| **Each work** `/work/abstract-landscape-no-4/` | Its own page and URL: large view with zoom, wall-label details, sampled palette, "Inquire about this work", previous/next (also ← → keys). |
| **About** `/about/` | Portrait, bio, the artist in her own words, and an optional CV (exhibitions / education / press). |
| **Contact** `/contact/` | A working inquiry form. Coming from a painting pre-selects it and shows its thumbnail. |

Other details:
- Paintings are revealed top-down as they scroll in, like poured paint.
- In Chrome, Edge and Safari, the painting you click becomes the next page's hero (view transitions).
- Everything respects "reduce motion" and is keyboard accessible.
- Measured with Lighthouse (slow-4G mobile): **Accessibility 100 · Best Practices 100 · SEO 100 · Performance 91–100**, with zero layout shift.

## Editing

Everything you'd change lives in three small files. Edit, then run `npm run build`.

| File | What's in it |
| --- | --- |
| `site.config.mjs` | Name, address, **email**, **Instagram**, CV entries. Empty values are simply hidden. |
| `content/artworks.mjs` | The catalogue: title, subtitle, description, alt text, **year, medium, size, status, price** per painting. Order here = order on the site. |
| `content/copy.mjs` | Headline, statement, About text, Contact wording. |

### Add or replace a painting

1. Put the photo in `assets/originals/`, named after the work's slug, e.g. `abstract-landscape-no-17.jpg`. Use the largest, sharpest photo you have; the build makes all the sizes.
2. Add an entry to `content/artworks.mjs` (copy an existing one).
3. `npm run build`.

The new work automatically gets its own page, share image, palette, sitemap entry and structured data.

### Mark something sold, or add a price

In `content/artworks.mjs`: `status: 'sold'` (or `'available'`, `'reserved'`, `'nfs'`), and optionally `price: 1800`. Prices show only when a work is available.

## Running it

Requires Node 18+.

```bash
npm install
```

```bash
npm run build
```

```bash
npm run preview
```

The preview opens at http://localhost:4321. It mirrors the live host, including the old-Wix redirects and the 404 page.

## How it's built

- `build.mjs` renders the pages from `src/templates.mjs`. It also resizes every image into responsive WebP sets with [sharp](https://sharp.pixelplumbing.com), samples each painting's palette, and generates the social share cards, icons, `sitemap.xml` (with images), `robots.txt`, `_redirects` and `_headers`.
- `src/styles.css` is the design (inlined into every page at build time). `src/main.js` is the interaction layer (7 KB, no libraries).
- Fonts: [Newsreader](https://fonts.google.com/specimen/Newsreader) (Production Type) and [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk), both under the SIL Open Font License. They're self-hosted and trimmed to the weights and characters the site uses.
- No tracking, no cookies, no third-party requests.
