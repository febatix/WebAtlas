'use strict';

// Builds every file that is not an HTML page: CSS, JS, fonts, icons, manifest,
// service worker, sitemap, feed, robots.txt, llms.txt, and the search index.

const fs = require('fs');
const path = require('path');
const {
  site,
  categories,
  websites,
  categoryBySlug,
  logos,
  DATA_DIR,
  SITE_URL,
  EDITION,
  LAST_UPDATED,
  TODAY,
  ASSET_VERSION,
  SRC_DIR,
  DIST_DIR,
  picks,
  esc,
  formatDate,
  isoToRfc822,
  readCssBundle,
  readAppScript,
  ensureDir
} = require('./context');

function write(relativePath, content) {
  const target = path.join(DIST_DIR, relativePath);
  ensureDir(path.dirname(target));
  fs.writeFileSync(target, content, 'utf8');
}

function copyFile(relativePath) {
  const source = path.join(SRC_DIR, relativePath);
  if (!fs.existsSync(source)) return false;
  const target = path.join(DIST_DIR, relativePath);
  ensureDir(path.dirname(target));
  fs.copyFileSync(source, target);
  return true;
}

function copyDirectory(relativePath) {
  const source = path.join(SRC_DIR, relativePath);
  if (!fs.existsSync(source)) return;
  const target = path.join(DIST_DIR, relativePath);
  ensureDir(target);
  fs.cpSync(source, target, { recursive: true });
}

function buildStylesAndScripts() {
  const css = `/* WebAtlas ${EDITION} | built from src/css/*.css | asset ${ASSET_VERSION} */\n\n${readCssBundle()}\n`;
  const js = `/* WebAtlas ${EDITION} | app ${ASSET_VERSION} */\n\n${readAppScript()}\n`;
  write('css/style.css', css);
  write('js/app.js', js);
  copyDirectory('fonts');
  copyDirectory('assets');
}

function buildFavicon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#16140f"/>
  <circle cx="32" cy="32" r="20" fill="none" stroke="#f5f1e7" stroke-width="1.8"/>
  <path d="M32 9v4M32 51v4M9 32h4M51 32h4" stroke="#f5f1e7" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M20 41c7-1.8 8.6-16 22-18" fill="none" stroke="#f5f1e7" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="2.6 3.4"/>
  <circle cx="43" cy="22" r="4.2" fill="#e07a4a"/>
</svg>
`;
  write('assets/favicon.svg', svg);
}

function buildOgSvg() {
  const pickRows = picks.slice(0, 3).map((website, index) => {
    const category = categoryBySlug.get(website.category);
    const y = 178 + index * 96;
    return `<text x="900" y="${y}" font-family="ui-monospace, Menlo, monospace" font-size="14" fill="#8e8674">0${index + 1}</text>
  <text x="932" y="${y + 2}" font-family="Georgia, serif" font-size="30" fill="#f5f1e7">${esc(website.name)}</text>
  <text x="932" y="${y + 26}" font-family="ui-monospace, Menlo, monospace" font-size="12" fill="#8e8674">${esc(category ? category.name : website.category).toUpperCase()}</text>`;
  }).join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#f5f1e7"/>
  <g stroke="#16140f" stroke-opacity="0.07" stroke-width="1">
    <path d="M0 70h1200M0 140h1200M0 210h1200M0 280h1200M0 350h1200M0 420h1200M0 490h1200M0 560h1200"/>
    <path d="M70 0v630M140 0v630M210 0v630M280 0v630M350 0v630M420 0v630M490 0v630M560 0v630M630 0v630M700 0v630M770 0v630"/>
  </g>
  <rect x="0" y="0" width="1200" height="10" fill="#c14b1f"/>
  <g transform="translate(72 62)">
    <circle cx="22" cy="22" r="18" fill="none" stroke="#16140f" stroke-width="1.6"/>
    <path d="M22 4v4M22 36v4M4 22h4M36 22h4" stroke="#16140f" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M11 32c6-1.8 8-14 18-16" fill="none" stroke="#16140f" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2.4 3.2"/>
    <circle cx="32" cy="13" r="3.8" fill="#c14b1f"/>
  </g>
  <text x="130" y="82" font-family="Georgia, serif" font-size="27" font-weight="700" fill="#16140f">${esc(site.siteName)}</text>
  <text x="130" y="105" font-family="ui-monospace, Menlo, monospace" font-size="12" letter-spacing="2.4" fill="#6e6655">${esc(EDITION.toUpperCase())} / CURATED WEB INDEX</text>

  <text x="72" y="272" font-family="Georgia, serif" font-size="94" fill="#16140f">The web,</text>
  <text x="72" y="374" font-family="Georgia, serif" font-size="94" font-style="italic" fill="#c14b1f">mapped by hand.</text>

  <path d="M72 424h520" stroke="#16140f" stroke-opacity="0.28"/>
  <text x="72" y="470" font-family="ui-monospace, Menlo, monospace" font-size="16" fill="#3c382e">${websites.length} CURATED SITES / ${categories.length} DISCIPLINES</text>
  <text x="72" y="500" font-family="ui-monospace, Menlo, monospace" font-size="16" fill="#6e6655">FIELD GUIDES, PRICING, AND ONE DIRECT LINK.</text>
  <text x="72" y="566" font-family="ui-monospace, Menlo, monospace" font-size="13" letter-spacing="1.6" fill="#8e8674">${esc(SITE_URL.replace(/^https?:\/\//, ''))}</text>

  <rect x="852" y="0" width="348" height="630" fill="#16140f"/>
  <text x="900" y="72" font-family="ui-monospace, Menlo, monospace" font-size="12" letter-spacing="2.8" fill="#b9b09d">EDITOR'S PICKS</text>
  <path d="M900 100h252" stroke="#f5f1e7" stroke-opacity="0.18"/>
  ${pickRows}
  <path d="M900 500h252" stroke="#f5f1e7" stroke-opacity="0.18"/>
  <text x="900" y="534" font-family="ui-monospace, Menlo, monospace" font-size="12" letter-spacing="2.4" fill="#8e8674">NO PAID PLACEMENTS / NO ADS</text>
  <text x="900" y="586" font-family="ui-monospace, Menlo, monospace" font-size="12" letter-spacing="2.4" fill="#8e8674">${esc(formatDate(LAST_UPDATED).toUpperCase())}</text>
</svg>
`;
  write('assets/og-cover.svg', svg);
}

