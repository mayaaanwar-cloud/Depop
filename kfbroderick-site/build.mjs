/**
 * Build the site into ./dist
 *   npm run build
 *
 * - Every page is pre-rendered HTML (fast, and fully readable by search engines).
 * - Images are resized into responsive WebP sets, auto-rotated, stripped of metadata.
 * - A palette is sampled from every painting (used for swatches and page tints).
 * - Social share cards, icons, sitemap, robots, redirects and headers are generated.
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { transform } from 'esbuild';
import { createRequire } from 'node:module';

import config from './site.config.mjs';
import copy from './content/copy.mjs';
import { artworks, series, featured as featuredNums, shareTrio } from './content/artworks.mjs';
import * as T from './src/templates.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const ORIG = path.join(ROOT, 'assets/originals');
const PAPER = '#ECEDE7';
const INK = '#151915';
const today = new Date().toISOString().slice(0, 10);
const t0 = performance.now();

const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** The first candidate that fits in a search snippet (~160 characters); otherwise trim at a word. */
const fitDescription = (candidates, max = 160) =>
  candidates.find((c) => c.length <= max) ?? candidates.at(-1).slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
const hash = (buf, n = 8) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, n);
const write = async (rel, data) => {
  const file = path.join(DIST, rel);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
};

/* ——— Images ——————————————————————————————————————————————————————— */

function findSource(slug) {
  for (const ext of ['jpg', 'jpeg', 'png', 'webp', 'tif', 'tiff', 'avif', 'heic']) {
    const p = path.join(ORIG, `${slug}.${ext}`);
    if (existsSync(p)) return p;
  }
  throw new Error(`Missing image for "${slug}". Expected assets/originals/${slug}.jpg`);
}

/** Small deterministic k-means over a thumbnail → the painting's palette, most common first. */
function samplePalette(raw, k = 5) {
  const px = [];
  for (let i = 0; i < raw.length; i += 3) px.push([raw[i], raw[i + 1], raw[i + 2]]);
  const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cents = [px[Math.floor(rand() * px.length)].slice()];
  while (cents.length < k) {
    const ds = px.map((p) => Math.min(...cents.map((c) => dist(p, c))));
    let r = rand() * ds.reduce((s, x) => s + x, 0);
    let i = 0;
    while ((r -= ds[i]) > 0 && i < px.length - 1) i++;
    cents.push(px[i].slice());
  }
  let assign = new Array(px.length).fill(0);
  for (let it = 0; it < 20; it++) {
    assign = px.map((p) => {
      let best = 0, bd = Infinity;
      cents.forEach((c, j) => { const d = dist(p, c); if (d < bd) { bd = d; best = j; } });
      return best;
    });
    for (let j = 0; j < k; j++) {
      const members = px.filter((_, i) => assign[i] === j);
      if (!members.length) continue;
      cents[j] = [0, 1, 2].map((ch) => members.reduce((s, m) => s + m[ch], 0) / members.length);
    }
  }
  const counts = cents.map((_, j) => assign.filter((a) => a === j).length);
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  return cents
    .map((c, j) => ({ c, n: counts[j] }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => ({ hex: hex(x.c), w: x.n / px.length }));
}

/**
 * Sort a painting into colour families from its sampled palette, so visitors can
 * browse by colour. A work can belong to several (e.g. "Blues" and "Greens").
 */
export const COLOUR_FAMILIES = [
  { id: 'greens', label: 'Greens', swatch: '#6f9a3c' },
  { id: 'blues', label: 'Blues', swatch: '#4f8db0' },
  { id: 'warm', label: 'Warm', swatch: '#d9774a' },
  { id: 'neutrals', label: 'Greys & neutrals', swatch: '#a7a69d' },
];
function colourFamilies(weighted) {
  const score = { greens: 0, blues: 0, warm: 0, neutrals: 0 };
  for (const { hex, w } of weighted) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d) h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
    const warmHue = h < 62 || h >= 290;
    // Greys, near-whites, near-blacks, pale tints and sandy/taupe tones all read as neutral.
    if (s < 0.16 || l > 0.92 || l < 0.1 || (l > 0.78 && s < 0.32) || (warmHue && s < 0.25)) score.neutrals += w;
    else if (warmHue) score.warm += w;
    else if (h < 165) score.greens += w;
    else score.blues += w;
  }
  const top = Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
  // Colour families count from ~a fifth of the canvas; neutrals only when they dominate.
  const min = { greens: 0.18, blues: 0.18, warm: 0.12, neutrals: 0.5 };
  return COLOUR_FAMILIES.map((f) => f.id).filter((id) => id === top || score[id] >= min[id]);
}

