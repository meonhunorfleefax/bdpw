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
