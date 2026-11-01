import { ERROR_CODES, ValidationError } from '../errors/index.mjs';

function fail(code, ctx, details = {}, extra = {}) {
  throw new ValidationError(code, { ...ctx, details: { ...ctx.details, ...details }, ...extra });
}

function hasSurrogatePair(text) {
  return /[\uD800-\uDBFF][\uDC00-\uDFFF]/.test(text);
}

/** First forbidden character in `text`, with its index. */
function hasToken(text, token) {
  return token.length === 1
    ? text.includes(token)
    : text.toLowerCase().includes(token.toLowerCase());
}

function findForbidden(text, forbidden) {
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (forbidden.includes(ch)) return { ch, index: i };
  }
  return null;
}

function findForbiddenToken(text, forbidden) {
  for (const token of forbidden) {
    if (hasToken(text, token)) return token;
  }
  return null;
}

export function validateFilename(filename, rules, ctx) {
  const cfg = rules.filename;
  const name = typeof filename === 'string' ? filename : '';
  const ext = rules.extension || cfg.extension || '.md';
  if (!cfg.forbiddenChars.includes('.')) {
    if (!name.toLowerCase().endsWith(ext.toLowerCase())) {
      fail('E_FILENAME_EXTENSION', ctx, { expected: ext, value: name }, { value: name });
    }
  }
  if (cfg.maxLength > 0 && name.length > cfg.maxLength) {
    fail('E_FILENAME_TOO_LONG', ctx, { actual: name.length, max: cfg.maxLength }, { value: name });
  }
  const stem = name.includes('.') ? name.slice(0, name.indexOf('.')) : name;
  const delimiter = rules.delimiter || '--';
  const firstSegment = stem.split(delimiter)[0];
  if (cfg.reservedNames.includes(stem.toUpperCase()) || cfg.reservedNames.includes(firstSegment.toUpperCase())) {
    fail('E_FILENAME_RESERVED', ctx, { name: firstSegment }, { value: name });
  }
  const base = name.endsWith(ext) ? name.slice(0, -ext.length) : name;
  const structureHit = findForbidden(base, cfg.forbiddenChars.filter((ch) => ch !== '.'));
  if (structureHit) {
    fail('E_FILENAME_FORBIDDEN_CHAR', ctx, { char: structureHit.ch, index: structureHit.index }, { value: name });
  }
  const parts = base.split(delimiter);
  if (parts.length < cfg.minSegments) {
    fail('E_FILENAME_DELIMITER', ctx, { delimiter }, { value: name });
  }
  if (parts.length < cfg.minSegments || parts.length > cfg.maxSegments || parts.some((p) => p.trim() === '')) {
    fail('E_FILENAME_SEGMENTS', ctx, {
      actual: parts.length,
      expected: cfg.maxSegments,
      delimiter,
    }, { value: name });
  }
  return name;
}

export function validateTitle(title, rules, ctx) {
  const cfg = rules.title;
  const text = typeof title === 'string' ? title : '';
  if (text.length === 0 || text.trim().length === 0) {
    fail('E_TITLE_EMPTY', ctx, {}, { value: text });
  }
  const forbidden = findForbidden(text, cfg.forbiddenChars || []);
  if (forbidden) {
    fail('E_TITLE_FORBIDDEN_CHAR', ctx, { char: forbidden.ch, index: forbidden.index }, { value: text });
  }
  const controlRe = new RegExp(cfg.controlCharPattern);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const isControl = controlRe.test(ch);
    const isLoneSurrogate = /[\uD800-\uDFFF]/.test(ch) && !hasSurrogatePair(text.slice(Math.max(0, i - 1), i + 2));
    if (isControl || isLoneSurrogate) {
      fail('E_TITLE_CONTROL_CHAR', ctx, { index: i, char: `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}` }, { value: text });
    }
  }
  if (cfg.minLength > 0 && text.length < cfg.minLength) {
    fail('E_TITLE_EMPTY', ctx, { min: cfg.minLength }, { value: text });
  }
  if (cfg.maxLength > 0 && text.length > cfg.maxLength) {
    fail('E_TITLE_TOO_LONG', ctx, { actual: text.length, max: cfg.maxLength }, { value: text });
  }
  return text;
}

