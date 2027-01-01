import { openDB, type IDBPDatabase } from 'idb';
import type { PolishResult } from '../types/polish';
import type { CommunicationPattern } from '../types/phrases';
import type { EmailTemplate, UserEmailProfile } from '../types/emails';
import {
  CATEGORY_META,
  type EngineeringCategory,
  type EnLearnSyncPackage,
  type MasteryStatus,
  type MergeSummary,
  type SavedWordRecord,
  type StudyStats,
  type WordEntry,
  type WordExclusion,
} from '../types/vocabulary';
import { assessRecall, computeNextReviewAt, getEffectiveNextReviewAt } from '../utils/srs';
import { importPractice, practiceSnapshot, validatePractice, type PracticeSnapshot } from '../utils/practiceSync';
import { mergeWordExclusions } from '../utils/wordExclusions';

const DB_NAME = 'enlearn_local_db';
const DB_VERSION = 1;
const SAVED_STORE = 'saved_words';
const CUSTOM_ENTRIES_STORE = 'custom_entries';

// In-memory fallback when IndexedDB is unavailable or blocked (Node Vitest / private mode)
const memorySaved = new Map<string, SavedWordRecord>();
const memoryCustom = new Map<string, WordEntry>();

let dbPromise: Promise<IDBPDatabase> | null = null;
let idbUnavailable = false;

function hasIndexedDb(): boolean {
  return !idbUnavailable && typeof indexedDB !== 'undefined';
}

export function isUsingMemoryFallback(): boolean {
  return idbUnavailable;
}

async function tryGetDb(): Promise<IDBPDatabase | null> {
  if (!hasIndexedDb()) return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(SAVED_STORE)) {
          db.createObjectStore(SAVED_STORE, { keyPath: 'normalizedTerm' });
        }
        if (!db.objectStoreNames.contains(CUSTOM_ENTRIES_STORE)) {
          db.createObjectStore(CUSTOM_ENTRIES_STORE, { keyPath: 'normalizedTerm' });
        }
      },
    });
  }
  try {
    return await dbPromise;
  } catch {
    dbPromise = null;
    idbUnavailable = true;
    return null;
  }
}

export async function getAllSavedWords(): Promise<SavedWordRecord[]> {
  const db = await tryGetDb();
  if (!db) {
    return Array.from(memorySaved.values()).sort((a, b) => b.favoritedAt - a.favoritedAt);
  }
  const all = (await db.getAll(SAVED_STORE)) as SavedWordRecord[];
  return all.sort((a, b) => b.favoritedAt - a.favoritedAt);
}

export async function getSavedWord(normalizedTerm: string): Promise<SavedWordRecord | undefined> {
  const key = normalizedTerm.trim().toLowerCase();
  const db = await tryGetDb();
  if (!db) {
    return memorySaved.get(key);
  }
  return (await db.get(SAVED_STORE, key)) as SavedWordRecord | undefined;
}

export async function saveOrUpdateWord(
  record: SavedWordRecord,
  trackChange = true
): Promise<SavedWordRecord> {
  const now = Date.now();
  const normalized: SavedWordRecord = {
    ...record,
    normalizedTerm: record.normalizedTerm.trim().toLowerCase(),
    tags: Array.from(new Set(record.tags.map((t) => t.trim()).filter(Boolean))),
    nextReviewAt:
      typeof record.nextReviewAt === 'number'
        ? record.nextReviewAt
        : computeNextReviewAt(record.masteryStatus || 'new', record.reviewCount || 0, record.favoritedAt || now),
    updatedAt: record.updatedAt || now,
  };
  const db = await tryGetDb();
  if (!db) {
    memorySaved.set(normalized.normalizedTerm, normalized);
  } else {
    await db.put(SAVED_STORE, normalized);
  }
  if (trackChange) {
    recordLocalDataChange();
  }
  return normalized;
}

/** Idempotent explicit enrollment: new words are due immediately, and
 * existing notes, tags, mastery and schedule are left untouched. */
export async function enrollWordForLearning(
  entry: Pick<WordEntry, 'term' | 'normalizedTerm'>,
  initialTags: string[] = []
): Promise<SavedWordRecord> {
  const key = entry.normalizedTerm.trim().toLowerCase();
  const now = Date.now();
  const created: SavedWordRecord = {
    normalizedTerm: key, term: entry.term, masteryStatus: 'new',
    tags: Array.from(new Set(initialTags.map(tag => tag.trim()).filter(Boolean))),
    personalNote: '', reviewCount: 0, nextReviewAt: now, favoritedAt: now, updatedAt: now,
  };
  const db = await tryGetDb();
  if (!db) {
    const existing = memorySaved.get(key);
    if (existing) return existing;
    memorySaved.set(key, created);
  } else {
    const tx = db.transaction(SAVED_STORE, 'readwrite');
    const existing = (await tx.store.get(key)) as SavedWordRecord | undefined;
    if (existing) {
      await tx.done;
      return existing;
    }
    await tx.store.put(created);
    await tx.done;
  }
  recordLocalDataChange();
  return created;
}

export async function toggleBookmarkWord(
  entry: Pick<WordEntry, 'term' | 'normalizedTerm'>,
  initialTags: string[] = []
): Promise<{ saved: boolean; record?: SavedWordRecord }> {
  const key = entry.normalizedTerm.trim().toLowerCase();
  const existing = await getSavedWord(key);
  if (existing) {
    await removeSavedWord(key);
    return { saved: false };
  }
  return { saved: true, record: await enrollWordForLearning(entry, initialTags) };
}

export async function updateWordMastery(
  normalizedTerm: string,
  masteryStatus: MasteryStatus,
  incrementReview = false
): Promise<SavedWordRecord | undefined> {
  const existing = await getSavedWord(normalizedTerm);
  if (!existing) return undefined;
  const now = Date.now();
  const nextReviewCount = incrementReview ? existing.reviewCount + 1 : existing.reviewCount;
  const updated: SavedWordRecord = {
    ...existing,
    masteryStatus,
    reviewCount: nextReviewCount,
    lastReviewedAt: incrementReview ? now : existing.lastReviewedAt,
    ...assessRecall(existing, masteryStatus, now),
    updatedAt: now,
  };
  if (incrementReview) {
    recordStudyReview(1);
  }
  return saveOrUpdateWord(updated);
}

export async function updateWordNoteAndTags(
  normalizedTerm: string,
  updates: { personalNote?: string; tags?: string[] }
): Promise<SavedWordRecord | undefined> {
  const existing = await getSavedWord(normalizedTerm);
  if (!existing) return undefined;
  const updated: SavedWordRecord = {
    ...existing,
    personalNote: updates.personalNote !== undefined ? updates.personalNote : existing.personalNote,
    tags: updates.tags !== undefined ? updates.tags : existing.tags,
    updatedAt: Date.now(),
  };
  return saveOrUpdateWord(updated);
}

export async function removeSavedWord(normalizedTerm: string, trackChange = true): Promise<void> {
  const key = normalizedTerm.trim().toLowerCase();
  const db = await tryGetDb();
  if (!db) {
    memorySaved.delete(key);
  } else {
    await db.delete(SAVED_STORE, key);
  }
  if (trackChange) {
    recordLocalDataChange();
  }
}

export async function getAllCustomEntries(): Promise<WordEntry[]> {
  const db = await tryGetDb();
  if (!db) {
    return Array.from(memoryCustom.values());
  }
  return (await db.getAll(CUSTOM_ENTRIES_STORE)) as WordEntry[];
}

