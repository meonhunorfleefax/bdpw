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
