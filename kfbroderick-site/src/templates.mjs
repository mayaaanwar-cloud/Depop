/* Page templates. Every page is rendered to static HTML at build time. */

export const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Escape, then turn *phrase* into <em>phrase</em>. */
export const md = (s = '') => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');

const num = (n) => String(n).padStart(2, '0');

const statusLabel = (a) =>
  ({ available: 'Available', reserved: 'Reserved', sold: 'Sold', nfs: 'Not for sale' })[a.status] ||
  'Inquire';

const sizeLabel = (s) => {
  if (!s) return '';
  const u = s.unit || 'in';
  const fmt = (v) => (u === 'in' ? `${v}\u2033` : `${v} ${u}`);
  return u === 'in' ? `${fmt(s.h)} × ${fmt(s.w)}` : `${s.h} × ${s.w} ${u}`;
};

const price = (a) =>
  a.status === 'available' && a.price
    ? `$${Number(a.price).toLocaleString('en-US')}`
    : '';

/* ——— Image ——————————————————————————————————————————————————————— */

export function img(image, { alt = '', sizes = '100vw', eager = false, high = false, cls = '' } = {}) {
  const srcset = image.sources.map((s) => `${s.url} ${s.w}w`).join(', ');
  const fallback = image.sources[image.sources.length - 1];
  return `<img${cls ? ` class="${cls}"` : ''} src="${fallback.url}" srcset="${srcset}" sizes="${sizes}" width="${image.w}" height="${image.h}" alt="${esc(alt)}" ${eager ? 'loading="eager"' : 'loading="lazy"'} decoding="async"${high ? ' fetchpriority="high"' : ''}>`;
}

/**
 * A painting in its frame: reserves exact space (no layout shift), shows the
 * work's own dominant colour while loading, and knows its native pixel size so
 * CSS never stretches a photo far beyond what it can hold.
 */
function frame(a, opts = {}, extraStyle = '') {
  const style = [
    `aspect-ratio:${a.image.w}/${a.image.h}`,
    `--ar:${a.image.aspect.toFixed(4)}`,
    `--nw:${a.image.w}px`,
    `--nh:${a.image.h}px`,
    `--swatch:${a.image.palette[0]}`,
    extraStyle,
  ]
    .filter(Boolean)
    .join(';');
  const tag = opts.tag || 'div';
  return `<${tag} class="frame" style="${style}">${img(a.image, { alt: a.alt, ...opts })}</${tag}>`;
}

/** Catalogue plate: a 4:5 cell, each painting scaled to a similar visual area. */
function cell(a, sizesFor) {
  const A = 0.5;
  let w = Math.sqrt(A * a.image.aspect);
  let h = w / a.image.aspect;
  if (w > 0.86) { w = 0.86; h = w / a.image.aspect; }
  if (h > 1.06) { h = 1.06; w = h * a.image.aspect; }
  return `<div class="cat__cell">${frame(a, { sizes: sizesFor(w) }, `width:${(w * 100).toFixed(1)}%`)}</div>`;
}

function palette(a, label = true) {
  return `<span class="palette"${label ? ' role="img" aria-label="Palette sampled from the painting"' : ' aria-hidden="true"'}>${a.image.palette
    .slice(0, 5)
    .map((c) => `<i style="background:${c}"></i>`)
    .join('')}</span>`;
}

const arrow = (dir = 'right') =>
  `<svg class="arrow arrow--${dir}" viewBox="0 0 28 12" aria-hidden="true" focusable="false"><path d="M0 6h26M21 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>`;

const icon = {
  plus: '<svg class="i i--plus" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 2.5v11M2.5 8h11" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  check: '<svg class="i i--check" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
  share: '<svg class="i" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 10.5V2M4.8 5.2L8 2l3.2 3.2M3 8.5v5h10v-5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  print: '<svg class="i" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4.5 6V2.5h7V6M4.5 11.5h-2v-5.5h11v5.5h-2M4.5 9.5h7v4h-7z" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  room: '<svg class="i" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5.5 2.5h5v4h-5zM1.5 13.5h13M2.5 13.5v-3.2h11v3.2M4 10.3V9h8v1.3" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
};

/** Shortlist toggle. Hidden until the script runs (it needs the browser to remember choices). */
const saveButton = (a, variant = 'icon') =>
  variant === 'icon'
    ? `<button type="button" class="save js-only" data-save="${a.slug}" aria-pressed="false" aria-label="Save No. ${a.n}, ${esc(a.descriptor)}, to your shortlist">${icon.plus}${icon.check}</button>`
    : `<button type="button" class="tool tool--save js-only" data-save="${a.slug}" aria-pressed="false">${icon.plus}${icon.check}<span class="when-off">Save to shortlist</span><span class="when-on">On your shortlist</span></button>`;

const dims = (a) => (a.size ? sizeLabel(a.size) : '');

/* ——— Shell ——————————————————————————————————————————————————————— */

