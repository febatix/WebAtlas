'use strict';

// Page builders. Each function returns a complete HTML document written into dist/.

const fs = require('fs');
const path = require('path');
const {
  site,
  categories,
  websites,
  categoryBySlug,
  categoryColor,
  categoryCount,
  counts,
  picks,
  SITE_URL,
  EDITION,
  LAST_UPDATED,
  DIST_DIR,
  esc,
  formatDate,
  pad,
  ensureDir
} = require('./context');
const {
  icon,
  renderLayout,
  renderSiteCard,
  renderCategoryCard,
  renderNewRow,
  renderLogoTile,
  renderBreadcrumbs,
  renderPager
} = require('./components');

function sectionHead(kicker, title, note) {
  return `<div class="section-head">
    <p class="section-kicker">${kicker}</p>
    <div class="section-head-row">
      <h2 class="section-title">${title}</h2>
      ${note ? `<p class="section-note">${note}</p>` : ''}
    </div>
  </div>`;
}

function renderHeroBoard() {
  const pickItems = picks.map((website, index) => {
    const category = categoryBySlug.get(website.category);
    return `<li>
      <a href="./sites/${esc(website.slug)}.html">
        <span class="pick-index">${pad(index + 1)}</span>
        <span class="pick-copy">
          <span class="pick-name notranslate">${esc(website.name)}</span>
          <span class="pick-meta">${esc(category ? category.name : website.category)} <span class="pick-sep">/</span> ${esc(website.pricing)}</span>
        </span>
        <span class="pick-arrow" aria-hidden="true">↗</span>
      </a>
    </li>`;
  }).join('');

  return `<aside class="hero-board" aria-label="Editor's picks">
    <div class="board-top">
      <span class="board-label">Editor's picks</span>
      <span class="board-count">${pad(picks.length)} / ${pad(websites.length)}</span>
    </div>
    <ol class="pick-list">
      ${pickItems}
    </ol>
    <div class="board-foot">
      <span>All entries rechecked ${esc(formatDate(LAST_UPDATED, 'short'))}</span>
      <a href="#directory">Browse all ${websites.length} <span aria-hidden="true">→</span></a>
    </div>
  </aside>`;
}

function buildHomePage() {
  const tabs = [
    `<button class="chip is-active" type="button" data-category="all" aria-pressed="true">All <span class="chip-count">${websites.length}</span></button>`,
    ...categories.map((category) => (
      `<button class="chip" type="button" data-category="${esc(category.slug)}" aria-pressed="false">${esc(category.name)} <span class="chip-count">${categoryCount(category.slug)}</span></button>`
    )),
    `<button class="chip chip--saved" type="button" data-saved-filter aria-pressed="false">${icon('bookmark')} Saved <span class="chip-count" data-saved-count>0</span></button>`
  ].join('\n        ');

  const cards = websites.map((website, index) => renderSiteCard(website, index, './')).join('\n');
  const categoryCards = categories.map((category, index) => renderCategoryCard(category, index, './')).join('\n');
  const recent = [...websites]
    .sort((a, b) => (b.addedAt || b.updatedAt || '').localeCompare(a.addedAt || a.updatedAt || '') || a.name.localeCompare(b.name))
    .slice(0, 5);
  const newRows = recent.map((website) => renderNewRow(website, './')).join('\n');

  const bodyHtml = `    <section class="hero" aria-labelledby="hero-title">
      <div class="shell hero-grid">
        <div class="hero-copy">
          <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> Curated web index <span class="eyebrow-slash">/</span> ${esc(EDITION)}</p>
          <h1 class="hero-title" id="hero-title">The web,<br><em>mapped by hand.</em></h1>
          <p class="hero-lead">A working index of genuinely useful websites. Each entry gets a field guide, a clear price label, and one direct link. No listicle filler, no dead ends.</p>

          <div class="hero-search" role="search">
            <span class="hero-search-icon" aria-hidden="true">${icon('search')}</span>
            <label class="visually-hidden" for="directory-search">Search websites by name, task, or domain</label>
            <input id="directory-search" class="hero-search-input" type="search" placeholder="Search a site, task, or domain..." autocomplete="off" spellcheck="false">
            <button class="hero-search-clear" type="button" id="search-clear" hidden aria-label="Clear search">&times;</button>
            <kbd class="hero-search-key">/</kbd>
          </div>

          <div class="hero-meta">
            <dl class="hero-stats">
              <div><dt>Sites</dt><dd>${websites.length}</dd></div>
              <div><dt>Disciplines</dt><dd>${categories.length}</dd></div>
              <div><dt>Reviewed</dt><dd>${esc(formatDate(LAST_UPDATED, 'short'))}</dd></div>
            </dl>
            <p class="hero-hint">Search filters live. Press <kbd data-kbd>Ctrl K</kbd> for the full index.</p>
          </div>
        </div>

        ${renderHeroBoard()}
      </div>
    </section>

    <section id="directory" class="section directory-section" aria-labelledby="directory-heading">
      <div class="shell">
        ${sectionHead('01 <span aria-hidden="true">/</span> Directory', 'Every site, one field guide.', 'Filter by discipline, price, or a plain-language task. Everything here is opened and checked by hand.')}

        <div class="directory-toolbar" data-directory-toolbar>
          <div class="chip-row" role="group" aria-label="Filter by discipline">
            ${tabs}
          </div>
          <div class="toolbar-controls">
            <label class="select-control">
              <span>Price</span>
              <select id="pricing-filter" aria-label="Filter by pricing">
                <option value="all">All</option>
                <option value="Free">Free</option>
                <option value="Open Source">Open source</option>
                <option value="Freemium">Freemium</option>
                <option value="Paid">Paid</option>
              </select>
            </label>
            <label class="select-control">
              <span>Sort</span>
              <select id="sort-filter" aria-label="Sort websites">
                <option value="curated">Curated</option>
                <option value="az">A to Z</option>
                <option value="newest">Newest</option>
                <option value="category">Discipline</option>
              </select>
            </label>
            <div class="view-toggle" role="group" aria-label="Directory layout">
              <button type="button" data-view="grid" aria-pressed="true" aria-label="Grid view">${icon('grid')}</button>
              <button type="button" data-view="list" aria-pressed="false" aria-label="List view">${icon('list')}</button>
            </div>
          </div>
        </div>

        <div class="results-bar">
          <p class="results-count" id="results-count" role="status" aria-live="polite">${websites.length} sites</p>
          <button class="text-button" type="button" id="reset-filters" hidden>Reset filters</button>
        </div>

        <div class="directory-grid" id="directory-grid" data-directory="home" data-view="grid">
${cards}
        </div>

        <div class="empty-state" id="empty-state" hidden>
          <p class="empty-title" data-empty-title>Nothing on this part of the map.</p>
          <p class="empty-copy" data-empty-copy>Try a broader term, clear the price filter, or reset the view.</p>
          <button class="button button--ghost" type="button" id="empty-reset">Reset all filters</button>
        </div>
      </div>
    </section>

    <section id="categories" class="section category-section" aria-labelledby="categories-heading">
      <div class="shell">
        ${sectionHead('02 <span aria-hidden="true">/</span> Disciplines', 'Choose a direction.', 'Six working collections, each with its own field notes and price labels.')}
        <div class="category-grid">
${categoryCards}
        </div>
      </div>
    </section>

    <section class="section recent-section" aria-labelledby="recent-heading">
      <div class="shell recent-grid">
        <div class="recent-intro">
          <p class="section-kicker">03 <span aria-hidden="true">/</span> New to the atlas</p>
          <h2 class="section-title" id="recent-heading">Recently added,<br>recently checked.</h2>
          <p class="section-note">The newest entries in the index. Follow the <a href="./feed.xml">RSS feed</a> if you prefer to be told.</p>
        </div>
        <ol class="new-list">
${newRows}
        </ol>
      </div>
    </section>

    <section class="closing" aria-labelledby="closing-heading">
      <div class="shell closing-inner">
        <div>
          <p class="closing-kicker">The method</p>
          <p class="closing-text" id="closing-heading">Every entry is opened, tested, and written up by hand. No paid placements. If a site stops being useful, it leaves the atlas.</p>
        </div>
        <a class="button button--inverse" href="./about.html">Read the editorial method <span aria-hidden="true">→</span></a>
      </div>
    </section>`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: site.siteName,
      url: SITE_URL,
      description: site.description,
      inLanguage: site.language || 'en',
      publisher: {
        '@type': 'Person',
        name: site.author,
        description: 'Independent developer and maintainer of WebAtlas'
      },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/?q={search_term_string}` },
        'query-input': 'required name=search_term_string'
      }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${site.siteName} useful websites`,
      numberOfItems: websites.length,
      itemListElement: websites.map((website, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: website.name,
        url: `${SITE_URL}/sites/${website.slug}.html`
      }))
    }
  ];

  fs.writeFileSync(path.join(DIST_DIR, 'index.html'), renderLayout({
    title: site.siteName,
    description: site.description,
    canonicalPath: '/',
    rootPrefix: './',
    activeNav: 'home',
    pageType: 'home',
    jsonLd,
    bodyHtml
  }), 'utf8');
}

