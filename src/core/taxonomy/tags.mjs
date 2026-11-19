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
export function deriveTags(entry, taxonomy = resolveTaxonomy()) {
  const cfg = { ...DEFAULT_TAGS, ...(taxonomy.tags || {}) };
  const stop = new Set((cfg.stopWords || []).map((w) => String(w).toLowerCase()));
  const seen = new Set();
  const tags = [];
  const add = (raw) => {
    const token = normalizeToken(raw, cfg);
    if (token.length < cfg.minLength || token.length > cfg.maxLength) return;
    if (stop.has(token) || seen.has(token)) return;
    seen.add(token);
    tags.push(token);
  };

  if (cfg.sourceAsTag && entry.source) add(entry.source);
  if (cfg.columnAsTag && entry.columnLabel) add(entry.columnLabel);

  for (const token of splitTokens(entry.title || entry.slug)) {
    add(token);
    if (tags.length >= cfg.maxPerEntry) return tags;
  }
  return tags.slice(0, cfg.maxPerEntry);
}
