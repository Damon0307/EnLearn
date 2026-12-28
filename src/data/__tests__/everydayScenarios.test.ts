import { describe, expect, it } from 'vitest';
import { EVERYDAY_PATTERNS, EVERYDAY_SCENARIOS } from '../everydayScenarios';
import { dailyPhraseQueue, emptyDailyProgress } from '../../utils/dailyLearning';

describe('everyday speaking practice', () => {
  it('offers eighteen distinct three-turn scenes with bilingual prompts and answers, an alternative and a transfer exercise', () => {
    expect(EVERYDAY_SCENARIOS).toHaveLength(18);
    expect(new Set(EVERYDAY_SCENARIOS.map(s => s.id)).size).toBe(18);
    for (const scenario of EVERYDAY_SCENARIOS) {
      expect(scenario.category.startsWith('daily-')).toBe(true);
      expect(scenario.turns).toHaveLength(3);
      for (const turn of scenario.turns) {
        expect(Object.values(turn).every(text => typeof text === 'string' && text.trim().length > 0)).toBe(true);
        expect(turn.sample).not.toBe(turn.alternative);
      }
    }
  });
  it('provides independently usable everyday sentence patterns in the existing daily queue', () => {
    expect(EVERYDAY_PATTERNS).toHaveLength(30);
    expect(new Set(EVERYDAY_PATTERNS.map(p => p.id)).size).toBe(30);
    for (const pattern of EVERYDAY_PATTERNS) {
      expect(pattern.id.startsWith('everyday-')).toBe(true);
      expect(pattern.pattern).toBeTruthy();
      expect(pattern.examples[0]?.en).toBeTruthy();
      expect(pattern.examples[0]?.zh).toBeTruthy();
    }
    expect(dailyPhraseQueue(EVERYDAY_PATTERNS, [], emptyDailyProgress('2026-12-27'))).toHaveLength(3);
  });
});
