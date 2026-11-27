import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRules } from '../../src/core/validation/index.mjs';
import { resolveTaxonomy } from '../../src/core/taxonomy/index.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const TESTS_ROOT = path.resolve(here, '..');
export const REPO_ROOT = path.resolve(TESTS_ROOT, '..');
export const FIXTURE_ROOT = path.join(TESTS_ROOT, 'fixtures');

/** Resolve a path inside tests/fixtures/ with POSIX-safe joins. */
export function fixturePath(...parts) {
  return path.join(FIXTURE_ROOT, ...parts);
}

export function readFixtureText(name) {
  return fs.readFileSync(fixturePath(name), 'utf8');
}

export function readFixtureJson(name) {
  return JSON.parse(readFixtureText(name));
}

/** Load the repository's merged validation rules. */
export function makeRules() {
  return loadRules();
}

/** Load the repository's taxonomy with optional overrides for isolated tests. */
export function makeTaxonomy(overrides = {}) {
  const config = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'config', 'content-taxonomy.json'), 'utf8'));
  return resolveTaxonomy({ ...config, ...overrides });
}

/** Construct a file descriptor understood by validateContent / buildManifest. */
export function makeInput(filePath, body = '', extra = {}) {
  return { filePath, body, ...extra };
}

/**
 * Create an isolated temporary directory for CLI/pipeline tests.
 * Call `cleanup()` in a `finally` block to remove it.
 */
export function makeTemporaryWorkspace(initialFiles = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdpw-test-'));
  const workspace = {
    dir,
    write(relativePath, content) {
      const target = path.join(dir, relativePath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content, 'utf8');
      return target;
    },
    read(relativePath) {
      return fs.readFileSync(path.join(dir, relativePath), 'utf8');
    },
    exists(relativePath) {
      return fs.existsSync(path.join(dir, relativePath));
    },
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
  for (const [relativePath, content] of Object.entries(initialFiles)) {
    workspace.write(relativePath, content);
  }
  return workspace;
}
