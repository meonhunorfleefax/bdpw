import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTestConfig, parseLcov, evaluateCoverage, formatCoverageReport } from '../helpers/coverage-gate.mjs';
import { assertValidationError, assertDiagnosticCollection, assertEntryContract } from '../helpers/assertions.mjs';
import { makeTemporaryWorkspace, readFixtureText, makeTaxonomy } from '../helpers/fixtures.mjs';
import { ValidationError } from '../../src/core/errors/index.mjs';
import { main as checkCoverage } from '../../scripts/check-coverage.mjs';

const SAMPLE_LCOV = [
  'TN:',
  'SF:src/core/errors/codes.mjs',
  'LF:10',
  'LH:9',
  'BRF:4',
  'BRH:4',
  'FNF:2',
  'FNH:2',
  'end_of_record',
  'SF:src/core/validation/rules.mjs',
  'LF:100',
  'LH:85',
  'BRF:40',
  'BRH:30',
  'FNF:10',
  'FNH:9',
  'end_of_record',
  'SF:src/core/taxonomy/classify.mjs',
  'LF:50',
  'LH:40',
  'BRF:20',
  'BRH:14',
  'FNF:6',
  'FNH:5',
  'end_of_record',
  'SF:src/core/indexer/manifest.mjs',
  'LF:50',
  'LH:42',
  'BRF:20',
  'BRH:15',
  'FNF:5',
  'FNH:4',
  'end_of_record',
  'SF:scripts/build-index/index.mjs',
  'LF:60',
  'LH:20',
  'BRF:20',
  'BRH:4',
  'FNF:6',
  'FNH:2',
  'end_of_record',
].join('\n');

test('test-config.json defines runner, fixtures, assertion contract and coverage gates', () => {
  const config = loadTestConfig();
  assert.equal(config.runner, 'node:test');
  assert.equal(config.testDirectory, 'tests');
  assert.ok(config.coverage.minimum.global.lines > 0);
  assert.equal(config.coverage.minimum.modules.length, 4);
  assert.ok(config.assertions.requireValidationErrorCodes);
  assert.ok(config.assertions.requiredDiagnosticFields.includes('code'));
});

test('parseLcov parses per-file counters and computes percentages', () => {
  const files = parseLcov(SAMPLE_LCOV);
  assert.equal(files.size, 5);
  assert.equal(files.get('src/core/errors/codes.mjs').linesHit, 9);
  const report = evaluateCoverage(SAMPLE_LCOV);
  assert.equal(report.ok, true);
  assert.equal(report.global.lines, 78.52);
  assert.equal(report.modules.length, 4);
  assert.equal(formatCoverageReport(report).includes('PASS'), true);
});

test('evaluateCoverage fails when a module drops below its threshold', () => {
  const low = SAMPLE_LCOV.replace('SF:src/core/errors/codes.mjs', 'SF:src/core/errors/codes.mjs\nDA:1,0');
  const weakTrace = [
    'SF:src/core/errors/codes.mjs',
    'LF:100', 'LH:50', 'BRF:40', 'BRH:20', 'FNF:10', 'FNH:5',
    'end_of_record',
  ].join('\n');
  assert.ok(weakTrace.includes('LH:50'));
  const report = evaluateCoverage(weakTrace);
  assert.equal(report.ok, false);
  assert.ok(report.failures.some((f) => f.startsWith('src/core/errors/ lines')));
  assert.ok(formatCoverageReport(report).includes('FAILED'));
  assert.ok(low.includes('DA:1,0'));
});

test('check-coverage CLI reports missing trace and enforces thresholds', () => {
  const ws = makeTemporaryWorkspace();
  try {
    assert.equal(checkCoverage([ws.dir + '/nonexistent.info']), 2);
    ws.write('coverage.info', SAMPLE_LCOV);
    assert.equal(checkCoverage([ws.dir + '/coverage.info']), 0);
    ws.write('low.info', 'SF:src/core/errors/codes.mjs\nLF:10\nLH:1\nBRF:10\nBRH:1\nFNF:2\nFNH:1\nend_of_record\n');
    assert.equal(checkCoverage([ws.dir + '/low.info']), 1);
  } finally {
    ws.cleanup();
  }
});

test('assertion helpers enforce diagnostic and entry contracts', () => {
  assertValidationError(
    () => new ValidationError('E_SLUG_EMPTY', { filePath: 'a.md', field: 'slug' }),
    'E_SLUG_EMPTY',
    { filePath: 'a.md', field: 'slug' },
  );
  assert.throws(() => assertValidationError(() => {}, 'E_SLUG_EMPTY'));
  const err = new ValidationError('E_DATE_INVALID_FORMAT');
  assertDiagnosticCollection([err], { min: 1 });
  assertEntryContract({
    id: '2026/first/a', filePath: 'content/2026/first/a.md', filename: 'a.md',
    year: '2026', column: 'first', columnLabel: '第一栏目', source: 's',
    slug: 'a', rawSlug: 'a', title: 'a', date: '2026', tags: [], words: 0, bytes: 0,
  }, { year: '2026' });
  assert.match(readFixtureText('valid-utf8.md'), /示例标题/);
  assert.equal(makeTaxonomy().contentRoot, 'content');
});
