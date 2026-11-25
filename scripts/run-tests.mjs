#!/usr/bin/env node
/** Run node:test with lcov coverage emission and enforce config/test-config.json thresholds. */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadTestConfig, readCoverageFile, evaluateCoverage, formatCoverageReport } from '../tests/helpers/coverage-gate.mjs';

const config = loadTestConfig();
const lcovPath = config.coverage.lcovPath;
fs.mkdirSync(path.dirname(lcovPath), { recursive: true });

const args = [
  '--experimental-test-coverage',
  '--test-reporter=lcov',
  `--test-reporter-destination=${lcovPath}`,
  '--test-reporter-destination=stdout',
  '--test',
  config.testDirectory,
];
const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const report = evaluateCoverage(readCoverageFile(lcovPath), config);
console.log(formatCoverageReport(report));
process.exit(report.ok ? 0 : 1);
