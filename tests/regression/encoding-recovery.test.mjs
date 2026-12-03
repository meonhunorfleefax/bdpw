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
