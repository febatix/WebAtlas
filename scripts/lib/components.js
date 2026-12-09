'use strict';

// HTML components and page shell. Every page is assembled from these pieces.

const fs = require('fs');
const path = require('path');
const {
  site,
  categories,
  websites,
  categoryBySlug,
  categoryColor,
  categoryCount,
  logoFor,
  SITE_URL,
  EDITION,
  LAST_UPDATED,
  ASSET_VERSION,
  SRC_DIR,
  esc,
  formatDate,
  pad
} = require('./context');

const LANGUAGES = [
  ['en', 'English'],
  ['hi', 'हिन्दी'],
  ['bn', 'বাংলা'],
  ['ta', 'தமிழ்'],
  ['te', 'తెలుగు'],
  ['mr', 'मराठी'],
  ['gu', 'ગુજરાતી'],
  ['es', 'Español'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['ja', '日本語'],
  ['ar', 'العربية']
];

const icons = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="11" cy="11" r="6.4"/><path d="m15.8 15.8 4.7 4.7" stroke-linecap="round"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6.5 3.5h11v17L12 16.4l-5.5 4.1z" stroke-linejoin="round"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" stroke-linecap="round"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 14.2A8.4 8.4 0 0 1 9.8 4a8.5 8.5 0 1 0 10.2 10.2z" stroke-linejoin="round"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3.5 7h17M3.5 12h17M3.5 17h17" stroke-linecap="round"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7"/><rect x="13.5" y="3.5" width="7" height="7"/><rect x="3.5" y="13.5" width="7" height="7"/><rect x="13.5" y="13.5" width="7" height="7"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16" stroke-linecap="round"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="1"/><path d="M15.5 5.5v-1a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h1"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 2.6 14.6 0 17M12 3.5c-2.6 2.4-2.6 14.6 0 17"/></svg>'
};

function icon(name) {
  return icons[name] || '';
}

function brandMarkSvg(className = 'brand-mark') {
  return `<svg class="${className}" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <circle cx="20" cy="20" r="16.5" stroke="currentColor" stroke-width="1.4"/>
    <path d="M20 1.5v3.2M20 35.3v3.2M1.5 20h3.2M35.3 20h3.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M10.5 27.5c5.9-1.4 7-13.4 19.2-14.9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2.2 3"/>
    <circle cx="29.7" cy="12.6" r="3.4" fill="var(--accent)"/>
  </svg>`;
}

function optionList(selected = 'en') {
  return LANGUAGES.map(([code, label]) => (
    `<option value="${esc(code)}"${code === selected ? ' selected' : ''}>${esc(label)}</option>`
  )).join('');
}

function navLink(href, label, active) {
  return `<a href="${href}"${active ? ' aria-current="page"' : ''}>${label}</a>`;
}

function renderLogoTile(slug, name, rootPrefix, modifier = '') {
  const logo = logoFor(slug);
  const classes = `site-logo${modifier ? ` ${modifier}` : ''}`;
  if (!logo) {
    const monogram = esc((name || '?').trim().charAt(0).toUpperCase());
    return `<span class="${classes} site-logo--monogram" aria-hidden="true">${monogram}</span>`;
  }
  return `<span class="${classes}" aria-hidden="true"><img src="${rootPrefix}${esc(logo.file)}" alt="" width="56" height="56" loading="lazy" decoding="async"></span>`;
}

