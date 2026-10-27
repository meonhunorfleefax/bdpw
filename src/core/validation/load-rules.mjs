import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ValidationError } from '../errors/index.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_RULES_PATH = path.resolve(here, '..', '..', '..', 'config', 'validation-rules.json');
export const DEFAULT_TAXONOMY_PATH = path.resolve(here, '..', '..', '..', 'config', 'content-taxonomy.json');

function invalid(detail) {
  throw new ValidationError('E_CONFIG_INVALID', {
    filePath: DEFAULT_RULES_PATH,
    field: 'config',
    details: { detail },
  });
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    invalid(`${file}: ${err.message}`);
  }
}

const REQUIRED_SECTIONS = ['filename', 'title', 'date', 'source', 'slug', 'path', 'encoding'];
