import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateContent } from '../../src/core/validation/index.mjs';
import { classifyEntry, deriveTitle, deriveSlug } from '../../src/core/taxonomy/index.mjs';
import { buildManifest, validateManifest, renderCatalog, findDelimiterLeakage } from '../../src/core/indexer/index.mjs';
import { makeRules, makeTaxonomy, makeTemporaryWorkspace, fixturePath, readFixtureText } from '../helpers/fixtures.mjs';
import { assertDiagnosticCollection, assertManifestContract } from '../helpers/assertions.mjs';

const rules = makeRules();
const taxonomy = makeTaxonomy();
const canonical = (slug, source = '来源', year = '2026', column = 'first') =>
  `content/${year}/${column}/${year}--${column}--${slug}--${source}.md`;

test('mixed-encoding corpus: each anomaly is isolated to its own file', () => {
  const ws = makeTemporaryWorkspace({
    'content/2026/first/2026--first--正常条目--来源.md': '正常 UTF-8 正文',
    'content/2026/first/2026--first--BOM条目--来源.md': Buffer.concat([
      Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from('带 BOM 的正文', 'utf8'),
    ]).toString('latin1'),
    'content/2026/first/2026--first--替换字符--来源.md': '正文 contains \uFFFD replacement',
  });
  // Write raw bytes directly to preserve the encoded anomaly.
  fs.writeFileSync(path.join(ws.dir, 'content/2026/first/2026--first--BOM条目--来源.md'),
    Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from('带 BOM 的正文', 'utf8')]));
  fs.writeFileSync(path.join(ws.dir, 'content/2026/first/2026--first--非法字节--来源.md'),
    Buffer.concat([Buffer.from('正文', 'utf8'), Buffer.from([0xC3, 0x28])]));
  try {
    const files = fs.readdirSync(path.join(ws.dir, 'content/2026/first')).sort();
    const results = files.map((file) =>
      validateContent({ filePath: `content/2026/first/${file}`, bytes: fs.readFileSync(path.join(ws.dir, 'content/2026/first', file)) }, { rules }));
    assert.equal(results.length, 4);
    const byName = Object.fromEntries(results.map((r) => [path.basename(r.filePath), r]));
    assert.equal(byName['2026--first--正常条目--来源.md'].valid, true);
    assert.ok(byName['2026--first--BOM条目--来源.md'].errors.some((e) => e.code === 'E_ENCODING_BOM'));
    assert.ok(byName['2026--first--替换字符--来源.md'].errors.some((e) => e.code === 'E_ENCODING_REPLACEMENT_CHAR'));
    assert.ok(byName['2026--first--非法字节--来源.md'].errors.some((e) => e.code === 'E_ENCODING_INVALID_UTF8'));
    for (const r of results) assertDiagnosticCollection(r.issues, { min: 0 });
  } finally {
    ws.cleanup();
  }
});

test('duplicate titles across sources and near-duplicate slugs are reported as distinct diagnostics', () => {
  const inputs = [
    canonical('重复标题', '甲'),
    canonical('重复标题', '乙'),
    canonical('重复标题甲乙', '丙'),
    canonical('重复标题甲乙', '丁'),
  ].map((filePath) => ({ filePath, body: '正文' }));
  const manifest = buildManifest(inputs, { taxonomy, nearDuplicateThreshold: 0.8 });
  assertManifestContract(manifest);
  assert.equal(manifest.summary.total, 4);
  const codes = manifest.diagnostics.map((d) => d.code);
  assert.ok(codes.includes('E_INDEX_DUPLICATE_REF'), `expected duplicate ref in ${codes.join(', ')}`);
  assert.ok(codes.includes('E_INDEX_NEAR_DUPLICATE'), `expected near duplicate in ${codes.join(', ')}`);
  assert.equal(manifest.summary.errors, manifest.diagnostics.filter((d) => d.severity === 'error').length);
  assert.equal(manifest.summary.warnings, manifest.diagnostics.filter((d) => d.severity === 'warning').length);
});

