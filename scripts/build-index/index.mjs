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
export function collectContent(root, contentRoot = 'content') {
  const base = path.join(root, contentRoot);
  if (!fs.existsSync(base)) return [];
  const results = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name, 'zh-CN'))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.md')) {
        const relative = path.relative(root, full).split(path.sep).join('/');
        results.push({ filePath: relative, body: fs.readFileSync(full, 'utf8') });
      }
    }
  };
  walk(base);
  return results;
}

export function run(argv = []) {
  const opts = parseArgs(argv);
  const rules = loadRules();
  const inputs = collectContent(opts.root, rules.contentRoot);
  const manifest = buildManifest(inputs, {
    taxonomy: {
      contentRoot: rules.contentRoot,
      filename: { extension: rules.extension, delimiter: rules.delimiter, canonical: rules.canonical },
      year: rules.date,
      source: rules.source,
      columns: rules.columns,
      slug: rules.slug,
      index: rules.index,
      tags: rules.tags,
    },
    nearDuplicateThreshold: opts.threshold,
  });
  manifest.generatedAt = new Date().toISOString();

  const manifestPath = opts.manifest || path.join(opts.root, rules.index?.manifestPath || 'data/manifest.json');
  const catalogPath = opts.catalog || path.join(opts.root, rules.index?.catalogPath || 'docs/catalog.md');
  const catalog = renderCatalog(manifest);

  if (opts.check && fs.existsSync(manifestPath)) {
    const current = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    validateManifest(current);
    const withoutTimestamp = { ...manifest, generatedAt: null };
    const matches = JSON.stringify(current) === JSON.stringify(withoutTimestamp);
    if (!matches) {
      return { manifest, catalog, changed: true, checked: true, manifestPath, catalogPath };
    }
  }

  if (!opts.check && !opts.json) {
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    fs.mkdirSync(path.dirname(catalogPath), { recursive: true });
    fs.writeFileSync(catalogPath, catalog, 'utf8');
  }
  return { manifest, catalog, changed: !opts.check, checked: opts.check, manifestPath, catalogPath };
}

function main() {
  try {
    const { manifest, changed, checked } = run(process.argv.slice(2));
    const errs = manifest.summary.errors;
    const warns = manifest.summary.warnings;
    console.log(`[build-index] ${checked ? 'CHECK' : 'OK'}: ${manifest.summary.total} entries, `
      + `${manifest.summary.tags} tags, ${errs} errors, ${warns} warnings`
      + (changed && checked ? ' (out of date)' : ''));
    if (checked && changed) process.exitCode = 1;
    if (!checked && errs > 0) process.exitCode = 1;
  } catch (err) {
    console.error(`[build-index] ${err.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
