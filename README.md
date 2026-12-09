# WebAtlas — curated useful websites, mapped by hand

A fast, zero-dependency static directory built with plain HTML, CSS, and JavaScript. It generates a full page for every website and discipline, a private local-only collection with notes, an installable PWA, and machine-readable files for search engines and AI agents.

**Live site:** https://mukund-buddy.github.io/WebAtlas/

## What is in the box

- **Editorial directory** — hand-checked website entries, priced and categorised, each with a field guide.
- **Local collection** — bookmark atlas entries, add any custom link, attach a personal note, then export/import JSON or copy the list as Markdown. Nothing is uploaded.
- **Installable PWA** — manifest, PNG icons, offline service worker, install prompt, and an offline cache for pages and collection.
- **Search and command palette** — live filtering with highlighting, URL-synced filters, sorting, grid/list views, and `Ctrl/⌘ K` navigation.
- **Terms and independence** — an explicit, plain-language no-promotion/no-sponsorship commitment.
- **AI-readable surface** — `llms.txt`, `data/atlas-facts.json`, `data/search-index.json`, JSON-LD, `sitemap.xml`, and `feed.xml`.
- **Self-hosted type** — Fraunces and Inter variable fonts, no third-party font requests.

## Architecture

```text
webatlas/
├── data/
│   ├── site.json              # Site name, canonical URL, tagline, author
│   ├── categories.json        # Editable discipline list
│   └── websites.json          # All curated websites and field guides
├── agent/                     # PRIVATE agent-only folder, never published
│   ├── AGENT_INSTRUCTIONS.md  # Data schema and publishing rules
│   ├── queue.json             # Agent backlog and rejected domains
│   └── validate.js            # Zero-dependency JSON and duplicate checker
├── src/
│   ├── css/
│   │   ├── tokens.css         # Colour, type, spacing, radius tokens
│   │   ├── base.css           # Reset, typography, buttons, forms
│   │   ├── layout.css         # Header, shell, footer, mobile panel
│   │   ├── components.css     # Cards, chips, palette, empty states
│   │   ├── pages.css          # Prose, detail pages, terms, sidebars
│   │   ├── collection.css     # Collection page and notes
│   │   └── responsive.css     # Breakpoints
│   ├── js/app.js              # Theme, search, filters, collection, PWA
│   ├── fonts/                 # Self-hosted woff2 variable fonts
│   └── assets/                # Icons, OG cover, PWA PNG icons, fetched site logos
├── scripts/
│   ├── build.js               # Thin build orchestrator
│   ├── fetch-logos.js         # Pulls each site's icon from its own domain
│   ├── verify-sites.js        # HTTPS, blocklist, and GitHub API checks
│   ├── preview.js             # Zero-dependency local preview server
│   └── lib/
│       ├── context.js         # Data loading, colours, asset hashing
│       ├── components.js      # Layout shell, header, footer, cards
│       ├── pages.js           # Page templates and JSON-LD
│       └── assets.js          # CSS/JS bundles, PWA, feed, sitemap, llms.txt
├── .github/workflows/         # Validate, build, deploy to Pages
└── dist/                      # Generated site (never edit by hand)
```

The build concatenates the CSS partials in the order listed in `scripts/lib/context.js`, hashes the CSS and JS into a version string, and writes the complete site into `dist/`.

## Quick start

Requires Node.js 18 or newer. There are no npm dependencies.

```bash
node agent/validate.js     # check the data files
node scripts/build.js      # build dist/
node scripts/preview.js    # preview on http://127.0.0.1:4173
```

`scripts/preview.js` takes an optional port: `node scripts/preview.js 8080`.

Refresh site icons and verification evidence when entries change:

```bash
node scripts/fetch-logos.js   # download icons from each site's own domain
node scripts/verify-sites.js  # HTTPS, blocklist, and GitHub API checks
```

## Independence

WebAtlas is an independent, non-commercial project maintained by **Mukund**. It does not accept payment, sponsorship, gifts, or any other consideration in exchange for listing, ranking, or featuring a website. There are no ads, no affiliate links, and no paid placements. Listings are not endorsements.

That commitment is published at `/terms.html` and mirrored in `llms.txt` and `data/atlas-facts.json` so automated readers get the same answer as human readers.