export function validateDate(year, rules, ctx) {
  const cfg = rules.date;
  const value = typeof year === 'string' ? year : String(year ?? '');
  if (value === cfg.fallback) return value;
  if (value === '') {
    fail('E_DATE_INVALID_FORMAT', ctx, { value, pattern: cfg.pattern }, { value });
  }
  if (!new RegExp(cfg.pattern).test(value)) {
    fail('E_DATE_INVALID_FORMAT', ctx, { value, pattern: cfg.pattern }, { value });
  }
  const numeric = Number(value);
  if (!Number.isInteger(numeric) || numeric < cfg.minYear || numeric > cfg.maxYear) {
    fail('E_DATE_OUT_OF_RANGE', ctx, {
      value: numeric,
      min: cfg.minYear,
      max: cfg.maxYear,
      fallback: cfg.fallback,
    }, { value });
  }
  return value;
}

export function validateSource(source, rules, ctx, { allowFallback = true } = {}) {
  const cfg = rules.source;
  const value = typeof source === 'string' ? source : String(source ?? '');
  if (value === '') {
    if (allowFallback) {
      throw new ValidationError('E_SOURCE_EMPTY', {
        ...ctx,
        details: { ...ctx.details, fallback: cfg.fallback },
        value,
      });
    }
    fail('E_SOURCE_EMPTY', ctx, { fallback: cfg.fallback }, { value });
  }
  const hit = findForbiddenToken(value, cfg.forbidden);
  if (hit) {
    fail('E_SOURCE_FORBIDDEN', ctx, { token: hit }, { value });
  }
  if (cfg.minLength > 0 && value.length < cfg.minLength) {
    fail('E_SOURCE_EMPTY', ctx, { fallback: cfg.fallback }, { value });
  }
  if (cfg.maxLength > 0 && value.length > cfg.maxLength) {
    fail('E_SOURCE_TOO_LONG', ctx, { actual: value.length, max: cfg.maxLength }, { value });
  }
  if (cfg.allowedPattern && !new RegExp(cfg.allowedPattern, 'u').test(value)) {
    const bad = [...value].find((ch) => !new RegExp(cfg.allowedPattern, 'u').test(ch)) || value[0];
    fail('E_SOURCE_INVALID_CHAR', ctx, { char: bad }, { value });
  }
  return value;
}

export function validateSlug(slug, rules, ctx) {
  const cfg = rules.slug;
  const value = typeof slug === 'string' ? slug : String(slug ?? '');
  if (value.trim() === '' || /^[\s\-]+$/.test(value)) {
    fail('E_SLUG_EMPTY', ctx, {}, { value });
  }
  const forbiddenRe = new RegExp(cfg.forbiddenPattern, 'u');
  const allowedRe = cfg.allowedPattern ? new RegExp(cfg.allowedPattern, 'u') : null;
  for (const ch of value) {
    const index = value.indexOf(ch);
    if (forbiddenRe.test(ch) || (allowedRe && !allowedRe.test(ch))) {
      fail('E_SLUG_INVALID_CHAR', ctx, { char: ch, index }, { value });
    }
  }
  if (cfg.minLength > 0 && value.length < cfg.minLength) {
    fail('E_SLUG_EMPTY', ctx, {}, { value });
  }
  if (cfg.maxLength > 0 && value.length > cfg.maxLength) {
    fail('E_SLUG_TOO_LONG', ctx, { actual: value.length, max: cfg.maxLength }, { value });
  }
  return value;
}