export async function saveCustomEntry(entry: WordEntry, trackChange = true): Promise<WordEntry> {
  const normalized: WordEntry = {
    ...entry,
    normalizedTerm: entry.normalizedTerm.trim().toLowerCase(),
    createdAt: entry.createdAt || Date.now(),
  };
  const db = await tryGetDb();
  if (!db) {
    memoryCustom.set(normalized.normalizedTerm, normalized);
  } else {
    await db.put(CUSTOM_ENTRIES_STORE, normalized);
  }
  if (trackChange) {
    recordLocalDataChange();
  }
  return normalized;
}

const SAVED_PHRASES_STORAGE_KEY = 'enlearn_saved_phrases_v1';
const MASTERED_PHRASES_STORAGE_KEY = 'enlearn_mastered_phrases_v1';
const CUSTOM_PHRASES_STORAGE_KEY = 'enlearn_custom_phrases_v1';
const SAVED_EMAILS_STORAGE_KEY = 'enlearn_saved_emails_v1';
const CUSTOM_EMAILS_STORAGE_KEY = 'enlearn_custom_emails_v1';
const EMAIL_PROFILE_STORAGE_KEY = 'enlearn_email_profile_v1';
const SAVED_POLISHED_STORAGE_KEY = 'enlearn_saved_polished_v1';
const STUDY_STATS_STORAGE_KEY = 'enlearn_study_stats_v1';
const SYNC_META_STORAGE_KEY = 'enlearn_sync_meta_v1';
const WORD_EXCLUSIONS_KEY = 'enlearn_word_exclusions_v1';

let memorySavedPhrases: string[] = [];
let memoryMasteredPhrases: string[] = [];
let memoryCustomPhrases: CommunicationPattern[] = [];
let memorySavedEmails: string[] = [];
let memoryCustomEmails: EmailTemplate[] = [];
let memoryEmailProfile: UserEmailProfile = { senderName: '', defaultProject: '', defaultTeam: '' };
let memorySavedPolished: PolishResult[] = [];
let memoryWordExclusions: WordExclusion[] = [];
let memoryStudyStats: StudyStats = {
  todayDate: '',
  todayReviews: 0,
  streakDays: 0,
  lastStudyDate: '',
  totalReviews: 0,
};
let memorySyncMeta: SyncMeta = { lastModifiedAt: 0, lastExportedAt: 0, pendingChanges: 0 };

export interface SyncMeta {
  lastModifiedAt: number;
  lastExportedAt: number;
  pendingChanges: number;
}

function hasLocalStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getWordExclusions(): WordExclusion[] {
  if (!hasLocalStorage()) return [...memoryWordExclusions];
  try {
    return mergeWordExclusions([], JSON.parse(window.localStorage.getItem(WORD_EXCLUSIONS_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

function storeWordExclusions(records: WordExclusion[]): void {
  if (!hasLocalStorage()) {
    memoryWordExclusions = records;
  } else {
    window.localStorage.setItem(WORD_EXCLUSIONS_KEY, JSON.stringify(records));
  }
}

export function setWordExcluded(normalizedTerm: string, excluded: boolean, now = Date.now()): WordExclusion[] {
  const key = normalizedTerm.trim().toLowerCase();
  const records = getWordExclusions();
  if (!key) return records;
  const prev = records.find(record => record.normalizedTerm === key);
  // A local reversal should win even if the clock has not advanced since the last edit.
  const next = mergeWordExclusions(records, [{ normalizedTerm: key, excluded, updatedAt: Math.max(now, (prev?.updatedAt ?? 0) + 1) }]);
  storeWordExclusions(next);
  recordLocalDataChange();
  return next;
}

export function getSyncMeta(): SyncMeta {
  if (!hasLocalStorage()) {
    return { ...memorySyncMeta };
  }
  try {
    const raw = window.localStorage.getItem(SYNC_META_STORAGE_KEY);
    if (!raw) return { lastModifiedAt: 0, lastExportedAt: 0, pendingChanges: 0 };
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    return {
      lastModifiedAt: Number(parsed.lastModifiedAt) || 0,
      lastExportedAt: Number(parsed.lastExportedAt) || 0,
      pendingChanges: Number(parsed.pendingChanges) || 0,
    };
  } catch {
    return { lastModifiedAt: 0, lastExportedAt: 0, pendingChanges: 0 };
  }
}

function setSyncMeta(next: SyncMeta): SyncMeta {
  if (!hasLocalStorage()) {
    memorySyncMeta = { ...next };
    return { ...memorySyncMeta };
  }
  window.localStorage.setItem(SYNC_META_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function recordLocalDataChange(delta = 1): SyncMeta {
  const prev = getSyncMeta();
  return setSyncMeta({
    ...prev,
    lastModifiedAt: Date.now(),
    pendingChanges: Math.max(0, prev.pendingChanges + delta),
  });
}

export function markSyncExported(): SyncMeta {
  const prev = getSyncMeta();
  return setSyncMeta({
    ...prev,
    lastExportedAt: Date.now(),
    pendingChanges: 0,
  });
}

export function shouldShowSyncReminder(
  meta: SyncMeta,
  totalUserItems: number,
  now = Date.now()
): { remind: boolean; reason: string } {
  if (totalUserItems <= 0) {
    return { remind: false, reason: '' };
  }
  if (meta.pendingChanges > 0) {
    return {
      remind: true,
      reason: `有 ${meta.pendingChanges} 项本地变更尚未导出同步包，换电脑前建议一键导出备份。`,
    };
  }
  const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
  if (meta.lastExportedAt > 0 && now - meta.lastExportedAt > THREE_DAYS_MS) {
    const days = Math.floor((now - meta.lastExportedAt) / (24 * 60 * 60 * 1000));
    return {
      remind: true,
      reason: `距离上次导出同步包已过去 ${days} 天，建议定期导出备份至另一台电脑。`,
    };
  }
  return { remind: false, reason: '' };
}

export function getSavedPhraseIds(): string[] {
  if (!hasLocalStorage()) {
    return [...memorySavedPhrases];
  }
  try {
    const raw = window.localStorage.getItem(SAVED_PHRASES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((x) => String(x).trim()).filter(Boolean)));
  } catch {
    return [];
  }
}

export function setSavedPhraseIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids.map((x) => String(x).trim()).filter(Boolean)));
  if (!hasLocalStorage()) {
    memorySavedPhrases = unique;
    return [...unique];
  }
  window.localStorage.setItem(SAVED_PHRASES_STORAGE_KEY, JSON.stringify(unique));
  return unique;
}

export function toggleSavedPhraseId(id: string): { saved: boolean; ids: string[] } {
  const clean = id.trim();
  const current = getSavedPhraseIds();
  let result: { saved: boolean; ids: string[] };
  if (current.includes(clean)) {
    const next = current.filter((x) => x !== clean);
    result = { saved: false, ids: setSavedPhraseIds(next) };
  } else {
    result = { saved: true, ids: setSavedPhraseIds([...current, clean]) };
  }
  recordLocalDataChange();
  return result;
}

export function getSavedEmailIds(): string[] {
  if (!hasLocalStorage()) {
    return [...memorySavedEmails];
  }
  try {
    const raw = window.localStorage.getItem(SAVED_EMAILS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((x) => String(x).trim()).filter(Boolean)));
  } catch {
    return [];
  }
}

export function setSavedEmailIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids.map((x) => String(x).trim()).filter(Boolean)));
  if (!hasLocalStorage()) {
    memorySavedEmails = unique;
    return [...unique];
  }
  window.localStorage.setItem(SAVED_EMAILS_STORAGE_KEY, JSON.stringify(unique));
  return unique;
}