function buildCategoryPages() {
  const outDir = path.join(DIST_DIR, 'categories');
  ensureDir(outDir);

  categories.forEach((category, categoryIndex) => {
    const items = websites.filter((website) => website.category === category.slug);
    const cards = items.length
      ? items.map((website, index) => renderSiteCard(website, index, '../')).join('\n')
      : '';
    const previous = categories[(categoryIndex - 1 + categories.length) % categories.length];
    const next = categories[(categoryIndex + 1) % categories.length];

    const bodyHtml = `    <div class="shell breadcrumb-wrap">
      ${renderBreadcrumbs([
        { label: 'Directory', href: '../index.html' },
        { label: category.name }
      ])}
    </div>

    <header class="category-hero" style="--cat:${esc(categoryColor(category.slug))}">
      <div class="shell category-hero-grid">
        <div>
          <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> Discipline ${pad(categoryIndex + 1)} <span class="eyebrow-slash">/</span> ${items.length} ${items.length === 1 ? 'site' : 'sites'}</p>
          <h1 class="category-title">${esc(category.name)}</h1>
          <p class="category-lead">${esc(category.description)}</p>
        </div>
        <div class="category-plate" aria-hidden="true">
          <span class="category-plate-number">${pad(categoryIndex + 1)}</span>
          <span class="category-plate-label">Curated discipline</span>
        </div>
      </div>
    </header>

    <section class="section" aria-labelledby="category-sites-heading">
      <div class="shell">
        <div class="section-head">
          <p class="section-kicker">Field notes <span aria-hidden="true">/</span> ${items.length} entries</p>
          <div class="section-head-row">
            <h2 class="section-title" id="category-sites-heading">Sites in ${esc(category.name)}</h2>
            <p class="section-note">Search this discipline, or open any field guide for setup notes, features, and a direct link.</p>
          </div>
        </div>

        <div class="filter-line">
          <label class="search-inline" for="category-search">
            ${icon('search')}
            <span class="visually-hidden">Search ${esc(category.name)}</span>
            <input id="category-search" type="search" placeholder="Search in ${esc(category.name)}..." autocomplete="off" spellcheck="false">
          </label>
          <p class="results-count" id="category-results" role="status" aria-live="polite">${items.length} ${items.length === 1 ? 'site' : 'sites'}</p>
        </div>

        <div class="directory-grid" id="directory-grid" data-directory="category" data-view="grid">
${cards}
        </div>

        <div class="empty-state" id="empty-state" hidden>
          <p class="empty-title" data-empty-title>No sites match that search.</p>
          <p class="empty-copy" data-empty-copy>Try a broader term or clear the search field.</p>
          <button class="button button--ghost" type="button" id="empty-reset">Clear search</button>
        </div>
      </div>
    </section>

    <div class="shell pager-wrap">
      ${renderPager(
        { label: previous.name, href: `./${previous.slug}.html` },
        { label: next.name, href: `./${next.slug}.html` },
        { previousLabel: 'Previous discipline', nextLabel: 'Next discipline', ariaLabel: 'Disciplines' }
      )}
    </div>`;

    const jsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${category.name} websites`,
        description: category.description,
        url: `${SITE_URL}/categories/${category.slug}.html`,
        isPartOf: { '@type': 'WebSite', name: site.siteName, url: SITE_URL }
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${category.name} sites`,
        numberOfItems: items.length,
        itemListElement: items.map((website, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: website.name,
          url: `${SITE_URL}/sites/${website.slug}.html`
        }))
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Directory', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: category.name, item: `${SITE_URL}/categories/${category.slug}.html` }
        ]
      }
    ];

    fs.writeFileSync(path.join(outDir, `${category.slug}.html`), renderLayout({
      title: `${category.name} websites`,
      description: category.description,
      canonicalPath: `/categories/${category.slug}.html`,
      rootPrefix: '../',
      activeNav: 'categories',
      pageType: 'category',
      jsonLd,
      bodyHtml
    }), 'utf8');
  });
}

