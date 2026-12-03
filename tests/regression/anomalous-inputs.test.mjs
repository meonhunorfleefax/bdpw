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