export function toggleSavedEmailId(id: string): { saved: boolean; ids: string[] } {
  const clean = id.trim();
  const current = getSavedEmailIds();
  let result: { saved: boolean; ids: string[] };
  if (current.includes(clean)) {
    const next = current.filter((x) => x !== clean);
    result = { saved: false, ids: setSavedEmailIds(next) };
  } else {
    result = { saved: true, ids: setSavedEmailIds([...current, clean]) };
  }
  recordLocalDataChange();
  return result;
}

export function getSavedPolishedItems(): PolishResult[] {
  if (!hasLocalStorage()) {
    return [...memorySavedPolished];
  }
  try {
    const raw = window.localStorage.getItem(SAVED_POLISHED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as PolishResult[]).filter(
      (item) => item && typeof item.id === 'string' && Array.isArray(item.variants)
    );
  } catch {
    return [];
  }
}

export function setSavedPolishedItems(items: PolishResult[]): PolishResult[] {
  const byId = new Map<string, PolishResult>();
  for (const item of items) {
    if (item && typeof item.id === 'string' && item.id.trim()) {
      byId.set(item.id, item);
    }
  }
  const list = Array.from(byId.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  if (!hasLocalStorage()) {
    memorySavedPolished = list;
    return [...list];
  }
  window.localStorage.setItem(SAVED_POLISHED_STORAGE_KEY, JSON.stringify(list));
  return list;
}

export function savePolishedItem(item: PolishResult): PolishResult[] {
  const current = getSavedPolishedItems();
  const next = setSavedPolishedItems([item, ...current]);
  recordLocalDataChange();
  return next;
}

export function removePolishedItem(id: string): PolishResult[] {
  const current = getSavedPolishedItems();
  const next = setSavedPolishedItems(current.filter((item) => item.id !== id));
  recordLocalDataChange();
  return next;
}

export function getMasteredPhraseIds(): string[] {
  if (!hasLocalStorage()) {
    return [...memoryMasteredPhrases];
  }
  try {
    const raw = window.localStorage.getItem(MASTERED_PHRASES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((x) => String(x).trim()).filter(Boolean)));
  } catch {
    return [];
  }
}

export function setMasteredPhraseIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids.map((x) => String(x).trim()).filter(Boolean)));
  if (!hasLocalStorage()) {
    memoryMasteredPhrases = unique;
    return [...unique];
  }
  window.localStorage.setItem(MASTERED_PHRASES_STORAGE_KEY, JSON.stringify(unique));
  return unique;
}

export function markPhraseMastered(id: string, mastered: boolean): string[] {
  const clean = id.trim();
  const current = getMasteredPhraseIds();
  const next = mastered
    ? setMasteredPhraseIds([...current, clean])
    : setMasteredPhraseIds(current.filter((x) => x !== clean));
  recordStudyReview(1);
  recordLocalDataChange();
  return next;
}

export function getCustomPhrases(): CommunicationPattern[] {
  if (!hasLocalStorage()) {
    return [...memoryCustomPhrases];
  }
  try {
    const raw = window.localStorage.getItem(CUSTOM_PHRASES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as CommunicationPattern[]).filter(
      (p) => p && typeof p.id === 'string' && typeof p.pattern === 'string'
    );
  } catch {
    return [];
  }
}

export function setCustomPhrases(items: CommunicationPattern[]): CommunicationPattern[] {
  const byId = new Map<string, CommunicationPattern>();
  for (const item of items) {
    if (item && typeof item.id === 'string' && item.id.trim()) {
      byId.set(item.id, { ...item, source: 'custom' });
    }
  }
  const list = Array.from(byId.values());
  if (!hasLocalStorage()) {
    memoryCustomPhrases = list;
    return [...list];
  }
  window.localStorage.setItem(CUSTOM_PHRASES_STORAGE_KEY, JSON.stringify(list));
  return list;
}

export function saveCustomPhrase(item: CommunicationPattern): CommunicationPattern[] {
  const current = getCustomPhrases();
  const next = setCustomPhrases([{ ...item, source: 'custom' }, ...current]);
  recordLocalDataChange();
  return next;
}

export function removeCustomPhrase(id: string): CommunicationPattern[] {
  const current = getCustomPhrases();
  const next = setCustomPhrases(current.filter((p) => p.id !== id));
  recordLocalDataChange();
  return next;
}

export function getCustomEmails(): EmailTemplate[] {
  if (!hasLocalStorage()) {
    return [...memoryCustomEmails];
  }
  try {
    const raw = window.localStorage.getItem(CUSTOM_EMAILS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as EmailTemplate[]).filter(
      (e) => e && typeof e.id === 'string' && typeof e.bodyTemplate === 'string'
    );
  } catch {
    return [];
  }
}

export function setCustomEmails(items: EmailTemplate[]): EmailTemplate[] {
  const byId = new Map<string, EmailTemplate>();
  for (const item of items) {
    if (item && typeof item.id === 'string' && item.id.trim()) {
      byId.set(item.id, { ...item, source: 'custom' });
    }
  }
  const list = Array.from(byId.values());
  if (!hasLocalStorage()) {
    memoryCustomEmails = list;
    return [...list];
  }
  window.localStorage.setItem(CUSTOM_EMAILS_STORAGE_KEY, JSON.stringify(list));
  return list;
}

export function saveCustomEmail(item: EmailTemplate): EmailTemplate[] {
  const current = getCustomEmails();
  const next = setCustomEmails([{ ...item, source: 'custom' }, ...current]);
  recordLocalDataChange();
  return next;
}

export function removeCustomEmail(id: string): EmailTemplate[] {
  const current = getCustomEmails();
  const next = setCustomEmails(current.filter((e) => e.id !== id));
  recordLocalDataChange();
  return next;
}

export function getEmailProfile(): UserEmailProfile {
  if (!hasLocalStorage()) {
    return { ...memoryEmailProfile };
  }
  try {
    const raw = window.localStorage.getItem(EMAIL_PROFILE_STORAGE_KEY);
    if (!raw) return { senderName: '', defaultProject: '', defaultTeam: '' };
    const parsed = JSON.parse(raw) as Partial<UserEmailProfile>;
    return {
      senderName: String(parsed.senderName || ''),
      defaultProject: String(parsed.defaultProject || ''),
      defaultTeam: String(parsed.defaultTeam || ''),
    };
  } catch {
    return { senderName: '', defaultProject: '', defaultTeam: '' };
  }
}

export function saveEmailProfile(profile: UserEmailProfile, trackChange = true): UserEmailProfile {
  const clean: UserEmailProfile = {
    senderName: (profile.senderName || '').trim(),
    defaultProject: (profile.defaultProject || '').trim(),
    defaultTeam: (profile.defaultTeam || '').trim(),
  };
  if (!hasLocalStorage()) {
    memoryEmailProfile = clean;
  } else {
    window.localStorage.setItem(EMAIL_PROFILE_STORAGE_KEY, JSON.stringify(clean));
  }
  if (trackChange) {
    recordLocalDataChange();
  }
  return clean;
}

function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getStudyStats(now = new Date()): StudyStats {
  const today = getLocalDateKey(now);
  let raw: Partial<StudyStats> = memoryStudyStats;
  if (hasLocalStorage()) {
    try {
      const str = window.localStorage.getItem(STUDY_STATS_STORAGE_KEY);
      raw = str ? (JSON.parse(str) as Partial<StudyStats>) : {};
    } catch {
      raw = {};
    }
  }
  const todayReviews = raw.todayDate === today ? Number(raw.todayReviews) || 0 : 0;
  return {
    todayDate: today,
    todayReviews,
    streakDays: Number(raw.streakDays) || 0,
    lastStudyDate: String(raw.lastStudyDate || ''),
    totalReviews: Number(raw.totalReviews) || 0,
  };
}

