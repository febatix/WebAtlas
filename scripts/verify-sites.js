#!/usr/bin/env node
'use strict';

// Verifies every directory entry before publishing:
//   1. The URL resolves over HTTPS and returns a document.
//   2. The hostname is absent from public phishing and malware blocklists.
//   3. GitHub repository URLs are confirmed through the public GitHub API.
// Writes data/verification.json as the evidence record.
//
// Usage: node scripts/verify-sites.js [--strict]
// Network-dependent and intentionally not part of the normal build.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WEBSITES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'websites.json'), 'utf8'));
const OUTPUT = path.join(ROOT, 'data', 'verification.json');
const STRICT = process.argv.includes('--strict');
const UA = 'WebAtlas/1.0 (+https://mukund-buddy.github.io/WebAtlas/terms.html)';

const FEEDS = [
  { name: 'OpenPhish', url: 'https://openphish.com/feed.txt' },
  { name: 'Phishing Army', url: 'https://phishing.army/download/phishing_army_blocklist_extended.txt' },
  { name: 'URLhaus filter', url: 'https://malware-filter.gitlab.io/malware-filter/urlhaus-filter.txt' }
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url, options = {}, timeout = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      ...options,
      headers: {
        'user-agent': UA,
        accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        ...(options.headers || {})
      }
    });
  } finally {
    clearTimeout(timer);
  }
}

function hostFromLine(line) {
  const clean = line.trim();
  if (!clean || clean.startsWith('#') || clean.startsWith('!')) return null;
  if (clean.startsWith('||')) {
    const value = clean.slice(2).split('^')[0].replace(/\$.*$/, '').trim().toLowerCase();
    return value || null;
  }
  if (/^https?:\/\//i.test(clean)) {
    try {
      const url = new URL(clean);
      return `${url.hostname.toLowerCase()}${url.pathname}`;
    } catch (error) {
      return null;
    }
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(clean)) return clean.toLowerCase();
  return null;
}

async function loadFeed(feed) {
  try {
    const response = await fetchWithTimeout(feed.url, {}, 60000);
    if (!response.ok) return { ...feed, ok: false, entries: 0, reason: `HTTP ${response.status}` };
    const text = await response.text();
    const hosts = new Set();
    text.split(/\r?\n/).forEach((line) => {
      const host = hostFromLine(line);
      if (host) hosts.add(host);
    });
    return { ...feed, ok: true, entries: hosts.size, hosts };
  } catch (error) {
    return { ...feed, ok: false, entries: 0, reason: error.name === 'AbortError' ? 'timeout' : error.message };
  }
}

function blockedBy(host, siteUrl, hosts) {
  if (!host) return false;
  if (hosts.has(host)) return true;
  const parts = host.split('.');
  for (let index = 1; index < parts.length - 1; index += 1) {
    if (hosts.has(parts.slice(index).join('.'))) return true;
  }
  const normalized = siteUrl.toLowerCase().replace(/\/+$/, '');
  for (const entry of hosts) {
    if (entry.includes('/')) {
      const secure = `https://${entry}`.replace(/\/+$/, '');
      const plain = `http://${entry}`.replace(/\/+$/, '');
      if (normalized === secure || normalized === plain) return true;
      if (normalized.startsWith(`${secure}/`) || normalized.startsWith(`${plain}/`)) return true;
    }
  }
  return false;
}

async function checkSite(item, feeds) {
  const host = new URL(item.url).hostname.toLowerCase();
  const matches = feeds.filter((feed) => feed.ok && blockedBy(host, item.url, feed.hosts)).map((feed) => feed.name);
  const record = {
    slug: item.slug,
    url: item.url,
    host,
    checkedAt: new Date().toISOString(),
    https: item.url.startsWith('https://'),
    reachable: false,
    status: null,
    finalUrl: null,
    blocklists: { clean: matches.length === 0, matches }
  };

  if (!record.https) {
    record.error = 'URL is not HTTPS';
    return record;
  }

  try {
    const response = await fetchWithTimeout(item.url, { headers: { accept: 'text/html,application/xhtml+xml' } }, 25000);
    record.status = response.status;
    record.finalUrl = response.url;
    record.reachable = response.ok;
    if (!response.ok) record.error = `HTTP ${response.status}`;
  } catch (error) {
    record.error = error.name === 'AbortError' ? 'timeout' : error.message;
  }

  if (host === 'github.com') {
    const repoPath = new URL(item.url).pathname.replace(/^\/|\/$/g, '');
    if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repoPath)) {
      try {
        const response = await fetchWithTimeout(`https://api.github.com/repos/${repoPath}`, {
          headers: { accept: 'application/vnd.github+json' }
        }, 20000);
        if (response.ok) {
          const repo = await response.json();
          record.github = {
            fullName: repo.full_name,
            archived: Boolean(repo.archived),
            disabled: Boolean(repo.disabled),
            license: repo.license ? repo.license.spdx_id : null,
            stars: repo.stargazers_count,
            updatedAt: repo.updated_at
          };
        } else {
          record.github = { error: `GitHub API HTTP ${response.status}` };
        }
      } catch (error) {
        record.github = { error: error.name === 'AbortError' ? 'timeout' : error.message };
      }
    }
  }

  return record;
}

async function main() {
  console.log('Loading public blocklists...');
  const feeds = [];
  for (const feed of FEEDS) {
    const loaded = await loadFeed(feed);
    feeds.push(loaded);
    console.log(`${loaded.ok ? '+' : '!'} ${feed.name}: ${loaded.ok ? `${loaded.entries} hosts` : loaded.reason}`);
    await sleep(500);
  }

  console.log(`\nChecking ${WEBSITES.length} entries...`);
  const sites = [];
  for (const item of WEBSITES) {
    const record = await checkSite(item, feeds);
    sites.push(record);
    const verdict = record.blocklists.clean ? (record.reachable ? 'ok' : 'unreachable') : 'BLOCKED';
    console.log(`${verdict.padEnd(11)} ${item.slug} (${record.status || 'no response'})`);
    await sleep(650);
  }

  const blocked = sites.filter((record) => !record.blocklists.clean);
  const unreachable = sites.filter((record) => !record.reachable);
  const archivedRepos = sites.filter((record) => record.github && (record.github.archived || record.github.disabled));

  const payload = {
    generatedAt: new Date().toISOString(),
    method: 'Reachability over HTTPS, public phishing/malware blocklists, and the GitHub repository API.',
    feeds: feeds.map((feed) => ({ name: feed.name, url: feed.url, ok: feed.ok, hosts: feed.entries })),
    summary: {
      sites: sites.length,
      clean: sites.length - blocked.length,
      blocked: blocked.length,
      unreachable: unreachable.length,
      archivedRepositories: archivedRepos.length
    },
    sites
  };

  fs.writeFileSync(OUTPUT, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`\nWrote ${path.relative(ROOT, OUTPUT)}`);
  console.log(`Clean ${payload.summary.clean}/${payload.summary.sites}; blocked ${blocked.length}; unreachable ${unreachable.length}.`);

  if (blocked.length) {
    console.error('Blocklisted hosts:', blocked.map((record) => record.slug).join(', '));
    process.exitCode = 1;
  } else if (STRICT && unreachable.length) {
    console.error('Unreachable entries in strict mode:', unreachable.map((record) => record.slug).join(', '));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
