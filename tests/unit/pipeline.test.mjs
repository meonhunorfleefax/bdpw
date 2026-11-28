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

test('migrate-content loadConfig validates required fields and column definitions', () => {
  assert.equal(config.contentRoot, 'content');
  assert.throws(() => loadConfig(fixturePath('missing.json')));
  const ws = makeTemporaryWorkspace();
  try {
    ws.write('bad.json', '{broken');
    assert.throws(() => loadConfig(ws.dir + '/bad.json'), /Invalid taxonomy config/);
    ws.write('no-columns.json', JSON.stringify({ ...config, columns: [] }));
    assert.throws(() => loadConfig(ws.dir + '/no-columns.json'), /non-empty array/);
    ws.write('no-default.json', JSON.stringify({ ...config, columns: config.columns.filter((c) => !c.default) }));
    assert.throws(() => loadConfig(ws.dir + '/no-default.json'), /default column/);
    ws.write('dup-id.json', JSON.stringify({ ...config, columns: [...config.columns, { ...config.columns[0] }] }));
    assert.throws(() => loadConfig(ws.dir + '/dup-id.json'), /duplicate column id/);
    ws.write('bad-id.json', JSON.stringify({ ...config, columns: [{ id: 'BAD ID', label: 'x', prefixes: [], default: true }] }));
    assert.throws(() => loadConfig(ws.dir + '/bad-id.json'), /bad column id/);
  } finally {
    ws.cleanup();
  }
});

test('migrate-content plan + execute support dry-run, root docs and collision handling', () => {
  const ws = makeTemporaryWorkspace({
    'README.md': '# root',
    'CHANGELOG.md': '# changelog',
    '2026第一：快讯--财经观察.md': '正文',
    '2026第一：快讯--财经观察.md.bak': 'ignored',
  });
  try {
    const planned = plan(ws.dir, config);
    assert.equal(planned.moves.length, 1);
    assert.equal(planned.skipped.length, 2);
    assert.equal(planned.errors.length, 0);
    assert.equal(planned.moves[0].column, 'first');

    const dry = execute(planned, ws.dir, { dryRun: true });
    assert.equal(dry.copied, 1);
    assert.equal(ws.exists(planned.moves[0].to), false);

    const applied = execute(planned, ws.dir);
    assert.equal(applied.copied, 1);
    assert.equal(ws.exists(planned.moves[0].to), true);
    assert.equal(ws.exists('2026第一：快讯--财经观察.md'), false);

    const rerun = plan(ws.dir, config);
    assert.equal(rerun.moves.length, 0);

    const collision = plan(ws.dir, { ...config, rootDocs: [] });
    assert.ok(collision.errors.length >= 1);
    assert.throws(() => execute(collision, ws.dir), /Migration aborted/);
  } finally {
    ws.cleanup();
  }
});

test('migrate-content execute refuses to overwrite an existing destination', () => {
  const ws = makeTemporaryWorkspace({
    '2026第一：快讯--财经观察.md': 'source body',
    'content/2026/first/2026--first--快讯--财经观察.md': 'existing body',
  });
  try {
    const planned = plan(ws.dir, config);
    assert.equal(planned.moves.length, 1);
    assert.throws(() => execute(planned, ws.dir), /Refusing to overwrite/);
    assert.equal(ws.read(planned.moves[0].to), 'existing body');
  } finally {
    ws.cleanup();
  }
});

test('end-to-end pipeline: migrate flat docs then build a valid manifest', () => {
  const ws = makeTemporaryWorkspace({
    '2026抖音：动态速览幸运彩可靠吗--肯尼财经.md': '更新时间：2026年01月02日',
    '2026百科：见解--廉政观察.md': '正文',
    'README.md': '# 项目说明',
  });
  try {
    const planned = plan(ws.dir, config);
    assert.equal(planned.moves.length, 2);
    execute(planned, ws.dir);
    const result = run(['--root', ws.dir]);
    assertManifestContract(result.manifest);
    assert.equal(result.manifest.summary.total, 2);
    assert.equal(result.manifest.summary.errors, 0);
    assert.deepEqual(result.manifest.summary.years, ['2026']);
    assert.equal(rules.columns.length, config.columns.length);
  } finally {
    ws.cleanup();
  }
});
