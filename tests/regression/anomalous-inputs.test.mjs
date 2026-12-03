import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateFilename,
  validateTitle,
  validateDate,
  validateSource,
  validateSlug,
  validatePath,
  validateEncoding,
} from '../../src/core/validation/index.mjs';
import { validateContent, validateBatch } from '../../src/core/validation/index.mjs';
import { makeRules, makeTemporaryWorkspace } from '../helpers/fixtures.mjs';
import { assertDiagnosticCollection } from '../helpers/assertions.mjs';

const rules = makeRules();
const ctx = (field) => ({ filePath: `content/2026/first/2026--first--样例--来源.md`, field, rule: field, details: {} });
const canonical = (slug = '样例', source = '来源', year = '2026', column = 'first') =>
  `content/${year}/${column}/${year}--${column}--${slug}--${source}.md`;

test('empty file and empty bytes produce a valid descriptor with zero words', () => {
  const result = validateContent({ filePath: canonical(), bytes: Buffer.alloc(0), title: '样例' }, { rules });
  assert.equal(result.valid, true);
  assert.deepEqual(result.issues, []);
});

test('empty filename and bare content path emit structured diagnostics without throwing', () => {
  const empty = validateContent({ filePath: '', bytes: Buffer.alloc(0) }, { rules });
  assert.equal(empty.valid, false);
  assertDiagnosticCollection(empty.issues, { min: 1 });
  assert.ok(empty.errors.some((e) => e.code === 'E_PATH_OUTSIDE_ROOT'));

  const bare = validateContent({ filePath: 'README.md', bytes: Buffer.from('hello') }, { rules });
  assert.equal(bare.valid, false);
  assert.ok(bare.errors.some((e) => e.code === 'E_PATH_OUTSIDE_ROOT'));
});

test('overlong filename, slug, title and source are rejected at their respective boundaries', () => {
  const longSlug = '标'.repeat(rules.slug.maxLength + 1);
  const longTitle = '标'.repeat(rules.title.maxLength + 1);
  const longSource = 'S'.repeat(rules.source.maxLength + 1);

  assert.throws(() => validateFilename(`${'a'.repeat(rules.filename.maxLength + 1)}.md`, rules, ctx('filename')),
    (err) => err.code === 'E_FILENAME_TOO_LONG');
  assert.throws(() => validateSlug(longSlug, rules, ctx('slug')),
    (err) => err.code === 'E_SLUG_TOO_LONG');
  assert.throws(() => validateTitle(longTitle, rules, ctx('title')),
    (err) => err.code === 'E_TITLE_TOO_LONG');
  assert.throws(() => validateSource(longSource, rules, ctx('source')),
    (err) => err.code === 'E_SOURCE_TOO_LONG');

  const filePath = canonical(longSlug, longSource);
  const result = validateContent({ filePath, title: longTitle }, { rules });
  assert.equal(result.valid, false);
  const codes = result.errors.map((e) => e.code);
  for (const expected of ['E_FILENAME_TOO_LONG', 'E_TITLE_TOO_LONG', 'E_SLUG_TOO_LONG', 'E_SOURCE_TOO_LONG']) {
    assert.ok(codes.includes(expected), `expected ${expected} in ${codes.join(', ')}`);
  }
  assertDiagnosticCollection(result.errors);
});

test('special filesystem characters in filenames are rejected with stable codes', () => {
  for (const ch of rules.filename.forbiddenChars.filter((c) => c !== '.')) {
    const name = `2026--first--标题${ch}片段--来源.md`;
    assert.throws(() => validateFilename(name, rules, ctx('filename')),
      (err) => err.code === 'E_FILENAME_FORBIDDEN_CHAR' && err.details.char === ch,
      `expected forbidden char rejection for ${JSON.stringify(ch)}`);
  }
  assert.throws(() => validateFilename('CON--first--标题--来源.md', rules, ctx('filename')),
    (err) => err.code === 'E_FILENAME_RESERVED');
  assert.throws(() => validateFilename('2026--first--标题--来源.txt', rules, ctx('filename')),
    (err) => err.code === 'E_FILENAME_EXTENSION');
  assert.throws(() => validateFilename('2026--标题--来源.md', rules, ctx('filename')),
    (err) => err.code === 'E_FILENAME_DELIMITER');
});

test('Chinese punctuation and CJK ideographs are accepted in titles and slugs', () => {
  const title = '见解：大发彩神vI｜廉政观察（上）— 2026年《季度》回顾、评注！';
  const slug = '见解：大发彩神vI｜廉政观察（上）—季度回顾、评注';
  assert.equal(validateTitle(title, rules, ctx('title')), title);
  assert.equal(validateSlug(slug, rules, ctx('slug')), slug);
  assert.equal(validateDate('2026', rules, ctx('date')), '2026');
  assert.equal(validateDate('undated', rules, ctx('date')), 'undated');
  const filePath = canonical(slug, '廉政观察');
  assert.equal(validateContent({ filePath, title }, { rules }).valid, true);
});

