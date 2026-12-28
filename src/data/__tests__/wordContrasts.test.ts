import { describe, expect, it } from 'vitest';
import { WORD_CONTRASTS, CONTRAST_CATEGORIES } from '../wordContrasts';
import { fillContrastSentence, isContrastAnswer, orderedChoices } from '../../utils/contrastTraining';

describe('original contrast study material', () => {
  it('contains 42 distinct practical groups, 168 selection questions and 42 transfer tasks', () => {
    expect(WORD_CONTRASTS).toHaveLength(42);
    expect(new Set(WORD_CONTRASTS.map(group => group.id)).size).toBe(42);
    expect(WORD_CONTRASTS.reduce((n, group) => n + group.questions.length, 0)).toBe(168);
    const questions = new Set<string>();
    for (const group of WORD_CONTRASTS) {
      expect(CONTRAST_CATEGORIES[group.category]).toBeTruthy();
      expect(group.id).toMatch(/^[a-z][a-z0-9-]+$/);
      expect(group.title.trim()).toBeTruthy();
      expect(group.distinction.length).toBeGreaterThan(10);
      expect(group.words.length).toBeGreaterThanOrEqual(2);
      expect(group.words.length).toBeLessThanOrEqual(4);
      expect(new Set(group.words.map(word => word.term)).size).toBe(group.words.length);
      for (const word of group.words) {
        expect(Object.values(word).every(v => v.trim().length > 0)).toBe(true);
      }
      expect(group.questions).toHaveLength(4);
      for (const q of group.questions) {
        expect(q.sentence.match(/___/g)).toHaveLength(1);
        expect(questions.has(q.sentence)).toBe(false);
        questions.add(q.sentence);
        expect(q.context.trim()).toBeTruthy();
        expect(q.why.trim()).toBeTruthy();
        expect(q.zh.trim()).toBeTruthy();
        expect(q.choices.length).toBeGreaterThanOrEqual(2);
        expect(new Set(q.choices).size).toBe(q.choices.length);
        expect(q.choices).toContain(q.answer);
        expect(new Set(q.alternatives).size).toBe(q.alternatives.length);
        expect(q.alternatives).not.toContain(q.answer);
        for (const alt of q.alternatives) expect(q.choices).toContain(alt);
        for (const c of q.choices) {
          expect(isContrastAnswer(q, c)).toBe(c === q.answer || q.alternatives.includes(c));
          expect(fillContrastSentence(q, c)).not.toContain('___');
        }
        expect(new Set(orderedChoices(q, 2))).toEqual(new Set(q.choices));
      }
      expect(Object.values(group.transfer).every(v => v.trim().length > 0)).toBe(true);
    }
  });
  it('accepts both natural wordings without falsely penalizing reasonable alternatives', () => {
    const q = WORD_CONTRASTS.find(group => group.id === 'arrive-reach-get-to')!.questions[1];
    expect(isContrastAnswer(q, 'reach')).toBe(true);
    expect(isContrastAnswer(q, 'get to')).toBe(true);
    expect(isContrastAnswer(q, 'arrive')).toBe(false);
    expect(fillContrastSentence(q,'get to')).toBe('We should get to the hotel by six.');
  });
});
