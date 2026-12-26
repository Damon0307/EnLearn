import { describe, expect, it } from 'vitest';
import { loadEmailTemplates } from '../emailTemplates';
import {
  EMAIL_CATEGORY_META,
  EMAIL_TONE_META,
  type EmailScenarioCategory,
  type EmailTone,
} from '../../types/emails';

describe('Email Playbook dataset integrity', () => {
  it('loads 24 bespoke email templates with 4 per category and exact placeholder matching', async () => {
    const templates = await loadEmailTemplates();
    expect(templates).toHaveLength(24);

    const expectedCategories = Object.keys(EMAIL_CATEGORY_META) as EmailScenarioCategory[];
    const validTones = new Set(Object.keys(EMAIL_TONE_META) as EmailTone[]);
    const catCounts = new Map<string, number>();
    const ids = new Set<string>();
    const subjects = new Set<string>();

    for (const tpl of templates) {
      expect(tpl.id.trim().length).toBeGreaterThan(0);
      expect(ids.has(tpl.id)).toBe(false);
      ids.add(tpl.id);

      const subjKey = tpl.subjectTemplate.trim().toLowerCase();
      expect(subjects.has(subjKey)).toBe(false);
      subjects.add(subjKey);

      expect(expectedCategories).toContain(tpl.category);
      catCounts.set(tpl.category, (catCounts.get(tpl.category) || 0) + 1);
      expect(validTones.has(tpl.tone)).toBe(true);

      expect(tpl.title.trim().length).toBeGreaterThan(0);
      expect(tpl.scenarioSummary.trim().length).toBeGreaterThan(0);
      expect(tpl.subjectTag.trim().length).toBeGreaterThan(0);
      expect(tpl.bodyTemplate.trim().length).toBeGreaterThan(0);
      expect(tpl.zhTranslation.trim().length).toBeGreaterThan(0);
      expect(tpl.avoidExample.trim().length).toBeGreaterThan(0);
      expect(tpl.whyItWorks.trim().length).toBeGreaterThan(0);

      expect(tpl.placeholders.length).toBeGreaterThanOrEqual(2);
      const combined = `${tpl.subjectTemplate}\n${tpl.bodyTemplate}`;
      const definedKeys = new Set<string>();
      for (const ph of tpl.placeholders) {
        expect(ph.key.trim().length).toBeGreaterThan(0);
        expect(ph.label.trim().length).toBeGreaterThan(0);
        expect(ph.defaultValue.trim().length).toBeGreaterThan(0);
        definedKeys.add(ph.key);
        expect(combined).toContain(`[${ph.key}]`);
      }

      const tokenMatches = combined.matchAll(/\[([A-Za-z0-9_]+)\]/g);
      for (const match of tokenMatches) {
        expect(definedKeys.has(match[1])).toBe(true);
      }

      expect(tpl.annotations.length).toBeGreaterThanOrEqual(2);
      for (const ann of tpl.annotations) {
        expect(ann.segment.trim().length).toBeGreaterThan(0);
        expect(ann.note.trim().length).toBeGreaterThan(0);
      }
    }

    for (const cat of expectedCategories) {
      expect(catCounts.get(cat)).toBe(4);
    }
  });
});
