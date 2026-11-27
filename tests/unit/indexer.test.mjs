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

test('resolveRelativeRef and findMissingRefs handle markdown links', () => {
  assert.equal(resolveRelativeRef('content/2026/first/a.md', './b.md'), 'content/2026/first/b.md');
  assert.equal(resolveRelativeRef('content/2026/first/a.md', '../other/c.md'), 'content/2026/other/c.md');
  assert.equal(resolveRelativeRef('content/2026/first/a.md', '/content/2026/first/d.md'), 'content/2026/first/d.md');
  assert.equal(resolveRelativeRef('content/2026/first/a.md', 'content\\2026\\first\\e.md'), 'content/2026/first/e.md');

  const docs = [{
    filePath: canonicalA,
    body: '[ok](2026--first--标题--来源.md) [missing](./不存在.md) [skip](https://example.com/a.md) [anchor](./另一篇.md#章节)',
  }];
  const issues = findMissingRefs(docs, ['content/2026/first/2026--first--标题--来源.md']);
  assert.equal(issues.length, 2);
  assert.ok(issues.every((i) => i.code === 'E_INDEX_MISSING_REF'));
  assert.deepEqual(issues.map((i) => i.details.resolved), [
    'content/2026/first/不存在.md',
    'content/2026/first/另一篇.md',
  ]);
});

test('findDelimiterLeakage reports filenames split into more than four segments', () => {
  assert.equal(findDelimiterLeakage(canonicalA, taxonomy), null);
  assert.equal(findDelimiterLeakage('README.md', taxonomy), null);
  const leak = findDelimiterLeakage('content/2026/first/2026--first--标题--多--来源.md', taxonomy);
  assert.ok(leak);
  assert.equal(leak.code, 'E_INDEX_TITLE_ANOMALY');
  assert.match(leak.details.reason, /5 segments/);
});

test('sortEntries is deterministic by slug or filePath', () => {
  const entries = [
    { slug: '乙', filePath: 'content/2026/first/b.md' },
    { slug: '甲', filePath: 'content/2026/first/c.md' },
    { slug: '甲', filePath: 'content/2026/first/a.md' },
  ];
  assert.deepEqual(sortEntries(entries).map((e) => e.filePath), [
    'content/2026/first/a.md',
    'content/2026/first/c.md',
    'content/2026/first/b.md',
  ]);
  assert.equal(sortEntries(entries, 'filePath')[0].filePath, 'content/2026/first/a.md');
});

test('buildManifest builds complete index structures from canonical inputs', () => {
  const body = readFixtureText('valid-utf8.md');
  const manifest = buildManifest([
    { filePath: canonicalA, body, refs: ['content/2026/first/2026--first--标题--来源.md'] },
    { filePath: canonicalB, body: '更新时间：2026年01月02日' },
  ], { taxonomy });
  assertManifestContract(manifest);
  assert.equal(manifest.summary.total, 2);
  assert.deepEqual(manifest.summary.years, ['2026']);
  assert.equal(manifest.summary.columns.length, 1);
  assert.equal(manifest.summary.columns[0].count, 2);
  assert.equal(manifest.categories.length, 1);
  assert.equal(manifest.categories[0].slugs.length, 2);
  assert.equal(manifest.entries[0].words > 0, true);
  assert.deepEqual(manifest.entries[0].refs, ['content/2026/first/2026--first--标题--来源.md']);
  assert.equal(manifest.timeline.groups[0].count, 2);
  assert.ok(Object.keys(manifest.tagIndex).length > 0);
  assert.equal(manifest.diagnostics.length, 1);
  assert.equal(manifest.diagnostics[0].code, 'E_INDEX_MISSING_REF');
  assert.equal(validateManifest(manifest), manifest);
});

test('buildManifest reports unparseable paths, duplicates and near duplicates', () => {
  const duplicate = 'content/2026/first/2026--first--同题--来源B.md';
  const manifest = buildManifest([
    'content/2026/first/2026--first--同题--来源A.md',
    duplicate,
    'content/2026/first/2026--first--同题--多--来源.md',
    'README.md',
  ], { taxonomy, nearDuplicateThreshold: 0.5 });
  const codes = manifest.diagnostics.map((d) => d.code);
  assert.ok(codes.includes('E_INDEX_FILENAME_UNPARSEABLE'));
  assert.ok(codes.includes('E_INDEX_DUPLICATE_REF'));
  assert.ok(codes.includes('E_INDEX_NEAR_DUPLICATE'));
  assert.ok(manifest.summary.errors > 0);
  assert.ok(manifest.summary.warnings > 0);
});

test('validateManifest rejects malformed manifests with E_INDEX_MANIFEST_INVALID', () => {
  assert.throws(() => validateManifest(null), { code: 'E_INDEX_MANIFEST_INVALID' });
  assert.throws(() => validateManifest({}), { code: 'E_INDEX_MANIFEST_INVALID' });
  assert.throws(() => validateManifest({ entries: [{ filePath: 'a.md' }] }), { code: 'E_INDEX_MANIFEST_INVALID' });
  assert.throws(() => validateManifest({
    entries: [
      { filePath: 'a.md', slug: 'a' },
      { filePath: 'a.md', slug: 'b' },
    ],
  }), { code: 'E_INDEX_MANIFEST_INVALID' });
});

test('renderCatalog renders all sections and honors truncation options', () => {
  const manifest = buildManifest([
    { filePath: canonicalA, body: '正文' },
    { filePath: canonicalB, body: '正文' },
  ], { taxonomy });
  const catalog = renderCatalog(manifest, { maxTagRows: 1, maxDiagnostics: 1 });
  assert.match(catalog, /^# 内容索引目录/);
  assert.match(catalog, /## 分类索引/);
  assert.match(catalog, /## 年份与时间线/);
  assert.match(catalog, /## 标签索引/);
  assert.match(catalog, /## 可检索清单/);
  assert.match(catalog, /## 重复与缺失引用诊断/);
  assert.match(catalog, /标签已截断显示前 1 项/);
  assert.throws(() => renderCatalog({ entries: [] }), { code: 'E_INDEX_MANIFEST_INVALID' });
});
