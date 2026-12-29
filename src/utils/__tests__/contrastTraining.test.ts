import { describe, expect, it } from 'vitest';
import { WORD_CONTRASTS } from '../../data/wordContrasts';
import { contrastItemCount, contrastPlan, contrastQuizScore, contrastStatus, contrastWeakIndices,
  emptyContrastState, finishContrastAttempt, isContrastBlocked, orderedContrastGroups,
  parseContrastState, setContrastPaused } from '../contrastTraining';
import { APP_THEMES, parseAppTheme } from '../theme';

const group = WORD_CONTRASTS[0];
const day = '2026-12-28';
const full = contrastPlan(group, emptyContrastState(), 'full');

describe('contrast training progress', () => {
  it('separates objective quiz answers and expression self-assessment, and retains only progress', () => {
    expect(contrastItemCount(group)).toBe(5);
    const state = finishContrastAttempt(emptyContrastState(), group, full, [true,false,true,true,false], day, 'full');
    expect(contrastQuizScore(group, state)).toEqual({ correct:3,total:4,transferConfident:false });
    expect(contrastWeakIndices(group, state)).toEqual([1,4]);
    expect(contrastPlan(group, state, 'weak')).toEqual([1,4]);
    expect(state.records[group.id].nextDay).toBe('2026-12-29');
    expect(contrastStatus(group, state, '2026-12-29')).toBe('due');
    const serialized = JSON.stringify({ version:1, ...state, draft:'not persisted' });
    expect(parseContrastState(serialized)).toEqual(state);
  });
  it('updates only weak items and schedules a full review for the next day', () => {
    const state = finishContrastAttempt(emptyContrastState(), group, full, [true,false,true,true,false], day, 'full');
    expect(finishContrastAttempt(state, group, [0], [true], day, 'weak')).toBe(state);
    const corrected = finishContrastAttempt(state, group, [1,4], [true,true], day, 'weak');
    expect(contrastQuizScore(group, corrected)).toEqual({correct:4,total:4,transferConfident:true});
    expect(contrastWeakIndices(group, corrected)).toEqual([]);
    expect(corrected.records[group.id]).toMatchObject({ nextDay:'2026-12-29',mode:'weak',streak:0 });
    const independent = finishContrastAttempt(corrected, group, full, full.map(() => true), '2026-12-29', 'full');
    expect(independent.records[group.id]).toMatchObject({ nextDay:'2027-01-01',streak:1 });
    const sameDay = finishContrastAttempt(independent, group, full, full.map(() => true), '2026-12-29', 'full');
    expect(sameDay.records[group.id]).toMatchObject({ nextDay:'2027-01-01',streak:1 });
    expect(finishContrastAttempt(independent, group, [0,1], [true,true], day, 'full')).toBe(independent);
  });
  it('honors global word exclusions and separately paused groups without deleting history', () => {
    const next = WORD_CONTRASTS[1];
    const excluded = new Set(['speak']);
    expect(isContrastBlocked(group, excluded)).toBe(true);
    expect(orderedContrastGroups([group,next], emptyContrastState(), day, excluded).map(g => g.id)).toEqual([next.id]);
    const practiced = finishContrastAttempt(emptyContrastState(), group, full, full.map(() => false), day, 'full');
    const paused = setContrastPaused(practiced, group.id, true);
    expect(orderedContrastGroups([group,next], paused, day, new Set(), 'all').map(g => g.id)).toEqual([next.id]);
    expect(orderedContrastGroups([group,next], paused, day, new Set(), 'paused').map(g => g.id)).toEqual([group.id]);
    expect(orderedContrastGroups([group,next], paused, day, excluded, 'paused')).toEqual([]);
    expect(finishContrastAttempt(paused,group,full,full.map(() => true),day,'full')).toBe(paused);
    const restored = setContrastPaused(paused, group.id, false);
    expect(restored.records).toEqual(practiced.records);
    expect(orderedContrastGroups([next,group], restored, day, new Set(), 'weak').map(g => g.id)).toEqual([group.id]);
  });
  it('places due groups before weak then new then scheduled and tolerates corrupt data', () => {
    const [due,weak,newGroup,scheduled] = WORD_CONTRASTS;
    let state = emptyContrastState();
    state = finishContrastAttempt(state,due,full,full.map(()=>false),'2026-12-27','full');
    state = finishContrastAttempt(state,weak,full,[true,true,true,true,false],day,'full');
    state = finishContrastAttempt(state,scheduled,full,full.map(()=>true),day,'full');
    expect(orderedContrastGroups([scheduled,newGroup,weak,due],state,day,new Set()).map(g=>g.id)).toEqual([due.id,weak.id,newGroup.id,scheduled.id]);
    expect(parseContrastState('broken')).toEqual(emptyContrastState());
    expect(parseContrastState(JSON.stringify({version:1,records:{bad:{lastDay:'invalid'}},paused:['a','a','constructor',3]}))).toEqual({records:{},paused:['a']});
  });
});

describe('theme compatibility', () => {
  it('keeps previous preferences and recognizes water-ink and alpine meadow dawn themes', () => {
    expect(APP_THEMES.map(t => t.value)).toEqual(['light','dark','ink','meadow']);
    expect(parseAppTheme('light')).toBe('light');
    expect(parseAppTheme('dark')).toBe('dark');
    expect(parseAppTheme('ink')).toBe('ink');
    expect(parseAppTheme('meadow')).toBe('meadow');
    expect(parseAppTheme(null)).toBe('light');
    expect(parseAppTheme('unknown')).toBe('light');
  });
});
