import { validateManifest } from './manifest.mjs';

function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

/** Render a searchable catalog Markdown document from a manifest. */
