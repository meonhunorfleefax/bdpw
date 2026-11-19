const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Stable chronological comparator with lexical fallback. */
export function compareEntriesChronologically(a, b) {
  const dateA = DATE_KEY.test(a.date || '') ? a.date : `${a.year || ''}-99-99`;
  const dateB = DATE_KEY.test(b.date || '') ? b.date : `${b.year || ''}-99-99`;
  const byDate = dateA.localeCompare(dateB);
  if (byDate !== 0) return byDate;
  return (a.filePath || '').localeCompare(b.filePath || '', 'zh-CN');
}