async function processImage(src, name, widths = [240, 360, 480, 640, 800, 1024, 1280, 1600, 2000, 2400]) {
  const buf = await fs.readFile(src);
  const meta = await sharp(buf).metadata();
  const rotated = (meta.orientation || 1) >= 5;
  const W = rotated ? meta.height : meta.width;
  const H = rotated ? meta.width : meta.height;
  const h6 = hash(buf, 6);

  let ws = widths.filter((w) => w < W);
  ws.push(Math.min(W, widths[widths.length - 1]));
  ws = [...new Set(ws)].sort((a, b) => a - b);

  const sources = [];
  for (const w of ws) {
    const file = `${name}-${h6}-${w}.webp`;
    const out = await sharp(buf)
      .rotate()
      .resize({ width: w, withoutEnlargement: true, kernel: 'lanczos3' })
      .webp({ quality: 82, effort: 5, smartSubsample: true })
      .toBuffer();
    await write(`images/${file}`, out);
    sources.push({ w, url: `/images/${file}` });
  }

  const { data } = await sharp(buf).rotate().resize(48, 48, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });

  // A JPEG for places that prefer it (structured data, older social crawlers).
  const jpgW = Math.min(W, 1600);
  const jpg = `${name}-${h6}-${jpgW}.jpg`;
  await write(`images/${jpg}`, await sharp(buf).rotate().resize({ width: jpgW }).jpeg({ quality: 84, mozjpeg: true }).toBuffer());

  const weighted = samplePalette(data);
  return {
    src, buf, w: W, h: H, aspect: W / H, sources, jpg: `/images/${jpg}`, hash: h6,
    palette: weighted.map((p) => p.hex),
    families: colourFamilies(weighted),
  };
}

/** 1200×630 share card: the work(s) hung on a centre line on the site's paper colour. */
async function shareCard(images, file) {
  const CW = 1200, CH = 630, gap = 64, maxH = images.length > 1 ? 400 : 480;
  const placed = images.map((im) => {
    const h = maxH * Math.min(1, Math.sqrt(0.51 / im.aspect));
    return { im, w: h * im.aspect, h };
  });
  let total = placed.reduce((s, p) => s + p.w, 0) + gap * (placed.length - 1);
  const k = Math.min(1, 1040 / total);
  placed.forEach((p) => { p.w = Math.round(p.w * k); p.h = Math.round(p.h * k); });
  total = placed.reduce((s, p) => s + p.w, 0) + gap * (placed.length - 1);

  let x = Math.round((CW - total) / 2);
  const shadows = [];
  const layers = [];
  for (const p of placed) {
    const top = Math.round((CH - p.h) / 2);
    shadows.push(`<rect x="${x}" y="${top + 16}" width="${p.w}" height="${p.h}" fill="${INK}" opacity=".32" filter="url(#s)"/>`);
    layers.push({ input: await sharp(p.im.buf).rotate().resize(p.w, p.h, { fit: 'fill' }).toBuffer(), left: x, top });
    x += p.w + gap;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}"><defs><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter></defs><rect x="0" y="${CH / 2}" width="${CW}" height="1" fill="${INK}" opacity=".3"/>${shadows.join('')}</svg>`;
  const out = await sharp({ create: { width: CW, height: CH, channels: 3, background: PAPER } })
    .composite([{ input: Buffer.from(svg), left: 0, top: 0 }, ...layers])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
  const name = `${file}-${hash(out, 6)}.jpg`;
  await write(`images/share/${name}`, out);
  return `/images/share/${name}`;
}

/* ——— Static assets ——————————————————————————————————————————————— */

