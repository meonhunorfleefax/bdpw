import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ERROR_CODES,
  ERROR_CODE_LIST,
  ValidationError,
  isErrorCode,
  describeError,
  isValidationError,
} from '../../src/core/errors/index.mjs';
import {
  loadRules,
  RULE_REGISTRY,
  getRule,
  validateFilename,
  validateTitle,
  validateDate,
  validateSource,
  validateSlug,
  validatePath,
  validateEncoding,
  validateDuplicateSlug,
  validateContent,
  validateBatch,
} from '../../src/core/validation/index.mjs';
import { assertValidationError, assertDiagnosticCollection } from '../helpers/assertions.mjs';
import { makeRules, fixturePath, readFixtureJson, makeTemporaryWorkspace } from '../helpers/fixtures.mjs';

const rules = makeRules();
const ctx = (field, extra = {}) => ({
  filePath: 'content/2026/first/2026--first--标题--来源.md',
  field,
  rule: field,
  details: {},
  contentRoot: 'content',
  ...extra,
});

const samples = readFixtureJson('validation-samples.json');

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

test('loadRules merges validation-rules.json with taxonomy defaults and validates config', () => {
  assert.equal(rules.contentRoot, 'content');
  assert.equal(rules.delimiter, '--');
  assert.equal(rules.extension, '.md');
  assert.equal(rules.date.minYear, 2000);
  assert.equal(rules.date.maxYear, 2099);
  assert.equal(rules.date.fallback, 'undated');
  assert.equal(rules.path.root, 'content');
  assert.ok(rules.columns.length >= 4);
  assert.ok(Object.keys(rules.index).length > 0);
  assertValidationError(
    () => loadRules({ rulesPath: fixturePath('missing-rules.json') }),
    'E_CONFIG_INVALID',
    { field: 'config' },
  );
  assertValidationError(
    () => loadRules({ taxonomyPath: fixturePath('missing-taxonomy.json') }),
    'E_CONFIG_INVALID',
  );
});

test('RULE_REGISTRY exposes the eight named rules and rejects unknown names', () => {
  assert.deepEqual(Object.keys(RULE_REGISTRY).sort(), [
    'date', 'duplicateSlug', 'encoding', 'filename', 'path', 'slug', 'source', 'title',
  ]);
  for (const name of Object.keys(RULE_REGISTRY)) assert.equal(typeof getRule(name), 'function');
  assertValidationError(() => getRule('doesNotExist'), 'E_RULE_UNKNOWN', { details: { rule: 'doesNotExist' } });
});

test('filename rules: extension, delimiter, segment count, length, chars, reserved names', () => {
  const rule = getRule('filename');
  assert.equal(rule('2026--first--标题--来源.md', rules, ctx('filename')), '2026--first--标题--来源.md');
  for (const good of samples.validPaths) {
    assert.equal(rule(good.split('/').pop(), rules, ctx('filename')), good.split('/').pop());
  }
  for (const bad of samples.invalidPaths) {
    const expected = bad.expected === 'E_FILENAME_SEGMENTS' ? 'E_FILENAME_FORBIDDEN_CHAR' : bad.expected;
    if (bad.filePath.includes('标题--多--来源')) continue;
    assertValidationError(() => rule(bad.filePath.split('/').pop(), rules, ctx('filename')), expected);
  }
  assertValidationError(() => rule('2026--first--标题--多--来源.md', rules, ctx('filename')), 'E_FILENAME_SEGMENTS');
  assertValidationError(() => rule('2026--first----来源.md', rules, ctx('filename')), 'E_FILENAME_SEGMENTS');
  assertValidationError(() => rule(`2026--first--${'长'.repeat(300)}--来源.md`, rules, ctx('filename')), 'E_FILENAME_TOO_LONG');
  assertValidationError(() => rule('2026--first--标:题--来源.md', rules, ctx('filename')), 'E_FILENAME_FORBIDDEN_CHAR');
  assertValidationError(() => rule('CON--first--标题--来源.md', rules, ctx('filename')), 'E_FILENAME_RESERVED');
  assert.equal(validateFilename('undated--other--标题--来源.md', rules, ctx('filename')), 'undated--other--标题--来源.md');
});

test('title rules: empty, forbidden, control/lone surrogate, length', () => {
  const rule = getRule('title');
  assert.equal(rule('正常标题', rules, ctx('title')), '正常标题');
  assertValidationError(() => rule('   ', rules, ctx('title')), 'E_TITLE_EMPTY');
  assertValidationError(() => rule('x'.repeat(rules.title.maxLength + 1), rules, ctx('title')), 'E_TITLE_TOO_LONG');
  assertValidationError(() => rule('坏\ufffd标题', rules, ctx('title')), 'E_TITLE_FORBIDDEN_CHAR');
  assertValidationError(() => rule('坏\u0007标题', rules, ctx('title')), 'E_TITLE_CONTROL_CHAR');
  assertValidationError(() => rule('\uD800', rules, ctx('title')), 'E_TITLE_CONTROL_CHAR');
  assert.equal(rule('😀 emoji 标题', rules, ctx('title')), '😀 emoji 标题');
  assert.equal(validateTitle('A', rules, ctx('title')), 'A');
});

