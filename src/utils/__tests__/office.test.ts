import { afterEach, it, expect, vi } from 'vitest';
import { gapPlan, readingParts, selection, threads } from '../office';
import { officeWords } from '../../data/officeWords';
import { loadBuiltinSeedWords } from '../../data/seedWords';
import { type ScenarioReviews, completeScenarioReview } from '../scenarioReview';
import { emptyDailyProgress, recordDailyCompletion, parseDailyProgress } from '../dailyLearning';
import { polishExpressionWithDeepSeek } from '../../services/deepseek';
import { wordLookupMatches } from '../wordLookup';

const today = '2027-01-01';
it('masks and restores all 60 examples including third-person verbs',()=>{
  let records:ScenarioReviews = {};
  const ids = new Set<string>();
  for (let i=0;i<12;i++) {
    for (const q of gapPlan(records,new Set(),today)) {
      expect(q.answer.length).toBeGreaterThan(0);
      expect(q.masked).toContain('_____');
      expect(q.masked.replace('_____',q.answer).toLowerCase()).toBe(q.example.en.toLowerCase());
      ids.add(q.id);
      records = completeScenarioReview(records,q.id,[true],today);
    }
  }
  expect(ids.size).toBe(60);
  expect(officeWords.length).toBe(20);
});
it('retries a miss before fresh questions and honors pauses',()=>{
  const r = completeScenarioReview({},'gap-set-2',[false],today);
  expect(gapPlan(r,new Set(),today)[0].id).toBe('gap-set-2');
  expect(gapPlan(r,new Set(['set']),today).every(q=>q.term!=='set')).toBe(true);
});
it('keeps original punctuation and uses the full dictionary',async()=>{
  const input = "We’ll re-check the file.\nLet's call back!";
  const parts = readingParts(input);
  expect(parts.join('')).toBe(input);
  expect(parts).toContain('re-check');
  expect(selection('  set  aside ')).toBe('set aside');
  const words = await loadBuiltinSeedWords();
  expect(words.length).toBe(6381);
  for (const entry of officeWords) expect(wordLookupMatches(words,entry.term)[0].examples).toHaveLength(3);
});
it('written work counts once without counting as speech or persisting drafts',()=>{
  const p = recordDailyCompletion(emptyDailyProgress(today),'written',threads[0].id);
  expect(parseDailyProgress(JSON.stringify(recordDailyCompletion(p,'written',threads[0].id)),today)).toEqual(p);
  expect(p.scenarios).toEqual([]);
  expect(p.meetings).toEqual([]);
  expect(threads.every(t=>t.turns.length===3)).toBe(true);
});
afterEach(()=>vi.unstubAllGlobals());
it('only sends the submitted draft to the writing coach and keeps ordinary polish separate',async()=>{
  const request = vi.fn(async (_url:string, _init:RequestInit)=>Response.json({result:{diagnosis:'示例',variants:[{en:'Try again.'}]}}));
  vi.stubGlobal('fetch',request);
  await polishExpressionWithDeepSeek('Try again','slack',true);
  await polishExpressionWithDeepSeek('Normal','slack');
  expect(request).toHaveBeenCalledTimes(2);
  const bodies = request.mock.calls.map(([,init])=>JSON.parse(String(init.body)));
  expect(bodies[0]).toMatchObject({writing:true,draft:'Try again'});
  expect(bodies[1].writing).toBe(false);
  expect(bodies[0]).not.toHaveProperty('article');
});