async function buildAssets() {
  const fonts = {};
  for (const f of await fs.readdir(path.join(ROOT, 'assets/fonts'))) {
    if (!f.endsWith('.woff2')) continue;
    const buf = await fs.readFile(path.join(ROOT, 'assets/fonts', f));
    const name = f.replace('.woff2', `.${hash(buf, 8)}.woff2`);
    await write(`assets/fonts/${name}`, buf);
    fonts[f] = `/assets/fonts/${name}`;
  }
  let css = await fs.readFile(path.join(ROOT, 'src/styles.css'), 'utf8');
  for (const [orig, hashed] of Object.entries(fonts)) css = css.replaceAll(`/assets/fonts/${orig}`, hashed);
  css = (await transform(css, { loader: 'css', minify: true, target: ['chrome110', 'safari16', 'firefox115'] })).code;
  const src = await fs.readFile(path.join(ROOT, 'src/main.js'), 'utf8');
  const js = (await transform(src, { loader: 'js', minify: true, target: 'es2020' })).code;
  const jsName = `/assets/site.${hash(js)}.js`;
  await write(jsName, js);
  const catalogueCss = (await transform(await fs.readFile(path.join(ROOT, 'src/catalogue.css'), 'utf8'), { loader: 'css', minify: true })).code;
  // The stylesheet is small (~6 KB compressed), so it is inlined into every page:
  // no render-blocking request, faster first paint.
  return { inlineCss: css.trim(), catalogueCss: catalogueCss.trim(), js: jsName, fonts };
}

async function buildIcons() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${INK}"/><rect y="36" width="64" height="28" fill="#cddd45"/><rect y="34" width="64" height="3" fill="#9fb8ad"/></svg>`;
  await write('favicon.svg', svg);
  await write('favicon-32.png', await sharp(Buffer.from(svg)).resize(32, 32).png().toBuffer());
  await write('apple-touch-icon.png', await sharp(Buffer.from(svg)).resize(180, 180).png().toBuffer());
  await write('icon-512.png', await sharp(Buffer.from(svg)).resize(512, 512).png().toBuffer());
}

/* ——— Structured data ————————————————————————————————————————————— */

function schema(site, works, portrait) {
  const id = (frag) => `${site.url}/#${frag}`;
  const person = {
    '@type': 'Person',
    '@id': id('artist'),
    name: site.name,
    url: `${site.url}/`,
    jobTitle: 'Artist',
    description: `${site.discipline} making abstract, expressive landscapes of the coast in and around ${site.place}.`,
    image: site.url + portrait.jpg,
    knowsAbout: ['Abstract landscape painting', 'Expressive painting', 'Photography', `Landscapes of ${site.place}`],
    ...(site.instagram ? { sameAs: [`https://www.instagram.com/${site.instagram}/`] } : {}),
  };
  const website = {
    '@type': 'WebSite',
    '@id': id('website'),
    url: `${site.url}/`,
    name: site.name,
    description: `Abstract landscape paintings by ${site.name}.`,
    inLanguage: 'en',
    publisher: { '@id': id('artist') },
  };
  const seriesNode = {
    '@type': 'CreativeWorkSeries',
    '@id': id('series'),
    name: series.name,
    description: series.summary,
    creator: { '@id': id('artist') },
  };
  const crumbs = (items) => ({
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site.url + url })),
  });
  const artworkNode = (a) => {
    const node = {
      '@type': 'VisualArtwork',
      '@id': `${site.url}${a.url}#artwork`,
      name: a.title,
      alternateName: a.descriptor,
      url: site.url + a.url,
      description: a.description,
      image: {
        '@type': 'ImageObject',
        contentUrl: site.url + a.image.jpg,
        width: a.image.w,
        height: a.image.h,
        caption: a.alt,
        creator: { '@id': id('artist') },
        creditText: site.name,
        copyrightNotice: `© ${site.name}`,
        acquireLicensePage: `${site.url}/contact/`,
      },
      creator: { '@id': id('artist') },
      copyrightHolder: { '@id': id('artist') },
      artform: 'Painting',
      genre: 'Abstract landscape',
      isPartOf: { '@id': id('series') },
      contentLocation: { '@type': 'Place', name: series.place },
      inLanguage: 'en',
    };
    if (a.medium) node.artMedium = a.medium;
    if (a.year) node.dateCreated = a.year;
    if (a.size) {
      const u = a.size.unit === 'cm' ? 'CMT' : 'INH';
      node.width = { '@type': 'QuantitativeValue', value: a.size.w, unitCode: u };
      node.height = { '@type': 'QuantitativeValue', value: a.size.h, unitCode: u };
    }
    if (a.status === 'available' && a.price) {
      // Priced, available works are also Products, so they're eligible for shopping results.
      node['@type'] = ['VisualArtwork', 'Product'];
      node.brand = { '@type': 'Brand', name: site.name };
      node.offers = {
        '@type': 'Offer',
        price: a.price,
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        url: a.buyUrl || site.url + a.url,
        seller: { '@id': id('artist') },
      };
    }
    return node;
  };
  const graph = (nodes) => ({ '@context': 'https://schema.org', '@graph': nodes });
  return { person, website, seriesNode, crumbs, artworkNode, graph, id };
}

