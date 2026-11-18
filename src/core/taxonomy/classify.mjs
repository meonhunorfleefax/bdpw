import { ValidationError } from '../errors/index.mjs';

const DEFAULT_TAXONOMY = {
  contentRoot: 'content',
  filename: { extension: '.md', delimiter: '--', canonical: '{year}--{column}--{slug}--{source}.md' },
  year: { pattern: '^(\\d{4})', min: 2000, max: 2099, fallback: 'undated' },
  source: { fallback: 'unknown', forbidden: ['/', '\\', '..', '\u0000'] },
  columns: [{ id: 'other', label: '综合栏目', prefixes: [], default: true }],
  slug: { stripLeading: ['：', ':', '｜', '|', '-', ' ', '　'], whitespaceReplacement: '-', maxLength: 120 },
  index: {
    titlePrefixes: ['：', ':', '｜', '|', '-', ' ', '　'],
    titleDelimiters: ['：', ':', '｜', '|', '-'],
  },
};

/** Merge partial taxonomy overrides onto built-in defaults. */
export function resolveTaxonomy(overrides = {}) {
  return {
    ...DEFAULT_TAXONOMY,
    ...overrides,
    filename: { ...DEFAULT_TAXONOMY.filename, ...overrides.filename },
    year: { ...DEFAULT_TAXONOMY.year, ...overrides.year },
    source: { ...DEFAULT_TAXONOMY.source, ...overrides.source },
    slug: { ...DEFAULT_TAXONOMY.slug, ...overrides.slug },
    columns: Array.isArray(overrides.columns) && overrides.columns.length > 0
      ? overrides.columns
      : DEFAULT_TAXONOMY.columns,
    index: { ...DEFAULT_TAXONOMY.index, ...overrides.index },
    tags: { ...DEFAULT_TAXONOMY.tags, ...overrides.tags },
  };
}

/** Strip configured leading characters repeatedly (e.g. "：标题" -> "标题"). */
export function stripLeading(text, chars) {
  let out = String(text ?? '');
  let changed = true;
  while (changed) {
    changed = false;
    for (const ch of chars || []) {
      if (ch && out.startsWith(ch)) {
        out = out.slice(ch.length);
        changed = true;
      }
    }
  }
  return out;
}

function issue(code, filePath, field, value, details) {
  return new ValidationError(code, { filePath, field, rule: field, value, details });
}

/** Produce a normalized slug from a raw slug segment. */
export function deriveSlug(raw, taxonomy = resolveTaxonomy(), filePath = '') {
  const cfg = taxonomy.slug;
  const text = stripLeading(String(raw ?? '').trim(), cfg.stripLeading);
  let slug = text
    .replace(/\s+/g, cfg.whitespaceReplacement || '-')
    .replace(new RegExp(`${escapeRegExp(cfg.whitespaceReplacement || '-')}{2,}`, 'g'), cfg.whitespaceReplacement || '-')
    .replace(/^-+|-+$/g, '');
  const issues = [];
  if (cfg.maxLength > 0 && slug.length > cfg.maxLength) {
    issues.push(issue('E_INDEX_SLUG_INVALID', filePath, 'slug', slug, {
      reason: `length ${slug.length} exceeds max ${cfg.maxLength}`,
    }));
    slug = slug.slice(0, cfg.maxLength).replace(/-+$/g, '');
  }
  if (/[\u0000-\u001F\u007F/\\]/.test(slug)) {
    issues.push(issue('E_INDEX_SLUG_INVALID', filePath, 'slug', slug, {
      reason: 'contains control characters or path separators',
    }));
    slug = slug.replace(/[\u0000-\u001F\u007F/\\]+/g, '').trim();
  }
  return { slug, issues };
}