export function layout(site, p) {
  const url = site.url + p.path;
  const title = p.title;
  const ogImage = site.url + (p.ogImage || site.defaultOg);
  const json = (p.jsonld || [])
    .map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`)
    .join('\n');
  const preload = (p.preload || [])
    .map(
      (l) =>
        `<link rel="preload" as="image" href="${l.href}" imagesrcset="${l.srcset}" imagesizes="${l.sizes}" fetchpriority="high">`,
    )
    .join('\n');
  const nav = [
    ['/work/', 'Work'],
    ['/about/', 'About'],
    ['/contact/', 'Contact'],
  ]
    .map(([href, label]) => {
      const current = p.path === href || (href !== '/' && p.path.startsWith(href));
      return `<li><a href="${href}"${current ? ' aria-current="page"' : ''}>${label}</a></li>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(p.description)}">
${p.noCanonical ? '' : `<link rel="canonical" href="${url}">`}
${p.noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large">'}
<meta name="author" content="${esc(site.name)}">
<meta name="theme-color" content="#ECEDE7">
<meta name="color-scheme" content="light">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:locale" content="en_US">
<meta property="og:type" content="${p.ogType || 'website'}">
<meta property="og:title" content="${esc(p.ogTitle || title)}">
<meta property="og:description" content="${esc(p.description)}">
${p.noCanonical ? '' : `<meta property="og:url" content="${url}">`}
<meta property="og:image" content="${ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(p.ogAlt || `Paintings by ${site.name}`)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.ogTitle || title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${ogImage}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="sitemap" type="application/xml" href="/sitemap.xml">
<link rel="alternate" type="application/atom+xml" title="${esc(site.name)} — new work" href="/feed.xml">
<link rel="preload" href="${site.assets.fonts['newsreader-roman.woff2']}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${site.assets.fonts['hanken-grotesk.woff2']}" as="font" type="font/woff2" crossorigin>
${preload}
<style>${site.assets.inlineCss}${p.extraCss || ''}</style>
<script>(function(d){var r=d.documentElement;r.classList.add('js');try{var n=JSON.parse(localStorage.getItem('kfb-shortlist')||'[]').length;if(n){r.classList.add('has-sl');r.style.setProperty('--sl-n','"'+n+'"')}}catch(_){}var quiet=function(t){t&&['ready','finished','updateCallbackDone'].forEach(function(k){t[k]&&t[k].catch(function(){})})};addEventListener('pageswap',function(e){quiet(e.viewTransition)});var active=null,skip=function(){if(active){try{active.skipTransition()}catch(_){}}};window.navigation&&navigation.addEventListener('navigate',skip);addEventListener('click',skip,true);addEventListener('pagereveal',function(e){var t=e.viewTransition;if(!t)return;quiet(t);active=t;var done=function(){active=null;r.classList.remove('vt')};t.ready.catch(done);t.finished.then(done,done);r.classList.add('vt');try{var f=navigation.activation&&navigation.activation.from;if(!f||d.querySelector('.art__stage'))return;var l=d.querySelector('a[href="'+new URL(f.url).pathname+'"] .frame');if(l){var clear=function(){l.style.viewTransitionName=''};l.style.viewTransitionName='art-hero';t.finished.then(clear,clear)}}catch(_){}})})(document)</script>
<script src="${site.assets.js}" defer></script>
${json}
</head>
<body class="${p.bodyClass || ''}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header" data-header>
  <a class="wordmark" href="/"${p.path === '/' ? ' aria-current="page"' : ''}>${esc(site.name)}</a>
  <nav class="site-nav" aria-label="Primary"><ul>${nav}<li class="nav-saved" data-saved-nav hidden><a href="/contact/#shortlist"><span class="nav-saved__k">Shortlist</span><span class="count" data-saved-count></span></a></li></ul></nav>
</header>
<main id="main" tabindex="-1">
${p.body}
</main>
${footer(site, p)}
</body>
</html>
`;
}

function footer(site, p) {
  const copy = site.copy.inquire;
  const year = new Date().getFullYear();
  const elsewhere = [
    site.instagram &&
      `<li><a href="https://www.instagram.com/${esc(site.instagram)}/" rel="me noopener" target="_blank">Instagram</a></li>`,
    site.email && `<li><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>`,
  ]
    .filter(Boolean)
    .join('');
  const showInquire = !['/contact/', '/contact/thanks/'].includes(p.path);
  return `<footer class="site-footer">
  ${
    showInquire
      ? `<section class="inquire wrap" aria-labelledby="inquire-h">
    <p class="label">Inquiries</p>
    <h2 id="inquire-h" class="inquire__title"><a href="/contact/">${copy.heading
      .map((l, i, all) => `<span>${md(l)}${i === all.length - 1 ? `&nbsp;${arrow()}` : ''}</span>`)
      .join(' ')}</a></h2>
    <p class="inquire__text">${esc(copy.text)}</p>
  </section>`
      : ''
  }
  <div class="colophon wrap">
    <div class="colophon__name">
      <a class="wordmark wordmark--lg" href="/">${esc(site.name)}</a>
      <p>${esc(site.discipline)}<br>${esc(site.place)}</p>
    </div>
    <nav class="colophon__col" aria-label="Footer">
      <p class="label">Site</p>
      <ul><li><a href="/work/">Work</a></li><li><a href="/about/">About</a></li><li><a href="/contact/">Contact</a></li><li><a href="/catalogue/">Portfolio</a></li></ul>
    </nav>
    ${elsewhere ? `<div class="colophon__col"><p class="label">Elsewhere</p><ul>${elsewhere}</ul></div>` : ''}
    ${site.studioList ? studioList(site) : ''}
  </div>
  <div class="colophon__bar wrap">
    <p>© ${site.since}–${year} ${esc(site.name)}. All artwork and images © the artist.</p>
    <p>Set in Newsreader &amp; Hanken Grotesk.</p>
    <p><a href="#main" class="to-top">Back to top</a></p>
  </div>
</footer>`;
}

/** The studio list: an opt-in for occasional news of new work and shows (Netlify Forms). */
function studioList(site) {
  const c = site.copy.studioList;
  return `<form class="list" name="studio-list" method="POST" action="/thanks/list/" data-netlify="true" netlify-honeypot="company" data-list-form novalidate>
      <input type="hidden" name="form-name" value="studio-list">
      <p class="visually-hidden" aria-hidden="true"><label>Leave this empty <input type="text" name="company" tabindex="-1" autocomplete="off"></label></p>
      <label class="label" for="l-email">${esc(c.label)}</label>
      <p class="list__text" id="l-help">${esc(c.text)}</p>
      <div class="list__row">
        <input id="l-email" type="email" name="email" autocomplete="email" inputmode="email" placeholder="Email address" required aria-describedby="l-help">
        <button type="submit"><span data-list-label>Join</span></button>
      </div>
      <p class="list__status" data-list-status role="status" aria-live="polite"></p>
    </form>`;
}

/* ——— Home ——————————————————————————————————————————————————————— */

export function home(site, works, featured, portrait) {
  const c = site.copy.home;
  const wall = works
    .map((a, i) => {
      // Hang every work on a shared centre line, sized so each has a similar visual weight.
      const h = Math.min(1, Math.sqrt(0.51 / a.image.aspect));
      const desktopW = Math.round(Math.min(620 * h, a.image.h * 1.15) * a.image.aspect);
      const mobileW = Math.round(Math.min(400 * h, a.image.h) * a.image.aspect);
      // The first few are on screen at load: show them at once (fastest first paint); the rest are "poured" in.
      return `<li class="wall__item${i < 4 ? ' is-first' : ' reveal'}" style="--h:${h.toFixed(3)};--k:${i}">
        <a href="${a.url}" class="wall__link" draggable="false">
          <figure>
            ${frame(a, { sizes: `(max-width: 700px) ${mobileW}px, ${desktopW}px`, eager: i < 3, high: i === 0 })}
            <figcaption><span class="no">No. ${a.n}</span> <span class="t">${esc(a.descriptor)}</span></figcaption>
          </figure>
        </a>
      </li>`;
    })
    .join('\n');

  const layoutSlots = ['a', 'b', 'c', 'd'];
  const spread = featured
    .map(
      (a, i) => `<li class="spread__item spread__item--${layoutSlots[i]} reveal">
        <a href="${a.url}">
          ${frame(a, { sizes: i % 2 === 0 ? '(max-width: 700px) 92vw, 50vw' : '(max-width: 700px) 70vw, 24vw' })}
          <span class="caption">
            <span class="caption__title">${esc(a.title)}</span>
            <span class="caption__desc">${esc(a.descriptor)}</span>
          </span>
        </a>
      </li>`,
    )
    .join('\n');

  return `
<section class="intro wrap" aria-labelledby="intro-h">
  <h1 id="intro-h" class="display intro__title">${c.headline
    .map((l, i) => `<span class="line"><span style="--i:${i}">${md(l)}</span></span>`)
    .join(' ')}</h1>
  <div class="intro__meta">
    <p class="intro__lede">${esc(c.lede)}</p>
  </div>
</section>

<section class="wall" aria-label="${esc(site.series.name)} — all works, hung on a common centre line">
  <div class="wall__track" data-wall tabindex="0" aria-roledescription="carousel">
    <ol class="wall__list">
${wall}
    </ol>
  </div>
  <div class="wall__controls wrap">
    <a class="wall__all" href="/work/"><span class="intro__count">${works.length}</span> paintings <span class="wall__all-k">— see them all</span> ${arrow()}</a>
    <div class="wall__progress" aria-hidden="true"><span data-wall-bar></span></div>
    <span class="wall__count" aria-hidden="true"><span data-wall-count>01</span> / ${num(works.length)}</span>
    <span class="wall__buttons">
      <button type="button" data-wall-prev aria-label="Previous works">${arrow('left')}</button>
      <button type="button" data-wall-next aria-label="Next works">${arrow()}</button>
    </span>
  </div>
</section>

<section class="statement wrap" aria-labelledby="statement-h">
  <h2 id="statement-h" class="label">The work</h2>
  <div class="statement__body reveal-text">
    <p class="lead">${md(c.statement)}</p>
    <a class="link" href="/about/">About the artist ${arrow()}</a>
  </div>
</section>

<section class="spread wrap" aria-labelledby="spread-h">
  <header class="section-head">
    <h2 id="spread-h" class="h2">${esc(site.series.name)}</h2>
    <p class="section-head__meta">${esc(site.series.place)} <span aria-hidden="true">·</span> ${works.length} paintings</p>
  </header>
  <ol class="spread__list">
${spread}
  </ol>
  <p class="spread__more"><a class="link link--lg" href="/work/">See all ${works.length} works ${arrow()}</a></p>
</section>

<section class="artist wrap" aria-labelledby="artist-h">
  <div class="artist__photo reveal">
    <div class="frame frame--portrait" style="aspect-ratio:4/5;--swatch:${portrait.palette[0]}">${img(portrait, {
      alt: `Portrait of ${site.name}`,
      sizes: '(max-width: 700px) 66vw, (max-width: 900px) 38vw, 28vw',
      cls: 'cover',
    })}</div>
  </div>
  <div class="artist__text">
    <p class="label">The artist</p>
    <h2 id="artist-h" class="h2">${esc(site.name)}</h2>
    <p class="body-lg">${esc(c.artistTeaser)}</p>
    <a class="link" href="/about/">More about the artist ${arrow()}</a>
  </div>
</section>
`;
}

/* ——— Work index ———————————————————————————————————————————————————— */

export function workIndex(site, works) {
  const items = works
    .map((a) => {
      return `<li class="cat__item reveal" data-colours="${a.families.join(' ')}" data-format="${a.format}" style="--vt:cat-${a.n}">
        ${saveButton(a)}
        <a href="${a.url}" class="cat__link" style="--swatch:${a.image.palette[0]}" data-preview="${a.image.sources[Math.min(2, a.image.sources.length - 1)].url}" data-preview-ratio="${a.image.aspect.toFixed(4)}">
          ${cell(a, (w) => `(max-width: 900px) ${Math.round(w * 46)}vw, ${Math.round(w * 23)}vw`)}
          <span class="cat__no">${num(a.n)}</span>
          <span class="cat__title">${esc(a.title)}</span>
          <span class="cat__desc">${esc(a.descriptor)}</span>
          <span class="cat__pal">${palette(a, false)}</span>
          <span class="cat__fmt">${a.format[0].toUpperCase() + a.format.slice(1)}</span>
          <span class="cat__status${a.status === 'sold' ? ' is-sold' : ''}">${statusLabel(a)}</span>
        </a>
      </li>`;
    })
    .join('\n');

  const count = (fn) => works.filter(fn).length;
  const chip = (group, value, label, n, swatch) =>
    `<button type="button" class="chip" data-filter="${group}" data-value="${value}" aria-pressed="${value === '' ? 'true' : 'false'}">${
      swatch ? `<i style="background:${swatch}" aria-hidden="true"></i>` : ''
    }${label}${n != null ? ` <span class="chip__n">${n}</span>` : ''}</button>`;
  const colourChips = site.families
    .map((f) => [f, count((a) => a.families.includes(f.id))])
    .filter(([, n]) => n > 0)
    .map(([f, n]) => chip('colour', f.id, f.label, n, f.swatch))
    .join('');
  const formatChips = ['horizontal', 'vertical', 'square']
    .map((fm) => [fm, count((a) => a.format === fm)])
    .filter(([, n]) => n > 0)
    .map(([fm, n]) => chip('format', fm, fm[0].toUpperCase() + fm.slice(1), n))
    .join('');

  return `
<section class="page-head wrap" aria-labelledby="work-h">
  <p class="label">${esc(site.series.name)} <span aria-hidden="true">·</span> ${esc(site.series.place)}</p>
  <h1 id="work-h" class="display">Work</h1>
  <div class="page-head__bar">
    <div class="page-head__intro">
      <p class="page-head__lede">${esc(site.series.summary)}</p>
      <p class="page-head__more"><a class="link" href="/catalogue/">Portfolio${site.catalogue ? ' &amp; PDF' : ''} ${arrow()}</a></p>
    </div>
    <div class="toggle" role="group" aria-label="Choose a view">
      <button type="button" data-view-btn="gallery" aria-pressed="true">Gallery</button>
      <button type="button" data-view-btn="index" aria-pressed="false">Index</button>
    </div>
  </div>
  <div class="filters js-only" data-filters>
    <div class="filters__group" role="group" aria-label="Filter by colour">
      <span class="filters__k" aria-hidden="true">Colour</span>
      ${chip('colour', '', 'All')}${colourChips}
    </div>
    <div class="filters__group" role="group" aria-label="Filter by format">
      <span class="filters__k" aria-hidden="true">Format</span>
      ${chip('format', '', 'Any')}${formatChips}
    </div>
    <p class="filters__status" data-filter-status aria-live="polite">${works.length} works</p>
  </div>
</section>
<section class="cat wrap" data-view="gallery" aria-label="All works">
  <div class="cat__head" aria-hidden="true">
    <span>No.</span><span>Title</span><span>Notes</span><span>Palette</span><span>Format</span><span>Status</span>
  </div>
  <ol class="cat__list">
${items}
  </ol>
  <p class="cat__empty" data-empty hidden>No paintings match those filters. <button type="button" class="link" data-filter-clear>Show all works</button></p>
  <div class="cat__preview" data-preview-el aria-hidden="true"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="></div>
</section>
`;
}

/* ——— Single work ——————————————————————————————————————————————————— */

export function artwork(site, a, prev, next, more, total) {
  const rows = [
    ['Artist', esc(site.name)],
    ['Series', esc(site.series.name)],
    ['Subject', esc(site.series.place)],
    a.medium && ['Medium', esc(a.medium)],
    a.size && ['Size', esc(sizeLabel(a.size))],
    a.year && ['Year', esc(a.year)],
    ['Status', `<span class="status status--${a.status || 'inquire'}">${statusLabel(a)}</span>${price(a) ? ` <span class="price">${price(a)}</span>` : ''}`],
  ]
    .filter(Boolean)
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
    .join('');

  const moreItems = more
    .map(
      (m) => `<li class="reveal"><a href="${m.url}" class="cat__link" style="--swatch:${m.image.palette[0]}">
        ${cell(m, (w) => `(max-width: 900px) ${Math.round(w * 46)}vw, ${Math.round(w * 23)}vw`)}
        <span class="caption"><span class="caption__title">No. ${m.n}</span><span class="caption__desc">${esc(m.descriptor)}</span></span>
      </a></li>`,
    )
    .join('');

  const largest = a.image.sources[a.image.sources.length - 1];
  const sold = a.status === 'sold' || a.status === 'nfs';
  const buy = a.status === 'available' && a.price && a.buyUrl;
  // Real-world size in inches, for the room view (only when the size is known).
  const inches = a.size ? (a.size.unit === 'cm' ? { w: a.size.w / 2.54, h: a.size.h / 2.54 } : { w: a.size.w, h: a.size.h }) : null;
  const walls = [
    ['tint', 'Tinted to the painting', `color-mix(in oklab, #ecede7 84%, ${a.image.palette[0]})`],
    ['white', 'Gallery white', '#f4f3ef'],
    ['plaster', 'Warm plaster', '#d8d0c3'],
    ['charcoal', 'Charcoal', '#2a2e2a'],
  ];
  const contactLine = [`${site.url.replace(/^https?:\/\//, '')}/contact`, site.email].filter(Boolean).join(' · ');

  return `
<p class="print-only print-head"><span>${esc(site.name)}</span><span>${esc(site.url.replace(/^https?:\/\/(www\.)?/, ''))}</span></p>
<article class="art wrap" style="--tint:${a.image.palette[0]};--tint-2:${a.image.palette[1] || a.image.palette[0]}" aria-labelledby="art-h">
  <nav class="crumbs" aria-label="Breadcrumb">
    <ol><li><a href="/work/">Work</a></li><li><span aria-current="page">No. ${a.n}</span></li></ol>
  </nav>
  <div class="art__grid">
    <figure class="art__stage" data-stage data-wall="tint"${inches ? ` data-w-in="${inches.w.toFixed(2)}" data-h-in="${inches.h.toFixed(2)}"` : ''}>
      <button type="button" class="art__zoom" data-zoom aria-label="View ${esc(a.title)} larger">
        ${frame(a, { sizes: '(max-width: 900px) 92vw, 58vw', eager: true, high: true, tag: 'span' })}
      </button>
      ${
        inches
          ? `<div class="room" data-room-scene hidden>
        <div class="room__floor"></div>
        <svg class="room__sofa" viewBox="0 0 84 33" aria-hidden="true" focusable="false"><rect x="4" y="2" width="76" height="16" rx="3"/><rect x="0" y="10" width="8" height="19" rx="3"/><rect x="76" y="10" width="8" height="19" rx="3"/><rect x="6" y="16" width="72" height="13" rx="2"/><rect x="7" y="29" width="2" height="4"/><rect x="75" y="29" width="2" height="4"/></svg>
        <div class="room__art"><img src="${a.image.sources[Math.min(3, a.image.sources.length - 1)].url}" alt="${esc(a.title)} shown to scale above an 84-inch sofa" loading="lazy" decoding="async"></div>
        <p class="room__note">Shown to scale · sofa 84″ wide</p>
      </div>`
          : ''
      }
      <div class="stage-bar js-only" data-stage-bar>
        <div class="walls" role="group" aria-label="Wall colour">
          <span class="walls__k" aria-hidden="true">Wall</span>
          ${walls.map(([id, label, c]) => `<button type="button" data-wall-colour="${id}" aria-pressed="${id === 'tint'}" aria-label="${label}" title="${label}" style="--c:${c}"></button>`).join('')}
        </div>
        ${inches ? `<button type="button" class="tool tool--room" data-room aria-pressed="false">${icon.room}<span>View in a room</span></button>` : ''}
      </div>
      <figcaption class="visually-hidden">${esc(a.alt)}</figcaption>
    </figure>
    <div class="art__label">
      <p class="art__count"><span>No. ${a.n}</span> of ${total}</p>
      <h1 id="art-h" class="art__title">${esc(a.title)}</h1>
      <p class="art__descriptor">${esc(a.descriptor)}</p>
      <dl class="tombstone">${rows}<div><dt>Palette</dt><dd>${palette(a)}</dd></div></dl>
      <p class="art__note">${esc(a.description)}</p>
      <div class="art__actions">
        ${buy ? `<a class="btn" href="${esc(a.buyUrl)}" rel="noopener">Buy now — ${price(a)} ${arrow()}</a>` : ''}
        <a class="btn${buy ? ' btn--ghost' : ''}" href="/contact/?work=${a.slug}">${sold ? 'Ask about similar work' : buy ? 'Ask a question' : 'Inquire about this work'} ${arrow()}</a>
        <div class="art__tools">
          ${saveButton(a, 'tool')}
          <button type="button" class="tool js-only" data-share data-share-title="${esc(`${a.title} — ${site.name}`)}">${icon.share}<span>Share</span></button>
          <button type="button" class="tool js-only" data-print>${icon.print}<span>Tear sheet</span></button>
        </div>
      </div>
      <nav class="pager" aria-label="More works">
        <a href="${prev.url}" rel="prev" data-key-prev>${arrow('left')}<span><span class="pager__k">Previous</span> No. ${prev.n}</span></a>
        <a href="${next.url}" rel="next" data-key-next><span><span class="pager__k">Next</span> No. ${next.n}</span>${arrow()}</a>
      </nav>
    </div>
  </div>
</article>
<p class="print-only print-foot">Inquiries: ${esc(contactLine)} · Image © ${esc(site.name)}</p>
<section class="more wrap" aria-labelledby="more-h">
  <header class="section-head">
    <h2 id="more-h" class="h3">More from ${esc(site.series.name)}</h2>
    <a class="link" href="/work/">All works ${arrow()}</a>
  </header>
  <ol class="more__list">${moreItems}</ol>
</section>
<dialog class="lightbox" data-lightbox aria-label="${esc(a.title)}, enlarged">
  <img src="${largest.url}" width="${a.image.w}" height="${a.image.h}" alt="${esc(a.alt)}" loading="lazy" decoding="async">
  <form method="dialog"><button type="submit" class="lightbox__close">Close</button></form>
</dialog>
`;
}

