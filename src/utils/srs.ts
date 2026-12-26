import type { MasteryStatus, SavedWordRecord } from '../types/vocabulary';

const DAY_MS = 24 * 60 * 60 * 1000;
const LEARNING_INTERVAL_DAYS = [1, 2, 4, 7];
const MASTERED_INTERVAL_DAYS = [7, 14, 30, 60];

export function computeNextReviewAt(
  masteryStatus: MasteryStatus,
  reviewCount: number,
  now = Date.now()
): number {
  if (masteryStatus === 'new') {
    return now;
  }
  const idx = Math.max(0, Math.min(reviewCount - 1, 3));
  const days =
    masteryStatus === 'learning'
      ? LEARNING_INTERVAL_DAYS[idx]
      : MASTERED_INTERVAL_DAYS[idx];
  return now + days * DAY_MS;
}

export function getEffectiveNextReviewAt(record: SavedWordRecord): number {
  if (typeof record.nextReviewAt === 'number' && Number.isFinite(record.nextReviewAt)) {
    return record.nextReviewAt;
  }
  if (record.masteryStatus === 'new') {
    return record.favoritedAt || record.updatedAt || 0;
  }
  const anchor = record.lastReviewedAt || record.updatedAt || record.favoritedAt || 0;
  return computeNextReviewAt(record.masteryStatus, record.reviewCount || 1, anchor);
}

export function isWordDueForReview(record: SavedWordRecord, now = Date.now()): boolean {
  return getEffectiveNextReviewAt(record) <= now;
}

export function formatDueStatusLabel(
  record: SavedWordRecord,
  now = Date.now()
): { label: string; isDue: boolean } {
  const nextAt = getEffectiveNextReviewAt(record);
  const diffMs = nextAt - now;
  if (diffMs <= 0) {
    return { label: '今日待复习', isDue: true };
  }
  const daysLeft = Math.max(1, Math.ceil(diffMs / DAY_MS));
  return { label: `${daysLeft} 天后复习`, isDue: false };
}
