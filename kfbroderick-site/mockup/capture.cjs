/**
 * Captures the screens used in the preview document.
 * Run with the preview server up (npm run preview):  node mockup/capture.cjs <outdir>
 */
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');

const B = process.env.BASE || 'http://localhost:4321';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, 'shots'));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const settle = async (pg, ms = 1200) => {
    // Load every lazy image, then show everything that would normally reveal on scroll.
    const H = await pg.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < H; y += 700) { await pg.evaluate((v) => scrollTo(0, v), y); await pg.waitForTimeout(40); }
    await pg.evaluate(() => { scrollTo(0, 0); document.querySelectorAll('.reveal,.reveal-text').forEach((e) => e.classList.add('is-in')); });
    await pg.waitForLoadState('networkidle');
    await pg.waitForTimeout(ms);
  };
  const shot = (pg, name, opts = {}) => pg.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 86, ...opts });
  const to = async (pg, sel, offset = 0) => {
    await pg.evaluate(([s, o]) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - o), [sel, offset]);
    await pg.waitForTimeout(600); // let the scroll handler run, then bring the header back
    await pg.evaluate(() => document.querySelector('[data-header]')?.classList.remove('is-hidden'));
    await pg.waitForTimeout(650);
  };

  // ——— Desktop
  const desk = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const d = await desk.newPage();
  await d.goto(B + '/', { waitUntil: 'networkidle' });
  await d.evaluate(() => localStorage.clear());
  await d.reload({ waitUntil: 'networkidle' }); await settle(d, 1600);
  await shot(d, 'd-home');
  await to(d, '.statement', 0); await shot(d, 'd-home-statement');
  await to(d, '.spread', 80); await shot(d, 'd-home-spread');

  await d.goto(B + '/work/', { waitUntil: 'networkidle' }); await settle(d);
  await to(d, '.cat', 120); await shot(d, 'd-work-gallery');
  await d.goto(B + '/work/?colour=blues', { waitUntil: 'networkidle' }); await settle(d);
  await to(d, '.page-head__bar', 110); await shot(d, 'd-work-filter');
  await d.goto(B + '/work/', { waitUntil: 'networkidle' }); await settle(d);
  await d.click('[data-view-btn="index"]'); await d.waitForTimeout(300);
  await to(d, '.cat', 140);
  await d.mouse.move(760, 560); await d.hover('.cat__item:nth-child(6) .cat__link'); await d.waitForTimeout(700);
  await shot(d, 'd-work-index');
  await d.click('[data-view-btn="gallery"]');

  await d.goto(B + '/work/abstract-landscape-no-3/', { waitUntil: 'networkidle' }); await settle(d);
  await shot(d, 'd-art');
  for (const wall of ['tint', 'white', 'plaster', 'charcoal']) {
    await d.goto(B + '/work/abstract-landscape-no-6/', { waitUntil: 'networkidle' }); await settle(d, 400);
    await d.click(`[data-wall-colour="${wall}"]`); await d.waitForTimeout(900);
    await (await d.$('.art__stage')).screenshot({ path: path.join(OUT, `d-wall-${wall}.jpg`), type: 'jpeg', quality: 86 });
  }
  await d.evaluate(() => localStorage.removeItem('kfb-wall'));

  await d.evaluate(() => localStorage.setItem('kfb-shortlist', JSON.stringify(['abstract-landscape-no-3', 'abstract-landscape-no-8', 'abstract-landscape-no-10'])));
  await d.goto(B + '/contact/', { waitUntil: 'networkidle' }); await settle(d);
  await shot(d, 'd-contact');
  await d.evaluate(() => localStorage.removeItem('kfb-shortlist'));
  await d.goto(B + '/about/', { waitUntil: 'networkidle' }); await settle(d);
  await shot(d, 'd-about');
  await to(d, '.colophon', 260); await shot(d, 'd-footer');

  // ——— Phone
  const phone = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const m = await phone.newPage();
  await m.goto(B + '/', { waitUntil: 'networkidle' }); await settle(m, 1400);
  await shot(m, 'm-home');
  await m.goto(B + '/work/abstract-landscape-no-8/', { waitUntil: 'networkidle' }); await settle(m);
  await shot(m, 'm-art');
  await to(m, '.art__count', 90); await shot(m, 'm-art-label');
  await m.goto(B + '/work/?colour=greens', { waitUntil: 'networkidle' }); await settle(m);
  await to(m, '.filters', 40); await shot(m, 'm-work');
  await m.goto(B + '/catalogue/', { waitUntil: 'networkidle' }); await settle(m);
  await to(m, '.sheet--work', 20); await shot(m, 'm-portfolio');

  await b.close();
  console.log('captured →', OUT, fs.readdirSync(OUT).length, 'files');
})();
