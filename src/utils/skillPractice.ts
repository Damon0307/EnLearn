import type { WordEntry } from '../types/vocabulary';

export const labels = { meaning: '认词', recall: '回忆', listen: '听写', speak: '情景表达', transfer: '换场景造句' };
export type Skill = keyof typeof labels;
export const skills = Object.keys(labels) as Skill[];
type Result = { term: string; skill: Skill; at: number; attempts: number; misses: number; passed: boolean; index: number };
export type Results = Record<string, Result>;
const KEY = 'enlearn_skills_v1';
export const resultKey = (term: string, skill: Skill) => skill + ':' + term;

export function parseResults(raw: unknown): Results {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('专项能力记录格式错误');
  const results: Results = {};
  for (const [id, item] of Object.entries(raw)) {
    const r = item as Result;
    if (!r || typeof r.term !== 'string' || !r.term || !skills.includes(r.skill) ||
        id !== resultKey(r.term, r.skill) || typeof r.passed !== 'boolean' ||
        ![r.at, r.attempts, r.misses, r.index].every(n => Number.isSafeInteger(n) && n >= 0) ||
        !r.attempts || r.misses > r.attempts) throw Error('专项能力记录损坏');
    const {term, skill, at, attempts, misses, passed, index} = r;
    results[id] = {term, skill, at, attempts, misses, passed, index};
  }
  return results;
}
export function loadResults(): Results {
  try { return parseResults(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { return {}; }
}
export function saveResults(results: Results) {
  try { localStorage.setItem(KEY, JSON.stringify(results)); return true; } catch { return false; }
}
export function mergeResults(local: Results, incoming: Results) {
  const next = {...local};
  for (const [id, r] of Object.entries(incoming)) {
    if (!next[id] || next[id].at < r.at) next[id] = r;
  }
  return next;
}
export function normalizeAnswer(s: string) {
  return s.normalize('NFKC').toLowerCase().replace(/[’‘']/g, '').replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
}
export type Question = { entry: WordEntry; skill: Skill; index: number };
export function recordResult(results: Results, q: Question, passed: boolean, at = Date.now()): Results {
  const term = q.entry.normalizedTerm;
  const id = resultKey(term, q.skill);
  const old = results[id];
  return {...results, [id]: {term, skill: q.skill, at, passed, index: q.index,
    attempts: (old?.attempts ?? 0) + 1, misses: (old?.misses ?? 0) + Number(!passed)}};
}

export function plan(entries: WordEntry[], results: Results, mode: Skill | 'weak' | 'auto', limit: number) {
  const pool = entries.filter(e => e.examples.length);
  const byTerm = new Map(pool.map(e => [e.normalizedTerm, e]));
  const questions: Question[] = [];
  const used = new Set<string>();
  for (const r of Object.values(results).filter(r => !r.passed).sort((a,b) => a.at - b.at)) {
    const entry = byTerm.get(r.term);
    if (!entry || (mode !== 'weak' && mode !== 'auto' && r.skill !== mode)) continue;
    questions.push({entry, skill:r.skill, index:r.index % entry.examples.length});
    used.add(r.term);
    if (questions.length >= limit) return questions;
  }
  if (mode === 'weak') return questions;
  const oldest = (entry: WordEntry, skill: Skill) => results[resultKey(entry.normalizedTerm, skill)]?.at ?? 0;
  while (questions.length < limit) {
    const skill = mode === 'auto' ? skills[(questions.length + 2) % skills.length] : mode;
    let pick: WordEntry | undefined;
    for (const entry of pool) {
      if (used.has(entry.normalizedTerm)) continue;
      if (!pick || oldest(entry, skill) < oldest(pick, skill)) pick = entry;
      if (!oldest(entry, skill)) break;
    }
    if (!pick) break;
    const old = results[resultKey(pick.normalizedTerm, skill)];
    questions.push({entry:pick, skill, index:old ? (old.index + 1) % pick.examples.length : 0});
    used.add(pick.normalizedTerm);
  }
  return questions;
}
