#!/usr/bin/env node
/** Enforce the per-module and global coverage thresholds from config/test-config.json. */
import { loadTestConfig, readCoverageFile, evaluateCoverage, formatCoverageReport } from '../tests/helpers/coverage-gate.mjs';

export function main(argv = process.argv.slice(2)) {
  const config = loadTestConfig();
  const lcovPath = argv[0] || config.coverage.lcovPath;
  if (argv.length > 1) {
    console.error('Usage: node scripts/check-coverage.mjs [lcov-path]');
    return 2;
  }
  try {
    const trace = readCoverageFile(lcovPath);
    const report = evaluateCoverage(trace, config);
    console.log(formatCoverageReport(report));
    return report.ok ? 0 : 1;
  } catch (err) {
    console.error(err.message);
    return 2;
  }
}

if (process.argv[1] && process.argv[1].endsWith('check-coverage.mjs')) {
  process.exitCode = main();
}
