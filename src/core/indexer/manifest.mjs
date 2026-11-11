import { resolveTaxonomy, classifyEntry, deriveTags } from '../taxonomy/index.mjs';
import { buildTagIndex } from '../taxonomy/tags.mjs';
import { buildTimeline } from '../taxonomy/timeline.mjs';
import { ValidationError } from '../errors/index.mjs';
import {
  findDuplicateRefs,
  findNearDuplicates,
  findMissingRefs,
  findDelimiterLeakage,
} from './diagnostics.mjs';

function manifestIssue(code, details, value = undefined) {
  return new ValidationError(code, {
    filePath: null,
    field: 'manifest',
    rule: 'manifest',
    value,
    details,
  });
}

/** Sort entries deterministically by configured field. */
export function sortEntries(entries, sortBy = 'slug') {
  return [...entries].sort((a, b) => {
    const key = sortBy === 'filePath' ? 'filePath' : 'slug';
    return (a[key] || '').localeCompare(b[key] || '', 'zh-CN')
      || (a.filePath || '').localeCompare(b.filePath || '', 'zh-CN');
  });
}

/**
 * Build a searchable manifest from canonical file descriptors.
 * @param {Array<{filePath: string, body?: string, refs?: string[]}>} inputs
 * @param {object} [options] - { taxonomy, nearDuplicateThreshold, declaredRefs }
 */
export function buildManifest(inputs, options = {}) {
  const taxonomy = resolveTaxonomy(options.taxonomy);
  const threshold = options.nearDuplicateThreshold
    ?? taxonomy.index?.nearDuplicateThreshold
    ?? 0.8;
  const declaredRefs = options.declaredRefs || [];
  const entries = [];
  const issues = [];
  const documents = [];

  for (const input of inputs || []) {
    const filePath = typeof input === 'string' ? input : input?.filePath;
    const body = typeof input === 'object' ? (input.body ?? '') : '';
    const { entry, issues: entryIssues } = classifyEntry(filePath, taxonomy, { body });
    issues.push(...entryIssues);
    const leakage = findDelimiterLeakage(filePath, taxonomy);
    if (leakage) issues.push(leakage);
    if (!entry) continue;

    entry.tags = deriveTags(entry, taxonomy);
    entry.words = body ? countWords(body) : 0;
    if (Array.isArray(input?.refs) && input.refs.length > 0) {
      entry.refs = [...new Set(input.refs)];
    }
    entries.push(entry);
    documents.push({ filePath, body });
  }

  const ordered = sortEntries(entries, taxonomy.index?.sortBy || 'slug');
  const knownPaths = ordered.map((e) => e.filePath);
  const duplicateRefs = findDuplicateRefs(ordered, { scope: 'all' });
  const nearDuplicates = findNearDuplicates(ordered, { threshold });
  const declaredRefIssues = findMissingRefs(documents, knownPaths);
  const externalRefIssues = findMissingRefs(
    declaredRefs.map((ref) => ({ filePath: '<manifest>', body: ref })),
    knownPaths,
  );

  issues.push(...duplicateRefs, ...nearDuplicates, ...declaredRefIssues, ...externalRefIssues);
  const errors = issues.filter((i) => i.severity === 'error' || i.severity === 'fatal');
  const warnings = issues.filter((i) => i.severity === 'warning');

  const categoryIndex = new Map();
  const columnIndex = new Map();
  for (const entry of ordered) {
    const catKey = `${entry.year}/${entry.column}`;
    if (!categoryIndex.has(catKey)) {
      categoryIndex.set(catKey, {
        key: catKey,
        year: entry.year,
        column: entry.column,
        columnLabel: entry.columnLabel,
        count: 0,
        slugs: [],
      });
    }
    const bucket = categoryIndex.get(catKey);
    bucket.count++;
    bucket.slugs.push(entry.slug);
    if (!columnIndex.has(entry.column)) {
      columnIndex.set(entry.column, {
        id: entry.column,
        label: entry.columnLabel,
        count: 0,
      });
    }
    columnIndex.get(entry.column).count++;
  }

  const tagIndex = buildTagIndex(ordered, taxonomy);
  const timeline = buildTimeline(ordered, { groupBy: taxonomy.index?.timelineGroupBy || 'year' });

  return {
    version: 1,
    generatedAt: null,
    contentRoot: taxonomy.contentRoot,
    summary: {
      total: ordered.length,
      years: [...new Set(ordered.map((e) => e.year))].sort(),
      columns: [...columnIndex.values()],
      tags: tagIndex.size,
      errors: errors.length,
      warnings: warnings.length,
    },
    entries: ordered,
    categories: [...categoryIndex.values()].sort((a, b) => a.key.localeCompare(b.key)),
    tagIndex: Object.fromEntries(tagIndex),
    timeline,
    diagnostics: issues.map((i) => i.toJSON()),
  };
}

function countWords(text) {
  const cjk = (text.match(/[\u4E00-\u9FFF]/g) || []).length;
  const latin = (text.match(/[A-Za-z0-9_]+/g) || []).length;
  return cjk + latin;
}

/** Validate the shape of a previously generated manifest. */
export function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') {
    throw manifestIssue('E_INDEX_MANIFEST_INVALID', { detail: 'root must be an object' });
  }
  if (!Array.isArray(manifest.entries)) {
    throw manifestIssue('E_INDEX_MANIFEST_INVALID', { detail: 'missing entries array' });
  }
  const seen = new Set();
  for (const [index, entry] of manifest.entries.entries()) {
    if (!entry || typeof entry.filePath !== 'string' || typeof entry.slug !== 'string') {
      throw manifestIssue('E_INDEX_MANIFEST_INVALID', { detail: `entry ${index} missing filePath or slug` });
    }
    if (seen.has(entry.filePath)) {
      throw manifestIssue('E_INDEX_MANIFEST_INVALID', {
        detail: `duplicate filePath "${entry.filePath}"`,
        otherFile: entry.filePath,
      }, entry.filePath);
    }
    seen.add(entry.filePath);
  }
  return manifest;
}