/* ——— Portfolio PDF ——————————————————————————————————————————————————
   Printed from /catalogue/ with headless Chromium when Playwright is available
   (e.g. on your computer). The PDF is kept in assets/downloads/ and committed,
   so hosts without a browser (like Netlify) simply reuse it. */

const PDF_NAME = 'kfbroderick-abstract-landscapes-portfolio.pdf';
const PDF_SRC = path.join(ROOT, 'assets/downloads', PDF_NAME);
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const portfolioPdf = {
  async existing() {
    return existsSync(PDF_SRC) ? { url: `/downloads/${PDF_NAME}`, size: mb((await fs.stat(PDF_SRC)).size) } : null;
  },
  async generate() {
    if (process.env.SKIP_PDF) return null;
    let chromium;
    try {
      ({ chromium } = createRequire(import.meta.url)('playwright'));
    } catch {
      console.log('  (Playwright not installed here — reusing the committed portfolio PDF)');
      return null;
    }
    let browser;
    try {
      browser = await chromium.launch();
    } catch (err) {
      console.log(`  (Couldn't start a browser for the portfolio PDF — reusing the committed one. ${err.message.split('\n')[0]})`);
      return null;
    }
    try {
      const pg = await browser.newPage();
      // Serve dist/ straight from disk; no server needed.
      await pg.route('http://portfolio.local/**', async (route) => {
        let p = path.join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
        if (p.endsWith(path.sep) || p.endsWith('/')) p = path.join(p, 'index.html');
        try {
          await route.fulfill({ body: await fs.readFile(p), contentType: MIME[path.extname(p)] || 'application/octet-stream' });
        } catch {
          await route.fulfill({ status: 404, body: '' });
        }
      });
      // Print media from the start, so <picture> picks the JPEG (Chrome embeds JPEG as-is: a small PDF).
      await pg.emulateMedia({ media: 'print' });
      await pg.goto('http://portfolio.local/catalogue/', { waitUntil: 'networkidle' });
      await pg.evaluate(() => document.fonts.ready);
      const pdf = await pg.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: false });
      await fs.mkdir(path.dirname(PDF_SRC), { recursive: true });
      await fs.writeFile(PDF_SRC, pdf);
      return { url: `/downloads/${PDF_NAME}`, size: mb(pdf.length) };
    } finally {
      await browser.close();
    }
  },
  async publish() {
    await write(`downloads/${PDF_NAME}`, await fs.readFile(PDF_SRC));
  },
};

/* ——— Build ——————————————————————————————————————————————————————— */

