import { describe, expect, it } from 'vitest';
import { loadBuiltinSeedWords } from '../seedWords';

describe('Pre-populated 1,000+ Software Engineering Lexicon', () => {
  it('contains over 1,000 unique high-frequency engineering terms with US phonetics, usages, and >=3 workplace scenario examples', async () => {
    const words = await loadBuiltinSeedWords();
    expect(words.length).toBeGreaterThanOrEqual(1000);

    const seen = new Set<string>();
    for (const entry of words) {
      expect(entry.term.length).toBeGreaterThan(0);
      expect(entry.normalizedTerm.length).toBeGreaterThan(0);
      expect(seen.has(entry.normalizedTerm)).toBe(false);
      seen.add(entry.normalizedTerm);

      expect(entry.phonetic.length).toBeGreaterThan(0);
      expect(entry.generalMeaning.length).toBeGreaterThan(0);
      expect(entry.techMeaning.length).toBeGreaterThan(0);
      expect(entry.usages.length).toBeGreaterThanOrEqual(2);
      expect(entry.examples.length).toBeGreaterThanOrEqual(3);

      for (const ex of entry.examples) {
        expect(ex.scenario.length).toBeGreaterThan(0);
        expect(ex.en.length).toBeGreaterThan(10);
        expect(ex.zh.length).toBeGreaterThan(2);
      }
    }
  });
});
