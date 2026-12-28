import { describe, expect, it } from 'vitest';
import { parseCheckpoint, validTurnCheckpoint } from '../trainingResume';
const daily = {version:1,kind:'words',date:'2026-12-28',itemId:'bring',updatedAt:100};
const contrast = {version:1,kind:'contrast',id:'speak-talk-say-tell',label:'speak / talk / say / tell',mode:'full',indices:[0,1,2,3,4],answers:[{correct:false,choice:'speak'}],attempts:0,updatedAt:100};
describe('training resume', () => {
  it('only resumes daily tasks on the same local day', () => {
    expect(parseCheckpoint(JSON.stringify(daily),'words','2026-12-28')).toEqual({kind:'words',date:'2026-12-28',itemId:'bring',updatedAt:100});
    expect(parseCheckpoint(JSON.stringify(daily),'words','2026-12-29')).toBeNull();
    expect(parseCheckpoint(JSON.stringify(daily),'phrases','2026-12-28')).toBeNull();
  });
  it('validates the turn plan, review attempt version and result shape', () => {
    const p = parseCheckpoint(JSON.stringify(contrast),'contrast');
    expect(validTurnCheckpoint(p,'contrast',contrast.id,contrast.indices,0)).toBe(true);
    expect(validTurnCheckpoint(p,'contrast',contrast.id,contrast.indices,1)).toBe(false);
    expect(validTurnCheckpoint(p,'contrast','different',contrast.indices,0)).toBe(false);
    expect(validTurnCheckpoint(p,'contrast',contrast.id,[0,1,2],0)).toBe(false);
    expect(parseCheckpoint(JSON.stringify({...contrast,indices:[0,0]}),'contrast')).toBeNull();
    expect(parseCheckpoint(JSON.stringify({...contrast,answers:[{correct:'yes'}]}),'contrast')).toBeNull();
    expect(parseCheckpoint(JSON.stringify({...contrast,answers:contrast.indices.map(()=>({correct:true}))}),'contrast')).toBeNull();
  });
  it('strips free-text drafts and unrelated fields', () => {
    const p = parseCheckpoint(JSON.stringify({...contrast,kind:'scene',draft:'secret',answers:[{correct:true,draft:'secret',choice:'secret'}]}),'scene');
    expect(p && 'answers' in p && p.answers).toEqual([{correct:true}]);
    expect(JSON.stringify(p)).not.toContain('secret');
  });
});