function setStudyStats(next: StudyStats): StudyStats {
  if (!hasLocalStorage()) {
    memoryStudyStats = { ...next };
    return { ...memoryStudyStats };
  }
  window.localStorage.setItem(STUDY_STATS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function recordStudyReview(count = 1, now = new Date()): StudyStats {
  const prev = getStudyStats(now);
  const today = getLocalDateKey(now);
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateKey(yesterdayDate);

  let streakDays = prev.streakDays;
  if (prev.lastStudyDate === today) {
    streakDays = Math.max(1, prev.streakDays);
  } else if (prev.lastStudyDate === yesterday) {
    streakDays = prev.streakDays + 1;
  } else {
    streakDays = 1;
  }

  return setStudyStats({
    todayDate: today,
    todayReviews: prev.todayReviews + count,
    streakDays,
    lastStudyDate: today,
    totalReviews: prev.totalReviews + count,
  });
}

export async function clearAllLocalData(): Promise<void> {
  memorySavedPhrases = [];
  memoryMasteredPhrases = [];
  memoryCustomPhrases = [];
  memorySavedEmails = [];
  memoryCustomEmails = [];
  memoryEmailProfile = { senderName: '', defaultProject: '', defaultTeam: '' };
  memorySavedPolished = [];
  memoryWordExclusions = [];
  memoryStudyStats = {
    todayDate: '',
    todayReviews: 0,
    streakDays: 0,
    lastStudyDate: '',
    totalReviews: 0,
  };
  memorySyncMeta = { lastModifiedAt: 0, lastExportedAt: 0, pendingChanges: 0 };
  if (hasLocalStorage()) {
    window.localStorage.removeItem(SAVED_PHRASES_STORAGE_KEY);
    window.localStorage.removeItem(MASTERED_PHRASES_STORAGE_KEY);
    window.localStorage.removeItem(CUSTOM_PHRASES_STORAGE_KEY);
    window.localStorage.removeItem(SAVED_EMAILS_STORAGE_KEY);
    window.localStorage.removeItem(CUSTOM_EMAILS_STORAGE_KEY);
    window.localStorage.removeItem(EMAIL_PROFILE_STORAGE_KEY);
    window.localStorage.removeItem(SAVED_POLISHED_STORAGE_KEY);
    window.localStorage.removeItem(STUDY_STATS_STORAGE_KEY);
    window.localStorage.removeItem(SYNC_META_STORAGE_KEY);
    window.localStorage.removeItem(WORD_EXCLUSIONS_KEY);
  }
  const db = await tryGetDb();
  if (!db) {
    memorySaved.clear();
    memoryCustom.clear();
    return;
  }
  await Promise.all([db.clear(SAVED_STORE), db.clear(CUSTOM_ENTRIES_STORE)]);
}

function mergePersonalNotes(localNote: string, incomingNote: string, incomingIsNewer: boolean): string {
  const a = (localNote || '').trim();
  const b = (incomingNote || '').trim();
  if (!a) return b;
  if (!b) return a;
  if (a === b) return a;
  if (a.includes(b)) return a;
  if (b.includes(a)) return b;
  return incomingIsNewer ? `${b}\n---\n${a}` : `${a}\n---\n${b}`;
}

export function mergeSavedRecords(local: SavedWordRecord, incoming: SavedWordRecord): SavedWordRecord {
  const incomingIsNewer = (incoming.updatedAt || 0) >= (local.updatedAt || 0);
  const review = (incoming.lastReviewedAt ?? 0) === (local.lastReviewedAt ?? 0)
    ? (incomingIsNewer ? incoming : local)
    : (incoming.lastReviewedAt ?? 0) > (local.lastReviewedAt ?? 0) ? incoming : local;
  const mergedTags = Array.from(new Set([...(local.tags || []), ...(incoming.tags || [])]));
  return {
    normalizedTerm: local.normalizedTerm,
    term: incomingIsNewer ? incoming.term || local.term : local.term,
    masteryStatus: review.masteryStatus,
    recallStreak: review.recallStreak,
    lapses: Math.max(local.lapses || 0, incoming.lapses || 0),
    tags: mergedTags,
    personalNote: mergePersonalNotes(local.personalNote, incoming.personalNote, incomingIsNewer),
    reviewCount: Math.max(local.reviewCount || 0, incoming.reviewCount || 0),
    lastReviewedAt: Math.max(local.lastReviewedAt || 0, incoming.lastReviewedAt || 0) || undefined,
    nextReviewAt: getEffectiveNextReviewAt(review),
    favoritedAt: Math.min(local.favoritedAt || Date.now(), incoming.favoritedAt || Date.now()),
    updatedAt: Math.max(local.updatedAt || Date.now(), incoming.updatedAt || Date.now()),
  };
}

export async function buildSyncPackage(deviceLabel = 'Local Computer'): Promise<EnLearnSyncPackage> {
  const [savedWords, customEntries] = await Promise.all([getAllSavedWords(), getAllCustomEntries()]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    deviceLabel,
    savedWords,
    customEntries,
    savedPhraseIds: getSavedPhraseIds(),
    masteredPhraseIds: getMasteredPhraseIds(),
    savedEmailIds: getSavedEmailIds(),
    savedPolishedItems: getSavedPolishedItems(),
    practice: practiceSnapshot(),
    wordExclusions: getWordExclusions(),
    customPhrases: getCustomPhrases(),
    customEmails: getCustomEmails(),
    emailProfile: getEmailProfile(),
    studyStats: getStudyStats(),
  };
}

export interface ImportOptions {
  autoBookmarkRichEntries?: boolean;
  skipExistingEntries?: boolean;
}

const VALID_CATEGORY_IDS = new Set(Object.keys(CATEGORY_META) as EngineeringCategory[]);

function isRichEntryCandidate(obj: Record<string, unknown>): boolean {
  return (
    'techMeaning' in obj ||
    'examples' in obj ||
    'generalMeaning' in obj ||
    'usages' in obj ||
    'phonetic' in obj
  );
}

function validateRichWordEntry(
  obj: Record<string, unknown>,
  index: number,
  existingSentences?: Set<string>
): WordEntry {
  const term = typeof obj.term === 'string' ? obj.term.trim() : '';
  const label = term ? `「${term}」` : `第 ${index + 1} 条`;
  const missing: string[] = [];

  if (!term) missing.push('term（英文词条）');

  const phonetic = typeof obj.phonetic === 'string' ? obj.phonetic.trim() : '';
  if (!phonetic || !phonetic.startsWith('/')) {
    missing.push('phonetic（须以 / 开头的标准美式 IPA 音标）');
  }

  const pos = typeof obj.pos === 'string' ? obj.pos.trim() : '';
  if (!pos) missing.push('pos（词性，如 n. / v. / adj.）');

  const generalMeaning = typeof obj.generalMeaning === 'string' ? obj.generalMeaning.trim() : '';
  if (!generalMeaning) missing.push('generalMeaning（通用中文释义）');

  const techMeaning = typeof obj.techMeaning === 'string' ? obj.techMeaning.trim() : '';
  if (!techMeaning) missing.push('techMeaning（场景专属释义；日常词可填写常用含义）');

  const rawUsages = Array.isArray(obj.usages)
    ? obj.usages.map((u) => (typeof u === 'string' ? u.trim() : '')).filter(Boolean)
    : [];
  if (rawUsages.length < 3) {
    missing.push(`usages（至少 3 条高频工程搭配，当前 ${rawUsages.length} 条）`);
  }

  const usageNote = typeof obj.usageNote === 'string' ? obj.usageNote.trim() : '';
  if (!usageNote) {
    missing.push('usageNote（语域/语气或工程使用提示）');
  }

  const rawExamples = Array.isArray(obj.examples) ? obj.examples : [];
  const validExamples: Array<{ scenario: string; en: string; zh: string }> = [];
  for (const item of rawExamples) {
    if (!item || typeof item !== 'object') continue;
    const ex = item as Record<string, unknown>;
    const scenario = typeof ex.scenario === 'string' ? ex.scenario.trim() : '';
    const en = typeof ex.en === 'string' ? ex.en.trim() : '';
    const zh = typeof ex.zh === 'string' ? ex.zh.trim() : '';
    if (!scenario || en.length <= 10 || zh.length <= 2) continue;
    if (existingSentences && existingSentences.has(en.toLowerCase())) {
      missing.push(`examples 中存在重复英文例句 "${en.slice(0, 48)}..."`);
      continue;
    }
    validExamples.push({ scenario, en, zh });
  }

  if (validExamples.length < 3) {
    missing.push(
      `examples（至少 3 条完整场景例句，均须含 scenario、en > 10 字符且 zh > 2 字符，当前有效 ${validExamples.length} 条）`
    );
  }

  let category: EngineeringCategory = 'cross-team-comms';
  if (typeof obj.category === 'string' && obj.category.trim()) {
    const candidate = obj.category.trim() as EngineeringCategory;
    if (!VALID_CATEGORY_IDS.has(candidate)) {
      missing.push(
        `category（无效分类 "${candidate}"，可选值：${Array.from(VALID_CATEGORY_IDS).join(' / ')}）`
      );
    } else {
      category = candidate;
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `词条 ${label} 不符合完整导入规范，缺失或无效字段：${missing.join('；')}。请参考 docs/VOCAB_IMPORT_SPEC.md 补充后再导入。`
    );
  }

  if (existingSentences) {
    for (const ex of validExamples) {
      existingSentences.add(ex.en.toLowerCase());
    }
  }

  const normalizedTerm = (
    typeof obj.normalizedTerm === 'string' && obj.normalizedTerm.trim()
      ? obj.normalizedTerm.trim()
      : term
  ).toLowerCase();

  return {
    term,
    normalizedTerm,
    phonetic,
    pos,
    category,
    generalMeaning,
    techMeaning,
    usages: rawUsages,
    usageNote,
    pronunciationAlert:
      typeof obj.pronunciationAlert === 'string' && obj.pronunciationAlert.trim()
        ? obj.pronunciationAlert.trim()
        : undefined,
    examples: validExamples,
    audioUrl:
      typeof obj.audioUrl === 'string' && obj.audioUrl.trim() ? obj.audioUrl.trim() : undefined,
    source: 'custom',
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : Date.now(),
  };
}

function sanitizeSyncCustomEntry(raw: Partial<WordEntry>): WordEntry | null {
  const term = typeof raw.term === 'string' ? raw.term.trim() : '';
  if (!term) return null;
  const candidateCat =
    typeof raw.category === 'string' && VALID_CATEGORY_IDS.has(raw.category as EngineeringCategory)
      ? (raw.category as EngineeringCategory)
      : 'cross-team-comms';
  const examples = Array.isArray(raw.examples)
    ? raw.examples
        .filter((e) => e && typeof e.en === 'string' && e.en.trim())
        .map((e) => ({
          scenario: String(e.scenario || '跨国异步沟通 (Slack & Email)').trim(),
          en: String(e.en).trim(),
          zh: String(e.zh || '').trim(),
        }))
    : [];
  const usages = Array.isArray(raw.usages)
    ? raw.usages.map((u) => String(u || '').trim()).filter(Boolean)
    : [];
  return {
    term,
    normalizedTerm: (raw.normalizedTerm || term).trim().toLowerCase(),
    phonetic: String(raw.phonetic || '').trim(),
    pos: String(raw.pos || 'n.').trim(),
    category: candidateCat,
    generalMeaning: String(raw.generalMeaning || '').trim(),
    techMeaning: String(raw.techMeaning || raw.generalMeaning || '').trim(),
    usages,
    usageNote: String(raw.usageNote || '').trim(),
    pronunciationAlert: raw.pronunciationAlert ? String(raw.pronunciationAlert).trim() : undefined,
    examples,
    audioUrl: raw.audioUrl ? String(raw.audioUrl).trim() : undefined,
    source: raw.source === 'deepseek' ? 'deepseek' : 'custom',
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    detailLevel: raw.detailLevel === 'reference' ? 'reference' : undefined,
    lookupOnly: raw.lookupOnly === true ? true : undefined,
  };
}

export async function importVocabularyData(
  rawText: string,
  mode: 'merge' | 'replace' = 'merge',
  builtinLookup?: Map<string, WordEntry>,
  options?: ImportOptions
): Promise<MergeSummary> {
  const autoBookmarkRichEntries = options?.autoBookmarkRichEntries ?? true;
  const skipExistingEntries = options?.skipExistingEntries ?? false;
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('导入文件内容为空。');
  }

  let incomingSaved: SavedWordRecord[] = [];
  let incomingCustom: WordEntry[] = [];
  let incomingPhraseIds: string[] = [];
  let incomingMasteredPhraseIds: string[] = [];
  let incomingEmailIds: string[] = [];
  let incomingPolished: PolishResult[] = [];
  let practice: PracticeSnapshot | undefined;
  let incomingWordExclusions: WordExclusion[] = [];
  let incomingCustomPhrases: CommunicationPattern[] = [];
  let incomingCustomEmails: EmailTemplate[] = [];
  let incomingEmailProfile: UserEmailProfile | null = null;
  let incomingStudyStats: StudyStats | null = null;
  let recognizedSyncObject = false;
  let skippedDuplicates = 0;
  const now = Date.now();

  const existingSentences = new Set<string>();
  if (builtinLookup) {
    for (const entry of builtinLookup.values()) {
      for (const ex of entry.examples || []) {
        if (ex.en) existingSentences.add(ex.en.trim().toLowerCase());
      }
    }
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('JSON 格式解析失败，请确认导入的是有效的 .json 同步包或词表文件。');
    }

    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        throw new Error('导入的 JSON 数组为空，未执行任何修改。');
      }
      const seenBatchKeys = new Set<string>();
      for (let i = 0; i < parsed.length; i++) {
        const item = parsed[i];
        if (typeof item === 'string' && item.trim()) {
          const term = item.trim();
          const norm = term.toLowerCase();
          const matched = builtinLookup?.get(norm);
          incomingSaved.push({
            normalizedTerm: norm,
            term: matched?.term || term,
            masteryStatus: 'new',
            tags: ['批量导入'],
            personalNote: '',
            reviewCount: 0,
            favoritedAt: now,
            updatedAt: now,
          });
        } else if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          if (isRichEntryCandidate(obj)) {
            const rawTerm = typeof obj.term === 'string' ? obj.term.trim() : '';
            const rawNorm = (
              typeof obj.normalizedTerm === 'string' && obj.normalizedTerm.trim()
                ? obj.normalizedTerm.trim()
                : rawTerm
            ).toLowerCase();
            if (
              rawNorm &&
              (seenBatchKeys.has(rawNorm) || (skipExistingEntries && builtinLookup?.has(rawNorm)))
            ) {
              skippedDuplicates++;
              continue;
            }
            const validated = validateRichWordEntry(obj, i, existingSentences);
            seenBatchKeys.add(validated.normalizedTerm);
            incomingCustom.push(validated);
            if (autoBookmarkRichEntries) {
              incomingSaved.push({
                normalizedTerm: validated.normalizedTerm,
                term: validated.term,
                masteryStatus:
                  obj.masteryStatus === 'learning' || obj.masteryStatus === 'mastered'
                    ? obj.masteryStatus
                    : 'new',
                tags: Array.isArray(obj.tags)
                  ? obj.tags.map(String)
                  : [CATEGORY_META[validated.category]?.label || '批量导入'],
                personalNote: typeof obj.personalNote === 'string' ? obj.personalNote : '',
                reviewCount: typeof obj.reviewCount === 'number' ? obj.reviewCount : 0,
                favoritedAt: typeof obj.favoritedAt === 'number' ? obj.favoritedAt : now,
                updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : now,
              });
            }
          } else if ('term' in obj) {
            const term = String(obj.term || '').trim();
            if (!term) continue;
            const norm = term.toLowerCase();
            incomingSaved.push({
              normalizedTerm: norm,
              term,
              masteryStatus:
                obj.masteryStatus === 'learning' || obj.masteryStatus === 'mastered'
                  ? obj.masteryStatus
                  : 'new',
              tags: Array.isArray(obj.tags) ? obj.tags.map(String) : ['批量导入'],
              personalNote: typeof obj.personalNote === 'string' ? obj.personalNote : '',
              reviewCount: typeof obj.reviewCount === 'number' ? obj.reviewCount : 0,
              favoritedAt: typeof obj.favoritedAt === 'number' ? obj.favoritedAt : now,
              updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : now,
            });
          } else {
            throw new Error(
              `JSON 数组第 ${i + 1} 项缺少 term 字段。导入完整词条请参考 docs/VOCAB_IMPORT_SPEC.md。`
            );
          }
        }
      }
    } else if (parsed && typeof parsed === 'object') {
      const pkg = parsed as Partial<EnLearnSyncPackage>;
      const knownKeys = [
        'savedWords',
        'customEntries',
        'savedPhraseIds',
        'masteredPhraseIds',
        'savedEmailIds',
        'savedPolishedItems',
        'wordExclusions',
        'customPhrases',
        'customEmails',
        'emailProfile',
        'studyStats',
      ];
      recognizedSyncObject = knownKeys.some((k) => k in pkg);
      if (!recognizedSyncObject) {
        throw new Error('无法识别该 JSON 文件结构：既不是 EnLearn 同步包，也不是词条数组。');
      }
      if (Array.isArray(pkg.savedWords)) {
        incomingSaved = pkg.savedWords.filter((w) => w && typeof w.term === 'string');
      }
      if (Array.isArray(pkg.customEntries)) {
        incomingCustom = pkg.customEntries
          .map((e) => (e && typeof e === 'object' ? sanitizeSyncCustomEntry(e) : null))
          .filter((e): e is WordEntry => Boolean(e));
      }
      if (Array.isArray(pkg.savedPhraseIds)) {
        incomingPhraseIds = pkg.savedPhraseIds
          .map((id) => String(id).trim())
          .filter(Boolean);
      }
      if (Array.isArray(pkg.masteredPhraseIds)) {
        incomingMasteredPhraseIds = pkg.masteredPhraseIds
          .map((id) => String(id).trim())
          .filter(Boolean);
      }
      if (Array.isArray(pkg.savedEmailIds)) {
        incomingEmailIds = pkg.savedEmailIds
          .map((id) => String(id).trim())
          .filter(Boolean);
      }
      if (Array.isArray(pkg.savedPolishedItems)) {
        incomingPolished = pkg.savedPolishedItems.filter(
          (item) => item && typeof item.id === 'string' && Array.isArray(item.variants)
        );
      }
      if (pkg.practice !== undefined) practice = validatePractice(pkg.practice);
      incomingWordExclusions = mergeWordExclusions([], pkg.wordExclusions);
      if (Array.isArray(pkg.customPhrases)) {
        incomingCustomPhrases = pkg.customPhrases.filter(
          (p) => p && typeof p.id === 'string' && typeof p.pattern === 'string'
        );
      }
      if (Array.isArray(pkg.customEmails)) {
        incomingCustomEmails = pkg.customEmails.filter(
          (e) => e && typeof e.id === 'string' && typeof e.bodyTemplate === 'string'
        );
      }
      if (pkg.emailProfile && typeof pkg.emailProfile === 'object') {
        incomingEmailProfile = {
          senderName: String(pkg.emailProfile.senderName || ''),
          defaultProject: String(pkg.emailProfile.defaultProject || ''),
          defaultTeam: String(pkg.emailProfile.defaultTeam || ''),
        };
      }
      if (pkg.studyStats && typeof pkg.studyStats === 'object') {
        incomingStudyStats = pkg.studyStats;
      }
    }
  } else {
    // Plain text newline / comma separated list of terms
    const lines = trimmed
      .split(/[\r\n,;\t]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const term of lines) {
      const norm = term.toLowerCase();
      const matched = builtinLookup?.get(norm);
      incomingSaved.push({
        normalizedTerm: norm,
        term: matched?.term || term,
        masteryStatus: 'new',
        tags: ['文本导入'],
        personalNote: '',
        reviewCount: 0,
        favoritedAt: now,
        updatedAt: now,
      });
    }
  }

  if (mode === 'replace') {
    const hasAnyIncoming =
      recognizedSyncObject ||
      incomingSaved.length > 0 ||
      incomingCustom.length > 0 ||
      incomingPhraseIds.length > 0 ||
      incomingEmailIds.length > 0 ||
      incomingPolished.length > 0 ||
      incomingWordExclusions.length > 0 ||
      incomingCustomPhrases.length > 0 ||
      incomingCustomEmails.length > 0;
    if (!hasAnyIncoming) {
      throw new Error('导入文件未包含可恢复的数据，已取消全量覆盖以保护本机数据。');
    }
    await clearAllLocalData();
  }

  const [existingSavedList, existingCustomList] = await Promise.all([
    getAllSavedWords(),
    getAllCustomEntries(),
  ]);
  const existingSavedMap = new Map(existingSavedList.map((r) => [r.normalizedTerm, r]));
  const existingCustomMap = new Map(existingCustomList.map((e) => [e.normalizedTerm, e]));

  let addedCustomEntries = 0;
  const skippedKeys = new Set<string>();
  for (const entry of incomingCustom) {
    const key = (entry.normalizedTerm || entry.term).trim().toLowerCase();
    if (!key) continue;
    const prevCustom = existingCustomMap.get(key);
    const builtin = builtinLookup?.get(key);
    const existsInBuiltin = Boolean(builtin && builtin.detailLevel !== 'reference');

    if (skipExistingEntries && (prevCustom || existsInBuiltin)) {
      skippedDuplicates++;
      skippedKeys.add(key);
      continue;
    }

    if (!prevCustom || (entry.createdAt || 0) >= (prevCustom.createdAt || 0)) {
      await saveCustomEntry({ ...entry, normalizedTerm: key }, false);
      if (!prevCustom) addedCustomEntries++;
    }
  }

  let addedSaved = 0;
  let updatedSaved = 0;

  for (const inc of incomingSaved) {
    const key = (inc.normalizedTerm || inc.term).trim().toLowerCase();
    if (!key || skippedKeys.has(key)) continue;
    const normalizedIncoming: SavedWordRecord = {
      ...inc,
      normalizedTerm: key,
      tags: Array.isArray(inc.tags) ? inc.tags : [],
      personalNote: inc.personalNote || '',
      masteryStatus: inc.masteryStatus || 'new',
      reviewCount: inc.reviewCount || 0,
      favoritedAt: inc.favoritedAt || now,
      updatedAt: inc.updatedAt || now,
    };
    const prev = existingSavedMap.get(key);
    if (!prev) {
      await saveOrUpdateWord(normalizedIncoming, false);
      existingSavedMap.set(key, normalizedIncoming);
      addedSaved++;
    } else {
      const merged = mergeSavedRecords(prev, normalizedIncoming);
      await saveOrUpdateWord(merged, false);
      existingSavedMap.set(key, merged);
      updatedSaved++;
    }
  }

  let addedPhrases = 0;
  if (incomingPhraseIds.length > 0) {
    const existingPhraseSet = new Set(getSavedPhraseIds());
    for (const pid of incomingPhraseIds) {
      if (!existingPhraseSet.has(pid)) {
        existingPhraseSet.add(pid);
        addedPhrases++;
      }
    }
    setSavedPhraseIds(Array.from(existingPhraseSet));
  }

  if (incomingMasteredPhraseIds.length > 0) {
    const existingMastered = new Set(getMasteredPhraseIds());
    for (const pid of incomingMasteredPhraseIds) {
      existingMastered.add(pid);
    }
    setMasteredPhraseIds(Array.from(existingMastered));
  }

  let addedEmails = 0;
  if (incomingEmailIds.length > 0) {
    const existingEmailSet = new Set(getSavedEmailIds());
    for (const eid of incomingEmailIds) {
      if (!existingEmailSet.has(eid)) {
        existingEmailSet.add(eid);
        addedEmails++;
      }
    }
    setSavedEmailIds(Array.from(existingEmailSet));
  }

  let addedPolished = 0;
  if (incomingPolished.length > 0) {
    const existingPolished = getSavedPolishedItems();
    const byId = new Map(existingPolished.map((item) => [item.id, item]));
    for (const item of incomingPolished) {
      if (!byId.has(item.id)) {
        addedPolished++;
      }
      byId.set(item.id, item);
    }
    setSavedPolishedItems(Array.from(byId.values()));
  }

  const previousExclusions = getWordExclusions();
  const mergedExclusions = mergeWordExclusions(previousExclusions, incomingWordExclusions);
  const previousByKey = new Map(previousExclusions.map((record) => [record.normalizedTerm, record]));
  const updatedWordExclusions = mergedExclusions.filter((record) => {
    const previous = previousByKey.get(record.normalizedTerm);
    return (
      !previous ||
      previous.updatedAt !== record.updatedAt ||
      previous.excluded !== record.excluded
    );
  }).length;
  if (updatedWordExclusions) storeWordExclusions(mergedExclusions);

  let addedCustomPhrases = 0;
  if (incomingCustomPhrases.length > 0) {
    const existingCP = getCustomPhrases();
    const byId = new Map(existingCP.map((p) => [p.id, p]));
    for (const p of incomingCustomPhrases) {
      if (!byId.has(p.id)) addedCustomPhrases++;
      byId.set(p.id, { ...p, source: 'custom' });
    }
    setCustomPhrases(Array.from(byId.values()));
  }

  let addedCustomEmails = 0;
  if (incomingCustomEmails.length > 0) {
    const existingCE = getCustomEmails();
    const byId = new Map(existingCE.map((e) => [e.id, e]));
    for (const e of incomingCustomEmails) {
      if (!byId.has(e.id)) addedCustomEmails++;
      byId.set(e.id, { ...e, source: 'custom' });
    }
    setCustomEmails(Array.from(byId.values()));
  }

  if (incomingEmailProfile) {
    const currentProf = getEmailProfile();
    saveEmailProfile(
      {
        senderName: incomingEmailProfile.senderName || currentProf.senderName,
        defaultProject: incomingEmailProfile.defaultProject || currentProf.defaultProject,
        defaultTeam: incomingEmailProfile.defaultTeam || currentProf.defaultTeam,
      },
      false
    );
  }

  if (practice && hasLocalStorage()) importPractice(practice, mode === 'replace');
  if (incomingStudyStats) {
    const currentStats = getStudyStats();
    const sameToday = incomingStudyStats.todayDate === currentStats.todayDate;
    setStudyStats({
      todayDate: currentStats.todayDate,
      todayReviews: sameToday
        ? Math.max(currentStats.todayReviews, Number(incomingStudyStats.todayReviews) || 0)
        : currentStats.todayReviews,
      streakDays: Math.max(currentStats.streakDays, Number(incomingStudyStats.streakDays) || 0),
      lastStudyDate:
        (incomingStudyStats.lastStudyDate || '') > currentStats.lastStudyDate
          ? incomingStudyStats.lastStudyDate
          : currentStats.lastStudyDate,
      totalReviews: Math.max(
        currentStats.totalReviews,
        Number(incomingStudyStats.totalReviews) || 0
      ),
    });
  }

  const prevMeta = getSyncMeta();
  setSyncMeta({
    lastModifiedAt: prevMeta.lastModifiedAt,
    lastExportedAt: Math.max(prevMeta.lastExportedAt, Date.now()),
    pendingChanges: 0,
  });

  const finalSaved = await getAllSavedWords();
  return {
    addedSaved,
    updatedSaved,
    addedCustomEntries,
    skippedDuplicates,
    addedPhrases,
    addedEmails,
    addedPolished,
    updatedWordExclusions,
    addedCustomPhrases,
    addedCustomEmails,
    totalSavedAfter: finalSaved.length,
  };
}

