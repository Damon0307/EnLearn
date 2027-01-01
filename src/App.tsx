import { useReviewClock } from './hooks/useReviewClock';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  BookOpenCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Settings2,
  KeyRound,
  Layers,
  Mail,
  MessagesSquare,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import './App.css';
import { BOOTSTRAP_ENTRY, loadBuiltinSeedWords } from './data/seedWords';
import { loadCommunicationPatterns } from './data/communicationPatterns';
import { loadEmailTemplates } from './data/emailTemplates';
import type { CommunicationPattern } from './types/phrases';
import type { EmailTemplate, UserEmailProfile } from './types/emails';
import type { PolishResult, PolishScenario } from './types/polish';
import {
  CATEGORY_META,
  type MasteryStatus,
  type SavedWordRecord,
  type StudyStats,
  type WordEntry,
} from './types/vocabulary';
import {
  enrollWordForLearning,
  getAllCustomEntries,
  getAllSavedWords,
  getCustomEmails,
  getCustomPhrases,
  getEmailProfile,
  getMasteredPhraseIds,
  getSavedEmailIds,
  getSavedPhraseIds,
  getSavedPolishedItems,
  getStudyStats,
  getSyncMeta,
  getWordExclusions,
  isUsingMemoryFallback,
  markPhraseMastered,
  recordStudyReview,
  removeCustomEmail,
  removeCustomPhrase,
  removePolishedItem,
  removeSavedWord,
  saveCustomEmail,
  saveCustomEntry,
  saveCustomPhrase,
  saveEmailProfile,
  saveOrUpdateWord,
  savePolishedItem,
  setWordExcluded,
  shouldShowSyncReminder,
  toggleBookmarkWord,
  toggleSavedEmailId,
  toggleSavedPhraseId,
  updateWordMastery,
  updateWordNoteAndTags,
  type SyncMeta,
} from './services/storage';
import { lookupWithDeepSeek } from './services/deepseek';
import type { PlaybackSpeed } from './services/pronunciation';
import { assessRecall, isWordDueForReview } from './utils/srs';
import { filterLearningData, getExcludedKeys } from './utils/wordExclusions';
import { cleanLookupQuery, lookupKey, prepareLookupEntry, wordLookupMatches } from './utils/wordLookup';
import { WordStudySheet } from './components/WordStudySheet';
import { LexiconExplorerView } from './components/LexiconExplorerView';
import { CommunicationPlaybookView } from './components/CommunicationPlaybookView';
import { EmailPlaybookView } from './components/EmailPlaybookView';
import { SavedNotebookView } from './components/SavedNotebookView';
import { FlashcardReviewView, type ReviewDeckSource } from './components/FlashcardReviewView';
import { SyncAndSettingsModal } from './components/SyncAndSettingsModal';
import { DailyLearningView } from './components/DailyLearningView';
import { APP_THEMES, loadAppTheme, parseAppTheme, persistAppTheme } from './utils/theme';
import {
  loadWorkspacePreferences,
  persistWorkspacePreferences,
  type WorkspacePreferences,
} from './utils/workspacePreferences';
import { WorkspaceContext } from './hooks/useTrainingControls';
import { type Checkpoint } from './utils/trainingResume';
import { ReadingPreferences } from './components/ReadingPreferences';
import './Workspace.css';

const ContrastPracticeView = React.lazy(() =>
  import('./components/ContrastPracticeView').then((module) => ({
    default: module.ContrastPracticeView,
  }))
);

const LearningRecordsView = React.lazy(() =>
  import('./components/LearningRecordsView').then((module) => ({
    default: module.LearningRecordsView,
  }))
);

type NavTab =
  | 'daily'
  | 'lookup'
  | 'lexicon'
  | 'contrast'
  | 'phrases'
  | 'emails'
  | 'scene'
  | 'meeting'
  | 'saved'
  | 'review'
  | 'records';

const NAV_GROUPS = [
  {
    id: 'daily',
    label: '今日学习',
    icon: CalendarDays,
    tabs: [{ id: 'daily', label: '今日学习', icon: CalendarDays }],
  },
  {
    id: 'vocab',
    label: '词汇书房',
    icon: Layers,
    tabs: [
      { id: 'lexicon', label: '核心词库', icon: Layers },
      { id: 'lookup', label: '查词解析', icon: Search },
      { id: 'contrast', label: '近义辨析', icon: ArrowLeftRight },
    ],
  },
  {
    id: 'expression',
    label: '表达训练',
    icon: MessagesSquare,
    tabs: [
      { id: 'scene', label: '生活实战', icon: MessagesSquare },
      { id: 'phrases', label: '沟通句式', icon: MessagesSquare },
      { id: 'meeting', label: '会议模拟', icon: MessagesSquare },
      { id: 'emails', label: '邮件往来', icon: Mail },
    ],
  },
  {
    id: 'review',
    label: '巩固复习',
    icon: BookOpenCheck,
    tabs: [
      { id: 'review', label: '闪卡速刷', icon: BookOpenCheck },
      { id: 'saved', label: '生词本', icon: Bookmark },
    ],
  },
  {
    id: 'records',
    label: '学习记录',
    icon: ChartNoAxesCombined,
    tabs: [{ id: 'records', label: '学习记录', icon: ChartNoAxesCombined }],
  },
] as const;

type UnifiedSuggestion =
  | { kind: 'word'; key: string; entry: WordEntry }
  | { kind: 'phrase'; key: string; pattern: CommunicationPattern }
  | { kind: 'email'; key: string; template: EmailTemplate };

const FEATURED_QUICK_TERMS = [
  'framebuffer',
  'vsync',
  'screen tearing',
  'bring-up',
  'hmi',
  'heat pump',
  'descaling',
  'tumble dryer',
  'bandwidth',
  'address',
  'push back',
  'idempotent',
  'nit',
  'sanity check',
  'workaround',
];

