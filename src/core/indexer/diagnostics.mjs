import { ValidationError } from '../errors/index.mjs';

const DELIMITERS = ['--', '／', '/', '\\'];

function diag(code, filePath, field, value, details) {
  return new ValidationError(code, {
    filePath,
    field,
    rule: field,
    value,
    details,
  });
}

/** Normalize a slug/title for fuzzy comparison. */
export function normalizeForComparison(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[\s\u200B-\u200D\uFEFF]+/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/** Character bigram set used for near-duplicate similarity. */
export function bigrams(text) {
  const chars = [...normalizeForComparison(text)];
  const set = new Set();
  if (chars.length === 0) return set;
  if (chars.length === 1) {
    set.add(chars[0]);
    return set;
  }
  for (let i = 0; i < chars.length - 1; i++) {
    set.add(chars[i] + chars[i + 1]);
  }
  return set;
}

/** Dice coefficient over character bigrams, in [0, 1]. */
export function similarity(left, right) {
  const a = bigrams(left);
  const b = bigrams(right);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const gram of a) {
    if (b.has(gram)) shared++;
  }
  return (2 * shared) / (a.size + b.size);
}

/** Find exact duplicate references within a collection of entries. */
