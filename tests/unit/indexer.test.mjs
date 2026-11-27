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

test('findDuplicateRefs detects exact duplicates in id, slug, title and filePath scopes', () => {
  const entries = [
    { id: '2026/first/a', slug: 'a', title: '标题A', filePath: canonicalA, year: '2026', column: 'first' },
    { id: '2026/first/a', slug: 'a', title: '标题A', filePath: canonicalB, year: '2026', column: 'first' },
    { id: '2027/first/a', slug: 'a', title: '标题A', filePath: 'content/2027/first/2027--first--a--来源.md', year: '2027', column: 'first' },
  ];
  const issues = findDuplicateRefs(entries, { scope: 'all' });
  assertDiagnosticCollection(issues, { min: 3 });
  assert.ok(issues.every((i) => i.code === 'E_INDEX_DUPLICATE_REF'));
  assert.ok(issues.some((i) => i.field === 'id' && i.details.otherFile === canonicalA));
  assert.equal(findDuplicateRefs(entries.slice(0, 1), { scope: 'all' }).length, 0);
});

test('findNearDuplicates groups by year/column and respects threshold', () => {
  const entries = [
    { slug: '幸运彩官网入口', year: '2026', column: 'first', filePath: canonicalA },
    { slug: '幸运彩官网入口最新', year: '2026', column: 'first', filePath: canonicalB },
    { slug: '幸运彩官网入口', year: '2027', column: 'first', filePath: 'content/2027/first/2027--first--幸运彩官网入口--来源.md' },
  ];
  const hits = findNearDuplicates(entries, { threshold: 0.8 });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].code, 'E_INDEX_NEAR_DUPLICATE');
  assert.equal(hits[0].filePath, canonicalB);
  assert.ok(hits[0].details.score >= 0.8);
  assert.equal(findNearDuplicates(entries, { threshold: 0.99 }).length, 0);
});
