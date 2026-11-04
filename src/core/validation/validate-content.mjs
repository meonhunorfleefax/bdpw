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

function filenameWithinContent(filePath, rules) {
  const segments = String(filePath).split('/');
  const rootDepth = (rules.contentRoot || 'content').split('/').length;
  return segments.slice(rootDepth).join('/') || segments[segments.length - 1] || '';
}

function parseCanonical(filePath, rules) {
  const delimiter = rules.delimiter;
  const base = filenameWithinContent(filePath, rules).replace(/\.[^.]+$/, '');
  const parts = base.split(delimiter);
  if (parts.length !== 4) return null;
  const [year, column, slug, source] = parts;
  if (!/^\d{4}$/.test(year) && year !== rules.date?.fallback) return null;
  if (!rules.columns.some((c) => c.id === column)) return null;
  return { year, column, slug, source };
}

/**
 * Validate a single content file descriptor.
 * @param {object} input - { filePath, title?, bytes? }
 * @param {object} [options] - { rules, collectAll, duplicateIndex, allowAbsolute }
 */
export function validateContent(input, options = {}) {
  const rules = options.rules || loadRules();
  const collectAll = options.reporting?.collectAll ?? rules.reporting?.collectAll ?? true;
  const filePath = input?.filePath ?? '';
  const issues = [];
  const run = (field, fn) => {
    try {
      return fn(contextFor(filePath, field, rules, { allowAbsolute: options.allowAbsolute }));
    } catch (err) {
      pushIssue(issues, err, collectAll);
      return undefined;
    }
  };

  run('path', (ctx) => getRule('path')(filePath, rules, ctx));
  const filename = filenameWithinContent(filePath, rules);
  run('filename', (ctx) => getRule('filename')(filename, rules, ctx));

  const parsed = parseCanonical(filePath, rules);
  if (parsed) {
    run('date', (ctx) => getRule('date')(parsed.year, rules, ctx));
    run('slug', (ctx) => getRule('slug')(parsed.slug, rules, ctx));
    run('source', (ctx) => getRule('source')(parsed.source, rules, ctx, { allowFallback: false }));
    if (options.duplicateIndex) {
      const key = `${parsed.year}/${parsed.column}/${parsed.slug}`;
      run('duplicateSlug', (ctx) => getRule('duplicateSlug')(key, options.duplicateIndex, rules, ctx));
    }
  }

  if (input?.title !== undefined) {
    run('title', (ctx) => getRule('title')(input.title, rules, ctx));
  }
  if (input?.bytes !== undefined) {
    run('encoding', (ctx) => getRule('encoding')(input.bytes, rules, ctx));
  }

  const errors = issues.filter((i) => i.severity === 'error' || i.severity === 'fatal');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const treatWarningsAsErrors = options.treatWarningsAsErrors
    ?? rules.severity?.treatWarningsAsErrors
    ?? false;
  return {
    valid: errors.length === 0 && (!treatWarningsAsErrors || warnings.length === 0),
    filePath,
    issues,
    errors,
    warnings,
  };
}

/** Validate a collection of file descriptors and report duplicate slugs across them. */
export function validateBatch(inputs, options = {}) {
  const rules = options.rules || loadRules();
  const duplicateIndex = new Map();
  const results = inputs.map((input) =>
    validateContent(input, { ...options, rules, duplicateIndex }),
  );
  const issues = results.flatMap((r) => r.issues);
  const errors = issues.filter((i) => i.severity === 'error' || i.severity === 'fatal');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const treatWarningsAsErrors = options.treatWarningsAsErrors
    ?? rules.severity?.treatWarningsAsErrors
    ?? false;
  return {
    valid: errors.length === 0 && (!treatWarningsAsErrors || warnings.length === 0),
    total: results.length,
    results,
    issues,
    errors: issues.filter((i) => i.severity === 'error'),
    warnings: issues.filter((i) => i.severity === 'warning'),
  };
}