/* ——— About ——————————————————————————————————————————————————————— */

export function about(site, portrait, works) {
  const c = site.copy.about;
  const cv = [
    ['Exhibitions', site.exhibitions],
    ['Education', site.education],
    ['Press', site.press],
  ]
    .filter(([, list]) => list && list.length)
    .map(
      ([label, list]) => `<div class="cv__group"><h3 class="label">${label}</h3><ul>${list
        .map((e) => `<li><span class="cv__year">${esc(e.year || '')}</span><span>${md(e.text)}</span></li>`)
        .join('')}</ul></div>`,
    )
    .join('');

  return `
<section class="about wrap" aria-labelledby="about-h">
  <div class="about__head">
    <p class="label">${esc(site.discipline)}</p>
    <h1 id="about-h" class="display">About</h1>
  </div>
  <div class="about__photo reveal">
    <div class="frame frame--portrait" style="aspect-ratio:${portrait.w}/${portrait.h};--swatch:${portrait.palette[0]}">${img(portrait, {
      alt: `Portrait of ${site.name}`,
      sizes: '(max-width: 700px) 92vw, 34vw',
      eager: true,
      high: true,
    })}</div>
  </div>
  <div class="about__text">
    <p class="lead">${md(c.intro)}</p>
    <figure class="quote">
      <blockquote>${c.inHerWords.map((p) => `<p>${md(p)}</p>`).join('')}</blockquote>
      <figcaption>— ${esc(site.name)}</figcaption>
    </figure>
    <dl class="facts">
      <div><dt>Practice</dt><dd>Painting, photography</dd></div>
      <div><dt>Subject</dt><dd>Landscapes in and around ${esc(site.place)}</dd></div>
      <div><dt>Series</dt><dd><a href="/work/">${esc(site.series.name)}</a>, ${works.length} paintings</dd></div>
      <div><dt>Portfolio</dt><dd><a href="/catalogue/">View online</a>${site.catalogue ? ` or <a href="${site.catalogue.url}" download>download the PDF</a> <span class="facts__aside">(${site.catalogue.size})</span>` : ''}</dd></div>
      <div><dt>Inquiries</dt><dd><a href="/contact/">Send a message</a>${site.email ? ` or write to <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ''}</dd></div>
    </dl>
    ${cv ? `<div class="cv">${cv}</div>` : ''}
  </div>
