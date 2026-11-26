import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(here, '..', '..');
export const TEST_CONFIG_PATH = path.join(REPO_ROOT, 'config', 'test-config.json');

export function loadTestConfig(configPath = TEST_CONFIG_PATH) {
  return JSON.parse(fs.readFileSync(configPath, 'utf8'));
}

function toPosix(value) {
  return String(value ?? '').replace(/\\/g, '/');
}

/**
 * Parse an lcov.info trace into per-source-file line/branch/function metrics.
 * Only counters without trailing `,` segments are required by lcov 1.x/2.x.
 */
