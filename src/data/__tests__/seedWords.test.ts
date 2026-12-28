import { describe, expect, it } from 'vitest';
import { CATEGORY_META, isEverydayCategory } from '../../types/vocabulary';
import { loadBuiltinSeedWords } from '../seedWords';

describe('Pre-populated Software Engineering, Embedded UI & Appliance Lexicon', () => {
  it('preserves professional cards, upgrades reference cards and includes at least 1000 full everyday cards without duplicates', async () => {
    const words = await loadBuiltinSeedWords();
    expect(words.length).toBeGreaterThanOrEqual(6378);

    const validCategories = new Set(Object.keys(CATEGORY_META));
    const seen = new Set<string>();
    let everydayCount = 0;
    let referenceCount = 0;
    let everydayExampleCount = 0;
    const everydaySentences = new Set<string>();
    const everydayCategories = new Set<string>();
    let embeddedUiCount = 0;
    let homeAppliancesCount = 0;

    for (const entry of words) {
      expect(entry.term.length).toBeGreaterThan(0);
      expect(entry.normalizedTerm.length).toBeGreaterThan(0);
      expect(seen.has(entry.normalizedTerm)).toBe(false);
      seen.add(entry.normalizedTerm);

      expect(validCategories.has(entry.category)).toBe(true);
      if (entry.detailLevel === 'reference') {
        referenceCount++;
        expect(entry.category.startsWith('daily-reference-')).toBe(true);
        expect(entry.phonetic.length).toBeGreaterThan(0);
        expect(entry.generalMeaning.length).toBeGreaterThan(0);
        expect(entry.examples).toHaveLength(0);
        expect(entry.usages).toHaveLength(0);
        continue;
      }
      if (isEverydayCategory(entry.category)) {
        everydayCount++;
        everydayCategories.add(entry.category);
        everydayExampleCount += entry.examples.length;
        for (const example of entry.examples) {
          expect(everydaySentences.has(example.en)).toBe(false);
          everydaySentences.add(example.en);
        }
        expect(entry.usages).toHaveLength(3);
        expect(entry.usageNote.length).toBeGreaterThan(0);
      }
      if (entry.category === 'embedded-ui') embeddedUiCount++;
      if (entry.category === 'home-appliances') homeAppliancesCount++;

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

    expect(everydayCount).toBeGreaterThanOrEqual(1000);
    expect(everydayExampleCount).toBeGreaterThanOrEqual(3000);
    expect(everydayCount + referenceCount).toBeGreaterThanOrEqual(5141);
    expect(referenceCount).toBeLessThanOrEqual(4141);
    expect(everydayCategories.size).toBe(13);
    expect(words.length - everydayCount - referenceCount).toBeGreaterThanOrEqual(1237);
    expect(embeddedUiCount).toBeGreaterThanOrEqual(120);
    expect(homeAppliancesCount).toBeGreaterThanOrEqual(90);
  });
});
