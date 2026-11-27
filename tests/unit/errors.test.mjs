import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ERROR_CODES,
  ERROR_CODE_LIST,
  isErrorCode,
  describeError,
  interpolate,
  ValidationError,
  isValidationError,
} from '../../src/core/errors/index.mjs';
import { assertValidationError } from '../helpers/assertions.mjs';

test('error catalog: every code has severity, message and hint', () => {
  assert.ok(ERROR_CODE_LIST.length >= 30);
  for (const code of ERROR_CODE_LIST) {
    assert.ok(isErrorCode(code));
    const meta = ERROR_CODES[code];
    assert.match(meta.severity, /^(error|warning|fatal)$/);
    assert.ok(meta.message.length > 0);
    assert.ok(meta.hint.length > 0);
    const described = describeError(code);
    assert.equal(described.code, code);
    assert.equal(described.message, interpolate(meta.message, {}));
    assert.equal(described.hint, meta.hint);
  }
  assert.equal(isErrorCode(null), false);
  assert.equal(isErrorCode('E_NOT_REAL'), false);
  assert.throws(() => describeError('E_NOT_REAL'), RangeError);
});

test('interpolate only replaces defined context keys and preserves unknown tokens', () => {
  assert.equal(interpolate('{a}-{b}-{c}', { a: 1, b: 'x' }), '1-x-{c}');
  assert.equal(interpolate('no tokens'), 'no tokens');
  assert.equal(interpolate('{a}', { a: 0 }), '0');
});

test('describeError honors severity overrides and interpolates details', () => {
  const described = describeError('E_DATE_OUT_OF_RANGE', {
    value: 1999,
    min: 2000,
    max: 2099,
    fallback: 'undated',
    severity: 'warning',
  });
  assert.equal(described.severity, 'warning');
  assert.match(described.message, /1999/);
  assert.match(described.message, /2000-2099/);
});
