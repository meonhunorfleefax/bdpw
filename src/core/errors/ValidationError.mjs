import { describeError, interpolate, isErrorCode } from './codes.mjs';

/**
 * Structured validation failure carrying a stable error code plus file/field
 * context so callers can render precise diagnostics without string parsing.
 */
export class ValidationError extends Error {
  constructor(code, context = {}) {
    if (!isErrorCode(code)) {
      throw new RangeError(`Unknown validation error code: ${code}`);
    }
    const {
      filePath = null,
      field = null,
      rule = null,
      value = undefined,
      details = {},
      cause = undefined,
      hint,
      message: overrideMessage,
      severity,
    } = context;
    const meta = describeError(code, { ...details, severity });
    const message = overrideMessage
      ? interpolate(overrideMessage, details)
      : meta.message;
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ValidationError';
    this.code = code;
    this.severity = meta.severity;
    this.filePath = filePath;
    this.field = field;
    this.rule = rule;
    this.value = value;
    this.details = { ...details };
    this.hint = hint === undefined ? meta.hint : hint;
  }

  /** Single-line diagnostic including file path and field context. */
  formatDiagnostic() {
    const location = [this.filePath, this.field].filter(Boolean).join(' :: ');
    const prefix = location ? `${location}: ` : '';
    return `${prefix}[${this.code}] ${this.message}`;
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      severity: this.severity,
      filePath: this.filePath,
      field: this.field,
      rule: this.rule,
      value: this.value,
      message: this.message,
      hint: this.hint,
      details: this.details,
    };
  }
}

export function isValidationError(value) {
  return value instanceof ValidationError;
}