export function formatExistingWordsTxt(allEntries: WordEntry[]): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const sortedTerms = Array.from(
    new Set(allEntries.map((e) => (e.normalizedTerm || e.term).trim().toLowerCase()))
  ).sort();

  const byCategory = new Map<EngineeringCategory, WordEntry[]>();
  for (const entry of allEntries) {
    const list = byCategory.get(entry.category) ?? [];
    list.push(entry);
    byCategory.set(entry.category, list);
  }

  const lines: string[] = [
    `# EnLearn 已有全量词目清单（增量导入防重参考）`,
    `# 导出日期: ${dateStr}`,
    `# 词条总数: ${sortedTerms.length}`,
    ``,
    `## 一、按字母顺序排列的全量词目（可直接粘贴给 AI 做去重）`,
    ...sortedTerms,
    ``,
    `## 二、按专题分类汇总`,
  ];

  for (const catId of Object.keys(CATEGORY_META) as EngineeringCategory[]) {
    const items = byCategory.get(catId) ?? [];
    lines.push(``);
    lines.push(`### ${CATEGORY_META[catId].label} (${catId}) — ${items.length} 词`);
    const names = items
      .map((e) => e.term)
      .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    lines.push(names.join(', '));
  }

  return lines.join('\n') + '\n';
}

