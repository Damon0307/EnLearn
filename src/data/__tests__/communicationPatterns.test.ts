import { describe, expect, it } from 'vitest';
import { loadCommunicationPatterns } from '../communicationPatterns';
import {
  PHRASE_CATEGORY_META,
  TONE_META,
  type CommunicationTone,
  type PhraseScenarioCategory,
} from '../../types/phrases';

describe('Communication Playbook dataset integrity', () => {
  it('loads 80 bespoke communication patterns with 10 entries in each of the 8 scenario chapters', async () => {
    const patterns = await loadCommunicationPatterns();
    expect(patterns.length).toBeGreaterThanOrEqual(80);

    const expectedCategories = Object.keys(PHRASE_CATEGORY_META) as PhraseScenarioCategory[];
    const validTones = new Set(Object.keys(TONE_META) as CommunicationTone[]);
    const catCounts = new Map<string, number>();
    const ids = new Set<string>();
    const exampleSentences = new Set<string>();

    for (const item of patterns) {
      expect(item.id.trim().length).toBeGreaterThan(0);
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);

      expect(expectedCategories).toContain(item.category);
      catCounts.set(item.category, (catCounts.get(item.category) || 0) + 1);

      expect(validTones.has(item.tone)).toBe(true);
      expect(item.intent.trim().length).toBeGreaterThan(0);
      expect(item.pattern.trim().length).toBeGreaterThan(0);
      expect(item.pattern).toMatch(/\[[^\]]+\]/);
      expect(item.zhSummary.trim().length).toBeGreaterThan(0);
      expect(item.channel.trim().length).toBeGreaterThan(0);
      expect(item.avoidSaying.trim().length).toBeGreaterThan(0);
      expect(item.whyItWorks.trim().length).toBeGreaterThan(0);

      expect(item.variations.length).toBeGreaterThanOrEqual(2);
      for (const variant of item.variations) {
        expect(variant.trim().length).toBeGreaterThan(0);
      }

      expect(item.examples.length).toBeGreaterThanOrEqual(2);
      for (const ex of item.examples) {
        expect(ex.context.trim().length).toBeGreaterThan(0);
        expect(ex.en.trim().length).toBeGreaterThan(0);
        expect(ex.zh.trim().length).toBeGreaterThan(0);

        const normEn = ex.en.trim().toLowerCase();
        expect(exampleSentences.has(normEn)).toBe(false);
        exampleSentences.add(normEn);
      }
    }

    for (const cat of expectedCategories) {
      expect(catCounts.get(cat)).toBe(10);
    }
  });
});