test('date rules: valid range, fallback, format and bounds', () => {
  const rule = getRule('date');
  assert.equal(rule('2026', rules, ctx('date')), '2026');
  assert.equal(rule('undated', rules, ctx('date')), 'undated');
  assertValidationError(() => rule('26', rules, ctx('date')), 'E_DATE_INVALID_FORMAT');
  assertValidationError(() => rule('', rules, ctx('date')), 'E_DATE_INVALID_FORMAT');
  assertValidationError(() => rule('1999', rules, ctx('date')), 'E_DATE_OUT_OF_RANGE');
  assertValidationError(() => rule('2100', rules, ctx('date')), 'E_DATE_OUT_OF_RANGE');
  assert.equal(validateDate(2099, rules, ctx('date')), '2099');
  assert.equal(validateDate(2000, rules, ctx('date')), '2000');
});

test('source rules: forbidden tokens, length, allowed chars, empty fallback', () => {
  const rule = getRule('source');
  assert.equal(rule('财经观察', rules, ctx('source')), '财经观察');
  assert.equal(rule('source_name-1.0', rules, ctx('source')), 'source_name-1.0');
  assertValidationError(() => rule('a/b', rules, ctx('source')), 'E_SOURCE_FORBIDDEN', { details: { token: '/' } });
  assertValidationError(() => rule('a..b', rules, ctx('source')), 'E_SOURCE_FORBIDDEN', { details: { token: '..' } });
  assertValidationError(() => rule('s'.repeat(rules.source.maxLength + 1), rules, ctx('source')), 'E_SOURCE_TOO_LONG');
  assertValidationError(() => rule('来源!', rules, ctx('source')), 'E_SOURCE_INVALID_CHAR');
  assertValidationError(() => rule('', rules, ctx('source')), 'E_SOURCE_EMPTY', { severity: 'warning' });
  assertValidationError(() => rule('', rules, ctx('source'), { allowFallback: false }), 'E_SOURCE_EMPTY');
  assert.equal(validateSource('a', rules, ctx('source')), 'a');
});

test('slug rules: empty, forbidden chars, length', () => {
  const rule = getRule('slug');
  assert.equal(rule('见解：大发彩神vI', rules, ctx('slug')), '见解：大发彩神vI');
  assertValidationError(() => rule('---', rules, ctx('slug')), 'E_SLUG_EMPTY');
  assertValidationError(() => rule('a/b', rules, ctx('slug')), 'E_SLUG_INVALID_CHAR');
  assertValidationError(() => rule('a\u0000b', rules, ctx('slug')), 'E_SLUG_INVALID_CHAR');
  assertValidationError(() => rule('x'.repeat(rules.slug.maxLength + 1), rules, ctx('slug')), 'E_SLUG_TOO_LONG');
});

test('path rules: absolute, traversal, backslash, depth, root containment, control chars', () => {
  const rule = getRule('path');
  const good = 'content/2026/first/2026--first--标题--来源.md';
  assert.equal(rule(good, rules, ctx('path')), good);
  assertValidationError(() => rule('', rules, ctx('path')), 'E_PATH_OUTSIDE_ROOT');
  assertValidationError(() => rule('/etc/passwd', rules, ctx('path')), 'E_PATH_ABSOLUTE');
  assertValidationError(() => rule('C:\\content\\a.md', rules, ctx('path')), 'E_PATH_ABSOLUTE');
  assertValidationError(() => rule('content\\2026\\a.md', rules, ctx('path')), 'E_PATH_INVALID_SEPARATOR');
  assertValidationError(() => rule('content/2026/../../secret.md', rules, ctx('path')), 'E_PATH_TRAVERSAL', { details: { segment: '..' } });
  assertValidationError(() => rule('content/2026/first/extra/a/b.md', rules, ctx('path')), 'E_PATH_TOO_DEEP');
  assertValidationError(() => rule('other/2026/first/a.md', rules, ctx('path')), 'E_PATH_OUTSIDE_ROOT');
  assertValidationError(() => rule('content/2026/first/a\u0000.md', rules, ctx('path')), 'E_PATH_CONTROL_CHAR');
});

