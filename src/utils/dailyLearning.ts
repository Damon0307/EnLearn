import { isEverydayCategory, type SavedWordRecord, type WordEntry } from '../types/vocabulary';
export type LearningTrack = 'everyday' | 'professional' | 'mixed';
export type EverydayPriority = 'core' | 'balanced' | 'scene';
export type WordPracticeHistory = Record<string, string>;
const HISTORY_KEY = 'enlearn_word_practice_history_v1';

function validDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function parseWordPracticeHistory(raw: string | null): WordPracticeHistory {
  try {
    const data = JSON.parse(raw ?? 'null') as { version?: unknown; words?: unknown } | null;
    if (data?.version !== 1 || !data.words || typeof data.words !== 'object' || Array.isArray(data.words)) return {};
    return Object.fromEntries(Object.entries(data.words).filter(([key, value]) =>
      key.length > 0 && key.length <= 200 && validDay(value)));
  } catch { return {}; }
}

export function loadWordPracticeHistory(): WordPracticeHistory {
  try { return parseWordPracticeHistory(window.localStorage.getItem(HISTORY_KEY)); } catch { return {}; }
}

export function practicedDay(history: WordPracticeHistory, term: string): string | undefined {
  return Object.hasOwn(history, term) && validDay(history[term]) ? history[term] : undefined;
}

export function recordWordPractice(history: WordPracticeHistory, term: string, day: string): WordPracticeHistory {
  if (!term || term.length > 200 || !validDay(day) || (practicedDay(history, term) ?? '') >= day) return history;
  return { ...history, [term]: day };
}

export function persistWordPracticeHistory(history: WordPracticeHistory, replace = false): boolean {
  try {
    // Preserve newer dates or new words from another tab when possible.
    const merged = replace ? {} : loadWordPracticeHistory();
    for (const [term, day] of Object.entries(history)) {
      if (!validDay(day) || (practicedDay(merged, term) ?? '') >= day) continue;
      Object.defineProperty(merged, term, { value: day, enumerable: true, configurable: true, writable: true });
    }
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify({ version: 1, words: merged }));
    return true;
  } catch { return false; }
}

export function wordPracticeCoverage(entries: WordEntry[], history: WordPracticeHistory): { practiced: number; total: number } {
  const terms = new Set(entries.filter(entry => isEverydayCategory(entry.category) && entry.detailLevel !== 'reference').map(entry => entry.normalizedTerm));
  return { practiced: [...terms].filter(term => !!practicedDay(history, term)).length, total: terms.size };
}

import { isWordDueForReview } from './srs.ts';

export const DAILY_WORD_GOAL = 10;
export const DAILY_PHRASE_GOAL = 3;
const STORAGE_KEY = 'enlearn_daily_learning_v1';

export interface DailyProgress {
  date: string;
  words: string[];
  phrases: string[];
  meetings: string[];
  scenarios: string[];
  written?: string[];
}

export function localDay(date = new Date()): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function emptyDailyProgress(date = localDay()): DailyProgress {
  return { date, words: [], phrases: [], meetings: [], scenarios: [] };
}

function ids(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === 'string'))] : [];
}

