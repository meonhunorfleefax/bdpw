import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeForComparison,
  bigrams,
  similarity,
  findDuplicateRefs,
  findNearDuplicates,
  findMissingRefs,
  resolveRelativeRef,
  findDelimiterLeakage,
  sortEntries,
  buildManifest,
  validateManifest,
  renderCatalog,
} from '../../src/core/indexer/index.mjs';
import { assertDiagnosticCollection, assertManifestContract } from '../helpers/assertions.mjs';
import { makeTaxonomy, readFixtureText } from '../helpers/fixtures.mjs';

const taxonomy = makeTaxonomy();
const canonicalA = 'content/2026/first/2026--first--见解：大发彩神vI--廉政观察.md';
const canonicalB = 'content/2026/first/2026--first--动态速览幸运彩可靠吗--肯尼财经.md';

test('normalizeForComparison, bigrams and similarity implement Dice coefficient', () => {
  assert.equal(normalizeForComparison('  A-B：c\u200B1 '), 'abc1');
  assert.deepEqual([...bigrams('abc')], ['ab', 'bc']);
  assert.deepEqual([...bigrams('a')], ['a']);
  assert.equal(bigrams('!!!').size, 0);
  assert.equal(similarity('abcd', 'abcd'), 1);
  assert.equal(similarity('abcd', 'wxyz'), 0);
  assert.equal(similarity('', 'abc'), 0);
  assert.ok(similarity('ABC-123', 'abc123') > 0.7);
});