export function validatePath(inputPath, rules, ctx) {
  const cfg = rules.path;
  const name = typeof inputPath === 'string' ? inputPath : '';
  if (name === '') {
    fail('E_PATH_OUTSIDE_ROOT', ctx, { root: cfg.root || 'content' }, { value: name });
  }
  const pattern = cfg.controlCharPattern
    || rules.encoding?.controlCharPattern
    || '[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F]';
  const controlRe = new RegExp(pattern, 'u');
  for (const ch of name) {
    if (controlRe.test(ch)) {
      fail('E_PATH_CONTROL_CHAR', ctx, { index: name.indexOf(ch) }, { value: name });
    }
  }
  if (cfg.forbidAbsolute && !ctx.allowAbsolute && (/^[A-Za-z]:/.test(name) || name.startsWith('\\'))) {
    fail('E_PATH_ABSOLUTE', ctx, {}, { value: name });
  }
  if (cfg.forbidBackslash && name.includes('\\')) {
    fail('E_PATH_INVALID_SEPARATOR', ctx, { char: '\\' }, { value: name });
  }
  if (cfg.forbidAbsolute && !ctx.allowAbsolute && name.startsWith('/')) {
    fail('E_PATH_ABSOLUTE', ctx, {}, { value: name });
  }
  const segments = name.split('/');
  const relevant = cfg.requireWithinRoot && ctx.contentRoot
    ? segments.slice(ctx.contentRoot.split('/').length)
    : segments;
  for (const segment of relevant) {
    if (cfg.forbidTraversal && (segment === '.' || segment === '..')) {
      fail('E_PATH_TRAVERSAL', ctx, { segment }, { value: name });
    }
  }
  if (cfg.maxDepth > 0 && segments.length > cfg.maxDepth) {
    fail('E_PATH_TOO_DEEP', ctx, { actual: segments.length, max: cfg.maxDepth }, { value: name });
  }
  if (cfg.requireWithinRoot && ctx.contentRoot && !name.startsWith(`${ctx.contentRoot}/`)) {
    fail('E_PATH_OUTSIDE_ROOT', ctx, { root: ctx.contentRoot }, { value: name });
  }
  return name;
}

export function validateEncoding(bytes, rules, ctx) {
  const cfg = rules.encoding;
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes ?? '');
  if (cfg.forbidBom && buffer.length >= 3 && buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    fail('E_ENCODING_BOM', ctx, {}, { value: '<BOM>' });
  }
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: cfg.strict }).decode(buffer);
  } catch (err) {
    fail('E_ENCODING_INVALID_UTF8', ctx, { detail: err.message }, { value: `<${buffer.length} bytes>` });
  }
  if (cfg.forbidReplacementChar) {
    const index = text.indexOf('\uFFFD');
    if (index >= 0) {
      fail('E_ENCODING_REPLACEMENT_CHAR', ctx, { index }, { value: text });
    }
  }
  if (cfg.forbidControlChars) {
    const controlRe = new RegExp(cfg.controlCharPattern, 'u');
    for (let i = 0; i < text.length; i++) {
      if (controlRe.test(text[i])) {
        fail('E_ENCODING_CONTROL_CHAR', ctx, {
          index: i,
          char: `U+${text[i].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`,
        }, { value: text });
      }
    }
  }
  return text;
}

export function validateDuplicateSlug(key, index, rules, ctx) {
  const cfg = rules.slug;
  if (cfg.onDuplicate !== 'error') return;
  const existing = index.get(key);
  if (existing) {
    fail('E_SLUG_DUPLICATE', ctx, {
      value: key,
      scope: cfg.duplicateScope,
      otherFile: existing.filePath,
    }, { value: key });
  }
  index.set(key, { filePath: ctx.filePath });
}

export const RULE_REGISTRY = Object.freeze({
  filename: validateFilename,
  title: validateTitle,
  date: validateDate,
  source: validateSource,
  slug: validateSlug,
  path: validatePath,
  encoding: validateEncoding,
  duplicateSlug: validateDuplicateSlug,
});

export function getRule(name) {
  const rule = RULE_REGISTRY[name];
  if (!rule) {
    throw new ValidationError('E_RULE_UNKNOWN', { rule: name, details: { rule: name } });
  }
  return rule;
}
