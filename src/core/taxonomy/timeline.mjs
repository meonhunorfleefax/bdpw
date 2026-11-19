const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Stable chronological comparator with lexical fallback. */
export function compareEntriesChronologically(a, b) {
  const dateA = DATE_KEY.test(a.date || '') ? a.date : `${a.year || ''}-99-99`;
  const dateB = DATE_KEY.test(b.date || '') ? b.date : `${b.year || ''}-99-99`;
  const byDate = dateA.localeCompare(dateB);
  if (byDate !== 0) return byDate;
  return (a.filePath || '').localeCompare(b.filePath || '', 'zh-CN');
}

/** Group entries by year bucket and sort each group chronologically. */
export function buildTimeline(entries, { groupBy = 'year' } = {}) {
  const groups = new Map();
  for (const entry of entries) {
    const key = groupBy === 'date'
      ? (DATE_KEY.test(entry.date || '') ? entry.date : entry.year)
      : (entry.year || 'undated');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  const sorted = [...groups.entries()]
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
    .map(([key, items]) => ({
      key,
      count: items.length,
      entries: items.sort(compareEntriesChronologically),
    }));
  return {
    groupBy,
    total: entries.length,
    groups: sorted,
  };
}
