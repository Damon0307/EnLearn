import { describe, expect, it } from 'vitest';
import {
  computeNextReviewAt,
  formatDueStatusLabel,
  getEffectiveNextReviewAt,
  isWordDueForReview,
} from '../srs';
import type { SavedWordRecord } from '../../types/vocabulary';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('Lightweight SRS scheduling', () => {
  it('computes expanding intervals for new, learning, and mastered words', () => {
    const now = 1_700_000_000_000;
    expect(computeNextReviewAt('new', 0, now)).toBe(now);
    expect(computeNextReviewAt('learning', 1, now)).toBe(now + 1 * DAY_MS);
    expect(computeNextReviewAt('learning', 2, now)).toBe(now + 2 * DAY_MS);
    expect(computeNextReviewAt('learning', 4, now)).toBe(now + 7 * DAY_MS);
    expect(computeNextReviewAt('mastered', 1, now)).toBe(now + 7 * DAY_MS);
    expect(computeNextReviewAt('mastered', 2, now)).toBe(now + 14 * DAY_MS);
    expect(computeNextReviewAt('mastered', 4, now)).toBe(now + 60 * DAY_MS);
  });

  it('derives legacy due timestamps cleanly and formats human labels', () => {
    const now = 1_700_000_000_000;
    const legacyNew: SavedWordRecord = {
      normalizedTerm: 'debounce',
      term: 'debounce',
      masteryStatus: 'new',
      tags: [],
      personalNote: '',
      reviewCount: 0,
      favoritedAt: now - 5000,
      updatedAt: now - 5000,
    };
    expect(getEffectiveNextReviewAt(legacyNew)).toBe(now - 5000);
    expect(isWordDueForReview(legacyNew, now)).toBe(true);
    expect(formatDueStatusLabel(legacyNew, now)).toEqual({
      label: '今日待复习',
      isDue: true,
    });

    const scheduledFuture: SavedWordRecord = {
      ...legacyNew,
      masteryStatus: 'learning',
      reviewCount: 1,
      nextReviewAt: now + 3 * DAY_MS,
    };
    expect(isWordDueForReview(scheduledFuture, now)).toBe(false);
    expect(formatDueStatusLabel(scheduledFuture, now)).toEqual({
      label: '3 天后复习',
      isDue: false,
    });
  });
});