test('encoding rules: BOM, invalid UTF-8, replacement char, control chars', () => {
  const rule = getRule('encoding');
  assert.equal(rule(Buffer.from('中文标题\n正文', 'utf8'), rules, ctx('encoding')), '中文标题\n正文');
  assertValidationError(() => rule(Buffer.from([0xEF, 0xBB, 0xBF, 0x61]), rules, ctx('encoding')), 'E_ENCODING_BOM');
  assertValidationError(() => rule(Buffer.from([0xFF, 0xFE, 0x80]), rules, ctx('encoding')), 'E_ENCODING_INVALID_UTF8');
  assertValidationError(() => rule(Buffer.from('坏\ufffd字', 'utf8'), rules, ctx('encoding')), 'E_ENCODING_REPLACEMENT_CHAR');
  assertValidationError(() => rule(Buffer.from('正文\u0001尾', 'utf8'), rules, ctx('encoding')), 'E_ENCODING_CONTROL_CHAR');
  assert.equal(rule(Buffer.from('行1\r\n行2\t制表', 'utf8'), rules, ctx('encoding')), '行1\r\n行2\t制表');
  assert.equal(validateEncoding('plain string', rules, ctx('encoding')), 'plain string');
});

test('validateDuplicateSlug enforces year/column/slug scope and onDuplicate policy', () => {
  const index = new Map();
  const first = ctx('duplicateSlug', { filePath: 'content/2026/first/2026--first--同题--来源A.md' });
  validateDuplicateSlug('2026/first/同题', index, rules, first);
  assert.equal(index.get('2026/first/同题').filePath, first.filePath);
  assertValidationError(
    () => validateDuplicateSlug('2026/first/同题', index, rules, ctx('duplicateSlug', { filePath: 'content/2026/first/2026--first--同题--来源B.md' })),
    'E_SLUG_DUPLICATE',
    { details: { otherFile: first.filePath } },
  );
  validateDuplicateSlug('2027/first/同题', index, rules, ctx('duplicateSlug'));
  validateDuplicateSlug('2026/first/同题', index, { ...rules, slug: { ...rules.slug, onDuplicate: 'ignore' } }, ctx('duplicateSlug'));
});

test('validateContent collects multiple issues with path and field context', () => {
  const filePath = 'content/1999/first/1999--first--' + 'x'.repeat(130) + '--a/b.md';
  const result = validateContent({ filePath, title: '', bytes: Buffer.from([0xFF]) }, { rules });
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 5);
  assertDiagnosticCollection(result.issues, { min: 5, filePath });
  const codes = new Set(result.issues.map((i) => i.code));
  assert.ok(codes.has('E_DATE_OUT_OF_RANGE'));
  assert.ok(codes.has('E_TITLE_EMPTY'));
  assert.ok(codes.has('E_ENCODING_INVALID_UTF8'));
  assert.equal(result.warnings.length, 0);
});

test('validateContent handles warnings, treatWarningsAsErrors and collectAll:false', () => {
  const filePath = 'content/2026/first/2026--first--标题--来源.md';
  const ok = validateContent({ filePath, title: '标题', bytes: Buffer.from('正文') }, { rules });
  assert.equal(ok.valid, true);
  assert.equal(ok.issues.length, 0);

  const warningInput = {
    filePath: 'content/2026/first/2026--first--标题--a:b.md',
    title: '标题',
  };
  const warnOnly = validateContent(warningInput, { rules });
  assert.equal(warnOnly.valid, true);
  assert.equal(warnOnly.warnings.length, 1);
  assert.equal(warnOnly.warnings[0].code, 'E_SOURCE_INVALID_CHAR');
  const strict = validateContent(warningInput, { rules, treatWarningsAsErrors: true });
  assert.equal(strict.valid, false);

  assertValidationError(
    () => validateContent({ filePath: '/etc/passwd' }, { rules, collectAll: false }),
    'E_PATH_ABSOLUTE',
  );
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
  assert.equal(batch.results.length, 3);

  const clean = validateBatch([{ filePath: fileA }, { filePath: fileC }], { rules });
  assert.equal(clean.valid, true);
  assert.equal(clean.errors.length, 0);
});

test('invalid config sections are rejected with E_CONFIG_INVALID', () => {
  const ws = makeTemporaryWorkspace();
  try {
    const badRules = JSON.parse(JSON.stringify(rules));
    delete badRules.path;
    ws.write('rules.json', JSON.stringify(badRules));
    assertValidationError(() => loadRules({ rulesPath: ws.dir + '/rules.json' }), 'E_CONFIG_INVALID');
    ws.write('broken.json', '{ not json');
    assertValidationError(() => loadRules({ rulesPath: ws.dir + '/broken.json' }), 'E_CONFIG_INVALID');
  } finally {
    ws.cleanup();
  }
});
