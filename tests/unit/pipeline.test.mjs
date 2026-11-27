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

test('collectContent reads markdown files recursively in deterministic order', () => {
  const ws = makeTemporaryWorkspace({
    'content/2026/first/2026--first--乙--来源.md': '乙正文',
    'content/2026/first/2026--first--甲--来源.md': '甲正文',
    'content/2026/other/2026--other--丙--来源.md': '丙正文',
    'content/2026/other/ignore.txt': 'ignored',
  });
  try {
    const items = collectContent(ws.dir, 'content');
    assert.equal(items.length, 3);
    assert.equal(items[0].filePath, 'content/2026/first/2026--first--甲--来源.md');
    assert.equal(items[0].body, '甲正文');
    assert.deepEqual(collectContent(ws.dir, 'missing'), []);
  } finally {
    ws.cleanup();
  }
});

test('build-index run writes manifest + catalog, supports --json and --check freshness', () => {
  const ws = makeTemporaryWorkspace({
    'content/2026/first/2026--first--见解：大发彩神vI--廉政观察.md': readFixtureText('valid-utf8.md'),
    'content/2026/other/2026--other--本周速览--必应公告.md': '正文',
  });
  try {
    const built = run(['--root', ws.dir]);
    assertManifestContract(built.manifest);
    assert.equal(built.manifest.summary.total, 2);
    assert.equal(built.manifest.summary.errors, 0);
    assert.equal(built.changed, true);
    assert.equal(ws.exists('data/manifest.json'), true);
    assert.equal(ws.exists('docs/catalog.md'), true);
    assert.match(ws.read('docs/catalog.md'), /# 内容索引目录/);

    const jsonOnly = run(['--root', ws.dir, '--json']);
    assert.equal(jsonOnly.checked, false);
    assert.equal(jsonOnly.manifest.summary.total, 2);

    const fresh = run(['--root', ws.dir, '--check']);
    assert.equal(fresh.checked, true);
    assert.equal(fresh.changed, false);

    ws.write('content/2026/other/2026--other--新增条目--来源.md', '新增正文');
    const stale = run(['--root', ws.dir, '--check']);
    assert.equal(stale.changed, true);
    assert.equal(stale.manifest.summary.total, 3);
  } finally {
    ws.cleanup();
  }
});

test('migrate-content classify derives year, column, slug and canonical destination', () => {
  const info = classify('2026抖音：动态速览幸运彩可靠吗--肯尼财经.md', config);
  assert.equal(info.year, '2026');
  assert.equal(info.column, 'douyin');
  assert.equal(info.slug, '动态速览幸运彩可靠吗');
  assert.equal(info.source, '肯尼财经');
  assert.equal(info.relativePath, 'content/2026/douyin/2026--douyin--动态速览幸运彩可靠吗--肯尼财经.md');

  const undated = classify('百科：标题--来源.md', config);
  assert.equal(undated.year, 'undated');
  assert.equal(undated.column, 'baike');

  const unsafe = classify('标题--a/b.md', config);
  assert.equal(unsafe.source, 'unknown');

  assert.throws(() => classify('notes.txt', config), /Unsupported file/);
  assert.throws(() => classify('无分隔符.md', config), /Missing/);
});
