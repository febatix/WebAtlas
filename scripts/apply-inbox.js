#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const INBOX = path.join(ROOT, 'agent', 'inbox');
const CATS = path.join(ROOT, 'data', 'categories.json');
const SITES = path.join(ROOT, 'data', 'websites.json');
const QUEUE = path.join(ROOT, 'agent', 'queue.json');

if (!fs.existsSync(INBOX)) {
  console.log('No agent/inbox folder; nothing to apply.');
  process.exit(0);
}
const files = fs.readdirSync(INBOX).filter((f) => f.endsWith('.json')).sort();
if (!files.length) {
  console.log('Inbox is empty; nothing to apply.');
  process.exit(0);
}

const cats = JSON.parse(fs.readFileSync(CATS, 'utf8'));
const sites = JSON.parse(fs.readFileSync(SITES, 'utf8'));
const seenSlugs = new Set(sites.map((s) => s.slug));
const seenUrls = new Set(sites.map((s) => (s.url || '').replace(/\/+$/, '').toLowerCase()));

for (const f of files) {
  const doc = JSON.parse(fs.readFileSync(path.join(INBOX, f), 'utf8'));
  for (const c of doc.categories || []) {
    if (!cats.some((x) => x.slug === c.slug)) {
      cats.push(c);
      console.log('category +', c.slug);
    }
  }
  for (const e of doc.entries || []) {
    const norm = (e.url || '').replace(/\/+$/, '').toLowerCase();
    if (seenSlugs.has(e.slug) || seenUrls.has(norm)) {
      console.log('skip duplicate', e.slug);
      continue;
    }
    sites.push(e);
    seenSlugs.add(e.slug);
    seenUrls.add(norm);
    console.log('entry +', e.slug);
  }
  const date = doc.date || f.replace(/\.json$/, '');
  const daily = path.join(ROOT, 'agent', 'daily', date + '.json');
  fs.mkdirSync(path.dirname(daily), { recursive: true });
  fs.writeFileSync(daily, JSON.stringify({ date, entries: doc.entries || [] }, null, 2) + '\n');
  fs.unlinkSync(path.join(INBOX, f));
}

fs.writeFileSync(CATS, JSON.stringify(cats, null, 2) + '\n');
fs.writeFileSync(SITES, JSON.stringify(sites, null, 2) + '\n');
const q = JSON.parse(fs.readFileSync(QUEUE, 'utf8'));
q.lastRun = new Date().toISOString();
fs.writeFileSync(QUEUE, JSON.stringify(q, null, 2) + '\n');
console.log('Totals:', cats.length, 'categories,', sites.length, 'websites');
