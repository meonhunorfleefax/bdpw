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

