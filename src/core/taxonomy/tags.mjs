import { resolveTaxonomy } from './classify.mjs';

const DEFAULT_TAGS = {
  maxPerEntry: 8,
  minLength: 2,
  maxLength: 32,
  stopWords: [],
  sourceAsTag: true,
  columnAsTag: true,
  stripDigits: false,
};

function normalizeToken(token, cfg) {
  let value = String(token).trim().toLowerCase();
  if (cfg.stripDigits) value = value.replace(/\d+/g, '');
  return value.slice(0, cfg.maxLength);
}

function splitTokens(text) {
  return String(text ?? '')
    .split(/[\s,，、;；:：|｜/\\()（）\[\]【】"'!！?？\-_]+/u)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Derive ordered, unique tags for a single entry. */