test('delimiter leakage and Chinese punctuation anomalies are surfaced in the index', () => {
  const leaked = 'content/2026/first/2026--first--标题--带--分隔符--来源.md';
  const leakage = findDelimiterLeakage(leaked, taxonomy);
  assert.ok(leakage);
  assert.equal(leakage.code, 'E_INDEX_TITLE_ANOMALY');
  assert.equal(leakage.filePath, leaked);
  assert.equal(findDelimiterLeakage(canonical('正常标题'), taxonomy), null);

  const anomalous = 'content/2026/first/2026--first--：带前缀：标题--来源.md';
  const { entry, issues } = classifyEntry(anomalous, taxonomy, { body: '正文' });
  assert.ok(entry);
  assert.ok(issues.some((i) => i.code === 'E_INDEX_TITLE_ANOMALY'));
  assert.equal(entry.title, '带前缀：标题');
  assertDiagnosticCollection(issues);
});

test('interrupted index generation: partial manifest is repairable by a clean rebuild', () => {
  const ws = makeTemporaryWorkspace({
    'content/2026/first/2026--first--甲--来源.md': '正文甲',
    'content/2026/first/2026--first--乙--来源.md': '正文乙',
  });
  try {
    const manifestPath = path.join(ws.dir, 'data/manifest.json');
    const catalogPath = path.join(ws.dir, 'docs/catalog.md');
    // Simulate a crash after writing the manifest but before the catalog.
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    const partial = buildManifest([{ filePath: 'content/2026/first/2026--first--甲--来源.md', body: '正文甲' }], { taxonomy });
    fs.writeFileSync(manifestPath, JSON.stringify(partial, null, 2), 'utf8');

    assert.equal(validateManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8'))).summary.total, 1);
    assert.equal(ws.exists('docs/catalog.md'), false);

    // Re-running the build over the full tree recovers both artifacts.
    const recovered = buildManifest([
      { filePath: 'content/2026/first/2026--first--甲--来源.md', body: '正文甲' },
      { filePath: 'content/2026/first/2026--first--乙--来源.md', body: '正文乙' },
    ], { taxonomy });
    fs.writeFileSync(manifestPath, `${JSON.stringify(recovered, null, 2)}\n`, 'utf8');
    fs.writeFileSync(catalogPath, renderCatalog(recovered), 'utf8');
    assert.equal(validateManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8'))).summary.total, 2);
    assert.match(fs.readFileSync(catalogPath, 'utf8'), /共 2 条内容/);
  } finally {
    ws.cleanup();
  }
});

test('validateManifest rejects corrupt or truncated manifests consistently', () => {
  assert.throws(() => validateManifest(null), (err) => err.code === 'E_INDEX_MANIFEST_INVALID');
  assert.throws(() => validateManifest({}), (err) => err.code === 'E_INDEX_MANIFEST_INVALID');
  assert.throws(() => validateManifest({ entries: [{ filePath: 'a.md' }] }),
    (err) => err.code === 'E_INDEX_MANIFEST_INVALID');
  assert.throws(() => validateManifest({ entries: [
    { filePath: 'a.md', slug: 'a' },
    { filePath: 'a.md', slug: 'a' },
  ] }), (err) => err.code === 'E_INDEX_MANIFEST_INVALID');
});

test('valid UTF-8 fixture round-trips through taxonomy derivation', () => {
  const body = readFixtureText('valid-utf8.md');
  const { entry, issues } = classifyEntry(fixturePath('valid-utf8.md').replace(/\\/g, '/'), taxonomy, { body });
  assert.equal(entry, null);
  assert.equal(issues[0].code, 'E_INDEX_FILENAME_UNPARSEABLE');
  assert.equal(deriveSlug('  ：中文标点，测试！', taxonomy).slug, '中文标点，测试！');
  assert.equal(deriveTitle('：中文标点，测试！', '中文标点，测试！', taxonomy).title, '中文标点，测试！');
});
