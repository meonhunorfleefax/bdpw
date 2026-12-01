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
