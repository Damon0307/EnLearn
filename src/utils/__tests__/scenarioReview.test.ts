import { describe, expect, it } from 'vitest';
import { completeScenarioReview, mergeWeakResults, orderedScenes, parseScenarioReviews, sceneReviewState, weakTurnIndices } from '../scenarioReview';

describe('scenario review schedule', () => {
  it('schedules weak or targeted practice for tomorrow and prevents same-day streak inflation', () => {
    const day = '2026-12-28';
    const weak = completeScenarioReview({}, 'cafe', [true, false, true], day);
    expect(weak.cafe.nextDay).toBe('2026-12-29');
    expect(weakTurnIndices(weak.cafe, 3)).toEqual([1]);
    const merged = mergeWeakResults(weak.cafe, [1], [true], 3);
    expect(merged).toEqual([true, true, true]);
    const targeted = completeScenarioReview(weak, 'cafe', merged!, day, 'weak');
    expect(targeted.cafe).toMatchObject({ nextDay: '2026-12-29', streak: 0, mode: 'weak', attempts: 2 });
    const full = completeScenarioReview(targeted, 'cafe', [true, true, true], '2026-12-29');
    expect(full.cafe).toMatchObject({ nextDay: '2027-01-01', streak: 1 });
    const again = completeScenarioReview(full, 'cafe', [true, true, true], '2026-12-29');
    expect(again.cafe.nextDay).toBe('2027-01-01');
    expect(again.cafe.streak).toBe(1);
    const later = completeScenarioReview(again, 'cafe', [true, true, true], '2027-01-01');
    expect(later.cafe.nextDay).toBe('2027-01-08');
    expect(completeScenarioReview(later, 'cafe', [false], '2026-12-27')).toBe(later);
  });
  it('filters and recommends due, weak, unpracticed, then scheduled scenarios and handles changed turn counts', () => {
    const day = '2026-12-28';
    let records = completeScenarioReview({}, 'due', [true, false, false], '2026-12-27');
    records = completeScenarioReview(records, 'weak', [true, false, true], day);
    records = completeScenarioReview(records, 'future', [true, true, true], day);
    const scenes = ['future', 'new', 'weak', 'due'].map(id => ({ id, turns: [1,2,3] }));
    expect(orderedScenes(scenes, records, day).map(s => s.id)).toEqual(['due', 'weak', 'new', 'future']);
    expect(orderedScenes(scenes, records, day, 'due').map(s => s.id)).toEqual(['due']);
    expect(orderedScenes(scenes, records, day, 'weak').map(s => s.id)).toEqual(['due', 'weak']);
    expect(orderedScenes(scenes, records, day, 'new').map(s => s.id)).toEqual(['new']);
    expect(sceneReviewState(records.due, 4, day)).toBe('new');
    expect(mergeWeakResults(records.weak, [0], [false], 3)).toBeNull();
  });
  it('retains valid local review state, rejects corrupt and unsafe records, and ignores typed drafts', () => {
    const records = completeScenarioReview({}, 'cafe', [true, false, true], '2026-12-28');
    expect(parseScenarioReviews(JSON.stringify({ version: 1, records }))).toEqual(records);
    expect(parseScenarioReviews('invalid')).toEqual({});
    expect(parseScenarioReviews(JSON.stringify({ version: 1, records: { cafe: { ...records.cafe, draft: 'private' }, invalid: { ...records.cafe, lastDay: '2026-02-30' }, constructor: records.cafe } }))).toEqual(records);
  });
});