function renderPaletteIndex(rootPrefix) {
  const index = {
    sites: websites.map((website) => {
      const category = categoryBySlug.get(website.category);
      return {
        k: 'Site',
        s: website.slug,
        n: website.name,
        d: website.domain,
        u: website.url,
        h: `${rootPrefix}sites/${website.slug}.html`,
        c: categoryColor(website.category),
        cn: category ? category.name : website.category,
        p: website.pricing,
        f: website.featured ? 1 : 0,
        l: logoFor(website.slug) ? `${rootPrefix}${logoFor(website.slug).file}` : null
      };
    }),
    categories: categories.map((category) => ({
      k: 'Discipline',
      n: category.name,
      h: `${rootPrefix}categories/${category.slug}.html`,
      c: categoryColor(category.slug),
      count: categoryCount(category.slug)
    })),
    pages: [
      { k: 'Page', n: 'Directory', h: `${rootPrefix}index.html` },
      { k: 'Section', n: 'Categories', h: `${rootPrefix}index.html#categories` },
      { k: 'Page', n: 'My collection', h: `${rootPrefix}collection.html` },
      { k: 'Page', n: 'About the atlas', h: `${rootPrefix}about.html` },
      { k: 'Page', n: 'Terms and independence', h: `${rootPrefix}terms.html` },
      { k: 'Page', n: 'Privacy policy', h: `${rootPrefix}privacy.html` }
    ]
  };
  return JSON.stringify(index).replace(/</g, '\\u003c');
}

function renderThemeScript() {
  return `<script>(function(){try{var key="webatlas_theme",saved=localStorage.getItem(key),theme=(saved==="dark"||saved==="light")?saved:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;var meta=document.getElementById("theme-color");if(meta)meta.setAttribute("content",theme==="dark"?"#12110d":"#f5f1e7");}catch(error){}})();</script>`;
}