export function parseDailyProgress(raw: string | null, date = localDay()): DailyProgress {
  if (!raw) return emptyDailyProgress(date);
  try {
    const data = JSON.parse(raw) as Partial<DailyProgress>;
    if (data.date !== date) return emptyDailyProgress(date);
    return { date, words: ids(data.words), phrases: ids(data.phrases), meetings: ids(data.meetings), scenarios: ids(data.scenarios), ...(data.written ? { written: ids(data.written) } : {}) };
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

export function recordDailyCompletion(progress: DailyProgress, kind: 'words' | 'phrases' | 'meetings' | 'scenarios' | 'written', id: string): DailyProgress {
  return { ...progress, [kind]: [...new Set([...(progress[kind] ?? []), id])] };
}

// A repeatable rotation avoids serving the same first ten new words every day.
function dayRotation<T>(items: T[], date: string): T[] {
  if (items.length < 2) return items;
  const day = Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000);
  const offset = Number.isFinite(day) ? ((day * DAILY_WORD_GOAL) % items.length + items.length) % items.length : 0;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

// Interleave independent groups starting at the next absolute task slot.
// Recomputing after each completed word must not restart at the first group.
function interleave<T>(groups: T[][], pattern: number[], offset: number): T[] {
  const positions = groups.map(() => 0);
  const result: T[] = [];
  const total = groups.reduce((sum, group) => sum + group.length, 0);
  for (let slot = 0; result.length < total; slot++) {
    const group = pattern[(slot + offset) % pattern.length];
    if (positions[group] < groups[group].length) result.push(groups[group][positions[group]++]);
  }
  return result;
}

function unpracticedFirst(entries: WordEntry[], history: WordPracticeHistory, date: string): WordEntry[] {
  return dayRotation(entries, date).sort((a, b) =>
    (practicedDay(history, a.normalizedTerm) ?? '').localeCompare(practicedDay(history, b.normalizedTerm) ?? ''));
}

export function dailyWordQueue(entries: WordEntry[], saved: SavedWordRecord[], progress: DailyProgress, now = Date.now(), track: LearningTrack = 'mixed', history: WordPracticeHistory = {}, priority: EverydayPriority = 'core'): WordEntry[] {
  const remaining = Math.max(0, DAILY_WORD_GOAL - progress.words.length);
  const done = new Set(progress.words);
  const available = new Map(entries.map(entry => [entry.normalizedTerm, entry]));
  const due = saved.filter(item => !done.has(item.normalizedTerm) && isWordDueForReview(item, now) && available.has(item.normalizedTerm))
    .sort((a, b) => (a.nextReviewAt ?? a.favoritedAt) - (b.nextReviewAt ?? b.favoritedAt));
  const savedKeys = new Set(saved.map(item => item.normalizedTerm));
  const unsaved = [...available.values()].filter(entry => !savedKeys.has(entry.normalizedTerm) && !done.has(entry.normalizedTerm));
  const detailed = unsaved.filter(entry => isEverydayCategory(entry.category) && entry.detailLevel !== 'reference');
  const references = unsaved.filter(entry => isEverydayCategory(entry.category) && entry.detailLevel === 'reference');
  const byExposure = unpracticedFirst(detailed, history, progress.date);
  const unseen = byExposure.filter(entry => !practicedDay(history, entry.normalizedTerm));
  const seen = byExposure.filter(entry => !!practicedDay(history, entry.normalizedTerm));
  const nextSlot = progress.words.length + due.length;
  const everydaySlot = track === 'mixed' ? Math.floor(nextSlot / 2) : nextSlot;
  // The priority groups are editorial learning categories, not a corpus frequency ranking.
  const newEveryday = priority === 'balanced' ? unseen : interleave([
    unseen.filter(entry => entry.category === 'daily-core'),
    unseen.filter(entry => entry.category !== 'daily-core'),
  ], priority === 'scene' ? [1, 1, 0] : [0, 0, 1], everydaySlot);
  const everyday = [...newEveryday, ...seen, ...unpracticedFirst(references, history, progress.date)];
  const professional = unpracticedFirst(unsaved.filter(entry => !isEverydayCategory(entry.category)), history, progress.date);
  const fresh = track === 'mixed' ? interleave([everyday, professional], [0, 1], nextSlot) :
    track === 'everyday' ? everyday : professional;
  const candidates = [...due.map(item => available.get(item.normalizedTerm)!), ...fresh];
  const result: WordEntry[] = [];
  for (const item of candidates) {
    if (result.length >= remaining) break;
    if (done.has(item.normalizedTerm)) continue;
    done.add(item.normalizedTerm);
    result.push(item);
  }
  return result;
}

export function dailyPhraseQueue<T extends { id: string }>(patterns: T[], savedIds: string[], progress: DailyProgress): T[] {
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