export function formatExistingWordsJson(allEntries: WordEntry[]): string {
  const categories: Record<string, number> = {};
  for (const catId of Object.keys(CATEGORY_META) as EngineeringCategory[]) {
    categories[catId] = 0;
  }
  const terms = [...allEntries]
    .sort((a, b) => a.normalizedTerm.localeCompare(b.normalizedTerm))
    .map((e) => {
      categories[e.category] = (categories[e.category] || 0) + 1;
      return {
        term: e.term,
        normalizedTerm: e.normalizedTerm,
        category: e.category,
        pos: e.pos,
        techMeaning: e.techMeaning,
        ...(e.detailLevel ? { detailLevel: e.detailLevel } : {}),
      };
    });

  return JSON.stringify(
    {
      totalCount: terms.length,
      generatedAt: new Date().toISOString(),
      categories,
      terms,
    },
    null,
    2
  );
}

export function getRichImportTemplateJson(): string {
  const template: WordEntry[] = [
    {
      term: 'example term',
      normalizedTerm: 'example term',
      phonetic: '/ɪɡˈzæmpəl tɜːrm/',
      pos: 'n.',
      category: 'home-appliances',
      generalMeaning: '简明的通用中文含义',
      techMeaning: '在嵌入式 UI、智能家电或软件开发协作中的具体含义（必填）',
      usages: [
        'common collocation 1 (高频搭配 1 中文解释)',
        'common collocation 2 (高频搭配 2 中文解释)',
        'common collocation 3 (高频搭配 3 中文解释)',
      ],
      usageNote: '语域/语气提示、发音注意或跨部门沟通避坑建议',
      pronunciationAlert: '（可选）若为中国工程师易读错词，在此填写美音提示',
      examples: [
        {
          scenario: '项目进度与站会 (Standup & Progress)',
          en: 'Replace this with a realistic standup update sentence using the example term naturally.',
          zh: '替换为真实的站会进度汇报中文翻译。',
        },
        {
          scenario: '代码评审与技术讨论 (Code Review & Tech)',
          en: 'Replace this with a realistic PR review or firmware discussion using the example term.',
          zh: '替换为真实的代码评审或技术讨论中文翻译。',
        },
        {
          scenario: '跨国异步沟通 (Slack & Email)',
          en: 'Replace this with a realistic cross-team Slack or email message using the example term.',
          zh: '替换为真实的跨国异步沟通中文翻译。',
        },
      ],
    },
  ];
  return JSON.stringify(template, null, 2);
}

