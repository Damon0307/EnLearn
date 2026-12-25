import { openDB, type IDBPDatabase } from 'idb';
import {
  CATEGORY_META,
  type EngineeringCategory,
  type EnLearnSyncPackage,
  type MasteryStatus,
  type MergeSummary,
  type SavedWordRecord,
  type WordEntry,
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

const SAVED_PHRASES_STORAGE_KEY = 'enlearn_saved_phrases_v1';
let memorySavedPhrases: string[] = [];

function hasLocalStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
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
  if (current.includes(clean)) {
    const next = current.filter((x) => x !== clean);
    return { saved: false, ids: setSavedPhraseIds(next) };
  }
  return { saved: true, ids: setSavedPhraseIds([...current, clean]) };
}

export async function clearAllLocalData(): Promise<void> {
  memorySavedPhrases = [];
  if (hasLocalStorage()) {
    window.localStorage.removeItem(SAVED_PHRASES_STORAGE_KEY);
  }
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
    savedPhraseIds: getSavedPhraseIds(),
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

function validateRichWordEntry(obj: Record<string, unknown>, index: number): WordEntry {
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
  if (!techMeaning) missing.push('techMeaning（研发/工程场景专属释义）');

  const rawUsages = Array.isArray(obj.usages)
    ? obj.usages.map((u) => (typeof u === 'string' ? u.trim() : '')).filter(Boolean)
    : [];
  if (rawUsages.length < 2) {
    missing.push(`usages（至少 2 条高频工程搭配，当前 ${rawUsages.length} 条）`);
  }

  const rawExamples = Array.isArray(obj.examples) ? obj.examples : [];
  const validExamples = rawExamples
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const ex = item as Record<string, unknown>;
      const scenario = typeof ex.scenario === 'string' ? ex.scenario.trim() : '';
      const en = typeof ex.en === 'string' ? ex.en.trim() : '';
      const zh = typeof ex.zh === 'string' ? ex.zh.trim() : '';
      if (!scenario || !en || !zh) return null;
      return { scenario, en, zh };
    })
    .filter((x): x is { scenario: string; en: string; zh: string } => Boolean(x));

  if (validExamples.length < 3) {
    missing.push(
      `examples（至少 3 条完整场景例句，均须含 scenario/en/zh，当前有效 ${validExamples.length} 条）`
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
    usageNote: typeof obj.usageNote === 'string' ? obj.usageNote.trim() : '',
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
  let skippedDuplicates = 0;
  const now = Date.now();

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('JSON 格式解析失败，请确认导入的是有效的 .json 同步包或词表文件。');
    }

    if (Array.isArray(parsed)) {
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
            const validated = validateRichWordEntry(obj, i);
            if (seenBatchKeys.has(validated.normalizedTerm)) {
              skippedDuplicates++;
              continue;
            }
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
      if (Array.isArray(pkg.savedWords)) {
        incomingSaved = pkg.savedWords.filter((w) => w && typeof w.term === 'string');
      }
      if (Array.isArray(pkg.customEntries)) {
        incomingCustom = pkg.customEntries.filter((e) => e && typeof e.term === 'string');
      }
      if (Array.isArray(pkg.savedPhraseIds)) {
        incomingPhraseIds = pkg.savedPhraseIds
          .map((id) => String(id).trim())
          .filter(Boolean);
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
  const skippedKeys = new Set<string>();
  for (const entry of incomingCustom) {
    const key = (entry.normalizedTerm || entry.term).trim().toLowerCase();
    if (!key) continue;
    const prevCustom = existingCustomMap.get(key);
    const existsInBuiltin = Boolean(builtinLookup?.has(key));

    if (skipExistingEntries && (prevCustom || existsInBuiltin)) {
      skippedDuplicates++;
      skippedKeys.add(key);
      continue;
    }

    if (!prevCustom || (entry.createdAt || 0) >= (prevCustom.createdAt || 0)) {
      await saveCustomEntry({ ...entry, normalizedTerm: key });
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

  const finalSaved = await getAllSavedWords();
  return {
    addedSaved,
    updatedSaved,
    addedCustomEntries,
    skippedDuplicates,
    addedPhrases,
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
