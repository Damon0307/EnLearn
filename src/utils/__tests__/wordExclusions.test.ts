import { describe, expect, it } from 'vitest';
import type { SavedWordRecord, WordEntry } from '../../types/vocabulary';
import { filterLearningData, getExcludedKeys, mergeWordExclusions } from '../wordExclusions';
import { dailyWordQueue, emptyDailyProgress } from '../dailyLearning';

const word = (key: string): WordEntry => ({
  term: key, normalizedTerm: key, phonetic: '/a/', pos: 'n.', category: 'daily-core',
  generalMeaning: key, techMeaning: key, usages: [], usageNote: '', examples: [],
});
const saved = (key: string): SavedWordRecord => ({
  term: key, normalizedTerm: key, masteryStatus: 'learning', tags: [], personalNote: 'unchanged',
  reviewCount: 1, nextReviewAt: 50, updatedAt: 1, favoritedAt: 1,
});

describe('reversible word exclusions', () => {
  it('removes both fresh and due words from every learning dataset, while retaining original data', () => {
    const entries = ['a', 'b', 'c'].map(word);
    const bookmarks = [saved('a')];
    const keys = getExcludedKeys([
      { normalizedTerm: 'a', excluded: true, updatedAt: 1 },
      { normalizedTerm: 'b', excluded: true, updatedAt: 1 },
    ]);
    const active = filterLearningData(entries, bookmarks, keys);
    expect(active.entries.map(entry => entry.term)).toEqual(['c']);
    expect(active.saved).toHaveLength(0);
    expect(dailyWordQueue(active.entries, active.saved, emptyDailyProgress('2026-12-26'), 100, 'everyday').map(entry => entry.term)).toEqual(['c']);
    expect(entries).toHaveLength(3);
    expect(bookmarks[0].personalNote).toBe('unchanged');
  });

  it('normalizes keys and preserves the newest restoration against older exclusion', () => {
    const merged = mergeWordExclusions([{ normalizedTerm: 'hello', excluded: false, updatedAt: 20 }],
      [{ normalizedTerm: ' HELLO ', excluded: true, updatedAt: 10 }, { normalizedTerm: 'Bye', excluded: true, updatedAt: 30 }]);
    expect([...getExcludedKeys(merged)]).toEqual(['bye']);
  });
});
