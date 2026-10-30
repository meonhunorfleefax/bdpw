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

test('ValidationError carries file path, field context and JSON diagnostics', () => {
  const err = new ValidationError('E_SLUG_DUPLICATE', {
    filePath: 'content/2026/first/2026--first--重复--来源.md',
    field: 'duplicateSlug',
    value: '2026/first/重复',
    details: { value: '2026/first/重复', scope: 'year-column-slug', otherFile: 'content/2026/first/2026--first--重复--其他.md' },
  });
  assert.equal(err.name, 'ValidationError');
  assert.equal(err.severity, 'error');
  assert.match(err.formatDiagnostic(), /content\/2026\/first\/.*:: duplicateSlug: \[E_SLUG_DUPLICATE\]/);
  assert.match(err.formatDiagnostic(), /其他\.md/);
  const json = err.toJSON();
  assert.equal(json.code, 'E_SLUG_DUPLICATE');
  assert.equal(json.field, 'duplicateSlug');
  assert.equal(json.details.otherFile, 'content/2026/first/2026--first--重复--其他.md');
});

test('filename rules: extension, delimiter, segment count, length, chars, reserved names', () => {
  const rule = getRule('filename');
  assert.equal(rule('2026--first--标题--来源.md', rules, ctx('filename')), '2026--first--标题--来源.md');
  expectCode('E_FILENAME_EXTENSION', () => rule('2026--first--标题--来源.txt', rules, ctx('filename')));
  expectCode('E_FILENAME_DELIMITER', () => rule('单段.md', rules, ctx('filename')));
  expectCode('E_FILENAME_SEGMENTS', () => rule('2026--first--标题--多--来源.md', rules, ctx('filename')));
  expectCode('E_FILENAME_SEGMENTS', () => rule('2026--first----来源.md', rules, ctx('filename')));
  expectCode('E_FILENAME_TOO_LONG', () => rule(`2026--first--${'长'.repeat(300)}--来源.md`, rules, ctx('filename')));
  expectCode('E_FILENAME_FORBIDDEN_CHAR', () => rule('2026--first--标:题--来源.md', rules, ctx('filename')));
  expectCode('E_FILENAME_RESERVED', () => rule('CON--first--标题--来源.md', rules, ctx('filename')));
});

test('title rules: empty, forbidden, control/lone surrogate, length', () => {
  const rule = getRule('title');
  assert.equal(rule('正常标题', rules, ctx('title')), '正常标题');
  expectCode('E_TITLE_EMPTY', () => rule('   ', rules, ctx('title')));
  expectCode('E_TITLE_TOO_LONG', () => rule('x'.repeat(rules.title.maxLength + 1), rules, ctx('title')));
  expectCode('E_TITLE_FORBIDDEN_CHAR', () => rule('坏\ufffd标题', rules, ctx('title')));
  expectCode('E_TITLE_CONTROL_CHAR', () => rule('坏\u0007标题', rules, ctx('title')));
  expectCode('E_TITLE_CONTROL_CHAR', () => rule('\uD800', rules, ctx('title')));
  assert.equal(rule('😀 emoji 标题', rules, ctx('title')), '😀 emoji 标题');
});

test('date rules: valid range, fallback, format and bounds', () => {
  const rule = getRule('date');
  assert.equal(rule('2026', rules, ctx('date')), '2026');
  assert.equal(rule('undated', rules, ctx('date')), 'undated');
  expectCode('E_DATE_INVALID_FORMAT', () => rule('26', rules, ctx('date')));
  expectCode('E_DATE_INVALID_FORMAT', () => rule('', rules, ctx('date')));
  expectCode('E_DATE_OUT_OF_RANGE', () => rule('1999', rules, ctx('date')));
  expectCode('E_DATE_OUT_OF_RANGE', () => rule('2100', rules, ctx('date')));
});

test('source rules: forbidden tokens, length, allowed chars, empty fallback', () => {
  const rule = getRule('source');
  assert.equal(rule('财经观察', rules, ctx('source')), '财经观察');
  expectCode('E_SOURCE_FORBIDDEN', () => rule('a/b', rules, ctx('source')));
  expectCode('E_SOURCE_FORBIDDEN', () => rule('a..b', rules, ctx('source')));
  expectCode('E_SOURCE_TOO_LONG', () => rule('s'.repeat(rules.source.maxLength + 1), rules, ctx('source')));
  expectCode('E_SOURCE_INVALID_CHAR', () => rule('来源!', rules, ctx('source')));
  let emptyErr;
  try { rule('', rules, ctx('source')); } catch (err) { emptyErr = err; }
  assert.equal(emptyErr.code, 'E_SOURCE_EMPTY');
  assert.equal(emptyErr.severity, 'warning');
  expectCode('E_SOURCE_EMPTY', () => rule('', rules, ctx('source'), { allowFallback: false }));
});

