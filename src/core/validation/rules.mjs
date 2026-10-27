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
  if (cfg.reservedNames.includes(stem.toUpperCase())) {
    fail('E_FILENAME_RESERVED', ctx, { name: stem }, { value: name });
  }
  const delimiter = rules.delimiter || '--';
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