export interface HandbookExportExtras {
  savedPhrases?: CommunicationPattern[];
  savedEmails?: EmailTemplate[];
  savedPolished?: PolishResult[];
}

export function formatMarkdownHandbook(
  savedWords: SavedWordRecord[],
  dictionaryMap: Map<string, WordEntry>,
  extras?: HandbookExportExtras
): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const savedPhrases = extras?.savedPhrases ?? [];
  const savedEmails = extras?.savedEmails ?? [];
  const savedPolished = extras?.savedPolished ?? [];

  const summaryBits = [`**${savedWords.length}** 个收藏生词`];
  if (savedPhrases.length > 0) summaryBits.push(`**${savedPhrases.length}** 条沟通句式`);
  if (savedEmails.length > 0) summaryBits.push(`**${savedEmails.length}** 封邮件模板`);
  if (savedPolished.length > 0) summaryBits.push(`**${savedPolished.length}** 条 AI 润色记录`);

  const lines: string[] = [
    `# EnLearn 个人英语实战手册`,
    ``,
    `> 导出日期：${dateStr} · 共收录 ${summaryBits.join(' · ')}`,
    ``,
  ];

  if (savedWords.length > 0) {
    lines.push(`## 一、核心研发词汇收藏 (${savedWords.length})`);
    lines.push(``);
  }

  for (const saved of savedWords) {
    const entry = dictionaryMap.get(saved.normalizedTerm);
    const statusLabel =
      saved.masteryStatus === 'mastered'
        ? '已掌握'
        : saved.masteryStatus === 'learning'
          ? '强化中'
          : '待学习';
    lines.push(`### ${saved.term} ${entry?.phonetic ? `\`${entry.phonetic}\`` : ''} (${statusLabel})`);
    if (saved.tags.length > 0) {
      lines.push(`- **场景标签**：${saved.tags.map((t) => `#${t}`).join(' ')}`);
    }
    if (entry) {
      lines.push(`- **词性**：${entry.pos}`);
      lines.push(`- **通用释义**：${entry.generalMeaning}`);
      lines.push(`- **场景语境释义**：${entry.techMeaning}`);
      if (entry.usages.length > 0) {
        lines.push(`- **常用搭配**：${entry.usages.join(' · ')}`);
      }
      if (entry.usageNote) {
        lines.push(`- **地道用法提示**：${entry.usageNote}`);
      }
      if (saved.personalNote) {
        lines.push(`- **个人实战笔记**：${saved.personalNote}`);
      }
      lines.push(`- **高频场景例句**：`);
      entry.examples.forEach((ex, i) => {
        lines.push(`  ${i + 1}. **[${ex.scenario}]** ${ex.en}`);
        lines.push(`     - ${ex.zh}`);
      });
    } else if (saved.personalNote) {
      lines.push(`- **个人实战笔记**：${saved.personalNote}`);
    }
    lines.push(``);
  }

  if (savedPhrases.length > 0) {
    lines.push(`## 二、常用沟通句式收藏 (${savedPhrases.length})`);
    lines.push(``);
    for (const p of savedPhrases) {
      lines.push(`### ${p.intent}`);
      lines.push(`- **核心句式**：${p.pattern}`);
      lines.push(`- **中文大意**：${p.zhSummary}`);
      lines.push(`- **尽量避免**：*${p.avoidSaying}*`);
      lines.push(`- **为什么合理**：${p.whyItWorks}`);
      if (p.examples[0]) {
        lines.push(`- **场景示例 (${p.examples[0].context})**：${p.examples[0].en}`);
        lines.push(`  - ${p.examples[0].zh}`);
      }
      lines.push(``);
    }
  }

  if (savedEmails.length > 0) {
    lines.push(`## 三、常用实战邮件模板 (${savedEmails.length})`);
    lines.push(``);
    for (const em of savedEmails) {
      lines.push(`### ${em.title}`);
      lines.push(`- **主题骨架**：\`${em.subjectTag} ${em.subjectTemplate}\``);
      lines.push(`- **使用场景**：${em.scenarioSummary}`);
      lines.push(`- **为什么得体**：${em.whyItWorks}`);
      lines.push(``);
      lines.push('```text');
      lines.push(em.bodyTemplate);
      lines.push('```');
      lines.push(``);
    }
  }

  if (savedPolished.length > 0) {
    lines.push(`## 四、DeepSeek 表达润色收藏 (${savedPolished.length})`);
    lines.push(``);
    for (const item of savedPolished) {
      lines.push(`### 原稿：${item.draft}`);
      if (item.diagnosis) {
        lines.push(`- **语气诊断**：${item.diagnosis}`);
      }
      for (const v of item.variants) {
        lines.push(`- **${v.label}**：${v.en}`);
        if (v.reason) lines.push(`  - 亮点：${v.reason}`);
      }
      lines.push(``);
    }
  }

  return lines.join('\n');
}

