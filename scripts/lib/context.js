'use strict';

// Shared build context: data loading, design tokens, paths, and helpers.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(ROOT, 'data');
const SRC_DIR = path.join(ROOT, 'src');
const DIST_DIR = path.join(ROOT, 'dist');

const site = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'site.json'), 'utf8'));
const categories = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'categories.json'), 'utf8'))
  .sort((a, b) => (a.order || 999) - (b.order || 999));
const websites = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'websites.json'), 'utf8'));

const LOGO_MANIFEST = path.join(DATA_DIR, 'logos.json');
const logos = fs.existsSync(LOGO_MANIFEST)
  ? (JSON.parse(fs.readFileSync(LOGO_MANIFEST, 'utf8')).logos || {})
  : {};

const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));
const websiteBySlug = new Map(websites.map((website) => [website.slug, website]));

const SITE_URL = (site.siteUrl || '').replace(/\/+$/, '');
const EDITION = 'Vol. 01';
const BUILD_TIME = new Date();
const TODAY = BUILD_TIME.toISOString().slice(0, 10);
const LAST_UPDATED = websites.reduce((latest, website) => {
  const value = website.updatedAt || website.addedAt || '';
  return value > latest ? value : latest;
}, '') || TODAY;

const CATEGORY_COLORS = {
  'search-research': '#c06a36',
  'ai-tools': '#6f74d6',
  'design-media': '#c25a8a',
  'productivity': '#42917a',
  'learning-docs': '#a9832f',
  'free-utilities': '#4f7fa8'
};

const CSS_FILES = [
  'tokens.css',
  'base.css',
  'layout.css',
  'components.css',
  'pages.css',
  'collection.css',
  'responsive.css'
];

const counts = new Map();
websites.forEach((website) => {
  counts.set(website.category, (counts.get(website.category) || 0) + 1);
});

const featured = websites.filter((website) => website.featured);
const picks = (featured.length ? featured : websites).slice(0, 4);

function categoryColor(slug) {
  return CATEGORY_COLORS[slug] || '#8a7c5f';
}

function categoryCount(slug) {
  return counts.get(slug) || 0;
}

function logoFor(slug) {
  const logo = logos[slug];
  return logo && logo.file ? logo : null;
}

function esc(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(value, style = 'long') {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  const options = style === 'short'
    ? { day: 'numeric', month: 'short', timeZone: 'UTC' }
    : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' };
  return new Intl.DateTimeFormat('en-GB', options).format(date);
}

function isoToRfc822(value) {
  const date = new Date(`${value || TODAY}T00:00:00Z`);
  return date.toUTCString();
}

function pad(number) {
  return String(number).padStart(2, '0');
}

function readCssBundle() {
  return CSS_FILES.map((file) => {
    const filePath = path.join(SRC_DIR, 'css', file);
    if (!fs.existsSync(filePath)) return '';
    return `/* ---------- ${file} ---------- */\n${fs.readFileSync(filePath, 'utf8').trim()}`;
  }).filter(Boolean).join('\n\n');
}

function readAppScript() {
  return fs.readFileSync(path.join(SRC_DIR, 'js', 'app.js'), 'utf8');
}

const ASSET_VERSION = crypto
  .createHash('sha256')
  .update(readCssBundle())
  .update(readAppScript())
  .digest('hex')
  .slice(0, 10);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function cleanDir(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  ensureDir(dir);
}

module.exports = {
  ROOT,
  DATA_DIR,
  SRC_DIR,
  DIST_DIR,
  site,
  categories,
  websites,
  categoryBySlug,
  websiteBySlug,
  logos,
  logoFor,
  SITE_URL,
  EDITION,
  BUILD_TIME,
  TODAY,
  LAST_UPDATED,
  ASSET_VERSION,
  CSS_FILES,
  counts,
  featured,
  picks,
  categoryColor,
  categoryCount,
  esc,
  formatDate,
  isoToRfc822,
  pad,
  readCssBundle,
  readAppScript,
  ensureDir,
  cleanDir
};
