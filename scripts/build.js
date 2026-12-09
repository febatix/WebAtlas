#!/usr/bin/env node
'use strict';

// WebAtlas static site builder.
// Usage: node scripts/build.js
// Reads data/ and src/, writes a complete site into dist/.

const {
  cleanDir,
  ASSET_VERSION,
  site,
  categories,
  websites
} = require('./lib/context');
const { buildAllPages } = require('./lib/pages');
const { buildAssets } = require('./lib/assets');

function main() {
  const started = Date.now();
  cleanDir(require('./lib/context').DIST_DIR);

  const { pages } = buildAllPages();
  buildAssets();

  const duration = Date.now() - started;
  console.log(
    `Built ${site.siteName} in ${duration}ms: ` +
    `${pages} pages, ` +
    `${websites.length} field guides, ${categories.length} disciplines, ` +
    `asset ${ASSET_VERSION}.`
  );
}

main();
