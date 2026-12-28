import { type ContrastGroup, type ContrastQuestion } from '../data/wordContrasts';
import { completeScenarioReview, mergeWeakResults, parseScenarioReviews, sceneReviewState, weakTurnIndices, type ScenarioReviews } from './scenarioReview';

export type ContrastMode = 'full' | 'weak';
export type ContrastFilter = 'all' | 'due' | 'weak' | 'new' | 'paused';
export interface ContrastState {
  records: ScenarioReviews;
  paused: string[];
}
const KEY = 'enlearn_contrast_training_v1';
export const emptyContrastState = (): ContrastState => ({ records: {}, paused: [] });
const validId = (v: unknown): v is string => typeof v === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(v) && v !== 'constructor' && v !== 'prototype';

export function parseContrastState(raw: string | null): ContrastState {
  if (!raw) return emptyContrastState();
  try {
    const parsed = JSON.parse(raw) as { version?: unknown; paused?: unknown } | null;
    if (parsed?.version !== 1) return emptyContrastState();
    return {
      records: parseScenarioReviews(raw),
      paused: Array.isArray(parsed.paused) ? [...new Set(parsed.paused.filter(validId))] : [],
    };
  } catch { return emptyContrastState(); }
}
export function loadContrastState(): ContrastState {
  try { return parseContrastState(window.localStorage.getItem(KEY)); }
  catch { return emptyContrastState(); }
}
export function persistContrastState(state: ContrastState): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ version: 1, records: state.records, paused: state.paused }));
    return true;
  } catch { return false; }
}

export function contrastItemCount(group: ContrastGroup): number {
  return group.questions.length + 1; // Last item is a separate, self-assessed expression task.
}
export function isContrastBlocked(group: ContrastGroup, excluded: ReadonlySet<string>): boolean {
  return group.words.some(word => excluded.has(word.term.trim().toLowerCase()));
}
export function setContrastPaused(state: ContrastState, id: string, paused: boolean): ContrastState {
  if (!validId(id) || state.paused.includes(id) === paused) return state;
  return { ...state, paused: paused ? [...state.paused, id] : state.paused.filter(item => item !== id) };
}
export function contrastWeakIndices(group: ContrastGroup, state: ContrastState): number[] {
  return weakTurnIndices(state.records[group.id], contrastItemCount(group));
}
export function contrastStatus(group: ContrastGroup, state: ContrastState, day: string): 'due' | 'new' | 'scheduled' {
  return sceneReviewState(state.records[group.id], contrastItemCount(group), day);
}
export function orderedContrastGroups(groups: ContrastGroup[], state: ContrastState, day: string, excluded: ReadonlySet<string>, filter: ContrastFilter = 'all'): ContrastGroup[] {
  const paused = new Set(state.paused);
  const status = (group: ContrastGroup) => contrastStatus(group, state, day);
  const weakness = (group: ContrastGroup) => contrastWeakIndices(group, state).length;
  const rank = (group: ContrastGroup) => status(group) === 'due' ? 0 : weakness(group) ? 1 : status(group) === 'new' ? 2 : 3;
  return groups.filter(group => {
    if (isContrastBlocked(group, excluded)) return false;
    if (filter === 'paused') return paused.has(group.id);
    if (paused.has(group.id)) return false;
    if (filter === 'due') return status(group) === 'due';
    if (filter === 'weak') return weakness(group) > 0;
    if (filter === 'new') return status(group) === 'new';
    return true;
  }).sort((a,b) => rank(a) - rank(b) || weakness(b) - weakness(a) ||
    (state.records[a.id]?.nextDay ?? '').localeCompare(state.records[b.id]?.nextDay ?? ''));
}

export function contrastPlan(group: ContrastGroup, state: ContrastState, mode: ContrastMode): number[] {
  return mode === 'weak' ? contrastWeakIndices(group, state) : Array.from({ length: contrastItemCount(group) }, (_, index) => index);
}
export function isContrastAnswer(question: ContrastQuestion, choice: string): boolean {
  return question.choices.includes(choice) && (question.answer === choice || question.alternatives.includes(choice));
}
export function fillContrastSentence(question: ContrastQuestion, choice = question.answer): string {
  return question.sentence.replace('___', choice);
}
export function orderedChoices(question: ContrastQuestion, seed: number): string[] {
  // Rotate choices deterministically by the attempt count and item position.
  // The ordering is stable while answering but changes on future attempts.
  const length = question.choices.length;
  if (!length) return [];
  const offset = ((Math.trunc(seed) % length) + length) % length;
  return [...question.choices.slice(offset), ...question.choices.slice(0, offset)];
}
export function finishContrastAttempt(state: ContrastState, group: ContrastGroup, indices: number[], outcomes: boolean[], day: string, mode: ContrastMode): ContrastState {
  if (state.paused.includes(group.id) || !indices.length || indices.length !== outcomes.length || !outcomes.every(v => typeof v === 'boolean')) return state;
  const count = contrastItemCount(group);
  let merged: boolean[] | null;
  if (mode === 'full') {
    if (indices.length !== count || indices.some((i, p) => i !== p)) return state;
    merged = outcomes;
  } else {
    merged = mergeWeakResults(state.records[group.id], indices, outcomes, count);
  }
  if (!merged) return state;
  const records = completeScenarioReview(state.records, group.id, merged, day, mode);
  return records === state.records ? state : { ...state, records };
}

export function contrastQuizScore(group: ContrastGroup, state: ContrastState): { correct: number; total: number; transferConfident: boolean } | null {
  const record = state.records[group.id];
  if (!record || record.results.length !== contrastItemCount(group)) return null;
  return { correct: record.results.slice(0, group.questions.length).filter(Boolean).length,
    total: group.questions.length, transferConfident: record.results[group.questions.length] };
}