function renderHeader(rootPrefix, activeNav) {
  const desktopLang = `<div class="lang-control">
    <span class="lang-icon" aria-hidden="true">${icon('globe')}</span>
    <label class="visually-hidden" for="lang-select">Language</label>
    <select class="lang-select notranslate" id="lang-select" data-lang-select aria-label="Translate this page">${optionList()}</select>
  </div>`;

  return `<header class="site-header" data-site-header>
  <div class="header-inner">
    <a class="brand" href="${rootPrefix}index.html" aria-label="${esc(site.siteName)} home">
      ${brandMarkSvg()}
      <span class="brand-lockup">
        <span class="brand-name notranslate">${esc(site.siteName)}</span>
        <span class="brand-edition">${esc(EDITION)}</span>
      </span>
    </a>

    <nav class="primary-nav" aria-label="Primary navigation">
      ${navLink(`${rootPrefix}index.html`, 'Directory', activeNav === 'home')}
      ${navLink(`${rootPrefix}index.html#categories`, 'Disciplines', activeNav === 'categories')}
      ${navLink(`${rootPrefix}about.html`, 'About', activeNav === 'about')}
    </nav>

    <div class="header-tools">
      <a class="saved-link" href="${rootPrefix}collection.html" data-saved-link aria-label="Open your collection"${activeNav === 'collection' ? ' aria-current="page"' : ''}>
        ${icon('bookmark')}
        <span class="saved-link-text">Collection</span>
        <span class="saved-badge" data-saved-count>0</span>
      </a>

      ${desktopLang}

      <button class="icon-button theme-toggle" type="button" data-theme-toggle aria-pressed="false" aria-label="Switch color theme">
        <span class="theme-icon theme-icon--sun">${icon('sun')}</span>
        <span class="theme-icon theme-icon--moon">${icon('moon')}</span>
      </button>

      <button class="icon-button menu-button" type="button" id="menu-toggle" aria-expanded="false" aria-controls="nav-group" aria-label="Open navigation">
        ${icon('menu')}
      </button>
    </div>
  </div>

  <div class="mobile-panel" id="nav-group">
    <nav class="mobile-nav" aria-label="Mobile navigation">
      ${navLink(`${rootPrefix}index.html`, 'Directory', activeNav === 'home')}
      ${navLink(`${rootPrefix}index.html#categories`, 'Disciplines', activeNav === 'categories')}
      ${navLink(`${rootPrefix}collection.html`, 'My collection', activeNav === 'collection')}
      ${navLink(`${rootPrefix}about.html`, 'About', activeNav === 'about')}
      ${navLink(`${rootPrefix}terms.html`, 'Terms', activeNav === 'terms')}
      ${navLink(`${rootPrefix}privacy.html`, 'Privacy', activeNav === 'privacy')}
    </nav>
    <div class="mobile-panel-tools">
      <div class="mobile-lang">
        <span class="mobile-lang-label">Language</span>
        <label class="visually-hidden" for="lang-select-mobile">Language</label>
        <select class="lang-select notranslate" id="lang-select-mobile" data-lang-select aria-label="Translate this page">${optionList()}</select>
      </div>
      <a class="mobile-saved" href="${rootPrefix}collection.html">
        ${icon('bookmark')} My collection <span data-saved-count>0</span>
      </a>
    </div>
  </div>
</header>`;
}

function renderFooter(rootPrefix) {
  const categoryLinks = categories.map((category) => (
    `<a href="${rootPrefix}categories/${category.slug}.html">${esc(category.name)}</a>`
  )).join('');

  return `<footer class="site-footer">
  <div class="shell footer-grid">
    <div class="footer-brand">
      <a class="brand brand--footer" href="${rootPrefix}index.html">
        ${brandMarkSvg()}
        <span class="brand-lockup">
          <span class="brand-name notranslate">${esc(site.siteName)}</span>
          <span class="brand-edition">${esc(EDITION)}</span>
        </span>
      </a>
      <p>${esc(site.description)}</p>
      <p class="footer-note">Built by Mukund, an independent developer. No sponsor, no paid placements, no tracking.</p>
    </div>

    <nav class="footer-col" aria-label="Directory">
      <h2>Directory</h2>
      <a href="${rootPrefix}index.html">All websites</a>
      <a href="${rootPrefix}index.html#directory">Browse the index</a>
      <a href="${rootPrefix}collection.html">My collection</a>
      <a href="${rootPrefix}about.html">About the atlas</a>
    </nav>

    <nav class="footer-col" aria-label="Disciplines">
      <h2>Disciplines</h2>
      ${categoryLinks}
    </nav>
  </div>

  <div class="shell footer-base">
    <span>${esc(EDITION)} · Last reviewed <time datetime="${esc(LAST_UPDATED)}">${esc(formatDate(LAST_UPDATED))}</time></span>
    <span class="notranslate">&copy; ${new Date().getFullYear()} ${esc(site.siteName)}</span>
    <a href="#top">Back to top <span aria-hidden="true">↑</span></a>
  </div>
</footer>`;
}

function renderPalette() {
  return `<dialog class="palette" id="command-palette" aria-labelledby="palette-heading">
  <div class="palette-panel">
    <h2 class="visually-hidden" id="palette-heading">Search ${esc(site.siteName)}</h2>
    <div class="palette-field">
      ${icon('search')}
      <label class="visually-hidden" for="palette-input">Search websites, disciplines, and pages</label>
      <input id="palette-input" type="text" placeholder="Search sites, disciplines, pages..." autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="palette-results" aria-autocomplete="list">
      <kbd>Esc</kbd>
    </div>
    <div class="palette-results" id="palette-results" role="listbox" aria-label="Search results"></div>
    <div class="palette-foot">
      <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
      <span><kbd>↵</kbd> Open</span>
      <span class="palette-foot-brand">${esc(site.siteName)} index</span>
    </div>
  </div>
</dialog>`;
}

function renderLayout({
  title,
  description,
  canonicalPath,
  rootPrefix,
  activeNav,
  bodyHtml,
  jsonLd = null,
  noindex = false,
  pageType = 'default'
}) {
  const fullTitle = title === site.siteName
    ? `${site.siteName} · ${site.tagline}`
    : `${title} · ${site.siteName}`;
  const canonicalUrl = `${SITE_URL}${canonicalPath}`;
  const pngOgExists = fs.existsSync(path.join(SRC_DIR, 'assets', 'og-cover.png'));
  const ogPath = pngOgExists ? '/assets/og-cover.png' : (site.defaultOgImage || '/assets/og-cover.svg');
  const ogImageUrl = `${SITE_URL}${ogPath}`;
  const appleIconExists = fs.existsSync(path.join(SRC_DIR, 'assets', 'icon-192.png'));
  const ldScripts = (Array.isArray(jsonLd) ? jsonLd : [jsonLd])
    .filter(Boolean)
    .map((object) => `<script type="application/ld+json">\n${JSON.stringify(object, null, 2)}\n</script>`)
    .join('\n  ');
  const readingBar = pageType === 'detail'
    ? '<div class="reading-bar" data-reading-bar aria-hidden="true"><span></span></div>'
    : '';

  return `<!DOCTYPE html>
<html lang="${esc(site.language || 'en')}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="${esc(site.author)}">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  ${noindex ? '<meta name="robots" content="noindex, follow">' : ''}
  <meta name="theme-color" content="#f5f1e7" id="theme-color">
  <meta name="color-scheme" content="light dark">

  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_GB">
  <meta property="og:site_name" content="${esc(site.siteName)}">
  <meta property="og:title" content="${esc(fullTitle)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <meta property="og:image" content="${esc(ogImageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(fullTitle)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(ogImageUrl)}">

  <link rel="icon" type="image/svg+xml" href="${rootPrefix}assets/favicon.svg">
  ${appleIconExists ? `<link rel="apple-touch-icon" href="${rootPrefix}assets/icon-192.png">` : ''}
  <link rel="manifest" href="${rootPrefix}manifest.webmanifest">
  <link rel="alternate" type="application/rss+xml" title="${esc(site.siteName)} updates" href="${rootPrefix}feed.xml">

  <link rel="preload" href="${rootPrefix}fonts/inter-var.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${rootPrefix}fonts/fraunces-var.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${rootPrefix}css/style.css?v=${ASSET_VERSION}">
  ${renderThemeScript()}
  ${ldScripts}
</head>
<body id="top" class="page page--${esc(pageType)}" data-root="${rootPrefix}">
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <div id="google_translate_element" class="google-translate-host" aria-hidden="true"></div>
  ${readingBar}

  ${renderHeader(rootPrefix, activeNav)}

  <main id="main-content" class="site-main">
${bodyHtml}
  </main>

  ${renderFooter(rootPrefix)}

  ${renderPalette()}
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <button class="back-to-top" type="button" data-back-to-top aria-label="Back to top">↑</button>

  <script type="application/json" id="atlas-index">${renderPaletteIndex(rootPrefix)}</script>
  <script src="${rootPrefix}js/app.js?v=${ASSET_VERSION}" defer></script>
</body>
</html>
`;
}

function renderSiteCard(item, index, rootPrefix) {
  const category = categoryBySlug.get(item.category);
  const categoryName = category ? category.name : item.category;
  const searchBlob = [
    item.name,
    item.domain,
    item.tagline,
    item.summary,
    item.bestFor,
    categoryName,
    item.pricing,
    ...(item.keyFeatures || []),
    ...(item.detailedGuide || [])
  ].join(' ').replace(/\s+/g, ' ').toLowerCase();

  return `<article class="site-card${item.featured ? ' is-featured' : ''}"
      data-site-card
      data-slug="${esc(item.slug)}"
      data-name="${esc(item.name)}"
      data-domain="${esc(item.domain)}"
      data-category="${esc(item.category)}"
      data-pricing="${esc(item.pricing)}"
      data-updated="${esc(item.updatedAt || item.addedAt || '')}"
      data-featured="${item.featured ? '1' : '0'}"
      data-order="${esc(category ? category.order : 999)}"
      data-search="${esc(searchBlob)}"
      style="--cat:${esc(categoryColor(item.category))}">
    <div class="card-top">
      <span class="card-index" data-card-index>${pad(index + 1)}</span>
      ${item.featured ? '<span class="card-pick" title="Editor\'s pick" aria-label="Editor\'s pick">◆</span>' : ''}
      <span class="card-category"><span class="dot" aria-hidden="true"></span>${esc(categoryName)}</span>
      <button class="save-button" type="button" data-save="${esc(item.slug)}" data-name="${esc(item.name)}" aria-pressed="false" aria-label="Save ${esc(item.name)} for later" title="Save for later">
        ${icon('bookmark')}
      </button>
    </div>
    <div class="card-heading">
      ${renderLogoTile(item.slug, item.name, rootPrefix, 'site-logo--card')}
      <div class="card-heading-text">
        <h3 class="card-title"><a href="${rootPrefix}sites/${esc(item.slug)}.html" class="notranslate" data-hl="name">${esc(item.name)}</a></h3>
        <p class="card-domain"><span class="notranslate">${esc(item.domain)}</span></p>
      </div>
    </div>
    <p class="card-tagline" data-hl="tagline">${esc(item.tagline)}</p>
    <div class="card-foot">
      <span class="price-badge" data-price="${esc(item.pricing)}">${esc(item.pricing)}</span>
      <div class="card-actions">
        <a class="text-link" href="${rootPrefix}sites/${esc(item.slug)}.html">Field guide <span aria-hidden="true">→</span></a>
        <a class="text-link text-link--muted" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Visit <span aria-hidden="true">↗</span></a>
      </div>
    </div>
  </article>`;
}

function renderCategoryCard(category, index, rootPrefix) {
  return `<a class="category-card" href="${rootPrefix}categories/${esc(category.slug)}.html" style="--cat:${esc(categoryColor(category.slug))}">
    <div class="category-card-top">
      <span class="category-index">Discipline ${pad(index + 1)}</span>
      <span class="category-dot" aria-hidden="true"></span>
    </div>
    <h3>${esc(category.name)}</h3>
    <p>${esc(category.description)}</p>
    <div class="category-card-foot">
      <span>${categoryCount(category.slug)} ${categoryCount(category.slug) === 1 ? 'site' : 'sites'}</span>
      <span>Browse <span aria-hidden="true">→</span></span>
    </div>
  </a>`;
}

function renderNewRow(item, rootPrefix) {
  const category = categoryBySlug.get(item.category);
  return `<li class="new-row">
    <time class="new-date" datetime="${esc(item.addedAt || item.updatedAt || '')}">${esc(formatDate(item.addedAt || item.updatedAt, 'short'))}</time>
    <a class="new-name notranslate" href="${rootPrefix}sites/${esc(item.slug)}.html">${esc(item.name)}</a>
    <span class="new-category" style="--cat:${esc(categoryColor(item.category))}"><span class="dot" aria-hidden="true"></span>${esc(category ? category.name : item.category)}</span>
  </li>`;
}

function renderBreadcrumbs(items) {
  return `<nav class="breadcrumbs" aria-label="Breadcrumb">${items.map((item, index) => {
    const separator = index > 0 ? '<span class="breadcrumb-sep" aria-hidden="true">/</span>' : '';
    if (item.href) return `${separator}<a href="${item.href}">${esc(item.label)}</a>`;
    return `${separator}<span aria-current="page">${esc(item.label)}</span>`;
  }).join('')}</nav>`;
}

function renderPager(previous, next, options = {}) {
  const previousLabel = options.previousLabel || 'Previous';
  const nextLabel = options.nextLabel || 'Next';
  return `<nav class="pager" aria-label="${esc(options.ariaLabel || 'Previous and next')}">
    ${previous ? `<a class="pager-link pager-link--previous" href="${previous.href}">
      <span class="pager-label">${icon('arrowLeft')} ${esc(previousLabel)}</span>
      <strong>${esc(previous.label)}</strong>
    </a>` : '<span class="pager-spacer" aria-hidden="true"></span>'}
    ${next ? `<a class="pager-link pager-link--next" href="${next.href}">
      <span class="pager-label">${esc(nextLabel)} ${icon('arrowRight')}</span>
      <strong>${esc(next.label)}</strong>
    </a>` : '<span class="pager-spacer" aria-hidden="true"></span>'}
  </nav>`;
}

module.exports = {
  LANGUAGES,
  icon,
  brandMarkSvg,
  renderLayout,
  renderSiteCard,
  renderCategoryCard,
  renderNewRow,
  renderLogoTile,
  renderBreadcrumbs,
  renderPager
};
