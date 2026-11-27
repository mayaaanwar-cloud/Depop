/**
 * Builds the client preview document (a PDF to send the artist) from screenshots.
 *   node mockup/capture.cjs <dir>/shots          (with `npm run preview` running)
 *   node mockup/build-preview.cjs <dir>          (expects <dir>/shots and <dir>/pdf)
 * Writes mockup/kfbroderick-website-preview.pdf and mockup/kfbroderick-website-preview.jpg
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const WORK = path.resolve(process.argv[2]);
const ROOT = path.join(__dirname, '..');
const OUT_PDF = path.join(__dirname, 'kfbroderick-website-preview.pdf');
const OUT_JPG = path.join(__dirname, 'kfbroderick-website-preview.jpg');

const browser = (src, url, cls = '', style = '', crop = '') => `
  <div class="browser ${cls}" style="${style}">
    <div class="browser__bar"><i></i><i></i><i></i><span class="browser__url">${url}</span></div>
    ${crop ? `<div class="browser__view" style="aspect-ratio:${crop}"><img src="/shots/${src}.jpg" alt=""></div>` : `<img src="/shots/${src}.jpg" alt="">`}
  </div>`;
const phone = (src, cls = '', style = '') => `
  <div class="phone ${cls}" style="${style}">
    <div class="phone__screen"><span class="phone__bar"><b>9:41</b></span><img src="/shots/${src}.jpg" alt=""></div>
  </div>`;
let n = 0;
const TOTAL = 13;
const page = (label, title, body, visual, cls = '') => {
  n++;
  return `<section class="page ${cls}">
    <div class="page__text">
      <p class="k">${label}</p>
      <h2>${title}</h2>
      ${body}
      <p class="foot"><span>kfbroderick.com · website preview</span><span>${String(n).padStart(2, '0')} / ${TOTAL}</span></p>
    </div>
    <div class="page__visual">${visual}</div>
  </section>`;
};

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>kfbroderick.com — website preview</title>
<style>
@font-face { font-family: Newsreader; src: url(/fonts/newsreader-roman.woff2) format("woff2"); font-weight: 200 800; font-style: normal; }
@font-face { font-family: Newsreader; src: url(/fonts/newsreader-italic.woff2) format("woff2"); font-weight: 200 800; font-style: italic; }
@font-face { font-family: Hanken; src: url(/fonts/hanken-grotesk.woff2) format("woff2"); font-weight: 100 900; }
@page { size: 11in 8.5in; margin: 0; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; background: #cfd2c8; color: #151915; font-family: Newsreader, Georgia, serif; font-optical-sizing: auto; -webkit-font-smoothing: antialiased; }
img { display: block; width: 100%; height: auto; }
.page { position: relative; width: 11in; height: 8.5in; overflow: hidden; background: #ecede7; display: grid; grid-template-columns: 3.35in 1fr; break-after: page; }
.page:last-child { break-after: auto; }
.page__text { position: relative; display: flex; flex-direction: column; padding: 0.78in 0.3in 0.6in 0.62in; }
.page__visual { position: relative; }
.k { margin: 0 0 0.2in; font-family: Hanken, sans-serif; font-size: 7.5pt; font-weight: 500; letter-spacing: 0.12em; text-transform: uppercase; color: #5f665e; }
h2 { margin: 0 0 0.22in; font-size: 31pt; font-weight: 300; line-height: 1.02; letter-spacing: -0.022em; text-wrap: balance; }
h2 em { font-style: italic; }
p { margin: 0 0 0.12in; font-size: 11.6pt; line-height: 1.46; color: #3f463f; text-wrap: pretty; }
.small { font-family: Hanken, sans-serif; font-size: 8.4pt; line-height: 1.5; color: #5f665e; }
.foot { position: absolute; left: 0.62in; right: 0.3in; bottom: 0.42in; display: flex; justify-content: space-between; margin: 0; font-family: Hanken, sans-serif; font-size: 7pt; letter-spacing: 0.04em; color: #5f665e; }
.foot span:last-child { display: none; }
.page .num { position: absolute; right: 0.45in; bottom: 0.42in; font-family: Hanken, sans-serif; font-size: 7pt; color: #5f665e; }

/* Device frames */
.browser { position: absolute; background: #fff; border-radius: 9px; overflow: hidden; box-shadow: 0 0 0 1px rgba(21,25,21,.07), 0 2px 4px rgba(21,25,21,.06), 0 34px 60px -28px rgba(21,25,21,.5); }
.browser__view { overflow: hidden; }
.browser__view img { height: 100%; object-fit: cover; object-position: top; }
.browser__bar { position: relative; display: flex; align-items: center; gap: 5px; height: 0.27in; padding: 0 0.12in; background: #f3f3ef; border-bottom: 1px solid #e3e3dd; }
.browser__bar i { width: 7px; height: 7px; border-radius: 50%; background: #d3d4cd; }
.browser__url { position: absolute; left: 50%; transform: translateX(-50%); min-width: 34%; padding: 3px 14px; border-radius: 5px; background: #e7e8e2; font-family: Hanken, sans-serif; font-size: 6.4pt; color: #4b524b; text-align: center; }
.phone { position: absolute; padding: 0.075in; background: #151915; border-radius: 0.36in; box-shadow: 0 0 0 1px #2b302b inset, 0 34px 60px -26px rgba(21,25,21,.55); }
.phone__screen { position: relative; overflow: hidden; border-radius: 0.29in; background: #ecede7; }
.phone__bar { display: flex; align-items: center; height: 0.2in; padding: 0 0.22in; font-family: Hanken, sans-serif; font-size: 6.5pt; background: #ecede7; }
.phone__bar b { font-weight: 600; }
.phone__screen::before { content: ""; position: absolute; z-index: 2; top: 0.055in; left: 50%; width: 30%; height: 0.11in; transform: translateX(-50%); border-radius: 0.06in; background: #151915; }

/* Cover */
.cover { grid-template-columns: 4.3in 1fr; }
.cover h1 { margin: 0 0 0.26in; font-size: 37pt; font-weight: 300; line-height: 0.95; letter-spacing: -0.03em; }
.cover .lede { font-size: 15pt; line-height: 1.3; color: #151915; font-weight: 300; max-width: 3.2in; }
.cover .for { margin-top: auto; padding-top: 0.16in; border-top: 1px solid rgba(21,25,21,.25); font-family: Hanken, sans-serif; font-size: 8.5pt; color: #3f463f; }
.cover .for b { font-family: Newsreader, serif; font-size: 15pt; font-weight: 400; color: #151915; display: block; margin-top: 3px; }
.cover .page__text { padding-bottom: 0.9in; }
.horizon { position: absolute; left: 0; right: 0; height: 1px; background: rgba(21,25,21,.28); }

/* Before / after */
.ba { position: absolute; inset: 0.75in 0.6in 0.8in 0.1in; display: grid; align-content: start; }
.ba__row { display: grid; grid-template-columns: 1.15in 1fr 1fr; gap: 0.22in; padding: 0.13in 0; border-top: 1px solid rgba(21,25,21,.14); }
.ba__row:last-child { border-bottom: 1px solid rgba(21,25,21,.14); }
.ba__head { font-family: Hanken, sans-serif; font-size: 7.5pt; letter-spacing: .12em; text-transform: uppercase; color: #5f665e; border-top: 0; padding-top: 0; }
.ba__k { font-family: Hanken, sans-serif; font-size: 8.5pt; color: #3f463f; }
.ba__before { font-size: 10.8pt; line-height: 1.35; color: #8a3a2c; }
.ba__before code { font-family: ui-monospace, Menlo, monospace; font-size: 9pt; }
.ba__after { font-size: 10.8pt; line-height: 1.35; color: #151915; }
.ba__after::before { content: ""; display: inline-block; width: 6px; height: 6px; margin-right: 7px; border-radius: 50%; background: #7fa31b; vertical-align: 1px; }

/* Checklist */
.list { position: absolute; inset: 0.78in 0.7in 0.8in 0.1in; margin: 0; padding: 0; list-style: none; counter-reset: i; }
.list li { counter-increment: i; display: grid; grid-template-columns: 0.42in 1fr; padding: 0.15in 0; border-top: 1px solid rgba(21,25,21,.14); }
.list li:last-child { border-bottom: 1px solid rgba(21,25,21,.14); }
.list li::before { content: counter(i, decimal-leading-zero); font-family: Hanken, sans-serif; font-size: 8pt; color: #5f665e; padding-top: 3px; }
.list b { display: block; font-size: 13.5pt; font-weight: 400; margin-bottom: 2px; }
.list span { display: block; font-size: 10.4pt; line-height: 1.4; color: #3f463f; }

/* Walls */
.walls { position: absolute; inset: 1.3in 0.55in auto 0.05in; display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.2in; }
.walls figure { margin: 0; }
.walls img { border-radius: 4px; box-shadow: 0 20px 36px -24px rgba(21,25,21,.5); }
.walls figcaption { margin-top: 6px; font-family: Hanken, sans-serif; font-size: 7.8pt; color: #3f463f; }

/* PDF pages */
.sheet { position: absolute; background: #fff; box-shadow: 0 0 0 1px rgba(21,25,21,.06), 0 26px 48px -26px rgba(21,25,21,.5); }

/* Dark closing page */
.end { background: #121612; color: #e6e8e0; }
.end h2 { color: #e6e8e0; font-size: 40pt; }
.end p { color: rgba(230,232,224,.72); }
.end .k, .end .foot { color: rgba(230,232,224,.55); }
.end em { color: #cddd45; }
</style></head><body>

<!-- 1 · Cover -->
${(() => { n++; return ''; })()}
<section class="page cover">
  <div class="page__text">
    <p class="k">Website preview · November 2026</p>
    <h1>kfbroderick.com</h1>
    <p class="lede">A new home for your Abstract Landscapes, designed around the paintings.</p>
    <p class="for">Prepared for<b>Kari</b></p>
  </div>
  <div class="page__visual">
    <span class="horizon" style="top:4.05in"></span>
    ${browser('d-home', 'kfbroderick.com', '', 'left:0.1in;top:1.25in;width:5.85in')}
    ${phone('m-home', '', 'left:4.75in;top:3.05in;width:1.72in')}
  </div>
</section>

${page('The idea', 'Hung on <em>one line.</em>',
  `<p>Almost every one of your paintings has a horizon. Galleries hang a show so the centre of every work sits on one line.</p>
   <p>So the home page does exactly that: all sixteen paintings hang along a single horizon that visitors drag, scroll or swipe through. It's the first thing anyone sees: your work, not a template.</p>`,
  browser('d-home', 'kfbroderick.com', '', 'left:0.05in;top:1.15in;width:7.1in'))}

${page('The home page', 'Room for the work <em>to breathe.</em>',
  `<p>Below the wall: a short statement about the paintings, a few works given space the way a magazine spread would, and an introduction to you.</p>
   <p>The colours are taken from your paintings (fog grey, deep green, a touch of chartreuse), so the site feels like part of the work.</p>`,
  browser('d-home-statement', 'kfbroderick.com', '', 'left:0.05in;top:0.75in;width:5.6in', '1440/700') +
  browser('d-home-spread', 'kfbroderick.com', '', 'left:1.55in;top:3.85in;width:5.6in'))}

${page('Work', 'Every painting, <em>two ways.</em>',
  `<p><b>Gallery</b> shows the whole series as catalogue plates, every painting given the same visual weight.</p>
   <p><b>Index</b> is a quiet list with the colours sampled from each painting. Hover over a row and the painting appears beside it.</p>`,
  browser('d-work-gallery', 'kfbroderick.com/work/', '', 'left:0.05in;top:0.75in;width:5.6in', '1440/560') +
  browser('d-work-index', 'kfbroderick.com/work/', '', 'left:1.55in;top:3.85in;width:5.6in'))}

${page('Browse by colour', 'Find the painting <em>for the room.</em>',
  `<p>People often look for art to suit a space. The site reads the actual colours in each painting and sorts them into Greens, Blues, Warm, and Greys, automatically, for every new work you add.</p>
   <p>Each view has its own link, so "your blue paintings" can be sent to someone in one tap.</p>`,
  browser('d-work-filter', 'kfbroderick.com/work/?colour=blues', '', 'left:0.05in;top:1.15in;width:7.1in'))}

${page('Each work', 'A page for <em>every painting.</em>',
  `<p>Every painting has its own page and address: easy to share, and findable on Google.</p>
   <p>A museum-style label, the painting's palette, and one clear button to ask about it. Visitors can also save it to a shortlist, share it, or print a one-page tear sheet.</p>`,
  browser('d-art', 'kfbroderick.com/work/abstract-landscape-no-3/', '', 'left:0.05in;top:1.15in;width:7.1in'))}

${page('See it on a wall', 'Try it on <em>a different wall.</em>',
  `<p>Collectors can preview each painting on a wall tinted to match it, on gallery white, warm plaster, or charcoal.</p>
   <p>Once you add sizes, a <b>"View in a room"</b> option shows the painting to true scale above a sofa, hung at gallery height.</p>`,
  `<div class="walls">
     <figure><img src="/shots/d-wall-tint.jpg" alt=""><figcaption>Tinted to the painting</figcaption></figure>
     <figure><img src="/shots/d-wall-white.jpg" alt=""><figcaption>Gallery white</figcaption></figure>
     <figure><img src="/shots/d-wall-plaster.jpg" alt=""><figcaption>Warm plaster</figcaption></figure>
     <figure><img src="/shots/d-wall-charcoal.jpg" alt=""><figcaption>Charcoal</figcaption></figure>
   </div>`)}

${page('On a phone', 'Made for <em>the phone in their hand.</em>',
  `<p>Most people will first meet your work on a phone, from Instagram or a text. Every page is designed for it: fast, simple, and easy to swipe through.</p>`,
  phone('m-home', '', 'left:0.1in;top:1.05in;width:2.2in') +
  phone('m-art', '', 'left:2.5in;top:1.05in;width:2.2in') +
  phone('m-work', '', 'left:4.9in;top:1.05in;width:2.2in'))}

${page('Inquiries', 'Interest that can <em>become sales.</em>',
  `<p>Visitors can shortlist several paintings and ask about all of them in one message, which arrives in your email.</p>
   <p>A <b>studio list</b> sign-up quietly builds your own list of collectors for news of new work.</p>
   <p>Whenever you'd like, a painting can show its price and a <b>Buy</b> button.</p>`,
  browser('d-contact', 'kfbroderick.com/contact/', '', 'left:0.05in;top:0.75in;width:5.6in') +
  browser('d-footer', 'kfbroderick.com', '', 'left:1.55in;top:3.85in;width:5.6in'))}

${page('Portfolio', 'A portfolio <em>for galleries.</em>',
  `<p>The site also produces a 19-page portfolio of the whole series, as a PDF for galleries, curators and art advisors.</p>
   <p>It's made from the website itself, so it stays up to date whenever the site does.</p>`,
  `<img class="sheet" src="/pdf/p1-01.jpg" alt="" style="left:0.05in;top:0.85in;width:3.45in">
   <img class="sheet" src="/pdf/p2-02.jpg" alt="" style="left:3.7in;top:0.85in;width:3.45in">
   <img class="sheet" src="/pdf/p3-03.jpg" alt="" style="left:0.05in;top:3.75in;width:3.45in">
   <img class="sheet" src="/pdf/p8-08.jpg" alt="" style="left:3.7in;top:3.75in;width:3.45in">`)}

${page('Behind the scenes', 'What Google <em>sees now.</em>',
  `<p>The current Wix site had problems that were quietly working against you. All of them are fixed in the new one.</p>
   <p class="small">The new site also scores 100 for search, accessibility and quality in Google's Lighthouse checks, and each page is a fraction of the size of the old one.</p>`,
  `<div class="ba">
     <div class="ba__row ba__head"><span></span><span>Current site</span><span>New site</span></div>
     <div class="ba__row"><span class="ba__k">Google listing</span><span class="ba__before">"Home | Rei Hiromi", the template's sample name</span><span class="ba__after">K.F. Broderick: Abstract Landscape Paintings, Half Moon Bay, California</span></div>
     <div class="ba__row"><span class="ba__k">Shop</span><span class="ba__before">12 template products: eye serum, golf sweater, wood chair…</span><span class="ba__after">Removed, and Google is told they're gone for good</span></div>
     <div class="ba__row"><span class="ba__k">Contact</span><span class="ba__before"><code>kfbroderick@example.com</code> and 123-456-7890 (placeholders)</span><span class="ba__after">A working form that emails you</span></div>
     <div class="ba__row"><span class="ba__k">Social links</span><span class="ba__before">Pointed to Wix's own Facebook and Instagram</span><span class="ba__after">Your accounts, once you send them</span></div>
     <div class="ba__row"><span class="ba__k">Image descriptions</span><span class="ba__before"><code>IMG_9326</code>, <code>IMG_9367</code>…</span><span class="ba__after">A real description of each painting, for Google Images and screen readers</span></div>
     <div class="ba__row"><span class="ba__k">Each painting</span><span class="ba__before">No page of its own</span><span class="ba__after">Its own page, address and share image</span></div>
     <div class="ba__row"><span class="ba__k">Placeholder text</span><span class="ba__before">"Create Your First Project", "No Collections Here"</span><span class="ba__after">Only your work</span></div>
   </div>`)}

${page('From you', 'What I need <em>from you.</em>',
  `<p>The site is built and working. These details will make it truly yours, and each one helps it show up in more searches.</p>`,
  `<ol class="list">
     <li><div><b>Better photos of each painting</b><span>The biggest upgrade of all. Straight on, in daylight, as large as your camera allows. The ones on Wix are quite small.</span></div></li>
     <li><div><b>Size, medium and year</b><span>For each painting, plus whether it's available, and a price if you'd like one shown.</span></div></li>
     <li><div><b>Titles</b><span>If your paintings have them. For now they're "Abstract Landscape No. 1–16" with short descriptions.</span></div></li>
     <li><div><b>Your email and Instagram</b><span>Where inquiries should go, and the account to link to.</span></div></li>
     <li><div><b>A little about you</b><span>Where you're based, your background, any shows. And how you'd like your name to appear: "K.F. Broderick", or your full name?</span></div></li>
     <li><div><b>A read-through</b><span>Of the wording. And a portrait you love, if you have one.</span></div></li>
   </ol>`)}

<section class="page end">
  <div class="page__text">
    <p class="k">Next</p>
    <h2>Ready when <em>you are.</em></h2>
    <p>Once you're happy, the new site goes live at kfbroderick.com. Your current site stays up until that moment.</p>
    <p>No website-builder subscription: just your domain.</p>
    <p class="foot"><span>kfbroderick.com · website preview</span></p>
  </div>
  <div class="page__visual">
    <span class="horizon" style="top:4.3in;background:rgba(230,232,224,.22)"></span>
    ${browser('d-art', 'kfbroderick.com/work/abstract-landscape-no-3/', '', 'left:0.05in;top:1.45in;width:5.9in')}
    ${phone('m-art', '', 'left:4.95in;top:2.75in;width:1.72in')}
  </div>
</section>
</body></html>`;

(async () => {
  const types = { '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.html': 'text/html' };
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1056, height: 816 }, deviceScaleFactor: 2 });
  await pg.route('http://preview.local/**', async (route) => {
    const p = new URL(route.request().url()).pathname;
    let file;
    if (p === '/') return route.fulfill({ body: html, contentType: 'text/html' });
    if (p.startsWith('/shots/') || p.startsWith('/pdf/')) file = path.join(WORK, p);
    if (p.startsWith('/fonts/')) file = path.join(ROOT, 'assets/fonts', path.basename(p));
    try { await route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file)] }); }
    catch { await route.fulfill({ status: 404, body: '' }); }
  });
  await pg.emulateMedia({ media: 'print' });
  await pg.goto('http://preview.local/', { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready);
  const pages = await pg.$$eval('.page', (l) => l.length);
  await pg.pdf({ path: OUT_PDF, preferCSSPageSize: true, printBackground: true });
  // A single image of the cover, for texting.
  await pg.emulateMedia({ media: 'screen' });
  await (await pg.$('.page')).screenshot({ path: OUT_JPG, type: 'jpeg', quality: 88 });
  if (process.env.PAGES_DIR) {
    fs.mkdirSync(process.env.PAGES_DIR, { recursive: true });
    const els = await pg.$$('.page');
    for (const [i, el] of els.entries()) await el.screenshot({ path: path.join(process.env.PAGES_DIR, `page-${String(i + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 70 });
  }
  await b.close();
  console.log(`${pages} pages → ${path.relative(process.cwd(), OUT_PDF)} (${(fs.statSync(OUT_PDF).size / 1048576).toFixed(1)} MB), cover → ${path.relative(process.cwd(), OUT_JPG)}`);
})();
