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
  return {
    entries: entries.filter(entry => !excluded.has(entry.normalizedTerm)),
    saved: saved.filter(record => !excluded.has(record.normalizedTerm)),
  };
}
