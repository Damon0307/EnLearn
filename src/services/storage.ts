import { openDB, type IDBPDatabase } from 'idb';
import type {
  EnLearnSyncPackage,
  MasteryStatus,
  MergeSummary,
  SavedWordRecord,
  WordEntry,
} from '../types/vocabulary';

const DB_NAME = 'enlearn_local_db';
const DB_VERSION = 1;
const SAVED_STORE = 'saved_words';
const CUSTOM_ENTRIES_STORE = 'custom_entries';

// In-memory fallback when IndexedDB is unavailable (e.g., Node Vitest environment)
const memorySaved = new Map<string, SavedWordRecord>();
const memoryCustom = new Map<string, WordEntry>();

let dbPromise: Promise<IDBPDatabase> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getDb(): Promise<IDBPDatabase> {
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
  return dbPromise;
}

export async function getAllSavedWords(): Promise<SavedWordRecord[]> {
  if (!hasIndexedDb()) {
    return Array.from(memorySaved.values()).sort((a, b) => b.favoritedAt - a.favoritedAt);
  }
  const db = await getDb();
  const all = (await db.getAll(SAVED_STORE)) as SavedWordRecord[];
  return all.sort((a, b) => b.favoritedAt - a.favoritedAt);
}

export async function getSavedWord(normalizedTerm: string): Promise<SavedWordRecord | undefined> {
  const key = normalizedTerm.trim().toLowerCase();
  if (!hasIndexedDb()) {
    return memorySaved.get(key);
  }
  const db = await getDb();
  return (await db.get(SAVED_STORE, key)) as SavedWordRecord | undefined;
}

export async function saveOrUpdateWord(record: SavedWordRecord): Promise<SavedWordRecord> {
  const normalized: SavedWordRecord = {
    ...record,
    normalizedTerm: record.normalizedTerm.trim().toLowerCase(),
    tags: Array.from(new Set(record.tags.map((t) => t.trim()).filter(Boolean))),
    updatedAt: record.updatedAt || Date.now(),
  };
  if (!hasIndexedDb()) {
    memorySaved.set(normalized.normalizedTerm, normalized);
    return normalized;
  }
  const db = await getDb();
  await db.put(SAVED_STORE, normalized);
  return normalized;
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
  const now = Date.now();
  const created: SavedWordRecord = {
    normalizedTerm: key,
    term: entry.term,
    masteryStatus: 'new',
    tags: initialTags,
    personalNote: '',
    reviewCount: 0,
    favoritedAt: now,
    updatedAt: now,
  };
  await saveOrUpdateWord(created);
  return { saved: true, record: created };
}

