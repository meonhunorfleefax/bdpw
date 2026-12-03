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
