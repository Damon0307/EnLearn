import type { CommunicationPattern } from '../types/phrases';
import { isEverydayCategory, type SavedWordRecord, type WordEntry } from '../types/vocabulary';
export type LearningTrack = 'everyday' | 'professional' | 'mixed';
import { isWordDueForReview } from './srs.ts';

export const DAILY_WORD_GOAL = 10;
export const DAILY_PHRASE_GOAL = 3;
const STORAGE_KEY = 'enlearn_daily_learning_v1';

export interface DailyProgress {
  date: string;
  words: string[];
  phrases: string[];
  meetings: string[];
}

export function localDay(date = new Date()): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function emptyDailyProgress(date = localDay()): DailyProgress {
  return { date, words: [], phrases: [], meetings: [] };
}

function ids(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === 'string'))] : [];
}

export function parseDailyProgress(raw: string | null, date = localDay()): DailyProgress {
  if (!raw) return emptyDailyProgress(date);
  try {
    const data = JSON.parse(raw) as Partial<DailyProgress>;
    if (data.date !== date) return emptyDailyProgress(date);
    return { date, words: ids(data.words), phrases: ids(data.phrases), meetings: ids(data.meetings) };
  } catch {
    return emptyDailyProgress(date);
  }
}

export function loadDailyProgress(date = localDay()): DailyProgress {
  try {
    return parseDailyProgress(window.localStorage.getItem(STORAGE_KEY), date);
  } catch {
    return emptyDailyProgress(date);
  }
}

export function persistDailyProgress(progress: DailyProgress): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function recordDailyCompletion(progress: DailyProgress, kind: 'words' | 'phrases' | 'meetings', id: string): DailyProgress {
  return { ...progress, [kind]: [...new Set([...progress[kind], id])] };
}

// A repeatable rotation avoids serving the same first ten new words every day.
function dayRotation<T>(items: T[], date: string): T[] {
  if (items.length < 2) return items;
  const day = Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000);
  const offset = Number.isFinite(day) ? ((day * DAILY_WORD_GOAL) % items.length + items.length) % items.length : 0;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

export function dailyWordQueue(entries: WordEntry[], saved: SavedWordRecord[], progress: DailyProgress, now = Date.now(), track: LearningTrack = 'mixed'): WordEntry[] {
  const remaining = Math.max(0, DAILY_WORD_GOAL - progress.words.length);
  const done = new Set(progress.words);
  const available = new Map(entries.map((entry) => [entry.normalizedTerm, entry]));
  const due = saved.filter((item) => isWordDueForReview(item, now) && available.has(item.normalizedTerm))
    .sort((a, b) => (a.nextReviewAt ?? a.favoritedAt) - (b.nextReviewAt ?? b.favoritedAt));
  const savedKeys = new Set(saved.map((item) => item.normalizedTerm));
  const unsaved = entries.filter((entry) => !savedKeys.has(entry.normalizedTerm));
  const detailedEveryday = dayRotation(unsaved.filter((entry) => isEverydayCategory(entry.category) && entry.detailLevel !== 'reference'), progress.date);
  const referenceEveryday = dayRotation(unsaved.filter((entry) => isEverydayCategory(entry.category) && entry.detailLevel === 'reference'), progress.date);
  const everyday: WordEntry[] = [];
  for (let i = 0; i < Math.max(detailedEveryday.length, referenceEveryday.length); i++) {
    if (detailedEveryday[i]) everyday.push(detailedEveryday[i]);
    if (referenceEveryday[i]) everyday.push(referenceEveryday[i]);
  }
  const professional = dayRotation(unsaved.filter((entry) => !isEverydayCategory(entry.category)), progress.date);
  const fresh: WordEntry[] = [];
  if (track === 'mixed') {
    // Alternate groups so neither track is starved by the size of the other.
    for (let i = 0; i < Math.max(everyday.length, professional.length); i++) {
      if (everyday[i]) fresh.push(everyday[i]);
      if (professional[i]) fresh.push(professional[i]);
    }
  } else {
    fresh.push(...(track === 'everyday' ? everyday : professional));
  }
  const candidates = [...due.map((item) => available.get(item.normalizedTerm)!), ...fresh];
  const result: WordEntry[] = [];
  for (const item of candidates) {
    if (result.length >= remaining) break;
    if (done.has(item.normalizedTerm)) continue;
    done.add(item.normalizedTerm);
    result.push(item);
  }
  return result;
}

export function dailyPhraseQueue(patterns: CommunicationPattern[], savedIds: string[], progress: DailyProgress): CommunicationPattern[] {
  const remaining = Math.max(0, DAILY_PHRASE_GOAL - progress.phrases.length);
  const done = new Set(progress.phrases);
  const favorites = new Set(savedIds);
  const selected = dayRotation(patterns, progress.date).sort((a, b) =>
    Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
  return selected.filter((item) => {
    if (done.has(item.id)) return false;
    done.add(item.id);
    return true;
  }).slice(0, remaining);
}