async function main() {
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });

  const assets = await buildAssets();
  await buildIcons();

  // Catalogue
  const works = [];
  for (const [i, a] of artworks.entries()) {
    const slug = a.slug || slugify(a.title);
    const image = await processImage(findSource(slug), slug);
    const format = image.aspect > 1.05 ? 'horizontal' : image.aspect < 0.95 ? 'vertical' : 'square';
    works.push({ ...a, n: i + 1, slug, url: `/work/${slug}/`, image, format, families: image.families });
  }
  const portrait = await processImage(findSource('portrait'), `${slugify(config.name)}-portrait`, [480, 720, 960, 1200]);

  // Share cards
  const byNum = (n) => works[n - 1];
  const homeCard = await shareCard(shareTrio.map((n) => byNum(n).image), 'kfbroderick');
  for (const a of works) a.share = await shareCard([a.image], a.slug);
  const aboutCard = await shareCard([portrait, byNum(featuredNums[0]).image], 'about');

  const site = { ...config, copy, series, assets, defaultOg: homeCard, families: COLOUR_FAMILIES };
  if (process.argv.includes('--verbose')) {
    console.table(works.map((a) => ({ no: a.n, descriptor: a.descriptor, format: a.format, colours: a.families.join(', '), palette: a.image.palette.join(' ') })));
  }
  const S = schema(site, works, portrait);
  // Pages are collected first, then rendered (twice if the portfolio PDF is regenerated,
  // so every link to it shows the final file size). A body may be a function.
  const pages = [];
  const page = (p) => { pages.push(p); };
  const renderAll = async () => {
    for (const p of pages) {
      const html = T.layout(site, { ...p, body: typeof p.body === 'function' ? p.body() : p.body });
      const file = p.file || (p.path === '/' ? 'index.html' : `${p.path.replace(/^\//, '')}index.html`);
      await write(file, html);
    }
  };
  site.catalogue = await portfolioPdf.existing();

  const nameDesc = `${site.name}: abstract landscape paintings of the California coast`;

  await page({
    path: '/',
    title: `${site.name} — Abstract Landscape Paintings · Half Moon Bay, California`,
    ogTitle: `${site.name} — Abstract landscapes of the California coast`,
    description: `Abstract, expressive landscape paintings by ${site.name}: fields, tree lines, water and fog from the coast around Half Moon Bay, California.`,
    ogAlt: `Three abstract landscape paintings by ${site.name}, hung on a common centre line`,
    body: T.home(site, works, featuredNums.map(byNum), portrait),
    bodyClass: 'page-home',
    preload: [{ href: works[0].image.sources.at(-1).url, srcset: works[0].image.sources.map((s) => `${s.url} ${s.w}w`).join(', '), sizes: '600px' }],
    jsonld: [S.graph([S.website, S.person, S.seriesNode])],
    images: works.map((a) => a.image.jpg).concat(portrait.jpg),
  });

  await page({
    path: '/work/',
    title: `Work — ${series.name} | ${site.name}`,
    description: `All ${works.length} paintings in ${site.name}'s ${series.name} series: poured, dripped and dragged colour drawn from the coast around Half Moon Bay, California.`,
    ogAlt: nameDesc,
    body: () => T.workIndex(site, works),
    bodyClass: 'page-work',
    jsonld: [
      S.graph([
        {
          '@type': 'CollectionPage',
          '@id': `${site.url}/work/#page`,
          url: `${site.url}/work/`,
          name: `${series.name} — ${site.name}`,
          description: series.summary,
          isPartOf: { '@id': S.id('website') },
          about: { '@id': S.id('series') },
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: works.length,
            itemListElement: works.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: site.url + a.url, name: a.title })),
          },
        },
        S.seriesNode,
        S.crumbs([['Home', '/'], ['Work', '/work/']]),
      ]),
    ],
    images: works.map((a) => a.image.jpg),
  });

  const total = works.length;
  for (const [i, a] of works.entries()) {
    const prev = works[(i - 1 + total) % total];
    const next = works[(i + 1) % total];
    const more = [1, 2, 3, 4].map((k) => works[(i + k) % total]);
    const facts = [a.medium, a.size && `${a.size.h} × ${a.size.w} ${a.size.unit || 'in'}`, a.year].filter(Boolean).join(', ');
    await page({
      path: a.url,
      title: `${a.title} (${a.descriptor}) — ${site.name}`,
      ogTitle: `${a.title} — ${a.descriptor}`,
      description: fitDescription([`${a.description} ${facts ? facts + '. ' : ''}By ${site.name}, ${series.place}.`, `${a.description} By ${site.name}.`, a.description]),
      ogImage: a.share,
      ogAlt: a.alt,
      ogType: 'article',
      body: T.artwork(site, a, prev, next, more, total),
      bodyClass: 'page-art',
      preload: [{ href: a.image.sources.at(-1).url, srcset: a.image.sources.map((s) => `${s.url} ${s.w}w`).join(', '), sizes: '(max-width: 900px) 92vw, 58vw' }],
      jsonld: [S.graph([S.artworkNode(a), S.crumbs([['Home', '/'], ['Work', '/work/'], [a.title, a.url]])])],
      images: [a.image.jpg],
    });
  }

  await page({
    path: '/about/',
    title: `About — ${site.name}, Abstract Landscape Painter, Half Moon Bay`,
    description: `${site.name} is an artist making abstract, expressive landscape paintings and photographs of the coast in and around Half Moon Bay, California.`,
    ogImage: aboutCard,
    ogAlt: `Portrait of ${site.name} beside one of her paintings`,
    ogType: 'profile',
    body: () => T.about(site, portrait, works),
    bodyClass: 'page-about',
    jsonld: [
      S.graph([
        { '@type': 'ProfilePage', '@id': `${site.url}/about/#page`, url: `${site.url}/about/`, name: `About ${site.name}`, mainEntity: { '@id': S.id('artist') }, isPartOf: { '@id': S.id('website') } },
        S.person,
        S.crumbs([['Home', '/'], ['About', '/about/']]),
      ]),
    ],
    images: [portrait.jpg],
  });

  await page({
    path: '/contact/',
    title: `Contact & Inquiries — ${site.name}`,
    description: `Get in touch with ${site.name} about a painting, a collaboration, or simply to say hello.`,
    ogAlt: nameDesc,
    body: T.contact(site, works),
    bodyClass: 'page-contact',
    jsonld: [
      S.graph([
        { '@type': 'ContactPage', '@id': `${site.url}/contact/#page`, url: `${site.url}/contact/`, name: `Contact ${site.name}`, about: { '@id': S.id('artist') }, isPartOf: { '@id': S.id('website') } },
        S.crumbs([['Home', '/'], ['Contact', '/contact/']]),
      ]),
    ],
  });

  await page({
    path: '/contact/thanks/',
    title: `Thank you — ${site.name}`,
    description: 'Your message has been sent.',
    body: T.thanks(site),
    noindex: true,
    sitemap: false,
  });

  await page({
    path: '/catalogue/',
    title: `Portfolio — ${series.name} | ${site.name}`,
    description: `The complete ${series.name} series by ${site.name} as a printable portfolio, with a PDF download for galleries, curators and collectors.`,
    ogAlt: nameDesc,
    body: () => T.catalogue(site, works, portrait, shareTrio.map(byNum)),
    extraCss: site.assets.catalogueCss,
    bodyClass: 'page-catalogue',
    noindex: true,
    sitemap: false,
  });

  await page({
    path: '/thanks/list/',
    title: `Thank you — ${site.name}`,
    description: "You're on the studio list.",
    body: T.thanks(site, { label: copy.studioList.label, text: copy.studioList.success }),
    noindex: true,
    sitemap: false,
  });

  await page({
    path: '/404/',
    file: '404.html',
    noCanonical: true,
    title: `Page not found — ${site.name}`,
    description: 'This page has moved or no longer exists.',
    body: T.notFound(),
    noindex: true,
    sitemap: false,
  });

  await renderAll();
  const fresh = await portfolioPdf.generate();
  if (fresh) {
    site.catalogue = fresh;
    await renderAll();
  }
  if (site.catalogue) await portfolioPdf.publish();

  /* ——— Sitemap, robots, manifest, redirects, headers ——— */
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages
  .filter((p) => p.sitemap !== false)
  .map(
    (p) => `  <url>
    <loc>${site.url}${p.path}</loc>
    <lastmod>${today}</lastmod>
${(p.images || []).map((u) => `    <image:image><image:loc>${site.url}${u}</image:loc></image:image>`).join('\n')}
  </url>`,
  )
  .join('\n')}
