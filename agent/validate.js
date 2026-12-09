#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE_PATH = path.join(ROOT, 'data', 'site.json');
const CATEGORIES_PATH = path.join(ROOT, 'data', 'categories.json');
const WEBSITES_PATH = path.join(ROOT, 'data', 'websites.json');
const LOGOS_PATH = path.join(ROOT, 'data', 'logos.json');
const VERIFICATION_PATH = path.join(ROOT, 'data', 'verification.json');

const ALLOWED_PRICING = new Set(['Free', 'Freemium', 'Paid', 'Open Source']);
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

let errors = [];

function fail(msg) {
  errors.push(msg);
}

function readJson(filePath, label) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    fail(`${label}: Invalid JSON (${err.message})`);
    return null;
  }
}

const site = readJson(SITE_PATH, 'data/site.json');
const categories = readJson(CATEGORIES_PATH, 'data/categories.json');
const websites = readJson(WEBSITES_PATH, 'data/websites.json');

if (site) {
  for (const field of ['siteName', 'siteUrl', 'tagline', 'description']) {
    if (!site[field] || typeof site[field] !== 'string') {
      fail(`data/site.json: Missing or invalid "${field}"`);
    }
  }
}

const categorySlugs = new Set();
if (Array.isArray(categories)) {
  categories.forEach((cat, idx) => {
    const prefix = `data/categories.json[${idx}]`;
    if (!cat.slug || !SLUG_RE.test(cat.slug)) fail(`${prefix}: Invalid slug "${cat.slug}"`);
    if (categorySlugs.has(cat.slug)) fail(`${prefix}: Duplicate category slug "${cat.slug}"`);
    categorySlugs.add(cat.slug);
    if (!cat.name || typeof cat.name !== 'string') fail(`${prefix}: Missing name`);
    if (!cat.description || typeof cat.description !== 'string') fail(`${prefix}: Missing description`);
  });
} else {
  fail('data/categories.json must be an array');
}

const seenSlugs = new Set();
const seenUrls = new Set();

if (Array.isArray(websites)) {
  websites.forEach((item, idx) => {
    const prefix = `data/websites.json[${idx}] (${item.slug || item.name || 'unknown'})`;
    if (!item.slug || !SLUG_RE.test(item.slug)) fail(`${prefix}: Invalid slug`);
    if (seenSlugs.has(item.slug)) fail(`${prefix}: Duplicate slug "${item.slug}"`);
    seenSlugs.add(item.slug);

    if (!item.name || typeof item.name !== 'string') fail(`${prefix}: Missing name`);
    if (!item.url || !/^https?:\/\//.test(item.url)) fail(`${prefix}: URL must start with http:// or https://`);
    const normalizedUrl = (item.url || '').replace(/\/+$/, '').toLowerCase();
    if (seenUrls.has(normalizedUrl)) fail(`${prefix}: Duplicate URL "${item.url}"`);
    seenUrls.add(normalizedUrl);

    if (!item.domain || typeof item.domain !== 'string') fail(`${prefix}: Missing domain`);
    if (!categorySlugs.has(item.category)) {
      fail(`${prefix}: Unknown category "${item.category}" (add it to data/categories.json first)`);
    }
    if (!item.tagline || item.tagline.length < 15) fail(`${prefix}: Tagline is missing or too short`);
    if (!item.summary || item.summary.length < 40) fail(`${prefix}: Summary is missing or too short`);
    if (!Array.isArray(item.detailedGuide) || item.detailedGuide.length < 2) {
      fail(`${prefix}: detailedGuide must be an array of at least 2 paragraphs`);
    }
    if (!item.bestFor || typeof item.bestFor !== 'string') fail(`${prefix}: Missing bestFor`);
    if (!Array.isArray(item.keyFeatures) || item.keyFeatures.length < 2) {
      fail(`${prefix}: keyFeatures must have at least 2 bullet items`);
    }
    if (!item.proTip || typeof item.proTip !== 'string') fail(`${prefix}: Missing proTip`);
    if (item.pricing && !ALLOWED_PRICING.has(item.pricing)) {
      fail(`${prefix}: pricing must be one of ${[...ALLOWED_PRICING].join(', ')}`);
    }
    if (item.featured !== undefined && typeof item.featured !== 'boolean') {
      fail(`${prefix}: featured must be true or false`);
    }
    if (item.alternatives !== undefined) {
      if (!Array.isArray(item.alternatives)) {
        fail(`${prefix}: alternatives must be an array of slugs`);
      } else {
        item.alternatives.forEach((slug) => {
          if (slug === item.slug) fail(`${prefix}: alternatives cannot reference the same slug`);
          else if (!seenSlugs.has(slug) && !websites.some((other) => other.slug === slug)) {
            fail(`${prefix}: unknown alternative "${slug}"`);
          }
        });
      }
    }
    if (item.addedAt && !DATE_RE.test(item.addedAt)) fail(`${prefix}: addedAt must be YYYY-MM-DD`);
    if (item.updatedAt && !DATE_RE.test(item.updatedAt)) fail(`${prefix}: updatedAt must be YYYY-MM-DD`);
  });
} else {
  fail('data/websites.json must be an array');
}

if (Array.isArray(websites) && fs.existsSync(LOGOS_PATH)) {
  const logos = readJson(LOGOS_PATH, 'data/logos.json');
  const entries = logos && logos.logos ? logos.logos : {};
  const seenFiles = new Set();
  Object.entries(entries).forEach(([slug, logo]) => {
    if (!seenSlugs.has(slug)) fail(`data/logos.json: logo for unknown slug "${slug}"`);
    if (!logo.file || !logo.file.startsWith('assets/logos/')) fail(`data/logos.json (${slug}): invalid file path`);
    if (seenFiles.has(logo.file)) fail(`data/logos.json: duplicate file "${logo.file}"`);
    seenFiles.add(logo.file);
    if (!fs.existsSync(path.join(ROOT, 'src', logo.file))) {
      fail(`data/logos.json (${slug}): missing file ${logo.file}`);
    }
  });
}

if (Array.isArray(websites) && fs.existsSync(VERIFICATION_PATH)) {
  const verification = readJson(VERIFICATION_PATH, 'data/verification.json');
  if (verification) {
    const summary = verification.summary || {};
    if (summary.sites !== websites.length) {
      fail(`data/verification.json is stale: ${summary.sites || 0} checked, ${websites.length} entries. Run node scripts/verify-sites.js`);
    }
    if (summary.blocked) fail(`data/verification.json reports ${summary.blocked} blocklisted entr${summary.blocked === 1 ? 'y' : 'ies'}`);
    if (summary.archivedRepositories) fail(`data/verification.json reports ${summary.archivedRepositories} archived or disabled GitHub repositories`);
    const checked = new Set((verification.sites || []).map((record) => record.slug));
    websites.forEach((website) => {
      if (!checked.has(website.slug)) fail(`data/verification.json has no check for "${website.slug}". Run node scripts/verify-sites.js`);
    });
  }
}

if (errors.length > 0) {
  console.error(`Validation failed with ${errors.length} error(s):\n`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log(`Validation passed: ${categories.length} categories, ${websites.length} websites.`);