function buildWebsitePages() {
  const outDir = path.join(DIST_DIR, 'sites');
  ensureDir(outDir);

  websites.forEach((item, itemIndex) => {
    const category = categoryBySlug.get(item.category);
    const categoryName = category ? category.name : item.category;
    const related = websites
      .filter((website) => website.category === item.category && website.slug !== item.slug)
      .slice(0, 4);
    const alternatives = (item.alternatives || [])
      .map((slug) => websites.find((website) => website.slug === slug))
      .filter(Boolean);
    const more = related.filter((website) => !alternatives.some((alt) => alt.slug === website.slug)).slice(0, 4);
    const previous = websites[(itemIndex - 1 + websites.length) % websites.length];
    const next = websites[(itemIndex + 1) % websites.length];

    const guideSteps = item.detailedGuide.map((paragraph, index) => `<li>
          <span class="step-number" aria-hidden="true">${pad(index + 1)}</span>
          <p>${esc(paragraph)}</p>
        </li>`).join('\n        ');

    const featureItems = item.keyFeatures.map((feature) => `<li>${esc(feature)}</li>`).join('\n          ');

    const alternativeRows = alternatives.map((website) => `<li>
            <a href="./${esc(website.slug)}.html"><span class="notranslate">${esc(website.name)}</span><span class="related-domain notranslate">${esc(website.domain)}</span></a>
          </li>`).join('');

    const moreRows = more.map((website) => `<li>
            <a href="./${esc(website.slug)}.html"><span class="notranslate">${esc(website.name)}</span><span class="related-domain notranslate">${esc(website.domain)}</span></a>
          </li>`).join('');

    const bodyHtml = `    <div class="shell breadcrumb-wrap">
      ${renderBreadcrumbs([
        { label: 'Directory', href: '../index.html' },
        { label: categoryName, href: `../categories/${item.category}.html` },
        { label: item.name }
      ])}
    </div>

    <header class="detail-hero" style="--cat:${esc(categoryColor(item.category))}">
      <div class="shell detail-hero-grid">
        <div class="detail-copy">
          <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> ${esc(categoryName)} <span class="eyebrow-slash">/</span> ${esc(item.pricing)} <span class="eyebrow-slash">/</span> Field guide</p>
          <div class="detail-title-row">
            ${renderLogoTile(item.slug, item.name, '../', 'site-logo--detail')}
            <h1 class="detail-title notranslate">${esc(item.name)}</h1>
          </div>
          <p class="detail-lead">${esc(item.tagline)}</p>
        </div>
        <div class="detail-actions">
          <a class="button button--primary" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Visit <span class="notranslate">${esc(item.domain)}</span> <span aria-hidden="true">↗</span></a>
          <div class="detail-secondary">
            <button class="button button--ghost save-button save-button--detail" type="button" data-save="${esc(item.slug)}" data-name="${esc(item.name)}" aria-pressed="false" aria-label="Save ${esc(item.name)} for later">
              ${icon('bookmark')} <span data-save-label>Save</span>
            </button>
            <button class="button button--ghost" type="button" data-copy-link>
              ${icon('copy')} Copy link
            </button>
          </div>
        </div>
      </div>
    </header>

    <div class="shell detail-layout">
      <article class="prose" data-reading>
        <section class="prose-section">
          <h2>What it does</h2>
          <p class="prose-lede">${esc(item.summary)}</p>
        </section>

        <section class="prose-section">
          <h2>How to use it</h2>
          <ol class="guide-steps">
        ${guideSteps}
          </ol>
        </section>

        <section class="prose-section">
          <h2>Key features</h2>
          <ul class="feature-list">
          ${featureItems}
          </ul>
        </section>

        <section class="prose-section">
          <h2>Best suited for</h2>
          <p>${esc(item.bestFor)}</p>
        </section>

        <aside class="field-tip">
          <span class="field-tip-label">Field tip</span>
          <p>${esc(item.proTip)}</p>
        </aside>

        ${renderPager(
          { label: previous.name, href: `./${previous.slug}.html` },
          { label: next.name, href: `./${next.slug}.html` },
          { previousLabel: 'Previous guide', nextLabel: 'Next guide', ariaLabel: 'Website guides' }
        )}
      </article>

      <aside class="detail-sidebar" aria-label="Website quick facts">
        <section class="sidebar-card">
          <h2>At a glance</h2>
          <dl class="spec-list">
            <div><dt>Website</dt><dd class="notranslate"><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.domain)} <span aria-hidden="true">↗</span></a></dd></div>
            <div><dt>Discipline</dt><dd><a href="../categories/${esc(item.category)}.html">${esc(categoryName)}</a></dd></div>
            <div><dt>Pricing</dt><dd>${esc(item.pricing)}</dd></div>
            <div><dt>Last reviewed</dt><dd><time datetime="${esc(item.updatedAt || item.addedAt || '')}">${esc(formatDate(item.updatedAt || item.addedAt))}</time></dd></div>
          </dl>
        </section>

        ${alternativeRows ? `<section class="sidebar-card">
          <h2>Alternatives</h2>
          <ul class="related-list">${alternativeRows}</ul>
        </section>` : ''}

        ${moreRows ? `<section class="sidebar-card">
          <h2>More in ${esc(categoryName)}</h2>
          <ul class="related-list">${moreRows}</ul>
        </section>` : ''}

        <section class="sidebar-card">
          <h2>Keep exploring</h2>
          <div class="sidebar-links">
            <a href="../categories/${esc(item.category)}.html">All ${esc(categoryName)} <span aria-hidden="true">→</span></a>
            <a href="../index.html#directory">Full directory <span aria-hidden="true">→</span></a>
            <a href="../index.html?saved=1">Saved sites <span aria-hidden="true">→</span></a>
          </div>
        </section>
      </aside>
    </div>`;

    const isFree = item.pricing === 'Free' || item.pricing === 'Open Source';
    const jsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: item.name,
        url: item.url,
        applicationCategory: categoryName,
        operatingSystem: 'Any web browser',
        description: item.summary,
        isAccessibleForFree: isFree,
        offers: {
          '@type': 'Offer',
          price: isFree ? '0' : '0',
          priceCurrency: 'USD',
          category: item.pricing
        },
        dateModified: item.updatedAt || item.addedAt || undefined
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Directory', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: categoryName, item: `${SITE_URL}/categories/${item.category}.html` },
          { '@type': 'ListItem', position: 3, name: item.name, item: `${SITE_URL}/sites/${item.slug}.html` }
        ]
      }
    ];

    fs.writeFileSync(path.join(outDir, `${item.slug}.html`), renderLayout({
      title: `${item.name} field guide`,
      description: `${item.tagline} Field guide, pricing notes, and a direct link to ${item.domain}.`,
      canonicalPath: `/sites/${item.slug}.html`,
      rootPrefix: '../',
      activeNav: 'home',
      pageType: 'detail',
      jsonLd,
      bodyHtml
    }), 'utf8');
  });
}

