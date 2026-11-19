export {
  normalizeForComparison,
  bigrams,
  similarity,
  findDuplicateRefs,
  findNearDuplicates,
  findMissingRefs,
  resolveRelativeRef,
  findDelimiterLeakage,
} from './diagnostics.mjs';
export { sortEntries, buildManifest, validateManifest } from './manifest.mjs';
export { renderCatalog } from './render.mjs';
