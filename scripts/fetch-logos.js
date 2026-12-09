#!/usr/bin/env node
'use strict';

// Downloads each directory site's official icon from its own domain and stores
// it under src/assets/logos/. Writes data/logos.json with provenance.
// Usage: node scripts/fetch-logos.js [--force]

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const WEBSITES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'websites.json'), 'utf8'));
const LOGO_DIR = path.join(ROOT, 'src', 'assets', 'logos');
const MANIFEST = path.join(ROOT, 'data', 'logos.json');
const FORCE = process.argv.includes('--force');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 WebAtlas/1.0';

const EXT_BY_TYPE = {
  'image/png': 'png',
  'image/svg+xml': 'svg',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/ico': 'ico'
};

// Official icon URLs for sites whose HTML blocks automated page fetches but
// whose public icon assets resolve directly. Coolors returns 403 for every
// request, so it intentionally falls back to a monogram instead of bypassing it.
const ICON_OVERRIDES = {
  notion: 'https://www.notion.com/front-static/shared/logos/block-sticker.svg',
  'free-programming-books': 'https://avatars.githubusercontent.com/u/14127308?v=4',
  'public-apis': 'https://avatars.githubusercontent.com/u/51121562?v=4'
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url, options = {}, timeout = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': UA, accept: '*/*', ...(options.headers || {}) },
      ...options
    });
  } finally {
    clearTimeout(timer);
  }
}

function parseAttributes(tag) {
  const attrs = {};
  const pattern = /([a-zA-Z0-9:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match;
  while ((match = pattern.exec(tag))) {
    attrs[match[1].toLowerCase()] = match[2] !== undefined ? match[2] : match[3] !== undefined ? match[3] : match[4];
  }
  return attrs;
}

function iconCandidates(html, pageUrl) {
  const base = new URL(pageUrl);
  const candidates = [];

  const linkPattern = /<link\b[^>]*>/gi;
  let tag;
  while ((tag = linkPattern.exec(html))) {
    const attrs = parseAttributes(tag[0]);
    const rel = (attrs.rel || '').toLowerCase();
    if (!rel.includes('icon')) continue;
    if (rel.includes('mask-icon')) continue;
    if (!attrs.href) continue;

    let href;
    try {
      href = new URL(attrs.href, base).href;
    } catch (error) {
      continue;
    }

    const sizes = (attrs.sizes || '').toLowerCase();
    const sizeValue = parseInt(sizes.split('x')[0], 10) || 0;
    let score = rel.includes('apple-touch-icon') ? 120 : 40;
    score += Math.min(sizeValue, 512) / 8;
    if (href.endsWith('.svg')) score += 18;
    if (href.endsWith('.ico')) score += 4;
    if (attrs.sizes === 'any') score += 12;
    candidates.push({ href, score, rel: rel.trim(), sizes: attrs.sizes || '', source: 'link' });
  }

  candidates.push({ href: new URL('/favicon.ico', base).href, score: 5, rel: 'favicon', sizes: '', source: 'default' });
  return candidates.sort((a, b) => b.score - a.score);
}

async function allowedByRobots(origin) {
  try {
    const response = await fetchWithTimeout(`${origin}/robots.txt`, {}, 8000);
    if (!response.ok) return true;
    const text = await response.text();
    let applies = false;
    let disallowAll = false;
    text.split(/\r?\n/).forEach((line) => {
      const clean = line.replace(/#.*/, '').trim();
      if (!clean) return;
      const [rawKey, ...rest] = clean.split(':');
      const key = rawKey.trim().toLowerCase();
      const value = rest.join(':').trim();
      if (key === 'user-agent') applies = value === '*';
      if (applies && key === 'disallow' && value === '/') disallowAll = true;
    });
    return !disallowAll;
  } catch (error) {
    return true;
  }
}

