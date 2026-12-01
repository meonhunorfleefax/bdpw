import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTestConfig, parseLcov, evaluateCoverage, formatCoverageReport } from '../helpers/coverage-gate.mjs';
import { assertValidationError, assertDiagnosticCollection, assertEntryContract } from '../helpers/assertions.mjs';
import { makeTemporaryWorkspace, readFixtureText, makeTaxonomy } from '../helpers/fixtures.mjs';
import { ValidationError } from '../../src/core/errors/index.mjs';
import { main as checkCoverage } from '../../scripts/check-coverage.mjs';

