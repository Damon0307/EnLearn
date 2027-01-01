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

// Keep legacy timestamps intact until the next actual assessment.
const RECALL_DAYS = [4, 7, 15, 30, 60, 90];
function count(value?: number) {
  return Number.isSafeInteger(value) && value! > 0 ? value! : 0;
}

export function assessRecall(previous: SavedWordRecord | undefined, status: MasteryStatus, now = Date.now()) {
  const before = count(previous?.recallStreak);
  const early = previous?.masteryStatus === 'mastered' && getEffectiveNextReviewAt(previous) > now;
  const recallStreak = status === 'mastered'
    ? Math.min(RECALL_DAYS.length, Math.max(1, before + (early ? 0 : 1))) : 0;
  const lapses = count(previous?.lapses) + Number(status === 'new');
  const nextReviewAt = now + (status === 'new' ? 600000 : status === 'learning' ? DAY_MS
    : RECALL_DAYS[recallStreak - 1] * DAY_MS);
  return { recallStreak, lapses, nextReviewAt: early && status === 'mastered'
    ? Math.min(nextReviewAt, getEffectiveNextReviewAt(previous)) : nextReviewAt };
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
  if (diffMs <= 3600000) return { label: Math.ceil(diffMs / 60000) + ' 分钟后复习', isDue: false };
  const daysLeft = Math.max(1, Math.ceil(diffMs / DAY_MS));
  return { label: `${daysLeft} 天后复习`, isDue: false };
}
