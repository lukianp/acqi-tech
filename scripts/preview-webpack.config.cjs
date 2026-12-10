/* eslint-disable */
'use strict';

/**
 * Preview build wrapper for the gated /preview surface on acqi.tech.
 *
 * The real like-for-like ACQI browser replica lives outside this repository and
 * is shared with other sessions, so its webpack.web.config.js is never edited.
 * This wrapper requires that config unchanged and overrides exactly two things:
 *
 *   1. output.publicPath, so every script, stylesheet, lazy chunk, worker and
 *      asset resolves under /preview/ instead of the site root;
 *   2. the build cache, which is switched off so a publicPath change can never
 *      be served from a stale cache entry and nothing is written back into the
 *      replica's shared .webpack-cache directory.
 *
 * Everything else, including the entry, the module rules, the split-chunk
 * groups and the DefinePlugin stamps, comes from the replica config as-is.
 *
 * Usage (from the replica folder):
 *   node node_modules/webpack/bin/webpack.js --config <this file>
 */

const path = require('path');

const REPLICA_ROOT = process.env.ACQI_REPLICA_ROOT || 'D:/Scripts/acqi-web-replica/guiv2';
const PUBLIC_PATH = process.env.ACQI_PREVIEW_PUBLIC_PATH || '/preview/';

const config = require(path.join(REPLICA_ROOT, 'webpack.web.config.js'));

if (!config.output || typeof config.output !== 'object') {
  throw new Error('the replica webpack config has no output block to override');
}

config.name = 'acqi-web-replica-preview';
config.output.publicPath = PUBLIC_PATH;
config.cache = false;

module.exports = config;
