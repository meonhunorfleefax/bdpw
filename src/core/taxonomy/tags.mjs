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

/** Build a tag -> sorted file paths inverted index from entries. */
export function buildTagIndex(entries, taxonomy = resolveTaxonomy()) {
  const index = new Map();
  for (const entry of entries) {
    const tags = entry.tags?.length ? entry.tags : deriveTags(entry, taxonomy);
    for (const tag of tags) {
      if (!index.has(tag)) index.set(tag, []);
      index.get(tag).push(entry.filePath);
    }
  }
  for (const [tag, paths] of index) {
    index.set(tag, [...new Set(paths)].sort((a, b) => a.localeCompare(b, 'zh-CN')));
  }
  return new Map([...index].sort((a, b) =>
    a[0].localeCompare(b[0], 'zh-CN') || b[1].length - a[1].length));
}
