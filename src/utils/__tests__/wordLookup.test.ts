import { describe, expect, it } from 'vitest';
import type { WordEntry, SavedWordRecord } from '../../types/vocabulary';
import { cleanLookupQuery, lookupKey, prepareLookupEntry, wordLookupMatches } from '../wordLookup';
import { filterLearningData } from '../wordExclusions';
import { dailyWordQueue, emptyDailyProgress } from '../dailyLearning';

const word = (term: string, meaning = term): WordEntry => ({
  term, normalizedTerm: term.toLowerCase(), phonetic:'', pos:'n.', category:'daily-core',
  generalMeaning:meaning, techMeaning:meaning, usages:[], examples:[], usageNote:'',
});
const saved = (term: string): SavedWordRecord => ({
  term, normalizedTerm: term.toLowerCase(), masteryStatus:'new', tags:[], personalNote:'',
  reviewCount:0, nextReviewAt:10, favoritedAt:10, updatedAt:10,
});
describe('local quick lookup', () => {
  it('normalizes pasted words and phrases without stripping internal punctuation', () => {
    expect(lookupKey('  “TAKE  OFF!” ')).toBe('take off');
    expect(lookupKey("DON’T")).toBe("don't");
    expect(lookupKey('C++')).toBe('c++');
    expect(cleanLookupQuery('【apple】')).toBe('apple');
  });
  it('puts exact matches ahead of prefixes, substrings and meaning matches', () => {
    const entries=[word('apple pie'),word('pineapple'),word('fruit','apple'),word('apple','苹果'),word('apples')];
    expect(wordLookupMatches(entries,'APPLE').map(x=>x.term)).toEqual(['apple','apples','apple pie','pineapple','fruit']);
    expect(wordLookupMatches(entries,'苹果').map(x=>x.term)).toEqual(['apple']);
    expect(wordLookupMatches(entries,'zzzzz')).toEqual([]);
    expect(wordLookupMatches(entries,'')).toEqual([]);
  });
  it('keeps new AI-only entries out of the training catalog until explicitly saved', () => {
    const core=word('apple'), cached=prepareLookupEntry({...word('durian'), source:'deepseek'});
    expect(cached.lookupOnly).toBe(true);
    expect(prepareLookupEntry({...core,source:'deepseek'},core).lookupOnly).toBe(false);
    expect(prepareLookupEntry(cached,cached).lookupOnly).toBe(true);
    const before=filterLearningData([core,cached],[],new Set());
    expect(before.entries.map(x=>x.term)).toEqual(['apple']);
    expect(before.catalog.map(x=>x.term)).toEqual(['apple']);
    const after=filterLearningData([core,cached],[saved('durian')],new Set());
    expect(dailyWordQueue(after.entries,after.saved,emptyDailyProgress('2026-12-28'),100,'everyday')[0].term).toBe('durian');
    const paused=filterLearningData([core,cached],[saved('durian')],new Set(['durian']));
    expect(paused.entries.map(x=>x.term)).toEqual(['apple']);
    expect(paused.catalog).toHaveLength(2);
    expect(paused.saved).toHaveLength(0);
    expect(filterLearningData([core,cached],[],new Set()).entries).toHaveLength(1);
  });
  it('prioritizes a direct Chinese translation over longer related meanings', () => {
    const entries = [...Array.from({length: 20}, (_, i) => word('related-'+i, '咖啡相关词')), word('coffee', '咖啡')];
    expect(wordLookupMatches(entries, '咖啡', 12)[0].term).toBe('coffee');
  });
  it('ranks head-segment Chinese tech meanings above incidental mentions', () => {
    const entries = [
      word('double buffering', '双缓冲机制；用于避免屏幕撕裂现象'),
      word('screen tearing', '屏幕撕裂；刷新不同步导致画面错位'),
    ];
    expect(wordLookupMatches(entries, '撕裂', 5)[0].term).toBe('screen tearing');
  });
});
