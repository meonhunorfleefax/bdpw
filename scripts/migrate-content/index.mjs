#!/usr/bin/env node
/**
 * Migrates flat Markdown documents into content/<year>/<column>/ using
 * config/content-taxonomy.json. Safe to re-run: already-canonical files are
 * detected and skipped; collisions are reported instead of overwriting.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const configPath = path.join(repoRoot, 'config', 'content-taxonomy.json');

export function loadConfig(configFile = configPath) {
  const raw = fs.readFileSync(configFile, 'utf8');
  let config;
  try {
    config = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid taxonomy config ${configFile}: ${err.message}`);
  }
  for (const key of ['contentRoot', 'columns', 'filename', 'year', 'source', 'slug']) {
    if (config[key] === undefined) {
      throw new Error(`Invalid taxonomy config ${configFile}: missing "${key}"`);
    }
  }
  if (!Array.isArray(config.columns) || config.columns.length === 0) {
    throw new Error(`Invalid taxonomy config ${configFile}: "columns" must be a non-empty array`);
  }
  if (!config.columns.some((c) => c.default)) {
    throw new Error(`Invalid taxonomy config ${configFile}: a default column is required`);
  }
  const ids = new Set();
  for (const col of config.columns) {
    if (!col.id || !/^[a-z0-9_-]+$/.test(col.id)) {
      throw new Error(`Invalid taxonomy config: bad column id "${col.id}"`);
    }
    if (ids.has(col.id)) {
      throw new Error(`Invalid taxonomy config: duplicate column id "${col.id}"`);
    }
    ids.add(col.id);
  }
  return config;
}

function normalizeSegment(text, config) {
  const { stripLeading, whitespaceReplacement, maxLength } = config.slug;
  let out = String(text).trim();
  let changed = true;
  while (changed) {
    changed = false;
    for (const ch of stripLeading) {
      if (out.startsWith(ch)) {
        out = out.slice(ch.length);
        changed = true;
      }
    }
  }
  out = out.replace(/\s+/g, whitespaceReplacement).replace(/-+/g, '-').replace(/^-+|-+$/g, '');
  if (maxLength > 0 && out.length > maxLength) {
    out = out.slice(0, maxLength).replace(/-+$/g, '');
  }
  return out;
}

function ensureSafeSegment(value, label, forbidden, fallback) {
  if (!value || value === '.' || value === '..' || forbidden.some((ch) => value.includes(ch))) {
    return fallback;
  }
  return value;
}

/** Parse a source filename and return its canonical relative destination. */
export function classify(filename, config) {
  const ext = config.filename.extension;
  if (typeof filename !== 'string' || !filename.endsWith(ext)) {
    throw new Error(`Unsupported file (expected ${ext}): ${filename}`);
  }
  const base = filename.slice(0, -ext.length);
  const delimiter = config.filename.delimiter;
  const parts = base.split(delimiter);
  if (parts.length < 2) {
    throw new Error(`Missing "${delimiter}" delimiter in ${filename}`);
  }

  const rawSource = parts.pop().trim();
  const source = ensureSafeSegment(
    normalizeSegment(rawSource, config),
    'source',
    config.source.forbidden,
    config.source.fallback,
  );

  const head = parts.join(delimiter).trim();
  const yearMatch = head.match(new RegExp(config.year.pattern));
  let year = config.year.fallback;
  let rest = head;
  if (yearMatch) {
    const numeric = Number(yearMatch[1]);
    if (numeric >= config.year.min && numeric <= config.year.max) {
      year = yearMatch[1];
      rest = head.slice(yearMatch[1].length);
    }
  }
  year = ensureSafeSegment(year, 'year', config.source.forbidden, config.year.fallback);

  let column = config.columns.find((c) => c.default);
  let columnRest = rest.trim();
  for (const candidate of config.columns) {
    if (candidate.default) continue;
    for (const prefix of candidate.prefixes || []) {
      if (columnRest.startsWith(prefix)) {
        column = candidate;
        columnRest = columnRest.slice(prefix.length);
        break;
      }
    }
    if (column !== config.columns.find((c) => c.default)) break;
  }

  const slug = ensureSafeSegment(
    normalizeSegment(columnRest, config),
    'slug',
    config.source.forbidden,
    'untitled',
  );
  const canonical = config.filename.canonical
    .replace('{year}', year)
    .replace('{column}', column.id)
    .replace('{slug}', slug)
    .replace('{source}', source);
  return {
    year,
    column: column.id,
    slug,
    source,
    relativePath: path.posix.join(config.contentRoot, year, column.id, canonical),
  };
}

/** Build migration plan for all Markdown files in the repository root. */
export function plan(repo = repoRoot, config = loadConfig()) {
  const rootDocs = new Set(config.rootDocs || []);
  const entries = fs.readdirSync(repo, { withFileTypes: true });
  const moves = [];
  const skipped = [];
  const errors = [];
  const targets = new Map();

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(config.filename.extension)) continue;
    if (rootDocs.has(entry.name)) {
      skipped.push({ file: entry.name, reason: 'root-doc' });
      continue;
    }
    let info;
    try {
      info = classify(entry.name, config);
    } catch (err) {
      errors.push({ file: entry.name, reason: err.message });
      continue;
    }
    const other = targets.get(info.relativePath);
    if (other) {
      errors.push({ file: entry.name, reason: `destination collision with ${other}` });
      continue;
    }
    targets.set(info.relativePath, entry.name);
    moves.push({ from: entry.name, to: info.relativePath, ...info });
  }
  return { moves, skipped, errors };
}

/** Execute a migration plan. With dryRun=true nothing is written. */
export function execute(planResult, repo = repoRoot, { dryRun = false } = {}) {
  if (planResult.errors.length > 0) {
    throw new Error(`Migration aborted: ${planResult.errors.length} error(s)\n` +
      planResult.errors.map((e) => `  ${e.file}: ${e.reason}`).join('\n'));
  }
  let copied = 0;
  let alreadyCanonical = 0;
  for (const move of planResult.moves) {
    const src = path.join(repo, move.from);
    const dst = path.join(repo, move.to);
    if (path.resolve(src) === path.resolve(dst)) {
      alreadyCanonical++;
      continue;
    }
    if (fs.existsSync(dst)) {
      throw new Error(`Refusing to overwrite existing file: ${move.to}`);
    }
    if (!dryRun) {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      fs.unlinkSync(src);
    }
    copied++;
  }
  return { copied, alreadyCanonical, total: planResult.moves.length };
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run') || args.includes('--check');
  const config = loadConfig();
  const result = plan(repoRoot, config);
  const summary = execute(result, repoRoot, { dryRun });
  const counts = {};
  for (const move of result.moves) {
    const key = `${move.year}/${move.column}`;
    counts[key] = (counts[key] || 0) + 1;
  }
  console.log(`[migrate-content] ${dryRun ? 'DRY RUN' : 'APPLIED'}: ` +
    `${summary.copied} to move, ${summary.alreadyCanonical} already canonical, ` +
    `${result.skipped.length} root docs skipped, ${result.errors.length} errors`);
  console.log('[migrate-content] buckets:', JSON.stringify(counts));
  if (result.errors.length > 0) {
    for (const e of result.errors) console.error(`  ERROR ${e.file}: ${e.reason}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
