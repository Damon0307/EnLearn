import { afterEach, describe, expect, it, vi } from 'vitest';
import { assessRecall, formatDueStatusLabel } from '../srs';
import { wordLookupMatches } from '../wordLookup';
import { plan, normalizeAnswer, recordResult, saveResults } from '../skillPractice';
import { buildSyncPackage, importVocabularyData, mergeSavedRecords } from '../../services/storage';
import { persistWordPracticeHistory } from '../dailyLearning';
import { mergeReviews } from '../practiceSync';
import type { WordEntry, SavedWordRecord } from '../../types/vocabulary';

const day = 86400000;
const now = 1700000000000;
const old: SavedWordRecord = { term:'get', normalizedTerm:'get', masteryStatus:'mastered', reviewCount:8,
  recallStreak:4, nextReviewAt:now, updatedAt:now, favoritedAt:now, tags:[], personalNote:'' };
const word = (term:string) => ({ term, normalizedTerm:term, generalMeaning:'', techMeaning:'',
  examples:[{en:'A'}, {en:'B'}] } as WordEntry);

describe('adaptive recall', () => {
  it('shortens even a long-established schedule after a miss', () => {
    const missed = assessRecall(old,'new',now);
    expect(missed).toEqual({recallStreak:0, lapses:1, nextReviewAt:now+600000});
    expect(formatDueStatusLabel({...old,...missed}, now).label).toBe('10 分钟后复习');
    expect(assessRecall(old,'learning',now).nextReviewAt).toBe(now+day);
    expect(assessRecall({...old,...missed,masteryStatus:'new'},'mastered',now+600000).nextReviewAt).toBe(now+600000+4*day);
  });
  it('does not advance twice on early repeats', () => {
    const first = assessRecall(undefined,'mastered',now);
    expect(assessRecall({...old,...first},'mastered',now+100)).toEqual(first);
    expect(assessRecall({...old,...first},'mastered',now+4*day).nextReviewAt).toBe(now+11*day);
  });
  it('keeps the latest assessment even when older notes changed later', () => {
    const newer = {...old, lastReviewedAt:now, ...assessRecall(old,'new',now), masteryStatus:'new' as const};
    const merged = mergeSavedRecords(newer,{...old, updatedAt:now+1,personalNote:'mine'});
    expect(merged.nextReviewAt).toBe(newer.nextReviewAt);
    expect(merged.personalNote).toContain('mine');
  });
});
it('suggests inflections and typo corrections without overriding exact matches', () => {
  const all = ['go','went','run','take','receive','good','well','postpone'].map(word);
  const terms = (q:string) => wordLookupMatches(all,q).map(e=>e.term);
  expect(terms('went')).toEqual(['went','go']);
  expect(terms('running')).toEqual(['run']);
  expect(terms('taken')).toEqual(['take']);
  expect(terms('better')).toEqual(['good','well']);
  expect(terms('recieved')).toContain('receive');
  expect(terms('put off')).toContain('postpone');
});
it('retries missed examples and rotates after success, respecting exclusions', () => {
  const entries = [word('get'),word('run')];
  const first = plan(entries,{},'listen',1)[0];
  const miss = recordResult({}, first, false);
  expect(plan(entries,miss,'weak',1)).toEqual([first]);
  expect(plan(entries.slice(1),miss,'weak',1)).toHaveLength(0);
  const pass = recordResult(miss, first, true);
  expect(plan(entries,pass,'weak',1)).toHaveLength(0);
  expect(plan(entries.slice(0,1),pass,'listen',1)[0].index).toBe(1);
  expect(normalizeAnswer('It’s   OK!')).toBe(normalizeAnswer("it's ok."));
});
it('merges same-day scene attempts', () => {
  const scene = {lastDay:'2026-11-01', nextDay:'2026-11-02', attempts:1, results:[false], mode:'full' as const, streak:0};
  expect(mergeReviews({a:scene}, {a:{...scene,attempts:3}}).a.attempts).toBe(3);
});
afterEach(() => vi.unstubAllGlobals());
it('round-trips practice data, protects old backups and rejects corrupt replacements',async () => {
  const data = new Map<string,string>();
  const localStorage = {getItem:(k:string)=>data.get(k)??null, setItem:(k:string,v:string)=>data.set(k,v), removeItem:(k:string)=>data.delete(k)};
  vi.stubGlobal('localStorage',localStorage);
  vi.stubGlobal('window',{localStorage});
  saveResults(recordResult({}, plan([word('get')],{},'listen',1)[0],false));
  persistWordPracticeHistory({get:'2026-11-01'});
  const pkg = await buildSyncPackage();
  data.clear();
  await importVocabularyData(JSON.stringify(pkg),'replace');
  expect((await buildSyncPackage()).practice?.skills['listen:get'].misses).toBe(1);
  persistWordPracticeHistory({get:'2026-12-01'});
  await importVocabularyData(JSON.stringify(pkg),'merge');
  expect((await buildSyncPackage()).practice?.words.get).toBe('2026-12-01');
  await importVocabularyData(JSON.stringify({...pkg,practice:undefined}),'replace');
  expect((await buildSyncPackage()).practice?.words.get).toBe('2026-12-01');
  await expect(importVocabularyData(JSON.stringify({...pkg,practice:{}}),'replace')).rejects.toThrow();
  expect((await buildSyncPackage()).practice?.words.get).toBe('2026-12-01');
});
