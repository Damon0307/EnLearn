import { describe, expect, it } from 'vitest';
import { defaultWorkspacePreferences, moveQuickEntry, parseWorkspacePreferences } from '../workspacePreferences';
describe('workspace preferences', () => {
  it('falls back without valid version', () => {
    expect(parseWorkspacePreferences('broken')).toEqual(defaultWorkspacePreferences());
    expect(parseWorkspacePreferences('{"version":2,"autoFocus":false}')).toEqual(defaultWorkspacePreferences());
  });
  it('validates preference values and retains all known shortcuts', () => {
    const p = parseWorkspacePreferences(JSON.stringify({version:1,fontSize:'large',lineSpacing:'invalid',readingWidth:'wide',autoFocus:false,shortcuts:false,quickOrder:['emails','lookup','emails','unknown'],hiddenQuick:['polish','unknown','polish']}));
    expect(p.fontSize).toBe('large');
    expect(p.lineSpacing).toBe('comfortable');
    expect(p.readingWidth).toBe('wide');
    expect(p.autoFocus).toBe(false);
    expect(p.shortcuts).toBe(false);
    expect(p.quickOrder).toEqual(['emails','lookup','contrast','extra','polish']);
    expect(p.hiddenQuick).toEqual(['polish']);
  });
  it('reorders without mutating or dropping other entries', () => {
    const order = defaultWorkspacePreferences().quickOrder;
    expect(moveQuickEntry(order,'emails',-1)).toEqual(['contrast','extra','lookup','emails','polish']);
    expect(moveQuickEntry(order,'contrast',-1)).toBe(order);
    expect(order.at(-1)).toBe('emails');
  });
});