/** Derive a human-readable title from the slug segment, reporting anomalies. */
export function deriveTitle(rawSlug, slug, taxonomy = resolveTaxonomy(), filePath = '') {
  const cfg = taxonomy.index;
  const raw = String(rawSlug ?? '');
  const issues = [];
  if (raw.trim() === '') {
    issues.push(issue('E_INDEX_TITLE_EMPTY', filePath, 'title', raw, {}));
    return { title: '', issues };
  }

  const anomalies = [];
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/.test(raw)) {
    anomalies.push('control or replacement character');
  }
  if (raw !== raw.trim()) anomalies.push('leading/trailing whitespace');
  if ((cfg.titlePrefixes || []).some((prefix) => prefix && raw.startsWith(prefix))) {
    anomalies.push('leading prefix punctuation');
  }
  if ((cfg.titleDelimiters || []).some((delimiter) => delimiter && slug.includes(delimiter))) {
    anomalies.push('unexpected delimiter inside slug');
  }
  if (raw.length > (taxonomy.slug?.maxLength ?? 120)) {
    anomalies.push(`length ${raw.length} exceeds limit`);
  }
  for (const reason of anomalies) {
    issues.push(issue('E_INDEX_TITLE_ANOMALY', filePath, 'title', raw, {
      reason,
      index: raw.search(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/),
    }));
  }

  let title = stripLeading(raw.trim(), cfg.titlePrefixes || []).trim();
  title = title.replace(new RegExp(`${escapeRegExp(cfg.whitespaceReplacement || '-')}{2,}`, 'g'), ' ');
  if (title === '') {
    issues.push(issue('E_INDEX_TITLE_EMPTY', filePath, 'title', raw, {}));
  }
  return { title, issues };
}

/** Split a canonical relative content path into its taxonomy fields. */
export function parseCanonicalPath(relativePath, taxonomy = resolveTaxonomy()) {
  const normalized = String(relativePath ?? '').replace(/\\/g, '/');
  const root = taxonomy.contentRoot.replace(/\/+$/, '');
  const prefix = `${root}/`;
  if (!normalized.startsWith(prefix)) return null;
  const rest = normalized.slice(prefix.length);
  const segments = rest.split('/');
  const filename = segments.pop();
  if (!filename || !filename.endsWith(taxonomy.filename.extension)) return null;
  const stem = filename.slice(0, -taxonomy.filename.extension.length);
  const parts = stem.split(taxonomy.filename.delimiter);
  if (parts.length !== 4) return null;
  const [year, column, slug, source] = parts;
  const yearMatch = year.match(new RegExp(taxonomy.year.pattern));
  const numericYear = yearMatch ? Number(yearMatch[1]) : NaN;
  const validYear = year === taxonomy.year.fallback
    || (Number.isInteger(numericYear) && numericYear >= taxonomy.year.min && numericYear <= taxonomy.year.max);
  if (!validYear) return null;
  const columnInfo = taxonomy.columns.find((c) => c.id === column);
  if (!columnInfo) return null;
  return {
    relativePath: normalized,
    filename,
    stem,
    year,
    column: columnInfo.id,
    columnLabel: columnInfo.label || columnInfo.id,
    rawSlug: slug,
    source,
    directory: segments.join('/'),
  };
}

/**
 * Derive the unified content model for one canonical file path.
 * Returns `{ entry, issues }`; `entry` is null when the path is not canonical.
 */
export function classifyEntry(relativePath, taxonomy = resolveTaxonomy(), { body = '' } = {}) {
  const parsed = parseCanonicalPath(relativePath, taxonomy);
  if (!parsed) {
    return {
      entry: null,
      issues: [issue('E_INDEX_FILENAME_UNPARSEABLE', relativePath, 'filename', relativePath, {
        expected: taxonomy.filename.canonical,
      })],
    };
  }
  const issues = [];
  const { slug, issues: slugIssues } = deriveSlug(parsed.rawSlug, taxonomy, parsed.relativePath);
  const { title, issues: titleIssues } = deriveTitle(parsed.rawSlug, slug, taxonomy, parsed.relativePath);
  issues.push(...slugIssues, ...titleIssues);

  const entry = {
    id: `${parsed.year}/${parsed.column}/${slug || parsed.rawSlug}`,
    filePath: parsed.relativePath,
    filename: parsed.filename,
    year: parsed.year,
    column: parsed.column,
    columnLabel: parsed.columnLabel,
    source: parsed.source,
    slug,
    rawSlug: parsed.rawSlug,
    title: title || slug,
    date: extractDate(body, parsed.year),
    tags: [],
    words: 0,
    bytes: Buffer.byteLength(body, 'utf8'),
  };
  return { entry, issues };
}

/** Extract an explicit date (YYYY-MM-DD) from body text, falling back to the year bucket. */
export function extractDate(body, fallbackYear) {
  const text = String(body ?? '');
  const match = text.match(/(20\d{2})\s*[年\-/]\s*(\d{1,2})\s*[月\-/]\s*(\d{1,2})\s*日?/);
  if (match) {
    const [, year, month, day] = match;
    const m = Number(month);
    const d = Number(day);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return fallbackYear;
}

export function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
