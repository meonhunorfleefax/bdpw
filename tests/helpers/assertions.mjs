import assert from 'node:assert/strict';
import { ERROR_CODES, isErrorCode, isValidationError } from '../../src/core/errors/index.mjs';
import { loadTestConfig } from './coverage-gate.mjs';

const testConfig = loadTestConfig();

/**
 * Assert that `fn` throws a ValidationError with the expected stable code,
 * and that its diagnostic contract (severity, interpolation, JSON shape) holds.
 */
export function assertValidationError(fn, expectedCode, expectedContext = {}) {
  assert.ok(isErrorCode(expectedCode), `test used unknown expected code "${expectedCode}"`);
  assert.throws(fn, (err) => {
    assert.ok(isValidationError(err), `expected ValidationError, got ${err}`);
    assert.equal(err.code, expectedCode, `expected ${expectedCode}, got ${err.code}: ${err.message}`);
    assert.equal(err.name, 'ValidationError');
    assert.equal(err.severity, ERROR_CODES[expectedCode].severity);
    assert.ok(isErrorCode(err.code));
    assert.equal(typeof err.message, 'string');
    assert.ok(err.message.length > 0);
    assert.equal(typeof err.hint, 'string');
    assert.match(err.formatDiagnostic(), /^\[E_/);
    if (testConfig.assertions.requireSerializableDiagnostics) {
      const json = err.toJSON();
      assert.equal(json.code, err.code);
      assert.equal(json.severity, err.severity);
      assert.equal(json.message, err.message);
      assert.equal(json.hint, err.hint);
      for (const field of testConfig.assertions.requiredDiagnosticFields) {
        assert.ok(Object.hasOwn(json, field), `diagnostic missing field "${field}"`);
      }
    }
    for (const [key, value] of Object.entries(expectedContext)) {
      if (key === 'details') assertDetailsMatch(err.details, value);
      else assert.deepEqual(err[key], value, `context mismatch for "${key}"`);
    }
    return true;
  });
}

/** Assert that a diagnostic contains the expected subset of structured details. */
export function assertDetailsMatch(actual, expected) {
  for (const [key, value] of Object.entries(expected)) {
    assert.deepEqual(actual?.[key], value, `detail mismatch for "${key}"`);
  }
}

/** Assert that every issue in a collection follows the shared diagnostic contract. */