export function formatVocabularyCsv(
  savedWords: SavedWordRecord[],
  dictionaryMap: Map<string, WordEntry>
): string {
  const escapeCsv = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
  const header = [
    'Term',
    'Phonetic (US)',
    'POS',
    'Tech Meaning',
    'General Meaning',
    'Common Usages',
    'Scenario 1 (Standup/Progress)',
    'Scenario 2 (Code Review/Tech)',
    'Scenario 3 (Slack/Email)',
    'Mastery Status',
    'Tags',
    'Personal Note',
  ].join(',');

  const rows = savedWords.map((saved) => {
    const entry = dictionaryMap.get(saved.normalizedTerm);
    const ex1 = entry?.examples[0] ? `${entry.examples[0].en} (${entry.examples[0].zh})` : '';
    const ex2 = entry?.examples[1] ? `${entry.examples[1].en} (${entry.examples[1].zh})` : '';
    const ex3 = entry?.examples[2] ? `${entry.examples[2].en} (${entry.examples[2].zh})` : '';
    return [
      escapeCsv(saved.term),
      escapeCsv(entry?.phonetic || ''),
      escapeCsv(entry?.pos || ''),
      escapeCsv(entry?.techMeaning || ''),
      escapeCsv(entry?.generalMeaning || ''),
      escapeCsv(entry?.usages.join(' | ') || ''),
      escapeCsv(ex1),
      escapeCsv(ex2),
      escapeCsv(ex3),
      escapeCsv(saved.masteryStatus),
      escapeCsv(saved.tags.join(';')),
      escapeCsv(saved.personalNote),
    ].join(',');
  });

  return '\uFEFF' + [header, ...rows].join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
