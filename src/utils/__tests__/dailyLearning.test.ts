import { describe, expect, it } from 'vitest';
import type { WordEntry, SavedWordRecord } from '../../types/vocabulary';
import type { CommunicationPattern } from '../../types/phrases';
import { dailyWordQueue, dailyPhraseQueue, emptyDailyProgress, parseDailyProgress, recordDailyCompletion } from '../dailyLearning';

const date = '2026-12-26';
const word = (id: string): WordEntry => ({
  term: id, normalizedTerm: id, phonetic: '', pos: 'n.', category: 'project-progress', generalMeaning: id,
  techMeaning: id, usages: [], usageNote: '', examples: [],
});
const saved = (id: string, next: number): SavedWordRecord => ({
  term: id, normalizedTerm: id, masteryStatus: 'learning', tags: [], personalNote: '',
  reviewCount: 1, favoritedAt: 1, updatedAt: 1, nextReviewAt: next,
});
const phrase = (id: string): CommunicationPattern => ({
  id, category: 'standup-progress', intent: id, pattern: id, zhSummary: id, tone: 'direct',
  channel: 'meeting', avoidSaying: '', whyItWorks: '', variations: [], examples: [],
});

describe('daily learning', () => {
  it('prioritizes due words, excludes not-yet-due saved items and duplicates', () => {
    const entries = ['fresh', 'future', 'due', 'done', 'due'].map(word);
    const progress = recordDailyCompletion(emptyDailyProgress(date), 'words', 'done');
    expect(dailyWordQueue(entries, [saved('future', 200), saved('due', 50)], progress, 100).map((w) => w.term)).toEqual(['due', 'fresh']);
  });
  it('supports separate everyday and professional tracks without skipping due reviews', () => {
    const home: WordEntry = { ...word('home'), category: 'daily-home' };
    const entries = [word('engineering'), home, word('due')];
    const records = [saved('due', 50)];
    const progress = emptyDailyProgress(date);
    expect(dailyWordQueue(entries, records, progress, 100, 'everyday').map(w => w.term)).toEqual(['due', 'home']);
    expect(dailyWordQueue(entries, records, progress, 100, 'professional').map(w => w.term)).toEqual(['due', 'engineering']);
    expect(dailyWordQueue(entries, records, progress, 100, 'mixed').map(w => w.term)).toEqual(['due', 'home', 'engineering']);
  });
  it('counts each task item once and resets on the next local day', () => {
    const one = recordDailyCompletion(emptyDailyProgress(date), 'words', 'a');
    expect(recordDailyCompletion(one, 'words', 'a').words).toEqual(['a']);
    expect(parseDailyProgress(JSON.stringify(one), '2026-12-27')).toEqual(emptyDailyProgress('2026-12-27'));
  });
  it('keeps due reference reviews first, then prioritizes full everyday cards before new reference-only words', () => {
    const detailed = ['a', 'b'].map(id => ({ ...word(id), category: 'daily-home' as const }));
    const reference = ['c', 'd'].map(id => ({ ...word(id), category: 'daily-reference-basic' as const, detailLevel: 'reference' as const }));
    const result = dailyWordQueue([...reference, ...detailed], [saved('c', 10)], emptyDailyProgress(date), 100, 'everyday');
    expect(result[0].term).toBe('c');
    expect(new Set(result.slice(1, 3).map(entry => entry.term))).toEqual(new Set(['a', 'b']));
    expect(result[3].term).toBe('d');
  });
  it('preserves prior daily tasks when upgrading from old progress and records each scenario once', () => {
    const legacy = parseDailyProgress(JSON.stringify({ date, words: ['word'], phrases: ['phrase'], meetings: ['meeting'] }), date);
    expect(legacy).toEqual({ date, words: ['word'], phrases: ['phrase'], meetings: ['meeting'], scenarios: [] });
    const done = recordDailyCompletion(legacy, 'scenarios', 'restaurant');
    expect(recordDailyCompletion(done, 'scenarios', 'restaurant').scenarios).toEqual(['restaurant']);
    expect(parseDailyProgress(JSON.stringify(done), date)).toEqual(done);
  });
  it('limits new tasks based on work already completed', () => {
    let progress = emptyDailyProgress(date);
    for (let i = 0; i < 9; i++) progress = recordDailyCompletion(progress, 'words', 'done-' + i);
    expect(dailyWordQueue([word('a'), word('b')], [], progress)).toHaveLength(1);
    progress = recordDailyCompletion(progress, 'phrases', 'a');
    expect(dailyPhraseQueue(['a', 'b', 'c', 'd'].map(phrase), ['b'], progress)).toHaveLength(2);
    expect(dailyPhraseQueue(['a', 'b', 'c', 'd'].map(phrase), ['b'], progress)[0].id).toBe('b');
  });
});
