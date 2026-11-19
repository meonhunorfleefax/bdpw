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

