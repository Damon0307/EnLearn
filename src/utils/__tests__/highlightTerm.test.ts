import { describe, expect, it } from 'vitest';
import { makeClozeSentence } from '../highlightTerm';

describe('makeClozeSentence', () => {
  it('masks exact and inflected forms of single engineering words', () => {
    const res1 = makeClozeSentence(
      "Thanks for the review! I've addressed all your comments.",
      'address'
    );
    expect(res1.matched).toBe(true);
    expect(res1.masked).toContain('________');
    expect(res1.masked).not.toContain('addressed');
  });

  it('masks inflected multi-word engineering phrasal verbs', () => {
    const res2 = makeClozeSentence(
      'We pushed back on the scope change to protect Friday rollout.',
      'push back'
    );
    expect(res2.matched).toBe(true);
    expect(res2.masked).toBe('We ________ on the scope change to protect Friday rollout.');
  });
});