export async function updateWordMastery(
  normalizedTerm: string,
  masteryStatus: MasteryStatus,
  incrementReview = false
): Promise<SavedWordRecord | undefined> {
  const existing = await getSavedWord(normalizedTerm);
  if (!existing) return undefined;
  const now = Date.now();
  const updated: SavedWordRecord = {
    ...existing,
    masteryStatus,
    reviewCount: incrementReview ? existing.reviewCount + 1 : existing.reviewCount,
    lastReviewedAt: incrementReview ? now : existing.lastReviewedAt,
    updatedAt: now,
  };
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

export async function removeSavedWord(normalizedTerm: string): Promise<void> {
  const key = normalizedTerm.trim().toLowerCase();
  if (!hasIndexedDb()) {
    memorySaved.delete(key);
    return;
  }
  const db = await getDb();
  await db.delete(SAVED_STORE, key);
}

export async function getAllCustomEntries(): Promise<WordEntry[]> {
  if (!hasIndexedDb()) {
    return Array.from(memoryCustom.values());
  }
  const db = await getDb();
  return (await db.getAll(CUSTOM_ENTRIES_STORE)) as WordEntry[];
}

export async function saveCustomEntry(entry: WordEntry): Promise<WordEntry> {
  const normalized: WordEntry = {
    ...entry,
    normalizedTerm: entry.normalizedTerm.trim().toLowerCase(),
    createdAt: entry.createdAt || Date.now(),
  };
  if (!hasIndexedDb()) {
    memoryCustom.set(normalized.normalizedTerm, normalized);
    return normalized;
  }
  const db = await getDb();
  await db.put(CUSTOM_ENTRIES_STORE, normalized);
  return normalized;
}

export async function clearAllLocalData(): Promise<void> {
  if (!hasIndexedDb()) {
    memorySaved.clear();
    memoryCustom.clear();
    return;
  }
  const db = await getDb();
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
  const mergedTags = Array.from(new Set([...(local.tags || []), ...(incoming.tags || [])]));
  return {
    normalizedTerm: local.normalizedTerm,
    term: incomingIsNewer ? incoming.term || local.term : local.term,
    masteryStatus: incomingIsNewer ? incoming.masteryStatus : local.masteryStatus,
    tags: mergedTags,
    personalNote: mergePersonalNotes(local.personalNote, incoming.personalNote, incomingIsNewer),
    reviewCount: Math.max(local.reviewCount || 0, incoming.reviewCount || 0),
    lastReviewedAt: Math.max(local.lastReviewedAt || 0, incoming.lastReviewedAt || 0) || undefined,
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
  };
}

export async function importVocabularyData(
  rawText: string,
  mode: 'merge' | 'replace' = 'merge',
  builtinLookup?: Map<string, WordEntry>
): Promise<MergeSummary> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('导入文件内容为空。');
  }

  let incomingSaved: SavedWordRecord[] = [];
  let incomingCustom: WordEntry[] = [];
  const now = Date.now();

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('JSON 格式解析失败，请确认导入的是有效的 .json 同步包或词表文件。');
    }

    if (Array.isArray(parsed)) {
      for (const item of parsed) {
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
        } else if (item && typeof item === 'object' && 'term' in item) {
          const obj = item as Record<string, unknown>;
          const term = String(obj.term || '').trim();
          if (!term) continue;
          const norm = term.toLowerCase();
          if ('techMeaning' in obj || 'examples' in obj) {
            incomingCustom.push({
              ...(obj as unknown as WordEntry),
              term,
              normalizedTerm: norm,
            });
          }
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
        }
      }
    } else if (parsed && typeof parsed === 'object') {
      const pkg = parsed as Partial<EnLearnSyncPackage>;
      if (Array.isArray(pkg.savedWords)) {
        incomingSaved = pkg.savedWords.filter((w) => w && typeof w.term === 'string');
      }
      if (Array.isArray(pkg.customEntries)) {
        incomingCustom = pkg.customEntries.filter((e) => e && typeof e.term === 'string');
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
    await clearAllLocalData();
  }

  const [existingSavedList, existingCustomList] = await Promise.all([
    getAllSavedWords(),
    getAllCustomEntries(),
  ]);
  const existingSavedMap = new Map(existingSavedList.map((r) => [r.normalizedTerm, r]));
  const existingCustomMap = new Map(existingCustomList.map((e) => [e.normalizedTerm, e]));

  let addedCustomEntries = 0;
  for (const entry of incomingCustom) {
    const key = (entry.normalizedTerm || entry.term).trim().toLowerCase();
    if (!key) continue;
    const prev = existingCustomMap.get(key);
    if (!prev || (entry.createdAt || 0) >= (prev.createdAt || 0)) {
      await saveCustomEntry({ ...entry, normalizedTerm: key });
      if (!prev) addedCustomEntries++;
    }
  }

  let addedSaved = 0;
  let updatedSaved = 0;

  for (const inc of incomingSaved) {
    const key = (inc.normalizedTerm || inc.term).trim().toLowerCase();
    if (!key) continue;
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
      await saveOrUpdateWord(normalizedIncoming);
      existingSavedMap.set(key, normalizedIncoming);
      addedSaved++;
    } else {
      const merged = mergeSavedRecords(prev, normalizedIncoming);
      await saveOrUpdateWord(merged);
      existingSavedMap.set(key, merged);
      updatedSaved++;
    }
  }

  const finalSaved = await getAllSavedWords();
  return {
    addedSaved,
    updatedSaved,
    addedCustomEntries,
    totalSavedAfter: finalSaved.length,
  };
}

export function formatMarkdownHandbook(
  savedWords: SavedWordRecord[],
  dictionaryMap: Map<string, WordEntry>
): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const lines: string[] = [
    `# EnLearn 个人研发英语生词手册`,
    ``,
    `> 导出日期：${dateStr} · 共收藏 **${savedWords.length}** 个核心研发词汇/表达`,
    ``,
  ];

  for (const saved of savedWords) {
    const entry = dictionaryMap.get(saved.normalizedTerm);
    const statusLabel =
      saved.masteryStatus === 'mastered'
        ? '已掌握'
        : saved.masteryStatus === 'learning'
          ? '强化中'
          : '待学习';
    lines.push(`## ${saved.term} ${entry?.phonetic ? `\`${entry.phonetic}\`` : ''} (${statusLabel})`);
    if (saved.tags.length > 0) {
      lines.push(`- **场景标签**：${saved.tags.map((t) => `#${t}`).join(' ')}`);
    }
    if (entry) {
      lines.push(`- **词性**：${entry.pos}`);
      lines.push(`- **通用释义**：${entry.generalMeaning}`);
      lines.push(`- **研发语境释义**：${entry.techMeaning}`);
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