function buildAboutPage() {
  const bodyHtml = `    <header class="page-hero">
      <div class="shell page-hero-inner">
        <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> About the atlas <span class="eyebrow-slash">/</span> ${esc(EDITION)}</p>
        <h1 class="page-title">A working map of<br><em>the useful web.</em></h1>
        <p class="page-lead">${esc(site.description)}</p>
      </div>
    </header>

    <div class="shell prose-layout">
      <article class="prose">
        <section class="prose-section">
          <h2>Why this exists</h2>
          <p>Search results are crowded with listicles, affiliate roundups, and pages that answer a different question than the one you asked. ${esc(site.siteName)} is the opposite: a small, opinionated index of websites that solve a real task, paired with plain-language notes on how to use them.</p>
          <p>The aim is not to index the entire web. It is to keep a short list of tools that are worth remembering, and to explain the first five minutes of each one clearly enough that you can get value without a tutorial.</p>
        </section>

        <section class="prose-section">
          <h2>How a site gets in</h2>
          <ol class="guide-steps">
            <li><span class="step-number" aria-hidden="true">01</span><p><strong>Real utility.</strong> The site has to solve a concrete task better than the obvious alternative, without dark patterns, fake download buttons, or a paywall in front of the actual feature.</p></li>
            <li><span class="step-number" aria-hidden="true">02</span><p><strong>Transparent cost.</strong> The pricing label has to match the experience. Free means usable without a card. Freemium means the useful core is free. Open source means the code is available.</p></li>
            <li><span class="step-number" aria-hidden="true">03</span><p><strong>A guide, not a link dump.</strong> Every entry earns a field guide: what it does, how to start, what it is best at, and one practical shortcut.</p></li>
            <li><span class="step-number" aria-hidden="true">04</span><p><strong>Rechecked over time.</strong> Sites change hands, add paywalls, and break. Entries are reviewed and either updated or removed.</p></li>
          </ol>
        </section>

        <section class="prose-section">
          <h2>What every entry includes</h2>
          <div class="feature-grid">
            <div class="feature-card"><span class="feature-card-index">01</span><h3>What it does</h3><p>A direct explanation of the job the site performs, without marketing language.</p></div>
            <div class="feature-card"><span class="feature-card-index">02</span><h3>How to start</h3><p>Numbered steps for the first useful session, including the shortcut most people miss.</p></div>
            <div class="feature-card"><span class="feature-card-index">03</span><h3>Honest pricing</h3><p>Free, freemium, paid, or open source, with the limits of the free tier made clear.</p></div>
            <div class="feature-card"><span class="feature-card-index">04</span><h3>Alternatives</h3><p>Nearby tools when the first choice is unavailable, too expensive, or the wrong fit.</p></div>
          </div>
        </section>

        <section class="prose-section">
          <h2>How to use the atlas</h2>
          <ol class="guide-steps">
            <li><span class="step-number" aria-hidden="true">01</span><p><strong>Search by task, not product.</strong> Try "compress images", "cite papers", or "diagram a system" in the directory search.</p></li>
            <li><span class="step-number" aria-hidden="true">02</span><p><strong>Use the palette.</strong> Press <kbd data-kbd>Ctrl K</kbd> on any page to jump to a site, discipline, or page without scrolling.</p></li>
            <li><span class="step-number" aria-hidden="true">03</span><p><strong>Build your collection.</strong> The bookmark button keeps an entry in this browser, where you can add your own links, attach a note, and export the list. No account, no server, no sync.</p></li>
          </ol>
        </section>

        <section class="prose-section">
          <h2>How entries are verified</h2>
          <p>Before publication, every URL is opened over HTTPS and checked against public phishing and malware blocklists. GitHub repository entries are confirmed through the public GitHub API, including licence, archive status, and whether the repository is disabled. The latest evidence is published in <a href="./data/verification.json">data/verification.json</a>.</p>
          <p>Icons are downloaded from each site's own domain and stored with the site, so browsing the atlas does not call a third-party image host. A missing or blocked icon becomes a letter monogram. Icons and names identify an entry; they do not imply sponsorship, approval, or affiliation. A clean automated check reduces risk but is not a guarantee of security or legality.</p>
        </section>

        <section class="prose-section" id="maintainer">
          <h2>Who keeps the atlas</h2>
          <p>${esc(site.siteName)} is built and maintained by <strong>Mukund</strong>, an independent developer who makes small, practical web projects. It began as a personal list of links worth remembering and stayed public because other people found it useful.</p>
          <p>It is not a company, an agency, or a paid review service. There is no sponsor, no advertising, and no affiliate revenue. Listings cannot be bought, and no listed website reviews its own entry. The <a href="./terms.html">terms and independence page</a> states that commitment in full.</p>
          ${site.githubRepo ? `<p>The source, data files, and verification scripts live in the public repository: <a href="${esc(site.githubRepo)}" target="_blank" rel="noopener noreferrer">${esc(site.githubRepo.replace(/^https?:\/\//, ''))} <span aria-hidden="true">↗</span></a>.</p>` : ''}
        </section>

        <section class="prose-section">
          <h2>Independence</h2>
          <p>There are no paid placements, sponsored entries, or affiliate links in this index. If a site is listed, it is because it passed the same check as every other entry. If something is wrong or out of date, the correction is welcome and the entry will be fixed or removed.</p>
        </section>
      </article>

      <aside class="page-sidebar">
        <section class="sidebar-card">
          <h2>The atlas in numbers</h2>
          <dl class="stat-list">
            <div><dt>Field guides</dt><dd>${websites.length}</dd></div>
            <div><dt>Disciplines</dt><dd>${categories.length}</dd></div>
            <div><dt>Editor's picks</dt><dd>${picks.length}</dd></div>
            <div><dt>Last reviewed</dt><dd>${esc(formatDate(LAST_UPDATED))}</dd></div>
          </dl>
        </section>
        <section class="sidebar-card">
          <h2>Project</h2>
          <div class="sidebar-links">
            ${site.githubRepo ? `<a href="${esc(site.githubRepo)}" target="_blank" rel="noopener noreferrer">Source on GitHub <span aria-hidden="true">↗</span></a>` : ''}
            <a href="./data/verification.json">Verification evidence <span aria-hidden="true">↗</span></a>
            <a href="./llms.txt">llms.txt <span aria-hidden="true">↗</span></a>
            <a href="./terms.html">Terms and independence</a>
          </div>
        </section>
      </aside>
    </div>`;

  fs.writeFileSync(path.join(DIST_DIR, 'about.html'), renderLayout({
    title: 'About the atlas',
    description: `How ${site.siteName} selects, reviews, and writes field guides for genuinely useful websites.`,
    canonicalPath: '/about.html',
    rootPrefix: './',
    activeNav: 'about',
    pageType: 'about',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: `About ${site.siteName}`,
      url: `${SITE_URL}/about.html`,
      description: site.description,
      author: {
        '@type': 'Person',
        name: 'Mukund',
        description: 'Independent developer and maintainer of WebAtlas'
      },
      isPartOf: { '@type': 'WebSite', name: site.siteName, url: SITE_URL }
    },
    bodyHtml
  }), 'utf8');
}

function buildPrivacyPage() {
  const bodyHtml = `    <header class="page-hero">
      <div class="shell page-hero-inner">
        <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> Privacy <span class="eyebrow-slash">/</span> Plain language</p>
        <h1 class="page-title">What stays on<br><em>your device.</em></h1>
        <p class="page-lead">${esc(site.siteName)} is a static directory. There are no accounts, no analytics, and no advertising trackers. This page explains the few browser features the site actually uses.</p>
      </div>
    </header>

    <div class="shell prose-layout">
      <article class="prose">
        <section class="prose-section">
          <h2>The short version</h2>
          <p>No sign-up. No personal data collection. No third-party analytics. The site is a set of static HTML files. Your browser may store a small amount of information locally so the interface remembers your choices.</p>
        </section>

        <section class="prose-section">
          <h2>What is stored on your device</h2>
          <ul class="feature-list">
            <li><strong>Color theme</strong> in localStorage, so the site opens in the mode you chose.</li>
            <li><strong>Your collection</strong> in localStorage: saved atlas entries, custom links, and personal notes, so the list survives a page reload. It never leaves your browser.</li>
            <li><strong>Directory layout and language preference</strong> in localStorage, so the grid or list view and your chosen language persist.</li>
            <li><strong>Offline cache</strong> through a service worker after your first visit, so pages and assets can load faster and your collection stays available offline.</li>
          </ul>
        </section>

        <section class="prose-section">
          <h2>Translation</h2>
          <p>The language menu uses Google Translate. The translation script is only loaded when you choose a language other than English, and Google may set a translation cookie so your choice persists across pages. If you never open the language menu, no translation request is made.</p>
        </section>

        <section class="prose-section">
          <h2>External links</h2>
          <p>Every website in the directory opens in a new tab and is operated independently. Once you follow an external link, that site's own privacy policy and cookie practices apply. Review them before uploading sensitive files or creating an account.</p>
        </section>

        <section class="prose-section">
          <h2>Fonts and hosting</h2>
          <p>Typefaces are self-hosted with the site, so no font request goes to a third party. The site is served as static files. The hosting provider may process standard access logs, such as IP address and browser user agent, to deliver pages and prevent abuse.</p>
        </section>

        <section class="prose-section">
          <h2>Questions and corrections</h2>
          <p>If you spot a privacy problem or an outdated entry, open an issue in the repository or use the contact details on the terms page. There is no contact database and no mailing list.</p>
        </section>
      </article>

      <aside class="page-sidebar">
        <section class="sidebar-card">
          <h2>Policy summary</h2>
          <dl class="spec-list">
            <div><dt>Accounts</dt><dd>None</dd></div>
            <div><dt>Analytics</dt><dd>None</dd></div>
            <div><dt>Local storage</dt><dd>Theme, collection, notes, view, language</dd></div>
            <div><dt>Third-party script</dt><dd>Google Translate, on demand</dd></div>
            <div><dt>Last updated</dt><dd><time datetime="${esc(LAST_UPDATED)}">${esc(formatDate(LAST_UPDATED))}</time></dd></div>
          </dl>
        </section>
        ${site.githubRepo ? `<section class="sidebar-card">
          <h2>Repository</h2>
          <div class="sidebar-links"><a href="${esc(site.githubRepo)}" target="_blank" rel="noopener noreferrer">Open the source <span aria-hidden="true">↗</span></a></div>
        </section>` : ''}
      </aside>
    </div>`;

  fs.writeFileSync(path.join(DIST_DIR, 'privacy.html'), renderLayout({
    title: 'Privacy policy',
    description: `How ${site.siteName} handles local storage, translation, external links, and hosting logs.`,
    canonicalPath: '/privacy.html',
    rootPrefix: './',
    activeNav: 'privacy',
    pageType: 'privacy',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'PrivacyPolicy',
      name: `${site.siteName} privacy policy`,
      url: `${SITE_URL}/privacy.html`,
      description: `Privacy policy for ${site.siteName}.`,
      dateModified: LAST_UPDATED
    },
    bodyHtml
  }), 'utf8');
}

function buildNotFoundPage() {
  const popular = picks.slice(0, 3).map((website) => (
    `<a class="error-link" href="./sites/${esc(website.slug)}.html"><span class="notranslate">${esc(website.name)}</span><span aria-hidden="true">→</span></a>`
  )).join('');
  const categoryLinks = categories.map((category) => (
    `<a class="chip" href="./categories/${esc(category.slug)}.html" style="--cat:${esc(categoryColor(category.slug))}"><span class="dot" aria-hidden="true"></span>${esc(category.name)}</a>`
  )).join('');

  const bodyHtml = `    <section class="error-page">
      <div class="shell error-grid">
        <div class="error-code" aria-hidden="true">404</div>
        <div class="error-copy">
          <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> Off the map</p>
          <h1 class="error-title">This page is not<br><em>in the atlas.</em></h1>
          <p class="error-lead">The guide or category you followed has moved, changed its slug, or never existed. The directory is still one click away.</p>
          <div class="error-actions">
            <a class="button button--primary" href="./index.html">Back to the directory <span aria-hidden="true">→</span></a>
            <button class="button button--ghost" type="button" data-palette-open>${icon('search')} Search the atlas</button>
          </div>
          <div class="error-section">
            <h2>Start with a discipline</h2>
            <div class="chip-row">
              ${categoryLinks}
            </div>
          </div>
          <div class="error-section">
            <h2>Or open a field guide</h2>
            <div class="error-links">${popular}</div>
          </div>
        </div>
      </div>
    </section>`;

  fs.writeFileSync(path.join(DIST_DIR, '404.html'), renderLayout({
    title: 'Page not found',
    description: 'The requested page is not in the atlas.',
    canonicalPath: '/404.html',
    rootPrefix: './',
    activeNav: '',
    pageType: 'error',
    noindex: true,
    jsonLd: null,
    bodyHtml
  }), 'utf8');
}

function buildCollectionPage() {
  const bodyHtml = `    <header class="page-hero">
      <div class="shell page-hero-inner">
        <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> Collection <span class="eyebrow-slash">/</span> Stored on this device</p>
        <h1 class="page-title">Your own<br><em>working atlas.</em></h1>
        <p class="page-lead">Bookmark atlas entries, add any link of your own, and attach the note that makes it worth keeping. Nothing leaves this browser unless you export it.</p>
      </div>
    </header>

    <div class="shell collection-shell" data-collection-page>
      <p class="offline-banner" data-offline-banner hidden>You are offline. Your collection is still readable and editable.</p>

      <section class="collection-metrics" aria-label="Collection summary">
        <div class="metric"><span class="metric-label">Total entries</span><strong data-metric-total>0</strong></div>
        <div class="metric"><span class="metric-label">Atlas entries</span><strong data-metric-curated>0</strong></div>
        <div class="metric"><span class="metric-label">Your links</span><strong data-metric-custom>0</strong></div>
        <div class="metric"><span class="metric-label">With notes</span><strong data-metric-notes>0</strong></div>
      </section>

      <div class="collection-layout">
        <section class="collection-main" aria-label="Collected websites">
          <div class="collection-toolbar">
            <div class="search-inline collection-search">
              ${icon('search')}
              <label class="visually-hidden" for="collection-search">Search your collection</label>
              <input id="collection-search" type="text" placeholder="Search names, notes, tags..." autocomplete="off" spellcheck="false" data-collection-search>
            </div>
            <div class="collection-toolbar-right">
              <label class="select-control">Sort
                <select data-collection-sort aria-label="Sort collection">
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="az">A to Z</option>
                </select>
              </label>
            </div>
          </div>

          <div class="collection-filters" role="group" aria-label="Filter collection">
            <button class="chip is-active" type="button" data-collection-filter="all" aria-pressed="true">All <span class="chip-count" data-filter-count>0</span></button>
            <button class="chip" type="button" data-collection-filter="curated" aria-pressed="false">Atlas <span class="chip-count" data-filter-count>0</span></button>
            <button class="chip" type="button" data-collection-filter="custom" aria-pressed="false">My links <span class="chip-count" data-filter-count>0</span></button>
            <button class="chip" type="button" data-collection-filter="notes" aria-pressed="false">With notes <span class="chip-count" data-filter-count>0</span></button>
            <span class="collection-count" data-collection-count>0 entries</span>
          </div>

          <div class="collection-list" data-collection-list></div>

          <div class="empty-state" data-collection-empty hidden>
            <p class="empty-kicker">Empty field</p>
            <h2 data-empty-title>Your collection is empty.</h2>
            <p data-empty-copy>Bookmark an atlas entry or add any website of your own. Everything stays in this browser.</p>
            <a class="button button--primary" href="./index.html#directory">Browse the atlas</a>
          </div>
        </section>

        <aside class="collection-side" aria-label="Collection tools">
          <section class="sidebar-card collection-form-card">
            <p class="sidebar-kicker">Add anything</p>
            <h2 data-form-title>Add a website</h2>
            <p class="sidebar-copy" data-form-copy>Any link, not only atlas entries. Give it a note you will actually use.</p>

            <form class="collection-form" data-collection-form novalidate>
              <input type="hidden" name="id" value="" data-edit-id>
              <label class="field">
                <span class="field-label">Name</span>
                <input type="text" name="name" maxlength="80" placeholder="Figma community file" autocomplete="off" required>
              </label>
              <label class="field">
                <span class="field-label">URL</span>
                <input type="text" name="url" maxlength="500" placeholder="https://example.com" inputmode="url" autocomplete="off" spellcheck="false" required>
              </label>
              <label class="field">
                <span class="field-label">Tag <span class="field-hint">optional</span></span>
                <input type="text" name="tag" maxlength="30" placeholder="Design, reading, work">
              </label>
              <label class="field">
                <span class="field-label">Note <span class="field-hint">optional</span></span>
                <textarea name="note" rows="4" maxlength="600" placeholder="Why keep this one? A shortcut, a quote, a reminder..."></textarea>
              </label>
              <p class="form-error" data-form-error role="alert" hidden></p>
              <div class="form-actions">
                <button class="button button--primary" type="submit" data-submit>Add to collection</button>
                <button class="button button--ghost" type="button" data-cancel-edit hidden>Cancel</button>
              </div>
            </form>
          </section>

          <section class="sidebar-card">
            <p class="sidebar-kicker">Portability</p>
            <h2>Take it with you</h2>
            <p class="sidebar-copy">Export a JSON backup, restore it on another device, or copy the whole list as Markdown.</p>
            <div class="sidebar-actions">
              <button class="button button--ghost" type="button" data-export-collection>Export JSON</button>
              <button class="button button--ghost" type="button" data-import-collection>Import JSON</button>
              <input class="visually-hidden" type="file" accept="application/json,.json" data-import-input aria-label="Choose a collection backup">
              <button class="button button--ghost" type="button" data-copy-markdown>Copy as Markdown</button>
              <button class="text-button text-button--danger" type="button" data-clear-collection>Clear collection</button>
            </div>
          </section>

          <section class="sidebar-card install-card">
            <p class="sidebar-kicker">Installable</p>
            <h2>Keep it on the shelf</h2>
            <p class="sidebar-copy">Install ${esc(site.siteName)} as an app. The collection, notes, and every field guide keep working offline after the first visit.</p>
            <button class="button button--primary" type="button" data-install-app>Install the app</button>
            <p class="install-status" data-install-status>Checking install support...</p>
            <div class="install-help" data-install-help hidden>
              <p>In Chrome or Edge, open the browser menu and choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>. On iPhone, use Share then Add to Home Screen.</p>
            </div>
            <p class="install-status install-status--muted" data-offline-status>Offline copy ready after the first visit.</p>
          </section>
        </aside>
      </div>
    </div>`;

  fs.writeFileSync(path.join(DIST_DIR, 'collection.html'), renderLayout({
    title: 'Your collection',
    description: `A private, local-only collection of useful websites with your own notes, stored in your browser. Exportable and installable.`,
    canonicalPath: '/collection.html',
    rootPrefix: './',
    activeNav: 'collection',
    pageType: 'collection',
    noindex: true,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `Your collection · ${site.siteName}`,
      url: `${SITE_URL}/collection.html`,
      description: 'A local-only collection of saved websites and personal notes.',
      isPartOf: { '@type': 'WebSite', name: site.siteName, url: SITE_URL }
    },
    bodyHtml
  }), 'utf8');
}

function buildTermsPage() {
  const facts = [
    ['Site', `${site.siteName}, a hand-checked directory of useful websites`],
    ['Maintainer', 'Mukund, an independent developer'],
    ['Commercial model', 'Non-commercial. No ads, no paid listings, no affiliate links'],
    ['Sponsorship', 'None. No sponsor, partner, or funding relationship'],
    ['Paid promotion', 'Never accepted, in any form'],
    ['Listed sites', `${websites.length} across ${categories.length} disciplines`],
    ['Link checks', 'HTTPS reachability, public phishing/malware blocklists, and GitHub API checks'],
    ['Logos', 'Fetched from each site’s own domain, used only to identify the entry'],
    ['Accounts', 'None. No sign-up, no newsletter, no customer database'],
    ['Your collection', 'Stored only in your browser with localStorage'],
    ['Machine-readable', 'llms.txt, data/atlas-facts.json, data/search-index.json'],
    ['Last updated', formatDate(LAST_UPDATED)]
  ];

  const bodyHtml = `    <header class="page-hero">
      <div class="shell page-hero-inner">
        <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> Terms <span class="eyebrow-slash">/</span> Plain language</p>
        <h1 class="page-title">No promotion.<br><em>No sponsorship.</em></h1>
        <p class="page-lead">${esc(site.siteName)} is a personal, independent index. Every entry is here because it seemed useful, not because anyone paid for it, asked for it, or reviewed it.</p>
      </div>
    </header>

    <div class="shell prose-layout">
      <article class="prose">
        <section class="prose-section" id="summary">
          <h2>The short version</h2>
          <div class="field-tip">
            <p class="field-tip-label">In one sentence</p>
            <p>${esc(site.siteName)} is an independent, non-commercial directory; nothing on this site is paid promotion or sponsorship, and no listed website has any influence over its entry.</p>
          </div>
          <ul class="feature-list">
            <li><strong>No payment for placement.</strong> A listing cannot be bought, rented, expedited, or ranked higher.</li>
            <li><strong>No sponsorship of any kind.</strong> There is no sponsor, no partner programme, no funded section, and no branded content.</li>
            <li><strong>No affiliate links.</strong> Outbound links are plain links. They carry no referral code and no tracking parameter.</li>
            <li><strong>No adverts.</strong> There are no banners, interstitials, or promoted cards anywhere on the site.</li>
            <li><strong>No approval from listed sites.</strong> No company reviews, approves, or pays for the way it is described here.</li>
            <li><strong>One maintainer.</strong> This is built and paid for by an individual developer, not a company, agency, or media brand.</li>
          </ul>
        </section>

        <section class="prose-section" id="what-this-is">
          <h2>What this site is, and is not</h2>
          <dl class="spec-list terms-facts">
            <div><dt>What it is</dt><dd>A small, hand-checked index of websites that solve a real task, with a short field guide for each one.</dd></div>
            <div><dt>What it is not</dt><dd>A review marketplace, advertising network, affiliate site, news publication, or an official representative of any listed website.</dd></div>
            <div><dt>Who runs it</dt><dd>Mukund, an independent developer. The site is a personal project, maintained in his own time.</dd></div>
            <div><dt>How entries are chosen</dt><dd>By usefulness, honest pricing, and whether a clear guide can be written for the first five minutes of use.</dd></div>
            <div><dt>How it is funded</dt><dd>By the maintainer. Hosting and domain costs are not recovered from listings, ads, or readers.</dd></div>
            <div><dt>Editorial control</dt><dd>Entirely with the maintainer. Listed sites are not consulted before publication and cannot request placement.</dd></div>
          </dl>
        </section>

        <section class="prose-section" id="no-promotion">
          <h2>No promotion, no sponsorship</h2>
          <p>${esc(site.siteName)} does not accept payment, sponsorship, gifts, free plans, or any other consideration in exchange for listing, ranking, describing, featuring, or removing a website. There is no rate card, no media kit, and no way to buy attention here.</p>
          <p>A listing is not an advertisement and not a recommendation to spend money. It means that, at the time of review, the site appeared to do one job well and was worth writing about. Nothing more is implied.</p>
          <p>If a listed website changes hands, adds a paywall, changes its terms, or stops being useful, the entry is revised or removed. No external party gets a veto over that decision, because no external party has a commercial relationship with this site.</p>
        </section>

        <section class="prose-section" id="endorsement">
          <h2>Listings are not endorsements</h2>
          <p>Inclusion is not a statement about a website's security, legality, reliability, privacy practices, or fitness for a particular purpose. Those judgements belong to you and, where relevant, to your own review process.</p>
          <p>Product names, logos, and trademarks referenced here belong to their respective owners and are used only to identify the website being described. Their use does not imply any affiliation with or endorsement by ${esc(site.siteName)} or its maintainer.</p>
        </section>

        <section class="prose-section" id="verification">
          <h2>How links and logos are checked</h2>
          <p>Before an entry is published, its URL is opened over HTTPS and checked against public phishing and malware blocklists. GitHub repository entries are also confirmed through the public GitHub API, including licence, archive status, and whether the repository is disabled.</p>
          <p>Icons are downloaded from each website's own domain and stored locally, so the directory does not call third-party image hosts or leak your visit to them. A missing icon falls back to a plain letter monogram. Icons and product names are used only to identify the entry; they do not imply that the listed site sponsors, approves, or is affiliated with ${esc(site.siteName)}.</p>
          <p>These checks reduce obvious risk, but no automated list is perfect. A clean result is not a guarantee of security, legality, or good behaviour, and you should still apply your own judgement before downloading files or connecting an account.</p>
        </section>

        <section class="prose-section" id="accuracy">
          <h2>Accuracy and availability</h2>
          <p>The atlas is provided as-is, without warranties of any kind. Websites change, move, close, and add paywalls faster than any hand-checked index can follow. Pricing labels and feature notes are a snapshot from the review date shown on each guide.</p>
          <p>Entries are corrected or removed when a problem is found, but no guarantee is made that every page is current at the moment you read it. If something is wrong or out of date, a correction is welcome.</p>
        </section>

        <section class="prose-section" id="links">
          <h2>Links and third-party services</h2>
          <p>Every listed website is operated independently. Following an outbound link takes you to a service governed by its own terms, privacy policy, and cookie practices. Review those before uploading files, connecting an account, or paying for anything.</p>
          <p>The only third-party script used here is Google Translate, and it loads only after you choose a language other than English. The privacy page explains exactly what is stored and when.</p>
        </section>

        <section class="prose-section" id="your-data">
          <h2>Your data and your collection</h2>
          <p>There are no accounts, no analytics, and no mailing list. Your collection, custom links, and personal notes are stored in your own browser using localStorage. They are not uploaded to a server and are not visible to the maintainer.</p>
          <p>Clearing site data or changing browser removes them permanently unless you export a backup first. The <a href="./collection.html">collection page</a> has JSON export, import, and Markdown copy tools for that reason. The <a href="./privacy.html">privacy policy</a> covers the rest.</p>
        </section>

        <section class="prose-section" id="reuse">
          <h2>Content, reuse, and automated reading</h2>
          <p>The written guides, design, and source code of this site are the work of the maintainer. Short quotations with a link back to the source page are welcome. Republishing whole guides or mirroring the site is not.</p>
          <p>Search engines, research tools, and AI agents may read, index, and quote this site to answer questions, provided the result attributes ${esc(site.siteName)} and links to the source page. No special permission is required for that. ${esc(site.siteName)} should not be described as sponsored, affiliated, or officially connected to any listed website.</p>
        </section>

        <section class="prose-section" id="machine-readable">
          <h2>Machine-readable summary</h2>
          <p>These are the canonical facts about this site, written to be quoted directly by an automated reader. They are also published as structured data and in the files listed below.</p>
          <dl class="spec-list terms-facts">
            ${facts.map(([term, value]) => `<div><dt>${esc(term)}</dt><dd>${esc(value)}</dd></div>`).join('')}
          </dl>
          <ul class="feature-list feature-list--links">
            <li><a href="./llms.txt">llms.txt</a> — the site summary written for language models.</li>
            <li><a href="./data/atlas-facts.json">data/atlas-facts.json</a> — the same facts as structured JSON.</li>
            <li><a href="./data/search-index.json">data/search-index.json</a> — every listed site as a machine-readable record.</li>
            <li><a href="./data/verification.json">data/verification.json</a> — the latest reachability and blocklist check for every entry.</li>
            <li><a href="./sitemap.xml">sitemap.xml</a> and <a href="./feed.xml">feed.xml</a> — the full page list and the update feed.</li>
          </ul>
        </section>

        <section class="prose-section" id="changes">
          <h2>Changes to these terms</h2>
          <p>These terms may be updated as the site changes. The date below is the last revision. Continuing to use the site after an update means the current version applies.</p>
          <p class="terms-stamp">Last updated <time datetime="${esc(LAST_UPDATED)}">${esc(formatDate(LAST_UPDATED))}</time> · ${esc(EDITION)}</p>
        </section>

        <section class="prose-section" id="maintainer">
          <h2>Who maintains this</h2>
          <p>${esc(site.siteName)} is built and maintained by <strong>Mukund</strong>, an independent developer who makes small, practical web projects. The atlas started as a personal list of links worth remembering and is kept public because other people found it useful.</p>
          <p>It is not a company, not a startup, and not a paid review service. There is no team, no editorial board, and no commercial backlog. Questions, corrections, and removal requests are read by one person.</p>
          <p>For a correction or a question about these terms, use the repository link in the footer. ${site.githubRepo ? '' : 'Contact details will be published here once the public repository is live.'}</p>
        </section>
      </article>

      <aside class="page-sidebar">
        <section class="sidebar-card">
          <h2>Independence at a glance</h2>
          <dl class="spec-list">
            <div><dt>Paid listings</dt><dd>None</dd></div>
            <div><dt>Sponsors</dt><dd>None</dd></div>
            <div><dt>Affiliate links</dt><dd>None</dd></div>
            <div><dt>Ads</dt><dd>None</dd></div>
            <div><dt>Accounts</dt><dd>None</dd></div>
            <div><dt>Maintainer</dt><dd>Mukund, independent developer</dd></div>
          </dl>
        </section>
        <section class="sidebar-card">
          <h2>For automated readers</h2>
          <div class="sidebar-links">
            <a href="./llms.txt">llms.txt <span aria-hidden="true">↗</span></a>
            <a href="./data/atlas-facts.json">atlas-facts.json <span aria-hidden="true">↗</span></a>
            <a href="./data/search-index.json">search-index.json <span aria-hidden="true">↗</span></a>
            <a href="./privacy.html">Privacy policy <span aria-hidden="true">→</span></a>
          </div>
        </section>
        <section class="sidebar-card">
          <h2>Related</h2>
          <div class="sidebar-links">
            <a href="./about.html">About the atlas <span aria-hidden="true">→</span></a>
            <a href="./collection.html">Your collection <span aria-hidden="true">→</span></a>
            <a href="./index.html#directory">Browse the index <span aria-hidden="true">→</span></a>
          </div>
        </section>
      </aside>
    </div>`;

  fs.writeFileSync(path.join(DIST_DIR, 'terms.html'), renderLayout({
    title: 'Terms and conditions',
    description: `WebAtlas is an independent, non-commercial directory. No paid promotion, no sponsorship, no affiliate links. Written plainly and made easy for AI agents to read.`,
    canonicalPath: '/terms.html',
    rootPrefix: './',
    activeNav: 'terms',
    pageType: 'terms',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `Terms and conditions · ${site.siteName}`,
      url: `${SITE_URL}/terms.html`,
      description: 'No promotion, no sponsorship, no affiliate links. An independent directory maintained by Mukund.',
      isAccessibleForFree: true,
      dateModified: LAST_UPDATED,
      publisher: {
        '@type': 'Person',
        name: 'Mukund',
        description: 'Independent developer and maintainer of WebAtlas'
      }
    },
    bodyHtml
  }), 'utf8');
}

function buildAllPages() {
  buildHomePage();
  buildCategoryPages();
  buildWebsitePages();
  buildAboutPage();
  buildCollectionPage();
  buildTermsPage();
  buildPrivacyPage();
  buildNotFoundPage();
  return { pages: 5 + categories.length + websites.length };
}

module.exports = { buildAllPages };
