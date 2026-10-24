import { describeError, interpolate, isErrorCode } from './codes.mjs';

/**
 * Structured validation failure carrying a stable error code plus file/field
 * context so callers can render precise diagnostics without string parsing.
 */
