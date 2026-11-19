#!/usr/bin/env node
/**
 * Generates data/manifest.json and docs/catalog.md from the canonical content tree.
 * Supports --check (verify manifest without writing), --json (stdout only),
 * --root <dir>, --out <manifest>, --catalog <file>, --threshold <0..1>.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRules } from '../../src/core/validation/index.mjs';
import { buildManifest, validateManifest, renderCatalog } from '../../src/core/indexer/index.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(here, '..', '..');

export function parseArgs(argv = []) {
  const options = {
    root: REPO_ROOT,
    manifest: null,
    catalog: null,
    check: false,
    json: false,
    threshold: undefined,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') options.check = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--root' || arg === '--out' || arg === '--catalog' || arg === '--threshold') {
      const value = argv[++i];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      if (arg === '--root') options.root = path.resolve(value);
      else if (arg === '--out') options.manifest = path.resolve(value);
      else if (arg === '--catalog') options.catalog = path.resolve(value);
      else options.threshold = Number(value);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (options.threshold !== undefined
    && (!Number.isFinite(options.threshold) || options.threshold < 0 || options.threshold > 1)) {
    throw new Error('--threshold must be a number between 0 and 1');
  }
  return options;
}

/** Recursively collect markdown files under <root>/<contentRoot>. */