async function downloadIcon(candidate) {
  try {
    const response = await fetchWithTimeout(candidate.href, { headers: { accept: 'image/*,*/*;q=0.8', referer: candidate.referrer || undefined } }, 15000);
    if (!response.ok) return { ok: false, reason: `HTTP ${response.status}` };
    const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!type.startsWith('image/')) return { ok: false, reason: `not an image (${type || 'unknown'})` };
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length < 200) return { ok: false, reason: `tiny file (${buffer.length} bytes)` };
    if (buffer.length > 2 * 1024 * 1024) return { ok: false, reason: 'file too large' };

    let ext = EXT_BY_TYPE[type];
    if (!ext) {
      const pathname = new URL(candidate.href).pathname.toLowerCase();
      if (pathname.endsWith('.svg')) ext = 'svg';
      else if (pathname.endsWith('.png')) ext = 'png';
      else if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) ext = 'jpg';
      else if (pathname.endsWith('.webp')) ext = 'webp';
      else ext = 'ico';
    }

    return { ok: true, buffer, ext, type };
  } catch (error) {
    return { ok: false, reason: error.name === 'AbortError' ? 'timeout' : error.message };
  }
}

async function main() {
  fs.mkdirSync(LOGO_DIR, { recursive: true });

  let previous = {};
  if (fs.existsSync(MANIFEST)) {
    try {
      previous = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).logos || {};
    } catch (error) {
      previous = {};
    }
  }

  const logos = {};

  for (const website of WEBSITES) {
    const existing = previous[website.slug];
    if (!FORCE && existing && fs.existsSync(path.join(ROOT, 'src', existing.file || ''))) {
      logos[website.slug] = existing;
      console.log(`= ${website.slug}: kept ${existing.file}`);
      continue;
    }

    let pageUrl = website.url;
    let html = '';
    try {
      const response = await fetchWithTimeout(pageUrl, { headers: { accept: 'text/html,application/xhtml+xml' } }, 15000);
      pageUrl = response.url || pageUrl;
      if (response.ok) html = await response.text();
    } catch (error) {
      console.log(`! ${website.slug}: page fetch failed (${error.message})`);
    }

    const origin = new URL(website.url).origin;
    if (!(await allowedByRobots(origin))) {
      console.log(`! ${website.slug}: robots.txt disallows crawling, logo skipped`);
      await sleep(400);
      continue;
    }

    const candidates = iconCandidates(html || '', pageUrl);
    if (ICON_OVERRIDES[website.slug]) {
      candidates.unshift({
        href: ICON_OVERRIDES[website.slug],
        score: 999,
        rel: 'official',
        sizes: '',
        source: 'override'
      });
    }
    const ranked = candidates.slice(0, 7);
    let saved = null;

    for (const candidate of ranked) {
      const result = await downloadIcon({ ...candidate, referrer: pageUrl });
      if (!result.ok) {
        console.log(`  - ${candidate.href}: ${result.reason}`);
        continue;
      }
      const filename = `${website.slug}.${result.ext}`;
      const relative = `assets/logos/${filename}`;
      fs.writeFileSync(path.join(ROOT, 'src', relative), result.buffer);
      saved = {
        file: relative,
        source: candidate.href,
        page: pageUrl,
        contentType: result.type,
        bytes: result.buffer.length,
        sha256: crypto.createHash('sha256').update(result.buffer).digest('hex').slice(0, 16),
        rel: candidate.rel,
        sizes: candidate.sizes,
        fetchedAt: new Date().toISOString()
      };
      break;
    }

    if (saved) {
      logos[website.slug] = saved;
      console.log(`+ ${website.slug}: ${saved.file} (${saved.bytes} bytes, ${saved.rel || 'icon'})`);
    } else {
      console.log(`! ${website.slug}: no usable icon, monogram fallback`);
    }

    await sleep(400);
  }

  // Drop stale files that no longer have a manifest entry.
  const keep = new Set(Object.values(logos).map((logo) => path.basename(logo.file || '')));
  fs.readdirSync(LOGO_DIR).forEach((file) => {
    if (!keep.has(file)) {
      fs.unlinkSync(path.join(LOGO_DIR, file));
      console.log(`- removed stale ${file}`);
    }
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    note: 'Icons are fetched from each site\'s own domain for identification only. Trademarks belong to their owners.',
    logos
  };
  fs.writeFileSync(MANIFEST, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`\nSaved ${Object.keys(logos).length}/${WEBSITES.length} logos to ${path.relative(ROOT, MANIFEST)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