</section>
`;
}

/* ——— Contact ————————————————————————————————————————————————————— */

export function contact(site, works) {
  const c = site.copy.contact;
  const options = works
    .map((a) => `<option value="${esc(a.title)}" data-slug="${a.slug}">No. ${a.n} — ${esc(a.descriptor)}</option>`)
    .join('');
  const thumbs = JSON.stringify(
    Object.fromEntries(
      works.map((a) => [a.slug, { n: a.n, t: a.title, d: a.descriptor, src: a.image.sources[0].url, r: a.image.aspect, url: a.url }]),
    ),
  ).replace(/</g, '\\u003c');

  return `
<section class="contact wrap" aria-labelledby="contact-h">
  <div class="contact__intro">
    <p class="label">Inquiries</p>
    <h1 id="contact-h" class="display">Contact</h1>
    <p class="lead">${md(c.lede)}</p>
    ${
      site.email || site.instagram
        ? `<dl class="facts">${site.email ? `<div><dt>Email</dt><dd><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></dd></div>` : ''}${
            site.instagram
              ? `<div><dt>Instagram</dt><dd><a href="https://www.instagram.com/${esc(site.instagram)}/" rel="me noopener" target="_blank">@${esc(site.instagram)}</a></dd></div>`
              : ''
          }</dl>`
        : ''
    }
    <p class="small">${esc(c.note)}</p>
  </div>

  <form class="form" name="inquiry" method="POST" action="/contact/thanks/" data-netlify="true" netlify-honeypot="company" data-form novalidate${site.email ? ` data-email="${esc(site.email)}"` : ''}>
    <input type="hidden" name="form-name" value="inquiry">
    <p class="visually-hidden" aria-hidden="true"><label>Leave this empty <input type="text" name="company" tabindex="-1" autocomplete="off"></label></p>

    <div class="form__work" data-work-card hidden>
      <span class="form__work-img"></span>
      <span class="form__work-text"><span class="label">Regarding</span><span class="form__work-title"></span></span>
    </div>

    <section class="shortlist" id="shortlist" data-shortlist hidden aria-labelledby="shortlist-h">
      <div class="shortlist__head">
        <h2 class="label" id="shortlist-h">Your shortlist <span data-shortlist-n></span></h2>
        <button type="button" class="shortlist__clear" data-shortlist-clear>Clear all</button>
      </div>
      <ul class="shortlist__list" data-shortlist-list></ul>
      <p class="shortlist__note">These works will be included with your message.</p>
    </section>
    <input type="hidden" name="shortlist" value="">

    <div class="field">
      <label for="f-name">Name</label>
      <input id="f-name" type="text" name="name" autocomplete="name" required>
      <span class="field__error" id="f-name-err">Please add your name.</span>
    </div>
    <div class="field">
      <label for="f-email">Email</label>
      <input id="f-email" name="email" type="email" autocomplete="email" inputmode="email" required>
      <span class="field__error" id="f-email-err">Please add an email address I can reply to.</span>
    </div>
    <div class="field">
      <label for="f-about">Regarding</label>
      <div class="select">
        <select id="f-about" name="regarding">
          <option value="General inquiry">General inquiry</option>
          <optgroup label="A specific work">${options}</optgroup>
          <option value="Collaboration">Collaboration</option>
          <option value="Just saying hello">Just saying hello</option>
        </select>
      </div>
    </div>
    <div class="field">
      <label for="f-msg">Message</label>
      <textarea id="f-msg" name="message" rows="6" required></textarea>
      <span class="field__error" id="f-msg-err">Please write a short message.</span>
    </div>
    <div class="form__foot">
      <button class="btn" type="submit"><span data-btn-label>Send message</span> ${arrow()}</button>
      <p class="form__status" data-status role="status" aria-live="polite"></p>
    </div>
    <p class="form__privacy">Your details are used only to reply to you, and are never shared.</p>
    <div class="form__done" data-done hidden tabindex="-1">
      <p class="h3">${esc(c.success)}</p>
      <p><a class="link" href="/work/">Back to the work ${arrow()}</a></p>
    </div>
  </form>
  <script type="application/json" id="works-data">${thumbs}</script>