test('slug rules: empty, forbidden chars, length', () => {
  const rule = getRule('slug');
  assert.equal(rule('见解：大发彩神vI', rules, ctx('slug')), '见解：大发彩神vI');
  expectCode('E_SLUG_EMPTY', () => rule('---', rules, ctx('slug')));
  expectCode('E_SLUG_INVALID_CHAR', () => rule('a/b', rules, ctx('slug')));
  expectCode('E_SLUG_INVALID_CHAR', () => rule('a\u0000b', rules, ctx('slug')));
  expectCode('E_SLUG_TOO_LONG', () => rule('x'.repeat(rules.slug.maxLength + 1), rules, ctx('slug')));
});

test('path rules: absolute, traversal, backslash, depth, root containment, control chars', () => {
  const rule = getRule('path');
  const good = 'content/2026/first/2026--first--标题--来源.md';
  assert.equal(rule(good, rules, ctx('path')), good);
  expectCode('E_PATH_ABSOLUTE', () => rule('/etc/passwd', rules, ctx('path')));
  expectCode('E_PATH_ABSOLUTE', () => rule('C:\\content\\a.md', rules, ctx('path')));
  expectCode('E_PATH_INVALID_SEPARATOR', () => rule('content\\2026\\a.md', rules, ctx('path')));
  expectCode('E_PATH_TRAVERSAL', () => rule('content/2026/../../secret.md', rules, ctx('path')));
  expectCode('E_PATH_TOO_DEEP', () => rule('content/2026/first/extra/a/b.md', rules, ctx('path')));
  expectCode('E_PATH_OUTSIDE_ROOT', () => rule('other/2026/first/a.md', rules, ctx('path')));
  expectCode('E_PATH_CONTROL_CHAR', () => rule('content/2026/first/a\u0000.md', rules, ctx('path')));
});

test('encoding rules: BOM, invalid UTF-8, replacement char, control chars', () => {
  const rule = getRule('encoding');
  assert.equal(rule(Buffer.from('中文标题\n正文', 'utf8'), rules, ctx('encoding')), '中文标题\n正文');
  expectCode('E_ENCODING_BOM', () => rule(Buffer.from([0xEF, 0xBB, 0xBF, 0x61]), rules, ctx('encoding')));
  expectCode('E_ENCODING_INVALID_UTF8', () => rule(Buffer.from([0xFF, 0xFE, 0x80]), rules, ctx('encoding')));
  expectCode('E_ENCODING_REPLACEMENT_CHAR', () => rule(Buffer.from('坏\ufffd字', 'utf8'), rules, ctx('encoding')));
  expectCode('E_ENCODING_CONTROL_CHAR', () => rule(Buffer.from('正文\u0001尾', 'utf8'), rules, ctx('encoding')));
  assert.equal(rule(Buffer.from('行1\r\n行2\t制表', 'utf8'), rules, ctx('encoding')), '行1\r\n行2\t制表');
});

test('validateContent collects multiple issues with path and field context', () => {
  const result = validateContent({
    filePath: 'content/1999/first/1999--first--' + 'x'.repeat(130) + '--a/b.md',
    title: '',
    bytes: Buffer.from([0xFF]),
  }, { rules });
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 5);
  for (const issue of result.issues) {
    assert.equal(issue.filePath, 'content/1999/first/1999--first--' + 'x'.repeat(130) + '--a/b.md');
    assert.ok(issue.field);
    assert.ok(isErrorCode(issue.code));
  }
  const codes = new Set(result.issues.map((i) => i.code));
  assert.ok(codes.has('E_DATE_OUT_OF_RANGE'));
  assert.ok(codes.has('E_TITLE_EMPTY'));
  assert.ok(codes.has('E_ENCODING_INVALID_UTF8'));
});

test('validateBatch detects duplicate slug within year/column scope', () => {
  const fileA = 'content/2026/first/2026--first--同题--来源A.md';
  const fileB = 'content/2026/first/2026--first--同题--来源B.md';
  const fileC = 'content/2027/first/2027--first--同题--来源A.md';
  const batch = validateBatch([
    { filePath: fileA },
    { filePath: fileB },
    { filePath: fileC },
  ], { rules });
  assert.equal(batch.total, 3);
  assert.equal(batch.valid, false);
  assert.equal(batch.errors.length, 1);
  assert.equal(batch.errors[0].code, 'E_SLUG_DUPLICATE');
  assert.equal(batch.errors[0].field, 'duplicateSlug');
  assert.equal(batch.errors[0].filePath, fileB);
  assert.equal(batch.errors[0].details.otherFile, fileA);
});

test('unknown rules and invalid config produce structured errors', () => {
  expectCode('E_RULE_UNKNOWN', () => getRule('doesNotExist'));
  assert.throws(() => loadRules({ rulesPath: 'config/does-not-exist.json' }), (err) => {
    assert.equal(err.code, 'E_CONFIG_INVALID');
    return true;
  });
  assert.ok(ERROR_CODES.E_PATH_TRAVERSAL.severity === 'error');
});