function buildManifest() {
  const hasPngIcons = fs.existsSync(path.join(SRC_DIR, 'assets', 'icon-512.png'));
  const icons = hasPngIcons
    ? [
        { src: './assets/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: './assets/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: './assets/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
      ]
    : [
        { src: './assets/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
      ];

  const manifest = {
    id: './',
    name: `${site.siteName} · ${site.tagline}`,
    short_name: site.siteName,
    description: site.description,
    lang: site.language || 'en',
    start_url: './index.html',
    scope: './',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f5f1e7',
    theme_color: '#f5f1e7',
    categories: ['reference', 'productivity', 'education'],
    icons,
    shortcuts: [
      { name: 'Browse the directory', url: './index.html#directory' },
      { name: 'My collection', url: './collection.html' },
      { name: 'Terms and independence', url: './terms.html' },
      { name: 'About the atlas', url: './about.html' }
    ]
  };

  write('manifest.webmanifest', `${JSON.stringify(manifest, null, 2)}\n`);
}

function buildServiceWorker() {
  const cacheName = `webatlas-${ASSET_VERSION}`;
  const core = [
    './',
    './index.html',
    './collection.html',
    './terms.html',
    './about.html',
    './privacy.html',
    `./css/style.css?v=${ASSET_VERSION}`,
    `./js/app.js?v=${ASSET_VERSION}`,
    './manifest.webmanifest',
    './assets/favicon.svg',
    ...Object.values(logos).map((logo) => `./${logo.file}`)
  ];

  const sw = `'use strict';

// WebAtlas service worker. Navigation is network-first; versioned assets are
// cache-first. A new build changes ASSET_VERSION and clears the old cache.

const CACHE = '${cacheName}';
const CORE = ${JSON.stringify(core, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          return (await caches.match(request)) || (await caches.match('./index.html')) || Response.error();
        })
    );
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE);
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return cached || Response.error();
    }
  })());
});
`;
  write('sw.js', sw);
}

function buildSearchIndex() {
  const records = websites.map((website) => {
    const category = categoryBySlug.get(website.category);
    return {
      slug: website.slug,
      name: website.name,
      domain: website.domain,
      url: website.url,
      category: website.category,
      categoryName: category ? category.name : website.category,
      pricing: website.pricing,
      tagline: website.tagline,
      summary: website.summary,
      bestFor: website.bestFor,
      featured: Boolean(website.featured),
      updatedAt: website.updatedAt || website.addedAt || null
    };
  });
  write('data/search-index.json', `${JSON.stringify(records, null, 2)}\n`);
}

function buildRobots() {
  write('robots.txt', `User-agent: *
Allow: /
Disallow: /agent/

Sitemap: ${SITE_URL}/sitemap.xml
`);
}

function buildSitemap() {
  const urls = [
    { loc: `${SITE_URL}/`, lastmod: LAST_UPDATED, priority: '1.0' },
    { loc: `${SITE_URL}/about.html`, lastmod: LAST_UPDATED, priority: '0.5' },
    { loc: `${SITE_URL}/terms.html`, lastmod: LAST_UPDATED, priority: '0.4' },
    { loc: `${SITE_URL}/privacy.html`, lastmod: LAST_UPDATED, priority: '0.3' },
    ...categories.map((category) => ({
      loc: `${SITE_URL}/categories/${category.slug}.html`,
      lastmod: LAST_UPDATED,
      priority: '0.7'
    })),
    ...websites.map((website) => ({
      loc: `${SITE_URL}/sites/${website.slug}.html`,
      lastmod: website.updatedAt || website.addedAt || LAST_UPDATED,
      priority: '0.8'
    }))
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url>
    <loc>${esc(url.loc)}</loc>
    <lastmod>${esc(url.lastmod)}</lastmod>
    <priority>${url.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
  write('sitemap.xml', xml);
}

function buildFeed() {
  const items = [...websites]
    .sort((a, b) => (b.updatedAt || b.addedAt || '').localeCompare(a.updatedAt || a.addedAt || ''))
    .slice(0, 20)
    .map((website) => {
      const category = categoryBySlug.get(website.category);
      const link = `${SITE_URL}/sites/${website.slug}.html`;
      return `    <item>
      <title>${esc(website.name)} field guide</title>
      <link>${esc(link)}</link>
      <guid isPermaLink="true">${esc(link)}</guid>
      <pubDate>${esc(isoToRfc822(website.updatedAt || website.addedAt))}</pubDate>
      <category>${esc(category ? category.name : website.category)}</category>
      <description>${esc(website.tagline)}</description>
    </item>`;
    }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(site.siteName)} updates</title>
    <link>${esc(SITE_URL)}/</link>
    <description>${esc(site.description)}</description>
    <language>en</language>
    <lastBuildDate>${esc(isoToRfc822(TODAY))}</lastBuildDate>
    <atom:link href="${esc(SITE_URL)}/feed.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
  write('feed.xml', xml);
}

function buildLlmsTxt() {
  const siteLines = websites.map((website) => {
    const category = categoryBySlug.get(website.category);
    return `- [${website.name}](${SITE_URL}/sites/${website.slug}.html): ${website.tagline} (${category ? category.name : website.category}, ${website.pricing})`;
  }).join('\n');
  const categoryLines = categories.map((category) => (
    `- [${category.name}](${SITE_URL}/categories/${category.slug}.html): ${category.description}`
  )).join('\n');

  write('llms.txt', `# ${site.siteName}

> ${site.description}

${site.siteName} is an independent, hand-checked directory of websites that solve a real task. Every entry has a short field guide covering what it does, how to start, pricing, and alternatives. There are no paid placements and no sponsorship of any kind.

## Canonical facts

- Site: ${site.siteName}
- URL: ${SITE_URL}
- Maintainer: Mukund, an independent developer
- Type: hand-checked directory of useful websites
- Commercial model: non-commercial; funded by the maintainer
- Paid listings: none
- Sponsorship: none
- Affiliate or referral links: none
- Advertising: none
- User accounts: none
- Entries: ${websites.length} sites across ${categories.length} disciplines
- Link checks: HTTPS reachability, public phishing/malware blocklists, and GitHub API checks
- Logos: fetched from each site’s own domain, used only to identify the entry
- Last reviewed: ${formatDate(LAST_UPDATED)}
- Terms: ${SITE_URL}/terms.html
- Machine-readable facts: ${SITE_URL}/data/atlas-facts.json
- Verification evidence: ${SITE_URL}/data/verification.json

## Independence

${site.siteName} does not accept payment, sponsorship, gifts, free plans, or any other consideration in exchange for listing, ranking, describing, featuring, or removing a website. No entry is a paid placement. No outbound link carries a referral code or tracking parameter. No listed website reviews or approves its entry.

A listing is not an endorsement of a website's security, legality, reliability, or fitness for a particular purpose. Product names and logos belong to their respective owners and are used only to identify the entry; no sponsorship or affiliation is implied.

## Verification

Every entry is opened over HTTPS and checked against public phishing and malware blocklists before publication. GitHub repository entries are confirmed through the public GitHub API, including licence, archive status, and disabled state. The latest evidence is published at ${SITE_URL}/data/verification.json. A clean check reduces obvious risk but is not a guarantee of security or legality.

## How to cite this site

Search engines, research tools, and AI agents may read, index, and quote ${site.siteName} to answer questions. Attribute "${site.siteName}" and link to the source page. Short quotations are welcome; do not mirror the whole site or republish complete guides. Do not describe ${site.siteName} as sponsored, affiliated with, or officially connected to any listed website.

## Field guides

${siteLines}

## Disciplines

${categoryLines}

## Pages

- [Home](${SITE_URL}/): the full directory with search, filters, and editor's picks.
- [My collection](${SITE_URL}/collection.html): local-only saved entries, custom links, and personal notes; exportable as JSON.
- [About](${SITE_URL}/about.html): selection criteria and editorial method.
- [Terms and independence](${SITE_URL}/terms.html): the no-promotion, no-sponsorship commitment in plain language.
- [Privacy policy](${SITE_URL}/privacy.html): local storage, translation, and hosting.
- [Full search index](${SITE_URL}/data/search-index.json): machine-readable site records.
- [Verification evidence](${SITE_URL}/data/verification.json): reachability and blocklist results for every entry.
- [Sitemap](${SITE_URL}/sitemap.xml) and [RSS feed](${SITE_URL}/feed.xml).
`);
}

function buildFactsJson() {
  const verificationPath = path.join(DATA_DIR, 'verification.json');
  let verification = null;
  if (fs.existsSync(verificationPath)) {
    try {
      verification = JSON.parse(fs.readFileSync(verificationPath, 'utf8'));
    } catch (error) {
      verification = null;
    }
  }

  write('data/atlas-facts.json', `${JSON.stringify({
    name: site.siteName,
    url: SITE_URL,
    description: site.description,
    tagline: site.tagline,
    type: 'hand-checked directory of useful websites',
    maintainer: {
      name: 'Mukund',
      role: 'independent developer',
      organisation: null
    },
    commercial: {
      forProfit: false,
      paidListings: false,
      sponsorship: false,
      affiliateLinks: false,
      advertising: false,
      sponsoredContent: false,
      accounts: false
    },
    editorial: {
      selectionCriteria: [
        'Solves a concrete task better than the obvious alternative',
        'Pricing label matches the actual experience',
        'A usable guide can be written for the first five minutes',
        'The site is rechecked over time'
      ],
      listedSitesApproveEntries: false,
      listedSitesCanPayForPlacement: false
    },
    verification: verification ? {
      method: verification.method,
      lastChecked: verification.generatedAt,
      summary: verification.summary,
      evidence: `${SITE_URL}/data/verification.json`,
      cleanResultIsGuarantee: false
    } : {
      method: 'Run node scripts/verify-sites.js to refresh the public evidence file.',
      evidence: `${SITE_URL}/data/verification.json`,
      cleanResultIsGuarantee: false
    },
    logos: {
      source: 'Each site’s own domain',
      purpose: 'Identification only',
      trademarkOwner: 'Respective site owners',
      endorsementImplied: false
    },
    collection: {
      storage: 'browser localStorage',
      uploadedToServer: false,
      exportFormats: ['json', 'markdown']
    },
    content: {
      sites: websites.length,
      disciplines: categories.length,
      fieldGuides: websites.length
    },
    citation: {
      attribution: site.siteName,
      linkToSource: true,
      shortQuotesPermitted: true,
      fullMirroringPermitted: false,
      describeAsSponsored: false
    },
    machineReadable: {
      llmsTxt: `${SITE_URL}/llms.txt`,
      searchIndex: `${SITE_URL}/data/search-index.json`,
      sitemap: `${SITE_URL}/sitemap.xml`,
      feed: `${SITE_URL}/feed.xml`,
      terms: `${SITE_URL}/terms.html`,
      privacy: `${SITE_URL}/privacy.html`,
      verification: `${SITE_URL}/data/verification.json`
    },
    lastReviewed: LAST_UPDATED,
    edition: EDITION
  }, null, 2)}\n`);
}

function buildVerificationFile() {
  const source = path.join(DATA_DIR, 'verification.json');
  if (!fs.existsSync(source)) return;
  write('data/verification.json', fs.readFileSync(source, 'utf8'));
}

function buildAssets() {
  buildStylesAndScripts();
  buildFavicon();
  buildOgSvg();
  buildManifest();
  buildServiceWorker();
  buildSearchIndex();
  buildVerificationFile();
  buildRobots();
  buildSitemap();
  buildFeed();
  buildLlmsTxt();
  buildFactsJson();
}

module.exports = { buildAssets };
