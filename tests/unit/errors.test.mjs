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

test('ValidationError rejects unknown codes and preserves context, cause and diagnostics', () => {
  assert.throws(() => new ValidationError('E_UNKNOWN_CODE'), RangeError);
  const cause = new Error('root cause');
  const err = new ValidationError('E_SLUG_DUPLICATE', {
    filePath: 'content/2026/first/2026--first--重复--来源A.md',
    field: 'duplicateSlug',
    rule: 'duplicateSlug',
    value: '2026/first/重复',
    details: {
      value: '2026/first/重复',
      scope: 'year-column-slug',
      otherFile: 'content/2026/first/2026--first--重复--来源B.md',
    },
    cause,
  });
  assert.equal(isValidationError(err), true);
  assert.equal(isValidationError(new Error('plain')), false);
  assert.equal(err.cause, cause);
  assert.equal(err.severity, 'error');
  assert.match(err.formatDiagnostic(), /^content\/2026\/first\/.*:: duplicateSlug: \[E_SLUG_DUPLICATE\]/);
  assert.match(err.formatDiagnostic(), /来源B\.md/);
  const json = err.toJSON();
  assert.equal(json.name, 'ValidationError');
  assert.equal(json.code, 'E_SLUG_DUPLICATE');
  assert.equal(json.details.otherFile, 'content/2026/first/2026--first--重复--来源B.md');
  assert.equal(json.cause, undefined);
});

test('ValidationError supports message overrides, custom hints and severity', () => {
  const err = new ValidationError('E_SOURCE_EMPTY', {
    message: 'missing source for {file}',
    details: { file: 'a.md', fallback: 'unknown' },
    hint: 'custom hint',
    severity: 'fatal',
  });
  assert.equal(err.message, 'missing source for a.md');
  assert.equal(err.hint, 'custom hint');
  assert.equal(err.severity, 'fatal');
  assert.equal(err.formatDiagnostic(), '[E_SOURCE_EMPTY] missing source for a.md');
});

test('assertValidationError helper enforces code, severity and diagnostic JSON contract', () => {
  assertValidationError(
    () => new ValidationError('E_PATH_TRAVERSAL', { details: { segment: '..' } }),
    'E_PATH_TRAVERSAL',
    { details: { segment: '..' } },
  );
});