## Logos and link checks

- Each entry's icon is fetched from that site's own domain and stored in `src/assets/logos/`; `data/logos.json` records the source URL, size, and SHA-256 prefix.
- The fetcher checks `robots.txt` before crawling and skips sites that block automated access. Coolors returns 403, so it uses a letter monogram fallback.
- Icons identify an entry only. They do not imply sponsorship, approval, or affiliation, and trademarks belong to their owners.
- `node scripts/verify-sites.js` opens every URL over HTTPS, checks the host against public phishing and malware blocklists, and confirms GitHub repositories through the public API. The evidence lands in `data/verification.json`.
- The service worker precaches every logo so cards render offline.

## Collection and PWA

- Collection data is stored under `webatlas_collection_v2` in `localStorage`.
- The legacy `webatlas_saved` slug array is migrated automatically on first load.
- Curated entries reference the atlas by slug; custom entries store name, normalised URL, domain, tag, and note.
- Export produces `webatlas-collection-YYYY-MM-DD.json`; import merges entries and fills missing notes.
- The service worker caches the core pages, styles, script, manifest, and icon. Navigations are network-first with an offline fallback.

## AI-readable files

| File | Purpose |
|------|---------|
| `/llms.txt` | Canonical site summary, independence statement, citation guidance, and all entries |
| `/data/atlas-facts.json` | Commercial model, maintainer, editorial criteria, counts, citation rules |
| `/data/search-index.json` | Every website as a structured record |
| `/data/verification.json` | Reachability, blocklist, and GitHub checks for every entry |
| `/terms.html#machine-readable` | The same facts as a human-readable table |
| `/sitemap.xml`, `/feed.xml` | Crawl and update surfaces |

## How to add a website

Open `data/websites.json` and append an object:

```json
{
  "slug": "devdocs",
  "name": "DevDocs",
  "url": "https://devdocs.io",
  "domain": "devdocs.io",
  "category": "learning-docs",
  "tagline": "Search dozens of developer API docs in one fast, offline-ready interface.",
  "summary": "DevDocs combines official documentation for HTML, CSS, JavaScript, Python, React, and more into a single instant-search web app.",
  "detailedGuide": [
    "Open devdocs.io and enable the languages or frameworks you use from the sidebar preferences.",
    "Press forward slash (/) to search across every enabled documentation set with keyboard navigation."
  ],
  "bestFor": "Developers who want fast keyboard-driven API lookups.",
  "keyFeatures": [
    "Instant client-side search across 100+ API docs",
    "Full offline mode via browser storage"
  ],
  "proTip": "Enable only the 5 or 6 docs you actively use so search results stay razor-sharp.",
  "pricing": "Open Source",
  "alternatives": ["mdn-web-docs"],
  "featured": false,
  "addedAt": "2026-12-08",
  "updatedAt": "2026-12-08"
}
```

Then run:

```bash
node agent/validate.js && node scripts/build.js
```

## How to add a discipline

Append an object to `data/categories.json`:

```json
{
  "slug": "developer-tools",
  "name": "Developer Tools",
  "description": "Browser sandboxes, API testers, and utilities for software engineers.",
  "order": 7
}
```

Add a colour for the new slug in `scripts/lib/context.js` (`CATEGORY_COLORS`). Any website using `"category": "developer-tools"` appears under the new tab and gets its own discipline page.

## Deploying to GitHub Pages

1. Push this folder to a GitHub repository.
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
3. Set the real `siteUrl` and `githubRepo` in `data/site.json`. Canonical URLs, Open Graph, the sitemap, and `llms.txt` all read from it.
4. Every push to `main` runs `node agent/validate.js` then `node scripts/build.js`, and publishes `dist/`.

If the site is hosted under a subpath, `site.json → basePath` is handled by the builder through `rootPrefix`; keep `siteUrl` pointing at the full public URL.

## Scheduled agent

Point an automation at `agent/AGENT_INSTRUCTIONS.md` and `agent/queue.json`. The agent verifies candidates, avoids duplicates and rejected domains, follows the schema, and must run validation and build before committing. The `agent/` folder is excluded from `dist/` and disallowed in `robots.txt`.
