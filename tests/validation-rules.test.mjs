import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ERROR_CODES,
  ERROR_CODE_LIST,
  ValidationError,
  isErrorCode,
  describeError,
  isValidationError,
} from '../src/core/errors/index.mjs';
import { loadRules, getRule, validateContent, validateBatch } from '../src/core/validation/index.mjs';

const rules = loadRules();
const ctx = (field) => ({ filePath: 'content/2026/first/2026--first--标题--来源.md', field, rule: field, details: {}, contentRoot: 'content' });

function expectCode(code, fn) {
  assert.throws(fn, (err) => {
    assert.ok(isValidationError(err), `expected ValidationError, got ${err}`);
    assert.equal(err.code, code, `expected ${code}, got ${err.code}: ${err.message}`);
    return true;
  });
}

test('error catalog is complete, stable and interpolates context', () => {
  assert.ok(ERROR_CODE_LIST.length >= 30);
  assert.ok(isErrorCode('E_SLUG_DUPLICATE'));
  assert.equal(isErrorCode('E_NOT_REAL'), false);
  const described = describeError('E_DATE_OUT_OF_RANGE', { value: 1999, min: 2000, max: 2099 });
  assert.match(described.message, /1999/);
  assert.match(described.message, /2000-2099/);
  assert.throws(() => describeError('E_NOT_REAL'), RangeError);
  assert.throws(() => new ValidationError('E_NOT_REAL'), RangeError);
});
