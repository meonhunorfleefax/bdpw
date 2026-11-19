import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ValidationError } from '../errors/index.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_RULES_PATH = path.resolve(here, '..', '..', '..', 'config', 'validation-rules.json');
export const DEFAULT_TAXONOMY_PATH = path.resolve(here, '..', '..', '..', 'config', 'content-taxonomy.json');

function invalid(detail) {
  throw new ValidationError('E_CONFIG_INVALID', {
    filePath: DEFAULT_RULES_PATH,
    field: 'config',
    details: { detail },
  });
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    invalid(`${file}: ${err.message}`);
  }
}

const REQUIRED_SECTIONS = ['filename', 'title', 'date', 'source', 'slug', 'path', 'encoding'];

/** Merge rule sections from validation-rules.json and content-taxonomy.json. */
export function loadRules({ rulesPath = DEFAULT_RULES_PATH, taxonomyPath = DEFAULT_TAXONOMY_PATH } = {}) {
  const rules = readJson(rulesPath);
  const taxonomy = readJson(taxonomyPath);
  for (const section of REQUIRED_SECTIONS) {
    if (!rules[section] || typeof rules[section] !== 'object') {
      invalid(`missing section "${section}"`);
    }
  }
  const merged = {
    ...rules,
    delimiter: taxonomy.filename?.delimiter ?? '--',
    extension: taxonomy.filename?.extension ?? '.md',
    canonical: taxonomy.filename?.canonical ?? '{year}--{column}--{slug}--{source}.md',
    contentRoot: taxonomy.contentRoot ?? 'content',
    columns: taxonomy.columns ?? [],
    rootDocs: taxonomy.rootDocs ?? [],
    index: taxonomy.index ?? {},
    tags: taxonomy.tags ?? {},
    source: {
      ...rules.source,
      forbidden: taxonomy.source?.forbidden ?? rules.source.forbidden,
      fallback: taxonomy.source?.fallback ?? rules.source.fallback,
    },
    slug: {
      ...rules.slug,
      maxLength: taxonomy.slug?.maxLength ?? rules.slug.maxLength,
    },
    date: {
      ...rules.date,
      minYear: taxonomy.year?.min ?? rules.date.minYear,
      maxYear: taxonomy.year?.max ?? rules.date.maxYear,
      fallback: taxonomy.year?.fallback ?? rules.date.fallback,
      pattern: taxonomy.year?.pattern ?? rules.date.pattern,
    },
    path: {
      ...rules.path,
      root: taxonomy.contentRoot ?? 'content',
    },
  };
  return merged;
}
