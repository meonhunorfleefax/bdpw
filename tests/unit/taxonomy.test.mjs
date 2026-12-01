import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveTaxonomy,
  stripLeading,
  deriveSlug,
  deriveTitle,
  parseCanonicalPath,
  classifyEntry,
  extractDate,
  escapeRegExp,
  deriveTags,
  buildTagIndex,
  buildTimeline,
  compareEntriesChronologically,
} from '../../src/core/taxonomy/index.mjs';
import { assertEntryContract, assertDiagnosticCollection } from '../helpers/assertions.mjs';
import { makeTaxonomy, readFixtureJson } from '../helpers/fixtures.mjs';

const taxonomy = makeTaxonomy();
const samples = readFixtureJson('validation-samples.json');

test('resolveTaxonomy merges partial overrides onto repository defaults', () => {
  const custom = resolveTaxonomy({
    contentRoot: 'docs',
    slug: { maxLength: 40 },
    columns: [{ id: 'news', label: '新闻', prefixes: [] }],
  });
  assert.equal(custom.contentRoot, 'docs');
  assert.equal(custom.slug.maxLength, 40);
  assert.equal(custom.slug.whitespaceReplacement, '-');
  assert.deepEqual(custom.columns.map((c) => c.id), ['news']);
  assert.equal(resolveTaxonomy().columns.at(-1).id, 'other');
  assert.equal(resolveTaxonomy({ columns: [] }).columns.length, 1);
});

test('stripLeading repeatedly removes configured prefix characters', () => {
  assert.equal(stripLeading('：：：标题', ['：', ':', ' ']), '标题');
  assert.equal(stripLeading(' -｜标题', taxonomy.slug.stripLeading), '标题');
  assert.equal(stripLeading('', taxonomy.slug.stripLeading), '');
  assert.equal(stripLeading(null, taxonomy.slug.stripLeading), '');
  assert.equal(stripLeading('标题：', taxonomy.slug.stripLeading), '标题：');
});

test('deriveSlug normalizes whitespace, leading punctuation and enforces length/control limits', () => {
  const simple = deriveSlug('：见解：大发彩神vI', taxonomy);
  assert.equal(simple.slug, '见解：大发彩神vI');
  assert.equal(simple.issues.length, 0);

  const spaced = deriveSlug('  多  空格  标题  ', taxonomy);
  assert.equal(spaced.slug, '多-空格-标题');

  const long = deriveSlug('长'.repeat(130), taxonomy);
  assert.equal(long.slug.length, 120);
  assert.equal(long.issues.length, 1);
  assert.equal(long.issues[0].code, 'E_INDEX_SLUG_INVALID');

  const withControl = deriveSlug('标题\u0000/路径', taxonomy);
  assert.equal(withControl.slug, '标题路径');
  assert.equal(withControl.issues.length, 1);
  assert.equal(withControl.issues[0].code, 'E_INDEX_SLUG_INVALID');
});

test('deriveTitle reports empty, anomalous and leading-prefix titles', () => {
  const clean = deriveTitle('：见解：大发彩神vI', '见解：大发彩神vI', taxonomy);
  assert.equal(clean.title, '见解：大发彩神vI');
  assert.equal(clean.issues.length, 0);

  const empty = deriveTitle('   ', '', taxonomy);
  assert.equal(empty.title, '');
  assertDiagnosticCollection(empty.issues, { min: 1 });
  assert.equal(empty.issues[0].code, 'E_INDEX_TITLE_EMPTY');

  const anomalous = deriveTitle('  ：坏\ufffd标题：', '坏\ufffd标题：', taxonomy);
  assert.ok(anomalous.issues.length >= 3);
  assertDiagnosticCollection(anomalous.issues, { min: 3 });
  const reasons = anomalous.issues.map((i) => i.details.reason);
  assert.ok(reasons.some((r) => r.includes('control or replacement')));
  assert.ok(reasons.some((r) => r.includes('whitespace')));
  assert.ok(reasons.some((r) => r.includes('leading prefix')));

  const delimiterLeak = deriveTitle('标题：含分隔符', '标题：含分隔符', taxonomy);
  assert.ok(delimiterLeak.issues.some((i) => i.details.reason === 'unexpected delimiter inside slug'));
});

test('parseCanonicalPath recognizes canonical layout and rejects malformed paths', () => {
  for (const path of samples.validPaths) {
    const parsed = parseCanonicalPath(path, taxonomy);
    assert.ok(parsed, `expected canonical path: ${path}`);
    assert.equal(parsed.relativePath, path);
    assert.equal(parsed.year, '2026');
    assert.ok(['douyin', 'baike', 'first', 'other'].includes(parsed.column));
    assert.ok(parsed.filename.endsWith('.md'));
    assert.equal(parsed.directory, `2026/${parsed.column}`);
  }
  assert.equal(parseCanonicalPath('content/2026/first/2026--first--标题--来源.txt', taxonomy), null);
  assert.equal(parseCanonicalPath('docs/2026/first/2026--first--标题--来源.md', taxonomy), null);
  assert.equal(parseCanonicalPath('content/2026/first/2026--first--标题--多--来源.md', taxonomy), null);
  assert.equal(parseCanonicalPath('content/2026/unknown/2026--unknown--标题--来源.md', taxonomy), null);
  assert.equal(parseCanonicalPath('content/1999/first/1999--first--标题--来源.md', taxonomy), null);
  assert.equal(parseCanonicalPath('content/undated/other/undated--other--标题--来源.md', taxonomy).year, 'undated');
  assert.equal(parseCanonicalPath('content\\2026\\first\\2026--first--标题--来源.md', taxonomy).column, 'first');
  assert.equal(parseCanonicalPath(null, taxonomy), null);
});

