import { ValidationError } from '../errors/index.mjs';
import { loadRules } from './load-rules.mjs';
import { getRule } from './rules.mjs';

function contextFor(filePath, field, rules, extras = {}) {
  return {
    filePath,
    field,
    rule: field,
    contentRoot: rules.contentRoot,
    details: {},
    ...extras,
  };
}

function pushIssue(issues, err, collectAll) {
  if (!(err instanceof ValidationError)) throw err;
  issues.push(err);
  if (!collectAll) throw err;
}
