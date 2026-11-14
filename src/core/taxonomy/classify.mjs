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