test('encoding mismatches: BOM, invalid UTF-8, U+FFFD and control bytes', () => {
  assert.throws(() => validateEncoding(Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from('正文')]), rules, ctx('encoding')),
    (err) => err.code === 'E_ENCODING_BOM');
  assert.throws(() => validateEncoding(Buffer.from([0xFF, 0xFE, 0x41, 0x00]), rules, ctx('encoding')),
    (err) => err.code === 'E_ENCODING_INVALID_UTF8');
  assert.throws(() => validateEncoding(Buffer.concat([Buffer.from('正文'), Buffer.from([0xEF, 0xBF, 0xBD])]), rules, ctx('encoding')),
    (err) => err.code === 'E_ENCODING_REPLACEMENT_CHAR');
  assert.throws(() => validateEncoding(Buffer.from('正文\u0007', 'utf8'), rules, ctx('encoding')),
    (err) => err.code === 'E_ENCODING_CONTROL_CHAR');

  // Tabs, LF and CRLF remain legal whitespace in UTF-8 documents.
  const multiLine = Buffer.from('# 标题\n\t正文\r\n第二行\n', 'utf8');
  assert.equal(validateEncoding(multiLine, rules, ctx('encoding')), '# 标题\n\t正文\r\n第二行\n');
});

test('path traversal, absolute paths, backslashes and control characters are rejected', () => {
  assert.throws(() => validatePath('content/2026/first/../../secret.md', rules, ctx('path')),
    (err) => err.code === 'E_PATH_TRAVERSAL');
  assert.throws(() => validatePath('C:/content/2026/first/a.md', rules, ctx('path')),
    (err) => err.code === 'E_PATH_ABSOLUTE');
  assert.throws(() => validatePath('/content/2026/first/a.md', rules, ctx('path')),
    (err) => err.code === 'E_PATH_ABSOLUTE');
  assert.throws(() => validatePath('content\\2026\\first\\a.md', rules, ctx('path')),
    (err) => err.code === 'E_PATH_INVALID_SEPARATOR');
  assert.throws(() => validatePath('content/2026/first/a\u0000.md', rules, ctx('path')),
    (err) => err.code === 'E_PATH_CONTROL_CHAR');
  assert.throws(() => validatePath('docs/2026/first/a.md', rules, ctx('path')),
    (err) => err.code === 'E_PATH_OUTSIDE_ROOT');
  assert.throws(() => validatePath('content/2026/first/sub/a.md', rules, ctx('path')),
    (err) => err.code === 'E_PATH_TOO_DEEP');
});

test('duplicate titles and slugs are detected per year-column scope in validateBatch', () => {
  const inputs = [
    { filePath: canonical('重复标题', '来源甲'), title: '重复标题' },
    { filePath: canonical('重复标题', '来源乙'), title: '重复标题' },
    { filePath: canonical('重复标题', '来源甲', '2025'), title: '重复标题' },
  ];
  const batch = validateBatch(inputs, { rules });
  assert.equal(batch.valid, false);
  assert.equal(batch.total, 3);
  const dupes = batch.errors.filter((e) => e.code === 'E_SLUG_DUPLICATE');
  assert.equal(dupes.length, 1);
  assert.equal(dupes[0].filePath, inputs[1].filePath);
  assert.equal(dupes[0].details.scope, '2026/first/重复标题');
  assertDiagnosticCollection(batch.errors);
});

test('collectAll=false stops on the first diagnostic while collectAll=true accumulates', () => {
  const input = { filePath: canonical('重复标题', '来源乙'), title: '标'.repeat(200), bytes: Buffer.from([0xFF]) };
  const index = new Map([['2026/first/重复标题', { filePath: canonical('重复标题', '来源甲') }]]);
  const strict = validateContent(input, { rules, duplicateIndex: index, reporting: { collectAll: false } });
  assert.equal(strict.errors.length, 1);
  assert.equal(strict.errors[0].code, 'E_TITLE_TOO_LONG');
  const all = validateContent(input, { rules, duplicateIndex: index });
  assert.ok(all.errors.length >= 3);
  assert.ok(all.errors.some((e) => e.code === 'E_ENCODING_INVALID_UTF8'));
  assert.ok(all.errors.some((e) => e.code === 'E_SLUG_DUPLICATE'));
});

test('read-only or missing target directory is reported cleanly by CLI helpers', () => {
  const ws = makeTemporaryWorkspace();
  try {
    // A file in place of the target directory makes directory creation fail.
    ws.write('data', 'not a directory');
    assert.throws(() => ws.write('data/manifest.json', '{}'), /ENOTDIR|EEXIST/);
    // Missing intermediate directories are created deterministically instead.
    ws.write('nested/deep/dir/file.md', 'content');
    assert.equal(ws.read('nested/deep/dir/file.md'), 'content');
  } finally {
    ws.cleanup();
  }
});
