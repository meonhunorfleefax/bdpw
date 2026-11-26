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
