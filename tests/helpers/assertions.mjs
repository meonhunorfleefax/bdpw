import assert from 'node:assert/strict';
import { ERROR_CODES, isErrorCode, isValidationError } from '../../src/core/errors/index.mjs';
import { loadTestConfig } from './coverage-gate.mjs';

const testConfig = loadTestConfig();

/**
 * Assert that `fn` throws a ValidationError with the expected stable code,
 * and that its diagnostic contract (severity, interpolation, JSON shape) holds.
 */
