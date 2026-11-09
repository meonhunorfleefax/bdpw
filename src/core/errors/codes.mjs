/**
 * Canonical validation error codes and their diagnostic metadata.
 * Codes are stable identifiers; messages/hints may be localized or extended
 * without breaking callers that switch on `error.code`.
 */
export const ERROR_CODES = Object.freeze({
  E_FILENAME_EXTENSION: Object.freeze({
    severity: 'error',
    message: 'Unsupported file extension; expected "{expected}".',
    hint: 'Only files with the configured extension are part of the content tree.',
  }),
  E_FILENAME_DELIMITER: Object.freeze({
    severity: 'error',
    message: 'Filename is missing the "{delimiter}" delimiter.',
    hint: 'Use the canonical {year}--{column}--{slug}--{source}.md layout.',
  }),
  E_FILENAME_SEGMENTS: Object.freeze({
    severity: 'error',
    message: 'Filename has {actual} segments but {expected} are required.',
    hint: 'Unexpected "--" inside the title or source splits the filename into too many parts.',
  }),
  E_FILENAME_TOO_LONG: Object.freeze({
    severity: 'error',
    message: 'Filename length {actual} exceeds the maximum of {max}.',
    hint: 'Shorten the slug or source segment.',
  }),
  E_FILENAME_FORBIDDEN_CHAR: Object.freeze({
    severity: 'error',
    message: 'Filename contains forbidden character "{char}".',
    hint: 'Remove filesystem-reserved characters before migrating.',
  }),
  E_FILENAME_RESERVED: Object.freeze({
    severity: 'error',
    message: 'Filename uses reserved name "{name}".',
    hint: 'Rename the file; reserved device names are not portable.',
  }),
  E_TITLE_EMPTY: Object.freeze({
    severity: 'error',
    message: 'Title is empty after normalization.',
    hint: 'Provide a non-empty heading or filename slug.',
  }),
  E_TITLE_TOO_LONG: Object.freeze({
    severity: 'error',
    message: 'Title length {actual} exceeds the maximum of {max}.',
    hint: 'Trim the title or move secondary detail into the body.',
  }),
  E_TITLE_FORBIDDEN_CHAR: Object.freeze({
    severity: 'error',
    message: 'Title contains forbidden character "{char}".',
    hint: 'Remove NUL or Unicode replacement characters from the title.',
  }),
  E_TITLE_CONTROL_CHAR: Object.freeze({
    severity: 'error',
    message: 'Title contains a control character at index {index}.',
    hint: 'Strip control characters before writing the title.',
  }),
  E_DATE_OUT_OF_RANGE: Object.freeze({
    severity: 'error',
    message: 'Year {value} is outside the allowed range {min}-{max}.',
    hint: 'Use a four-digit year within the configured range or the "{fallback}" bucket.',
  }),
  E_DATE_INVALID_FORMAT: Object.freeze({
    severity: 'error',
    message: 'Year "{value}" does not match pattern "{pattern}".',
    hint: 'Use a four-digit year prefix (for example 2026).',
  }),
  E_SOURCE_FORBIDDEN: Object.freeze({
    severity: 'error',
    message: 'Source contains forbidden token "{token}".',
    hint: 'Sources are single path-safe segments; path separators and ".." are not allowed.',
  }),
  E_SOURCE_TOO_LONG: Object.freeze({
    severity: 'error',
    message: 'Source length {actual} exceeds the maximum of {max}.',
    hint: 'Shorten the source identifier.',
  }),
  E_SOURCE_EMPTY: Object.freeze({
    severity: 'warning',
    message: 'Source is empty; falling back to "{fallback}".',
    hint: 'Append a source identifier after the final delimiter.',
  }),
  E_SOURCE_INVALID_CHAR: Object.freeze({
    severity: 'error',
    message: 'Source contains disallowed character "{char}".',
    hint: 'Use letters, digits, "_", "." or "-" only.',
  }),
  E_SLUG_EMPTY: Object.freeze({
    severity: 'error',
    message: 'Slug is empty after normalization.',
    hint: 'The filename must contain a descriptive title between column and source.',
  }),
  E_SLUG_TOO_LONG: Object.freeze({
    severity: 'error',
    message: 'Slug length {actual} exceeds the maximum of {max}.',
    hint: 'Shorten the title segment.',
  }),
  E_SLUG_INVALID_CHAR: Object.freeze({
    severity: 'error',
    message: 'Slug contains forbidden character "{char}".',
    hint: 'Replace control characters and path separators in the slug.',
  }),
  E_SLUG_DUPLICATE: Object.freeze({
    severity: 'error',
    message: 'Duplicate slug "{value}" in scope "{scope}" (first seen at "{otherFile}").',
    hint: 'Disambiguate the title, year, column or source before adding this file.',
  }),
  E_PATH_ABSOLUTE: Object.freeze({
    severity: 'error',
    message: 'Absolute paths are not allowed.',
    hint: 'Provide a path relative to the repository or content root.',
  }),
  E_PATH_TRAVERSAL: Object.freeze({
    severity: 'error',
    message: 'Path contains a traversal segment "{segment}".',
    hint: 'Do not use "." or ".." segments in content paths.',
  }),
  E_PATH_INVALID_SEPARATOR: Object.freeze({
    severity: 'error',
    message: 'Path contains an invalid separator "{char}"; expected "/" only.',
    hint: 'Normalize Windows separators to POSIX "/" before validation.',
  }),
  E_PATH_OUTSIDE_ROOT: Object.freeze({
    severity: 'error',
    message: 'Path resolves outside of "{root}".',
    hint: 'Keep all content files inside the configured content root.',
  }),
  E_PATH_TOO_DEEP: Object.freeze({
    severity: 'error',
    message: 'Path depth {actual} exceeds the maximum of {max}.',
    hint: 'Expected <contentRoot>/<year>/<column>/<filename>.',
  }),
  E_PATH_CONTROL_CHAR: Object.freeze({
    severity: 'error',
    message: 'Path contains a control character at index {index}.',
    hint: 'Strip NUL and control characters from the path.',
  }),
  E_ENCODING_INVALID_UTF8: Object.freeze({
    severity: 'error',
    message: 'File is not valid UTF-8: {detail}.',
    hint: 'Re-save the file as UTF-8 without legacy byte sequences.',
  }),
  E_ENCODING_BOM: Object.freeze({
    severity: 'error',
    message: 'File starts with a UTF-8 BOM.',
    hint: 'Save without the byte order mark (UTF-8 without BOM).',
  }),
  E_ENCODING_REPLACEMENT_CHAR: Object.freeze({
    severity: 'error',
    message: 'Decoded content contains U+FFFD replacement character at index {index}.',
    hint: 'The source bytes could not be decoded cleanly; repair the original text.',
  }),
  E_ENCODING_CONTROL_CHAR: Object.freeze({
    severity: 'error',
    message: 'Content contains a disallowed control character at index {index}.',
    hint: 'Remove raw control bytes; tabs, LF and CRLF are permitted.',
  }),
  E_CONFIG_INVALID: Object.freeze({
    severity: 'error',
    message: 'Invalid validation configuration: {detail}.',
    hint: 'Check config/validation-rules.json and config/content-taxonomy.json.',
  }),
  E_RULE_UNKNOWN: Object.freeze({
    severity: 'error',
    message: 'Unknown validation rule "{rule}".',
    hint: 'Register the rule before adding it to a validation profile.',
  }),
  E_INDEX_FILENAME_UNPARSEABLE: Object.freeze({
    severity: 'warning',
    message: 'Cannot derive canonical index fields from filename "{value}".',
    hint: 'Rename the file to {year}--{column}--{slug}--{source}.md so it can be indexed.',
  }),
  E_INDEX_TITLE_EMPTY: Object.freeze({
    severity: 'warning',
    message: 'Derived title is empty for "{value}".',
    hint: 'Provide a descriptive slug between the column and source delimiters.',
  }),
  E_INDEX_TITLE_ANOMALY: Object.freeze({
    severity: 'warning',
    message: 'Title anomaly "{reason}" at index {index} in "{value}".',
    hint: 'Normalize the title and rename the file to remove the anomalous characters or delimiter leakage.',
  }),
  E_INDEX_SLUG_INVALID: Object.freeze({
    severity: 'warning',
    message: 'Derived slug "{value}" violates the configured slug constraints ({reason}).',
    hint: 'Shorten or sanitize the slug segment of the filename.',
  }),
  E_INDEX_DUPLICATE_REF: Object.freeze({
    severity: 'error',
    message: 'Duplicate {scope} reference "{value}" (first seen at "{otherFile}").',
    hint: 'Disambiguate the filename or remove the redundant entry before publishing the manifest.',
  }),
  E_INDEX_MISSING_REF: Object.freeze({
    severity: 'warning',
    message: 'Missing reference "{value}" declared in "{otherFile}".',
    hint: 'Restore the referenced file or remove the dangling link from the source document.',
  }),
  E_INDEX_NEAR_DUPLICATE: Object.freeze({
    severity: 'warning',
    message: 'Near-duplicate entry "{value}" ({score} similar to "{otherFile}").',
    hint: 'Compare both entries and merge or disambiguate them; score is computed on normalized slugs.',
  }),
  E_INDEX_MANIFEST_INVALID: Object.freeze({
    severity: 'error',
    message: 'Invalid index manifest: {detail}.',
    hint: 'Regenerate the manifest with the index CLI before consuming it.',
  }),
});

export const ERROR_CODE_LIST = Object.freeze(Object.keys(ERROR_CODES));

export function isErrorCode(code) {
  return typeof code === 'string' && Object.hasOwn(ERROR_CODES, code);
}

export function interpolate(template, context = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) =>
    Object.hasOwn(context, key) && context[key] !== undefined
      ? String(context[key])
      : match,
  );
}

export function describeError(code, context = {}) {
  const meta = ERROR_CODES[code];
  if (!meta) {
    throw new RangeError(`Unknown validation error code: ${code}`);
  }
  return {
    code,
    severity: context.severity || meta.severity,
    message: interpolate(meta.message, context),
    hint: meta.hint,
  };
}
