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

  it('masks doubled final consonants in inflected verbs', () => {
    expect(
      makeClozeSentence('The release timeline slipped by two days due to QA.', 'slip').matched
    ).toBe(true);
    expect(
      makeClozeSentence("I'm wrapping up the LVGL animation PR this afternoon.", 'wrap up').matched
    ).toBe(true);
    expect(
      makeClozeSentence('We overcommitted on firmware deliverables this sprint.', 'overcommit').matched
    ).toBe(true);
  });

  it('masks inflected last word in multi-word noun phrases', () => {
    expect(
      makeClozeSentence('We burned down 18 story points before code freeze.', 'story point').matched
    ).toBe(true);
    expect(
      makeClozeSentence('Please resolve the merge conflicts after rebasing onto main.', 'merge conflict')
        .matched
    ).toBe(true);
    expect(
      makeClozeSentence('Profiling revealed occasional frame drops during screen transitions.', 'frame drop')
        .matched
    ).toBe(true);
  });

  it('handles hyphen/space variants, I/O notation, and separable phrasal verbs', () => {
    expect(
      makeClozeSentence('The new display driver works out of the box on STM32.', 'out-of-the-box').matched
    ).toBe(true);
    expect(
      makeClozeSentence('SPI flash asset loading is heavily I/O-bound at boot.', 'io bound').matched
    ).toBe(true);
    expect(
      makeClozeSentence("Let's take this discussion offline after standup.", 'take offline').matched
    ).toBe(true);
  });

  it('matches common irregular engineering verb forms', () => {
    expect(makeClozeSentence('We ran the stress test overnight on five dryers.', 'run').matched).toBe(
      true
    );
    expect(
      makeClozeSentence('The team brought up the new MIPI panel yesterday.', 'bring up').matched
    ).toBe(true);
  });

  it('matches 100% of built-in 1,237 seed words on at least one example sentence and >= 98% of all examples', async () => {
    const seedWords = (await import('../../data/seedWords.json')).default as Array<{
      term: string;
      examples: Array<{ en: string }>;
    }>;
    let totalExamples = 0;
    let matchedExamples = 0;
    const zeroMatchTerms: string[] = [];

    for (const w of seedWords) {
      let wordMatched = 0;
      for (const ex of w.examples) {
        totalExamples += 1;
        if (makeClozeSentence(ex.en, w.term).matched) {
          matchedExamples += 1;
          wordMatched += 1;
        }
      }
      if (wordMatched === 0) {
        zeroMatchTerms.push(w.term);
      }
    }

    expect(zeroMatchTerms).toEqual([]);
    expect(matchedExamples / totalExamples).toBeGreaterThanOrEqual(0.98);
  });
});
