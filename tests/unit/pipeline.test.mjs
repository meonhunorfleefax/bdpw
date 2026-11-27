import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, collectContent, run } from '../../scripts/build-index/index.mjs';
import { loadConfig, classify, plan, execute } from '../../scripts/migrate-content/index.mjs';
import { makeTemporaryWorkspace, makeRules, fixturePath, readFixtureText } from '../helpers/fixtures.mjs';
import { assertManifestContract } from '../helpers/assertions.mjs';

const rules = makeRules();
const config = loadConfig(fixturePath('taxonomy.json'));

test('build-index parseArgs validates flags and rejects invalid values', () => {
  assert.deepEqual(parseArgs([]), {
    root: process.cwd(),
    manifest: null,
    catalog: null,
    check: false,
    json: false,
    threshold: undefined,
  });
  const opts = parseArgs(['--check', '--json', '--root', 'content', '--out', 'out.json', '--catalog', 'cat.md', '--threshold', '0.65']);
  assert.equal(opts.check, true);
  assert.equal(opts.json, true);
  assert.equal(opts.threshold, 0.65);
  assert.ok(opts.root.endsWith('content'));
  assert.throws(() => parseArgs(['--unknown']), /Unknown argument/);
  assert.throws(() => parseArgs(['--root']), /Missing value/);
  assert.throws(() => parseArgs(['--threshold', '1.5']), /0 and 1/);
  assert.throws(() => parseArgs(['--threshold', 'abc']), /0 and 1/);
});
