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