test('classifyEntry returns a complete entry contract and issues for anomalous paths', () => {
  const filePath = 'content/2026/first/2026--first--：见解：大发彩神vI--廉政观察.md';
  const { entry, issues } = classifyEntry(filePath, taxonomy, { body: '更新时间：2026年09月06日15时28分20秒' });
  assert.equal(entry.bytes, Buffer.byteLength('更新时间：2026年09月06日15时28分20秒', 'utf8'));
  assertEntryContract(entry, {
    filePath,
    year: '2026',
    column: 'first',
    columnLabel: '第一栏目',
    source: '廉政观察',
    slug: '见解：大发彩神vI',
    title: '见解：大发彩神vI',
    date: '2026-09-06',
    id: '2026/first/见解：大发彩神vI',
  });
  assertDiagnosticCollection(issues);
  assert.equal(issues[0].code, 'E_INDEX_TITLE_ANOMALY');

  const bad = classifyEntry('README.md', taxonomy);
  assert.equal(bad.entry, null);
  assert.equal(bad.issues[0].code, 'E_INDEX_FILENAME_UNPARSEABLE');
});

test('extractDate parses valid YYYY-MM-DD variants and falls back to year bucket', () => {
  assert.equal(extractDate('发布于 2026年9月6日 15时', '2026'), '2026-09-06');
  assert.equal(extractDate('2025-01-31', '2026'), '2025-01-31');
  assert.equal(extractDate('2026/12/03', '2026'), '2026-12-03');
  assert.equal(extractDate('无效 2026年13月40日', '2026'), '2026');
  assert.equal(extractDate('', 'undated'), 'undated');
});

test('escapeRegExp escapes regex metacharacters', () => {
  assert.equal(new RegExp(escapeRegExp('a+b(c).md')).test('a+b(c).md'), true);
  assert.equal(new RegExp(escapeRegExp('a+b(c).md')).test('axb(c).md'), false);
});

test('deriveTags applies stop words, length bounds, source/column tags and maxPerEntry', () => {
  const entry = {
    title: '见解：大发彩神vI 平台 官网 下载',
    slug: '见解：大发彩神vI',
    source: '廉政观察',
    columnLabel: '第一栏目',
  };
  const tags = deriveTags(entry, taxonomy);
  assert.ok(tags.includes('廉政观察'));
  assert.ok(tags.includes('第一栏目'));
  assert.ok(!tags.includes('官网'));
  assert.ok(!tags.includes('下载'));
  assert.ok(!tags.includes('平台'));
  assert.ok(tags.length <= taxonomy.tags.maxPerEntry);
  assert.equal(new Set(tags).size, tags.length);

  const limited = deriveTags(entry, { ...taxonomy, tags: { ...taxonomy.tags, sourceAsTag: false, columnAsTag: false } });
  assert.equal(limited.includes('廉政观察'), false);
  assert.equal(limited.includes('第一栏目'), false);
  assert.deepEqual(deriveTags({}, taxonomy), []);
});

test('buildTagIndex deduplicates paths and orders by tag then frequency', () => {
  const entries = [
    { filePath: 'content/2026/first/b.md', title: '彩神 观察', source: '廉政观察', columnLabel: '第一栏目', tags: ['彩神', '廉政观察'] },
    { filePath: 'content/2026/first/a.md', title: '彩神 观察', source: '廉政观察', columnLabel: '第一栏目' },
  ];
  const index = buildTagIndex(entries, taxonomy);
  assert.ok(index instanceof Map);
  assert.deepEqual(index.get('彩神'), ['content/2026/first/a.md', 'content/2026/first/b.md']);
  assert.equal(index.get('廉政观察').length, 2);
});

test('buildTimeline groups by year/date and sorts chronologically with lexical tie-break', () => {
  const entries = [
    { year: '2026', date: '2026-09-06', filePath: 'content/2026/first/b.md' },
    { year: '2026', date: '2026-01-02', filePath: 'content/2026/first/c.md' },
    { year: '2025', date: '2025', filePath: 'content/2025/other/a.md' },
  ];
  assert.equal(compareEntriesChronologically(entries[0], entries[1]), 1);
  assert.equal(compareEntriesChronologically(entries[2], entries[0]), -1);
  assert.equal(compareEntriesChronologically(entries[0], { ...entries[0] }), 0);
  const timeline = buildTimeline(entries);
  assert.equal(timeline.total, 3);
  assert.deepEqual(timeline.groups.map((g) => g.key), ['2025', '2026']);
  assert.deepEqual(timeline.groups[1].entries.map((e) => e.filePath), [
    'content/2026/first/c.md',
    'content/2026/first/b.md',
  ]);
  const byDate = buildTimeline(entries, { groupBy: 'date' });
  assert.equal(byDate.groups.length, 3);
});
