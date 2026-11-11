import { validateManifest } from './manifest.mjs';

function escapeCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

/** Render a searchable catalog Markdown document from a manifest. */
export function renderCatalog(manifest, { maxTagRows = 200, maxDiagnostics = 100 } = {}) {
  validateManifest(manifest);
  const lines = [
    '# 内容索引目录',
    '',
    `> 共 ${manifest.summary?.total ?? manifest.entries.length} 条内容，`
      + `${manifest.summary?.tags ?? Object.keys(manifest.tagIndex || {}).length} 个标签，`
      + `${manifest.summary?.errors ?? 0} 个错误，${manifest.summary?.warnings ?? 0} 个告警。`,
    '',
    '## 分类索引',
    '',
    '| 分类 | 标签 | 条目数 |',
    '| --- | --- | ---: |',
  ];
  for (const column of manifest.summary?.columns || []) {
    lines.push(`| \`${escapeCell(column.id)}\` | ${escapeCell(column.label)} | ${column.count} |`);
  }
  lines.push('', '## 年份与时间线', '');
  for (const group of manifest.timeline?.groups || []) {
    lines.push(`### ${escapeCell(group.key)} (${group.count})`, '');
    for (const entry of group.entries) {
      lines.push(`- [${escapeCell(entry.title)}](${entry.filePath}) — \`${escapeCell(entry.slug)}\` · ${escapeCell(entry.source)} · ${escapeCell(entry.date)}`);
    }
    lines.push('');
  }

  lines.push('## 标签索引', '', '| 标签 | 条目数 | 文件 |', '| --- | ---: | --- |');
  const tagRows = Object.entries(manifest.tagIndex || {});
  for (const [tag, paths] of tagRows.slice(0, maxTagRows)) {
    const preview = paths.slice(0, 3).map((p) => `\`${escapeCell(p)}\``).join(', ');
    const more = paths.length > 3 ? ` …(+${paths.length - 3})` : '';
    lines.push(`| ${escapeCell(tag)} | ${paths.length} | ${preview}${more} |`);
  }
  if (tagRows.length > maxTagRows) {
    lines.push('', `> 标签已截断显示前 ${maxTagRows} 项，完整清单见 \`data/manifest.json\`。`);
  }

  lines.push('', '## 可检索清单', '', '| 标题 | Slug | 分类 | 年份 | 来源 | 标签 |', '| --- | --- | --- | --- | --- | --- |');
  for (const entry of manifest.entries) {
    lines.push(`| [${escapeCell(entry.title)}](${entry.filePath}) | \`${escapeCell(entry.slug)}\` `
      + `| ${escapeCell(entry.column)} | ${escapeCell(entry.year)} | ${escapeCell(entry.source)} `
      + `| ${(entry.tags || []).map(escapeCell).join(', ')} |`);
  }

  const diagnostics = manifest.diagnostics || [];
  lines.push('', '## 重复与缺失引用诊断', '');
  if (diagnostics.length === 0) {
    lines.push('未发现异常。');
  } else {
    lines.push(`| 级别 | 代码 | 文件 | 说明 |`, '| --- | --- | --- | --- |');
    for (const d of diagnostics.slice(0, maxDiagnostics)) {
      lines.push(`| ${escapeCell(d.severity)} | \`${escapeCell(d.code)}\` `
        + `| \`${escapeCell(d.filePath || 'manifest')}\` | ${escapeCell(d.message)} |`);
    }
    if (diagnostics.length > maxDiagnostics) {
      lines.push('', `> 诊断已截断显示前 ${maxDiagnostics} 项，完整结果见 \`data/manifest.json\`。`);
    }
  }
  lines.push('');
  return lines.join('\n');
}
