import { localDay } from './dailyLearning';
export type ResumeKind = 'words' | 'phrases' | 'contrast' | 'scene';
export type DailyCheckpoint = { kind: 'words' | 'phrases'; date: string; itemId: string };
export type TurnCheckpoint = {
  kind: 'contrast' | 'scene';
  id: string;
  label: string;
  mode: 'full' | 'weak';
  indices: number[];
  answers: { correct: boolean; choice?: string }[];
  attempts: number;
};
export type Checkpoint = (DailyCheckpoint | TurnCheckpoint) & { updatedAt: number };
export type ResumeInput = DailyCheckpoint | TurnCheckpoint;
const KEY = 'enlearn_resume_v1_';
const kinds: ResumeKind[] = ['words','phrases','contrast','scene'];
const validText = (x: unknown, max = 200): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;
export function parseCheckpoint(raw: string | null, kind: ResumeKind, today = localDay()): Checkpoint | null {
  try {
    const v = JSON.parse(raw ?? 'null');
    if (!v || v.version !== 1 || v.kind !== kind || !Number.isFinite(v.updatedAt) || v.updatedAt < 0) return null;
    if (kind === 'words' || kind === 'phrases') {
      if (v.date !== today || !validText(v.itemId)) return null;
      return { kind, date: v.date, itemId: v.itemId, updatedAt: v.updatedAt };
    }
    if (!validText(v.id) || !validText(v.label) || !['full','weak'].includes(v.mode) ||
        !Number.isInteger(v.attempts) || v.attempts < 0 || !Array.isArray(v.indices) ||
        !v.indices.length || v.indices.length > 50 || v.indices.some((i: unknown, p: number) =>
          typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= 50 || (p > 0 && i <= v.indices[p - 1])) ||
        !Array.isArray(v.answers) || v.answers.length >= v.indices.length ||
        !v.answers.every((a: { correct?: unknown; choice?: unknown } | null) => a && typeof a.correct === 'boolean' && (a.choice === undefined || validText(a.choice, 100)))) return null;
    return { kind, id: v.id, label: v.label, mode: v.mode, indices: v.indices,
      answers: v.answers.map((a: {correct: boolean; choice?: string}) => ({ correct: a.correct, ...(kind === 'contrast' && a.choice ? { choice: a.choice } : {}) })),
      attempts: v.attempts, updatedAt: v.updatedAt };
  } catch { return null; }
}
export function readCheckpoint(kind: ResumeKind): Checkpoint | null {
  try { return parseCheckpoint(localStorage.getItem(KEY + kind), kind); } catch { return null; }
}
export function listCheckpoints(): Checkpoint[] {
  return kinds.map(readCheckpoint).filter((value): value is Checkpoint => value !== null).sort((a,b) => b.updatedAt - a.updatedAt);
}
export function saveCheckpoint(input: ResumeInput): boolean {
  try {
    const checked = parseCheckpoint(JSON.stringify({ version: 1, ...input, updatedAt: Date.now() }), input.kind);
    if (!checked) return false;
    localStorage.setItem(KEY + input.kind, JSON.stringify({ version: 1, ...checked }));
    return true;
  } catch { return false; }
}
export function clearCheckpoint(kind: ResumeKind): boolean {
  try { localStorage.removeItem(KEY + kind); return true; } catch { return false; }
}
export function validTurnCheckpoint(checkpoint: Checkpoint | null | undefined, kind: 'contrast' | 'scene',
  id: string, indices: number[], attempts: number): checkpoint is TurnCheckpoint & { updatedAt: number } {
  return !!checkpoint && checkpoint.kind === kind && checkpoint.id === id &&
    checkpoint.attempts === attempts && checkpoint.indices.length === indices.length &&
    checkpoint.indices.every((index, i) => index === indices[i]) && checkpoint.answers.length < indices.length;
}