</section>
`;
}

export function thanks(site, { label = 'Contact', text = site.copy.contact.success } = {}) {
  return `
<section class="simple wrap">
  <p class="label">${esc(label)}</p>
  <h1 class="display">Thank you.</h1>
  <p class="lead">${esc(text)}</p>
  <p><a class="link link--lg" href="/work/">Back to the work ${arrow()}</a></p>
</section>`;
}

export function notFound() {
  return `
<section class="simple wrap">
  <p class="label">Error 404</p>
  <h1 class="display">Nothing here<br><em>but fog.</em></h1>
  <p class="lead">The page you were looking for has moved or no longer exists.</p>
  <p><a class="link link--lg" href="/work/">See the work ${arrow()}</a></p>
</section>`;
}

/* ——— Portfolio (print catalogue → PDF) ——————————————————————————————— */

/** Screen gets WebP; print (and so the PDF) gets the JPEG, which Chrome embeds without re-encoding. */
const pic = (image, alt, loading = 'lazy', style = '') =>
  `<picture><source media="print" srcset="${image.jpg}"><source type="image/webp" srcset="${image.sources.map((s) => `${s.url} ${s.w}w`).join(', ')}" sizes="(max-width: 760px) 92vw, 60vw"><img src="${image.jpg}" alt="${esc(alt)}" width="${image.w}" height="${image.h}" loading="${loading}" decoding="async"${style ? ` style="${style}"` : ''}></picture>`;

export function catalogue(site, works, portrait, trio) {
  const year = new Date().getFullYear();
  const host = site.url.replace(/^https?:\/\/(www\.)?/, '');
  const hang = (list, maxH) =>
    list
      .map((a) => {
        const h = Math.min(1, Math.sqrt(0.51 / a.image.aspect)) * maxH;
        return `<span class="hang__item" style="height:${h.toFixed(2)}cqw;--h-m:${(h / maxH).toFixed(3)};aspect-ratio:${a.image.w}/${a.image.h}">${pic(a.image, '', 'lazy')}</span>`;
      })
      .join('');
  const page = (n, total) => `<footer class="sheet__foot"><span>${esc(site.name)} · ${esc(site.series.name)}</span><span>${n} / ${total}</span></footer>`;
  const total = works.length + 3;
  const facts = (a) =>
    [
      ['Series', site.series.name],
      ['Subject', site.series.place],
      a.medium && ['Medium', a.medium],
      a.size && ['Size', sizeLabel(a.size)],
      a.year && ['Year', a.year],
      ['Status', statusLabel(a) + (price(a) ? ` · ${price(a)}` : '')],
    ]
      .filter(Boolean)
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
      .join('');

  return `
