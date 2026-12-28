/** Only self-assessment, dates and counts are persisted; drafts stay in the session. */
export interface ScenarioReviewRecord {
  lastDay: string;
  nextDay: string;
  attempts: number;
  streak: number;
  results: boolean[];
  mode: 'full' | 'weak';
}
export type ScenarioReviews = Record<string, ScenarioReviewRecord>;
export type ScenarioFilter = 'all' | 'due' | 'weak' | 'new';
const STORAGE_KEY = 'enlearn_scenario_reviews_v1';
const INTERVALS = [3, 7, 14, 30];
const MAX_SCENARIO_TURNS = 20;

function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function addDays(day: string, days: number): string {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
function validResults(value: unknown): value is boolean[] {
  return Array.isArray(value) && value.length > 0 && value.length <= MAX_SCENARIO_TURNS &&
    value.every(item => typeof item === 'boolean');
}
function validCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function validId(id: string): boolean {
  return /^[a-z][a-z0-9-]{0,63}$/.test(id) && id !== 'constructor' && id !== 'prototype';
}

export function parseScenarioReviews(raw: string | null): ScenarioReviews {
  const result: ScenarioReviews = {};
  if (!raw) return result;
  try {
    const parsed = JSON.parse(raw) as { version?: number; records?: unknown };
    if (parsed?.version !== 1 || !parsed.records || typeof parsed.records !== 'object' || Array.isArray(parsed.records)) return result;
    for (const [id, value] of Object.entries(parsed.records)) {
      if (!validId(id) || !value || typeof value !== 'object') continue;
      const r = value as Partial<ScenarioReviewRecord>;
      if (!isDay(r.lastDay) || !isDay(r.nextDay) || r.nextDay < r.lastDay ||
          !validCount(r.attempts) || r.attempts === 0 || !validCount(r.streak) ||
          !validResults(r.results) || (r.mode !== 'full' && r.mode !== 'weak')) continue;
      result[id] = { lastDay: r.lastDay, nextDay: r.nextDay, attempts: r.attempts, streak: Math.min(r.streak, INTERVALS.length), results: [...r.results], mode: r.mode };
    }
  } catch { /* corrupt or older data should not block a learning session */ }
  return result;
}

export function loadScenarioReviews(): ScenarioReviews {
  try { return parseScenarioReviews(window.localStorage.getItem(STORAGE_KEY)); }
  catch { return {}; }
}
export function persistScenarioReviews(reviews: ScenarioReviews): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, records: reviews }));
    return true;
  } catch { return false; }
}

export function weakTurnIndices(record: ScenarioReviewRecord | undefined, turnCount: number): number[] {
  if (!record || record.results.length !== turnCount) return [];
  return record.results.flatMap((confident, index) => confident ? [] : [index]);
}

export function mergeWeakResults(record: ScenarioReviewRecord | undefined, indices: number[], answers: boolean[], turnCount: number): boolean[] | null {
  if (!record || record.results.length !== turnCount || indices.length === 0 || indices.length !== answers.length ||
      !validResults(answers) || new Set(indices).size !== indices.length ||
      indices.some(i => !Number.isInteger(i) || i < 0 || i >= turnCount || record.results[i])) return null;
  const results = [...record.results];
  indices.forEach((i, position) => { results[i] = answers[position]; });
  return results;
}

export function completeScenarioReview(reviews: ScenarioReviews, id: string, results: boolean[], day: string, mode: 'full' | 'weak' = 'full'): ScenarioReviews {
  if (!validId(id) || !validResults(results) || !isDay(day)) return reviews;
  const previous = reviews[id];
  // Don't let a device clock moving backwards overwrite a newer session.
  if (previous && isDay(previous.lastDay) && previous.lastDay > day) return reviews;
  const confident = results.every(Boolean);
  const previousStreak = previous?.streak ?? 0;
  // A targeted retry never substitutes for an independent, full-session review.
  // Likewise multiple successful full sessions on one date cannot inflate the interval.
  const streak = mode === 'full' && confident
    ? Math.min(INTERVALS.length, previous?.lastDay === day ? Math.max(1, previousStreak) : previousStreak + 1)
    : 0;
  const interval = streak ? INTERVALS[streak - 1] : 1;
  return {
    ...reviews,
    [id]: {
      lastDay: day, nextDay: addDays(day, interval), attempts: Math.min(Number.MAX_SAFE_INTEGER, (previous?.attempts ?? 0) + 1),
      streak, results: [...results], mode,
    },
  };
}

export function sceneReviewState(record: ScenarioReviewRecord | undefined, turnCount: number, day: string): 'due' | 'new' | 'scheduled' {
  if (!record || record.results.length !== turnCount) return 'new';
  return record.nextDay <= day ? 'due' : 'scheduled';
}

export function orderedScenes<T extends { id: string; turns: unknown[] }>(scenes: T[], records: ScenarioReviews, day: string, filter: ScenarioFilter = 'all'): T[] {
  const state = (scene: T) => sceneReviewState(records[scene.id], scene.turns.length, day);
  const weakCount = (scene: T) => weakTurnIndices(records[scene.id], scene.turns.length).length;
  const rank = (scene: T) => state(scene) === 'due' ? 0 : state(scene) === 'new' ? 2 : weakCount(scene) > 0 ? 1 : 3;
  return scenes.filter(scene => {
    if (filter === 'due') return state(scene) === 'due';
    if (filter === 'weak') return weakCount(scene) > 0;
    if (filter === 'new') return state(scene) === 'new';
    return true;
  }).sort((a, b) => {
    const byRank = rank(a) - rank(b);
    if (byRank !== 0) return byRank;
    const aWeak = weakCount(a), bWeak = weakCount(b);
    if (aWeak !== bWeak) return bWeak - aWeak;
    const aDate = records[a.id]?.nextDay ?? '', bDate = records[b.id]?.nextDay ?? '';
    return aDate.localeCompare(bDate);
  });
}
