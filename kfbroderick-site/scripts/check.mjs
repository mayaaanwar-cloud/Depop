/**
 * Quality gate: `npm run check` (builds first). Fails if anything is broken:
 *   - every internal link, image, srcset candidate, form action and #anchor resolves
 *   - every image has alt text; every page has exactly one <h1>
 *   - titles and descriptions are present and unique on indexable pages
 *   - structured data parses; canonical, og:image and sitemap URLs point at real files
 *   - HTML is valid (html-validate)
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../site.config.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

const walk = async (dir) =>
  (await fs.readdir(dir, { withFileTypes: true })).flatMap((e) => (e.isDirectory() ? [] : [path.join(dir, e.name)])).concat(
    ...(await Promise.all((await fs.readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => walk(path.join(dir, e.name))))),
  );

const files = (await walk(DIST)).filter((f) => f.endsWith('.html'));
const pages = new Map(); // url path → { file, html, ids }
const urlFor = (file) => {
  const rel = '/' + path.relative(DIST, file).split(path.sep).join('/');
  return rel.endsWith('/index.html') ? rel.slice(0, -'index.html'.length) : rel;
};
for (const f of files) {
  const html = await fs.readFile(f, 'utf8');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  pages.set(urlFor(f), { file: f, html, ids });
}

const resolve = (p) => {
  const clean = decodeURIComponent(p.split('#')[0].split('?')[0]);
  const full = path.join(DIST, clean);
  if (!full.startsWith(DIST)) return null;
  if (existsSync(full) && !clean.endsWith('/')) return full;
  if (existsSync(path.join(full, 'index.html'))) return path.join(full, 'index.html');
  return null;
};
const local = (u) => (u.startsWith(config.url) ? u.slice(config.url.length) || '/' : u);

const titles = new Map();
const descriptions = new Map();

for (const [url, { html, ids }] of pages) {
  const name = url;
  const indexable = !/<meta name="robots" content="noindex/.test(html);

  // Links and assets
  const refs = [
    ...[...html.matchAll(/\s(?:href|src|action)="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/\s(?:srcset|imagesrcset)="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((c) => c.trim().split(/\s+/)[0])),
  ];
  for (const raw of refs) {
    const ref = local(raw.replace(/&amp;/g, '&'));
    if (/^(https?:|mailto:|tel:|data:|\/\/)/.test(ref)) continue;
    if (ref.startsWith('#')) {
      if (ref.length > 1 && !ids.has(ref.slice(1))) err(name, `anchor ${ref} has no matching id`);
      continue;
    }
    if (!ref.startsWith('/')) { err(name, `relative link "${ref}" (use root-relative paths)`); continue; }
    const target = resolve(ref);
    if (!target) { err(name, `broken link ${ref}`); continue; }
    const hash = ref.split('#')[1];
    if (hash && target.endsWith('.html')) {
      const page = pages.get(urlFor(target));
      if (page && !page.ids.has(hash)) err(name, `${ref}: no element with id "${hash}"`);
    }
  }

  // Images, headings
  for (const m of html.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(m[0])) err(name, `<img> without alt: ${m[0].slice(0, 90)}`);
  const h1 = (html.match(/<h1\b/g) || []).length;
  if (h1 !== 1) err(name, `${h1} <h1> elements (expected 1)`);

  // Head
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  if (!title) err(name, 'missing <title>');
  if (!desc) err(name, 'missing meta description');
  if (indexable) {
    if (titles.has(title)) err(name, `duplicate title (also on ${titles.get(title)})`);
    titles.set(title, name);
    if (descriptions.has(desc)) err(name, `duplicate description (also on ${descriptions.get(desc)})`);
    descriptions.set(desc, name);
    if (title.length > 75) warn(name, `title is ${title.length} characters (Google shows ~60)`);
    if (desc.length < 70 || desc.length > 170) warn(name, `description is ${desc.length} characters (aim for 70–160)`);
  }
  for (const [attr, re] of [['canonical', /<link rel="canonical" href="([^"]+)"/], ['og:image', /<meta property="og:image" content="([^"]+)"/]]) {
    const u = html.match(re)?.[1];
    if (!u) { if (!(attr === 'canonical' && name.endsWith('404.html'))) err(name, `missing ${attr}`); continue; }
    if (!u.startsWith(config.url)) err(name, `${attr} is not on ${config.url}: ${u}`);
    else if (!resolve(local(u))) err(name, `${attr} points at a missing file: ${u}`);
  }

  // Structured data
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (e) { err(name, `invalid JSON-LD: ${e.message}`); }
  }
}

// Sitemap ↔ pages
const sitemap = await fs.readFile(path.join(DIST, 'sitemap.xml'), 'utf8');
const listed = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => local(m[1])));
for (const u of listed) if (!resolve(u)) err('sitemap.xml', `lists a missing URL or image: ${u}`);
for (const [url, { html }] of pages) {
  const indexable = !/<meta name="robots" content="noindex/.test(html) && !url.endsWith('404.html');
  if (indexable && !listed.has(url)) err('sitemap.xml', `indexable page missing from sitemap: ${url}`);
}

// HTML validity
try {
  const { HtmlValidate } = await import('html-validate');
  const hv = new HtmlValidate({
    extends: ['html-validate:recommended'],
    rules: {
      'no-inline-style': 'off', 'long-title': 'off', 'no-trailing-whitespace': 'off', 'attribute-boolean-style': 'off',
      'void-style': 'off', 'no-redundant-role': 'off', 'prefer-native-element': 'off', 'valid-id': 'off',
      'text-content': 'off', 'unique-landmark': 'off', 'no-raw-characters': 'off',
    },
  });
  for (const [url, { file }] of pages) {
    const report = await hv.validateFile(file);
    for (const r of report.results) for (const m of r.messages) err(url, `HTML ${m.ruleId} (line ${m.line}): ${m.message}`);
  }
} catch (e) {
  if (e.code === 'ERR_MODULE_NOT_FOUND') warnings.push('html-validate not installed; skipped HTML validation (npm install)');
  else throw e;
}

for (const w of warnings) console.log(`  warn  ${w}`);
for (const e of errors) console.log(`  FAIL  ${e}`);
console.log(
  errors.length
    ? `\n✗ ${errors.length} problem${errors.length === 1 ? '' : 's'} across ${pages.size} pages`
    : `✓ ${pages.size} pages checked: links, images, anchors, headings, metadata, structured data, sitemap${warnings.some((w) => w.includes('html-validate')) ? '' : ', HTML validity'} all OK`,
);
process.exit(errors.length ? 1 : 0);
