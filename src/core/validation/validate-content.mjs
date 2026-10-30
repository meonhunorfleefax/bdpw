import { ValidationError } from '../errors/index.mjs';
import { loadRules } from './load-rules.mjs';
import { getRule } from './rules.mjs';

function contextFor(filePath, field, rules, extras = {}) {
  return {
    filePath,
    field,
    rule: field,
    contentRoot: rules.contentRoot,
    details: {},
    ...extras,
  };
}

function pushIssue(issues, err, collectAll) {
  if (!(err instanceof ValidationError)) throw err;
  issues.push(err);
  if (!collectAll) throw err;
}

function parseCanonical(filePath, rules) {
  const delimiter = rules.delimiter;
  const base = filePath.split('/').pop().replace(/\.[^.]+$/, '');
  const parts = base.split(delimiter);
  if (parts.length !== 4) return null;
  const [year, column, slug, source] = parts;
  if (!/^\d{4}$/.test(year)) return null;
  if (!rules.columns.some((c) => c.id === column)) return null;
  return { year, column, slug, source };
}

/**
 * Validate a single content file descriptor.
 * @param {object} input - { filePath, title?, bytes? }
 * @param {object} [options] - { rules, collectAll, duplicateIndex, allowAbsolute }
 */