<div class="doc-bar wrap">
  <p class="label">Portfolio</p>
  <h1 class="display">${esc(site.series.name)}</h1>
  <p class="doc-bar__lede">The complete series as a printable portfolio, for galleries, curators and collectors.</p>
  <p class="doc-bar__actions">${
    site.catalogue ? `<a class="btn" href="${site.catalogue.url}" download>Download PDF <span class="doc-bar__size">${site.catalogue.size}</span> ${arrow()}</a>` : ''
  }</p>
</div>
<section class="doc" aria-label="Portfolio pages">
  <section class="sheet sheet--cover">
    <p class="sheet__top"><span>Portfolio</span><span>${esc(host)}</span></p>
    <div class="hang">${hang(trio, 22)}</div>
    <div class="cover__text">
      <p class="cover__name">${esc(site.name)}</p>
      <p class="cover__sub">${esc(site.series.name)} <em>${esc(site.series.place)}</em></p>
    </div>
    <p class="sheet__top sheet__bottom"><span>${works.length} paintings</span><span>${year}</span></p>
  </section>

  <section class="sheet sheet--text">
    <div class="text__col">
      <p class="sheet__k">The work</p>
      <p class="text__lead">${md(site.copy.home.statement)}</p>
      <p class="sheet__k">The artist</p>
      <p class="text__body">${md(site.copy.about.intro)}</p>
    </div>
    <div class="text__col">
      <p class="sheet__k">Contents</p>
      <ol class="contents">${works.map((a, i) => `<li><span>No. ${a.n}</span><em>${esc(a.descriptor)}</em><span>${i + 3}</span></li>`).join('')}</ol>
    </div>
    ${page(2, total)}
  </section>

