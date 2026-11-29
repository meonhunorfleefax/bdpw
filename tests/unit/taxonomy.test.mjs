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
