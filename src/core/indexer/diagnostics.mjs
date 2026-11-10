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
export function findDuplicateRefs(entries, { scope = 'id' } = {}) {
  const scopes = scope === 'all'
    ? ['id', 'slug', 'filePath', 'title']
    : [scope];
  const issues = [];
  for (const keyName of scopes) {
    const seen = new Map();
    for (const entry of entries) {
      const value = entry[keyName];
      if (value === undefined || value === null || value === '') continue;
      const scopeKey = keyName === 'slug' ? `${entry.year}/${entry.column}/${value}` : value;
      const compositeKey = `${keyName}:${scopeKey}`;
      const other = seen.get(compositeKey);
      if (other) {
        issues.push(diag('E_INDEX_DUPLICATE_REF', entry.filePath, keyName, value, {
          scope: keyName === 'slug' ? 'year-column-slug' : keyName,
          otherFile: other.filePath,
        }));
      } else {
        seen.set(compositeKey, entry);
      }
    }
  }
  return issues;
}

/** Report near-duplicate entries sharing a year/column and similar slugs. */
export function findNearDuplicates(entries, { threshold = 0.8 } = {}) {
  const buckets = new Map();
  for (const entry of entries) {
    const key = `${entry.year}/${entry.column}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(entry);
  }
  const issues = [];
  for (const group of buckets.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const left = group[i];
        const right = group[j];
        const score = similarity(left.slug, right.slug);
        if (score >= threshold) {
          issues.push(diag('E_INDEX_NEAR_DUPLICATE', right.filePath, 'nearDuplicate', right.slug, {
            score: Number(score.toFixed(3)),
            otherFile: left.filePath,
            threshold,
          }));
        }
      }
    }
  }
  return issues;
}

/** Parse markdown links targeting local `.md` files and report missing targets. */
export function findMissingRefs(documents, knownPaths) {
  const known = new Set(knownPaths);
  const issues = [];
  for (const doc of documents) {
    const text = String(doc.body ?? '');
    const linkRe = /\[[^\]]*\]\(([^)#]+?\.md)(?:#[^)]*)?\)/g;
    const seen = new Set();
    for (const match of text.matchAll(linkRe)) {
      const raw = match[1].trim();
      if (/^(https?:|mailto:|data:)/i.test(raw)) continue;
      const resolved = resolveRelativeRef(doc.filePath, raw);
      if (known.has(resolved) || seen.has(resolved)) continue;
      seen.add(resolved);
      issues.push(diag('E_INDEX_MISSING_REF', doc.filePath, 'references', raw, {
        resolved,
        otherFile: doc.filePath,
      }));
    }
  }
  return issues;
}

/** Resolve a relative markdown link against the declaring document's directory. */
export function resolveRelativeRef(fromFile, ref) {
  const clean = String(ref).replace(/\\/g, '/').replace(/^\.\//, '');
  if (clean.startsWith('/')) return clean.replace(/^\/+/, '');
  const dir = String(fromFile).replace(/\\/g, '/').split('/').slice(0, -1);
  const parts = [...dir];
  for (const segment of clean.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') parts.pop();
    else parts.push(segment);
  }
  return parts.join('/');
}

/** Detect delimiter leakage in filenames that split into more than 4 segments. */
export function findDelimiterLeakage(relativePath, taxonomy) {
  const root = taxonomy.contentRoot.replace(/\/+$/, '');
  const prefix = `${root}/`;
  if (!String(relativePath).startsWith(prefix)) return null;
  const filename = relativePath.slice(prefix.length).split('/').pop() || '';
  const stem = filename.replace(/\.[^.]+$/, '');
  const parts = stem.split(taxonomy.filename.delimiter);
  if (parts.length <= 4) return null;
  return diag('E_INDEX_TITLE_ANOMALY', relativePath, 'filename', filename, {
    reason: `filename splits into ${parts.length} segments; title contains "${taxonomy.filename.delimiter}"`,
    index: stem.indexOf(taxonomy.filename.delimiter, stem.indexOf(parts[1]) + 1),
  });
}