</urlset>
`;
  await write('sitemap.xml', sitemap.replace(/\n\n/g, '\n'));

  // A feed of the works, for followers' readers and discovery services.
  const xml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const updated = new Date().toISOString();
  await write(
    'feed.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${xml(site.name)} — ${xml(series.name)}</title>
  <subtitle>${xml(series.summary)}</subtitle>
  <link href="${site.url}/feed.xml" rel="self"/>
  <link href="${site.url}/"/>
  <id>${site.url}/</id>
  <updated>${updated}</updated>
  <author><name>${xml(site.name)}</name></author>
${works
  .map(
    (a) => `  <entry>
    <title>${xml(`${a.title} — ${a.descriptor}`)}</title>
    <link href="${site.url}${a.url}"/>
    <id>${site.url}${a.url}</id>
    <updated>${updated}</updated>
    <summary>${xml(a.description)}</summary>
    <content type="html">${xml(`<p><img src="${site.url}${a.image.jpg}" alt="${xml(a.alt)}"></p><p>${xml(a.description)}</p>`)}</content>
  </entry>`,
  )
  .join('\n')}
</feed>
`,
  );

  // llms.txt: a plain-language map of the site for AI assistants and answer engines.
  await write(
    'llms.txt',
    `# ${site.name}

> ${site.discipline} making abstract, expressive landscape paintings of the coast in and around ${site.place}.

${copy.home.statement}

- Series: ${series.name} (${works.length} paintings)
- Subject: ${series.place}
- Inquiries and purchases: ${site.url}/contact/${site.email ? `\n- Email: ${site.email}` : ''}${site.instagram ? `\n- Instagram: https://www.instagram.com/${site.instagram}/` : ''}

## Works

${works.map((a) => `- [${a.title}](${site.url}${a.url}): ${a.descriptor}. ${a.description}${[a.medium, a.size && `${a.size.h} × ${a.size.w} ${a.size.unit || 'in'}`, a.year].filter(Boolean).map((x) => ` ${x}.`).join('')} Status: ${a.status || 'inquire'}.`).join('\n')}

## About

- [About the artist](${site.url}/about/): ${copy.about.intro}
- [Contact and inquiries](${site.url}/contact/)
- [Portfolio](${site.url}/catalogue/)${site.catalogue ? `\n- [Portfolio PDF](${site.url}${site.catalogue.url})` : ''}
`,
  );

  await write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /contact/thanks/\nDisallow: /thanks/\n\nSitemap: ${site.url}/sitemap.xml\n`);

  await write(
    'site.webmanifest',
    JSON.stringify(
      {
        name: site.name,
        short_name: 'Broderick',
        description: `Abstract landscape paintings by ${site.name}`,
        start_url: '/',
        display: 'browser',
        background_color: PAPER,
        theme_color: PAPER,
        icons: [
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
        ],
      },
      null,
      2,
    ),
  );

  // Works on Netlify and Cloudflare Pages, including drag-and-drop deploys of /dist.
  await write(
    '_redirects',
    `# Old Wix addresses → their new homes (keeps existing links and search rankings)
/selected-work             /work/      301
/selected-work/*           /work/      301
/paintings                 /work/      301
/portfolio-collections/*   /work/      301
/shop                      /work/      301
/home                      /           301
/index.html                /           301

# Wix template demo products that should never have been indexed: tell search engines they're gone for good
/category/*                /404.html   410
/product-page/*            /404.html   410
/cart-page                 /404.html   410
/checkout                  /404.html   410
`,
  );

  await write(
    '_headers',
    `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=(), browsing-topics=()
  Strict-Transport-Security: max-age=31536000
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'self'; object-src 'none'

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/images/*
  Cache-Control: public, max-age=31536000, immutable

/downloads/*
  Content-Disposition: attachment
`,
  );

  const files = await countFiles(DIST);
  console.log(`✓ Built ${pages.length} pages, ${works.length} works, ${files.count} files (${(files.bytes / 1024 / 1024).toFixed(1)} MB) in ${((performance.now() - t0) / 1000).toFixed(1)}s → dist/`);
}

async function countFiles(dir) {
  let count = 0, bytes = 0;
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const r = await countFiles(p); count += r.count; bytes += r.bytes; }
    else { count++; bytes += (await fs.stat(p)).size; }
  }
  return { count, bytes };
}

main().catch((err) => {
  console.error('\n✗ Build failed:', err.message);
  process.exit(1);
});
