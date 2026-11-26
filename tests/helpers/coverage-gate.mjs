import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(here, '..', '..');
export const TEST_CONFIG_PATH = path.join(REPO_ROOT, 'config', 'test-config.json');

export function loadTestConfig(configPath = TEST_CONFIG_PATH) {
  return JSON.parse(fs.readFileSync(configPath, 'utf8'));
}

function toPosix(value) {
  return String(value ?? '').replace(/\\/g, '/');
}

/**
 * Parse an lcov.info trace into per-source-file line/branch/function metrics.
 * Only counters without trailing `,` segments are required by lcov 1.x/2.x.
 */
export function parseLcov(text) {
  const files = new Map();
  let current = null;
  for (const rawLine of String(text).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const [key, ...rest] = line.split(':');
    const value = rest.join(':');
    if (key === 'SF') {
      current = { file: toPosix(value), lines: 0, linesHit: 0, branches: 0, branchesHit: 0, functions: 0, functionsHit: 0 };
      files.set(current.file, current);
    } else if (current) {
      if (key === 'LF') current.lines = Number(value);
      else if (key === 'LH') current.linesHit = Number(value);
      else if (key === 'BRF') current.branches = Number(value);
      else if (key === 'BRH') current.branchesHit = Number(value);
      else if (key === 'FNF') current.functions = Number(value);
      else if (key === 'FNH') current.functionsHit = Number(value);
      else if (key === 'end_of_record') current = null;
    }
  }
  return files;
}

function percentage(hit, total) {
  return total > 0 ? Number(((hit / total) * 100).toFixed(2)) : 100;
}

function aggregate(records) {
  const totals = records.reduce((acc, record) => {
    acc.lines += record.lines;
    acc.linesHit += record.linesHit;
    acc.branches += record.branches;
    acc.branchesHit += record.branchesHit;
    acc.functions += record.functions;
    acc.functionsHit += record.functionsHit;
    return acc;
  }, { lines: 0, linesHit: 0, branches: 0, branchesHit: 0, functions: 0, functionsHit: 0 });
  return {
    files: records.length,
    lines: percentage(totals.linesHit, totals.lines),
    branches: percentage(totals.branchesHit, totals.branches),
    functions: percentage(totals.functionsHit, totals.functions),
  };
}

/** Evaluate coverage against config/test-config.json minimums. */
export function evaluateCoverage(lcovText, config = loadTestConfig()) {
  const files = lcovText instanceof Map ? lcovText : parseLcov(lcovText);
  const all = [...files.values()];
  const global = aggregate(all);
  const minimum = config.coverage.minimum;
  const failures = [];

  for (const metric of ['lines', 'branches', 'functions']) {
    if (global[metric] < minimum.global[metric]) {
      failures.push(`global ${metric}: ${global[metric]}% < ${minimum.global[metric]}%`);
    }
  }

  const modules = minimum.modules.map((spec) => {
    const prefix = toPosix(spec.path);
    const records = all.filter((record) => toPosix(record.file).includes(prefix));
    const metrics = aggregate(records);
    for (const metric of ['lines', 'branches', 'functions']) {
      if (metrics[metric] < spec[metric]) {
        failures.push(`${prefix} ${metric}: ${metrics[metric]}% < ${spec[metric]}%`);
      }
    }
    return { path: prefix, ...metrics, minimum: spec };
  });

  return { ok: failures.length === 0, global, modules, failures };
}

/** Read an lcov trace file from disk (relative paths resolve from repository root). */
export function readCoverageFile(lcovPath, root = REPO_ROOT) {
  const target = path.isAbsolute(lcovPath) ? lcovPath : path.resolve(root, lcovPath);
  if (!fs.existsSync(target)) {
    throw new Error(`Coverage trace not found at ${target}; run "npm run test:coverage" first.`);
  }
  return fs.readFileSync(target, 'utf8');
}

export function formatCoverageReport(report) {
  const rows = [
    'Coverage thresholds (config/test-config.json):',
    `  global: lines ${report.global.lines}% / branches ${report.global.branches}% / functions ${report.global.functions}%`,
  ];
  for (const mod of report.modules) {
    rows.push(`  ${mod.path}: lines ${mod.lines}% (min ${mod.minimum.lines}%)`
      + ` / branches ${mod.branches}% (min ${mod.minimum.branches}%)`
      + ` / functions ${mod.functions}% (min ${mod.minimum.functions}%)`);
  }
  if (report.failures.length > 0) {
    rows.push('  FAILED:', ...report.failures.map((failure) => `    - ${failure}`));
  } else {
    rows.push('  PASS: all minimum coverage thresholds met.');
  }
  return rows.join('\n');
}
