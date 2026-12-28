import type { WordExclusion, WordEntry, SavedWordRecord } from '../types/vocabulary';

export function mergeWordExclusions(local: WordExclusion[], incoming: unknown): WordExclusion[] {
  const map = new Map<string, WordExclusion>();
  function add(value: unknown) {
    if (!value || typeof value !== 'object') return;
    const record = value as Partial<WordExclusion>;
    if (typeof record.normalizedTerm !== 'string' || typeof record.excluded !== 'boolean' ||
      typeof record.updatedAt !== 'number' || !Number.isFinite(record.updatedAt) || record.updatedAt < 0) return;
    const normalizedTerm = record.normalizedTerm.trim().toLowerCase();
    if (!normalizedTerm) return;
    const prev = map.get(normalizedTerm);
    if (!prev || record.updatedAt > prev.updatedAt ||
      (record.updatedAt === prev.updatedAt && record.excluded && !prev.excluded)) {
      map.set(normalizedTerm, { normalizedTerm, excluded: record.excluded, updatedAt: record.updatedAt });
    }
  }
  for (const record of local) add(record);
  if (Array.isArray(incoming)) for (const record of incoming) add(record);
  return [...map.values()];
}

export function getExcludedKeys(records: WordExclusion[]): Set<string> {
  return new Set(records.filter(record => record.excluded).map(record => record.normalizedTerm));
}

export function filterLearningData(entries: WordEntry[], saved: SavedWordRecord[], excluded: ReadonlySet<string>) {
  const savedKeys = new Set(saved.map(record => record.normalizedTerm));
  // Cache-only entries can still be searched, and explicitly excluded ones
  // remain visible under 已停学 so that the decision can be reversed.
  const catalog = entries.filter(entry => entry.lookupOnly !== true || savedKeys.has(entry.normalizedTerm) || excluded.has(entry.normalizedTerm));
  return {
    catalog,
    entries: catalog.filter(entry => !excluded.has(entry.normalizedTerm)),
    saved: saved.filter(record => !excluded.has(record.normalizedTerm)),
  };
}