${works
  .map(
    (a, i) => `  <section class="sheet sheet--work">
    <div class="sheet__stage" style="background:color-mix(in oklab, #ecede7 86%, ${a.image.palette[0]})">
      ${pic(a.image, a.alt, 'lazy', `aspect-ratio:${a.image.w}/${a.image.h};--ar:${a.image.aspect.toFixed(4)}`)}
    </div>
    <div class="sheet__label">
      <p class="sheet__k">No. ${a.n} of ${works.length}</p>
      <h2 class="sheet__title">${esc(a.title)}</h2>
      <p class="sheet__desc">${esc(a.descriptor)}</p>
      <dl class="sheet__facts">${facts(a)}</dl>
      <p class="sheet__note">${esc(a.description)}</p>
      <p class="sheet__pal">${a.image.palette.slice(0, 5).map((c) => `<i style="background:${c}"></i>`).join('')}</p>
      <p class="sheet__url">${esc(host)}${a.url}</p>
    </div>
    ${page(i + 3, total)}
  </section>`,
  )
  .join('\n')}

  <section class="sheet sheet--end">
    <div class="end__portrait">${pic(portrait, `Portrait of ${site.name}`, 'lazy')}</div>
    <div class="end__text">
      <p class="sheet__k">Inquiries</p>
      <p class="end__lead">For availability and prices, please get in touch.</p>
      <dl class="sheet__facts">
        <div><dt>Web</dt><dd>${esc(host)}/contact</dd></div>
        ${site.email ? `<div><dt>Email</dt><dd>${esc(site.email)}</dd></div>` : ''}
        ${site.instagram ? `<div><dt>Instagram</dt><dd>@${esc(site.instagram)}</dd></div>` : ''}
      </dl>
      <p class="end__fine">All works and images © ${esc(site.name)}, ${site.since}–${year}.</p>
    </div>
    ${page(total, total)}
  </section>
</section>
`;
}