export function App() {
  const [activeTab, setTab] = useState<NavTab>('daily');
  const [viewSerial, setViewSerial] = useState(0);
  const [resumeRequest, setResumeRequest] = useState<Checkpoint | null>(null);
  const [preferences, setPreferences] = useState(loadWorkspacePreferences);
  const [readingSettingsOpen, setReadingSettingsOpen] = useState(false);
  const [preferencesError, setPreferencesError] = useState(false);

  const setActiveTab = useCallback((tab: NavTab) => {
    setResumeRequest(null);
    setTab(tab);
    setViewSerial((v) => v + 1);
  }, []);

  function continueTraining(checkpoint: Checkpoint) {
    setResumeRequest(checkpoint);
    setTab(
      checkpoint.kind === 'contrast'
        ? 'contrast'
        : checkpoint.kind === 'scene'
          ? 'scene'
          : 'daily'
    );
    setViewSerial((v) => v + 1);
  }

  function changePreferences(next: WorkspacePreferences) {
    setPreferences(next);
    setPreferencesError(!persistWorkspacePreferences(next));
  }

  const [theme, setTheme] = useState(loadAppTheme);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1.0);

  // Vocabulary, Phrases, Emails & User Data State
  const [learningReady, setLearningReady] = useState(false);
  const [learningError, setLearningError] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [usingMemoryStorage, setUsingMemoryStorage] = useState(false);

  const [builtinWords, setBuiltinWords] = useState<WordEntry[]>([BOOTSTRAP_ENTRY]);
  const [customEntries, setCustomEntries] = useState<WordEntry[]>([]);
  const [savedWords, setSavedWords] = useState<SavedWordRecord[]>([]);
  const [wordExclusions, setWordExclusions] = useState(getWordExclusions);
  const [exclusionError, setExclusionError] = useState('');
  const [communicationPatterns, setCommunicationPatterns] = useState<CommunicationPattern[]>([]);
  const [customPhrases, setCustomPhrases] = useState<CommunicationPattern[]>(() =>
    getCustomPhrases()
  );
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>([]);
  const [customEmails, setCustomEmails] = useState<EmailTemplate[]>(() => getCustomEmails());
  const [emailProfile, setEmailProfile] = useState<UserEmailProfile>(() => getEmailProfile());
  const [savedPhraseIds, setSavedPhraseIds] = useState<string[]>(() => getSavedPhraseIds());
  const [masteredPhraseIds, setMasteredPhraseIds] = useState<string[]>(() =>
    getMasteredPhraseIds()
  );
  const [savedEmailIds, setSavedEmailIds] = useState<string[]>(() => getSavedEmailIds());
  const [savedPolishedItems, setSavedPolishedItems] = useState<PolishResult[]>(() =>
    getSavedPolishedItems()
  );
  const [studyStats, setStudyStats] = useState<StudyStats>(() => getStudyStats());
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(() => getSyncMeta());
  const [syncRev, setSyncRev] = useState(0);

  const [selectedTermKey, setSelectedTermKey] = useState<string>('');
  const [phrasesConfig, setPhrasesConfig] = useState<{
    subMode: 'book' | 'polish';
    scenario: PolishScenario;
    focusId?: string;
    seq: number;
  }>({ subMode: 'book', scenario: 'slack', seq: 0 });
  const [emailsConfig, setEmailsConfig] = useState<{
    focusId?: string;
    seq: number;
  }>({ seq: 0 });

  // Search & DeepSeek Lookup State
  const [searchInput, setSearchInput] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [submittedTerm, setSubmittedTerm] = useState('');
  const lookupGeneration = useRef(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [isLookingUpAi, setIsLookingUpAi] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Modal & Review Deck State
  const [modalState, setModalState] = useState<{ open: boolean; tab: 'sync' | 'deepseek' }>({
    open: false,
    tab: 'sync',
  });
  const [reviewDefaultDeck, setReviewDefaultDeck] = useState<ReviewDeckSource | undefined>(
    undefined
  );

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const globalSearchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    persistAppTheme(theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.readingFont = preferences.fontSize;
    root.dataset.readingSpacing = preferences.lineSpacing;
    root.dataset.readingWidth = preferences.readingWidth;
  }, [preferences.fontSize, preferences.lineSpacing, preferences.readingWidth]);

  const reloadLocalData = useCallback(async (bumpSyncRev = false) => {
    const [saved, custom] = await Promise.all([getAllSavedWords(), getAllCustomEntries()]);
    setSavedWords(saved);
    setCustomEntries(custom);
    setSavedPhraseIds(getSavedPhraseIds());
    setMasteredPhraseIds(getMasteredPhraseIds());
    setCustomPhrases(getCustomPhrases());
    setSavedEmailIds(getSavedEmailIds());
    setCustomEmails(getCustomEmails());
    setEmailProfile(getEmailProfile());
    setSavedPolishedItems(getSavedPolishedItems());
    setWordExclusions(getWordExclusions());
    setStudyStats(getStudyStats());
    setSyncMeta(getSyncMeta());
    setUsingMemoryStorage(isUsingMemoryFallback());
    if (bumpSyncRev) {
      setSyncRev((r) => r + 1);
    }
  }, []);

  const loadInitialWorkspace = useCallback(async () => {
    setInitError(null);
    setLearningError(false);
    try {
      const [builtin, patterns, emails, saved, custom] = await Promise.all([
        loadBuiltinSeedWords(),
        loadCommunicationPatterns(),
        loadEmailTemplates(),
        getAllSavedWords(),
        getAllCustomEntries(),
      ]);
      setBuiltinWords(builtin);
      setCommunicationPatterns(patterns);
      setEmailTemplates(emails);
      setSavedWords(saved);
      setCustomEntries(custom);
      setUsingMemoryStorage(isUsingMemoryFallback());
      setLearningReady(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知加载错误';
      setLearningError(true);
      setInitError(`内置词库或本地数据初始化失败：${msg}`);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadBuiltinSeedWords(),
      loadCommunicationPatterns(),
      loadEmailTemplates(),
      getAllSavedWords(),
      getAllCustomEntries(),
    ])
      .then(([builtin, patterns, emails, saved, custom]) => {
        if (!active) return;
        setBuiltinWords(builtin);
        setCommunicationPatterns(patterns);
        setEmailTemplates(emails);
        setSavedWords(saved);
        setCustomEntries(custom);
        setUsingMemoryStorage(isUsingMemoryFallback());
        setLearningReady(true);
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : '未知加载错误';
        setLearningError(true);
        setInitError(`内置词库或本地数据初始化失败：${msg}`);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (readingSettingsOpen || e.isComposing || e.defaultPrevented) return;
      if (e.key === 'Escape' && modalState.open) {
        e.preventDefault();
        setModalState((s) => ({ ...s, open: false }));
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditing =
        tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;

      const isLookupShortcut =
        (!modalState.open && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') ||
        (preferences.shortcuts &&
          e.key === '/' &&
          !isEditing &&
          !modalState.open &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.altKey);
      if (isLookupShortcut) {
        e.preventDefault();
        const quick = globalSearchRef.current;
        if (quick && quick.getClientRects().length > 0) {
          quick.focus();
          quick.select();
        } else {
          setActiveTab('lookup');
          window.setTimeout(() => {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
          }, 20);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [modalState.open, readingSettingsOpen, preferences.shortcuts, setActiveTab]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Combined Dictionary Map (Custom DeepSeek entries override or augment built-in catalog)
  const { allEntries, dictionaryMap } = useMemo(() => {
    const map = new Map<string, WordEntry>();
    for (const entry of builtinWords) {
      map.set(entry.normalizedTerm, entry);
    }
    for (const custom of customEntries) {
      // If a future built-in vocabulary update includes a cached word, keep
      // that core word eligible regardless of its old lookup-only flag.
      map.set(
        custom.normalizedTerm,
        map.has(custom.normalizedTerm) ? { ...custom, lookupOnly: false } : custom
      );
    }
    return {
      allEntries: Array.from(map.values()),
      dictionaryMap: map,
    };
  }, [builtinWords, customEntries]);

  const allPatterns = useMemo(
    () => [...customPhrases, ...communicationPatterns],
    [customPhrases, communicationPatterns]
  );

  const allEmailTemplates = useMemo(
    () => [...customEmails, ...emailTemplates],
    [customEmails, emailTemplates]
  );

  const savedMap = useMemo(
    () => new Map(savedWords.map((item) => [item.normalizedTerm, item])),
    [savedWords]
  );

  const savedPhrasesList = useMemo(() => {
    const set = new Set(savedPhraseIds);
    return allPatterns.filter((p) => set.has(p.id));
  }, [allPatterns, savedPhraseIds]);

  const savedEmailsList = useMemo(() => {
    const set = new Set(savedEmailIds);
    return allEmailTemplates.filter((e) => set.has(e.id));
  }, [allEmailTemplates, savedEmailIds]);

  const excludedKeys = useMemo(() => getExcludedKeys(wordExclusions), [wordExclusions]);
  const activeLearning = useMemo(
    () => filterLearningData(allEntries, savedWords, excludedKeys),
    [allEntries, savedWords, excludedKeys]
  );

  function handleSetWordExcluded(normalizedTerm: string, excluded: boolean): boolean {
    try {
      setWordExclusions(setWordExcluded(normalizedTerm, excluded));
      setSyncMeta(getSyncMeta());
      setExclusionError('');
      return true;
    } catch {
      setExclusionError('无法保存停学设置，请检查浏览器存储空间后重试。');
      return false;
    }
  }

  const currentEntry = dictionaryMap.get(selectedTermKey);

  const { wordSuggestions, phraseSuggestions, emailSuggestions, unifiedSuggestions } = useMemo(() => {
    const q = lookupKey(searchInput);
    if (!q) {
      return {
        wordSuggestions: [] as WordEntry[],
        phraseSuggestions: [] as CommunicationPattern[],
        emailSuggestions: [] as EmailTemplate[],
        unifiedSuggestions: [] as UnifiedSuggestion[],
      };
    }

    const words = wordLookupMatches(allEntries, searchInput, 8);

    const phrases = allPatterns
      .map((p) => {
        let score = 9999;
        if (p.intent.toLowerCase().includes(q)) score = 1;
        else if (p.pattern.toLowerCase().includes(q)) score = 2;
        else if (p.zhSummary.toLowerCase().includes(q)) score = 3;
        else if (
          p.examples.some((ex) => ex.en.toLowerCase().includes(q) || ex.zh.toLowerCase().includes(q))
        ) {
          score = 4;
        }
        return { p, score };
      })
      .filter((x) => x.score < 9999)
      .sort((a, b) => a.score - b.score)
      .slice(0, 3)
      .map((x) => x.p);

    const emails = allEmailTemplates
      .map((t) => {
        let score = 9999;
        if (t.title.toLowerCase().includes(q)) score = 1;
        else if (t.scenarioSummary.toLowerCase().includes(q)) score = 2;
        else if (t.subjectTemplate.toLowerCase().includes(q)) score = 3;
        else if (t.zhTranslation.toLowerCase().includes(q)) score = 4;
        return { t, score };
      })
      .filter((x) => x.score < 9999)
      .sort((a, b) => a.score - b.score)
      .slice(0, 2)
      .map((x) => x.t);

    const unified: UnifiedSuggestion[] = [
      ...words.map((entry): UnifiedSuggestion => ({
        kind: 'word',
        key: `word:${entry.normalizedTerm}`,
        entry,
      })),
      ...phrases.map((pattern): UnifiedSuggestion => ({
        kind: 'phrase',
        key: `phrase:${pattern.id}`,
        pattern,
      })),
      ...emails.map((template): UnifiedSuggestion => ({
        kind: 'email',
        key: `email:${template.id}`,
        template,
      })),
    ];

    return {
      wordSuggestions: words,
      phraseSuggestions: phrases,
      emailSuggestions: emails,
      unifiedSuggestions: unified,
    };
  }, [searchInput, allEntries, allPatterns, allEmailTemplates]);

  const resultMatches = useMemo(
    () => wordLookupMatches(allEntries, submittedTerm, 12),
    [allEntries, submittedTerm]
  );

  function invalidateLookup() {
    lookupGeneration.current += 1;
    setIsLookingUpAi(false);
    setLookupError(null);
  }

  function changeLookupInput(value: string) {
    invalidateLookup();
    setSearchInput(value);
    setSelectedTermKey('');
    setSubmittedTerm('');
    setHighlightIdx(-1);
    setShowDropdown(Boolean(value.trim()));
  }

  const selectWordEntry = (entry: WordEntry) => {
    invalidateLookup();
    setSearchInput(entry.term);
    setSubmittedTerm(entry.term);
    setSelectedTermKey(entry.normalizedTerm);
    setActiveTab('lookup');
    setShowDropdown(false);
    setHighlightIdx(-1);
  };

  const selectPhraseFromSearch = (pattern: CommunicationPattern) => {
    invalidateLookup();
    setPhrasesConfig((prev) => ({
      subMode: 'book',
      scenario: 'slack',
      focusId: pattern.id,
      seq: prev.seq + 1,
    }));
    setActiveTab('phrases');
    setShowDropdown(false);
    setHighlightIdx(-1);
  };

  const selectEmailFromSearch = (template: EmailTemplate) => {
    invalidateLookup();
    setEmailsConfig((prev) => ({
      focusId: template.id,
      seq: prev.seq + 1,
    }));
    setActiveTab('emails');
    setShowDropdown(false);
    setHighlightIdx(-1);
  };

  const selectUnifiedSuggestion = (item: UnifiedSuggestion) => {
    if (item.kind === 'word') {
      selectWordEntry(item.entry);
    } else if (item.kind === 'phrase') {
      selectPhraseFromSearch(item.pattern);
    } else {
      selectEmailFromSearch(item.template);
    }
  };

  function searchWord(raw: string) {
    const clean = cleanLookupQuery(raw);
    if (!clean || (!learningReady && !learningError)) return;
    const key = lookupKey(clean);
    const exact =
      dictionaryMap.get(key) ??
      wordLookupMatches(allEntries, clean).find((entry) => lookupKey(entry.normalizedTerm) === key);
    if (exact) {
      selectWordEntry(exact);
      return;
    }
    invalidateLookup();
    setSearchInput(clean);
    setSubmittedTerm(clean);
    setSelectedTermKey('');
    setActiveTab('lookup');
    setShowDropdown(false);
    setHighlightIdx(-1);
  }

  const handleDeepSeekLookup = async (rawTerm: string) => {
    const clean = cleanLookupQuery(rawTerm);
    if (!clean) return;
    const generation = ++lookupGeneration.current;
    setSearchInput(clean);
    setSubmittedTerm(clean);
    setSelectedTermKey(dictionaryMap.has(lookupKey(clean)) ? lookupKey(clean) : '');
    setActiveTab('lookup');
    setLookupError(null);
    setIsLookingUpAi(true);
    setShowDropdown(false);
    try {
      const result = await lookupWithDeepSeek(clean);
      if (generation !== lookupGeneration.current) return;
      const entry = prepareLookupEntry(result, dictionaryMap.get(result.normalizedTerm));
      await saveCustomEntry(entry);
      if (generation !== lookupGeneration.current) return;
      await reloadLocalData();
      if (generation !== lookupGeneration.current) return;
      setSearchInput(entry.term);
      setSubmittedTerm(entry.term);
      setSelectedTermKey(entry.normalizedTerm);
    } catch (err) {
      if (generation === lookupGeneration.current) {
        setLookupError(err instanceof Error ? err.message : 'DeepSeek 查词失败');
      }
    } finally {
      if (generation === lookupGeneration.current) setIsLookingUpAi(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showDropdown && highlightIdx >= 0 && unifiedSuggestions[highlightIdx]) {
      selectUnifiedSuggestion(unifiedSuggestions[highlightIdx]);
      return;
    }
    searchWord(searchInput);
  };

  async function handleEnrollWord(entry: WordEntry): Promise<boolean> {
    try {
      await enrollWordForLearning(entry, [CATEGORY_META[entry.category]?.label || '主动加入']);
      const restored =
        !excludedKeys.has(entry.normalizedTerm) || handleSetWordExcluded(entry.normalizedTerm, false);
      await reloadLocalData();
      return restored;
    } catch {
      return false;
    }
  }

  const handleToggleBookmark = async (entry: WordEntry) => {
    const defaultTag = CATEGORY_META[entry.category]?.label
      ? [CATEGORY_META[entry.category].label]
      : [];
    await toggleBookmarkWord(entry, defaultTag);
    await reloadLocalData();
  };

  const handleChangeMastery = async (normalizedTerm: string, status: MasteryStatus) => {
    await updateWordMastery(normalizedTerm, status, true);
    await reloadLocalData();
  };

  const handleEnsureBookmarkedAndMark = async (entry: WordEntry, status: MasteryStatus) => {
    const now = Date.now();
    await saveOrUpdateWord({
      normalizedTerm: entry.normalizedTerm,
      term: entry.term,
      masteryStatus: status,
      tags: [CATEGORY_META[entry.category]?.label || '会前速刷'],
      personalNote: '',
      reviewCount: 1,
      ...assessRecall(undefined, status, now),
      lastReviewedAt: now,
      favoritedAt: now,
      updatedAt: now,
    });
    recordStudyReview(1);
    await reloadLocalData();
  };

  const handleSaveNoteAndTags = async (
    normalizedTerm: string,
    updates: { personalNote?: string; tags?: string[] }
  ) => {
    await updateWordNoteAndTags(normalizedTerm, updates);
    await reloadLocalData();
  };

  const handleRemoveSaved = async (normalizedTerm: string) => {
    await removeSavedWord(normalizedTerm);
    await reloadLocalData();
  };

  const handleToggleSavePhrase = (phraseId: string) => {
    const result = toggleSavedPhraseId(phraseId);
    setSavedPhraseIds(result.ids);
    setSyncMeta(getSyncMeta());
  };

  const handleMarkPhraseMastered = (phraseId: string, mastered: boolean) => {
    const next = markPhraseMastered(phraseId, mastered);
    setMasteredPhraseIds(next);
    setStudyStats(getStudyStats());
    setSyncMeta(getSyncMeta());
  };

  const handleAddCustomPhrase = (pattern: CommunicationPattern) => {
    const next = saveCustomPhrase(pattern);
    setCustomPhrases(next);
    setSyncMeta(getSyncMeta());
  };

  const handleDeleteCustomPhrase = (id: string) => {
    const next = removeCustomPhrase(id);
    setCustomPhrases(next);
    setSyncMeta(getSyncMeta());
  };

  const handleToggleSaveEmail = (emailId: string) => {
    const result = toggleSavedEmailId(emailId);
    setSavedEmailIds(result.ids);
    setSyncMeta(getSyncMeta());
  };

  const handleAddCustomEmail = (tpl: EmailTemplate) => {
    const next = saveCustomEmail(tpl);
    setCustomEmails(next);
    setSyncMeta(getSyncMeta());
  };

  const handleDeleteCustomEmail = (id: string) => {
    const next = removeCustomEmail(id);
    setCustomEmails(next);
    setSyncMeta(getSyncMeta());
  };

  const handleSaveEmailProfile = (profile: UserEmailProfile) => {
    const saved = saveEmailProfile(profile);
    setEmailProfile(saved);
    setSyncMeta(getSyncMeta());
  };

  const handleSavePolishedItem = (item: PolishResult) => {
    const next = savePolishedItem(item);
    setSavedPolishedItems(next);
    setSyncMeta(getSyncMeta());
  };

  const handleRemovePolishedItem = (id: string) => {
    const next = removePolishedItem(id);
    setSavedPolishedItems(next);
    setSyncMeta(getSyncMeta());
  };

  const reviewNow = useReviewClock();
  const dueCount = useMemo(
    () => activeLearning.saved.filter((w) => isWordDueForReview(w, reviewNow)).length,
    [activeLearning.saved, reviewNow]
  );

  const totalUserItems =
    savedWords.length +
    customEntries.length +
    savedPhraseIds.length +
    masteredPhraseIds.length +
    customPhrases.length +
    savedEmailIds.length +
    customEmails.length +
    savedPolishedItems.length +
    wordExclusions.length;

  const syncReminder = useMemo(
    () => shouldShowSyncReminder(syncMeta, totalUserItems),
    [syncMeta, totalUserItems]
  );

  const group =
    NAV_GROUPS.find((item) => item.tabs.some((tab) => tab.id === activeTab)) ?? NAV_GROUPS[0];

  function navigateTab(tab: NavTab) {
    if (tab === 'phrases') {
      setPhrasesConfig((prev) => ({
        subMode: 'book',
        scenario: 'slack',
        focusId: undefined,
        seq: prev.seq + 1,
      }));
    }
    if (tab === 'emails') {
      setEmailsConfig((prev) => ({ focusId: undefined, seq: prev.seq + 1 }));
    }
    if (tab === 'review') setReviewDefaultDeck(undefined);
    setActiveTab(tab);
  }

  const navCount = (tab: NavTab) =>
    tab === 'lexicon'
      ? activeLearning.entries.length
      : tab === 'phrases'
        ? allPatterns.length
        : tab === 'emails'
          ? allEmailTemplates.length
          : tab === 'saved'
            ? activeLearning.saved.length
            : tab === 'review'
              ? dueCount || null
              : null;

  return (
    <WorkspaceContext.Provider value={preferences}>
      <div className="app-shell">
        <header className="topbar">
          <div className="topbar-inner">
            <div className="brand-group">
              <div className="brand-mark" aria-hidden="true">
                EN
              </div>
              <div className="brand-title-wrap">
                <h1 className="brand-title">EnLearn 个人英语书房</h1>
                <span className="brand-subtitle">日常英语 · 专业研发英语 · 美音跟读</span>
              </div>
            </div>

            <div className="toolbar-actions">
              <button
                type="button"
                id="btn-toggle-speed"
                className="btn speed-pill"
                onClick={() => setSpeed((s) => (s === 1.0 ? 0.8 : 1.0))}
                title="切换美式英语发音语速（1.0x 会议常速 / 0.8x 慢速清晰跟读）"
              >
                US {speed.toFixed(1)}x
              </button>

              <button
                type="button"
                id="btn-open-sync"
                className="btn"
                onClick={() => setModalState({ open: true, tab: 'sync' })}
                title={
                  syncReminder.remind
                    ? syncReminder.reason
                    : '家里电脑与公司电脑导入/导出生词本'
                }
                style={{ position: 'relative' }}
              >
                <ArrowLeftRight size={15} />
                <span>导入 / 导出</span>
                {syncReminder.remind && (
                  <span className="sync-dot" aria-label="有未导出本地变更" />
                )}
              </button>

              <button
                type="button"
                id="btn-open-deepseek"
                className="btn"
                onClick={() => setModalState({ open: true, tab: 'deepseek' })}
                title="配置 DeepSeek API 接口密钥"
              >
                <KeyRound size={15} />
                <span>DeepSeek</span>
              </button>

              <label className="theme-selector" title="选择网站主题">
                <Palette size={16} aria-hidden="true" />
                <select
                  id="btn-toggle-theme"
                  value={theme}
                  onChange={(event) => setTheme(parseAppTheme(event.target.value))}
                  aria-label="网站主题"
                >
                  {APP_THEMES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className="btn reading-settings-button"
                onClick={() => setReadingSettingsOpen(true)}
                aria-label="阅读与学习设置"
                title="阅读与学习设置"
              >
                <Settings2 size={16} /> <span>阅读设置</span>
              </button>
            </div>

            <div className="workspace-nav-row">
              <nav className="primary-nav workspace-nav" aria-label="主导航">
                {NAV_GROUPS.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    id={
                      item.tabs.length === 1
                        ? 'nav-tab-' + item.tabs[0].id
                        : 'nav-group-' + item.id
                    }
                    className={'nav-tab ' + (group.id === item.id ? 'active' : '')}
                    aria-current={group.id === item.id ? 'true' : undefined}
                    onClick={() => navigateTab(item.tabs[0].id)}
                  >
                    <item.icon size={16} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>

              {activeTab !== 'lookup' && (
                <form
                  className="global-lookup"
                  role="search"
                  aria-label="全站快速查词"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!cleanLookupQuery(globalSearch)) {
                      setActiveTab('lookup');
                      window.setTimeout(() => searchInputRef.current?.focus(), 20);
                      return;
                    }
                    searchWord(globalSearch);
                    setGlobalSearch('');
                  }}
                >
                  <Search size={17} aria-hidden="true" className="global-lookup-icon" />
                  <input
                    ref={globalSearchRef}
                    id="input-global-lookup"
                    aria-label="全站查词"
                    type="search"
                    value={globalSearch}
                    onChange={(event) => setGlobalSearch(event.target.value)}
                    placeholder="输入单词或短语"
                    autoComplete="off"
                    maxLength={200}
                  />
                  {!globalSearch && preferences.shortcuts && <kbd className="global-lookup-key">/</kbd>}
                  <button
                    type="submit"
                    id="btn-global-lookup"
                    className="btn btn-sm"
                    disabled={!!globalSearch.trim() && !learningReady && !learningError}
                  >
                    查词
                  </button>
                </form>
              )}
            </div>

            {group.tabs.length > 1 && (
              <nav className="workspace-subnav" aria-label={group.label + '子导航'}>
                {group.tabs.map((tab) => (
                  <button
                    type="button"
                    key={tab.id}
                    id={'nav-tab-' + tab.id}
                    className={'workspace-subtab ' + (activeTab === tab.id ? 'active' : '')}
                    aria-current={activeTab === tab.id ? 'page' : undefined}
                    onClick={() => navigateTab(tab.id)}
                  >
                    {tab.label}
                    {navCount(tab.id) !== null && (
                      <span className="nav-count">{navCount(tab.id)}</span>
                    )}
                  </button>
                ))}
              </nav>
            )}
          </div>
        </header>

        <main className="main-container">
          {exclusionError && (
            <div className="status-banner error" role="alert">
              {exclusionError}
            </div>
          )}
          {preferencesError && (
            <div className="status-banner error" role="alert">
              阅读偏好无法写入本地存储，刷新后可能丢失。
            </div>
          )}
          {initError && (
            <div
              className="status-banner error"
              role="alert"
              style={{
                marginBottom: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <AlertTriangle size={16} />
                {initError}
              </span>
              <button type="button" className="btn btn-sm" onClick={loadInitialWorkspace}>
                <RefreshCw size={14} />
                <span>重试加载</span>
              </button>
            </div>
          )}
          {usingMemoryStorage && (
            <div className="status-banner info" role="status" style={{ marginBottom: '0.9rem' }}>
              当前浏览器禁止或无法访问 IndexedDB，已自动降级为内存暂存模式；建议随时点击右上角「导入 / 导出」保存 JSON 同步包，防止刷新丢失。
            </div>
          )}

          {(activeTab === 'daily' || activeTab === 'scene' || activeTab === 'meeting') && (
            <>
              {learningError && !initError && (
                <div className="status-banner error" role="alert">
                  无法加载本地学习资料。请刷新重试；会议模拟仍可使用。{' '}
                  <button className="btn btn-sm" type="button" onClick={() => window.location.reload()}>
                    刷新
                  </button>
                </div>
              )}
              <DailyLearningView
                office={{dictionary:allEntries, saved:activeLearning.saved, excluded:excludedKeys, enroll:handleEnrollWord}}
                key={activeTab + ':' + viewSerial + ':' + syncRev}
                initialMode={
                  activeTab === 'scene'
                    ? 'scene'
                    : activeTab === 'meeting'
                      ? 'meeting'
                      : resumeRequest?.kind === 'words' || resumeRequest?.kind === 'phrases'
                        ? resumeRequest.kind
                        : 'overview'
                }
                resumeRequest={resumeRequest}
                onResume={continueTraining}
                onReturnHome={activeTab !== 'daily' ? () => setActiveTab('daily') : undefined}
                entries={activeLearning.entries}
                savedWords={activeLearning.saved}
                onExcludeWord={handleSetWordExcluded}
                patterns={allPatterns}
                savedPhraseIds={savedPhraseIds}
                dueCount={dueCount}
                ready={learningReady}
                speed={speed}
                onMarkSavedMastery={handleChangeMastery}
                onEnsureBookmarkedAndMark={handleEnsureBookmarkedAndMark}
                onOpenSettings={() => setModalState({ open: true, tab: 'deepseek' })}
                onQuickAction={(action) => {
                  if (action === 'polish') {
                    setPhrasesConfig((prev) => ({
                      subMode: 'polish',
                      scenario: 'slack',
                      focusId: undefined,
                      seq: prev.seq + 1,
                    }));
                    setActiveTab('phrases');
                  } else if (action === 'review') {
                    setReviewDefaultDeck(
                      dueCount > 0 ? 'due' : activeLearning.saved.length > 0 ? 'saved' : 'daily-core'
                    );
                    setActiveTab('review');
                  } else {
                    setActiveTab(action);
                    if (action === 'lookup') {
                      window.setTimeout(() => searchInputRef.current?.focus(), 20);
                    }
                  }
                }}
              />
            </>
          )}

          {activeTab === 'contrast' && (
            <React.Suspense
              fallback={
                <div className="status-banner" role="status">
                  正在加载近义词辨析…
                </div>
              }
            >
              <ContrastPracticeView
                key={viewSerial + ':' + syncRev}
                speed={speed}
                excluded={excludedKeys}
                resumeRequest={resumeRequest}
                onBack={() => setActiveTab('daily')}
              />
            </React.Suspense>
          )}

          {activeTab === 'records' && (
            <React.Suspense
              fallback={
                <div className="status-banner" role="status">
                  正在加载学习记录…
                </div>
              }
            >
              <LearningRecordsView key={syncRev}
                entries={activeLearning.entries}
                excluded={excludedKeys}
                dueCount={dueCount}
                ready={learningReady}
                onNavigate={navigateTab}
              />
            </React.Suspense>
          )}

          {activeTab === 'lookup' && (
            <>
              <section className="lookup-search-panel lookup-main-panel" aria-label="英语查词搜索">
                <div className="lookup-heading-row">
                  <h2 className="lookup-heading">查词解析</h2>
                  {dueCount > 0 && (
                    <button
                      type="button"
                      id="btn-lookup-due-banner"
                      className="btn btn-sm btn-ghost"
                      onClick={() => {
                        setReviewDefaultDeck('due');
                        setActiveTab('review');
                      }}
                    >
                      到期复习 {dueCount} 个词
                    </button>
                  )}
                </div>
                <div ref={searchBoxRef} style={{ position: 'relative' }}>
                  <form className="search-bar-row" onSubmit={handleSearchSubmit}>
                    <div className="search-input-wrap">
                      <Search size={18} className="search-icon" />
                      <input
                        ref={searchInputRef}
                        id="input-word-lookup"
                        aria-label="搜索英文单词、中文释义、沟通句式或邮件模板"
                        type="search"
                        className="search-input"
                        value={searchInput}
                        onFocus={() => setShowDropdown(!!searchInput.trim())}
                        onChange={(event) => changeLookupInput(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.nativeEvent.isComposing) return;
                          if (
                            (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
                            unifiedSuggestions.length > 0
                          ) {
                            event.preventDefault();
                            setShowDropdown(true);
                            setHighlightIdx((i) =>
                              event.key === 'ArrowDown'
                                ? (i + 1) % unifiedSuggestions.length
                                : i < 0
                                  ? unifiedSuggestions.length - 1
                                  : (i - 1 + unifiedSuggestions.length) % unifiedSuggestions.length
                            );
                          } else if (event.key === 'Escape') {
                            setShowDropdown(false);
                            setHighlightIdx(-1);
                          }
                        }}
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={showDropdown && !!searchInput.trim()}
                        aria-controls={
                          showDropdown && searchInput.trim() ? 'lookup-suggestions' : undefined
                        }
                        aria-activedescendant={
                          showDropdown && highlightIdx >= 0
                            ? 'lookup-option-' + highlightIdx
                            : undefined
                        }
                        placeholder="输入英文单词、中文释义、沟通句式或邮件模板"
                        autoComplete="off"
                        maxLength={200}
                      />
                      {searchInput && (
                        <button
                          type="button"
                          className="clear-search-btn"
                          onClick={() => {
                            changeLookupInput('');
                            searchInputRef.current?.focus();
                          }}
                          aria-label="清空输入"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      id="btn-submit-lookup"
                      className="btn btn-primary"
                      disabled={!searchInput.trim() || (!learningReady && !learningError)}
                    >
                      <Search size={16} /> 立即查词
                    </button>
                  </form>

                  {showDropdown && searchInput.trim() && (
                    <div
                      className="suggestions-dropdown"
                      id="lookup-suggestions"
                      role="listbox"
                      aria-label="本地匹配结果"
                    >
                      {wordSuggestions.length > 0 && (
                        <>
                          {(phraseSuggestions.length > 0 || emailSuggestions.length > 0) && (
                            <div className="suggestion-group-label">词库匹配</div>
                          )}
                          {wordSuggestions.map((item, idx) => (
                            <button
                              type="button"
                              role="option"
                              aria-selected={idx === highlightIdx}
                              id={'lookup-option-' + idx}
                              key={'word:' + item.normalizedTerm}
                              className={'suggestion-item ' + (idx === highlightIdx ? 'highlighted' : '')}
                              onClick={() => selectWordEntry(item)}
                            >
                              <span className="suggestion-left">
                                <span className="suggestion-term">{item.term}</span>
                                {item.phonetic && (
                                  <span className="suggestion-phonetic">{item.phonetic}</span>
                                )}
                                {item.pos && <span className="word-pos">{item.pos}</span>}
                              </span>
                              <span className="suggestion-meaning">
                                {item.techMeaning || item.generalMeaning}
                              </span>
                            </button>
                          ))}
                        </>
                      )}

                      {phraseSuggestions.length > 0 && (
                        <>
                          <div className="suggestion-group-label">沟通句式 · 直达场景表达</div>
                          {phraseSuggestions.map((pattern, pIdx) => {
                            const flatIdx = wordSuggestions.length + pIdx;
                            return (
                              <button
                                type="button"
                                role="option"
                                aria-selected={flatIdx === highlightIdx}
                                id={'lookup-option-' + flatIdx}
                                key={'phrase:' + pattern.id}
                                className={
                                  'suggestion-item ' + (flatIdx === highlightIdx ? 'highlighted' : '')
                                }
                                onClick={() => selectPhraseFromSearch(pattern)}
                              >
                                <span className="suggestion-left">
                                  <MessagesSquare
                                    size={14}
                                    style={{ color: 'var(--accent-text)', flexShrink: 0 }}
                                  />
                                  <span className="suggestion-term">{pattern.intent}</span>
                                </span>
                                <span className="suggestion-meaning">{pattern.pattern}</span>
                              </button>
                            );
                          })}
                        </>
                      )}

                      {emailSuggestions.length > 0 && (
                        <>
                          <div className="suggestion-group-label">邮件模板 · 直达套用发信</div>
                          {emailSuggestions.map((tpl, eIdx) => {
                            const flatIdx = wordSuggestions.length + phraseSuggestions.length + eIdx;
                            return (
                              <button
                                type="button"
                                role="option"
                                aria-selected={flatIdx === highlightIdx}
                                id={'lookup-option-' + flatIdx}
                                key={'email:' + tpl.id}
                                className={
                                  'suggestion-item ' + (flatIdx === highlightIdx ? 'highlighted' : '')
                                }
                                onClick={() => selectEmailFromSearch(tpl)}
                              >
                                <span className="suggestion-left">
                                  <Mail
                                    size={14}
                                    style={{ color: 'var(--sage-accent)', flexShrink: 0 }}
                                  />
                                  <span className="suggestion-term">{tpl.title}</span>
                                </span>
                                <span className="suggestion-meaning">{tpl.scenarioSummary}</span>
                              </button>
                            );
                          })}
                        </>
                      )}

                      {!unifiedSuggestions.length && (
                        <div className="lookup-no-suggestion">
                          暂无本地匹配，按回车查看进一步查词选项。
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {!searchInput && !currentEntry && (
                  <>
                    <p className="lookup-helper">
                      支持 {learningReady ? allEntries.length + ' 个本地词目' : '本地词库'}
                      ，并支持联想直达沟通句式与邮件模板。查阅不改变学习计划，遇到值得记住的词再加入学习。
                    </p>
                    <details className="lookup-quick-terms">
                      <summary>常用研发词快捷入口</summary>
                      <div className="quick-chips-row">
                        {FEATURED_QUICK_TERMS.map((term) => (
                          <button
                            key={term}
                            type="button"
                            className="term-chip"
                            onClick={() => searchWord(term)}
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </details>
                  </>
                )}
                {isLookingUpAi && (
                  <p className="lookup-helper" role="status">
                    正在使用 DeepSeek 解析「{submittedTerm}」…
                  </p>
                )}
                {lookupError && (
                  <div className="status-banner error lookup-error" role="alert">
                    <span>{lookupError}</span>
                    {/(Key|配置)/i.test(lookupError) && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setModalState({ open: true, tab: 'deepseek' })}
                      >
                        配置 DeepSeek
                      </button>
                    )}
                  </div>
                )}
              </section>
              {submittedTerm && !currentEntry && !isLookingUpAi && (
                <section className="lookup-search-panel lookup-results" aria-label="查词结果">
                  <h3>
                    {/[\u4e00-\u9fff]/.test(submittedTerm) && resultMatches.length
                      ? '本地检索结果'
                      : '本地词库未找到精确词条'}
                  </h3>
                  <p className="lookup-helper">
                    “{submittedTerm}”
                    {resultMatches.length
                      ? '：选择下方相关词条，或继续 AI 解析。'
                      : ' 暂无本地释义，可检查拼写或使用已配置的 DeepSeek 解析。'}
                  </p>
                  {!!resultMatches.length && (
                    <div className="lookup-result-list">
                      {resultMatches.map((item) => (
                        <button
                          type="button"
                          className="lookup-result-row"
                          key={item.normalizedTerm}
                          onClick={() => selectWordEntry(item)}
                        >
                          <strong>{item.term}</strong>
                          <span>{item.techMeaning || item.generalMeaning}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    id="btn-force-deepseek"
                    className="btn btn-primary"
                    type="button"
                    disabled={isLookingUpAi}
                    onClick={() => void handleDeepSeekLookup(submittedTerm)}
                  >
                    <Sparkles size={16} /> 使用 DeepSeek 解析
                  </button>
                  <p className="lookup-helper">
                    新词解析后默认仅查阅；主动加入学习才进入复习队列。AI 释义可能有误，请结合实际语境。
                  </p>
                </section>
              )}
              {currentEntry && (
                <WordStudySheet
                  key={`${currentEntry.normalizedTerm}:${savedMap.get(currentEntry.normalizedTerm) ? 'saved' : 'unsaved'}:${syncRev}`}
                  entry={currentEntry}
                  savedRecord={savedMap.get(currentEntry.normalizedTerm)}
                  excluded={excludedKeys.has(currentEntry.normalizedTerm)}
                  onSetExcluded={handleSetWordExcluded}
                  speed={speed}
                  isRefreshingDeepSeek={isLookingUpAi}
                  onEnroll={handleEnrollWord}
                  onRemoveSaved={handleRemoveSaved}
                  onChangeMastery={handleChangeMastery}
                  onSaveNoteAndTags={handleSaveNoteAndTags}
                  onRefreshWithDeepSeek={handleDeepSeekLookup}
                />
              )}
            </>
          )}

          {activeTab === 'lexicon' && (
            <LexiconExplorerView
              allEntries={activeLearning.catalog}
              savedMap={savedMap}
              excludedKeys={excludedKeys}
              onSetExcluded={handleSetWordExcluded}
              speed={speed}
              onSelectEntry={selectWordEntry}
              onToggleBookmark={handleToggleBookmark}
            />
          )}

          {activeTab === 'phrases' && (
            <CommunicationPlaybookView
              key={`${phrasesConfig.seq}:${syncRev}`}
              patterns={allPatterns}
              savedPhraseIds={savedPhraseIds}
              savedPolishedItems={savedPolishedItems}
              speed={speed}
              initialSubMode={phrasesConfig.subMode}
              initialPolishScenario={phrasesConfig.scenario}
              initialFocusPhraseId={phrasesConfig.focusId}
              onToggleSavePhrase={handleToggleSavePhrase}
              onAddCustomPhrase={handleAddCustomPhrase}
              onDeleteCustomPhrase={handleDeleteCustomPhrase}
              onSavePolishedItem={handleSavePolishedItem}
              onRemovePolishedItem={handleRemovePolishedItem}
              onOpenDeepSeekSettings={() => setModalState({ open: true, tab: 'deepseek' })}
            />
          )}

          {activeTab === 'emails' && (
            <EmailPlaybookView
              key={`${emailsConfig.seq}:${syncRev}`}
              templates={allEmailTemplates}
              savedEmailIds={savedEmailIds}
              emailProfile={emailProfile}
              speed={speed}
              initialFocusEmailId={emailsConfig.focusId}
              onToggleSaveEmail={handleToggleSaveEmail}
              onSaveEmailProfile={handleSaveEmailProfile}
              onAddCustomEmail={handleAddCustomEmail}
              onDeleteCustomEmail={handleDeleteCustomEmail}
              onOpenPolisherWithEmail={() => {
                setPhrasesConfig((prev) => ({
                  subMode: 'polish',
                  scenario: 'email',
                  focusId: undefined,
                  seq: prev.seq + 1,
                }));
                setActiveTab('phrases');
              }}
            />
          )}

          {activeTab === 'saved' && (
            <SavedNotebookView
              allEntries={activeLearning.entries}
              savedWords={activeLearning.saved}
              dictionaryMap={dictionaryMap}
              totalPatterns={allPatterns.length}
              masteredPhraseIds={masteredPhraseIds}
              studyStats={studyStats}
              speed={speed}
              onSelectWord={(norm) => {
                const entry = dictionaryMap.get(norm);
                if (entry) {
                  selectWordEntry(entry);
                } else {
                  const term = savedMap.get(norm)?.term || norm;
                  searchWord(term);
                }
              }}
              onChangeMastery={handleChangeMastery}
              onRemoveSaved={handleRemoveSaved}
              onSetExcluded={handleSetWordExcluded}
              onOpenSyncModal={() => setModalState({ open: true, tab: 'sync' })}
              onStartReviewSaved={(deck) => {
                setReviewDefaultDeck(deck || 'saved');
                setActiveTab('review');
              }}
            />
          )}

          {activeTab === 'review' && (
            <FlashcardReviewView
              allEntries={activeLearning.entries}
              savedWords={activeLearning.saved}
              onExcludeWord={handleSetWordExcluded}
              dictionaryMap={dictionaryMap}
              patterns={allPatterns}
              savedPhraseIds={savedPhraseIds}
              masteredPhraseIds={masteredPhraseIds}
              studyStats={studyStats}
              speed={speed}
              isModalOpen={modalState.open || readingSettingsOpen}
              defaultDeck={reviewDefaultDeck}
              onMarkSavedMastery={handleChangeMastery}
              onEnsureBookmarkedAndMark={handleEnsureBookmarkedAndMark}
              onToggleSavePhrase={handleToggleSavePhrase}
              onMarkPhraseMastered={handleMarkPhraseMastered}
            />
          )}
        </main>

        {readingSettingsOpen && (
          <ReadingPreferences
            value={preferences}
            onChange={changePreferences}
            onClose={() => setReadingSettingsOpen(false)}
          />
        )}
        {modalState.open && (
          <SyncAndSettingsModal
            initialTab={modalState.tab}
            savedWords={savedWords}
            dictionaryMap={dictionaryMap}
            savedPhrases={savedPhrasesList}
            savedEmails={savedEmailsList}
            savedPolished={savedPolishedItems}
            syncReminder={syncReminder}
            onClose={() => setModalState((s) => ({ ...s, open: false }))}
            onDataImported={() => reloadLocalData(true)}
          />
        )}
      </div>
    </WorkspaceContext.Provider>
  );
}

export default App;
